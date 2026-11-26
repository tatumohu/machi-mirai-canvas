import { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  Loader2,
  LocateFixed,
  MapPin,
  Mic,
  Navigation,
  Search,
  Trash2,
} from 'lucide-react';
import { LOCAL_PLACE_CATALOG, MUNICIPALITY_COORDS } from '../data/municipalities';

interface SearchCandidate {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  source: 'local' | 'nominatim';
}

interface LocationPinPickerProps {
  currentMunicipality: string;
  spotName: string;
  spotLat: number | null;
  spotLng: number | null;
  recordingId: string | null;
  onChangeSpotName: (val: string) => void;
  onSetPin: (lat: number, lng: number, suggestedName?: string) => void;
  onClearPin: () => void;
  onDetectCurrentLocation: () => void;
  onToggleVoice: (fieldId: string, onTranscript: (text: string) => void) => void;
}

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

function createGoogleStylePinElement(): HTMLDivElement {
  const wrap = document.createElement('div');
  wrap.style.cssText =
    'display:flex;flex-direction:column;align-items:center;cursor:grab;user-select:none;';
  wrap.innerHTML = `
    <div style="width:34px;height:34px;border-radius:999px 999px 999px 0;transform:rotate(-45deg);background:#DC2626;border:3px solid #FFFFFF;box-shadow:0 4px 12px rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;">
      <div style="width:11px;height:11px;border-radius:999px;background:#FFFFFF;transform:rotate(45deg);"></div>
    </div>
    <div style="width:12px;height:4px;border-radius:999px;background:rgba(0,0,0,0.3);margin-top:3px;"></div>
  `;
  return wrap;
}

export function LocationPinPicker({
  currentMunicipality,
  spotName,
  spotLat,
  spotLng,
  recordingId,
  onChangeSpotName,
  onSetPin,
  onClearPin,
  onDetectCurrentLocation,
  onToggleVoice,
}: LocationPinPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);
  const searchSeqRef = useRef<number>(0);
  const onSetPinRef = useRef(onSetPin);
  onSetPinRef.current = onSetPin;

  const [tileMode, setTileMode] = useState<'roadmap' | 'satellite'>('roadmap');
  const tileModeRef = useRef<'roadmap' | 'satellite'>('roadmap');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [searchResults, setSearchResults] = useState<SearchCandidate[]>([]);
  const [searchMessage, setSearchMessage] = useState<string | null>(null);

  const defaultCenter = useMemo(
    () => MUNICIPALITY_COORDS[currentMunicipality] || { lat: 36.6953, lng: 138.3168 },
    [currentMunicipality]
  );

  const quickLocalSuggestions = useMemo(
    () =>
      LOCAL_PLACE_CATALOG.filter((p) => p.municipality === currentMunicipality).slice(0, 4),
    [currentMunicipality]
  );

  // MapLibre インタラクティブ地図の初期化（マウント時に1回だけ生成し、タブ切替でピンや視点をリセットしない）
  useEffect(() => {
    if (!mapContainerRef.current) return;

    const initCenter: [number, number] =
      spotLat !== null && spotLng !== null
        ? [spotLng, spotLat]
        : [defaultCenter.lng, defaultCenter.lat];

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: OPENFREEMAP_LIBERTY_STYLE,
      center: initCenter,
      zoom: 15.5,
      maxZoom: 20,
    });

    let fallbackApplied = false;
    map.on('error', () => {
      if (!fallbackApplied && tileModeRef.current === 'roadmap') {
        fallbackApplied = true;
        map.setStyle(buildOsmFallbackStyle());
      }
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

    // タッチまたはクリックで直接ピンを指定・移動
    map.on('click', (e) => {
      onSetPinRef.current(e.lngLat.lat, e.lngLat.lng);
    });

    mapRef.current = map;

    return () => {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 地図 ⇄ 航空写真 タブ切替（カメラ位置・ズーム・赤いピンを完全に維持したままスタイルのみ切替）
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileModeRef.current === tileMode) return;
    tileModeRef.current = tileMode;
    const nextStyle = tileMode === 'satellite' ? buildSatelliteStyle() : OPENFREEMAP_LIBERTY_STYLE;
    map.setStyle(nextStyle);
  }, [tileMode]);

  // 自治体変更時にピン未指定なら地図中心を移動
  useEffect(() => {
    if (!mapRef.current) return;
    if (spotLat === null || spotLng === null) {
      mapRef.current.flyTo({
        center: [defaultCenter.lng, defaultCenter.lat],
        zoom: 15.5,
        duration: 600,
      });
    }
  }, [defaultCenter.lat, defaultCenter.lng, spotLat, spotLng]);

  // ピン位置の同期（ドラッグ可能）
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (spotLat === null || spotLng === null) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }

    if (!markerRef.current) {
      const el = createGoogleStylePinElement();
      const marker = new maplibregl.Marker({
        element: el,
        anchor: 'bottom',
        draggable: true,
      })
        .setLngLat([spotLng, spotLat])
        .addTo(map);

      marker.on('dragend', () => {
        const lngLat = marker.getLngLat();
        onSetPinRef.current(lngLat.lat, lngLat.lng);
      });

      markerRef.current = marker;
    } else {
      markerRef.current.setLngLat([spotLng, spotLat]);
    }
  }, [spotLat, spotLng]);

  // 住所・名称検索（ローカル辞書即時一致＋OpenStreetMap Nominatimジオコーディング）
  const handleSearch = async () => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      setSearchMessage('住所・施設名・スポット名を入力してください');
      return;
    }

    if (searchAbortRef.current) {
      searchAbortRef.current.abort();
    }
    const seq = ++searchSeqRef.current;

    setIsSearching(true);
    setSearchMessage(null);

    const normalizedQ = q.toLowerCase().replace(/\s+/g, '');

    // 1. ローカル候補から検索
    const localHits: SearchCandidate[] = [];
    LOCAL_PLACE_CATALOG.forEach((item, idx) => {
      const hay = `${item.name}${item.address}${item.municipality}`.toLowerCase().replace(/\s+/g, '');
      if (hay.includes(normalizedQ)) {
        localHits.push({
          id: `local_${idx}`,
          name: item.name,
          address: item.address,
          lat: item.lat,
          lng: item.lng,
          source: 'local',
        });
      }
    });

    Object.entries(MUNICIPALITY_COORDS).forEach(([muni, coords]) => {
      const hay = muni.toLowerCase().replace(/\s+/g, '');
      if (hay.includes(normalizedQ) && !localHits.some((h) => h.name === muni)) {
        localHits.push({
          id: `muni_${muni}`,
          name: `${muni} 中心付近`,
          address: muni,
          lat: coords.lat,
          lng: coords.lng,
          source: 'local',
        });
      }
    });

    setSearchResults(localHits);

    // 2. 外部ジオコーディング（Nominatim）で実際の住所・施設名も検索
    try {
      const controller = new AbortController();
      searchAbortRef.current = controller;
      const timer = window.setTimeout(() => controller.abort(), 3500);
      const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=jp&accept-language=ja&limit=5&q=${encodeURIComponent(
        q
      )}`;
      const res = await fetch(url, { signal: controller.signal });
      window.clearTimeout(timer);

      if (seq !== searchSeqRef.current) return;

      if (res.ok) {
        const data = (await res.json()) as Array<{
          place_id: number;
          display_name: string;
          lat: string;
          lon: string;
        }>;
        if (seq !== searchSeqRef.current) return;

        const remoteHits: SearchCandidate[] = data
          .map<SearchCandidate | null>((d) => {
            const latNum = parseFloat(d.lat);
            const lngNum = parseFloat(d.lon);
            if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) return null;
            const shortName = d.display_name.split(',')[0]?.trim() || q;
            return {
              id: `nom_${d.place_id}`,
              name: shortName,
              address: d.display_name,
              lat: latNum,
              lng: lngNum,
              source: 'nominatim',
            };
          })
          .filter((x): x is SearchCandidate => x !== null);

        const merged = [...localHits];
        remoteHits.forEach((rh) => {
          const dup = merged.some(
            (m) => Math.abs(m.lat - rh.lat) < 0.0005 && Math.abs(m.lng - rh.lng) < 0.0005
          );
          if (!dup) merged.push(rh);
        });

        setSearchResults(merged);
        if (merged.length === 0) {
          setSearchMessage(
            '候補が見つかりませんでした。別の名称を試すか、下の地図を直接タップしてピンを置いてください。'
          );
        }
      } else if (localHits.length === 0) {
        setSearchMessage(
          '該当する場所が見つかりませんでした。地図を直接タップしてピンを指定することもできます。'
        );
      }
    } catch {
      if (seq !== searchSeqRef.current) return;
      if (localHits.length === 0) {
        setSearchMessage(
          'オフライン環境のため登録スポットのみ検索しました。下の地図を直接タップ・クリックしてピンを指定できます。'
        );
      }
    } finally {
      if (seq === searchSeqRef.current) {
        setIsSearching(false);
      }
    }
  };

  const handleSelectCandidate = (c: SearchCandidate) => {
    searchSeqRef.current += 1;
    if (searchAbortRef.current) {
      searchAbortRef.current.abort();
      searchAbortRef.current = null;
    }
    setIsSearching(false);
    onSetPin(c.lat, c.lng, c.name);
    setSearchQuery(c.name);
    setSearchResults([]);
    setSearchMessage(null);
    if (mapRef.current) {
      mapRef.current.flyTo({
        center: [c.lng, c.lat],
        zoom: 16.5,
        duration: 700,
      });
    }
  };

  const hasPin = spotLat !== null && spotLng !== null;

  return (
    <div className="space-y-3 pt-1">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <label
          htmlFor="pin-search-input"
          className="text-xs font-bold text-stone-500 flex items-center gap-1.5"
        >
          <MapPin className="w-3.5 h-3.5 text-emerald-700" />
          場所（任意）
        </label>

        <button
          type="button"
          onClick={() => {
            onDetectCurrentLocation();
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-stone-200 text-stone-600 hover:border-emerald-600 hover:text-emerald-800 font-bold text-xs cursor-pointer transition"
        >
          <LocateFixed className="w-3.5 h-3.5" />
          現在地
        </button>
      </div>

      {/* 住所・名称検索バー */}
      <div className="space-y-2">
        <div className="flex gap-1.5 items-center">
          <div className="relative flex-1 flex items-center">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 pointer-events-none" />
            <input
              id="pin-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleSearch();
                }
              }}
              placeholder="場所を検索、または下の地図をタップ"
              className="w-full pl-9 pr-11 py-2.5 rounded-xl border border-stone-200 focus:border-emerald-600 focus:outline-none text-sm bg-white"
            />
            <button
              type="button"
              onClick={() =>
                onToggleVoice('pin-search-input', (txt) =>
                  setSearchQuery((prev) => (prev ? `${prev} ${txt}` : txt))
                )
              }
              title="声で検索語を入力"
              aria-label="場所を声で入力"
              className={`absolute right-2 p-1.5 rounded-full bg-stone-100 hover:bg-emerald-100 text-stone-700 transition cursor-pointer ${
                recordingId === 'pin-search-input' ? 'mic-recording' : ''
              }`}
            >
              <Mic className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => void handleSearch()}
            disabled={isSearching}
            className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold text-sm flex items-center gap-1.5 shrink-0 cursor-pointer transition"
          >
            {isSearching ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Search className="w-4 h-4" />
            )}
            <span>検索</span>
          </button>
        </div>

        {/* よく使う地域スポットのクイック候補 */}
        {quickLocalSuggestions.length > 0 && searchResults.length === 0 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold text-stone-400">候補：</span>
            {quickLocalSuggestions.map((item) => (
              <button
                key={item.name}
                type="button"
                onClick={() =>
                  handleSelectCandidate({
                    id: item.name,
                    name: item.name,
                    address: item.address,
                    lat: item.lat,
                    lng: item.lng,
                    source: 'local',
                  })
                }
                className="px-2.5 py-1 rounded-full bg-stone-100 hover:bg-emerald-50 hover:text-emerald-800 border border-stone-200 text-xs font-bold text-stone-600 transition cursor-pointer"
              >
                📍 {item.name}
              </button>
            ))}
          </div>
        )}

        {/* 検索結果ドロップダウン */}
        {searchResults.length > 0 && (
          <div className="bg-white rounded-xl border-2 border-emerald-200 shadow-md divide-y divide-stone-100 overflow-hidden">
            {searchResults.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => handleSelectCandidate(c)}
                className="w-full px-3.5 py-2.5 text-left hover:bg-emerald-50 transition flex items-start gap-2.5 cursor-pointer"
              >
                <MapPin className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-sm text-stone-900 truncate">{c.name}</div>
                  <div className="text-xs text-stone-500 truncate">{c.address}</div>
                </div>
                <span className="text-[11px] font-bold text-emerald-700 shrink-0 mt-0.5">
                  ピンを置く →
                </span>
              </button>
            ))}
          </div>
        )}

        {searchMessage && (
          <p className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            {searchMessage}
          </p>
        )}
      </div>

      {/* 方法2：地図をタッチ／クリック・ピンドラッグして直接指定 */}
      <div className="relative rounded-2xl overflow-hidden border-2 border-stone-200 bg-stone-100">
        <div
          ref={mapContainerRef}
          id="create-pin-picker-map"
          className="w-full h-56 sm:h-64"
        />

        {/* 左上：地図 / 航空写真 切替 */}
        <div className="absolute top-2.5 left-2.5 z-10 inline-flex bg-white/95 backdrop-blur rounded-lg shadow border border-stone-200 p-0.5 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTileMode('roadmap')}
            className={`px-2.5 py-1 rounded-md cursor-pointer transition ${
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
            className={`px-2.5 py-1 rounded-md cursor-pointer transition ${
              tileMode === 'satellite'
                ? 'bg-emerald-700 text-white'
                : 'text-stone-700 hover:bg-stone-100'
            }`}
          >
            航空写真
          </button>
        </div>

        {/* 下部操作ガイドオーバーレイ */}
        <div className="absolute bottom-2.5 left-2.5 right-2.5 z-10 pointer-events-none flex justify-center">
          <div className="bg-stone-900/85 text-white text-[11px] sm:text-xs font-bold px-3 py-1.5 rounded-full shadow flex items-center gap-1.5">
            <Navigation className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            {hasPin
              ? '別の場所をクリック、または赤いピンをドラッグして移動できます'
              : '地図上をタップ・クリックするとピンを配置できます'}
          </div>
        </div>
      </div>

      {/* ピン指定ステータス＆スポット名称編集 */}
      {hasPin ? (
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-red-600 shrink-0" />
              <span>
                ピン指定中（緯度 {spotLat.toFixed(5)} / 経度 {spotLng.toFixed(5)}）
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                onClearPin();
                setSearchQuery('');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-red-200 text-red-700 hover:bg-red-50 font-bold text-xs cursor-pointer transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              ピンを解除（未指定にする）
            </button>
          </div>

          <div>
            <label
              htmlFor="post-spot-input"
              className="block text-xs font-bold text-stone-700 mb-1"
            >
              ピンの場所名（地図や投稿に表示されます）
            </label>
            <input
              id="post-spot-input"
              type="text"
              value={spotName}
              onChange={(e) => onChangeSpotName(e.target.value)}
              placeholder="例：栗の木通り空き家前、〇〇小学校の東側"
              className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white focus:border-emerald-600 focus:outline-none text-sm"
            />
          </div>
        </div>
      ) : (
        <div className="bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-xs text-stone-600 flex items-center gap-2">
          <MapPin className="w-4 h-4 text-stone-400 shrink-0" />
          <span>
            現在は<strong>ピン未指定</strong>です。このまま投稿すると場所ピンなしでタイムラインに公開されます。
          </span>
        </div>
      )}
    </div>
  );
}
