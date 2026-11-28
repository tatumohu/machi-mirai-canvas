import {
  ArrowRight,
  Building2,
  Landmark,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { DEMO_ACCOUNTS } from '../data/municipalities';
import { RegistrationAccountType, UserProfile } from '../types/app';

interface AuthModalProps {
  isOpen: boolean;
  currentUser: UserProfile;
  registeredAccounts: UserProfile[];
  onClose: () => void;
  onSwitchAccount: (user: UserProfile) => void;
  onOpenRegistration: (type: RegistrationAccountType) => void;
  onShowToast: (msg: string) => void;
}

export function AuthModal({
  isOpen,
  currentUser,
  registeredAccounts,
  onClose,
  onSwitchAccount,
  onOpenRegistration,
  onShowToast,
}: AuthModalProps) {
  if (!isOpen) return null;

  const allSwitchableAccounts = [
    ...DEMO_ACCOUNTS,
    ...registeredAccounts.filter((ra) => !DEMO_ACCOUNTS.some((da) => da.id === ra.id)),
  ];

  return (
    <div
      id="auth-modal"
      className="fixed inset-0 bg-black/55 z-50 flex items-center justify-center p-2.5 sm:p-4"
    >
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90dvh] flex flex-col shadow-2xl border border-stone-200 overflow-hidden">
        {/* ヘッダー */}
        <div className="px-5 py-4 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between shrink-0 gap-2">
          <div>
            <h3 className="text-lg font-bold text-emerald-950 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0" />
              アカウント切替・新規登録
            </h3>
            <p className="text-xs text-stone-600 mt-0.5">
              利用区分ごとの専用登録画面と乗っ取り防止認証に対応しています
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-emerald-100 text-stone-600 cursor-pointer shrink-0"
            aria-label="閉じる"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-5">
          {/* 3種別 専用アカウント登録画面への入口 */}
          <div className="space-y-2.5">
            <div className="text-xs font-bold text-stone-500">
              新規アカウント登録（種別ごとの専用画面を開く）
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                id="auth-open-reg-individual"
                onClick={() => {
                  onClose();
                  onOpenRegistration('individual');
                }}
                className="p-3.5 rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 hover:border-emerald-600 hover:bg-emerald-50 text-left transition cursor-pointer flex flex-col justify-between gap-2"
              >
                <div className="space-y-1">
                  <div className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center">
                    <User className="w-5 h-5" />
                  </div>
                  <div className="font-bold text-sm text-emerald-950">個人アカウント登録</div>
                  <div className="text-[11px] text-stone-600">
                    メール認証・2FA・強力パスワード
                  </div>
                </div>
                <div className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                  登録画面へ <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </button>

              <button
                type="button"
                id="auth-open-reg-municipality"
                onClick={() => {
                  onClose();
                  onOpenRegistration('municipality');
                }}
                className="p-3.5 rounded-2xl border-2 border-indigo-200 bg-indigo-50/50 hover:border-indigo-600 hover:bg-indigo-50 text-left transition cursor-pointer flex flex-col justify-between gap-2"
              >
                <div className="space-y-1">
                  <div className="w-9 h-9 rounded-xl bg-indigo-700 text-white flex items-center justify-center">
                    <Landmark className="w-5 h-5" />
                  </div>
                  <div className="font-bold text-sm text-indigo-950">自治体公式登録</div>
                  <div className="text-[11px] text-stone-600">
                    公的ドメイン（.lg.jp）・MFA必須
                  </div>
                </div>
                <div className="text-xs font-bold text-indigo-700 flex items-center gap-1">
                  登録画面へ <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </button>

              <button
                type="button"
                id="auth-open-reg-corporate"
                onClick={() => {
                  onClose();
                  onOpenRegistration('corporate');
                }}
                className="p-3.5 rounded-2xl border-2 border-amber-200 bg-amber-50/50 hover:border-amber-600 hover:bg-amber-50 text-left transition cursor-pointer flex flex-col justify-between gap-2"
              >
                <div className="space-y-1">
                  <div className="w-9 h-9 rounded-xl bg-amber-600 text-white flex items-center justify-center">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div className="font-bold text-sm text-amber-950">企業・店舗登録</div>
                  <div className="text-[11px] text-stone-600">
                    法人番号13桁・公式ドメイン・MFA
                  </div>
                </div>
                <div className="text-xs font-bold text-amber-700 flex items-center gap-1">
                  登録画面へ <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </button>
            </div>
          </div>

          {/* 認証済みアカウント即時切替 */}
          <div className="bg-stone-50 rounded-2xl p-4 border border-stone-200 space-y-2.5">
            <div className="text-xs font-bold text-stone-500 flex items-center justify-between flex-wrap gap-1">
              <span>登録済み・サンプルアカウントへ切替</span>
              <span className="text-emerald-700">現在：{currentUser.name}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {allSwitchableAccounts.map((acc) => {
                const isCurrent = currentUser.id === acc.id;
                const badge =
                  acc.accountType === 'admin'
                    ? '🛡️ 運営管理者（専用管理画面）'
                    : acc.accountType === 'municipality'
                      ? '🏛️ 自治体公式'
                      : acc.accountType === 'corporate'
                        ? '🏢 企業・店舗'
                        : '👤 個人ユーザー';
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      onSwitchAccount(acc);
                      onShowToast(`${acc.name} に切り替えました`);
                      onClose();
                    }}
                    className={`p-3 rounded-xl border-2 text-left transition cursor-pointer ${
                      isCurrent
                        ? 'border-emerald-600 bg-emerald-50 shadow-sm'
                        : 'border-stone-200 bg-white hover:border-emerald-400'
                    }`}
                  >
                    <div className="text-xs font-bold text-emerald-800">{badge}</div>
                    <div className="font-bold text-sm text-stone-900 mt-0.5 truncate">
                      {acc.name}
                    </div>
                    <div className="text-[11px] text-stone-500 mt-0.5 truncate">
                      {acc.accountType === 'admin'
                        ? '通報通知・管理画面の閲覧可'
                        : acc.accountType === 'municipality'
                          ? '協力スポット指定・監査ログ可'
                          : acc.accountType === 'corporate'
                            ? '所有地スポット指定・協賛可'
                            : '投稿・所有地スポット指定・AR可'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
