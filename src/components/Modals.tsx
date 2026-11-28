import { ChangeEvent, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  CheckCircle2,
  Flag,
  FolderOpen,
  Hand,
  Heart,
  ImagePlus,
  Map as MapIcon,
  MapPin,
  Mic,
  QrCode,
  Shield,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { getCooperativeSpotLabel } from '../data/municipalities';
import { Post, Project, SpotReport, UserReport } from '../types/app';
import { JapanMapSelector } from './JapanMapSelector';
import { PrefectureMapSelector } from './PrefectureMapSelector';
import { ProfileTarget } from './UserProfileModal';

/* ==================== モーダル1：お知らせ（プロジェクト昇格確認＆通報通知） ==================== */
interface NotificationModalProps {
  isOpen: boolean;
  isAdmin?: boolean;
  pendingPosts: Post[];
  spotReports: SpotReport[];
  userReports?: UserReport[];
  onClose: () => void;
  onRespond: (postId: string, approved: boolean) => void;
  onMarkReportRead: (reportId: string) => void;
  onMarkUserReportRead?: (reportId: string) => void;
  onOpenAdminPanel?: () => void;
}

export function NotificationModal({
  isOpen,
  isAdmin = false,
  pendingPosts,
  spotReports,
  userReports = [],
  onClose,
  onRespond,
  onMarkReportRead,
  onMarkUserReportRead,
  onOpenAdminPanel,
}: NotificationModalProps) {
  if (!isOpen) return null;

  const hasAny =
    pendingPosts.length > 0 || spotReports.length > 0 || userReports.length > 0;

  return (
    <div
      id="notification-modal"
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-4"
    >
      <div className="bg-white rounded-3xl max-w-lg w-full max-h-[88dvh] flex flex-col shadow-2xl border-2 border-amber-300 overflow-hidden">
        <div className="px-5 py-4 bg-amber-50 border-b border-amber-200 flex items-center justify-between shrink-0">
          <h3 className="text-lg font-bold text-amber-950 flex items-center gap-2">
            <BellRing className="w-6 h-6 text-amber-600" />
            {isAdmin ? '管理者へのお知らせ・通報通知' : 'あなたへのお知らせ'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-amber-100 text-stone-600 cursor-pointer"
            aria-label="閉じる"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {isAdmin && onOpenAdminPanel && (
            <button
              type="button"
              id="notif-open-admin-panel-btn"
              onClick={() => {
                onClose();
                onOpenAdminPanel();
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-xs transition cursor-pointer"
            >
              <Shield className="w-4 h-4" />
              <span>管理画面で通報一覧を確認する</span>
            </button>
          )}

          {!hasAny ? (
            <p className="text-center text-stone-500 py-6">新しいお知らせはありません</p>
          ) : (
            <>
              {/* ユーザー通報通知（運営管理者専用） */}
              {userReports.map((rep) => (
                <div
                  key={rep.id}
                  className={`rounded-2xl p-4 border-2 space-y-2.5 ${
                    rep.readByAdmin
                      ? 'bg-stone-50 border-stone-200'
                      : 'bg-rose-50 border-rose-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-rose-900 text-sm sm:text-base flex items-center gap-1.5">
                      <Flag className="w-5 h-5 text-rose-600 shrink-0" />
                      ユーザーに対する通報がありました
                    </div>
                    {!rep.readByAdmin && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-bold shrink-0">
                        未読
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-stone-700 space-y-1">
                    <div>
                      <strong>通報されたユーザー：</strong>
                      <span className="font-bold text-rose-800">{rep.targetUserName}</span>
                    </div>
                    <div>
                      <strong>通報者：</strong>
                      {rep.reporterName}（{rep.createdAt}）
                    </div>
                  </div>

                  <div className="bg-white rounded-xl p-3 border border-rose-200 text-sm text-stone-900">
                    <div className="text-[11px] font-bold text-rose-700 mb-1">通報理由</div>
                    <p className="whitespace-pre-wrap leading-relaxed">{rep.comment}</p>
                  </div>

                  {!rep.readByAdmin ? (
                    onMarkUserReportRead && (
                      <button
                        type="button"
                        onClick={() => onMarkUserReportRead(rep.id)}
                        className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-sm transition cursor-pointer"
                      >
                        内容を確認済みにする
                      </button>
                    )
                  ) : (
                    <div className="text-xs font-bold text-stone-500 flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" /> 確認済み
                    </div>
                  )}
                </div>
              ))}

              {/* 投稿・協力スポット通報通知 */}
              {spotReports.map((rep) => {
                const isRead = isAdmin ? Boolean(rep.readByAdmin) : rep.readByOwner;
                return (
                  <div
                    key={rep.id}
                    className={`rounded-2xl p-4 border-2 space-y-2.5 ${
                      isRead
                        ? 'bg-stone-50 border-stone-200'
                        : 'bg-red-50 border-red-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-bold text-red-900 text-sm sm:text-base flex items-center gap-1.5">
                        <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
                        投稿・スポットに対する通報がありました
                      </div>
                      {!isRead && (
                        <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[11px] font-bold shrink-0">
                          未読
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-stone-600 space-y-0.5">
                      <div>
                        <strong>通報されたユーザー：</strong>
                        <span className="font-bold text-red-800">{rep.targetUserName}</span>
                      </div>
                      <div>
                        <strong>対象スポット：</strong>📍 {rep.municipality}・{rep.spotName}
                      </div>
                      <div>
                        <strong>対象投稿：</strong>
                        {rep.postTitle}
                      </div>
                      <div>
                        <strong>通報者：</strong>
                        {rep.reporterName}（{rep.createdAt}）
                      </div>
                    </div>

                    <div className="bg-white rounded-xl p-3 border border-red-200 text-sm text-stone-900">
                      <div className="text-[11px] font-bold text-red-700 mb-1">通報コメント</div>
                      <p className="whitespace-pre-wrap leading-relaxed">{rep.comment}</p>
                    </div>

                    <p className="text-xs font-bold text-red-800">
                      ※ このスポットのピンは現在、地図・ストリートビュー・投稿から非表示になっています。
                    </p>

                    {!isRead ? (
                      <button
                        type="button"
                        onClick={() => onMarkReportRead(rep.id)}
                        className="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-sm transition cursor-pointer"
                      >
                        内容を確認済みにする
                      </button>
                    ) : (
                      <div className="text-xs font-bold text-stone-500 flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" /> 確認済み
                      </div>
                    )}
                  </div>
                );
              })}

              {/* プロジェクト昇格確認 */}
              {pendingPosts.map((post) => (
                <div
                  key={post.id}
                  className="bg-amber-50 rounded-2xl p-4 border-2 border-amber-200 space-y-3"
                >
                  <div className="font-bold text-amber-950 text-base">
                    あなたの投稿「{post.title}」に「参加する」という仲間が
                    {post.supporters.length}人集まりました！
                  </div>
                  <p className="text-sm text-stone-700">
                    みんなで相談しながら実際に進める「活動グループ」をつくりますか？
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onRespond(post.id, true)}
                      className="flex-1 py-3 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl shadow transition cursor-pointer"
                    >
                      はい（活動をつくる）
                    </button>
                    <button
                      type="button"
                      onClick={() => onRespond(post.id, false)}
                      className="flex-1 py-3 bg-white hover:bg-stone-100 border border-stone-300 text-stone-700 font-bold rounded-xl transition cursor-pointer"
                    >
                      いいえ（様子を見る）
                    </button>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ==================== モーダル2：投稿詳細＆画像付きコメント ==================== */
interface DetailModalProps {
  post: Post | null;
  currentUserId: string;
  currentUserAvatar?: string | null;
  commentText: string;
  commentImage: string | null;
  recordingId: string | null;
  onClose: () => void;
  onChangeCommentText: (val: string) => void;
  onSetCommentImage: (dataUrl: string | null) => void;
  onOpenCommentAiStudio: () => void;
  onToggleVoice: (fieldId: string, onTranscript: (text: string) => void) => void;
  onToggleLike: (postId: string) => void;
  onToggleSupport: (postId: string) => void;
  onOpenQrModal: (post: Post) => void;
  onOpenReportModal: (post: Post) => void;
  onOpenUserProfile: (target: ProfileTarget) => void;
  onSubmitComment: () => void;
}

export function DetailModal({
  post,
  currentUserId,
  currentUserAvatar,
  commentText,
  commentImage,
  recordingId,
  onClose,
  onChangeCommentText,
  onSetCommentImage,
  onOpenCommentAiStudio,
  onToggleVoice,
  onToggleLike,
  onToggleSupport,
  onOpenQrModal,
  onOpenReportModal,
  onOpenUserProfile,
  onSubmitComment,
}: DetailModalProps) {
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);

  if (!post) return null;

  const mainImg = post.afterImage || post.beforeImage;
  const isJoined = post.supporters.some((s) => s.id === currentUserId);
  const isActiveCoop =
    Boolean(post.arStatus?.isCooperativeSpot) && !post.arStatus?.isReportedHidden;
  const coopBadge = getCooperativeSpotLabel(post.arStatus);
  const canReport =
    isActiveCoop && post.arStatus?.designatedByUserId !== currentUserId;

  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onSetCommentImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
    setAttachMenuOpen(false);
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-2.5 sm:p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90dvh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50 shrink-0">
          <h3 className="text-base sm:text-lg font-bold text-stone-900">
            投稿の詳細・コメント
          </h3>
          <button
            type="button"
            onClick={() => {
              setAttachMenuOpen(false);
              onClose();
            }}
            className="p-1.5 rounded-full hover:bg-stone-200 text-stone-600 cursor-pointer"
            aria-label="閉じる"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-5">
          <div className="space-y-3 border-b border-stone-200 pb-4">
            {isActiveCoop && (
              <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
                <span className={`text-xs font-bold flex items-center gap-1.5 ${coopBadge.colorClass}`}>
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  {coopBadge.icon} {coopBadge.badgeText}
                  {post.arStatus?.designatedByOrg && (
                    <span className="font-normal text-stone-500">
                      （{post.arStatus.designatedByOrg}）
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenQrModal(post);
                    }}
                    className="px-3 py-1 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" /> QRでAR体験
                  </button>
                  {canReport && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenReportModal(post);
                      }}
                      className="px-2.5 py-1 rounded-lg border border-red-300 bg-white hover:bg-red-50 text-red-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" /> 通報
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() =>
                  onOpenUserProfile({
                    userId: post.authorId,
                    name: post.authorName,
                    residence: post.authorResidence,
                  })
                }
                className="inline-flex items-center gap-2 cursor-pointer group"
              >
                <span className="w-8 h-8 rounded-full bg-emerald-700 text-white flex items-center justify-center font-bold text-sm overflow-hidden shrink-0 ring-2 ring-transparent group-hover:ring-emerald-400 transition">
                  {post.authorId === currentUserId && currentUserAvatar ? (
                    <img
                      src={currentUserAvatar}
                      alt={post.authorName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    post.authorName.charAt(0)
                  )}
                </span>
                <span className="font-bold text-stone-900 group-hover:text-emerald-800 group-hover:underline">
                  {post.authorName}
                </span>
              </button>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-stone-100 text-stone-700">
                📍 {post.authorResidence}
              </span>
              <span className="text-xs text-stone-400">{post.createdAt}</span>
            </div>
            <h4 className="text-xl font-bold text-stone-900">{post.title}</h4>
            <p className="text-stone-700 text-base whitespace-pre-wrap">
              {post.description.trim()}
            </p>
            {mainImg && (
              <img
                src={mainImg}
                alt={post.title}
                className="w-full max-h-72 object-cover rounded-2xl border border-stone-200"
              />
            )}

            {/* 参加メンバー表示 */}
            {post.supporters.length > 0 && (
              <div className="bg-amber-50/80 rounded-xl p-3 border border-amber-200 text-xs sm:text-sm text-amber-950 font-bold">
                🤝 参加メンバー（{post.supporters.length}人）：
                {post.supporters.map((s) => `${s.name}（${s.residence}）`).join('・')}
              </div>
            )}

            {/* その場で「素敵！」「参加する」ボタン（観光客の仲間化導線） */}
            <div className="flex items-center gap-2 flex-wrap pt-1">
              <button
                type="button"
                onClick={() => onToggleLike(post.id)}
                className={`px-4 py-2.5 rounded-xl border-2 font-bold text-sm flex items-center gap-1.5 transition cursor-pointer ${
                  post.likedByMe
                    ? 'border-rose-400 bg-rose-50 text-rose-700'
                    : 'border-stone-200 bg-white hover:bg-stone-50 text-stone-700'
                }`}
              >
                <Heart
                  className={`w-4 h-4 text-rose-500 ${post.likedByMe ? 'fill-rose-500' : ''}`}
                />
                <span>素敵！</span>
                <span className="bg-stone-100 px-2 py-0.5 rounded-full text-xs">
                  {post.likes}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onToggleSupport(post.id)}
                className={`flex-1 sm:flex-none px-5 py-2.5 rounded-xl border-2 font-bold text-sm flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  isJoined
                    ? 'bg-amber-500 border-amber-500 text-white shadow'
                    : 'bg-emerald-700 border-emerald-700 text-white hover:bg-emerald-800 shadow'
                }`}
              >
                <Hand className="w-4 h-4" />
                <span>{isJoined ? '参加中（仲間です！）' : 'この未来に参加する'}</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-stone-200">
            <h5 className="font-bold text-stone-800 text-sm pb-2">
              コメント（{post.comments.length}件）
            </h5>
            {post.comments.length === 0 ? (
              <p className="text-stone-500 text-sm py-4">
                まだコメントはありません。最初のアイデアや応援を送ってみましょう！
              </p>
            ) : (
              post.comments.map((c) => (
                <div key={c.id} className="py-3.5 flex gap-3">
                  <div className="w-9 h-9 rounded-full bg-emerald-700 text-white flex items-center justify-center font-bold text-sm shrink-0">
                    {c.authorName.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center gap-1.5 flex-wrap text-xs">
                      <span className="font-bold text-stone-900 text-sm">
                        {c.authorName}
                      </span>
                      <span className="text-stone-500 font-bold">📍 {c.authorResidence}</span>
                      <span className="text-stone-300">·</span>
                      <span className="text-stone-400">{c.createdAt}</span>
                    </div>
                    {c.text && (
                      <p className="text-stone-800 text-base whitespace-pre-wrap">
                        {c.text.trim()}
                      </p>
                    )}
                    {c.image && (
                      <img
                        src={c.image}
                        alt="コメント画像"
                        className="w-full max-h-64 object-cover rounded-2xl border border-stone-200"
                      />
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* コメント投稿フォーム */}
        <div className="p-3 sm:p-4 bg-stone-50 border-t border-stone-200 space-y-2.5 shrink-0 relative">
          {commentImage && (
            <div className="flex items-center gap-3 bg-white p-2.5 rounded-xl border-2 border-emerald-300">
              <img
                src={commentImage}
                alt="添付画像"
                className="h-16 w-24 object-cover rounded-lg border border-stone-200"
              />
              <span className="text-xs font-bold text-emerald-900 flex-1">
                画像を添付中
              </span>
              <button
                type="button"
                onClick={() => onSetCommentImage(null)}
                className="text-xs text-red-600 font-bold px-2.5 py-1.5 bg-red-50 rounded-lg cursor-pointer"
              >
                外す
              </button>
            </div>
          )}

          {attachMenuOpen && (
            <div className="absolute bottom-20 left-3 sm:left-4 z-20 bg-white rounded-2xl shadow-xl border-2 border-emerald-200 p-2 w-60 space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  setAttachMenuOpen(false);
                  onOpenCommentAiStudio();
                }}
                className="w-full p-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-950 font-bold text-sm flex items-center gap-2.5 text-left transition cursor-pointer"
              >
                <div className="w-8 h-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <span>✨ AIで絵をつくる</span>
              </button>

              <label className="cursor-pointer w-full p-3 rounded-xl hover:bg-stone-100 text-stone-800 font-bold text-sm flex items-center gap-2.5 text-left transition">
                <div className="w-8 h-8 rounded-lg bg-stone-200 text-stone-700 flex items-center justify-center shrink-0">
                  <FolderOpen className="w-4 h-4" />
                </div>
                <span>🖼️ 写真を選ぶ</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleUpload}
                />
              </label>
            </div>
          )}

          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => setAttachMenuOpen((prev) => !prev)}
              className="p-3 rounded-xl bg-white border-2 border-stone-300 hover:border-emerald-600 text-stone-700 shrink-0 transition cursor-pointer"
              title="画像を追加"
              aria-label="画像を追加"
            >
              <ImagePlus className="w-5 h-5 text-emerald-700" />
            </button>

            <div className="relative flex-1 flex items-end">
              <textarea
                rows={2}
                value={commentText}
                onChange={(e) => onChangeCommentText(e.target.value)}
                placeholder="コメントを書く（Enterで改行）..."
                className="w-full pl-3.5 pr-11 py-2.5 rounded-xl border-2 border-stone-300 focus:border-emerald-600 focus:outline-none text-base bg-white resize-y"
              />
              <button
                type="button"
                onClick={() =>
                  onToggleVoice('comment-text-input', (txt) =>
                    onChangeCommentText(commentText ? `${commentText} ${txt}` : txt)
                  )
                }
                aria-label="コメントを声で入力"
                className={`absolute right-2 bottom-2 p-1.5 rounded-lg bg-stone-100 text-stone-700 cursor-pointer ${
                  recordingId === 'comment-text-input' ? 'mic-recording' : ''
                }`}
              >
                <Mic className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={onSubmitComment}
              className="px-5 py-3 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl shrink-0 cursor-pointer"
            >
              送信
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==================== モーダル3：活動グループ専用相談掲示板 ==================== */
interface ProjectBoardModalProps {
  project: Project | null;
  messageText: string;
  recordingId: string | null;
  onClose: () => void;
  onChangeMessage: (val: string) => void;
  onToggleVoice: (fieldId: string, onTranscript: (text: string) => void) => void;
  onSubmitMessage: () => void;
}

export function ProjectBoardModal({
  project,
  messageText,
  recordingId,
  onClose,
  onChangeMessage,
  onToggleVoice,
  onSubmitMessage,
}: ProjectBoardModalProps) {
  if (!project) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-2.5 sm:p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90dvh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 bg-emerald-800 text-white flex items-center justify-between shrink-0 gap-2">
          <div className="min-w-0">
            <span className="text-xs bg-emerald-600 px-2.5 py-0.5 rounded-full font-bold">
              相談掲示板
            </span>
            <h3 className="text-base sm:text-lg font-bold mt-1 truncate">
              {project.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-emerald-700 text-white shrink-0 cursor-pointer"
            aria-label="閉じる"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="px-4 sm:px-5 overflow-y-auto flex-1 divide-y divide-stone-200 bg-white">
          {project.messages.map((m, idx) => (
            <div key={`${project.id}-msg-${idx}`} className="py-3.5 flex gap-3">
              <div className="w-9 h-9 rounded-full bg-emerald-700 text-white flex items-center justify-center font-bold text-sm shrink-0">
                {m.sender.charAt(0)}
              </div>
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center gap-1.5 flex-wrap text-xs">
                  <span className="font-bold text-stone-900 text-sm">{m.sender}</span>
                  <span className="text-emerald-800 font-bold">📍 {m.residence}</span>
                  <span className="text-stone-300">·</span>
                  <span className="text-stone-400">{m.time}</span>
                </div>
                <p className="text-stone-800 text-base whitespace-pre-wrap">
                  {m.text.trim()}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="p-3 sm:p-4 bg-white border-t border-stone-200 flex items-end gap-2 shrink-0">
          <div className="relative flex-1 flex items-end">
            <textarea
              rows={2}
              value={messageText}
              onChange={(e) => onChangeMessage(e.target.value)}
              placeholder="メンバーへメッセージを送る..."
              className="w-full pl-4 pr-11 py-2.5 rounded-xl border-2 border-stone-300 focus:border-emerald-600 focus:outline-none text-base resize-y"
            />
            <button
              type="button"
              onClick={() =>
                onToggleVoice('board-msg-input', (txt) =>
                  onChangeMessage(messageText ? `${messageText} ${txt}` : txt)
                )
              }
              aria-label="メッセージを声で入力"
              className={`absolute right-2 bottom-2 p-1.5 rounded-lg bg-stone-100 text-stone-700 cursor-pointer ${
                recordingId === 'board-msg-input' ? 'mic-recording' : ''
              }`}
            >
              <Mic className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={onSubmitMessage}
            className="px-5 py-3 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl shrink-0 cursor-pointer"
          >
            送信
          </button>
        </div>
      </div>
    </div>
  );
}

/* ==================== モーダル4：拠点（都道府県・市区町村）選択モーダル ==================== */
interface BaseSelectModalProps {
  isOpen: boolean;
  posts: Post[];
  onClose: () => void;
  onSelectRegion: (fullRegion: string) => void;
}

export function BaseSelectModal({
  isOpen,
  posts,
  onClose,
  onSelectRegion,
}: BaseSelectModalProps) {
  const [selectedPref, setSelectedPref] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleClose = () => {
    setSelectedPref(null);
    onClose();
  };

  const getPrefCount = (pref: string) =>
    posts.filter((p) => p.municipality.startsWith(`${pref} `)).length;
  const getCityCount = (fullRegion: string) =>
    posts.filter((p) => p.municipality === fullRegion).length;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-2.5 sm:p-4">
      <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92dvh] flex flex-col shadow-2xl border-2 border-emerald-200 overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between shrink-0 gap-2">
          <div>
            <h3 className="text-base sm:text-xl font-bold text-emerald-950 flex items-center gap-2">
              <MapPin className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-700" />
              {selectedPref ? `${selectedPref}の市区町村を選ぶ` : '都道府県を選ぶ'}
            </h3>
            <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
              {selectedPref
                ? '2. 地図または一覧から市区町村をタップしてください'
                : '1. 日本地図から都道府県をタップしてください'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-2 rounded-full hover:bg-emerald-100 text-stone-600 shrink-0 cursor-pointer"
            aria-label="閉じる"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-3.5 sm:p-5 overflow-y-auto flex-1 bg-stone-50">
          {!selectedPref ? (
            <JapanMapSelector
              onSelectPrefecture={setSelectedPref}
              getPrefPostCount={getPrefCount}
            />
          ) : (
            <div className="space-y-3.5">
              <div>
                <button
                  type="button"
                  onClick={() => setSelectedPref(null)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-stone-300 hover:bg-stone-100 text-stone-800 font-bold text-sm transition cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" /> 日本地図に戻る
                </button>
              </div>
              <PrefectureMapSelector
                prefecture={selectedPref}
                getCityPostCount={getCityCount}
                onSelectMunicipality={(full) => {
                  setSelectedPref(null);
                  onSelectRegion(full);
                }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ==================== モーダル5：日本地図から他の地域を探すモーダル ==================== */
interface JapanMapModalProps {
  isOpen: boolean;
  posts: Post[];
  onClose: () => void;
  onSelectRegion: (fullRegion: string) => void;
}

export function JapanMapModal({
  isOpen,
  posts,
  onClose,
  onSelectRegion,
}: JapanMapModalProps) {
  const [selectedPref, setSelectedPref] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleClose = () => {
    setSelectedPref(null);
    onClose();
  };

  const getPrefCount = (pref: string) =>
    posts.filter((p) => p.municipality.startsWith(`${pref} `)).length;
  const getCityCount = (fullRegion: string) =>
    posts.filter((p) => p.municipality === fullRegion).length;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-2.5 sm:p-4">
      <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92dvh] flex flex-col shadow-2xl border-2 border-emerald-200 overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between shrink-0 gap-2">
          <div className="min-w-0">
            <h3 className="text-base sm:text-xl font-bold text-emerald-950 flex items-center gap-2 truncate">
              {selectedPref ? (
                <>
                  <MapPin className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-700 shrink-0" />
                  {selectedPref}
                </>
              ) : (
                <>
                  <MapIcon className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-700 shrink-0" />
                  日本地図から地域を選ぶ
                </>
              )}
            </h3>
            <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
              {selectedPref
                ? '地図または一覧から市区町村をタップすると投稿一覧を表示します'
                : '日本地図から都道府県をタップすると市区町村の地図が見られます'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-2 rounded-full hover:bg-emerald-100 text-stone-600 shrink-0 cursor-pointer"
            aria-label="閉じる"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-3.5 sm:p-5 overflow-y-auto flex-1 bg-stone-50">
          {!selectedPref ? (
            <JapanMapSelector
              onSelectPrefecture={setSelectedPref}
              getPrefPostCount={getPrefCount}
            />
          ) : (
            <div className="space-y-3.5">
              <div>
                <button
                  type="button"
                  onClick={() => setSelectedPref(null)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-stone-300 hover:bg-stone-100 text-stone-800 font-bold text-sm transition cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" /> 日本地図へ戻る
                </button>
              </div>
              <PrefectureMapSelector
                prefecture={selectedPref}
                getCityPostCount={getCityCount}
                onSelectMunicipality={(full) => {
                  setSelectedPref(null);
                  onSelectRegion(full);
                }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
