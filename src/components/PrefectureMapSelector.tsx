import { PointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { geoCentroid, geoMercator, geoPath } from 'd3-geo';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import {
  List,
  Map as MapIcon,
  RotateCcw,
  Search,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { feature as topojsonFeature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { PREFECTURE_CODES } from '../data/prefectureCodes';

interface MlitProperties {
  N03_001?: string | null;
  N03_002?: string | null;
  N03_003?: string | null;
  N03_004?: string | null;
  N03_007?: string | null;
}

interface MunicipalityGroup {
  key: string;
  code: string;
  displayName: string; // e.g., "神戸市中央区", "姫路市", "福崎町", "小布施町"
  shortLabel: string; // e.g., "中央区", "姫路市", "福崎町"
  parentLabel: string | null; // e.g., "神戸市", "神崎郡", null
  kind: '市' | '区' | '町' | '村';
  features: Feature<Geometry, MlitProperties>[];
  isRemoteIsland: boolean;
  colorIndex: number;
}

interface RenderedMunicipality {
  muni: MunicipalityGroup;
  paths: string[];
  labelX: number;
  labelY: number;
  bboxWidth: number;
  bboxHeight: number;
  areaScore: number;
}

const SVG_WIDTH = 800;
const SVG_HEIGHT = 560;

// 地形が隣同士で見分けやすい優しいパステルカラーパレット
const FILL_PALETTE = [
  '#E6F4EA', // 淡い若草
  '#DCFCE7', // 淡いエメラルド
  '#ECFCCB', // 淡いライム
  '#FEF3C7', // 淡い生成りアンバー
  '#E0F2FE', // 淡い空色
  '#F0FDF4', // 淡いミント
  '#FFEDD5', // 淡いアプリコット
  '#CCFBF1', // 淡いティール
];

// 読み込み済みTopoJSONのメモリキャッシュ
const topologyCache = new Map<string, Topology>();

function detectRemoteIsland(
  prefCode: string,
  centroid: [number, number]
): boolean {
  const [lon, lat] = centroid;
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return false;
  if (prefCode === '13' && lat < 35.4) return true; // 東京都：伊豆・小笠原諸島
  if (prefCode === '46' && lat < 30.1) return true; // 鹿児島県：奄美・トカラ諸島
  if (prefCode === '47' && lon > 130.0) return true; // 沖縄県：大東諸島
  if (prefCode === '01' && lon > 146.0) return true; // 北海道：遠隔島しょ
  return false;
}

function getMunicipalityKind(name: string): '市' | '区' | '町' | '村' {
  if (name.endsWith('区')) return '区';
  if (name.endsWith('市')) return '市';
  if (name.endsWith('町')) return '町';
  return '村';
}

function buildMunicipalityGroups(
  prefCode: string,
  topology: Topology
): MunicipalityGroup[] {
  const objKeys = Object.keys(topology.objects);
  if (objKeys.length === 0) return [];
  const obj = topology.objects[objKeys[0]] as GeometryCollection<MlitProperties>;
  const fc = topojsonFeature(topology, obj) as FeatureCollection<
    Geometry,
    MlitProperties
  >;

  const map = new Map<string, MunicipalityGroup>();
  let seq = 0;

  for (const feat of fc.features) {
    const props = feat.properties || {};
    const rawName = (props.N03_004 || '').trim();
    if (!rawName || rawName.includes('所属未定地')) continue;

    const parent = (props.N03_003 || '').trim() || null;
    const isDesignatedWard = Boolean(parent && parent.endsWith('市'));
    const displayName = isDesignatedWard ? `${parent}${rawName}` : rawName;
    const code = (props.N03_007 || displayName).trim();
    const key = `${code}_${displayName}`;

    const existing = map.get(key);
    if (existing) {
      existing.features.push(feat);
    } else {
      const centroid = geoCentroid(feat);
      const isRemoteIsland = detectRemoteIsland(prefCode, centroid);
      map.set(key, {
        key,
        code,
        displayName,
        shortLabel: isDesignatedWard ? rawName : rawName,
        parentLabel: parent,
        kind: getMunicipalityKind(displayName),
        features: [feat],
        isRemoteIsland,
        colorIndex: seq++ % FILL_PALETTE.length,
      });
    }
  }

  // JISコード順にソート（市・区・町・村が綺麗に並ぶ）
  return Array.from(map.values()).sort((a, b) => a.code.localeCompare(b.code));
}

interface PrefectureMapSelectorProps {
  prefecture: string;
  onSelectMunicipality: (fullRegion: string) => void;
  getCityPostCount: (fullRegion: string) => number;
}

export function PrefectureMapSelector({
  prefecture,
  onSelectMunicipality,
  getCityPostCount,
}: PrefectureMapSelectorProps) {
  const prefCode = PREFECTURE_CODES[prefecture] || '';

  const [topology, setTopology] = useState<Topology | null>(() =>
    prefCode ? topologyCache.get(prefCode) ?? null : null
  );
  const [loading, setLoading] = useState<boolean>(
    () => Boolean(prefCode) && !topologyCache.has(prefCode)
  );
  const [loadError, setLoadError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  // ズーム＆パン状態
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });

  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setSearchQuery('');
    setHoveredKey(null);

    if (!prefCode) {
      setLoadError('地図データが見つかりませんでした');
      setLoading(false);
      return;
    }

    const cached = topologyCache.get(prefCode);
    if (cached) {
      setTopology(cached);
      setLoading(false);
      setLoadError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    fetch(`/data/topojson/${prefCode}.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<Topology>;
      })
      .then((json) => {
        if (cancelled) return;
        topologyCache.set(prefCode, json);
        setTopology(json);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setLoadError('都道府県の地図データの読み込みに失敗しました');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [prefCode]);

  const allMunicipalities = useMemo(() => {
    if (!topology || !prefCode) return [];
    return buildMunicipalityGroups(prefCode, topology);
  }, [topology, prefCode]);

  const { renderedMainland, remoteIslands } = useMemo(() => {
    if (allMunicipalities.length === 0) {
      return { renderedMainland: [] as RenderedMunicipality[], remoteIslands: [] as MunicipalityGroup[] };
    }

    const mainlandGroups = allMunicipalities.filter((m) => !m.isRemoteIsland);
    const islandGroups = allMunicipalities.filter((m) => m.isRemoteIsland);
    const targetGroups = mainlandGroups.length > 0 ? mainlandGroups : allMunicipalities;

    const mainlandFeatures: Feature<Geometry, MlitProperties>[] = [];
    for (const grp of targetGroups) {
      for (const f of grp.features) {
        mainlandFeatures.push(f);
      }
    }

    const fc: FeatureCollection<Geometry, MlitProperties> = {
      type: 'FeatureCollection',
      features: mainlandFeatures,
    };

    const projection = geoMercator().fitExtent(
      [
        [24, 24],
        [SVG_WIDTH - 24, SVG_HEIGHT - 24],
      ],
      fc
    );
    const pathGenerator = geoPath(projection);

    const rendered: RenderedMunicipality[] = targetGroups.map((muni) => {
      const paths: string[] = [];
      let bestArea = -1;
      let labelX = SVG_WIDTH / 2;
      let labelY = SVG_HEIGHT / 2;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      for (const f of muni.features) {
        const d = pathGenerator(f);
        if (!d) continue;
        paths.push(d);

        const area = pathGenerator.area(f);
        const bounds = pathGenerator.bounds(f);
        if (Number.isFinite(bounds[0][0]) && Number.isFinite(bounds[1][0])) {
          minX = Math.min(minX, bounds[0][0]);
          minY = Math.min(minY, bounds[0][1]);
          maxX = Math.max(maxX, bounds[1][0]);
          maxY = Math.max(maxY, bounds[1][1]);
        }

        if (area > bestArea) {
          bestArea = area;
          const c = pathGenerator.centroid(f);
          if (Number.isFinite(c[0]) && Number.isFinite(c[1])) {
            labelX = c[0];
            labelY = c[1];
          }
        }
      }

      const bboxWidth = Number.isFinite(minX) ? Math.max(0, maxX - minX) : 0;
      const bboxHeight = Number.isFinite(minY) ? Math.max(0, maxY - minY) : 0;

      return {
        muni,
        paths,
        labelX,
        labelY,
        bboxWidth,
        bboxHeight,
        areaScore: bestArea > 0 ? bestArea : bboxWidth * bboxHeight,
      };
    });

    return {
      renderedMainland: rendered,
      remoteIslands: mainlandGroups.length > 0 ? islandGroups : [],
    };
  }, [allMunicipalities]);

  const normalizedQuery = searchQuery.trim();
  const matchesQuery = (m: MunicipalityGroup) => {
    if (!normalizedQuery) return true;
    return (
      m.displayName.includes(normalizedQuery) ||
      (m.parentLabel ? m.parentLabel.includes(normalizedQuery) : false)
    );
  };

  const hoveredMuni = allMunicipalities.find((m) => m.key === hoveredKey) || null;

  // ドラッグパン用ハンドラ
  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (zoom <= 1) return;
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
    };
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragRef.current.moved = true;
    }
    const maxOffset = (zoom - 1) * 260;
    setPan({
      x: Math.max(-maxOffset, Math.min(maxOffset, dragRef.current.originX + dx)),
      y: Math.max(-maxOffset, Math.min(maxOffset, dragRef.current.originY + dy)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleSelectMuni = (muni: MunicipalityGroup) => {
    if (dragRef.current.moved) {
      dragRef.current.moved = false;
      return;
    }
    onSelectMunicipality(`${prefecture} ${muni.displayName}`);
  };

  const handleZoomIn = () => setZoom((z) => Math.min(4, Number((z + 0.6).toFixed(2))));
  const handleZoomOut = () => {
    setZoom((z) => {
      const next = Math.max(1, Number((z - 0.6).toFixed(2)));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };
  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  // 一覧ビュー用のグルーピング（市・区 / 町・村）
  const filteredList = allMunicipalities.filter(matchesQuery);
  const groupedList = useMemo(() => {
    const citiesAndWards = filteredList.filter(
      (m) => m.kind === '市' || m.kind === '区'
    );
    const townsAndVillages = filteredList.filter(
      (m) => m.kind === '町' || m.kind === '村'
    );
    return { citiesAndWards, townsAndVillages };
  }, [filteredList]);

  // ズーム計算用のSVG viewBox
  const vbW = SVG_WIDTH / zoom;
  const vbH = SVG_HEIGHT / zoom;
  const vbX = (SVG_WIDTH - vbW) / 2 - pan.x / zoom;
  const vbY = (SVG_HEIGHT - vbH) / 2 - pan.y / zoom;

  if (loading) {
    return (
      <div className="bg-sky-50/75 rounded-3xl border-2 border-sky-200/80 p-10 flex flex-col items-center justify-center gap-3 text-emerald-900 font-bold">
        <div className="w-8 h-8 border-4 border-emerald-700 border-t-transparent rounded-full animate-spin" />
        <span>{prefecture}の市区町村地図を読み込んでいます...</span>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="bg-red-50 rounded-2xl border border-red-200 p-6 text-center text-red-700 font-bold">
        {loadError}
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* 上部コントロールバー（地図／一覧切り替え＋検索） */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="inline-flex bg-white p-1 rounded-2xl border border-stone-200 shadow-sm self-start">
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`px-3.5 py-1.5 rounded-xl font-bold text-sm flex items-center gap-1.5 transition cursor-pointer ${
              viewMode === 'map'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'text-stone-600 hover:text-emerald-800'
            }`}
          >
            <MapIcon className="w-4 h-4" />
            <span>{prefecture}の地図</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`px-3.5 py-1.5 rounded-xl font-bold text-sm flex items-center gap-1.5 transition cursor-pointer ${
              viewMode === 'list'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'text-stone-600 hover:text-emerald-800'
            }`}
          >
            <List className="w-4 h-4" />
            <span>市区町村一覧（{allMunicipalities.length}）</span>
          </button>
        </div>

        {/* 市区町村検索ボックス */}
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="市区町村名でさがす..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border-2 border-stone-200 focus:border-emerald-600 focus:outline-none bg-white text-sm font-bold text-stone-800"
          />
        </div>
      </div>

      {/* 地図ビュー */}
      {viewMode === 'map' ? (
        <div className="space-y-3">
          {/* ホバー中の地域情報＆ズームボタン */}
          <div className="flex items-center justify-between gap-2 flex-wrap bg-white px-3.5 py-2.5 rounded-2xl border border-emerald-200 shadow-xs">
            <div className="text-sm sm:text-base font-bold text-emerald-950 min-w-0">
              {hoveredMuni ? (
                <span className="flex items-center gap-1.5 flex-wrap">
                  <span>📍</span>
                  {hoveredMuni.parentLabel &&
                    !hoveredMuni.displayName.startsWith(hoveredMuni.parentLabel) && (
                      <span className="text-xs font-bold text-stone-500">
                        {hoveredMuni.parentLabel}
                      </span>
                    )}
                  <span>{hoveredMuni.displayName}</span>
                  <span className="px-2 py-0.5 rounded-full text-xs bg-emerald-100 text-emerald-900">
                    投稿 {getCityPostCount(`${prefecture} ${hoveredMuni.displayName}`)}件
                  </span>
                </span>
              ) : (
                <span className="text-stone-500 text-xs sm:text-sm font-normal">
                  地図上の市区町村をタップしてください（全{allMunicipalities.length}市区町村）
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleZoomIn}
                title="拡大"
                aria-label="地図を拡大"
                className="p-2 rounded-xl bg-stone-100 hover:bg-emerald-100 text-stone-800 transition cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoom <= 1}
                title="縮小"
                aria-label="地図を縮小"
                className="p-2 rounded-xl bg-stone-100 hover:bg-emerald-100 disabled:opacity-40 text-stone-800 transition cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              {zoom > 1 && (
                <button
                  type="button"
                  onClick={handleResetView}
                  title="全体表示に戻す"
                  aria-label="全体表示に戻す"
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-bold text-xs flex items-center gap-1 transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>全体</span>
                </button>
              )}
            </div>
          </div>

          {/* 地理SVGマップ本体 */}
          <div className="bg-sky-50/75 rounded-3xl border-2 border-sky-200/80 p-2 sm:p-3 shadow-inner relative overflow-hidden">
            {zoom > 1 && (
              <div className="absolute top-3 left-3 z-10 bg-white/90 text-sky-900 text-xs font-bold px-2.5 py-1 rounded-lg border border-sky-200 shadow-xs pointer-events-none">
                ドラッグで地図を動かせます（{Math.round(zoom * 100)}%）
              </div>
            )}

            <svg
              viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className={`w-full h-[360px] sm:h-[460px] select-none touch-none ${
                zoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''
              }`}
              role="img"
              aria-label={`${prefecture}の市区町村地図`}
            >
              {/* ポリゴンレイヤー */}
              <g>
                {renderedMainland.map((item) => {
                  const fullRegion = `${prefecture} ${item.muni.displayName}`;
                  const postCount = getCityPostCount(fullRegion);
                  const hasPosts = postCount > 0;
                  const isHovered = hoveredKey === item.muni.key;
                  const isMatch = matchesQuery(item.muni);
                  const dimmed = Boolean(normalizedQuery) && !isMatch;

                  let fill = FILL_PALETTE[item.muni.colorIndex];
                  let stroke = '#FFFFFF';
                  if (hasPosts) {
                    fill = isHovered ? '#047857' : '#059669';
                    stroke = '#064E3B';
                  } else if (normalizedQuery && isMatch) {
                    fill = isHovered ? '#D97706' : '#F59E0B';
                    stroke = '#78350F';
                  } else if (isHovered) {
                    fill = '#10B981';
                    stroke = '#065F46';
                  } else if (dimmed) {
                    fill = '#E7E5E4';
                  }

                  return (
                    <g
                      key={item.muni.key}
                      onMouseEnter={() => setHoveredKey(item.muni.key)}
                      onMouseLeave={() => setHoveredKey(null)}
                      onClick={() => handleSelectMuni(item.muni)}
                      className="cursor-pointer transition-colors duration-100"
                    >
                      <title>
                        {item.muni.parentLabel &&
                        !item.muni.displayName.startsWith(item.muni.parentLabel)
                          ? `${item.muni.parentLabel} ${item.muni.displayName}`
                          : item.muni.displayName}
                        （投稿{postCount}件）
                      </title>
                      {item.paths.map((d, pIdx) => (
                        <path
                          key={`${item.muni.key}-p-${pIdx}`}
                          d={d}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={(isHovered || hasPosts ? 1.8 : 1.0) / zoom}
                          strokeLinejoin="round"
                        />
                      ))}
                    </g>
                  );
                })}
              </g>

              {/* ラベル＆投稿件数バッジレイヤー */}
              <g className="pointer-events-none">
                {renderedMainland.map((item) => {
                  const fullRegion = `${prefecture} ${item.muni.displayName}`;
                  const postCount = getCityPostCount(fullRegion);
                  const hasPosts = postCount > 0;
                  const isHovered = hoveredKey === item.muni.key;
                  const isMatch = Boolean(normalizedQuery) && matchesQuery(item.muni);

                  // ズーム倍率に応じて見やすいサイズの市区町村にラベルを表示
                  const visibleW = item.bboxWidth * zoom;
                  const visibleH = item.bboxHeight * zoom;
                  const showLabel =
                    hasPosts ||
                    isHovered ||
                    isMatch ||
                    (visibleW >= 42 && visibleH >= 20);

                  if (!showLabel) return null;

                  const fontSize = Math.max(8, Math.min(13, 11 / Math.sqrt(zoom))) / (zoom > 1 ? Math.pow(zoom, 0.45) : 1);
                  const textColor =
                    hasPosts || isHovered || isMatch ? '#FFFFFF' : '#1C1917';
                  const haloColor =
                    hasPosts || isHovered || isMatch ? '#064E3B' : '#FFFFFF';

                  return (
                    <g key={`${item.muni.key}-label`}>
                      <text
                        x={item.labelX}
                        y={item.labelY}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={fontSize}
                        fontWeight="700"
                        fill={textColor}
                        stroke={haloColor}
                        strokeWidth={2.4 / zoom}
                        paintOrder="stroke"
                      >
                        {item.muni.shortLabel}
                      </text>
                      {hasPosts && (
                        <g
                          transform={`translate(${item.labelX}, ${
                            item.labelY - 12 / zoom
                          })`}
                        >
                          <circle
                            r={8 / zoom}
                            fill="#FBBF24"
                            stroke="#FFFFFF"
                            strokeWidth={1.5 / zoom}
                          />
                          <text
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize={9 / zoom}
                            fontWeight="700"
                            fill="#1C1917"
                          >
                            {postCount}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>

          {/* 遠隔島しょ部がある場合のクイック選択トレイ（東京・鹿児島・沖縄など） */}
          {remoteIslands.length > 0 && (
            <div className="bg-white rounded-2xl border-2 border-sky-200 p-3.5 space-y-2">
              <div className="text-xs font-bold text-sky-900">
                🏝️ 島しょ・離島エリア（タップして選択）
              </div>
              <div className="flex flex-wrap gap-2">
                {remoteIslands.map((muni) => {
                  const full = `${prefecture} ${muni.displayName}`;
                  const count = getCityPostCount(full);
                  return (
                    <button
                      key={muni.key}
                      type="button"
                      onClick={() => onSelectMunicipality(full)}
                      className={`px-3 py-2 rounded-xl border-2 font-bold text-sm flex items-center gap-1.5 transition cursor-pointer ${
                        count > 0
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                          : 'bg-sky-50/60 border-sky-200 text-stone-800 hover:border-emerald-500'
                      }`}
                    >
                      <span>{muni.displayName}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-xs ${
                          count > 0
                            ? 'bg-emerald-700 text-white'
                            : 'bg-white text-stone-600'
                        }`}
                      >
                        {count}件
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 検索結果が絞られている場合は直下にワンタップ候補も表示 */}
          {normalizedQuery && (
            <div className="bg-white rounded-2xl border-2 border-amber-300 p-3.5 space-y-2">
              <div className="text-xs font-bold text-amber-900">
                「{normalizedQuery}」に一致する市区町村（{filteredList.length}件）
              </div>
              {filteredList.length === 0 ? (
                <p className="text-sm text-stone-500">一致する市区町村はありません</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {filteredList.map((muni) => {
                    const full = `${prefecture} ${muni.displayName}`;
                    const count = getCityPostCount(full);
                    return (
                      <button
                        key={muni.key}
                        type="button"
                        onClick={() => onSelectMunicipality(full)}
                        className="px-3.5 py-2 rounded-xl border-2 border-amber-400 bg-amber-50 hover:bg-amber-100 text-stone-900 font-bold text-sm flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <span>{muni.displayName}</span>
                        <span className="text-xs text-stone-600">({count}件)</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* 市区町村一覧ビュー（市・区 / 町・村に分類してすべて表示） */
        <div className="space-y-4">
          {filteredList.length === 0 ? (
            <div className="bg-white rounded-2xl p-6 text-center text-stone-500 border border-stone-200">
              「{normalizedQuery}」に一致する市区町村はありません
            </div>
          ) : (
            <>
              {groupedList.citiesAndWards.length > 0 && (
                <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-stone-200 space-y-2.5">
                  <div className="text-xs font-bold text-stone-500">
                    市・区（{groupedList.citiesAndWards.length}）
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {groupedList.citiesAndWards.map((muni) => {
                      const full = `${prefecture} ${muni.displayName}`;
                      const count = getCityPostCount(full);
                      return (
                        <button
                          key={muni.key}
                          type="button"
                          onClick={() => onSelectMunicipality(full)}
                          className={`p-3 rounded-xl border-2 font-bold text-sm sm:text-base flex items-center justify-between gap-2 transition cursor-pointer ${
                            count > 0
                              ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                              : 'bg-stone-50/70 border-stone-200 text-stone-800 hover:border-emerald-500 hover:bg-emerald-50/40'
                          }`}
                        >
                          <span className="truncate">{muni.displayName}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs shrink-0 ${
                              count > 0
                                ? 'bg-emerald-700 text-white'
                                : 'bg-white text-stone-600 border border-stone-200'
                            }`}
                          >
                            {count}件
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {groupedList.townsAndVillages.length > 0 && (
                <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-stone-200 space-y-2.5">
                  <div className="text-xs font-bold text-stone-500">
                    町・村（{groupedList.townsAndVillages.length}）
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {groupedList.townsAndVillages.map((muni) => {
                      const full = `${prefecture} ${muni.displayName}`;
                      const count = getCityPostCount(full);
                      return (
                        <button
                          key={muni.key}
                          type="button"
                          onClick={() => onSelectMunicipality(full)}
                          className={`p-3 rounded-xl border-2 font-bold text-sm sm:text-base flex items-center justify-between gap-2 transition cursor-pointer ${
                            count > 0
                              ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                              : 'bg-stone-50/70 border-stone-200 text-stone-800 hover:border-emerald-500 hover:bg-emerald-50/40'
                          }`}
                        >
                          <div className="min-w-0 text-left">
                            {muni.parentLabel && (
                              <span className="block text-[11px] font-normal text-stone-500 leading-tight">
                                {muni.parentLabel}
                              </span>
                            )}
                            <span className="truncate block">{muni.displayName}</span>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs shrink-0 ${
                              count > 0
                                ? 'bg-emerald-700 text-white'
                                : 'bg-white text-stone-600 border border-stone-200'
                            }`}
                          >
                            {count}件
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
