import { useState } from 'react';
import { List, Map as MapIcon } from 'lucide-react';
import { JAPAN_REGION_GROUPS } from '../data/municipalities';

type RegionKey =
  | 'hokkaido_tohoku'
  | 'kanto'
  | 'chubu'
  | 'kinki'
  | 'chugoku'
  | 'shikoku'
  | 'kyushu';

interface PrefectureTile {
  name: string;
  shortName: string;
  region: RegionKey;
  gridClass: string;
}

const REGION_META: Record<
  RegionKey,
  { label: string; tileClass: string; legendDotClass: string }
> = {
  hokkaido_tohoku: {
    label: '北海道・東北',
    tileClass: 'bg-sky-50 border-sky-300 text-sky-950 hover:bg-sky-100 hover:border-sky-500',
    legendDotClass: 'bg-sky-400',
  },
  kanto: {
    label: '関東',
    tileClass:
      'bg-emerald-50 border-emerald-300 text-emerald-950 hover:bg-emerald-100 hover:border-emerald-500',
    legendDotClass: 'bg-emerald-400',
  },
  chubu: {
    label: '中部・北陸',
    tileClass: 'bg-lime-50 border-lime-400/70 text-lime-950 hover:bg-lime-100 hover:border-lime-600',
    legendDotClass: 'bg-lime-500',
  },
  kinki: {
    label: '近畿',
    tileClass: 'bg-amber-50 border-amber-300 text-amber-950 hover:bg-amber-100 hover:border-amber-500',
    legendDotClass: 'bg-amber-400',
  },
  chugoku: {
    label: '中国',
    tileClass:
      'bg-orange-50 border-orange-300 text-orange-950 hover:bg-orange-100 hover:border-orange-500',
    legendDotClass: 'bg-orange-400',
  },
  shikoku: {
    label: '四国',
    tileClass: 'bg-teal-50 border-teal-300 text-teal-950 hover:bg-teal-100 hover:border-teal-500',
    legendDotClass: 'bg-teal-400',
  },
  kyushu: {
    label: '九州・沖縄',
    tileClass: 'bg-rose-50 border-rose-300 text-rose-950 hover:bg-rose-100 hover:border-rose-500',
    legendDotClass: 'bg-rose-400',
  },
};

const PREFECTURE_TILES: PrefectureTile[] = [
  // 北海道・東北 (7)
  { name: '北海道', shortName: '北海道', region: 'hokkaido_tohoku', gridClass: 'col-start-14 col-span-3 row-start-1 row-span-2' },
  { name: '青森県', shortName: '青森', region: 'hokkaido_tohoku', gridClass: 'col-start-14 col-span-2 row-start-4 row-span-1' },
  { name: '秋田県', shortName: '秋田', region: 'hokkaido_tohoku', gridClass: 'col-start-14 col-span-1 row-start-5 row-span-1' },
  { name: '岩手県', shortName: '岩手', region: 'hokkaido_tohoku', gridClass: 'col-start-15 col-span-1 row-start-5 row-span-1' },
  { name: '山形県', shortName: '山形', region: 'hokkaido_tohoku', gridClass: 'col-start-14 col-span-1 row-start-6 row-span-1' },
  { name: '宮城県', shortName: '宮城', region: 'hokkaido_tohoku', gridClass: 'col-start-15 col-span-1 row-start-6 row-span-1' },
  { name: '福島県', shortName: '福島', region: 'hokkaido_tohoku', gridClass: 'col-start-14 col-span-2 row-start-7 row-span-1' },

  // 関東 (7)
  { name: '群馬県', shortName: '群馬', region: 'kanto', gridClass: 'col-start-13 col-span-1 row-start-8 row-span-1' },
  { name: '栃木県', shortName: '栃木', region: 'kanto', gridClass: 'col-start-14 col-span-1 row-start-8 row-span-1' },
  { name: '茨城県', shortName: '茨城', region: 'kanto', gridClass: 'col-start-15 col-span-1 row-start-8 row-span-1' },
  { name: '埼玉県', shortName: '埼玉', region: 'kanto', gridClass: 'col-start-13 col-span-2 row-start-9 row-span-1' },
  { name: '千葉県', shortName: '千葉', region: 'kanto', gridClass: 'col-start-15 col-span-1 row-start-9 row-span-2' },
  { name: '東京都', shortName: '東京', region: 'kanto', gridClass: 'col-start-13 col-span-2 row-start-10 row-span-1' },
  { name: '神奈川県', shortName: '神奈川', region: 'kanto', gridClass: 'col-start-13 col-span-2 row-start-11 row-span-1' },

  // 中部・北陸 (9)
  { name: '石川県', shortName: '石川', region: 'chubu', gridClass: 'col-start-10 col-span-1 row-start-7 row-span-1' },
  { name: '富山県', shortName: '富山', region: 'chubu', gridClass: 'col-start-11 col-span-1 row-start-7 row-span-1' },
  { name: '新潟県', shortName: '新潟', region: 'chubu', gridClass: 'col-start-12 col-span-2 row-start-7 row-span-1' },
  { name: '福井県', shortName: '福井', region: 'chubu', gridClass: 'col-start-10 col-span-1 row-start-8 row-span-1' },
  { name: '岐阜県', shortName: '岐阜', region: 'chubu', gridClass: 'col-start-11 col-span-1 row-start-8 row-span-2' },
  { name: '長野県', shortName: '長野', region: 'chubu', gridClass: 'col-start-12 col-span-1 row-start-8 row-span-2' },
  { name: '愛知県', shortName: '愛知', region: 'chubu', gridClass: 'col-start-11 col-span-1 row-start-10 row-span-1' },
  { name: '山梨県', shortName: '山梨', region: 'chubu', gridClass: 'col-start-12 col-span-1 row-start-10 row-span-1' },
  { name: '静岡県', shortName: '静岡', region: 'chubu', gridClass: 'col-start-12 col-span-1 row-start-11 row-span-1' },

  // 近畿 (7)
  { name: '兵庫県', shortName: '兵庫', region: 'kinki', gridClass: 'col-start-7 col-span-1 row-start-9 row-span-2' },
  { name: '京都府', shortName: '京都', region: 'kinki', gridClass: 'col-start-8 col-span-2 row-start-9 row-span-1' },
  { name: '滋賀県', shortName: '滋賀', region: 'kinki', gridClass: 'col-start-10 col-span-1 row-start-9 row-span-1' },
  { name: '大阪府', shortName: '大阪', region: 'kinki', gridClass: 'col-start-8 col-span-1 row-start-10 row-span-1' },
  { name: '奈良県', shortName: '奈良', region: 'kinki', gridClass: 'col-start-9 col-span-1 row-start-10 row-span-1' },
  { name: '三重県', shortName: '三重', region: 'kinki', gridClass: 'col-start-10 col-span-1 row-start-10 row-span-2' },
  { name: '和歌山県', shortName: '和歌山', region: 'kinki', gridClass: 'col-start-8 col-span-2 row-start-11 row-span-1' },

  // 中国 (5)
  { name: '山口県', shortName: '山口', region: 'chugoku', gridClass: 'col-start-4 col-span-1 row-start-9 row-span-2' },
  { name: '島根県', shortName: '島根', region: 'chugoku', gridClass: 'col-start-5 col-span-1 row-start-9 row-span-1' },
  { name: '鳥取県', shortName: '鳥取', region: 'chugoku', gridClass: 'col-start-6 col-span-1 row-start-9 row-span-1' },
  { name: '広島県', shortName: '広島', region: 'chugoku', gridClass: 'col-start-5 col-span-1 row-start-10 row-span-1' },
  { name: '岡山県', shortName: '岡山', region: 'chugoku', gridClass: 'col-start-6 col-span-1 row-start-10 row-span-1' },

  // 四国 (4)
  { name: '愛媛県', shortName: '愛媛', region: 'shikoku', gridClass: 'col-start-5 col-span-1 row-start-12 row-span-1' },
  { name: '香川県', shortName: '香川', region: 'shikoku', gridClass: 'col-start-6 col-span-1 row-start-12 row-span-1' },
  { name: '高知県', shortName: '高知', region: 'shikoku', gridClass: 'col-start-5 col-span-1 row-start-13 row-span-1' },
  { name: '徳島県', shortName: '徳島', region: 'shikoku', gridClass: 'col-start-6 col-span-1 row-start-13 row-span-1' },

  // 九州・沖縄 (8)
  { name: '福岡県', shortName: '福岡', region: 'kyushu', gridClass: 'col-start-2 col-span-2 row-start-11 row-span-1' },
  { name: '長崎県', shortName: '長崎', region: 'kyushu', gridClass: 'col-start-1 col-span-1 row-start-12 row-span-1' },
  { name: '佐賀県', shortName: '佐賀', region: 'kyushu', gridClass: 'col-start-2 col-span-1 row-start-12 row-span-1' },
  { name: '大分県', shortName: '大分', region: 'kyushu', gridClass: 'col-start-3 col-span-1 row-start-12 row-span-1' },
  { name: '熊本県', shortName: '熊本', region: 'kyushu', gridClass: 'col-start-2 col-span-1 row-start-13 row-span-1' },
  { name: '宮崎県', shortName: '宮崎', region: 'kyushu', gridClass: 'col-start-3 col-span-1 row-start-13 row-span-1' },
  { name: '鹿児島県', shortName: '鹿児島', region: 'kyushu', gridClass: 'col-start-2 col-span-2 row-start-14 row-span-1' },
  { name: '沖縄県', shortName: '沖縄', region: 'kyushu', gridClass: 'col-start-1 col-span-1 row-start-14 row-span-1' },
];

interface JapanMapSelectorProps {
  onSelectPrefecture: (pref: string) => void;
  getPrefPostCount?: (pref: string) => number;
}

export function JapanMapSelector({
  onSelectPrefecture,
  getPrefPostCount,
}: JapanMapSelectorProps) {
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [hoveredPref, setHoveredPref] = useState<string | null>(null);

  return (
    <div className="space-y-3.5">
      {/* 表示切り替えバー（日本地図 / 一覧） */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex bg-white p-1 rounded-2xl border border-stone-200 shadow-sm">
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
            <span>日本地図</span>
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
            <span>一覧から探す</span>
          </button>
        </div>

        {viewMode === 'map' && (
          <div className="text-xs sm:text-sm font-bold text-emerald-900 bg-white px-3 py-1.5 rounded-xl border border-emerald-200">
            {hoveredPref ? (
              <span>
                📍 {hoveredPref}
                {getPrefPostCount ? `（投稿 ${getPrefPostCount(hoveredPref)}件）` : ''}
              </span>
            ) : (
              <span className="text-stone-500 font-normal">
                地図上の都道府県をタップしてください
              </span>
            )}
          </div>
        )}
      </div>

      {viewMode === 'map' ? (
        <div className="bg-sky-50/75 rounded-3xl border-2 border-sky-200/80 p-3 sm:p-5 shadow-inner">
          <p className="sm:hidden text-[11px] font-bold text-sky-800 text-center mb-2">
            ← 指で左右に動かして全国を見られます →
          </p>

          <div className="overflow-x-auto pb-1">
            <div className="relative min-w-[680px] w-full">
              {/* 日本海側（左上余白）の凡例カード */}
              <div className="absolute top-1 left-1 z-10 bg-white/90 backdrop-blur-xs rounded-2xl border border-sky-200 p-3 shadow-sm max-w-[270px]">
                <div className="text-xs font-bold text-emerald-950 mb-2 flex items-center gap-1.5">
                  <MapIcon className="w-4 h-4 text-emerald-700" />
                  <span>日本の地域</span>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] font-bold text-stone-700">
                  {(Object.keys(REGION_META) as RegionKey[]).map((key) => (
                    <div key={key} className="flex items-center gap-1.5">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${REGION_META[key].legendDotClass}`}
                      />
                      <span>{REGION_META[key].label}</span>
                    </div>
                  ))}
                </div>
                {getPrefPostCount && (
                  <div className="mt-2.5 pt-2 border-t border-stone-200 flex items-center gap-1.5 text-[11px] font-bold text-emerald-800">
                    <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-400 text-stone-950 text-[10px]">
                      1
                    </span>
                    <span>緑色と数字は投稿がある地域</span>
                  </div>
                )}
              </div>

              {/* 47都道府県 日本地図グリッド (16列 × 14行) */}
              <div className="grid grid-cols-[repeat(16,minmax(0,1fr))] grid-rows-[repeat(14,34px)] sm:grid-rows-[repeat(14,38px)] gap-1 sm:gap-1.5">
                {PREFECTURE_TILES.map((pref) => {
                  const count = getPrefPostCount ? getPrefPostCount(pref.name) : 0;
                  const hasPosts = count > 0;
                  const isOkinawa = pref.name === '沖縄県';

                  return (
                    <button
                      key={pref.name}
                      type="button"
                      onClick={() => onSelectPrefecture(pref.name)}
                      onMouseEnter={() => setHoveredPref(pref.name)}
                      onMouseLeave={() => setHoveredPref(null)}
                      onFocus={() => setHoveredPref(pref.name)}
                      title={`${pref.name}${hasPosts ? `（投稿${count}件）` : ''}`}
                      aria-label={`${pref.name}${hasPosts ? ` 投稿${count}件` : ''}`}
                      className={`relative rounded-xl border-2 font-bold flex flex-col items-center justify-center leading-tight transition-all duration-150 cursor-pointer shadow-xs hover:shadow-md hover:scale-[1.04] hover:z-20 focus:outline-none focus:ring-2 focus:ring-emerald-600 ${pref.gridClass} ${
                        hasPosts
                          ? 'bg-emerald-600 border-emerald-800 text-white shadow-sm hover:bg-emerald-700'
                          : REGION_META[pref.region].tileClass
                      } ${
                        isOkinawa
                          ? 'ring-2 ring-dashed ring-sky-400 ring-offset-2 ring-offset-sky-50'
                          : ''
                      }`}
                    >
                      <span
                        className={`${
                          pref.name === '北海道'
                            ? 'text-sm sm:text-base'
                            : pref.shortName.length >= 3
                              ? 'text-[10px] sm:text-xs'
                              : 'text-xs sm:text-[13px]'
                        } tracking-tight`}
                      >
                        {pref.shortName}
                      </span>

                      {hasPosts && (
                        <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-stone-950 border border-white text-[10px] font-bold flex items-center justify-center shadow">
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* 一覧ビュー（地方別） */
        <div className="space-y-4">
          {JAPAN_REGION_GROUPS.map((grp) => (
            <div
              key={grp.name}
              className="bg-white p-3.5 sm:p-4 rounded-2xl border border-stone-200 shadow-sm"
            >
              <div className="text-xs font-bold text-stone-500 mb-2.5">{grp.name}</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2">
                {grp.prefs.map((pref) => {
                  const count = getPrefPostCount ? getPrefPostCount(pref) : 0;
                  const highlight =
                    count > 0
                      ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                      : 'bg-stone-50 border-stone-200 text-stone-700 hover:border-emerald-400';
                  return (
                    <button
                      key={pref}
                      type="button"
                      onClick={() => onSelectPrefecture(pref)}
                      className={`p-2.5 rounded-xl border-2 ${highlight} font-bold text-sm flex items-center justify-between gap-1 transition cursor-pointer`}
                    >
                      <span className="truncate">{pref}</span>
                      {getPrefPostCount && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs ${
                            count > 0
                              ? 'bg-emerald-700 text-white'
                              : 'bg-stone-200 text-stone-600'
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
