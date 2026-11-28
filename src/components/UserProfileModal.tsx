import { useEffect, useState } from 'react';
import {
  Building2,
  Flag,
  Landmark,
  MapPin,
  Pencil,
  Shield,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { DEMO_ACCOUNTS } from '../data/municipalities';
import { AccountType, Post, UserProfile } from '../types/app';

export interface ProfileTarget {
  userId?: string;
  name: string;
  residence?: string;
}

interface ResolvedPublicProfile {
  id: string;
  name: string;
  bases: string[];
  skills: string;
  accountType: AccountType;
  isVerified: boolean;
  avatarImage?: string | null;
  orgName?: string;
}

const EXTRA_PUBLIC_PROFILES: Record<string, ResolvedPublicProfile> = {
  u5: {
    id: 'u5',
    name: 'たけし（北町自治会）',
    bases: ['長野県 小布施町'],
    skills: '地域行事の運営、草刈り・農作業、町の歴史案内',
    accountType: 'individual',
    isVerified: true,
  },
  u6: {
    id: 'u6',
    name: '海風さん',
    bases: ['大阪府 大阪市', '島根県 海士町'],
    skills: 'Webデザイン、リモートワーク推進、島の写真撮影',
    accountType: 'individual',
    isVerified: true,
  },
};

interface UserProfileModalProps {
  target: ProfileTarget | null;
  currentUser: UserProfile;
  posts: Post[];
  onClose: () => void;
  onEditOwnProfile: () => void;
  onOpenPostDetail: (postId: string) => void;
  onReportUser: (payload: {
    targetUserId: string;
    targetUserName: string;
    comment: string;
  }) => void;
}

export function UserProfileModal({
  target,
  currentUser,
  posts,
  onClose,
  onEditOwnProfile,
  onOpenPostDetail,
  onReportUser,
}: UserProfileModalProps) {
  const [reportOpen, setReportOpen] = useState(false);
  const [reportComment, setReportComment] = useState('');

  useEffect(() => {
    setReportOpen(false);
    setReportComment('');
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [target, onClose]);

  if (!target) return null;

  const isOwnProfile =
    (target.userId && target.userId === currentUser.id) ||
    (!target.userId && target.name === currentUser.name);

  let profile: ResolvedPublicProfile;
  if (isOwnProfile) {
    profile = {
      id: currentUser.id,
      name: currentUser.name,
      bases: currentUser.bases,
      skills: currentUser.skills,
      accountType: currentUser.accountType,
      isVerified: currentUser.isVerified,
      avatarImage: currentUser.avatarImage,
      orgName: currentUser.organizationInfo?.orgName,
    };
  } else {
    const demoMatch = DEMO_ACCOUNTS.find(
      (a) => (target.userId && a.id === target.userId) || a.name === target.name
    );
    const extraMatch =
      (target.userId && EXTRA_PUBLIC_PROFILES[target.userId]) ||
      Object.values(EXTRA_PUBLIC_PROFILES).find((p) => p.name === target.name);

    if (demoMatch) {
      profile = {
        id: demoMatch.id,
        name: demoMatch.name,
        bases: demoMatch.bases,
        skills: demoMatch.skills,
        accountType: demoMatch.accountType,
        isVerified: demoMatch.isVerified,
        avatarImage: demoMatch.avatarImage,
        orgName: demoMatch.organizationInfo?.orgName,
      };
    } else if (extraMatch) {
      profile = extraMatch;
    } else {
      profile = {
        id: target.userId || `guest_${target.name}`,
        name: target.name,
        bases: target.residence ? [target.residence] : ['未設定'],
        skills: '地域の未来づくりに参加しています',
        accountType: 'individual',
        isVerified: false,
      };
    }
  }

  const userPosts = posts.filter(
    (p) =>
      (target.userId && p.authorId === target.userId) ||
      p.authorName === profile.name
  );

  const roleMeta =
    profile.accountType === 'admin'
      ? { label: '運営管理者', cls: 'bg-rose-50 text-rose-700', Icon: Shield }
      : profile.accountType === 'municipality'
        ? { label: '自治体公式', cls: 'bg-indigo-50 text-indigo-700', Icon: Landmark }
        : profile.accountType === 'corporate'
          ? { label: '企業公式', cls: 'bg-orange-50 text-orange-700', Icon: Building2 }
          : { label: '個人', cls: 'bg-stone-100 text-stone-600', Icon: User };
  const RoleIcon = roleMeta.Icon;

  return (
    <div
      id="user-profile-modal"
      role="dialog"
      aria-modal="true"
      aria-label={`${profile.name}のプロフィール`}
      onClick={onClose}
      className="fixed inset-0 bg-black/55 backdrop-blur-xs z-[65] flex items-center justify-center p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl max-w-md w-full max-h-[88dvh] flex flex-col shadow-2xl overflow-hidden"
      >
        {/* ヘッダー */}
        <div className="px-5 py-3.5 border-b border-stone-100 flex items-center justify-between shrink-0">
          <h3 className="text-sm font-bold text-stone-500">プロフィール</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="プロフィールを閉じる"
            className="p-1.5 rounded-full hover:bg-stone-100 text-stone-500 cursor-pointer transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 本文 */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* アバター＆基本情報 */}
          <div className="flex flex-col items-center text-center space-y-2.5">
            <div className="w-20 h-20 rounded-full bg-emerald-700 text-white flex items-center justify-center text-3xl font-bold overflow-hidden shadow-sm ring-4 ring-emerald-50">
              {profile.avatarImage ? (
                <img
                  src={profile.avatarImage}
                  alt={`${profile.name}のプロフィール画像`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span>{profile.name.charAt(0)}</span>
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                <h4 className="text-lg sm:text-xl font-bold text-stone-900">{profile.name}</h4>
                {profile.isVerified && (
                  <span title="認証済" className="text-emerald-600 inline-flex items-center">
                    <ShieldCheck className="w-4 h-4" />
                  </span>
                )}
              </div>

              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${roleMeta.cls}`}
                >
                  <RoleIcon className="w-3.5 h-3.5" />
                  <span>{roleMeta.label}</span>
                </span>
                {profile.orgName && (
                  <span className="text-xs text-stone-500">{profile.orgName}</span>
                )}
              </div>
            </div>

            {/* 本人のプロフィールのみ編集ボタンを表示（他ユーザーのプロフィールは閲覧専用＋通報ボタン） */}
            {isOwnProfile ? (
              <button
                type="button"
                id="profile-modal-edit-btn"
                onClick={() => {
                  onClose();
                  onEditOwnProfile();
                }}
                className="mt-1 px-4 py-1.5 rounded-full border border-emerald-700 text-emerald-800 hover:bg-emerald-50 font-bold text-xs inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>プロフィールを編集</span>
              </button>
            ) : (
              <div className="w-full flex flex-col items-center gap-2 pt-1">
                {!reportOpen ? (
                  <button
                    type="button"
                    id="profile-modal-report-btn"
                    onClick={() => setReportOpen(true)}
                    className="px-4 py-1.5 rounded-full border border-red-200 bg-white hover:bg-red-50 text-red-700 font-bold text-xs inline-flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>このユーザーを通報する</span>
                  </button>
                ) : (
                  <form
                    id="user-report-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const trimmed = reportComment.trim();
                      if (!trimmed) return;
                      onReportUser({
                        targetUserId: profile.id,
                        targetUserName: profile.name,
                        comment: trimmed,
                      });
                      setReportOpen(false);
                      setReportComment('');
                      onClose();
                    }}
                    className="w-full text-left bg-red-50/80 border border-red-200 rounded-2xl p-3.5 space-y-2.5"
                  >
                    <div className="text-xs font-bold text-red-800 flex items-center gap-1.5">
                      <Flag className="w-3.5 h-3.5 shrink-0" />
                      <span>{profile.name} さんを通報</span>
                    </div>
                    <textarea
                      id="user-report-comment"
                      rows={3}
                      value={reportComment}
                      onChange={(e) => setReportComment(e.target.value)}
                      placeholder="通報の理由を入力してください（例：不適切な投稿や迷惑行為がある 等）"
                      className="w-full px-3 py-2 rounded-xl border border-red-200 bg-white text-sm text-stone-800 focus:outline-none focus:border-red-500 resize-none"
                      required
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setReportOpen(false);
                          setReportComment('');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-stone-600 hover:bg-stone-50 text-xs font-bold cursor-pointer"
                      >
                        キャンセル
                      </button>
                      <button
                        type="submit"
                        id="user-report-submit-btn"
                        disabled={!reportComment.trim()}
                        className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                      >
                        通報を送信
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* 拠点 */}
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-stone-400">拠点</div>
            <div className="flex flex-wrap gap-1.5">
              {profile.bases.map((base) => (
                <span
                  key={base}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-stone-100 text-stone-700 text-xs font-bold"
                >
                  <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                  <span>{base}</span>
                </span>
              ))}
            </div>
          </div>

          {/* できること・好きなこと */}
          {profile.skills && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-stone-400">できること・好きなこと</div>
              <p className="text-sm text-stone-700 bg-stone-50 rounded-2xl p-3.5 leading-relaxed">
                {profile.skills}
              </p>
            </div>
          )}

          {/* このユーザーの投稿 */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-stone-400">
              投稿（{userPosts.length}件）
            </div>
            {userPosts.length === 0 ? (
              <p className="text-xs text-stone-400">投稿はまだありません</p>
            ) : (
              <div className="space-y-2">
                {userPosts.map((p) => {
                  const thumb = p.afterImage || p.beforeImage;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPostDetail(p.id);
                      }}
                      className="w-full text-left p-2.5 rounded-2xl border border-stone-200/80 hover:bg-stone-50 transition flex items-center gap-3 cursor-pointer"
                    >
                      {thumb && (
                        <img
                          src={thumb}
                          alt={p.title}
                          className="w-12 h-12 rounded-xl object-cover shrink-0 border border-stone-200/60"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-[11px] text-stone-400">
                          <span className="inline-flex items-center gap-0.5 font-bold text-emerald-700">
                            {p.type === 'future' && <Sparkles className="w-3 h-3" />}
                            {p.type === 'future' ? '未来' : '課題'}
                          </span>
                          <span>·</span>
                          <span>{p.createdAt}</span>
                        </div>
                        <div className="text-xs sm:text-sm font-bold text-stone-900 truncate mt-0.5">
                          {p.title}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
