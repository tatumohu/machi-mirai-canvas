import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Flag,
  Landmark,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { Post, UserProfile } from '../types/app';

/* ==================== 協力スポット指定（持ち主確認）モーダル ==================== */
interface CoopDesignateModalProps {
  post: Post | null;
  currentUser: UserProfile;
  onClose: () => void;
  onConfirm: (postId: string, viewpointNote: string) => void;
}

export function CoopDesignateModal({
  post,
  currentUser,
  onClose,
  onConfirm,
}: CoopDesignateModalProps) {
  const [ownerChecked, setOwnerChecked] = useState(false);
  const [viewpointNote, setViewpointNote] = useState(
    '公道・歩道上の安全な場所から周囲を確認してご覧ください'
  );

  useEffect(() => {
    if (post) {
      setOwnerChecked(false);
      setViewpointNote(
        post.arStatus?.viewpointNote ||
          '公道・歩道上の安全な場所から周囲を確認してご覧ください'
      );
    }
  }, [post]);

  if (!post) return null;

  const accountMeta =
    currentUser.accountType === 'municipality'
      ? { label: '自治体公式アカウント', Icon: Landmark, cls: 'bg-indigo-50 text-indigo-800 border-indigo-200' }
      : currentUser.accountType === 'corporate'
        ? { label: '企業・店舗アカウント', Icon: Building2, cls: 'bg-orange-50 text-orange-800 border-orange-200' }
        : { label: '個人ユーザー', Icon: User, cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
  const AccountIcon = accountMeta.Icon;

  return (
    <div
      id="coop-designate-modal"
      className="fixed inset-0 bg-black/55 z-[60] flex items-center justify-center p-3 sm:p-4"
    >
      <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90dvh] flex flex-col shadow-2xl border-2 border-indigo-200 overflow-hidden">
        <div className="px-5 py-4 bg-indigo-50 border-b border-indigo-200 flex items-center justify-between shrink-0">
          <h3 className="text-base sm:text-lg font-bold text-indigo-950 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-indigo-700" />
            未来キャンバス協力スポットに指定
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-indigo-100 text-stone-600 cursor-pointer"
            aria-label="閉じる"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="bg-stone-50 rounded-2xl p-3.5 border border-stone-200 space-y-1">
            <div className="text-xs font-bold text-stone-500">
              📍 {post.municipality} {post.location?.spotName ? `・${post.location.spotName}` : ''}
            </div>
            <div className="font-bold text-stone-900 text-sm sm:text-base">{post.title}</div>
          </div>

          <div className={`rounded-xl p-3 border text-xs font-bold flex items-center gap-2 ${accountMeta.cls}`}>
            <AccountIcon className="w-4 h-4 shrink-0" />
            <span>
              指定アカウント：{currentUser.organizationInfo?.orgName || currentUser.name}（{accountMeta.label}）
            </span>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 text-xs sm:text-sm text-amber-950 space-y-1.5">
            <div className="font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              指定は土地・建物の持ち主（管理権限者）のみ可能です
            </div>
            <p className="leading-relaxed text-xs">
              自治体だけでなく、企業や個人の空き地・空き家・敷地も協力スポットとしてQRコード＆AR公開できます。
              ただし、持ち主以外による無断指定を防ぐため、他ユーザーから通報があった場合は指定者へ通知が届き、このスポットのピンは地図・ストリートビュー・投稿から非表示になります。
            </p>
          </div>

          <div>
            <label
              htmlFor="coop-viewpoint-input"
              className="block text-xs font-bold text-stone-700 mb-1"
            >
              安全な鑑賞位置の案内（QR案内板・AR起動時に表示）
            </label>
            <input
              id="coop-viewpoint-input"
              type="text"
              value={viewpointNote}
              onChange={(e) => setViewpointNote(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:border-indigo-600 focus:outline-none text-sm"
            />
          </div>

          <label className="flex items-start gap-2.5 p-3.5 rounded-2xl border-2 border-stone-200 hover:border-indigo-400 bg-white cursor-pointer select-none">
            <input
              type="checkbox"
              checked={ownerChecked}
              onChange={(e) => setOwnerChecked(e.target.checked)}
              className="mt-0.5 w-5 h-5 accent-indigo-700 shrink-0"
            />
            <span className="text-xs sm:text-sm font-bold text-stone-800 leading-snug">
              私はこの場所（空き地・建物等）の持ち主、または正式な管理権限者であることを確認しました。
            </span>
          </label>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              disabled={!ownerChecked}
              onClick={() => onConfirm(post.id, viewpointNote.trim())}
              className="flex-1 py-3 bg-indigo-700 hover:bg-indigo-800 disabled:bg-stone-300 disabled:cursor-not-allowed text-white font-bold rounded-xl shadow transition cursor-pointer text-sm sm:text-base"
            >
              協力スポットに指定する（QR・AR公開）
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-3 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-xl cursor-pointer text-sm"
            >
              キャンセル
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==================== 協力スポット通報モーダル ==================== */
interface SpotReportModalProps {
  post: Post | null;
  onClose: () => void;
  onSubmitReport: (postId: string, comment: string) => void;
}

const REPORT_QUICK_REASONS = [
  '所有者ではなく無断で指定されている可能性があります',
  '私有地・立ち入り禁止の場所が指定されています',
  '実際の場所や所在地と異なるピンが指定されています',
];

export function SpotReportModal({
  post,
  onClose,
  onSubmitReport,
}: SpotReportModalProps) {
  const [comment, setComment] = useState('');

  useEffect(() => {
    if (post) {
      setComment('');
    }
  }, [post]);

  if (!post) return null;

  return (
    <div
      id="spot-report-modal"
      className="fixed inset-0 bg-black/55 z-[65] flex items-center justify-center p-3 sm:p-4"
    >
      <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90dvh] flex flex-col shadow-2xl border-2 border-red-200 overflow-hidden">
        <div className="px-5 py-4 bg-red-50 border-b border-red-200 flex items-center justify-between shrink-0">
          <h3 className="text-base sm:text-lg font-bold text-red-950 flex items-center gap-2">
            <Flag className="w-5 h-5 text-red-600" />
            協力スポットを通報する
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-red-100 text-stone-600 cursor-pointer"
            aria-label="閉じる"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="bg-stone-50 rounded-2xl p-3.5 border border-stone-200 space-y-1">
            <div className="text-xs font-bold text-stone-500">
              対象スポット：📍 {post.location?.spotName || post.municipality}
            </div>
            <div className="font-bold text-stone-900 text-sm sm:text-base">{post.title}</div>
            {post.arStatus?.designatedByOrg && (
              <div className="text-xs text-stone-600">
                指定者：{post.arStatus.designatedByOrg}
              </div>
            )}
          </div>

          <div className="bg-red-50/80 border border-red-200 rounded-2xl p-3.5 text-xs text-red-950 space-y-1 leading-relaxed">
            <p className="font-bold">⚠️ 通報時の処理について</p>
            <p>
              通報を送信すると、このスポットを指定したユーザーへコメント付きで通知が届きます。
              また、安全確保のため<strong>このスポットのピンは地図・ストリートビュー・投稿に表示されなくなります</strong>。
            </p>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-stone-600">よくある理由（タップで入力）</div>
            <div className="flex flex-wrap gap-1.5">
              {REPORT_QUICK_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => setComment(reason)}
                  className="px-2.5 py-1.5 rounded-xl bg-stone-100 hover:bg-red-50 hover:text-red-800 border border-stone-200 text-xs font-bold text-stone-700 text-left transition cursor-pointer"
                >
                  {reason}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="spot-report-comment"
              className="block text-sm font-bold text-stone-800 mb-1"
            >
              通報コメント（必須・指定ユーザーへ通知されます）
            </label>
            <textarea
              id="spot-report-comment"
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="例：この空き地の所有者ですが、許可なく協力スポットに指定されています。"
              className="w-full p-3 rounded-xl border-2 border-stone-300 focus:border-red-500 focus:outline-none text-sm sm:text-base"
            />
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              disabled={!comment.trim()}
              onClick={() => onSubmitReport(post.id, comment.trim())}
              className="flex-1 py-3 bg-red-600 hover:bg-red-700 disabled:bg-stone-300 disabled:cursor-not-allowed text-white font-bold rounded-xl shadow transition cursor-pointer text-sm sm:text-base"
            >
              通報を送信してピンを非表示にする
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-3 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-xl cursor-pointer text-sm"
            >
              キャンセル
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
