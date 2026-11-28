import { ChangeEvent, useRef } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Camera,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Flag,
  Landmark,
  Lock,
  LogOut,
  Mic,
  Plus,
  QrCode,
  RotateCcw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Ticket,
  Trash2,
  User,
  UserCheck,
  UserCog,
} from 'lucide-react';
import { getCooperativeSpotLabel } from '../data/municipalities';
import {
  ArStamp,
  AuditLogEntry,
  Post,
  RegistrationAccountType,
  SecuritySettings,
  SpotReport,
  UserProfile,
  UserReport,
} from '../types/app';

interface MyPageViewProps {
  currentUser: UserProfile;
  draftName: string;
  draftSkills: string;
  editingBases: string[];
  recordingId: string | null;
  posts: Post[];
  stamps: ArStamp[];
  auditLogs: AuditLogEntry[];
  spotReports: SpotReport[];
  userReports: UserReport[];
  onChangeDraftName: (val: string) => void;
  onChangeDraftSkills: (val: string) => void;
  onOpenBaseSelect: (index: number) => void;
  onAddBaseSlot: () => void;
  onRemoveBaseSlot: (index: number) => void;
  onToggleVoice: (fieldId: string, onTranscript: (text: string) => void) => void;
  onSaveProfile: () => void;
  onChangeAvatar: (avatarDataUrl: string | null) => void;
  onOpenAuthModal: () => void;
  onOpenStampModal: () => void;
  onRequestDesignateCoop: (post: Post) => void;
  onRevokeCoop: (postId: string) => void;
  onOpenQrModal: (post: Post) => void;
  onToggleStaffActive: (staffId: string) => void;
  onMarkUserReportRead: (reportId: string) => void;
  onMarkSpotReportRead: (reportId: string) => void;
  onOpenRegistration: (type: RegistrationAccountType) => void;
  onUpdateSecurity: (patch: Partial<SecuritySettings>) => void;
  onLogoutOtherSessions: () => void;
}

export function MyPageView({
  currentUser,
  draftName,
  draftSkills,
  editingBases,
  recordingId,
  posts,
  stamps,
  auditLogs,
  spotReports,
  userReports,
  onChangeDraftName,
  onChangeDraftSkills,
  onOpenBaseSelect,
  onAddBaseSlot,
  onRemoveBaseSlot,
  onToggleVoice,
  onSaveProfile,
  onChangeAvatar,
  onOpenAuthModal,
  onOpenStampModal,
  onRequestDesignateCoop,
  onRevokeCoop,
  onOpenQrModal,
  onToggleStaffActive,
  onMarkUserReportRead,
  onMarkSpotReportRead,
  onOpenRegistration,
  onUpdateSecurity,
  onLogoutOtherSessions,
}: MyPageViewProps) {
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const handleAvatarFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : null;
      if (!rawDataUrl) return;

      // 画像サイズが大きい場合でもlocalStorageに確実に保存できるよう256x256の中央トリミングJPEGに最適化
      const img = new Image();
      img.onload = () => {
        try {
          const size = 256;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            onChangeAvatar(rawDataUrl);
            return;
          }
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          onChangeAvatar(canvas.toDataURL('image/jpeg', 0.88));
        } catch {
          onChangeAvatar(rawDataUrl);
        }
      };
      img.onerror = () => onChangeAvatar(rawDataUrl);
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };
  const managedMunicipality = currentUser.organizationInfo?.managedMunicipality;
  const isMunicipalityAdmin =
    currentUser.accountType === 'municipality' &&
    currentUser.isVerified &&
    Boolean(managedMunicipality);

  // 協力スポット管理対象（ピンがある投稿：自治体は管轄地域、企業・個人は拠点地域または自分が指定した投稿）
  const manageablePosts = posts.filter((p) => {
    if (!p.location) return false;
    if (isMunicipalityAdmin) {
      return p.municipality === managedMunicipality;
    }
    return (
      p.arStatus?.designatedByUserId === currentUser.id ||
      currentUser.bases.includes(p.municipality)
    );
  });

  const isOwnerAdmin = currentUser.accountType === 'admin';
  const myReceivedReports = spotReports.filter((r) => r.targetUserId === currentUser.id);
  const unreadAdminUserReports = userReports.filter((r) => !r.readByAdmin).length;
  const unreadAdminSpotReports = spotReports.filter((r) => !r.readByAdmin).length;

  const accountBadge =
    currentUser.accountType === 'admin'
      ? {
          label: '運営管理者（オーナー）',
          cls: 'text-rose-700',
        }
      : currentUser.accountType === 'municipality'
        ? {
            label: '自治体公式',
            cls: 'text-indigo-700',
          }
        : currentUser.accountType === 'corporate'
          ? {
              label: '企業公式',
              cls: 'text-orange-700',
            }
          : {
              label: '個人',
              cls: 'text-stone-500',
            };

  return (
    <section className="divide-y divide-stone-200 bg-white">
      {/* プロフィールヘッダー */}
      <div className="px-4 sm:px-5 py-5 flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3.5 min-w-0">
          <input
            ref={avatarInputRef}
            id="mypage-avatar-input"
            type="file"
            accept="image/*"
            onChange={handleAvatarFileChange}
            className="hidden"
          />
          <div className="flex flex-col items-center gap-1 shrink-0">
            <button
              type="button"
              id="mypage-avatar-btn"
              onClick={() => avatarInputRef.current?.click()}
              className="relative w-16 h-16 rounded-full bg-emerald-700 text-white flex items-center justify-center text-2xl font-bold shrink-0 group cursor-pointer ring-2 ring-transparent hover:ring-emerald-400 transition"
              title="クリックしてプロフィール画像を変更"
              aria-label="プロフィール画像を変更"
            >
              <span className="w-full h-full rounded-full overflow-hidden flex items-center justify-center">
                {currentUser.avatarImage ? (
                  <img
                    src={currentUser.avatarImage}
                    alt={`${currentUser.name}のプロフィール画像`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{currentUser.name.charAt(0)}</span>
                )}
              </span>
              <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-white text-emerald-800 border border-emerald-300 shadow flex items-center justify-center group-hover:bg-emerald-50 transition">
                <Camera className="w-3.5 h-3.5" />
              </span>
            </button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
              >
                画像変更
              </button>
              {currentUser.avatarImage && (
                <button
                  type="button"
                  onClick={() => onChangeAvatar(null)}
                  className="text-[11px] text-stone-400 hover:text-stone-700 inline-flex items-center gap-0.5 cursor-pointer"
                  title="元の文字アイコンに戻す"
                  aria-label="プロフィール画像を元に戻す"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="text-lg sm:text-xl font-bold text-stone-900 break-words">
                {currentUser.name}
              </h2>
              {currentUser.isVerified && (
                <span title="認証済" className="text-emerald-600 inline-flex items-center">
                  <ShieldCheck className="w-4 h-4" />
                </span>
              )}
            </div>
            <div className="text-xs text-stone-500 flex items-center gap-1.5 flex-wrap">
              <span className={`font-bold ${accountBadge.cls}`}>{accountBadge.label}</span>
              <span>·</span>
              <span>{currentUser.bases.join('・')}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAuthModal}
          className="px-3.5 py-1.5 rounded-full border border-stone-200 text-stone-700 hover:border-emerald-600 hover:text-emerald-800 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shrink-0"
        >
          <UserCog className="w-3.5 h-3.5" />
          切替・登録
        </button>
      </div>

      {/* 🛡️ オーナー専用 管理画面（運営管理者アカウントのみ表示） */}
      {isOwnerAdmin && (
        <div
          id="admin-dashboard-section"
          className="px-4 sm:px-5 py-5 bg-rose-50/40 space-y-5"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-rose-600 shrink-0" />
              <h3 className="text-base sm:text-lg font-bold text-rose-950">
                管理画面（通報管理）
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-bold">
                管理者専用
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold">
              <span className="px-2.5 py-1 rounded-full bg-white border border-rose-200 text-rose-800">
                ユーザー通報 {userReports.length}件
                {unreadAdminUserReports > 0 && `（未読${unreadAdminUserReports}）`}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white border border-red-200 text-red-800">
                投稿・スポット通報 {spotReports.length}件
                {unreadAdminSpotReports > 0 && `（未読${unreadAdminSpotReports}）`}
              </span>
            </div>
          </div>

          {/* ユーザー通報一覧 */}
          <div className="space-y-2.5">
            <h4 className="text-xs sm:text-sm font-bold text-stone-700 flex items-center gap-1.5">
              <Flag className="w-4 h-4 text-rose-600" />
              ユーザーへの通報一覧（{userReports.length}件）
            </h4>
            {userReports.length === 0 ? (
              <p className="text-xs text-stone-500 bg-white rounded-2xl border border-stone-200 px-4 py-3">
                現在、ユーザーへの通報はありません。
              </p>
            ) : (
              <div className="space-y-2.5">
                {userReports.map((rep) => (
                  <div
                    key={rep.id}
                    className={`rounded-2xl p-3.5 border space-y-2 ${
                      rep.readByAdmin
                        ? 'bg-white border-stone-200'
                        : 'bg-rose-50 border-rose-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="text-sm font-bold text-rose-950">
                        通報対象ユーザー：{rep.targetUserName}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-stone-400 font-mono">
                          {rep.createdAt}
                        </span>
                        {!rep.readByAdmin ? (
                          <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                            未読
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" /> 確認済
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-xs text-stone-600">
                      通報者：<span className="font-bold text-stone-800">{rep.reporterName}</span>
                    </div>
                    <div className="bg-white rounded-xl p-2.5 border border-rose-200/80 text-xs sm:text-sm text-stone-800 whitespace-pre-wrap">
                      {rep.comment}
                    </div>
                    {!rep.readByAdmin && (
                      <button
                        type="button"
                        onClick={() => onMarkUserReportRead(rep.id)}
                        className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition cursor-pointer"
                      >
                        確認済みにする
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 投稿・スポット通報一覧 */}
          <div className="space-y-2.5">
            <h4 className="text-xs sm:text-sm font-bold text-stone-700 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-red-600" />
              投稿・スポットへの通報一覧（{spotReports.length}件）
            </h4>
            {spotReports.length === 0 ? (
              <p className="text-xs text-stone-500 bg-white rounded-2xl border border-stone-200 px-4 py-3">
                現在、投稿・スポットへの通報はありません。
              </p>
            ) : (
              <div className="space-y-2.5">
                {spotReports.map((rep) => {
                  const isRead = Boolean(rep.readByAdmin);
                  return (
                    <div
                      key={rep.id}
                      className={`rounded-2xl p-3.5 border space-y-2 ${
                        isRead
                          ? 'bg-white border-stone-200'
                          : 'bg-red-50 border-red-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="text-sm font-bold text-red-950">
                          通報対象ユーザー：{rep.targetUserName}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-stone-400 font-mono">
                            {rep.createdAt}
                          </span>
                          {!isRead ? (
                            <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold">
                              未読
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" /> 確認済
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-xs text-stone-600 space-y-0.5">
                        <div>
                          対象投稿：<span className="font-bold text-stone-800">{rep.postTitle}</span>
                        </div>
                        <div>
                          対象スポット：📍 {rep.municipality}・{rep.spotName}
                        </div>
                        <div>
                          通報者：<span className="font-bold text-stone-800">{rep.reporterName}</span>
                        </div>
                      </div>
                      <div className="bg-white rounded-xl p-2.5 border border-red-200/80 text-xs sm:text-sm text-stone-800 whitespace-pre-wrap">
                        {rep.comment}
                      </div>
                      {!isRead && (
                        <button
                          type="button"
                          onClick={() => onMarkSpotReportRead(rep.id)}
                          className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition cursor-pointer"
                        >
                          確認済みにする
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* スタンプ帳（コンパクトバー） */}
      <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 bg-amber-50/40">
        <div className="flex items-center gap-2.5">
          <Ticket className="w-5 h-5 text-amber-600 shrink-0" />
          <span className="font-bold text-stone-900 text-sm">
            スタンプ帳
          </span>
          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-xs">
            {stamps.length}個
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenStampModal}
          className="px-3.5 py-1.5 rounded-full bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs cursor-pointer"
        >
          開く
        </button>
      </div>

      {/* アカウント新規登録（3種別ごとの専用登録画面） */}
      <div id="mypage-account-registration-section" className="px-4 sm:px-5 py-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-stone-400">アカウント新規登録（3種別）</h3>
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
          >
            登録済みアカウント切替
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            id="mypage-reg-individual-btn"
            onClick={() => onOpenRegistration('individual')}
            className="p-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/40 hover:border-emerald-600 hover:bg-emerald-50 text-left transition cursor-pointer flex items-center sm:flex-col sm:items-start justify-between gap-2"
          >
            <div className="flex items-center gap-2.5 sm:flex-col sm:items-start sm:gap-1.5">
              <span className="w-8 h-8 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
                <User className="w-4 h-4" />
              </span>
              <div>
                <div className="font-bold text-sm text-emerald-950">個人アカウント登録</div>
                <div className="text-[11px] text-stone-500">メール認証・2FA</div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-emerald-700 shrink-0 sm:self-end" />
          </button>

          <button
            type="button"
            id="mypage-reg-municipality-btn"
            onClick={() => onOpenRegistration('municipality')}
            className="p-3.5 rounded-2xl border border-indigo-200 bg-indigo-50/40 hover:border-indigo-600 hover:bg-indigo-50 text-left transition cursor-pointer flex items-center sm:flex-col sm:items-start justify-between gap-2"
          >
            <div className="flex items-center gap-2.5 sm:flex-col sm:items-start sm:gap-1.5">
              <span className="w-8 h-8 rounded-xl bg-indigo-700 text-white flex items-center justify-center shrink-0">
                <Landmark className="w-4 h-4" />
              </span>
              <div>
                <div className="font-bold text-sm text-indigo-950">自治体公式登録</div>
                <div className="text-[11px] text-stone-500">公的ドメイン・MFA必須</div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-indigo-700 shrink-0 sm:self-end" />
          </button>

          <button
            type="button"
            id="mypage-reg-corporate-btn"
            onClick={() => onOpenRegistration('corporate')}
            className="p-3.5 rounded-2xl border border-amber-200 bg-amber-50/40 hover:border-amber-600 hover:bg-amber-50 text-left transition cursor-pointer flex items-center sm:flex-col sm:items-start justify-between gap-2"
          >
            <div className="flex items-center gap-2.5 sm:flex-col sm:items-start sm:gap-1.5">
              <span className="w-8 h-8 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4" />
              </span>
              <div>
                <div className="font-bold text-sm text-amber-950">企業・店舗登録</div>
                <div className="text-[11px] text-stone-500">法人番号13桁・MFA必須</div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-amber-700 shrink-0 sm:self-end" />
          </button>
        </div>
      </div>

      {/* セキュリティ・アカウント乗っ取り対策 */}
      {(() => {
        const isMfaRequired =
          currentUser.accountType === 'municipality' ||
          currentUser.accountType === 'corporate' ||
          currentUser.accountType === 'admin';
        const twoFactorEnabled = isMfaRequired
          ? true
          : Boolean(currentUser.security?.twoFactorEnabled);
        const loginAlertEnabled = currentUser.security?.loginAlertEnabled ?? true;
        const sessions = currentUser.security?.activeSessions ?? [
          {
            id: 'sess_current',
            device: '現在のブラウザ（この端末）',
            location: currentUser.bases[0] || '日本',
            lastActive: '現在アクティブ',
            current: true,
          },
        ];
        const otherSessionCount = sessions.filter((s) => !s.current).length;

        return (
          <div id="mypage-security-section" className="px-4 sm:px-5 py-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-stone-400 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-emerald-700" />
                セキュリティ・乗っ取り対策
              </h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  twoFactorEnabled
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {twoFactorEnabled ? '2FA保護 有効' : '2FA 未設定'}
              </span>
            </div>

            <div className="space-y-2">
              {/* 二段階認証 */}
              <div className="p-3 rounded-2xl border border-stone-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Smartphone className="w-4 h-4 text-emerald-700 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-stone-900">
                      二段階認証（2FA / MFA）
                      {isMfaRequired && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px]">
                          必須
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-stone-500">
                      不正ログイン・パスワード漏洩時の乗っ取りを防止
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  id="mypage-toggle-2fa-btn"
                  disabled={isMfaRequired}
                  onClick={() =>
                    onUpdateSecurity({
                      twoFactorEnabled: !twoFactorEnabled,
                      twoFactorMethod: 'totp',
                      recoveryCodesGenerated: true,
                    })
                  }
                  className={`px-3 py-1.5 rounded-full text-xs font-bold shrink-0 transition ${
                    isMfaRequired
                      ? 'bg-emerald-100 text-emerald-800 cursor-default'
                      : twoFactorEnabled
                        ? 'bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer'
                        : 'border border-stone-300 text-stone-700 hover:border-emerald-600 cursor-pointer'
                  }`}
                >
                  {isMfaRequired ? '有効（固定）' : twoFactorEnabled ? '有効' : '有効にする'}
                </button>
              </div>

              {/* 新規端末ログイン通知 */}
              <div className="p-3 rounded-2xl border border-stone-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Lock className="w-4 h-4 text-stone-600 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-stone-900">
                      新端末ログイン通知
                    </div>
                    <div className="text-[11px] text-stone-500">
                      いつもと違う端末からのログインを即座にお知らせ
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  id="mypage-toggle-login-alert-btn"
                  onClick={() => onUpdateSecurity({ loginAlertEnabled: !loginAlertEnabled })}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold shrink-0 transition cursor-pointer ${
                    loginAlertEnabled
                      ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                      : 'border border-stone-300 text-stone-600 hover:border-stone-500'
                  }`}
                >
                  {loginAlertEnabled ? 'ON' : 'OFF'}
                </button>
              </div>

              {/* ログイン中の端末＆他端末強制ログアウト */}
              <div className="p-3 rounded-2xl border border-stone-200 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-stone-700">
                    ログイン中の端末（{sessions.length}台）
                  </span>
                  <button
                    type="button"
                    id="mypage-logout-others-btn"
                    onClick={onLogoutOtherSessions}
                    className="px-2.5 py-1 rounded-full border border-red-200 text-red-700 hover:bg-red-50 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <LogOut className="w-3 h-3" />
                    他端末からすべてログアウト
                    {otherSessionCount > 0 ? `（${otherSessionCount}）` : ''}
                  </button>
                </div>
                <div className="space-y-1">
                  {sessions.map((s) => (
                    <div
                      key={s.id}
                      className="text-xs text-stone-600 flex items-center justify-between gap-2 bg-stone-50 rounded-xl px-2.5 py-1.5"
                    >
                      <span className="truncate font-bold text-stone-800">
                        {s.device}
                        {s.current && (
                          <span className="ml-1.5 text-[10px] text-emerald-700 font-bold">
                            この端末
                          </span>
                        )}
                      </span>
                      <span className="text-[11px] text-stone-400 shrink-0">{s.lastActive}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* プロフィール編集フォーム */}
      <div className="px-4 sm:px-5 py-5 space-y-4">
        <h3 className="text-xs font-bold text-stone-400">プロフィール</h3>

        <div>
          <label
            htmlFor="profile-name-input"
            className="block text-xs font-bold text-stone-600 mb-1"
          >
            ニックネーム
          </label>
          <div className="relative flex items-center">
            <input
              id="profile-name-input"
              type="text"
              value={draftName}
              onChange={(e) => onChangeDraftName(e.target.value)}
              className="w-full pl-3.5 pr-11 py-2.5 rounded-xl border border-stone-200 focus:border-emerald-600 focus:outline-none text-sm sm:text-base"
            />
            <button
              type="button"
              onClick={() =>
                onToggleVoice('profile-name-input', (txt) =>
                  onChangeDraftName(draftName ? `${draftName} ${txt}` : txt)
                )
              }
              aria-label="ニックネームを声で入力"
              className={`absolute right-2 p-1.5 rounded-full bg-stone-100 text-stone-600 cursor-pointer ${
                recordingId === 'profile-name-input' ? 'mic-recording' : ''
              }`}
            >
              <Mic className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-stone-600 mb-1">
            拠点
          </label>
          <div className="space-y-2">
            {editingBases.map((base, idx) => (
              <div key={`base-slot-${idx}`} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenBaseSelect(idx)}
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-stone-200 hover:border-emerald-600 bg-stone-50/70 text-left font-bold text-sm sm:text-base text-stone-900 flex items-center justify-between transition cursor-pointer"
                >
                  <span>{base || '地域を選択'}</span>
                  <ChevronDown className="w-4 h-4 text-stone-400" />
                </button>

                {idx === 0 ? (
                  <button
                    type="button"
                    onClick={onAddBaseSlot}
                    title="拠点を追加"
                    aria-label="拠点を追加"
                    className="w-10 h-10 rounded-full bg-stone-100 hover:bg-emerald-100 text-stone-600 hover:text-emerald-800 flex items-center justify-center shrink-0 transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onRemoveBaseSlot(idx)}
                    title="削除"
                    aria-label="拠点を削除"
                    className="w-10 h-10 rounded-full bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center shrink-0 transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="profile-skills-input"
            className="block text-xs font-bold text-stone-600 mb-1"
          >
            できること・好きなこと
          </label>
          <div className="relative flex items-center">
            <input
              id="profile-skills-input"
              type="text"
              value={draftSkills}
              onChange={(e) => onChangeDraftSkills(e.target.value)}
              className="w-full pl-3.5 pr-11 py-2.5 rounded-xl border border-stone-200 focus:border-emerald-600 focus:outline-none text-sm sm:text-base"
            />
            <button
              type="button"
              onClick={() =>
                onToggleVoice('profile-skills-input', (txt) =>
                  onChangeDraftSkills(draftSkills ? `${draftSkills} ${txt}` : txt)
                )
              }
              aria-label="できること・好きなことを声で入力"
              className={`absolute right-2 p-1.5 rounded-full bg-stone-100 text-stone-600 cursor-pointer ${
                recordingId === 'profile-skills-input' ? 'mic-recording' : ''
              }`}
            >
              <Mic className="w-4 h-4" />
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onSaveProfile}
          className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-full text-sm sm:text-base transition cursor-pointer"
        >
          保存する
        </button>
      </div>

      {/* 協力スポット管理 */}
      <div className="divide-y divide-stone-200/80">
        <div className="px-4 sm:px-5 py-3.5 bg-stone-50/70">
          <h3 className="text-sm font-bold text-stone-800 flex items-center gap-2">
            {currentUser.accountType === 'municipality' ? (
              <Landmark className="w-4 h-4 text-indigo-700" />
            ) : currentUser.accountType === 'corporate' ? (
              <Building2 className="w-4 h-4 text-orange-600" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
            )}
            協力スポット管理
          </h3>
        </div>

        {myReceivedReports.length > 0 && (
          <div className="px-4 sm:px-5 py-3.5 bg-red-50/70 space-y-2">
            <div className="text-xs sm:text-sm font-bold text-red-900 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-red-600" />
              あなたが指定したスポットへの通報（{myReceivedReports.length}件）
            </div>
            {myReceivedReports.map((rep) => (
              <div
                key={rep.id}
                className="bg-white rounded-xl p-3 border border-red-200 text-xs space-y-1"
              >
                <div className="font-bold text-stone-900">
                  📍 {rep.spotName}（通報者：{rep.reporterName} · {rep.createdAt}）
                </div>
                <p className="text-red-900">「{rep.comment}」</p>
                <div className="text-[11px] font-bold text-red-700">
                  ※ このピンは地図・ストリートビュー・投稿から非表示になっています
                </div>
              </div>
            ))}
          </div>
        )}

        {manageablePosts.length === 0 ? (
          <div className="px-4 sm:px-5 py-4 text-sm text-stone-500">
            対象地域のピン付き投稿はまだありません。
          </div>
        ) : (
          manageablePosts.map((post) => {
            const isHidden = Boolean(post.arStatus?.isReportedHidden);
            const isCoop = Boolean(post.arStatus?.isCooperativeSpot) && !isHidden;
            const coopMeta = getCooperativeSpotLabel(post.arStatus);
            const canRevoke =
              isCoop &&
              (post.arStatus?.designatedByUserId === currentUser.id || isMunicipalityAdmin);

            return (
              <div key={post.id} className="px-4 sm:px-5 py-3.5 space-y-2">
                <div className="flex items-center gap-2 flex-wrap text-xs font-bold">
                  {isHidden ? (
                    <span className="px-2 py-0.5 rounded-full bg-red-50 text-red-700">非表示中</span>
                  ) : isCoop ? (
                    <span className={`px-2 py-0.5 rounded-full bg-indigo-50 ${coopMeta.colorClass}`}>
                      AR公開中
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-500">未指定</span>
                  )}
                  <span className="text-stone-500 font-normal">
                    {post.location?.spotName || post.municipality}
                  </span>
                </div>
                <div className="font-bold text-stone-900 text-sm sm:text-base">{post.title}</div>
                {!isHidden && (
                  <div className="flex flex-wrap gap-2">
                    {!isCoop ? (
                      <button
                        type="button"
                        onClick={() => onRequestDesignateCoop(post)}
                        className="px-3 py-1 rounded-full font-bold text-xs cursor-pointer bg-indigo-700 hover:bg-indigo-800 text-white"
                      >
                        指定する
                      </button>
                    ) : (
                      <>
                        {canRevoke && (
                          <button
                            type="button"
                            onClick={() => onRevokeCoop(post.id)}
                            className="px-3 py-1 rounded-full font-bold text-xs cursor-pointer border border-red-200 text-red-600 hover:bg-red-50"
                          >
                            解除
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenQrModal(post)}
                          className="px-3 py-1 rounded-full border border-indigo-200 text-indigo-800 hover:bg-indigo-50 font-bold text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5" /> QR
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* 監査ログ（自治体アカウント表示） */}
        {isMunicipalityAdmin && (
          <div className="px-4 sm:px-5 py-4 space-y-2.5 bg-stone-50/60">
            <h4 className="font-bold text-stone-700 text-xs sm:text-sm flex items-center gap-1.5">
              <ClipboardList className="w-4 h-4 text-indigo-700" />
              スポット管理 監査ログ
            </h4>
            <div className="divide-y divide-stone-200 border-t border-stone-200">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-2.5 text-xs space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-indigo-900">
                      {log.action === 'designate'
                        ? '✅ 協力スポット指定'
                        : log.action === 'revoke'
                          ? '⛔ 公開停止（解除）'
                          : log.action === 'report'
                            ? '🚨 通報による非表示'
                            : '📍 ビューポイント更新'}
                    </span>
                    <span className="text-stone-400 font-mono">{log.timestamp}</span>
                  </div>
                  <div className="font-bold text-stone-800 truncate">{log.postTitle}</div>
                  <div className="text-stone-600">
                    {log.actorName}（{log.actorOrg}）— {log.detail}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 🏢 企業専用：組織アクセス権限管理 */}
      {currentUser.accountType === 'corporate' &&
        currentUser.isVerified &&
        currentUser.organizationInfo?.staffMembers && (
          <div className="px-4 sm:px-5 py-4 space-y-2">
            <h4 className="font-bold text-xs sm:text-sm text-stone-700 flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-orange-600" />
              組織アクセス権限管理（退職時権限剥奪）
            </h4>
            <div className="divide-y divide-stone-200 border-t border-stone-200">
              {currentUser.organizationInfo.staffMembers.map((st) => (
                <div
                  key={st.id}
                  className="py-2.5 flex items-center justify-between gap-2 flex-wrap"
                >
                  <div>
                    <div className="font-bold text-sm text-stone-900">
                      {st.name}{' '}
                      <span className="text-xs font-normal text-stone-500">
                        （{st.role === 'org_admin' ? '組織管理者' : '担当者'}）
                      </span>
                    </div>
                    <div className="text-xs text-stone-500">{st.email}</div>
                  </div>
                  {st.role !== 'org_admin' && (
                    <button
                      type="button"
                      onClick={() => onToggleStaffActive(st.id)}
                      className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                        st.active
                          ? 'border border-red-300 text-red-700 hover:bg-red-50'
                          : 'border border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                      }`}
                    >
                      {st.active ? '権限停止（退職処理）' : '権限を再有効化'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
    </section>
  );
}
