import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Compass,
  ExternalLink,
  Eye,
  KeyRound,
  Layers,
  Map as MapIcon,
  MapPin,
  Navigation,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { INITIAL_POSTS } from '../data/municipalities';
import { loadGoogleMapsApi } from '../services/googleMaps';
import { Post, StreetViewNode } from '../types/app';

const STEP_METERS = 8;

function getAngularDistance(a: number, b: number): number {
  const diff = ((((a - b) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return Math.abs(diff);
}

function computeShortestTargetYaw(currentYaw: number, desiredModYaw: number): number {
  const diff =
    ((((desiredModYaw - currentYaw) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return currentYaw + diff;
}

interface StreetView3DViewerProps {
  post: Post;
  googleApiKey: string;
  onExitStreetView: () => void;
  onOpenDetail: (postId: string) => void;
  onOpenArCamera?: (post: Post) => void;
  onOpenApiKeyModal: () => void;
}

function buildSeamless360Texture(sourceTex: THREE.Texture): THREE.Texture {
  const img = sourceTex.image as HTMLImageElement | undefined;
  if (!img || !img.naturalWidth || !img.naturalHeight) {
    return sourceTex;
  }
  const srcW = Math.min(img.naturalWidth, 2048);
  const h = Math.min(img.naturalHeight, 1024);
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = srcW;
  srcCanvas.height = h;
  const srcCtx = srcCanvas.getContext('2d');
  if (!srcCtx) return sourceTex;

  srcCtx.drawImage(img, 0, 0, srcW, h);

  // 360°正距円筒図法の左右端（後方180°の継ぎ目）を非ミラー周期オーバーラップで滑らかに接続（中心方位ズレ0°）
  const half = Math.max(8, Math.round(srcW * 0.022));
  const seamW = half * 2;
  const outW = srcW - seamW;
  if (outW <= seamW * 2) return sourceTex;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return sourceTex;

  try {
    const src = srcCtx.getImageData(0, 0, srcW, h).data;
    const outImgData = outCtx.createImageData(outW, h);
    const dst = outImgData.data;

    for (let y = 0; y < h; y++) {
      const srcRow = y * srcW * 4;
      const dstRow = y * outW * 4;

      // Region A: x ∈ [0, half) — 周期クロスフェード後半（t: 0.5 -> 1.0）
      for (let x = 0; x < half; x++) {
        const t = (x + half) / seamW;
        const s = t * t * (3 - 2 * t);
        const inv = 1 - s;
        const lIdx = srcRow + (x + half) * 4;
        const rIdx = srcRow + (srcW - half + x) * 4;
        const dIdx = dstRow + x * 4;
        dst[dIdx] = Math.round(src[rIdx] * inv + src[lIdx] * s);
        dst[dIdx + 1] = Math.round(src[rIdx + 1] * inv + src[lIdx + 1] * s);
        dst[dIdx + 2] = Math.round(src[rIdx + 2] * inv + src[lIdx + 2] * s);
        dst[dIdx + 3] = 255;
      }

      // Region B: x ∈ [half, outW - half) — 中心部は元画像をそのまま無劣化コピー
      const midEnd = outW - half;
      for (let x = half; x < midEnd; x++) {
        const sIdx = srcRow + (x + half) * 4;
        const dIdx = dstRow + x * 4;
        dst[dIdx] = src[sIdx];
        dst[dIdx + 1] = src[sIdx + 1];
        dst[dIdx + 2] = src[sIdx + 2];
        dst[dIdx + 3] = 255;
      }

      // Region C: x ∈ [outW - half, outW) — 周期クロスフェード前半（t: 0.0 -> 0.5）
      for (let k = 0; k < half; k++) {
        const t = k / seamW;
        const s = t * t * (3 - 2 * t);
        const inv = 1 - s;
        const lIdx = srcRow + k * 4;
        const rIdx = srcRow + (outW + k) * 4;
        const dIdx = dstRow + (midEnd + k) * 4;
        dst[dIdx] = Math.round(src[rIdx] * inv + src[lIdx] * s);
        dst[dIdx + 1] = Math.round(src[rIdx + 1] * inv + src[lIdx + 1] * s);
        dst[dIdx + 2] = Math.round(src[rIdx + 2] * inv + src[lIdx + 2] * s);
        dst[dIdx + 3] = 255;
      }
    }

    outCtx.putImageData(outImgData, 0, 0);
  } catch {
    // クロスオリジン等でgetImageData不可の場合はそのまま利用
    return sourceTex;
  }

  const stitched = new THREE.CanvasTexture(outCanvas);
  stitched.colorSpace = THREE.SRGBColorSpace;
  stitched.minFilter = THREE.LinearFilter;
  stitched.magFilter = THREE.LinearFilter;
  stitched.wrapS = THREE.RepeatWrapping;
  stitched.wrapT = THREE.ClampToEdgeWrapping;
  stitched.needsUpdate = true;
  sourceTex.dispose();
  return stitched;
}

function buildChevronTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    // Soft shadow behind arrow
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.beginPath();
    ctx.moveTo(128, 34);
    ctx.lineTo(226, 152);
    ctx.lineTo(186, 186);
    ctx.lineTo(128, 114);
    ctx.lineTo(70, 186);
    ctx.lineTo(30, 152);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function StreetView3DViewer({
  post,
  googleApiKey,
  onExitStreetView,
  onOpenDetail,
  onOpenArCamera,
  onOpenApiKeyModal,
}: StreetView3DViewerProps) {
  const panoMountRef = useRef<HTMLDivElement | null>(null);
  const googlePanoRef = useRef<HTMLDivElement | null>(null);
  const projectPinElRef = useRef<HTMLButtonElement | null>(null);

  const hasCustomFuture360 = useMemo(() => {
    const seedPost = INITIAL_POSTS.find((sp) => sp.id === post.id);
    const nodes = seedPost?.location?.streetNodes || post.location?.streetNodes || [];
    return nodes.some((n) => Boolean(n.futurePano360));
  }, [post]);

  const [mode, setMode] = useState<'google' | 'google_embed' | 'photo3d'>(
    googleApiKey ? 'google' : hasCustomFuture360 ? 'photo3d' : 'google_embed'
  );
  const [googleError, setGoogleError] = useState<string | null>(null);

  // 歩行可能なストリートビュー・ノード一覧
  const streetNodes: StreetViewNode[] = useMemo(() => {
    const seedPost = INITIAL_POSTS.find((sp) => sp.id === post.id);
    if (seedPost?.location?.streetNodes && seedPost.location.streetNodes.length > 0) {
      return seedPost.location.streetNodes;
    }
    if (post.location?.streetNodes && post.location.streetNodes.length > 0) {
      return post.location.streetNodes;
    }
    const baseLat = post.location?.lat ?? 36.6946;
    const baseLng = post.location?.lng ?? 138.3183;
    const isAma = post.municipality.includes('海士町');
    const panos = isAma
      ? [
          '/images/spots/ama-step0-orig-360.jpg',
          post.location?.panorama360Image || '/images/spots/ama-port-360.jpg',
          '/images/spots/ama-step2-orig-360.jpg',
          '/images/spots/ama-step3-orig-360.jpg',
          '/images/spots/ama-step4-orig-360.jpg',
        ]
      : [
          '/images/spots/obuse-step0-orig-360.jpg',
          post.location?.panorama360Image || '/images/spots/obuse-street-360.jpg',
          '/images/spots/obuse-step2-orig-360.jpg',
          '/images/spots/obuse-step3-orig-360.jpg',
          '/images/spots/obuse-step4-orig-360.jpg',
        ];
    const spotLabel = post.location?.spotName || post.municipality;
    const postBefore = post.afterImage ? (post.beforeImage ?? undefined) : undefined;
    const postAfter = post.afterImage ?? undefined;
    return [
      {
        id: `${post.id}_n_pre`,
        label: `${spotLabel} 手前通り`,
        subLabel: `📍 プロジェクト固定地点まで前へ${STEP_METERS * 2}m`,
        lat: baseLat - 0.0002,
        lng: baseLng - 0.0002,
        pano360: panos[0],
        beforeImage: postBefore,
        futureImage: postAfter,
        roadDolly: 0,
        defaultYaw: 0,
        spotYaw: -0.3,
        spotPitch: 0.01,
        spotHalfH: 0.25,
        spotHalfV: 0.16,
        mapX: 10,
        mapY: 88,
      },
      {
        id: `${post.id}_n_start`,
        label: `${spotLabel} スタート地点（手前${STEP_METERS}m）`,
        subLabel: `🚶 前へ${STEP_METERS}m進んで左へ向きを変えると真正面に表示`,
        lat: baseLat - 0.0001,
        lng: baseLng - 0.0001,
        pano360: panos[1],
        beforeImage: postBefore,
        futureImage: postAfter,
        roadDolly: 0.36,
        defaultYaw: 0,
        spotYaw: -1.57,
        spotPitch: 0.02,
        spotHalfH: 0.56,
        spotHalfV: 0.34,
        isStartSpot: true,
        mapX: 22,
        mapY: 76,
      },
      {
        id: `${post.id}_n1`,
        label: post.location?.spotName || post.title,
        subLabel: '📍 ピン固定プロジェクト前（左へ向きを変えると真正面）',
        lat: baseLat,
        lng: baseLng,
        pano360: panos[1],
        beforeImage: postBefore,
        futureImage: postAfter,
        roadDolly: 0,
        defaultYaw: 0,
        frontFaceYaw: -1.57,
        spotYaw: -1.57,
        spotPitch: 0.02,
        spotHalfH: 0.56,
        spotHalfV: 0.34,
        isHeroSpot: true,
        mapX: 35,
        mapY: 64,
      },
      {
        id: `${post.id}_n2a`,
        label: `${spotLabel} 先の区画（手前）`,
        subLabel: `ピン地点は後ろ${STEP_METERS}m（振り返ると見えます）`,
        lat: baseLat + 0.0001,
        lng: baseLng + 0.0001,
        pano360: panos[2],
        beforeImage: postBefore,
        futureImage: postAfter,
        roadDolly: 0.16,
        defaultYaw: 0,
        spotYaw: -2.55,
        spotPitch: 0.01,
        spotHalfH: 0.32,
        spotHalfV: 0.21,
        mapX: 48,
        mapY: 52,
      },
      {
        id: `${post.id}_n2b`,
        label: `${spotLabel} 先の区画（奥）`,
        subLabel: `ピン地点は後ろ${STEP_METERS * 2}m（振り返ると見えます）`,
        lat: baseLat + 0.0002,
        lng: baseLng + 0.0002,
        pano360: panos[2],
        beforeImage: postBefore,
        futureImage: postAfter,
        roadDolly: -0.16,
        defaultYaw: 0,
        spotYaw: -2.72,
        spotPitch: 0.01,
        spotHalfH: 0.26,
        spotHalfV: 0.17,
        mapX: 61,
        mapY: 40,
      },
      {
        id: `${post.id}_n3`,
        label: `${spotLabel} 歴史通り区画`,
        subLabel: `ピン地点は後ろ${STEP_METERS * 3}m（振り返ると見えます）`,
        lat: baseLat + 0.00035,
        lng: baseLng + 0.00035,
        pano360: panos[3],
        beforeImage: postBefore,
        futureImage: postAfter,
        roadDolly: 0,
        defaultYaw: 0,
        spotYaw: -2.9,
        spotPitch: 0.0,
        spotHalfH: 0.17,
        spotHalfV: 0.11,
        mapX: 74,
        mapY: 28,
      },
      {
        id: `${post.id}_n4`,
        label: `${spotLabel} 展望・通り先`,
        subLabel: `ピン地点は後ろ${STEP_METERS * 4}m（振り返ると遠くに見えます）`,
        lat: baseLat + 0.0005,
        lng: baseLng + 0.0005,
        pano360: panos[4],
        beforeImage: postBefore,
        futureImage: postAfter,
        roadDolly: 0,
        defaultYaw: 0,
        spotYaw: -2.98,
        spotPitch: 0.0,
        spotHalfH: 0.11,
        spotHalfV: 0.07,
        mapX: 88,
        mapY: 16,
      },
    ];
  }, [post]);

  const startNodeIndex = useMemo(() => {
    const startIdx = streetNodes.findIndex((n) => n.isStartSpot);
    if (startIdx >= 0) return startIdx;
    const heroIdx = streetNodes.findIndex((n) => n.isHeroSpot);
    return heroIdx >= 0 ? heroIdx : 0;
  }, [streetNodes]);

  const heroNodeIndex = useMemo(() => {
    const idx = streetNodes.findIndex((n) => n.isHeroSpot);
    return idx >= 0 ? idx : startNodeIndex;
  }, [streetNodes, startNodeIndex]);

  const heroStep = heroNodeIndex - startNodeIndex;

  // 上限なく前後へ実景360°地点を巡回移動できるよう、基準ノード外の位置も別地点の360°風景へ連続遷移する
  const resolveNodeAtStep = useCallback(
    (step: number): StreetViewNode => {
      const count = streetNodes.length;
      const anchorIdx = startNodeIndex + step;
      if (anchorIdx >= 0 && anchorIdx < count) {
        return streetNodes[anchorIdx];
      }
      const startNode = streetNodes[startNodeIndex] || streetNodes[0];
      const lastNode = streetNodes[count - 1] || startNode;
      const firstNode = streetNodes[0] || startNode;
      const wrappedIdx = (((startNodeIndex + step) % count) + count) % count;
      const baseNode = streetNodes[wrappedIdx] || startNode;

      const fwdSpan = Math.max(1, count - 1 - startNodeIndex);
      const bwdSpan = Math.max(1, startNodeIndex);
      const stepLat =
        step > 0
          ? (lastNode.lat - startNode.lat) / fwdSpan || 0.00012
          : (startNode.lat - firstNode.lat) / bwdSpan || 0.00012;
      const stepLng =
        step > 0
          ? (lastNode.lng - startNode.lng) / fwdSpan || 0.00012
          : (startNode.lng - firstNode.lng) / bwdSpan || 0.00012;

      const stepsFromHero = step - heroStep;
      const distFromStartMeters = Math.abs(step) * STEP_METERS;
      const distFromHeroMeters = Math.abs(stepsFromHero) * STEP_METERS;
      const baseTitle = baseNode.label.replace(/（[^）]*）$/, '');

      return {
        ...baseNode,
        id: `${post.id}_step_${step}_${baseNode.id}`,
        label:
          step > 0
            ? `${baseTitle}（通り先 +${distFromStartMeters}m）`
            : `${baseTitle}（手前 -${distFromStartMeters}m）`,
        subLabel:
          stepsFromHero > 0
            ? `ピン地点を通過済み（後ろへ${distFromHeroMeters}m）`
            : `📍 プロジェクト固定地点まで前へ${distFromHeroMeters}m`,
        lat: startNode.lat + stepLat * step,
        lng: startNode.lng + stepLng * step,
        futurePano360: undefined,
        beforeImage: undefined,
        futureImage: undefined,
        defaultYaw: 0,
        frontFaceYaw: undefined,
        pinYaw: undefined,
        pinPitch: undefined,
        roadDolly: 0,
        isStartSpot: false,
        isHeroSpot: false,
      };
    },
    [streetNodes, startNodeIndex, heroStep, post.id]
  );

  const [walkStep, setWalkStep] = useState<number>(0);
  const [hoverHint, setHoverHint] = useState<string | null>(null);
  const [roadCursor, setRoadCursor] = useState<{ x: number; y: number; visible: boolean }>({
    x: 0,
    y: 0,
    visible: false,
  });

  // ストリートビュー表示タブ：「未来ストリートビュー」 vs 「元のストリートビュー」
  const [svViewTab, setSvViewTab] = useState<'future' | 'original'>('future');

  // 実写Before⇄After / 未来図オーバーレイ制御（既定100%で背景透け・ゴーストを防止）
  const [futureBlend, setFutureBlend] = useState<number>(post.afterImage ? 100 : 0);
  const [compareStyle, setCompareStyle] = useState<'blend' | 'wipe'>('blend');
  const [fov, setFov] = useState<number>(64);
  const [yawDeg, setYawDeg] = useState<number>(post.location?.streetViewHeading ?? 120);
  const [lookingAway, setLookingAway] = useState<boolean>(false);
  const [facingProjectFront, setFacingProjectFront] = useState<boolean>(false);

  const [googlePov, setGooglePov] = useState({
    heading: post.location?.streetViewHeading ?? 120,
    pitch: 0,
    zoom: 1,
  });
  const [googlePos, setGooglePos] = useState<{ lat: number; lng: number } | null>(null);

  const targetHeading = post.location?.streetViewHeading ?? 120;
  const currentNode = resolveNodeAtStep(walkStep);
  const stepsFromHero = walkStep - heroStep;

  useEffect(() => {
    setWalkStep(0);
    setFacingProjectFront(false);
    setFutureBlend(post.afterImage ? 100 : 0);
    setGooglePos(null);
  }, [post.id, post.afterImage, startNodeIndex]);

  useEffect(() => {
    if (googleApiKey) {
      setMode('google');
      setGoogleError(null);
    } else if (hasCustomFuture360) {
      setMode('photo3d');
    } else {
      setMode('google_embed');
    }
  }, [googleApiKey, post.id, hasCustomFuture360]);

  // === モードA：本物の Google Street View Panorama API ===
  useEffect(() => {
    if (mode !== 'google' || !googleApiKey || !googlePanoRef.current) return;

    let cancelled = false;
    setGoogleError(null);

    loadGoogleMapsApi(googleApiKey)
      .then(() => {
        if (cancelled || !googlePanoRef.current || !window.google?.maps) return;
        const gmaps = window.google.maps;
        const loc = post.location || { lat: 36.6946, lng: 138.3183, streetViewHeading: 120 };
        const svService = new gmaps.StreetViewService();

        svService.getPanorama(
          {
            location: { lat: loc.lat, lng: loc.lng },
            radius: 250,
            source: gmaps.StreetViewSource?.OUTDOOR,
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (data: any, status: string) => {
            if (cancelled || !googlePanoRef.current) return;
            if (status !== 'OK' || !data?.location?.latLng) {
              setGoogleError(
                'この地点の近隣にGoogleストリートビュー撮影データがないため、歩行可能な360°実写パノラマで表示します'
              );
              setMode('photo3d');
              return;
            }

            const panorama = new gmaps.StreetViewPanorama(googlePanoRef.current, {
              pano: data.location.pano,
              pov: { heading: loc.streetViewHeading ?? 120, pitch: 2 },
              zoom: 1,
              addressControl: false,
              fullscreenControl: false,
              motionTracking: false,
              motionTrackingControl: false,
              linksControl: true,
              panControl: true,
              zoomControl: true,
            });

            panorama.addListener('pov_changed', () => {
              const p = panorama.getPov();
              const z = panorama.getZoom() ?? 1;
              setGooglePov({ heading: p.heading ?? 0, pitch: p.pitch ?? 0, zoom: z });
              setYawDeg(Math.round(((p.heading ?? 0) % 360 + 360) % 360));
            });

            const syncPos = () => {
              const pos = panorama.getPosition();
              if (pos && typeof pos.lat === 'function' && typeof pos.lng === 'function') {
                setGooglePos({ lat: pos.lat(), lng: pos.lng() });
              }
            };
            syncPos();
            panorama.addListener('position_changed', syncPos);
          }
        );
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setGoogleError(
          err instanceof Error ? err.message : 'Google Street Viewの読み込みに失敗しました'
        );
        setMode('photo3d');
      });

    return () => {
      cancelled = true;
    };
  }, [mode, googleApiKey, post.id, post.location]);

  // === モードB：全天球 360°×180° 歩行移動対応ストリートビュー ===
  const sphereStateRef = useRef({
    yaw: 0,
    targetYaw: 0,
    pitch: 0,
    targetPitch: 0,
    fov: 64,
    lungeFovOffset: 0, // 移動時のGoogle Street View風ズーム前進演出
    futureBlend: post.afterImage ? 1.0 : 0,
    compareStyle: 'blend' as 'blend' | 'wipe',
    svViewTab: 'future' as 'future' | 'original',
    walkStep: 0,
    isHeroSpot: true,
    facingProjectFront: false,
    transition: 1.0, // 0 -> 1 Google Street View光学フロー移動クロスフェード
    stepDir: 0, // +1: 前進, -1: 後退, 0: 初期
  });

  // テクスチャキャッシュ＆移動関数へのRef
  const loadNodeTextureRef = useRef<
    ((nextStep: number, direction: 1 | -1 | 0, overrideYaw?: number) => void) | null
  >(null);

  const syncHeadingUi = useCallback(
    (yawRad: number, stepForNode?: number) => {
      const normalizedYaw = ((yawRad % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const distFromFront = Math.min(normalizedYaw, Math.PI * 2 - normalizedYaw);
      setLookingAway(distFromFront > 0.95);
      const node = resolveNodeAtStep(stepForNode ?? sphereStateRef.current.walkStep);
      const isFacingProject = Boolean(
        node.isHeroSpot &&
          node.frontFaceYaw !== undefined &&
          getAngularDistance(yawRad, node.frontFaceYaw) < 0.52
      );
      sphereStateRef.current.facingProjectFront = isFacingProject;
      setFacingProjectFront(isFacingProject);
      if (isFacingProject) {
        setHoverHint(null);
        setRoadCursor((p) => (p.visible ? { ...p, visible: false } : p));
      }
      const deg = Math.round(((targetHeading + (yawRad * 180) / Math.PI) % 360 + 360) % 360);
      setYawDeg(deg);
    },
    [resolveNodeAtStep, targetHeading]
  );

  const navigateToStep = useCallback(
    (nextStep: number, overrideYaw?: number) => {
      if (nextStep === sphereStateRef.current.walkStep) {
        if (overrideYaw !== undefined) {
          const nextYaw = computeShortestTargetYaw(sphereStateRef.current.targetYaw, overrideYaw);
          sphereStateRef.current.targetYaw = nextYaw;
          sphereStateRef.current.targetPitch = 0;
          syncHeadingUi(nextYaw, nextStep);
        }
        return;
      }
      const dir: 1 | -1 = nextStep > sphereStateRef.current.walkStep ? 1 : -1;
      setWalkStep(nextStep);
      loadNodeTextureRef.current?.(nextStep, dir, overrideYaw);
    },
    [syncHeadingUi]
  );

  const stepForward = useCallback(() => {
    navigateToStep(sphereStateRef.current.walkStep + 1);
  }, [navigateToStep]);

  const stepBackward = useCallback(() => {
    navigateToStep(sphereStateRef.current.walkStep - 1);
  }, [navigateToStep]);

  useEffect(() => {
    sphereStateRef.current.futureBlend = futureBlend / 100;
  }, [futureBlend]);

  useEffect(() => {
    sphereStateRef.current.svViewTab = svViewTab;
  }, [svViewTab]);

  useEffect(() => {
    sphereStateRef.current.compareStyle = compareStyle;
  }, [compareStyle]);

  useEffect(() => {
    sphereStateRef.current.fov = fov;
  }, [fov]);

  // キーボード操作（↑↓WSで前進・後退、←→ADで360°見渡し）
  useEffect(() => {
    if (mode !== 'photo3d') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        stepForward();
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        stepBackward();
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        sphereStateRef.current.targetYaw -= 0.35;
        syncHeadingUi(sphereStateRef.current.targetYaw);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        sphereStateRef.current.targetYaw += 0.35;
        syncHeadingUi(sphereStateRef.current.targetYaw);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, stepForward, stepBackward, syncHeadingUi]);

  useEffect(() => {
    if (mode !== 'photo3d' || !panoMountRef.current) return;
    const container = panoMountRef.current;
    const width = container.clientWidth || 760;
    const height = container.clientHeight || 450;

    const initialNode = streetNodes[startNodeIndex] || streetNodes[0];
    const initialYaw = initialNode.defaultYaw ?? 0;

    sphereStateRef.current.yaw = initialYaw;
    sphereStateRef.current.targetYaw = initialYaw;
    sphereStateRef.current.pitch = 0;
    sphereStateRef.current.targetPitch = 0;
    sphereStateRef.current.walkStep = 0;
    sphereStateRef.current.isHeroSpot = Boolean(initialNode?.isHeroSpot);
    sphereStateRef.current.lungeFovOffset = 0;
    sphereStateRef.current.transition = 1.0;
    sphereStateRef.current.stepDir = 0;
    syncHeadingUi(initialYaw, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(64, width / height, 0.1, 200);
    camera.position.set(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setSize(width, height);
    renderer.setPixelRatio(pixelRatio);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    const textureCache = new Map<string, THREE.Texture>();
    const pendingLoads = new Map<string, Array<(tex: THREE.Texture) => void>>();
    let disposed = false;

    const loadTex = (url: string, repeatX: boolean, onReady: (tex: THREE.Texture) => void) => {
      const cacheKey = `${repeatX ? '360:' : '2d:'}${url}`;
      const cached = textureCache.get(cacheKey);
      if (cached) {
        onReady(cached);
        return;
      }
      const existing = pendingLoads.get(cacheKey);
      if (existing) {
        existing.push(onReady);
        return;
      }
      pendingLoads.set(cacheKey, [onReady]);
      loader.load(url, (rawTex) => {
        if (disposed) {
          rawTex.dispose();
          pendingLoads.delete(cacheKey);
          return;
        }
        rawTex.colorSpace = THREE.SRGBColorSpace;
        rawTex.minFilter = THREE.LinearFilter;
        let finalTex: THREE.Texture = rawTex;
        if (repeatX) {
          rawTex.wrapS = THREE.RepeatWrapping;
          rawTex.wrapT = THREE.ClampToEdgeWrapping;
          finalTex = buildSeamless360Texture(rawTex);
        }
        textureCache.set(cacheKey, finalTex);
        const callbacks = pendingLoads.get(cacheKey) || [];
        pendingLoads.delete(cacheKey);
        callbacks.forEach((cb) => cb(finalTex));
      });
    };

    const resolveNodeMedia = (node: StreetViewNode) => {
      const future360Url = node.futurePano360 || null;
      const isPinnedSpot = Boolean(node.isHeroSpot);
      const beforeUrl = node.beforeImage || (isPinnedSpot && post.afterImage ? post.beforeImage : null);
      const afterUrl = future360Url
        ? null
        : node.futureImage || (isPinnedSpot ? post.afterImage : null) || null;
      return { future360Url, beforeUrl, afterUrl };
    };

    const getSpotParams = (node: StreetViewNode) =>
      new THREE.Vector4(
        node.spotYaw ?? 0.0,
        node.spotPitch ?? 0.0,
        node.spotHalfH ?? 0.72,
        node.spotHalfV ?? 0.44
      );

    const getSpotCrop = (node: StreetViewNode) => {
      const c = node.spotCrop;
      return c ? new THREE.Vector4(c[0], c[1], c[2], c[3]) : new THREE.Vector4(0.0, 0.0, 1.0, 1.0);
    };

    const getMediaKey = (node: StreetViewNode) => {
      const m = resolveNodeMedia(node);
      return `${node.pano360}|${m.future360Url || ''}|${m.beforeUrl || ''}|${m.afterUrl || ''}|${node.spotYaw ?? 0}|${node.spotHalfH ?? 0.72}`;
    };

    const initialMedia = resolveNodeMedia(initialNode);
    const initialSpotParams = getSpotParams(initialNode);
    const initialSpotCrop = getSpotCrop(initialNode);
    let currentMediaKey = getMediaKey(initialNode);

    const uniformState = {
      uPrev360Tex: { value: null as THREE.Texture | null },
      uCurr360Tex: { value: null as THREE.Texture | null },
      uPrevFuture360Tex: { value: null as THREE.Texture | null },
      uCurrFuture360Tex: { value: null as THREE.Texture | null },
      uPrevBeforeTex: { value: null as THREE.Texture | null },
      uPrevAfterTex: { value: null as THREE.Texture | null },
      uCurrBeforeTex: { value: null as THREE.Texture | null },
      uCurrAfterTex: { value: null as THREE.Texture | null },
      uHasPrev360: { value: 0.0 },
      uHasCurr360: { value: 0.0 },
      uHasPrevFuture360: { value: 0.0 },
      uHasCurrFuture360: { value: 0.0 },
      uHasPrevBefore: { value: 0.0 },
      uHasPrevAfter: { value: 0.0 },
      uHasCurrBefore: { value: 0.0 },
      uHasCurrAfter: { value: 0.0 },
      uResolution: { value: new THREE.Vector2(width * pixelRatio, height * pixelRatio) },
      uTransition: { value: 1.0 },
      uStepDir: { value: 0.0 },
      uPrevRoadDolly: { value: initialNode.roadDolly ?? 0.0 },
      uCurrRoadDolly: { value: initialNode.roadDolly ?? 0.0 },
      uSameScene: { value: 1.0 },
      uMix: { value: sphereStateRef.current.futureBlend },
      uWipe: { value: sphereStateRef.current.compareStyle === 'wipe' ? 1.0 : 0.0 },
      uSpotStrength: {
        value:
          sphereStateRef.current.svViewTab === 'original'
            ? 0.0
            : initialMedia.future360Url || post.afterImage
              ? 1.0
              : 0.0,
      },
      uPrevSpotParams: { value: initialSpotParams.clone() },
      uCurrSpotParams: { value: initialSpotParams.clone() },
      uPrevSpotCrop: { value: initialSpotCrop.clone() },
      uCurrSpotCrop: { value: initialSpotCrop.clone() },
    };

    const shaderMat = new THREE.ShaderMaterial({
      uniforms: uniformState,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        #define PI 3.14159265359
        uniform sampler2D uPrev360Tex;
        uniform sampler2D uCurr360Tex;
        uniform sampler2D uPrevFuture360Tex;
        uniform sampler2D uCurrFuture360Tex;
        uniform sampler2D uPrevBeforeTex;
        uniform sampler2D uPrevAfterTex;
        uniform sampler2D uCurrBeforeTex;
        uniform sampler2D uCurrAfterTex;
        uniform float uHasPrev360;
        uniform float uHasCurr360;
        uniform float uHasPrevFuture360;
        uniform float uHasCurrFuture360;
        uniform float uHasPrevBefore;
        uniform float uHasPrevAfter;
        uniform float uHasCurrBefore;
        uniform float uHasCurrAfter;
        uniform vec2 uResolution;
        uniform float uTransition;
        uniform float uStepDir;
        uniform float uPrevRoadDolly;
        uniform float uCurrRoadDolly;
        uniform float uSameScene;
        uniform float uMix;
        uniform float uWipe;
        uniform float uSpotStrength;
        uniform vec4 uPrevSpotParams;
        uniform vec4 uCurrSpotParams;
        uniform vec4 uPrevSpotCrop;
        uniform vec4 uCurrSpotCrop;
        varying vec3 vWorldDir;

        // 移動トランジション中のみ道路中心軸（-Z/+Z）に沿って滑らかに光学フロー移動（到着時はdolly=0の等倍実景）
        vec3 applyRoadDolly(vec3 d, float dolly) {
          if (abs(dolly) < 0.0005) return d;
          vec3 camPos = vec3(0.0, 0.0, dolly);
          float b = dot(camPos, d);
          float c = dot(camPos, camPos) - 1.0;
          float disc = max(0.0, b * b - c);
          float t = -b + sqrt(disc);
          return normalize(camPos + t * d);
        }

        // 平面投稿画像をカード枠なしで周囲の360°風景へ自然に溶け込ませる有機フェザーマスク
        float computeLandscapeBlendMask(vec2 uv) {
          float fadeL = smoothstep(0.0, 0.24, uv.x);
          float fadeR = smoothstep(0.0, 0.24, 1.0 - uv.x);
          float fadeB = smoothstep(0.0, 0.22, uv.y);
          float fadeT = smoothstep(0.0, 0.28, 1.0 - uv.y);
          float edgeMask = fadeL * fadeR * fadeB * fadeT;

          vec2 centered = (uv - vec2(0.5)) * vec2(1.76, 1.82);
          float radial = 1.0 - smoothstep(0.48, 0.98, length(centered));
          float combined = edgeMask * mix(0.62, 1.0, radial);
          return smoothstep(0.0, 1.0, combined);
        }

        vec4 sampleNodeScene(
          vec3 rayDir,
          sampler2D tex360,
          float has360,
          sampler2D texFuture360,
          float hasFuture360,
          sampler2D texBefore,
          float hasBefore,
          sampler2D texAfter,
          float hasAfter,
          vec4 spotParams,
          vec4 spotCrop
        ) {
          float az = atan(rayDir.x, -rayDir.z);
          float el = asin(clamp(rayDir.y, -1.0, 1.0));
          float v360 = clamp(el / PI + 0.5, 0.002, 0.998);
          float u360 = fract(az / (2.0 * PI) + 0.5);

          vec4 envCol = has360 > 0.5
            ? texture2D(tex360, vec2(u360, v360))
            : vec4(0.55, 0.72, 0.88, 1.0);

          // === ケース1：全天球360°×180°未来パノラマ（全方位・全ズームで切れ目ゼロ） ===
          if (hasFuture360 > 0.5) {
            if (uSpotStrength <= 0.01) {
              return envCol;
            }
            vec4 futureEnvCol = texture2D(texFuture360, vec2(u360, v360));
            if (uWipe > 0.5) {
              float screenX = clamp(gl_FragCoord.x / max(1.0, uResolution.x), 0.0, 1.0);
              float edge = smoothstep(uMix - 0.004, uMix + 0.004, screenX);
              vec4 wipeCol = mix(futureEnvCol, envCol, edge);
              float line = 1.0 - smoothstep(0.0, 0.0035, abs(screenX - uMix));
              wipeCol = mix(wipeCol, vec4(1.0, 1.0, 1.0, 0.95), line * 0.9);
              return mix(envCol, wipeCol, uSpotStrength);
            }
            return mix(envCol, futureEnvCol, clamp(uMix * uSpotStrength, 0.0, 1.0));
          }

          // === ケース2：地点ごとの3D球面座標(spotYaw, spotPitch, scale)へ建物領域のみを枠なしで投影 ===
          if (hasAfter > 0.5 && uSpotStrength > 0.01) {
            float cY = cos(spotParams.x);
            float sY = sin(spotParams.x);
            vec3 rotY = vec3(
              rayDir.x * cY + rayDir.z * sY,
              rayDir.y,
              -rayDir.x * sY + rayDir.z * cY
            );
            float cP = cos(spotParams.y);
            float sP = sin(spotParams.y);
            vec3 localDir = vec3(
              rotY.x,
              rotY.y * cP + rotY.z * sP,
              -rotY.y * sP + rotY.z * cP
            );

            if (localDir.z < -0.22) {
              float px = (localDir.x / (-localDir.z)) / (spotParams.z * 1.08) * 0.5 + 0.5;
              float py = (localDir.y / (-localDir.z)) / (spotParams.w * 1.08) * 0.5 + 0.5;

              if (px > 0.0 && px < 1.0 && py > 0.0 && py < 1.0) {
                vec2 clampedUv = clamp(vec2(px, py), vec2(0.002), vec2(0.998));
                float blendMask = computeLandscapeBlendMask(clampedUv);
                if (blendMask > 0.002) {
                  vec2 sampledUv = mix(spotCrop.xy, spotCrop.zw, clampedUv);
                  vec4 cBefore = hasBefore > 0.5 ? texture2D(texBefore, sampledUv) : envCol;
                  vec4 cAfter = texture2D(texAfter, sampledUv);

                  // 外周のなじみ帯で周囲の360°風景の明るさ・色調にゆるやかに馴染ませる
                  float envLum = dot(envCol.rgb, vec3(0.299, 0.587, 0.114));
                  float afterLum = dot(cAfter.rgb, vec3(0.299, 0.587, 0.114));
                  float lumGain = clamp(envLum / max(afterLum, 0.12), 0.78, 1.24);
                  float edgeFactor = (1.0 - blendMask) * 0.45;
                  vec4 harmonizedAfter = vec4(mix(cAfter.rgb, cAfter.rgb * lumGain, edgeFactor), 1.0);

                  if (uWipe > 0.5) {
                    float screenX = clamp(gl_FragCoord.x / max(1.0, uResolution.x), 0.0, 1.0);
                    float edge = smoothstep(uMix - 0.004, uMix + 0.004, screenX);
                    vec4 blendedFuture = mix(envCol, harmonizedAfter, blendMask * uSpotStrength);
                    vec4 blendedOrig = mix(envCol, cBefore, blendMask * uSpotStrength * 0.35);
                    vec4 wipeCol = mix(blendedFuture, blendedOrig, edge);
                    float line = 1.0 - smoothstep(0.0, 0.0035, abs(screenX - uMix));
                    float lineFade = smoothstep(0.0, 0.35, blendMask);
                    return mix(wipeCol, vec4(1.0, 1.0, 1.0, 0.92), line * 0.85 * uSpotStrength * lineFade);
                  }

                  vec4 spotCol = mix(cBefore, harmonizedAfter, uMix);
                  return mix(envCol, spotCol, blendMask * clamp(uMix * uSpotStrength, 0.0, 1.0));
                }
              }
            }
          }
          return envCol;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float t = smoothstep(0.0, 1.0, uTransition);

          // 到着完了（t >= 0.999）時は現在地点の道路位置（uCurrRoadDolly=0 等倍実景）で描画
          if (t >= 0.999) {
            vec3 settledDir = applyRoadDolly(dir, uCurrRoadDolly);
            gl_FragColor = sampleNodeScene(
              settledDir,
              uCurr360Tex, uHasCurr360,
              uCurrFuture360Tex, uHasCurrFuture360,
              uCurrBeforeTex, uHasCurrBefore,
              uCurrAfterTex, uHasCurrAfter,
              uCurrSpotParams, uCurrSpotCrop
            );
            return;
          }

          // 同一360°道路軸上の前進・後退は二重像なしで滑らかに3Dグライド移動
          if (uSameScene > 0.5) {
            float glideDolly = mix(uPrevRoadDolly, uCurrRoadDolly, t);
            vec3 glideDir = applyRoadDolly(dir, glideDolly);
            gl_FragColor = sampleNodeScene(
              glideDir,
              uCurr360Tex, uHasCurr360,
              uCurrFuture360Tex, uHasCurrFuture360,
              uCurrBeforeTex, uHasCurrBefore,
              uCurrAfterTex, uHasCurrAfter,
              uCurrSpotParams, uCurrSpotCrop
            );
            return;
          }

          // 異なる360°実景地点間のGoogle Street View風 前後光学フロー遷移（到着時はdolly=0等倍）
          vec3 prevDir = applyRoadDolly(dir, clamp(uPrevRoadDolly - uStepDir * 0.28 * t, -0.68, 0.68));
          vec3 currDir = applyRoadDolly(dir, clamp(uCurrRoadDolly + uStepDir * 0.26 * (1.0 - t), -0.68, 0.68));

          vec4 prevScene = sampleNodeScene(
            prevDir,
            uPrev360Tex, uHasPrev360,
            uPrevFuture360Tex, uHasPrevFuture360,
            uPrevBeforeTex, uHasPrevBefore,
            uPrevAfterTex, uHasPrevAfter,
            uPrevSpotParams, uPrevSpotCrop
          );
          vec4 currScene = sampleNodeScene(
            currDir,
            uCurr360Tex, uHasCurr360,
            uCurrFuture360Tex, uHasCurrFuture360,
            uCurrBeforeTex, uHasCurrBefore,
            uCurrAfterTex, uHasCurrAfter,
            uCurrSpotParams, uCurrSpotCrop
          );

          float fadeT = smoothstep(0.12, 0.88, t);
          gl_FragColor = mix(prevScene, currScene, fadeT);
        }
      `,
      side: THREE.BackSide,
    });

    // 全ノードの360°パノラマ（現在＆未来）およびフォールバック画像を先読みし、移動を一瞬で滑らかにする
    streetNodes.forEach((n) => {
      loadTex(n.pano360, true, () => {});
      const media = resolveNodeMedia(n);
      if (media.future360Url) loadTex(media.future360Url, true, () => {});
      if (media.beforeUrl) loadTex(media.beforeUrl, false, () => {});
      if (media.afterUrl) loadTex(media.afterUrl, false, () => {});
    });

    loadTex(initialNode.pano360, true, (tex) => {
      uniformState.uCurr360Tex.value = tex;
      uniformState.uPrev360Tex.value = tex;
      uniformState.uHasCurr360.value = 1.0;
      uniformState.uHasPrev360.value = 1.0;
    });

    if (initialMedia.future360Url) {
      loadTex(initialMedia.future360Url, true, (tex) => {
        uniformState.uCurrFuture360Tex.value = tex;
        uniformState.uPrevFuture360Tex.value = tex;
        uniformState.uHasCurrFuture360.value = 1.0;
        uniformState.uHasPrevFuture360.value = 1.0;
      });
    }

    if (initialMedia.beforeUrl) {
      loadTex(initialMedia.beforeUrl, false, (tex) => {
        uniformState.uCurrBeforeTex.value = tex;
        uniformState.uPrevBeforeTex.value = tex;
        uniformState.uHasCurrBefore.value = 1.0;
        uniformState.uHasPrevBefore.value = 1.0;
      });
    }

    if (initialMedia.afterUrl) {
      loadTex(initialMedia.afterUrl, false, (tex) => {
        uniformState.uCurrAfterTex.value = tex;
        uniformState.uPrevAfterTex.value = tex;
        uniformState.uHasCurrAfter.value = 1.0;
        uniformState.uHasPrevAfter.value = 1.0;
      });
    }

    const sphere = new THREE.Mesh(new THREE.SphereGeometry(50, 80, 48), shaderMat);
    scene.add(sphere);

    // === Google Street View風 路面上の白い3D進行矢印（Chevrons） ===
    const chevronTex = buildChevronTexture();
    const fwdMat = new THREE.MeshBasicMaterial({
      map: chevronTex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthTest: false,
    });
    const bwdMat = new THREE.MeshBasicMaterial({
      map: chevronTex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthTest: false,
    });

    const chevronGeo = new THREE.PlaneGeometry(2.1, 2.1);

    // 前進矢印（道路前方 -Z に寝かせて配置）
    const fwdArrow = new THREE.Mesh(chevronGeo, fwdMat);
    fwdArrow.rotation.x = -Math.PI / 2;
    fwdArrow.position.set(0, -2.55, -7.2);
    fwdArrow.renderOrder = 10;
    scene.add(fwdArrow);

    // 後退矢印（道路後方 +Z に寝かせて配置）
    const bwdArrow = new THREE.Mesh(chevronGeo, bwdMat);
    bwdArrow.rotation.x = -Math.PI / 2;
    bwdArrow.rotation.z = Math.PI;
    bwdArrow.position.set(0, -2.55, 7.2);
    bwdArrow.renderOrder = 10;
    scene.add(bwdArrow);

    // 前進・後退とも上限なく連続移動できるため、路面矢印を常時表示
    fwdArrow.visible = true;
    bwdArrow.visible = true;

    let navToken = 0;

    // ノード移動時のGoogle Street View風 光学フロー前進・後退＆地点実景切替ハンドラ
    loadNodeTextureRef.current = (nextStep: number, direction: 1 | -1 | 0, overrideYaw?: number) => {
      const targetNode = resolveNodeAtStep(nextStep);
      navToken += 1;
      const myToken = navToken;

      // 現在の地点シーン（360°現在＆未来パノラマ＋フォールバックテクスチャ）をPrevへ退避
      const nextMediaKey = getMediaKey(targetNode);
      const isSameScene = nextMediaKey === currentMediaKey;
      currentMediaKey = nextMediaKey;

      const prevDolly = uniformState.uCurrRoadDolly.value;
      const nextDolly = targetNode.roadDolly ?? 0.0;
      const movingVisuallyInDirection =
        direction > 0
          ? nextDolly < prevDolly - 0.01
          : direction < 0
            ? nextDolly > prevDolly + 0.01
            : true;
      const useSameSceneGlide = isSameScene && movingVisuallyInDirection;

      uniformState.uPrevRoadDolly.value = prevDolly;
      uniformState.uCurrRoadDolly.value = nextDolly;
      uniformState.uSameScene.value = useSameSceneGlide ? 1.0 : 0.0;
      uniformState.uPrevSpotParams.value.copy(uniformState.uCurrSpotParams.value);
      uniformState.uCurrSpotParams.value.copy(getSpotParams(targetNode));
      uniformState.uPrevSpotCrop.value.copy(uniformState.uCurrSpotCrop.value);
      uniformState.uCurrSpotCrop.value.copy(getSpotCrop(targetNode));

      uniformState.uPrev360Tex.value = uniformState.uCurr360Tex.value;
      uniformState.uHasPrev360.value = uniformState.uHasCurr360.value;
      uniformState.uPrevFuture360Tex.value = uniformState.uCurrFuture360Tex.value;
      uniformState.uHasPrevFuture360.value = uniformState.uHasCurrFuture360.value;
      uniformState.uPrevBeforeTex.value = uniformState.uCurrBeforeTex.value;
      uniformState.uHasPrevBefore.value = uniformState.uHasCurrBefore.value;
      uniformState.uPrevAfterTex.value = uniformState.uCurrAfterTex.value;
      uniformState.uHasPrevAfter.value = uniformState.uHasCurrAfter.value;

      // 移動時の視線方向：真正面指定があればその方位へ、それ以外は道路正面（または後方歩行時は180°）へ滑らかに向ける
      const curYaw = sphereStateRef.current.targetYaw;
      const normYaw = ((curYaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const facingBack = normYaw > Math.PI * 0.65 && normYaw < Math.PI * 1.35;
      const desiredModYaw =
        overrideYaw !== undefined
          ? overrideYaw
          : facingBack && direction < 0
            ? targetNode.isHeroSpot && targetNode.frontFaceYaw !== undefined
              ? targetNode.frontFaceYaw
              : Math.PI
            : targetNode.defaultYaw ?? 0;
      const alignedYaw = computeShortestTargetYaw(curYaw, desiredModYaw);
      sphereStateRef.current.targetYaw = alignedYaw;
      sphereStateRef.current.targetPitch = 0;

      sphereStateRef.current.walkStep = nextStep;
      sphereStateRef.current.isHeroSpot = Boolean(targetNode.isHeroSpot);
      sphereStateRef.current.stepDir = direction;
      sphereStateRef.current.transition = 0.0;
      // 移動中のみ軽く前進感を与え、到着時には元のFOV（等倍）へ戻る
      sphereStateRef.current.lungeFovOffset = direction > 0 ? -5 : direction < 0 ? 4 : 0;
      syncHeadingUi(alignedYaw, nextStep);

      const nextMedia = resolveNodeMedia(targetNode);

      loadTex(targetNode.pano360, true, (tex) => {
        if (myToken !== navToken) return;
        uniformState.uCurr360Tex.value = tex;
        uniformState.uHasCurr360.value = 1.0;
      });

      if (nextMedia.future360Url) {
        loadTex(nextMedia.future360Url, true, (tex) => {
          if (myToken !== navToken) return;
          uniformState.uCurrFuture360Tex.value = tex;
          uniformState.uHasCurrFuture360.value = 1.0;
        });
      } else {
        uniformState.uCurrFuture360Tex.value = null;
        uniformState.uHasCurrFuture360.value = 0.0;
      }

      if (nextMedia.beforeUrl) {
        loadTex(nextMedia.beforeUrl, false, (tex) => {
          if (myToken !== navToken) return;
          uniformState.uCurrBeforeTex.value = tex;
          uniformState.uHasCurrBefore.value = 1.0;
        });
      } else {
        uniformState.uCurrBeforeTex.value = null;
        uniformState.uHasCurrBefore.value = 0.0;
      }

      if (nextMedia.afterUrl) {
        loadTex(nextMedia.afterUrl, false, (tex) => {
          if (myToken !== navToken) return;
          uniformState.uCurrAfterTex.value = tex;
          uniformState.uHasCurrAfter.value = 1.0;
        });
      } else {
        uniformState.uCurrAfterTex.value = null;
        uniformState.uHasCurrAfter.value = 0.0;
      }
    };

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let isDragging = false;
    let moved = false;
    let lastX = 0;
    let lastY = 0;
    let hoveredArrow: 'fwd' | 'bwd' | null = null;
    const domEl = renderer.domElement;

    const updateHeadingUi = (yawRad: number) => {
      syncHeadingUi(yawRad);
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      moved = false;
      lastX = e.clientX;
      lastY = e.clientY;
      domEl.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = domEl.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;
      pointer.x = (relX / rect.width) * 2 - 1;
      pointer.y = -(relY / rect.height) * 2 + 1;

      if (isDragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
        lastX = e.clientX;
        lastY = e.clientY;

        sphereStateRef.current.targetYaw -= dx * 0.0042;
        sphereStateRef.current.targetPitch = Math.max(
          -1.36,
          Math.min(1.36, sphereStateRef.current.targetPitch + dy * 0.0038)
        );
        updateHeadingUi(sphereStateRef.current.targetYaw);
        setRoadCursor((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }

      // 路面3D矢印のホバー判定
      raycaster.setFromCamera(pointer, camera);
      const activeArrows: THREE.Object3D[] = [];
      if (fwdArrow.visible) activeArrows.push(fwdArrow);
      if (bwdArrow.visible) activeArrows.push(bwdArrow);
      const hits = raycaster.intersectObjects(activeArrows, false);

      if (hits.length > 0) {
        const hitObj = hits[0].object;
        if (hitObj === fwdArrow) {
          hoveredArrow = 'fwd';
          const next = resolveNodeAtStep(sphereStateRef.current.walkStep + 1);
          setHoverHint(`前へ進む：${next.label}`);
        } else {
          hoveredArrow = 'bwd';
          const prev = resolveNodeAtStep(sphereStateRef.current.walkStep - 1);
          setHoverHint(`後ろへ戻る：${prev.label}`);
        }
        setRoadCursor((p) => (p.visible ? { ...p, visible: false } : p));
        return;
      }

      hoveredArrow = null;

      // 道路方向（前方±35°または後方±35°）を向いている時のみ下部路面ホバーで楕円ディスクを表示（海側や建物真正面での誤移動を防止）
      const normYaw =
        ((sphereStateRef.current.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const distFromFront = Math.min(normYaw, Math.PI * 2 - normYaw);
      const distFromBack = Math.abs(normYaw - Math.PI);
      const lookingAlongRoad =
        !sphereStateRef.current.facingProjectFront &&
        (distFromFront < 0.62 || distFromBack < 0.62);
      const inRoadBand = lookingAlongRoad && relY > rect.height * 0.62 && relY < rect.height * 0.9;
      if (inRoadBand) {
        setRoadCursor({ x: relX, y: relY, visible: true });
        const facingBack = distFromBack < 0.62;
        const targetStep = facingBack
          ? sphereStateRef.current.walkStep - 1
          : sphereStateRef.current.walkStep + 1;
        const dest = resolveNodeAtStep(targetStep);
        setHoverHint(`クリックで移動 → ${dest.label}`);
      } else {
        setRoadCursor((p) => (p.visible ? { ...p, visible: false } : p));
        setHoverHint(null);
      }
    };

    const onPointerLeave = () => {
      hoveredArrow = null;
      setHoverHint(null);
      setRoadCursor((p) => (p.visible ? { ...p, visible: false } : p));
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      if (moved) return;

      const rect = domEl.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;
      pointer.x = (relX / rect.width) * 2 - 1;
      pointer.y = -(relY / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      // 1. 路面3D矢印クリックで移動
      const activeArrows: THREE.Object3D[] = [];
      if (fwdArrow.visible) activeArrows.push(fwdArrow);
      if (bwdArrow.visible) activeArrows.push(bwdArrow);
      const arrowHits = raycaster.intersectObjects(activeArrows, false);
      if (arrowHits.length > 0) {
        if (arrowHits[0].object === fwdArrow) {
          stepForward();
        } else {
          stepBackward();
        }
        return;
      }

      // 2. 道路方向を向いている時の路面クリックで道路に沿って上限なく移動（海側・建物真正面を向いている時は誤移動しない）
      if (!sphereStateRef.current.facingProjectFront && relY > rect.height * 0.62 && relY < rect.height * 0.9) {
        const normYaw =
          ((sphereStateRef.current.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const distFromFront = Math.min(normYaw, Math.PI * 2 - normYaw);
        const distFromBack = Math.abs(normYaw - Math.PI);
        if (distFromBack < 0.62) {
          stepBackward();
          return;
        }
        if (distFromFront < 0.62) {
          stepForward();
          return;
        }
      }

      // 3. 「未来ストリートビュー」表示中にピン固定スポットの建物部分をタップした場合は投稿詳細モーダルを開く
      if (sphereStateRef.current.svViewTab === 'future' && sphereStateRef.current.isHeroSpot) {
        onOpenDetail(post.id);
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setFov((prev) => Math.max(30, Math.min(82, prev + (e.deltaY > 0 ? 4 : -4))));
    };

    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('pointermove', onPointerMove);
    domEl.addEventListener('pointerup', onPointerUp);
    domEl.addEventListener('pointerleave', onPointerLeave);
    domEl.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 760;
      const h = container.clientHeight || 450;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h);
      uniformState.uResolution.value.set(w * dpr, h * dpr);
    };
    window.addEventListener('resize', onResize);

    let animId = 0;
    let pulseT = 0;
    const pinDirVec = new THREE.Vector3();
    const animate = () => {
      animId = requestAnimationFrame(animate);
      pulseT += 0.04;

      sphereStateRef.current.yaw +=
        (sphereStateRef.current.targetYaw - sphereStateRef.current.yaw) * 0.16;
      sphereStateRef.current.pitch +=
        (sphereStateRef.current.targetPitch - sphereStateRef.current.pitch) * 0.16;

      // 移動クロスフェード＆ズーム前進スプリング
      if (sphereStateRef.current.transition < 1.0) {
        sphereStateRef.current.transition = Math.min(1.0, sphereStateRef.current.transition + 0.055);
      }
      sphereStateRef.current.lungeFovOffset *= 0.87;
      if (Math.abs(sphereStateRef.current.lungeFovOffset) < 0.05) {
        sphereStateRef.current.lungeFovOffset = 0;
      }

      const desiredFov = Math.max(
        28,
        Math.min(84, sphereStateRef.current.fov + sphereStateRef.current.lungeFovOffset)
      );
      if (Math.abs(camera.fov - desiredFov) > 0.1) {
        camera.fov += (desiredFov - camera.fov) * 0.22;
        camera.updateProjectionMatrix();
      }

      const y = sphereStateRef.current.yaw;
      const p = sphereStateRef.current.pitch;
      camera.lookAt(
        Math.sin(y) * Math.cos(p) * 10,
        Math.sin(p) * 10,
        -Math.cos(y) * Math.cos(p) * 10
      );
      camera.updateMatrixWorld();

      // 3D空間ピン：プロジェクト建物の屋根上にピンをリアルタイム投影
      const pinEl = projectPinElRef.current;
      if (pinEl) {
        const currNode = resolveNodeAtStep(sphereStateRef.current.walkStep);
        const pinYawVal =
          currNode.pinYaw ?? (currNode.futureImage ? currNode.spotYaw : undefined);
        const pinPitchVal =
          currNode.pinPitch ??
          (currNode.futureImage && currNode.spotYaw !== undefined
            ? (currNode.spotPitch ?? 0) + 0.26
            : undefined);
        const showPin =
          sphereStateRef.current.svViewTab === 'future' &&
          !post.arStatus?.isReportedHidden &&
          pinYawVal !== undefined &&
          pinPitchVal !== undefined;

        if (showPin) {
          const py = pinYawVal!;
          const pp = pinPitchVal!;
          const rawT = sphereStateRef.current.transition;
          const smoothT = rawT * rawT * (3 - 2 * rawT);
          const dolly =
            rawT < 0.999 && uniformState.uSameScene.value > 0.5
              ? uniformState.uPrevRoadDolly.value +
                (uniformState.uCurrRoadDolly.value - uniformState.uPrevRoadDolly.value) * smoothT
              : (currNode.roadDolly ?? 0);
          const sx = Math.sin(py) * Math.cos(pp);
          const sy = Math.sin(pp);
          const sz = -Math.cos(py) * Math.cos(pp);
          pinDirVec.set(sx, sy, sz - dolly).normalize().multiplyScalar(10);
          pinDirVec.project(camera);

          if (pinDirVec.z < 1 && Math.abs(pinDirVec.x) <= 1.05 && Math.abs(pinDirVec.y) <= 1.05) {
            const cw = container.clientWidth || 760;
            const ch = container.clientHeight || 450;
            const px = (pinDirVec.x * 0.5 + 0.5) * cw;
            const pyScreen = (-pinDirVec.y * 0.5 + 0.5) * ch;
            const bobY = Math.sin(pulseT * 1.4) * 2.5;
            pinEl.style.opacity = '1';
            pinEl.style.pointerEvents = 'auto';
            pinEl.style.transform = `translate3d(${px.toFixed(1)}px, ${(pyScreen + bobY).toFixed(1)}px, 0) translate(-50%, -100%)`;
          } else {
            pinEl.style.opacity = '0';
            pinEl.style.pointerEvents = 'none';
          }
        } else {
          pinEl.style.opacity = '0';
          pinEl.style.pointerEvents = 'none';
        }
      }

      // 「未来ストリートビュー」タブでは各地点のピン固定メディア（uHasCurrFuture360 / uHasCurrAfter）に従い描画
      // （通過地点はメディア未設定のため、移動トランジションでピン地点が後方へ過ぎ去り、到着後は実景360°のみになる）
      // 「元のストリートビュー」タブでは全地点で元の360°街並みのみを表示
      const isOriginalTab = sphereStateRef.current.svViewTab === 'original';
      const targetSpotStrength = isOriginalTab ? 0.0 : 1.0;

      uniformState.uStepDir.value = sphereStateRef.current.stepDir;
      uniformState.uSpotStrength.value +=
        (targetSpotStrength - uniformState.uSpotStrength.value) * 0.16;
      uniformState.uTransition.value = sphereStateRef.current.transition;
      uniformState.uMix.value = sphereStateRef.current.futureBlend;
      uniformState.uWipe.value = sphereStateRef.current.compareStyle === 'wipe' ? 1.0 : 0.0;

      // 3D路面矢印のホバー＆脈動アニメーション
      const fwdScale = hoveredArrow === 'fwd' ? 1.24 : 1.0 + Math.sin(pulseT) * 0.05;
      const bwdScale = hoveredArrow === 'bwd' ? 1.24 : 1.0 + Math.sin(pulseT + 1.5) * 0.05;
      fwdArrow.scale.set(fwdScale, fwdScale, 1);
      bwdArrow.scale.set(bwdScale, bwdScale, 1);
      fwdMat.color.set(hoveredArrow === 'fwd' ? '#6EE7B7' : '#FFFFFF');
      bwdMat.color.set(hoveredArrow === 'bwd' ? '#6EE7B7' : '#FFFFFF');

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      domEl.removeEventListener('pointerdown', onPointerDown);
      domEl.removeEventListener('pointermove', onPointerMove);
      domEl.removeEventListener('pointerup', onPointerUp);
      domEl.removeEventListener('pointerleave', onPointerLeave);
      domEl.removeEventListener('wheel', onWheel);
      loadNodeTextureRef.current = null;
      chevronTex.dispose();
      chevronGeo.dispose();
      fwdMat.dispose();
      bwdMat.dispose();
      shaderMat.dispose();
      textureCache.forEach((t) => t.dispose());
      renderer.dispose();
    };
  }, [
    mode,
    post.id,
    post.beforeImage,
    post.afterImage,
    streetNodes,
    startNodeIndex,
    resolveNodeAtStep,
    syncHeadingUi,
    onOpenDetail,
    stepForward,
    stepBackward,
  ]);

  const googleStreetViewExternalUrl = post.location
    ? `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${currentNode.lat},${currentNode.lng}&heading=${yawDeg}`
    : null;

  const googleSpatial = useMemo(() => {
    const loc = post.location;
    if (!loc || !googlePos) {
      return { bearing: targetHeading, distanceMeters: 0, distanceScale: 1, distanceOpacity: 1 };
    }
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(loc.lat - googlePos.lat);
    const dLng = toRad(loc.lng - googlePos.lng);
    const lat1 = toRad(googlePos.lat);
    const lat2 = toRad(loc.lat);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const distanceMeters = 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    if (distanceMeters <= 4) {
      return { bearing: targetHeading, distanceMeters, distanceScale: 1, distanceOpacity: 1 };
    }
    const y = Math.sin(dLng) * Math.cos(lat2);
    const x =
      Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
    const bearing = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
    const distanceScale = Math.max(0.28, Math.min(1.25, 20 / Math.max(14, distanceMeters)));
    const distanceOpacity =
      distanceMeters > 95 ? 0 : distanceMeters > 55 ? Math.max(0, 1 - (distanceMeters - 55) / 40) : 1;
    return { bearing, distanceMeters, distanceScale, distanceOpacity };
  }, [post.location, googlePos, targetHeading]);

  const headingDiff = ((googleSpatial.bearing - googlePov.heading + 540) % 360) - 180;
  const googleOverlayVisible =
    svViewTab === 'future' &&
    Math.abs(headingDiff) < 55 &&
    googleSpatial.distanceOpacity > 0.05 &&
    Boolean(post.afterImage) &&
    futureBlend > 5;
  const googleOverlayX = headingDiff * 9;
  const googleOverlayY = googlePov.pitch * 6;
  const googleOverlayScale =
    Math.max(0.75, Math.min(1.6, 0.9 + googlePov.zoom * 0.22)) * googleSpatial.distanceScale;

  const currentNodeHasFuture = Boolean(
    currentNode.futurePano360 || currentNode.futureImage || (currentNode.isHeroSpot && post.afterImage)
  );
  const activeWrappedIdx =
    streetNodes.length > 0
      ? (((startNodeIndex + walkStep) % streetNodes.length) + streetNodes.length) %
        streetNodes.length
      : 0;

  const faceFrontSpot = () => {
    const frontYaw = currentNode.defaultYaw ?? 0;
    const nextYaw = computeShortestTargetYaw(sphereStateRef.current.targetYaw, frontYaw);
    sphereStateRef.current.targetYaw = nextYaw;
    sphereStateRef.current.targetPitch = 0;
    syncHeadingUi(nextYaw);
  };

  const faceProjectFront = () => {
    const heroNode = streetNodes[heroNodeIndex] || streetNodes[0];
    const desiredFrontYaw = heroNode.frontFaceYaw ?? -1.57;
    setFov(64);
    if (sphereStateRef.current.walkStep !== heroStep) {
      navigateToStep(heroStep, desiredFrontYaw);
      return;
    }
    const nextYaw = computeShortestTargetYaw(sphereStateRef.current.targetYaw, desiredFrontYaw);
    sphereStateRef.current.targetYaw = nextYaw;
    sphereStateRef.current.targetPitch = 0;
    syncHeadingUi(nextYaw, heroStep);
  };

  const turnAround180 = () => {
    const cur = sphereStateRef.current.targetYaw;
    const normCur = ((cur % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const distFromFront = Math.min(normCur, Math.PI * 2 - normCur);

    let nextYaw: number;
    if (stepsFromHero > 0 && distFromFront <= 0.95) {
      // ピン地点を通過後に振り返る際は、道路後方＋左路肩（振り返ると右側）のピン地点がちょうど収まる角度へ回転
      const pinRearOffset = stepsFromHero <= 2 ? 0.58 : 0.22;
      nextYaw = computeShortestTargetYaw(cur, Math.PI + pinRearOffset);
    } else if (distFromFront > 0.95) {
      // すでに横向き・後ろ向きの場合は道路正面へ戻す
      nextYaw = computeShortestTargetYaw(cur, currentNode.defaultYaw ?? 0);
    } else {
      nextYaw = cur + Math.PI;
    }
    sphereStateRef.current.targetYaw = nextYaw;
    sphereStateRef.current.targetPitch = 0;
    syncHeadingUi(nextYaw);
  };

  return (
    <div className="relative bg-stone-950 overflow-hidden select-none">
      {/* 上部タブバー：「✨ 未来ストリートビュー」 / 「📷 元のストリートビュー」 切替 */}
      <div className="bg-stone-900 border-b border-stone-800 px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
        {mode === 'google_embed' && !post.afterImage ? (
          <div className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5 px-2 py-1">
            <Compass className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="truncate max-w-[260px] sm:max-w-md">
              {post.location?.spotName || post.title}（ストリートビュー）
            </span>
          </div>
        ) : (
          <div className="inline-flex bg-stone-950 p-1 rounded-xl border border-stone-700 text-xs sm:text-sm font-bold">
            <button
              type="button"
              onClick={() => setSvViewTab('future')}
              className={`px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer ${
                svViewTab === 'future'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>未来ストリートビュー</span>
            </button>
            <button
              type="button"
              onClick={() => setSvViewTab('original')}
              className={`px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer ${
                svViewTab === 'original'
                  ? 'bg-sky-600 text-white shadow'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              <Compass className="w-4 h-4" />
              <span>元のストリートビュー</span>
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onExitStreetView}
          className="px-3 py-1.5 rounded-lg bg-white hover:bg-stone-100 text-stone-900 font-bold text-xs sm:text-sm flex items-center gap-1 cursor-pointer"
        >
          <MapIcon className="w-4 h-4 text-emerald-700" />
          地図へ戻る
        </button>
      </div>

      {/* ストリートビュー本体の相対コンテナ */}
      <div className="relative">
      {/* ビューポート本体：本物の Google Street View API / 実写Google Street View埋め込み / 全天球360°未来ストリートビュー */}
      {mode === 'google' ? (
        <div className="relative w-full h-[400px] sm:h-[480px]">
          <div ref={googlePanoRef} className="w-full h-full" />

          {googleOverlayVisible && post.afterImage && (
            <button
              type="button"
              onClick={() => onOpenDetail(post.id)}
              style={{
                transform: `translate(calc(-50% + ${googleOverlayX}px), calc(-50% + ${googleOverlayY}px)) perspective(900px) rotateY(${-headingDiff * 0.45}deg) scale(${googleOverlayScale})`,
                opacity: (futureBlend / 100) * googleSpatial.distanceOpacity,
                WebkitMaskImage:
                  'radial-gradient(ellipse 64% 62% at 50% 50%, rgba(0,0,0,1) 44%, rgba(0,0,0,0.65) 68%, rgba(0,0,0,0) 96%)',
                maskImage:
                  'radial-gradient(ellipse 64% 62% at 50% 50%, rgba(0,0,0,1) 44%, rgba(0,0,0,0.65) 68%, rgba(0,0,0,0) 96%)',
              }}
              className="absolute top-1/2 left-1/2 z-10 w-[82%] max-w-[540px] aspect-[16/10] cursor-pointer transition-transform duration-75"
              title="タップで投稿詳細を開く"
            >
              <img
                src={post.afterImage}
                alt={post.title}
                className="w-full h-full object-cover"
              />
            </button>
          )}
        </div>
      ) : mode === 'google_embed' && post.location ? (
        <div className="relative w-full h-[400px] sm:h-[480px] bg-stone-900">
          <iframe
            key={`${post.id}-${post.location.lat}-${post.location.lng}`}
            title={`${post.location.spotName || post.title} ストリートビュー`}
            src={`https://maps.google.com/maps?layer=c&cbll=${post.location.lat},${post.location.lng}&cbp=12,${post.location.streetViewHeading ?? 0},0,0,0&hl=ja&output=svembed`}
            className="w-full h-full border-0"
            allowFullScreen
            loading="eager"
            referrerPolicy="no-referrer-when-downgrade"
          />

          {svViewTab === 'future' && post.afterImage && (
            <button
              type="button"
              onClick={() => onOpenDetail(post.id)}
              className="absolute bottom-4 left-4 z-10 w-56 sm:w-72 rounded-2xl overflow-hidden border-2 border-emerald-400 shadow-2xl bg-stone-950/90 text-left cursor-pointer hover:scale-[1.02] transition"
              title="タップで投稿詳細を見る"
            >
              <div className="px-2.5 py-1 bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> この場所の未来イメージ
              </div>
              <img
                src={post.afterImage}
                alt={post.title}
                className="w-full h-32 sm:h-40 object-cover"
              />
            </button>
          )}
        </div>
      ) : (
        <div className="relative w-full h-[400px] sm:h-[480px] overflow-hidden">
          <div
            ref={panoMountRef}
            className={`w-full h-full ${
              hoverHint ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
            }`}
          />

          {/* 3D空間投影：プロジェクト画像であることを示すピン（建物の屋根上に追従表示） */}
          <button
            ref={projectPinElRef}
            id="sv-project-pin"
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenDetail(post.id);
            }}
            style={{ opacity: 0, pointerEvents: 'none', top: 0, left: 0 }}
            title={`${post.title}（クリックで詳細を開く）`}
            className="absolute z-20 flex flex-col items-center cursor-pointer group transition-opacity duration-200"
          >
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-600/95 group-hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm border-2 border-yellow-300 shadow-[0_4px_16px_rgba(0,0,0,0.45)] whitespace-nowrap">
              <MapPin className="w-4 h-4 text-yellow-300 fill-yellow-300/30 shrink-0" />
              <span>✨ プロジェクト</span>
            </span>
            <span className="w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-t-[11px] border-t-yellow-300 -mt-[1px] drop-shadow" />
            <span className="w-2.5 h-2.5 rounded-full bg-yellow-300 border-2 border-emerald-800 shadow mt-0.5" />
          </button>

          {/* Google Street View 定番：路面ホバー時の白い透視楕円ディスク */}
          {roadCursor.visible && (
            <div
              style={{
                left: roadCursor.x,
                top: roadCursor.y,
                transform: 'translate(-50%, -50%) perspective(220px) rotateX(68deg)',
              }}
              className="pointer-events-none absolute z-10 w-16 h-16 rounded-full border-[3px] border-white/90 bg-white/25 shadow-[0_0_16px_rgba(255,255,255,0.5)]"
            />
          )}

          {/* 路面ホバー・矢印ホバー時の行き先ツールチップ */}
          {hoverHint && (
            <div className="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 z-20 bg-stone-950/88 text-white px-3.5 py-1.5 rounded-full text-xs font-bold border border-emerald-400/60 shadow-lg whitespace-nowrap">
              🚶 {hoverHint}
            </div>
          )}
        </div>
      )}

      {googleError && (
        <div className="absolute top-3 left-3 right-3 sm:right-auto z-20 bg-amber-950/90 text-amber-100 border border-amber-400/50 rounded-xl px-3 py-2 text-xs font-bold max-w-md">
          ⚠️ {googleError}
        </div>
      )}

      {/* 右下：ズームボタン */}
      {mode === 'photo3d' && (
        <div className="absolute right-3 bottom-4 z-20 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => setFov((f) => Math.max(30, f - 7))}
            className="w-9 h-9 rounded-lg bg-stone-950/80 hover:bg-stone-800 text-white border border-white/20 flex items-center justify-center shadow cursor-pointer"
            aria-label="ズームイン"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setFov((f) => Math.min(82, f + 7))}
            className="w-9 h-9 rounded-lg bg-stone-950/80 hover:bg-stone-800 text-white border border-white/20 flex items-center justify-center shadow cursor-pointer"
            aria-label="ズームアウト"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
        </div>
      )}
      </div>

      {/* 下部バー：QRでAR体験ボタンのみ表示 */}
      {post.arStatus?.isCooperativeSpot && !post.arStatus?.isReportedHidden && onOpenArCamera && (
        <div className="bg-stone-950 border-t border-stone-800 px-4 py-3 text-white flex items-center justify-end">
          <button
            type="button"
            onClick={() => onOpenArCamera(post)}
            className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" /> QRでAR体験
          </button>
        </div>
      )}
    </div>
  );
}
