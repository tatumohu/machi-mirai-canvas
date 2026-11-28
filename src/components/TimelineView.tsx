import { useEffect, useState } from 'react';
import {
  Building2,
  Flag,
  Hand,
  Heart,
  List,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  Plus,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import { getCooperativeSpotLabel } from '../data/municipalities';
import {
  ArStamp,
  Post,
  Project,
  TimelineFilter,
  TimelineViewMode,
  UserProfile,
} from '../types/app';
import { MapArView } from './MapArView';
import { ProfileTarget } from './UserProfileModal';

interface TimelineViewProps {
  currentUser: UserProfile;
  currentMunicipality: string;
  interestedRegions: string[];
  timelineFilter: TimelineFilter;
  viewMode: TimelineViewMode;
  selectedMapPostId: string | null;
  googleApiKey: string;
  posts: Post[];
  projects: Project[];
  stamps: ArStamp[];
  onChangeViewMode: (mode: TimelineViewMode) => void;
  onFocusPostOnMap: (postId: string) => void;
  onSelectRegion: (region: string) => void;
  onRemoveInterestedRegion: (region: string) => void;
  onOpenInterestModal: () => void;
  onSetFilter: (filter: TimelineFilter) => void;
  onToggleLike: (postId: string) => void;
  onToggleSupport: (postId: string) => void;
  onOpenDetail: (postId: string) => void;
  onOpenQrModal: (post: Post) => void;
  onOpenStampModal: () => void;
  onOpenProjectBoard: (projectId: string) => void;
  onOpenApiKeyModal: () => void;
  onRequestDesignateCoop: (post: Post) => void;
  onRevokeCoop: (postId: string) => void;
  onOpenReportModal: (post: Post) => void;
  onUpdateViewpoint: (
    postId: string,
    updates: { lat: number; lng: number; viewpointNote: string; publicPeriod: string }
  ) => void;
  onSponsorPost: (postId: string) => void;
  onGoCreate: () => void;
  onOpenUserProfile: (target: ProfileTarget) => void;
}

export function TimelineView({
  currentUser,
  currentMunicipality,
  interestedRegions,
  timelineFilter,
  viewMode,
  selectedMapPostId,
  googleApiKey,
  posts,
  projects,
  stamps,
  onChangeViewMode,
  onFocusPostOnMap,
  onSelectRegion,
  onRemoveInterestedRegion,
  onOpenInterestModal,
  onSetFilter,
  onToggleLike,
  onToggleSupport,
  onOpenDetail,
  onOpenQrModal,
  onOpenStampModal,
  onOpenProjectBoard,
  onOpenApiKeyModal,
  onRequestDesignateCoop,
  onRevokeCoop,
  onOpenReportModal,
  onUpdateViewpoint,
  onSponsorPost,
  onGoCreate,
  onOpenUserProfile,
}: TimelineViewProps) {
  const allRegions = Array.from(
    new Set([
      ...currentUser.bases,
      ...interestedRegions,
      ...(currentUser.bases.includes(currentMunicipality) ||
      interestedRegions.includes(currentMunicipality)
        ? []
        : [currentMunicipality]),
    ])
  );

  const filteredPosts = posts.filter((p) => {
    if (p.municipality !== currentMunicipality) return false;
    if (timelineFilter !== 'all' && p.type !== timelineFilter) return false;
    return true;
  });

  const [zoomedImage, setZoomedImage] = useState<{
    src: string;
    alt: string;
    label?: string;
  } | null>(null);

  useEffect(() => {
    if (!zoomedImage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomedImage(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomedImage]);

  const isManagedMunicipalityAdmin =
    currentUser.accountType === 'municipality' &&
    currentUser.isVerified &&
    currentUser.organizationInfo?.managedMunicipality === currentMunicipality;

  return (
    <section className="divide-y divide-stone-200/80">
      {/* 1段目：地域切り替えチップ（コンパクト） */}
      <div className="px-4 py-2.5 bg-white">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {allRegions.map((region) => {
            const isActive = region === currentMunicipality;
            const isRemovable = !currentUser.bases.includes(region);
            return (
              <div
                key={region}
                className={`inline-flex items-center rounded-full shrink-0 transition overflow-hidden ${
                  isActive
                    ? 'bg-emerald-700 text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200/80'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectRegion(region)}
                  className="px-3 py-1 font-bold text-xs sm:text-sm flex items-center gap-1 cursor-pointer"
                >
                  <span>{region}</span>
                </button>
                {isRemovable && (
                  <button
                    type="button"
                    onClick={() => onRemoveInterestedRegion(region)}
                    className="pr-2 pl-0.5 py-1 opacity-70 hover:opacity-100 cursor-pointer"
                    title="外す"
                    aria-label={`${region}を外す`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={onOpenInterestModal}
            title="地域を追加"
            aria-label="関心がある地域を追加"
            className="w-7 h-7 rounded-full bg-stone-100 hover:bg-emerald-100 text-stone-600 hover:text-emerald-800 flex items-center justify-center shrink-0 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2段目：表示切替（リスト／地図・3D）＋フィルターを1行に統合 */}
      <div className="px-4 py-2 bg-white flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex items-center p-0.5 rounded-full bg-stone-100">
          <button
            type="button"
            onClick={() => onChangeViewMode('list')}
            className={`px-3 py-1 rounded-full font-bold text-xs flex items-center gap-1.5 transition cursor-pointer ${
              viewMode === 'list'
                ? 'bg-white text-emerald-900 shadow-xs'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>リスト</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeViewMode('map')}
            className={`px-3 py-1 rounded-full font-bold text-xs flex items-center gap-1.5 transition cursor-pointer ${
              viewMode === 'map'
                ? 'bg-white text-emerald-900 shadow-xs'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span>地図・3D</span>
          </button>
        </div>

        <div className="inline-flex items-center gap-1">
          {(
            [
              { id: 'all', label: 'すべて' },
              { id: 'future', label: '未来' },
              { id: 'issue', label: '課題' },
            ] as const
          ).map((tab) => {
            const active = timelineFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSetFilter(tab.id)}
                className={`px-2.5 py-1 rounded-full font-bold text-xs transition cursor-pointer ${
                  active
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'text-stone-500 hover:bg-stone-100 hover:text-stone-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* メイン表示：地図・3Dストリートビュー・AR または X/Twitter風フラットタイムライン */}
      {viewMode === 'map' ? (
        <MapArView
          currentUser={currentUser}
          currentMunicipality={currentMunicipality}
          timelineFilter={timelineFilter}
          googleApiKey={googleApiKey}
          posts={posts}
          projects={projects}
          stamps={stamps}
          initialSelectedPostId={selectedMapPostId}
          onOpenDetail={onOpenDetail}
          onOpenQrModal={onOpenQrModal}
          onOpenStampModal={onOpenStampModal}
          onOpenProjectBoard={onOpenProjectBoard}
          onOpenApiKeyModal={onOpenApiKeyModal}
          onToggleLike={onToggleLike}
          onToggleSupport={onToggleSupport}
          onRequestDesignateCoop={onRequestDesignateCoop}
          onRevokeCoop={onRevokeCoop}
          onOpenReportModal={onOpenReportModal}
          onUpdateViewpoint={onUpdateViewpoint}
          onSponsorPost={onSponsorPost}
          onGoCreate={onGoCreate}
        />
      ) : filteredPosts.length === 0 ? (
        <div className="px-6 py-12 text-center bg-white space-y-3">
          <p className="text-base sm:text-lg font-bold text-stone-700">
            {currentMunicipality} の投稿はまだありません
          </p>
          <button
            type="button"
            onClick={onGoCreate}
            className="px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-full transition cursor-pointer"
          >
            最初の未来を描く
          </button>
        </div>
      ) : (
        <div className="divide-y divide-stone-200 bg-white">
          {filteredPosts.map((post) => {
            const isJoined = post.supporters.some((s) => s.id === currentUser.id);
            const isReportedHidden = Boolean(post.arStatus?.isReportedHidden);
            const hasVisiblePin = Boolean(post.location) && !isReportedHidden;
            const isCoop = Boolean(post.arStatus?.isCooperativeSpot) && hasVisiblePin;
            const coopBadge = getCooperativeSpotLabel(post.arStatus);
            const canRevoke =
              isCoop &&
              (post.arStatus?.designatedByUserId === currentUser.id ||
                isManagedMunicipalityAdmin);
            const canReport =
              isCoop && post.arStatus?.designatedByUserId !== currentUser.id;

            return (
              <article
                key={post.id}
                onClick={() => onOpenDetail(post.id)}
                className="px-4 py-4 sm:px-5 sm:py-5 hover:bg-stone-50/70 transition cursor-pointer"
              >
                {/* 協力スポットのミニマル表示 */}
                {isCoop && (
                  <div className="mb-2 pl-13 flex items-center justify-between gap-2">
                    <span
                      title={`${coopBadge.badgeText}${post.arStatus?.designatedByOrg ? `（${post.arStatus.designatedByOrg}）` : ''}`}
                      className={`inline-flex items-center gap-1 text-[11px] font-bold ${coopBadge.colorClass}`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>協力スポット</span>
                    </span>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenQrModal(post);
                        }}
                        className="text-xs font-bold text-indigo-700 hover:text-indigo-900 inline-flex items-center gap-1 cursor-pointer"
                        title="QRでAR体験"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>QR</span>
                      </button>
                      {canReport && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenReportModal(post);
                          }}
                          className="text-stone-400 hover:text-red-600 inline-flex items-center cursor-pointer"
                          title="この協力スポットを通報する"
                          aria-label="通報"
                        >
                          <Flag className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* 2カラムレイアウト（左：アバター / 右：本文＆メディア＆アクション） */}
                <div className="flex gap-3">
                  {/* 左カラム：丸アバター（クリックでプロフィール表示） */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenUserProfile({
                        userId: post.authorId,
                        name: post.authorName,
                        residence: post.authorResidence,
                      });
                    }}
                    title={`${post.authorName}のプロフィールを見る`}
                    aria-label={`${post.authorName}のプロフィールを見る`}
                    className="w-10 h-10 rounded-full bg-emerald-700 text-white flex items-center justify-center font-bold text-base shrink-0 overflow-hidden cursor-pointer ring-2 ring-transparent hover:ring-emerald-400 transition"
                  >
                    {post.authorId === currentUser.id && currentUser.avatarImage ? (
                      <img
                        src={currentUser.avatarImage}
                        alt={post.authorName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      post.authorName.charAt(0)
                    )}
                  </button>

                  {/* 右カラム：投稿本体 */}
                  <div className="flex-1 min-w-0 space-y-2.5">
                    {/* 投稿者ヘッダー行 */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap text-xs text-stone-500 leading-snug">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenUserProfile({
                              userId: post.authorId,
                              name: post.authorName,
                              residence: post.authorResidence,
                            });
                          }}
                          className="font-bold text-stone-900 hover:text-emerald-800 hover:underline text-sm cursor-pointer text-left"
                        >
                          {post.authorName}
                        </button>
                        <span>·</span>
                        <span>{post.authorResidence}</span>
                        <span>·</span>
                        <span>{post.createdAt}</span>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                          post.type === 'future'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {post.type === 'future' ? '未来' : '課題'}
                      </span>
                    </div>

                    {/* タイトル・本文 */}
                    <div className="space-y-1.5">
                      <h3 className="text-base font-bold text-stone-900 leading-snug">
                        {post.title}
                      </h3>
                      <p className="text-stone-600 text-sm whitespace-pre-wrap leading-relaxed">
                        {post.description}
                      </p>
                      {/* 場所チップ（クリックで地図・3Dストリートビューへ） */}
                      {hasVisiblePin && post.location?.spotName && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onFocusPostOnMap(post.id);
                          }}
                          title="地図・3Dストリートビューで見る"
                          className="text-xs font-bold text-emerald-700 hover:text-emerald-900 inline-flex items-center gap-1 cursor-pointer pt-0.5"
                        >
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span>{post.location.spotName}</span>
                        </button>
                      )}
                    </div>

                    {/* メディア（Before/After 2枚並び または 1枚：クリックで拡大モーダル） */}
                    {post.beforeImage && post.afterImage ? (
                      <div className="grid grid-cols-2 gap-1 rounded-2xl overflow-hidden border border-stone-200/80">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setZoomedImage({
                              src: post.beforeImage!,
                              alt: `${post.title}（現在の様子）`,
                              label: '現在',
                            });
                          }}
                          className="relative block w-full overflow-hidden group cursor-zoom-in text-left"
                          title="クリックして画像を拡大"
                        >
                          <span className="absolute top-2 left-2 z-10 bg-black/60 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                            現在
                          </span>
                          <img
                            src={post.beforeImage}
                            alt="現在の様子"
                            className="w-full h-44 sm:h-52 object-cover group-hover:scale-[1.03] transition-transform duration-200"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setZoomedImage({
                              src: post.afterImage!,
                              alt: `${post.title}（未来の姿）`,
                              label: '未来',
                            });
                          }}
                          className="relative block w-full overflow-hidden group cursor-zoom-in text-left"
                          title="クリックして画像を拡大"
                        >
                          <span className="absolute top-2 left-2 z-10 bg-emerald-700/85 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                            未来
                          </span>
                          <img
                            src={post.afterImage}
                            alt="未来の姿"
                            className="w-full h-44 sm:h-52 object-cover group-hover:scale-[1.03] transition-transform duration-200"
                          />
                        </button>
                      </div>
                    ) : post.afterImage || post.beforeImage ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setZoomedImage({
                            src: (post.afterImage || post.beforeImage)!,
                            alt: post.title,
                            label: post.afterImage ? '未来' : '現在',
                          });
                        }}
                        className="block w-full rounded-2xl overflow-hidden border border-stone-200/80 group cursor-zoom-in"
                        title="クリックして画像を拡大"
                      >
                        <img
                          src={(post.afterImage || post.beforeImage)!}
                          alt={post.title}
                          className="w-full max-h-80 object-cover group-hover:scale-[1.02] transition-transform duration-200"
                        />
                      </button>
                    ) : null}

                    {/* 参加人数・応援企業（静かな1行メタ） */}
                    {(post.supporters.length > 0 || (post.sponsors && post.sponsors.length > 0)) && (
                      <div className="flex items-center gap-3 flex-wrap text-xs text-stone-500">
                        {post.supporters.length > 0 && (
                          <span
                            title={post.supporters.map((s) => s.name).join('・')}
                            className="inline-flex items-center gap-1"
                          >
                            <Hand className="w-3.5 h-3.5 text-amber-600" />
                            <span>参加 {post.supporters.length}人</span>
                            {post.promotionStatus === 'approved' && (
                              <span className="text-emerald-700 font-bold">· 活動中</span>
                            )}
                          </span>
                        )}
                        {post.sponsors && post.sponsors.length > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Building2 className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                            <span className="truncate max-w-[220px]">
                              {post.sponsors.map((sp) => sp.orgName).join('・')}
                            </span>
                          </span>
                        )}
                      </div>
                    )}

                    {/* 協力スポット指定・解除ボタン（コンパクト） */}
                    {hasVisiblePin && (!isCoop || canRevoke) && (
                      <div className="flex items-center gap-2">
                        {!isCoop ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRequestDesignateCoop(post);
                            }}
                            className="px-2.5 py-1 rounded-full text-[11px] font-bold border border-indigo-200 text-indigo-700 hover:bg-indigo-50 cursor-pointer transition inline-flex items-center gap-1"
                            title="持ち主として協力スポット（AR公開）に指定"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>協力スポット指定</span>
                          </button>
                        ) : canRevoke ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRevokeCoop(post.id);
                            }}
                            className="px-2.5 py-1 rounded-full text-[11px] font-bold border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer transition"
                          >
                            指定解除
                          </button>
                        ) : null}
                      </div>
                    )}

                    {/* ミニマルアクションバー */}
                    <div className="pt-1 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenDetail(post.id);
                          }}
                          title="コメントを見る"
                          className="inline-flex items-center gap-1.5 text-stone-400 hover:text-emerald-700 font-bold text-xs transition cursor-pointer"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>{post.comments.length}</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleLike(post.id);
                          }}
                          title="素敵！"
                          className={`inline-flex items-center gap-1.5 font-bold text-xs transition cursor-pointer ${
                            post.likedByMe ? 'text-rose-600' : 'text-stone-400 hover:text-rose-600'
                          }`}
                        >
                          <Heart
                            className={`w-4 h-4 ${
                              post.likedByMe ? 'fill-rose-500 text-rose-500' : ''
                            }`}
                          />
                          <span>{post.likes}</span>
                        </button>

                        {hasVisiblePin && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onFocusPostOnMap(post.id);
                            }}
                            title="地図・3Dで見る"
                            aria-label="地図・3Dで見る"
                            className="inline-flex items-center text-stone-400 hover:text-emerald-700 transition cursor-pointer"
                          >
                            <MapIcon className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleSupport(post.id);
                        }}
                        className={`px-3.5 py-1 rounded-full font-bold text-xs inline-flex items-center gap-1 transition cursor-pointer ${
                          isJoined
                            ? 'bg-amber-500 text-white'
                            : 'border border-stone-300 text-stone-700 hover:border-emerald-700 hover:text-emerald-800'
                        }`}
                      >
                        <Hand className="w-3.5 h-3.5" />
                        <span>{isJoined ? '参加中' : '参加する'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* 投稿画像 拡大モーダル */}
      {zoomedImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="拡大画像"
          onClick={() => setZoomedImage(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setZoomedImage(null);
            }}
            aria-label="拡大画像を閉じる"
            className="fixed top-4 right-4 z-10 w-11 h-11 rounded-full bg-white/95 hover:bg-white text-stone-900 shadow-lg flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>

          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-5xl max-h-[88vh] flex flex-col items-center gap-2"
          >
            {zoomedImage.label && (
              <span className="px-3 py-1 rounded-full bg-emerald-700/90 text-white text-xs sm:text-sm font-bold shadow">
                {zoomedImage.label}
              </span>
            )}
            <img
              src={zoomedImage.src}
              alt={zoomedImage.alt}
              className="max-w-full max-h-[80vh] object-contain rounded-2xl shadow-2xl"
            />
          </div>
        </div>
      )}
    </section>
  );
}
