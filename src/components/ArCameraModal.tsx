import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  AlertTriangle,
  Box,
  Camera,
  CheckCircle2,
  Compass,
  Images,
  Info,
  Move,
  Rotate3d,
  RotateCcw,
  ShieldCheck,
  Ticket,
  X,
} from 'lucide-react';
import { getCooperativeSpotLabel } from '../data/municipalities';
import { ArStamp, Post, Project } from '../types/app';

interface ArProjectTab {
  id: string;
  label: string;
  subLabel: string;
  imageUrl: string;
  postId?: string;
}

interface ArCameraModalProps {
  post: Post | null;
  allPosts: Post[];
  projects: Project[];
  stamps: ArStamp[];
  autoStartFromQr?: boolean;
  onClose: () => void;
  onOpenDetail: (postId: string) => void;
  onEarnStamp: (post: Post) => void;
  onOpenStampModal: () => void;
  onShowToast: (msg: string) => void;
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function ArCameraModal({
  post,
  allPosts,
  projects,
  stamps,
  autoStartFromQr = false,
  onClose,
  onOpenDetail,
  onEarnStamp,
  onOpenStampModal,
  onShowToast,
}: ArCameraModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const webglMountRef = useRef<HTMLDivElement | null>(null);
  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const facadeMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const stampedForPostRef = useRef<string | null>(null);

  const [safetyConfirmed, setSafetyConfirmed] = useState(false);
  const [showQrSafetyBanner, setShowQrSafetyBanner] = useState(false);
  const [justStamped, setJustStamped] = useState(false);
  const [cameraMode, setCameraMode] = useState<'pending' | 'live' | 'fallback'>('pending');
  const [distanceLabel, setDistanceLabel] = useState<string>('現在地を確認中...');

  // ARで切り替える投稿プロジェクト画像タブ
  const arTabs = useMemo<ArProjectTab[]>(() => {
    if (!post) return [];
    const tabs: ArProjectTab[] = [];
    const seenUrls = new Set<string>();

    const pushTab = (tab: ArProjectTab) => {
      if (!tab.imageUrl) return;
      tabs.push(tab);
      seenUrls.add(tab.imageUrl);
    };

    // 1. このスポットのメイン未来図／写真
    const mainImg = post.afterImage || post.beforeImage;
    if (mainImg) {
      pushTab({
        id: `post_main_${post.id}`,
        label: post.title,
        subLabel: `${post.authorName}（メイン提案）`,
        imageUrl: mainImg,
        postId: post.id,
      });
    }

    // 2. この投稿に寄せられたコメント画像提案
    post.comments.forEach((c) => {
      if (c.image && !seenUrls.has(c.image)) {
        pushTab({
          id: `comment_${c.id}`,
          label: `${c.authorName}のアイデア画像`,
          subLabel: 'コメント提案',
          imageUrl: c.image,
          postId: post.id,
        });
      }
    });

    // 3. 同じ地域で進行中の活動（プロジェクト）画像
    projects
      .filter((pr) => pr.municipality === post.municipality && pr.image)
      .forEach((pr) => {
        if (!seenUrls.has(pr.image)) {
          pushTab({
            id: `proj_${pr.id}`,
            label: pr.title,
            subLabel: '進んでいる活動',
            imageUrl: pr.image,
          });
        }
      });

    // 4. 同じ地域に投稿された他のプロジェクト・投稿の画像（通報非表示を除く）
    allPosts
      .filter(
        (p) =>
          p.id !== post.id &&
          p.municipality === post.municipality &&
          !p.arStatus?.isReportedHidden &&
          (p.afterImage || p.beforeImage)
      )
      .forEach((p) => {
        const img = (p.afterImage || p.beforeImage)!;
        if (!seenUrls.has(img)) {
          pushTab({
            id: `post_${p.id}`,
            label: p.title,
            subLabel: `${p.authorName}の投稿`,
            imageUrl: img,
            postId: p.id,
          });
        }
      });

    // 5. 他地域の公開投稿プロジェクト画像も比較候補として追加（タブ切替を体験しやすく）
    if (tabs.length < 3) {
      allPosts
        .filter(
          (p) =>
            p.id !== post.id &&
            p.municipality !== post.municipality &&
            !p.arStatus?.isReportedHidden &&
            (p.afterImage || p.beforeImage)
        )
        .forEach((p) => {
          const img = (p.afterImage || p.beforeImage)!;
          if (!seenUrls.has(img)) {
            pushTab({
              id: `other_post_${p.id}`,
              label: p.title,
              subLabel: p.municipality,
              imageUrl: img,
              postId: p.id,
            });
          }
        });
    }

    return tabs;
  }, [post, allPosts, projects]);

  const [activeTabId, setActiveTabId] = useState<string>('');

  useEffect(() => {
    if (arTabs.length > 0 && !arTabs.some((t) => t.id === activeTabId)) {
      setActiveTabId(arTabs[0].id);
    }
  }, [arTabs, activeTabId]);

  const activeTab = arTabs.find((t) => t.id === activeTabId) || arTabs[0] || null;

  // 3D空間配置コントロール
  const [dragMode, setDragMode] = useState<'rotate' | 'move'>('rotate');
  const [rotYDeg, setRotYDeg] = useState<number>(-14);
  const [distanceZ, setDistanceZ] = useState<number>(10.5);
  const [opacity, setOpacity] = useState<number>(0.9);
  const [gyroEnabled, setGyroEnabled] = useState<boolean>(false);
  const [capturedPhotoUrl, setCapturedPhotoUrl] = useState<string | null>(null);

  const arStateRef = useRef({
    posX: 0,
    posY: -0.6,
    posZ: -10.5,
    rotY: (-14 * Math.PI) / 180,
    rotX: 0.08,
    opacity: 0.9,
    gyroYaw: 0,
    gyroPitch: 0,
    dragMode: 'rotate' as 'rotate' | 'move',
  });

  useEffect(() => {
    arStateRef.current.rotY = (rotYDeg * Math.PI) / 180;
  }, [rotYDeg]);

  useEffect(() => {
    arStateRef.current.posZ = -distanceZ;
  }, [distanceZ]);

  useEffect(() => {
    arStateRef.current.opacity = opacity;
  }, [opacity]);

  useEffect(() => {
    arStateRef.current.dragMode = dragMode;
  }, [dragMode]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (!post) {
      stopCamera();
      setSafetyConfirmed(false);
      setShowQrSafetyBanner(false);
      setJustStamped(false);
      stampedForPostRef.current = null;
      setCameraMode('pending');
      setRotYDeg(-14);
      setDistanceZ(10.5);
      setOpacity(0.9);
      setGyroEnabled(false);
      setCapturedPhotoUrl(null);
      arStateRef.current = {
        posX: 0,
        posY: -0.6,
        posZ: -10.5,
        rotY: (-14 * Math.PI) / 180,
        rotX: 0.08,
        opacity: 0.9,
        gyroYaw: 0,
        gyroPitch: 0,
        dragMode: 'rotate',
      };
      return;
    }

    if (autoStartFromQr) {
      setSafetyConfirmed(true);
      setShowQrSafetyBanner(true);
    }
  }, [post, autoStartFromQr]);

  // AR映像が表示されたタイミングで自動的にスタンプを押印
  useEffect(() => {
    if (!post || !safetyConfirmed) return;
    if (stampedForPostRef.current === post.id) return;
    stampedForPostRef.current = post.id;

    const already = stamps.some((s) => s.postId === post.id);
    if (!already) {
      onEarnStamp(post);
      setJustStamped(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post?.id, safetyConfirmed]);

  const startLiveCamera = async () => {
    stopCamera();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraMode('fallback');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraMode('live');
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setCameraMode('fallback');
    }
  };

  // DeviceOrientation ジャイロ連動
  useEffect(() => {
    if (!gyroEnabled) {
      arStateRef.current.gyroYaw = 0;
      arStateRef.current.gyroPitch = 0;
      return;
    }
    let baseAlpha: number | null = null;
    const handleOrient = (e: DeviceOrientationEvent) => {
      if (e.alpha !== null) {
        if (baseAlpha === null) baseAlpha = e.alpha;
        const delta = ((e.alpha - baseAlpha + 540) % 360) - 180;
        arStateRef.current.gyroYaw = (delta * Math.PI) / 180;
      }
      if (e.beta !== null) {
        const pitchDelta = Math.max(-25, Math.min(25, e.beta - 65));
        arStateRef.current.gyroPitch = (pitchDelta * Math.PI) / 180;
      }
    };
    window.addEventListener('deviceorientation', handleOrient);
    return () => window.removeEventListener('deviceorientation', handleOrient);
  }, [gyroEnabled]);

  // カメラ＆GPS初期化
  useEffect(() => {
    if (!post || !safetyConfirmed) return;
    void startLiveCamera();

    if (navigator.geolocation && post.location) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const dist = haversineMeters(
            pos.coords.latitude,
            pos.coords.longitude,
            post.location!.lat,
            post.location!.lng
          );
          setDistanceLabel(
            dist < 1000
              ? `スポットまで約 ${dist}m`
              : `スポットまで ${(dist / 1000).toFixed(1)}km（遠隔3D AR）`
          );
        },
        () => setDistanceLabel('公道ビューポイント検知（デモ測位：約12m）'),
        { timeout: 4000 }
      );
    } else {
      setDistanceLabel('公道ビューポイント検知（デモ測位：約12m）');
    }

    return () => stopCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post?.id, safetyConfirmed]);

  // Three.js 透過3D WebGL空間ARシーンの初期化
  useEffect(() => {
    if (!post || !safetyConfirmed || !webglMountRef.current) return;
    const container = webglMountRef.current;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight - 160;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(54, width / height, 0.1, 100);
    camera.position.set(0, 1.5, 0);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    webglCanvasRef.current = renderer.domElement;

    scene.add(new THREE.HemisphereLight('#FFFFFF', '#6B7280', 1.3));
    const dirLight = new THREE.DirectionalLight('#FFF7E6', 1.2);
    dirLight.position.set(8, 14, 10);
    scene.add(dirLight);

    const modelGroup = new THREE.Group();
    scene.add(modelGroup);

    const alphaMats: THREE.Material[] = [];

    // 地面の空間アンカーリング
    const groundRingMat = new THREE.MeshBasicMaterial({
      color: '#10B981',
      transparent: true,
      opacity: 0.6,
      side: THREE.DoubleSide,
    });
    const groundRing = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.45, 64), groundRingMat);
    groundRing.rotation.x = -Math.PI / 2;
    groundRing.position.set(0, -1.95, 0);
    modelGroup.add(groundRing);

    // フレーム付き3Dスクリーン
    const frameMat = new THREE.MeshBasicMaterial({
      color: '#10B981',
      transparent: true,
      opacity: 0.75,
    });
    alphaMats.push(frameMat);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(6.7, 3.85, 0.08), frameMat);
    frame.position.set(0, 0.1, -0.06);
    modelGroup.add(frame);

    // プロジェクト画像を投影する3D面（タブ切替でテクスチャ即時差し替え）
    const facadeMat = new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: arStateRef.current.opacity,
    });
    alphaMats.push(facadeMat);
    facadeMatRef.current = facadeMat;

    const facade = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 3.65), facadeMat);
    facade.position.set(0, 0.1, 0.02);
    modelGroup.add(facade);

    const initialImgUrl = activeTab?.imageUrl || post.afterImage || post.beforeImage;
    if (initialImgUrl) {
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin('anonymous');
      loader.load(initialImgUrl, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        facadeMat.map = tex;
        facadeMat.needsUpdate = true;
      });
    }

    // 浮遊する3Dスポットピン
    const pin = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({
        color: '#6366F1',
        emissive: '#312E81',
        roughness: 0.2,
      })
    );
    pin.position.set(0, 2.55, 0.1);
    modelGroup.add(pin);

    const hitTargets: THREE.Object3D[] = [frame, facade, pin];
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    let isDragging = false;
    let moved = false;
    let lastX = 0;
    let lastY = 0;
    const domEl = renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      moved = false;
      lastX = e.clientX;
      lastY = e.clientY;
      domEl.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
      lastX = e.clientX;
      lastY = e.clientY;

      if (arStateRef.current.dragMode === 'rotate') {
        arStateRef.current.rotY += dx * 0.01;
        arStateRef.current.rotX = Math.max(
          -0.45,
          Math.min(0.45, arStateRef.current.rotX + dy * 0.008)
        );
        setRotYDeg(Math.round(((arStateRef.current.rotY * 180) / Math.PI) % 360));
      } else {
        arStateRef.current.posX += dx * 0.014;
        arStateRef.current.posY -= dy * 0.014;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      if (!moved) {
        const rect = domEl.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(hitTargets, false);
        if (hits.length > 0) {
          stopCamera();
          onClose();
          onOpenDetail(post.id);
        }
      }
    };

    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('pointermove', onPointerMove);
    domEl.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight - 160;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let animId = 0;
    let t = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      t += 0.03;

      modelGroup.position.set(
        arStateRef.current.posX,
        arStateRef.current.posY,
        arStateRef.current.posZ
      );
      modelGroup.rotation.set(
        arStateRef.current.rotX + arStateRef.current.gyroPitch * 0.5,
        arStateRef.current.rotY - arStateRef.current.gyroYaw * 0.7,
        0
      );

      alphaMats.forEach((m) => {
        m.opacity = arStateRef.current.opacity;
      });
      pin.rotation.y = t;
      pin.position.y = 2.55 + Math.sin(t * 2) * 0.14;
      groundRingMat.opacity = 0.4 + Math.sin(t * 2) * 0.2;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      domEl.removeEventListener('pointerdown', onPointerDown);
      domEl.removeEventListener('pointermove', onPointerMove);
      domEl.removeEventListener('pointerup', onPointerUp);
      facadeMatRef.current = null;
      webglCanvasRef.current = null;
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post?.id, safetyConfirmed]);

  // タブ切り替え時に3Dパネルの投影画像をリアルタイム差し替え
  useEffect(() => {
    const mat = facadeMatRef.current;
    const imgUrl = activeTab?.imageUrl;
    if (!mat || !imgUrl || !safetyConfirmed) return;

    let cancelled = false;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(imgUrl, (tex) => {
      if (cancelled) {
        tex.dispose();
        return;
      }
      tex.colorSpace = THREE.SRGBColorSpace;
      const oldMap = mat.map;
      mat.map = tex;
      mat.needsUpdate = true;
      if (oldMap && oldMap !== tex) {
        oldMap.dispose();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [activeTab?.imageUrl, safetyConfirmed]);

  if (!post) return null;

  const hasStamp = stamps.some((s) => s.postId === post.id);
  const badge = getCooperativeSpotLabel(post.arStatus);
  const fallbackBgImg = post.beforeImage || '/images/spots/obuse-cafe-before.jpg';

  const handleCapturePhoto = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 600;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const finish = () => {
      if (webglCanvasRef.current) {
        ctx.drawImage(webglCanvasRef.current, 0, 0, canvas.width, canvas.height);
      }
      ctx.fillStyle = 'rgba(6, 78, 59, 0.85)';
      ctx.fillRect(20, 535, 920, 46);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(
        `✨ 未来まちキャンバス 3D AR ｜ ${activeTab?.label || post.location?.spotName || ''}`,
        36,
        565
      );
      try {
        setCapturedPhotoUrl(canvas.toDataURL('image/png'));
        onShowToast('3D AR記念写真を撮影しました！');
      } catch {
        onShowToast('記念写真の合成に失敗しました');
      }
    };

    if (cameraMode === 'live' && videoRef.current && videoRef.current.readyState >= 2) {
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      finish();
    } else {
      const bg = new Image();
      bg.crossOrigin = 'anonymous';
      bg.onload = () => {
        ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);
        finish();
      };
      bg.onerror = () => {
        ctx.fillStyle = '#1C1917';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        finish();
      };
      bg.src = fallbackBgImg;
    }
  };

  return (
    <div
      id="ar-camera-modal"
      className="fixed inset-0 bg-black/95 z-[60] flex flex-col overflow-hidden"
    >
      {/* 上部バー */}
      <div className="px-4 py-2.5 bg-stone-950/95 border-b border-stone-800 text-white flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-600 text-white text-xs font-bold">
              <ShieldCheck className="w-3.5 h-3.5" /> {badge.icon} 3D空間AR
            </span>
            <span className="text-xs text-emerald-300 font-bold flex items-center gap-1">
              <Compass className="w-3.5 h-3.5" /> {distanceLabel}
            </span>
            {hasStamp && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400 text-stone-950 text-[11px] font-bold">
                <CheckCircle2 className="w-3 h-3" /> スタンプ押印済
              </span>
            )}
          </div>
          <h3 className="text-sm sm:text-base font-bold truncate mt-0.5">
            {post.location?.spotName || post.title}
          </h3>
        </div>

        <button
          type="button"
          onClick={() => {
            stopCamera();
            onClose();
          }}
          className="p-2 rounded-full bg-stone-800 hover:bg-stone-700 text-white shrink-0 cursor-pointer"
          aria-label="ARカメラを閉じる"
        >
          <X className="w-6 h-6" />
        </button>
      </div>

      {/* 安全確認画面（QR直起動でない場合） */}
      {!safetyConfirmed ? (
        <div className="flex-1 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-stone-200">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-7 h-7" />
              </div>
              <div>
                <h4 className="text-lg font-bold text-stone-900">安全な3D AR体験のお願い</h4>
                <p className="text-xs text-stone-500">
                  AR映像を表示するとスタンプ帳に自動でスタンプが押されます
                </p>
              </div>
            </div>

            <div className="bg-amber-50 rounded-xl p-4 border border-amber-200 space-y-2 text-sm sm:text-base text-amber-950 font-bold">
              <p>① 立ち止まって周囲の安全を確認してからご覧ください。</p>
              <p>② 私有地には入らず、必ず公道・歩道からご覧ください。</p>
            </div>

            {post.arStatus?.viewpointNote && (
              <div className="bg-emerald-50 rounded-xl p-3.5 border border-emerald-200 text-sm text-emerald-950">
                <div className="font-bold text-xs text-emerald-800 mb-1">
                  {badge.icon} {post.arStatus.designatedByOrg || '協力スポット'} 推奨ビューポイント
                </div>
                {post.arStatus.viewpointNote}
              </div>
            )}

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setSafetyConfirmed(true)}
                className="w-full py-4 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-lg rounded-xl shadow flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Box className="w-6 h-6" />
                安全を確認してAR映像を表示する
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-xl text-sm cursor-pointer"
              >
                戻る
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* 投稿プロジェクト画像切替タブバー */}
          {arTabs.length > 0 && (
            <div
              id="ar-project-tabs"
              className="bg-stone-900 border-b border-stone-800 px-3 py-2 shrink-0"
            >
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                <span className="text-[11px] font-bold text-stone-400 flex items-center gap-1 shrink-0 pr-1">
                  <Images className="w-3.5 h-3.5 text-emerald-400" />
                  プロジェクト切替:
                </span>
                {arTabs.map((tab) => {
                  const isActive = activeTab?.id === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTabId(tab.id)}
                      className={`inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full border text-left shrink-0 transition cursor-pointer ${
                        isActive
                          ? 'bg-emerald-600 border-emerald-300 text-white shadow'
                          : 'bg-stone-800 border-stone-700 text-stone-300 hover:bg-stone-700'
                      }`}
                    >
                      <img
                        src={tab.imageUrl}
                        alt=""
                        className="w-6 h-6 rounded-full object-cover border border-white/40 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold max-w-[140px] truncate leading-tight">
                          {tab.label}
                        </div>
                        <div
                          className={`text-[10px] truncate max-w-[140px] leading-tight ${
                            isActive ? 'text-emerald-100' : 'text-stone-400'
                          }`}
                        >
                          {tab.subLabel}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3D WebGL AR ビューポート */}
          <div className="relative flex-1 bg-stone-900 overflow-hidden select-none">
            {cameraMode === 'live' ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <>
                <img
                  src={fallbackBgImg}
                  alt="現地風景プレビュー"
                  className="absolute inset-0 w-full h-full object-cover opacity-90"
                />
                <div className="absolute top-3 left-3 z-20 bg-stone-950/80 text-amber-200 text-xs font-bold px-3 py-1.5 rounded-lg border border-amber-400/40 flex items-center gap-2">
                  <span>📷 現地風景モード（3D ARオーバーレイ中）</span>
                  <button
                    type="button"
                    onClick={() => void startLiveCamera()}
                    className="underline text-white cursor-pointer"
                  >
                    カメラ再試行
                  </button>
                </div>
              </>
            )}

            {/* 透過 Three.js 3D WebGL キャンバス */}
            <div
              ref={webglMountRef}
              className="absolute inset-0 z-10 cursor-grab active:cursor-grabbing"
              style={{ touchAction: 'none' }}
            />

            {/* QR起動時の安全案内＆スタンプ押印通知バナー */}
            {(showQrSafetyBanner || justStamped) && (
              <div className="absolute top-14 left-3 right-3 z-20 flex flex-col items-start gap-1.5 pointer-events-none">
                {justStamped && (
                  <div className="pointer-events-auto bg-amber-400 text-stone-950 text-xs sm:text-sm font-bold px-3.5 py-2 rounded-xl shadow-lg border-2 border-white flex items-center gap-2">
                    <Ticket className="w-4 h-4 shrink-0" />
                    <span>ARを表示したため、スタンプ帳にスタンプが押されました！</span>
                    <button
                      type="button"
                      onClick={() => setJustStamped(false)}
                      className="p-0.5 rounded hover:bg-black/10 cursor-pointer"
                      aria-label="閉じる"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                {showQrSafetyBanner && (
                  <div className="pointer-events-auto bg-stone-950/85 text-amber-100 text-[11px] sm:text-xs font-bold px-3 py-1.5 rounded-lg border border-amber-400/40 flex items-center gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>立ち止まって周囲を確認し、公道・歩道から安全にご覧ください</span>
                    <button
                      type="button"
                      onClick={() => setShowQrSafetyBanner(false)}
                      className="text-white/80 hover:text-white underline cursor-pointer shrink-0"
                    >
                      OK
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 操作ガイド＆ドラッグモード切替 */}
            <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDragMode('rotate')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                  dragMode === 'rotate'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-stone-950/80 text-stone-300 border border-white/20'
                }`}
              >
                <Rotate3d className="w-4 h-4" /> 3D回転
              </button>
              <button
                type="button"
                onClick={() => setDragMode('move')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                  dragMode === 'move'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-stone-950/80 text-stone-300 border border-white/20'
                }`}
              >
                <Move className="w-4 h-4" /> 位置移動
              </button>
              <button
                type="button"
                onClick={() => {
                  setGyroEnabled((v) => !v);
                  onShowToast(
                    !gyroEnabled
                      ? 'ジャイロ連動ON（端末の傾きに3Dモデルが追従します）'
                      : 'ジャイロ連動OFF'
                  );
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  gyroEnabled
                    ? 'bg-amber-400 text-stone-950'
                    : 'bg-stone-950/80 text-stone-300 border border-white/20'
                }`}
              >
                ジャイロ{gyroEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            {/* 下部オーバーレイ（スタンプ帳確認・表示中プロジェクト詳細） */}
            <div className="absolute bottom-3 left-3 right-3 z-20 flex items-end justify-between gap-2 flex-wrap pointer-events-none">
              <div className="pointer-events-auto flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    onClose();
                    onOpenStampModal();
                  }}
                  className="px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-xs sm:text-sm shadow flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  スタンプ帳を見る（{stamps.length}個）
                </button>
              </div>

              {activeTab && (
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    onClose();
                    onOpenDetail(activeTab.postId || post.id);
                  }}
                  className="pointer-events-auto px-3.5 py-2 rounded-lg bg-white/95 hover:bg-white text-emerald-950 font-bold text-xs sm:text-sm shadow flex items-center gap-1.5 cursor-pointer max-w-[260px]"
                >
                  <Info className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span className="truncate">表示中：{activeTab.label}</span>
                </button>
              )}
            </div>
          </div>

          {/* 下部3Dコントロールバー */}
          <div className="bg-stone-950 text-white px-4 py-3 border-t border-stone-800 space-y-2.5 shrink-0">
            <div className="max-w-4xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-stone-300 w-16 shrink-0">3D向き</span>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={rotYDeg}
                  onChange={(e) => setRotYDeg(Number(e.target.value))}
                  className="flex-1 accent-emerald-500"
                />
                <span className="text-xs font-mono w-10 text-right">{rotYDeg}°</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-stone-300 w-16 shrink-0">奥行き距離</span>
                <input
                  type="range"
                  min={5}
                  max={20}
                  step={0.5}
                  value={distanceZ}
                  onChange={(e) => setDistanceZ(Number(e.target.value))}
                  className="flex-1 accent-indigo-400"
                />
                <span className="text-xs font-mono w-10 text-right">{distanceZ}m</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-stone-300 w-16 shrink-0">透け具合</span>
                <input
                  type="range"
                  min={0.25}
                  max={1}
                  step={0.05}
                  value={opacity}
                  onChange={(e) => setOpacity(Number(e.target.value))}
                  className="flex-1 accent-amber-400"
                />
                <span className="text-xs font-mono w-10 text-right">
                  {Math.round(opacity * 100)}%
                </span>
              </div>
            </div>

            <div className="max-w-4xl mx-auto flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setRotYDeg(-14);
                  setDistanceZ(10.5);
                  setOpacity(0.9);
                  arStateRef.current.posX = 0;
                  arStateRef.current.posY = -0.6;
                  arStateRef.current.rotX = 0.08;
                }}
                className="px-3.5 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> 3D配置をリセット
              </button>

              <button
                type="button"
                onClick={handleCapturePhoto}
                className="flex-1 sm:flex-none px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm sm:text-base shadow flex items-center justify-center gap-2 cursor-pointer"
              >
                <Camera className="w-5 h-5" /> 3D未来建築と記念撮影
              </button>
            </div>
          </div>

          {capturedPhotoUrl && (
            <div className="fixed inset-0 bg-black/80 z-[70] flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-stone-900 text-lg">📸 3D AR記念写真が撮れました！</h4>
                  <button
                    type="button"
                    onClick={() => setCapturedPhotoUrl(null)}
                    className="p-1.5 rounded-full hover:bg-stone-100 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <img
                  src={capturedPhotoUrl}
                  alt="3D AR記念写真"
                  className="w-full rounded-xl border border-stone-200"
                />
                <div className="flex gap-2">
                  <a
                    href={capturedPhotoUrl}
                    download={`machi-mirai-3d-ar-${post.id}.png`}
                    className="flex-1 py-3 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl text-center"
                  >
                    画像を保存する
                  </a>
                  <button
                    type="button"
                    onClick={() => setCapturedPhotoUrl(null)}
                    className="px-5 py-3 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-xl cursor-pointer"
                  >
                    閉じる
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
