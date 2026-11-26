import { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  Building2,
  Compass,
  Eye,
  Flag,
  Hand,
  Heart,
  KeyRound,
  Landmark,
  Layers,
  Lock,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Ticket,
  User,
  Users,
} from 'lucide-react';
import { getCooperativeSpotLabel, MUNICIPALITY_COORDS } from '../data/municipalities';
import { loadGoogleMapsApi } from '../services/googleMaps';
import {
  ArStamp,
  Post,
  Project,
  TimelineFilter,
  UserProfile,
} from '../types/app';
import { StreetView3DViewer } from './StreetView3DViewer';

interface MapArViewProps {
  currentUser: UserProfile;
  currentMunicipality: string;
  timelineFilter: TimelineFilter;
  googleApiKey: string;
  posts: Post[];
  projects: Project[];
  stamps: ArStamp[];
  initialSelectedPostId?: string | null;
  onOpenDetail: (postId: string) => void;
  onOpenQrModal: (post: Post) => void;
  onOpenStampModal: () => void;
  onOpenProjectBoard: (projectId: string) => void;
  onOpenApiKeyModal: () => void;
  onToggleLike: (postId: string) => void;
  onToggleSupport: (postId: string) => void;
  onRequestDesignateCoop: (post: Post) => void;
  onRevokeCoop: (postId: string) => void;
  onOpenReportModal: (post: Post) => void;
  onUpdateViewpoint: (
    postId: string,
    updates: { lat: number; lng: number; viewpointNote: string; publicPeriod: string }
  ) => void;
  onSponsorPost: (postId: string) => void;
  onGoCreate: () => void;
}

type MapTileMode = 'roadmap' | 'satellite' | 'google_embed';

const OPENFREEMAP_LIBERTY_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

function buildSatelliteStyle(): maplibregl.StyleSpecification {
  return {
    version: 8,
    sources: {
      gsiSeamless: {
        type: 'raster',
        tiles: ['https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg'],
        tileSize: 256,
        minzoom: 2,
        maxzoom: 18,
        attribution: '航空写真 © 国土地理院',
      },
    },
    layers: [
      {
        id: 'gsi-seamless-photo',
        type: 'raster',
        source: 'gsiSeamless',
        minzoom: 2,
        maxzoom: 22,
      },
    ],
  };
}

function buildOsmFallbackStyle(): maplibregl.StyleSpecification {
  return {
    version: 8,
    sources: {
      osm: {
        type: 'raster',
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        tileSize: 256,
        attribution: '© OpenStreetMap contributors',
      },
    },
    layers: [{ id: 'osm-layer', type: 'raster', source: 'osm', minzoom: 4, maxzoom: 19 }],
  };
}

export function MapArView({
  currentUser,
  currentMunicipality,
  timelineFilter,
  googleApiKey,
  posts,
  projects,
  stamps,
  initialSelectedPostId,
  onOpenDetail,
  onOpenQrModal,
  onOpenStampModal,
  onOpenProjectBoard,
  onOpenApiKeyModal,
  onToggleLike,
  onToggleSupport,
  onRequestDesignateCoop,
  onRevokeCoop,
  onOpenReportModal,
  onUpdateViewpoint,
  onSponsorPost,
  onGoCreate,
}: MapArViewProps) {
  const maplibreContainerRef = useRef<HTMLDivElement | null>(null);
  const googleMapContainerRef = useRef<HTMLDivElement | null>(null);
  const maplibreRef = useRef<maplibregl.Map | null>(null);
  const maplibreMarkersRef = useRef<maplibregl.Marker[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const googleMapRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const googleMarkersRef = useRef<any[]>([]);

  const reportedHiddenPostIds = useMemo(
    () => new Set(posts.filter((p) => p.arStatus?.isReportedHidden).map((p) => p.id)),
    [posts]
  );

  // ピンが指定されており、かつ通報による非表示になっていない投稿のみ地図・ストリートビューに表示
  const regionalPosts = useMemo(
    () =>
      posts.filter((p) => {
        if (p.municipality !== currentMunicipality) return false;
        if (!p.location) return false;
        if (p.arStatus?.isReportedHidden) return false;
        if (timelineFilter !== 'all' && p.type !== timelineFilter) return false;
        return true;
      }),
    [posts, currentMunicipality, timelineFilter]
  );

  const regionalProjects = useMemo(
    () =>
      projects.filter((pr) => {
        if (pr.municipality !== currentMunicipality) return false;
        if (!pr.location) return false;
        if (pr.sourcePostId && reportedHiddenPostIds.has(pr.sourcePostId)) return false;
        return true;
      }),
    [projects, currentMunicipality, reportedHiddenPostIds]
  );

  const [selectedPostId, setSelectedPostId] = useState<string | null>(
    initialSelectedPostId || regionalPosts[0]?.id || null
  );
  const [selectedProjectPin, setSelectedProjectPin] = useState<Project | null>(null);

  // Google Maps API 状態
  const [googleMapReady, setGoogleMapReady] = useState(false);
  const [googleMapError, setGoogleMapError] = useState<string | null>(null);

  // マップ表示モード＆ストリートビュー
  const [tileMode, setTileMode] = useState<MapTileMode>('roadmap');
  const [is3DPitch, setIs3DPitch] = useState<boolean>(true);
  const [streetViewOpen, setStreetViewOpen] = useState<boolean>(false);

  // スポット座標・期間設定フォーム状態
  const [editOpen, setEditOpen] = useState(false);
  const [editLat, setEditLat] = useState('');
  const [editLng, setEditLng] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editPeriod, setEditPeriod] = useState('');

  useEffect(() => {
    if (initialSelectedPostId && regionalPosts.some((p) => p.id === initialSelectedPostId)) {
      setSelectedPostId(initialSelectedPostId);
      setSelectedProjectPin(null);
      return;
    }
    if (!selectedPostId || !regionalPosts.some((p) => p.id === selectedPostId)) {
      setSelectedPostId(regionalPosts[0]?.id || null);
      setSelectedProjectPin(null);
      setStreetViewOpen(false);
    }
  }, [currentMunicipality, regionalPosts, initialSelectedPostId, selectedPostId]);

  const selectedPost = regionalPosts.find((p) => p.id === selectedPostId) || null;

  useEffect(() => {
    if (!selectedPost) return;
    setEditLat(String(selectedPost.location?.lat ?? 36.695));
    setEditLng(String(selectedPost.location?.lng ?? 138.319));
    setEditNote(
      selectedPost.arStatus?.viewpointNote ||
        '公道・歩道から周囲の安全を確認して建物正面に向けてご覧ください'
    );
    setEditPeriod(selectedPost.arStatus?.publicPeriod || '通年公開');
    setEditOpen(false);
  }, [selectedPost?.id]);

  const mapCenter = useMemo(() => {
    if (MUNICIPALITY_COORDS[currentMunicipality]) {
      return MUNICIPALITY_COORDS[currentMunicipality];
    }
    const firstWithLoc = regionalPosts.find((p) => p.location);
    if (firstWithLoc?.location) {
      return { lat: firstWithLoc.location.lat, lng: firstWithLoc.location.lng };
    }
    return { lat: 36.6952, lng: 138.3195 };
  }, [currentMunicipality, regionalPosts]);

  const useGoogleSdk = Boolean(googleApiKey) && !googleMapError;

  // === A. Google Maps JavaScript API 初期化（APIキー設定時） ===
  useEffect(() => {
    if (!googleApiKey || streetViewOpen || tileMode === 'google_embed') {
      setGoogleMapReady(false);
      return;
    }

    let cancelled = false;
    setGoogleMapError(null);

    loadGoogleMapsApi(googleApiKey)
      .then(() => {
        if (cancelled || !googleMapContainerRef.current || !window.google?.maps) return;
        const gmaps = window.google.maps;
        const map = new gmaps.Map(googleMapContainerRef.current, {
          center: { lat: mapCenter.lat, lng: mapCenter.lng },
          zoom: 16,
          tilt: is3DPitch ? 45 : 0,
          mapTypeId: tileMode === 'satellite' ? 'hybrid' : 'roadmap',
          streetViewControl: true,
          fullscreenControl: false,
          mapTypeControl: false,
        });
        googleMapRef.current = map;
        setGoogleMapReady(true);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setGoogleMapError(err instanceof Error ? err.message : 'Google Maps APIエラー');
        setGoogleMapReady(false);
      });

    return () => {
      cancelled = true;
      googleMarkersRef.current.forEach((m) => m.setMap(null));
      googleMarkersRef.current = [];
      googleMapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [googleApiKey, streetViewOpen, tileMode === 'google_embed']);

  // Google Maps タイル・中心・マーカー同期
  useEffect(() => {
    const map = googleMapRef.current;
    if (!useGoogleSdk || !googleMapReady || !map || !window.google?.maps) return;
    const gmaps = window.google.maps;

    map.setMapTypeId(tileMode === 'satellite' ? 'hybrid' : 'roadmap');
    map.setTilt(is3DPitch ? 45 : 0);
    map.panTo({ lat: mapCenter.lat, lng: mapCenter.lng });

    googleMarkersRef.current.forEach((m) => m.setMap(null));
    googleMarkersRef.current = [];

    regionalPosts.forEach((post) => {
      if (!post.location) return;
      const isCoop = Boolean(post.arStatus?.isCooperativeSpot);
      const marker = new gmaps.Marker({
        position: { lat: post.location.lat, lng: post.location.lng },
        map,
        title: post.location.spotName || post.title,
        label: {
          text: isCoop ? 'AR' : post.type === 'future' ? '未' : '課',
          color: '#FFFFFF',
          fontWeight: 'bold',
        },
      });
      marker.addListener('click', () => {
        setSelectedPostId(post.id);
        setSelectedProjectPin(null);
      });
      googleMarkersRef.current.push(marker);
    });
  }, [
    useGoogleSdk,
    googleMapReady,
    tileMode,
    is3DPitch,
    mapCenter.lat,
    mapCenter.lng,
    regionalPosts,
  ]);

  // === B. モダン3Dベクター地図（OpenFreeMap Liberty 3D建物 / Esri高精細航空写真） ===
  useEffect(() => {
    if (useGoogleSdk || streetViewOpen || tileMode === 'google_embed' || !maplibreContainerRef.current) {
      return;
    }

    const style = tileMode === 'satellite' ? buildSatelliteStyle() : OPENFREEMAP_LIBERTY_STYLE;
    const map = new maplibregl.Map({
      container: maplibreContainerRef.current,
      style,
      center: [mapCenter.lng, mapCenter.lat],
      zoom: 15.8,
      pitch: is3DPitch ? 55 : 0,
      bearing: is3DPitch ? -15 : 0,
      maxPitch: 68,
    });

    let fallbackApplied = false;
    map.on('error', () => {
      if (!fallbackApplied && tileMode === 'roadmap') {
        fallbackApplied = true;
        map.setStyle(buildOsmFallbackStyle());
      }
    });

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
    maplibreRef.current = map;

    return () => {
      maplibreMarkersRef.current.forEach((m) => m.remove());
      maplibreMarkersRef.current = [];
      map.remove();
      maplibreRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useGoogleSdk, streetViewOpen, tileMode]);

  useEffect(() => {
    if (!maplibreRef.current) return;
    maplibreRef.current.flyTo({
      center: [mapCenter.lng, mapCenter.lat],
      zoom: 15.8,
      pitch: is3DPitch ? 55 : 0,
      bearing: is3DPitch ? -15 : 0,
      duration: 850,
    });
  }, [mapCenter.lat, mapCenter.lng, is3DPitch]);

  // MapLibre マーカー
  useEffect(() => {
    const map = maplibreRef.current;
    if (!map || useGoogleSdk || streetViewOpen || tileMode === 'google_embed') return;

    maplibreMarkersRef.current.forEach((m) => m.remove());
    maplibreMarkersRef.current = [];

    const createPinEl = (opts: {
      bg: string;
      border: string;
      emoji: string;
      label: string;
      active: boolean;
      thumb?: string | null;
    }) => {
      const wrapper = document.createElement('button');
      wrapper.type = 'button';
      wrapper.style.cssText =
        'display:flex;flex-direction:column;align-items:center;cursor:pointer;background:none;border:none;padding:0;transition:transform 0.15s;';
      if (opts.active) {
        wrapper.style.transform = 'scale(1.14)';
        wrapper.style.zIndex = '20';
      }

      const borderWidth = opts.active ? '4.5px' : '2px';
      const shadowStyle = opts.active
        ? '0 0 0 3px rgba(250,204,21,0.55), 0 5px 16px rgba(0,0,0,0.45)'
        : '0 3px 10px rgba(0,0,0,0.3)';

      const pill = document.createElement('div');
      pill.style.cssText = `display:flex;align-items:center;gap:5px;padding:3px 9px 3px ${opts.thumb ? '3px' : '9px'};border-radius:999px;background:${opts.bg};color:#fff;border:${borderWidth} solid ${opts.border};box-shadow:${shadowStyle};font-family:"BIZ UDPGothic",sans-serif;font-weight:700;font-size:12px;white-space:nowrap;`;

      if (opts.thumb) {
        const img = document.createElement('img');
        img.src = opts.thumb;
        img.alt = '';
        img.style.cssText =
          'width:22px;height:22px;border-radius:999px;object-fit:cover;border:1.5px solid #fff;background:#064E3B;';
        img.onerror = () => {
          img.style.display = 'none';
        };
        pill.appendChild(img);
      }

      const text = document.createElement('span');
      text.textContent = `${opts.emoji} ${opts.label.length > 10 ? opts.label.slice(0, 10) + '…' : opts.label}`;
      pill.appendChild(text);

      const tip = document.createElement('div');
      tip.style.cssText = `width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:8px solid ${opts.bg};margin-top:-1px;`;

      wrapper.appendChild(pill);
      wrapper.appendChild(tip);
      return wrapper;
    };

    regionalProjects.forEach((proj) => {
      if (!proj.location) return;
      const { lng, lat } = proj.location;
      const isSelected = selectedProjectPin?.id === proj.id;
      const el = createPinEl({
        bg: '#0F766E',
        border: isSelected ? '#FACC15' : '#FFFFFF',
        emoji: '🌱',
        label: proj.title,
        active: isSelected,
      });
      el.addEventListener('click', () => {
        setSelectedProjectPin(proj);
        map.easeTo({ center: [lng, lat], duration: 450 });
      });
      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat([lng, lat])
        .addTo(map);
      if (isSelected) {
        marker.getElement().style.zIndex = '20';
      }
      maplibreMarkersRef.current.push(marker);
    });

    regionalPosts.forEach((post) => {
      if (!post.location) return;
      const { lat, lng } = post.location;
      const isCoop = Boolean(post.arStatus?.isCooperativeSpot);
      const isSelected = selectedPost?.id === post.id && !selectedProjectPin;
      const coopMeta = getCooperativeSpotLabel(post.arStatus);

      const el = createPinEl({
        bg: isCoop
          ? post.arStatus?.designatedByAccountType === 'corporate'
            ? '#C2410C'
            : post.arStatus?.designatedByAccountType === 'individual'
              ? '#0F766E'
              : '#4338CA'
          : post.type === 'future'
            ? '#047857'
            : '#D97706',
        border: isSelected ? '#FACC15' : '#FFFFFF',
        emoji: isCoop ? coopMeta.icon : post.type === 'future' ? '✨' : '📷',
        label: post.location.spotName || post.title,
        active: isSelected,
        thumb: post.afterImage || post.beforeImage,
      });
      el.addEventListener('click', () => {
        setSelectedPostId(post.id);
        setSelectedProjectPin(null);
        map.easeTo({ center: [lng, lat], duration: 450 });
      });
      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat([lng, lat])
        .addTo(map);
      if (isSelected) {
        marker.getElement().style.zIndex = '20';
      }
      maplibreMarkersRef.current.push(marker);
    });
  }, [
    regionalPosts,
    regionalProjects,
    selectedPost?.id,
    selectedProjectPin?.id,
    mapCenter.lat,
    mapCenter.lng,
    useGoogleSdk,
    streetViewOpen,
    tileMode,
  ]);

  const isManagedMunicipalityAdmin =
    currentUser.accountType === 'municipality' &&
    currentUser.isVerified &&
    currentUser.organizationInfo?.managedMunicipality === currentMunicipality;

  const cooperativeCount = regionalPosts.filter((p) => p.arStatus?.isCooperativeSpot).length;

  // 現在選択されているピン（進行中プロジェクトピン or 投稿ピン）に応じたストリートビュー対象を構築
  const activeStreetViewPost = useMemo<Post | null>(() => {
    if (selectedProjectPin && selectedProjectPin.location) {
      return {
        id: selectedProjectPin.id,
        municipality: selectedProjectPin.municipality,
        type: 'future',
        authorId: 'project',
        authorName: selectedProjectPin.members[0]?.name || '活動メンバー',
        authorResidence: selectedProjectPin.municipality,
        title: selectedProjectPin.title,
        description: selectedProjectPin.description,
        beforeImage: selectedProjectPin.image,
        afterImage: null,
        likes: 0,
        likedByMe: false,
        supporters: [],
        promotionStatus: 'approved',
        comments: [],
        createdAt: '',
        location: selectedProjectPin.location,
        arStatus: { isCooperativeSpot: false },
      };
    }
    return selectedPost;
  }, [selectedProjectPin, selectedPost]);

  const activeLat = activeStreetViewPost?.location?.lat ?? mapCenter.lat;
  const activeLng = activeStreetViewPost?.location?.lng ?? mapCenter.lng;

  const selectedCoopBadge = selectedPost ? getCooperativeSpotLabel(selectedPost.arStatus) : null;
  const canRevokeSelected = Boolean(
    selectedPost?.arStatus?.isCooperativeSpot &&
      (selectedPost.arStatus.designatedByUserId === currentUser.id || isManagedMunicipalityAdmin)
  );
  const canReportSelected = Boolean(
    selectedPost?.arStatus?.isCooperativeSpot &&
      selectedPost.arStatus.designatedByUserId !== currentUser.id
  );
  const canEditViewpointSelected = Boolean(
    selectedPost &&
      (isManagedMunicipalityAdmin ||
        (selectedPost.arStatus?.isCooperativeSpot &&
          selectedPost.arStatus.designatedByUserId === currentUser.id))
  );

  const AccountIcon =
    currentUser.accountType === 'municipality'
      ? Landmark
      : currentUser.accountType === 'corporate'
        ? Building2
        : User;

  return (
    <div id="view-map-ar" className="divide-y divide-stone-200">
      {/* 上部バー：地域ステータス＆Google API設定＆スタンプ帳 */}
      <div className="px-4 py-2.5 bg-stone-50 flex items-center justify-between flex-wrap gap-2">
        <div className="text-xs sm:text-sm font-bold text-stone-700 flex items-center gap-2 flex-wrap">
          <span className="text-emerald-900">🗺️ {currentMunicipality}</span>
          <span className="text-stone-300">|</span>
          <span>協力ARスポット {cooperativeCount}件</span>
          <span>· ピン {regionalPosts.length}件</span>
          {useGoogleSdk && (
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px]">
              Google Maps API接続中
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenApiKeyModal}
            className="px-3 py-1.5 rounded-full bg-white hover:bg-stone-100 border border-stone-300 text-stone-700 font-bold text-xs flex items-center gap-1 transition cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5 text-emerald-700" />
            <span>{googleApiKey ? 'APIキー変更' : 'Google API設定'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenStampModal}
            className="px-3 py-1.5 rounded-full bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 font-bold text-xs flex items-center gap-1 transition cursor-pointer"
          >
            <Ticket className="w-3.5 h-3.5 text-amber-700" />
            <span>スタンプ帳：{stamps.length}個</span>
          </button>
        </div>
      </div>

      {/* ① Google Maps API / モダン3D地図 / Googleマップ実表示 ⇄ 実写ストリートビュー */}
      <div className="relative">
        {streetViewOpen && activeStreetViewPost ? (
          <StreetView3DViewer
            post={activeStreetViewPost}
            googleApiKey={googleApiKey}
            onExitStreetView={() => setStreetViewOpen(false)}
            onOpenDetail={onOpenDetail}
            onOpenArCamera={onOpenQrModal}
            onOpenApiKeyModal={onOpenApiKeyModal}
          />
        ) : (
          <div className="relative">
            {tileMode === 'google_embed' ? (
              <iframe
                title={`${currentMunicipality} Googleマップ`}
                src={`https://maps.google.com/maps?q=${activeLat},${activeLng}&z=16&hl=ja&output=embed`}
                className="w-full h-[390px] sm:h-[470px] border-0 bg-stone-100"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            ) : useGoogleSdk ? (
              <div
                ref={googleMapContainerRef}
                className="w-full h-[390px] sm:h-[470px] bg-stone-100"
              />
            ) : (
              <div
                ref={maplibreContainerRef}
                className="w-full h-[390px] sm:h-[470px] bg-stone-100"
              />
            )}

            {/* 左上：Googleマップ風 レイヤー＆3D鳥瞰切替（右上のズーム操作と重ならないようright-14を確保） */}
            <div className="absolute top-3 left-3 right-14 z-10 flex items-center gap-1.5 flex-wrap pointer-events-none">
              <div className="pointer-events-auto inline-flex bg-white/95 backdrop-blur rounded-xl shadow-md border border-stone-200 p-0.5 text-[11px] sm:text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setTileMode('roadmap')}
                  className={`px-2 sm:px-2.5 py-1.5 rounded-lg cursor-pointer transition ${
                    tileMode === 'roadmap'
                      ? 'bg-emerald-700 text-white'
                      : 'text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  地図
                </button>
                <button
                  type="button"
                  onClick={() => setTileMode('satellite')}
                  className={`px-2.5 py-1.5 rounded-lg cursor-pointer transition ${
                    tileMode === 'satellite'
                      ? 'bg-emerald-700 text-white'
                      : 'text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  航空写真
                </button>
                {!useGoogleSdk && (
                  <button
                    type="button"
                    onClick={() => setTileMode('google_embed')}
                    className={`px-2.5 py-1.5 rounded-lg cursor-pointer transition ${
                      tileMode === 'google_embed'
                        ? 'bg-blue-600 text-white'
                        : 'text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    Googleマップ
                  </button>
                )}
              </div>

              {tileMode !== 'google_embed' && (
                <button
                  type="button"
                  onClick={() => setIs3DPitch((v) => !v)}
                  className={`pointer-events-auto px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl shadow-md border font-bold text-[11px] sm:text-xs flex items-center gap-1 cursor-pointer transition ${
                    is3DPitch
                      ? 'bg-stone-900 text-white border-stone-800'
                      : 'bg-white/95 text-stone-800 border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  {is3DPitch ? '3D鳥瞰 ON' : '2D平面'}
                </button>
              )}
            </div>

            {googleMapError && (
              <div className="absolute top-14 left-3 z-10 bg-red-900/90 text-white text-xs font-bold px-3 py-1.5 rounded-lg max-w-sm">
                ⚠️ {googleMapError}（代替モダン地図で表示中）
              </div>
            )}

            {/* 右下：Google Maps Pegman風「実写ストリートビュー起動」ボタン */}
            {activeStreetViewPost && (
              <div className="absolute bottom-9 right-3 z-10">
                <button
                  type="button"
                  onClick={() => setStreetViewOpen(true)}
                  className="px-4 py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-xs sm:text-sm shadow-lg border-2 border-white flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                  🧍 ストリートビューで見る
                </button>
              </div>
            )}

            {regionalPosts.length === 0 && regionalProjects.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none p-4">
                <div className="pointer-events-auto bg-white/95 rounded-2xl p-4 text-center border border-stone-200 shadow-lg space-y-2 max-w-xs">
                  <p className="font-bold text-sm text-stone-800">
                    {currentMunicipality} の表示中スポットはまだありません
                  </p>
                  <button
                    type="button"
                    onClick={onGoCreate}
                    className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-full text-xs cursor-pointer"
                  >
                    ピンを指定して未来を投稿する
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* スポット早見タブバー（線区切り） */}
        {(regionalPosts.length > 0 || regionalProjects.length > 0) && (
          <div className="px-4 py-2.5 bg-white border-t border-stone-200 flex items-center gap-2 overflow-x-auto no-scrollbar">
            {regionalPosts.map((post) => {
              const active = selectedPost?.id === post.id && !selectedProjectPin;
              const coopMeta = getCooperativeSpotLabel(post.arStatus);
              return (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => {
                    setSelectedPostId(post.id);
                    setSelectedProjectPin(null);
                    if (maplibreRef.current && post.location) {
                      maplibreRef.current.flyTo({
                        center: [post.location.lng, post.location.lat],
                        zoom: 16.5,
                        pitch: is3DPitch ? 58 : 0,
                        duration: 600,
                      });
                    }
                    if (googleMapRef.current && post.location) {
                      googleMapRef.current.panTo({
                        lat: post.location.lat,
                        lng: post.location.lng,
                      });
                    }
                  }}
                  className={`px-3 py-1.5 rounded-full border font-bold text-xs shrink-0 transition cursor-pointer flex items-center gap-1 ${
                    active
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-stone-50 text-stone-700 border-stone-300 hover:border-emerald-600'
                  }`}
                >
                  <span>
                    {post.arStatus?.isCooperativeSpot
                      ? coopMeta.icon
                      : post.type === 'future'
                        ? '✨'
                        : '📷'}
                  </span>
                  <span className="max-w-[160px] truncate">
                    {post.location?.spotName || post.title}
                  </span>
                </button>
              );
            })}
            {regionalProjects.map((proj) => {
              const active = selectedProjectPin?.id === proj.id;
              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => {
                    setSelectedProjectPin(proj);
                    if (maplibreRef.current && proj.location) {
                      maplibreRef.current.flyTo({
                        center: [proj.location.lng, proj.location.lat],
                        zoom: 16.5,
                        pitch: is3DPitch ? 58 : 0,
                        duration: 600,
                      });
                    }
                    if (googleMapRef.current && proj.location) {
                      googleMapRef.current.panTo({
                        lat: proj.location.lat,
                        lng: proj.location.lng,
                      });
                    }
                  }}
                  className={`px-3 py-1.5 rounded-full border font-bold text-xs shrink-0 transition cursor-pointer flex items-center gap-1 ${
                    active
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-stone-50 text-stone-700 border-stone-300 hover:border-teal-600'
                  }`}
                >
                  <span>🌱</span>
                  <span className="max-w-[160px] truncate">
                    {proj.location?.spotName || proj.title}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 進行中プロジェクトピン選択時の詳細セクション */}
      {selectedProjectPin && (
        <div className="p-4 sm:p-5 bg-white space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-bold text-teal-700">
                🌱 進んでいる活動（メンバー {selectedProjectPin.members.length}人）
              </span>
              <h4 className="text-lg font-bold text-stone-900 mt-0.5">
                {selectedProjectPin.title}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setSelectedProjectPin(null)}
              className="text-xs font-bold text-stone-500 hover:text-stone-900 cursor-pointer"
            >
              閉じる
            </button>
          </div>
          <p className="text-sm text-stone-700">{selectedProjectPin.description}</p>
          <div className="flex items-center gap-2 flex-wrap">
            {selectedProjectPin.location && (
              <button
                type="button"
                onClick={() => setStreetViewOpen((v) => !v)}
                className="px-4 py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-sm flex items-center gap-1.5 cursor-pointer transition"
              >
                <Eye className="w-4 h-4" />
                {streetViewOpen ? '地図表示へ戻す' : '実写ストリートビューで見る'}
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenProjectBoard(selectedProjectPin.id)}
              className="px-5 py-2.5 bg-teal-700 hover:bg-teal-800 text-white font-bold rounded-full text-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Users className="w-4 h-4" /> 相談掲示板を開く（{selectedProjectPin.messages.length}件）
            </button>
          </div>
        </div>
      )}

      {/* ② 選択中スポットの詳細 */}
      {selectedPost && !selectedProjectPin && (
        <div className="p-4 sm:p-5 bg-white space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 flex-wrap text-xs font-bold">
              {selectedPost.arStatus?.isCooperativeSpot && selectedCoopBadge ? (
                <span className={`inline-flex items-center gap-1 ${selectedCoopBadge.colorClass}`}>
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  {selectedCoopBadge.icon} {selectedCoopBadge.badgeText}
                  {selectedPost.arStatus.designatedByOrg
                    ? `（${selectedPost.arStatus.designatedByOrg}）`
                    : ''}
                </span>
              ) : (
                <span className="text-stone-500">Web公開アイデア（AR未指定）</span>
              )}

              {canReportSelected && (
                <button
                  type="button"
                  onClick={() => onOpenReportModal(selectedPost)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-red-200 text-red-700 hover:bg-red-50 text-xs font-bold cursor-pointer transition"
                >
                  <Flag className="w-3.5 h-3.5" /> このスポットを通報
                </button>
              )}
            </div>

            <h3 className="text-lg sm:text-xl font-bold text-stone-900 leading-snug">
              {selectedPost.title}
            </h3>
            <p className="text-stone-700 text-sm sm:text-base">{selectedPost.description}</p>
            {selectedPost.arStatus?.viewpointNote && (
              <p className="text-xs text-stone-500 flex items-center gap-1">
                <Compass className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                鑑賞位置：{selectedPost.arStatus.viewpointNote}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setStreetViewOpen((v) => !v)}
              className="px-4 py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-sm flex items-center gap-1.5 cursor-pointer transition"
            >
              <Eye className="w-4 h-4" />
              {streetViewOpen ? '地図表示へ戻す' : '実写ストリートビューで見る'}
            </button>

            {selectedPost.arStatus?.isCooperativeSpot ? (
              <button
                type="button"
                onClick={() => onOpenQrModal(selectedPost)}
                className="px-4 py-2.5 rounded-full bg-indigo-700 hover:bg-indigo-800 text-white font-bold text-sm flex items-center gap-1.5 cursor-pointer transition"
              >
                <QrCode className="w-4 h-4" />
                QRコードでAR映像を見る
              </button>
            ) : (
              <span className="text-xs text-stone-500 inline-flex items-center gap-1 px-2 py-1">
                <Lock className="w-3.5 h-3.5" /> 持ち主が協力スポット指定するとQR・ARが有効化
              </span>
            )}
          </div>

          <div className="pt-2 border-t border-stone-100 flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => onToggleLike(selectedPost.id)}
                className={`inline-flex items-center gap-1.5 text-sm font-bold cursor-pointer transition ${
                  selectedPost.likedByMe ? 'text-rose-600' : 'text-stone-600 hover:text-rose-600'
                }`}
              >
                <Heart
                  className={`w-5 h-5 ${
                    selectedPost.likedByMe ? 'fill-rose-500 text-rose-500' : ''
                  }`}
                />
                <span>素敵！ {selectedPost.likes}</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenDetail(selectedPost.id)}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-stone-600 hover:text-emerald-700 cursor-pointer transition"
              >
                <MessageCircle className="w-5 h-5" />
                <span>詳細・コメント {selectedPost.comments.length}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => onToggleSupport(selectedPost.id)}
              className={`px-4 py-1.5 rounded-full text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                selectedPost.supporters.some((s) => s.id === currentUser.id)
                  ? 'bg-amber-500 text-white'
                  : 'border border-emerald-700 text-emerald-800 hover:bg-emerald-50'
              }`}
            >
              <Hand className="w-4 h-4" />
              {selectedPost.supporters.some((s) => s.id === currentUser.id)
                ? '参加中'
                : '参加する'}
            </button>
          </div>

          {/* 協力スポット指定・管理コントロール（自治体・企業・個人ユーザー全員対応） */}
          <div className="pt-3 border-t border-indigo-100 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs sm:text-sm font-bold text-indigo-950 flex items-center gap-1.5">
                <AccountIcon className="w-4 h-4 text-indigo-700" />
                未来キャンバス協力スポット管理（持ち主のみ指定可）
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {!selectedPost.arStatus?.isCooperativeSpot ? (
                  <button
                    type="button"
                    onClick={() => onRequestDesignateCoop(selectedPost)}
                    className="px-3.5 py-1.5 rounded-full font-bold text-xs cursor-pointer bg-indigo-700 hover:bg-indigo-800 text-white"
                  >
                    ✨ 協力スポットに指定する（持ち主のみ）
                  </button>
                ) : canRevokeSelected ? (
                  <button
                    type="button"
                    onClick={() => onRevokeCoop(selectedPost.id)}
                    className="px-3.5 py-1.5 rounded-full font-bold text-xs cursor-pointer bg-red-600 hover:bg-red-700 text-white"
                  >
                    協力スポット指定を解除
                  </button>
                ) : null}

                {canEditViewpointSelected && (
                  <button
                    type="button"
                    onClick={() => setEditOpen((v) => !v)}
                    className="px-3 py-1.5 rounded-full border border-indigo-300 text-indigo-900 font-bold text-xs cursor-pointer hover:bg-indigo-50"
                  >
                    {editOpen ? '設定を閉じる' : '座標・期間設定'}
                  </button>
                )}
              </div>
            </div>

            {editOpen && canEditViewpointSelected && (
              <div className="bg-indigo-50/70 p-3.5 rounded-xl border border-indigo-200 space-y-2.5 text-sm">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-indigo-950 mb-1">
                      公道緯度
                    </label>
                    <input
                      type="text"
                      value={editLat}
                      onChange={(e) => setEditLat(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg border border-indigo-200 bg-white font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-indigo-950 mb-1">
                      公道経度
                    </label>
                    <input
                      type="text"
                      value={editLng}
                      onChange={(e) => setEditLng(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg border border-indigo-200 bg-white font-mono text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={editPeriod}
                    onChange={(e) => setEditPeriod(e.target.value)}
                    placeholder="公開期間"
                    className="w-full px-3 py-1.5 rounded-lg border border-indigo-200 bg-white text-sm"
                  />
                  <input
                    type="text"
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    placeholder="公道上の安全な鑑賞案内"
                    className="w-full px-3 py-1.5 rounded-lg border border-indigo-200 bg-white text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const latNum = parseFloat(editLat);
                    const lngNum = parseFloat(editLng);
                    onUpdateViewpoint(selectedPost.id, {
                      lat: Number.isFinite(latNum) ? latNum : mapCenter.lat,
                      lng: Number.isFinite(lngNum) ? lngNum : mapCenter.lng,
                      viewpointNote: editNote.trim(),
                      publicPeriod: editPeriod.trim() || '通年公開',
                    });
                    setEditOpen(false);
                  }}
                  className="px-4 py-2 bg-indigo-700 hover:bg-indigo-800 text-white font-bold rounded-full text-xs cursor-pointer"
                >
                  設定を保存（監査ログ記録）
                </button>
              </div>
            )}
          </div>

          {/* 🏢 企業協賛コントロール */}
          {currentUser.accountType === 'corporate' && currentUser.isVerified && (
            <div className="pt-3 border-t border-orange-100 flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs sm:text-sm font-bold text-orange-950 flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-orange-600" />
                企業連携：{currentUser.organizationInfo?.orgName || currentUser.name}
              </span>
              <button
                type="button"
                onClick={() => onSponsorPost(selectedPost.id)}
                className="px-4 py-1.5 rounded-full bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs cursor-pointer"
              >
                {selectedPost.sponsors?.some((s) => s.corpUserId === currentUser.id)
                  ? '✅ 協賛表明済み'
                  : '🏢 このプロジェクトに協賛する'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
