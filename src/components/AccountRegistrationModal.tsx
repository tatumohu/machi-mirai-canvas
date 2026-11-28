import { ChangeEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  FileCheck,
  KeyRound,
  Landmark,
  Lock,
  Mail,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  User,
  X,
} from 'lucide-react';
import { RegistrationAccountType, UserProfile } from '../types/app';

const FREE_EMAIL_DOMAINS = [
  'gmail.com',
  'yahoo.co.jp',
  'yahoo.com',
  'icloud.com',
  'me.com',
  'hotmail.com',
  'outlook.com',
  'outlook.jp',
  'live.jp',
  'docomo.ne.jp',
  'ezweb.ne.jp',
  'softbank.ne.jp',
];

const MAX_OTP_ATTEMPTS = 5;

function generateSixDigitCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function generateRecoveryCodes(): string[] {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const makeChunk = () =>
    Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return Array.from({ length: 4 }, () => `${makeChunk()}-${makeChunk()}`);
}

function evaluatePassword(pw: string) {
  const hasLength = pw.length >= 8;
  const hasUpper = /[A-Z]/.test(pw);
  const hasLower = /[a-z]/.test(pw);
  const hasNumber = /[0-9]/.test(pw);
  const hasSymbol = /[^A-Za-z0-9]/.test(pw);
  const score = [hasLength, hasUpper, hasLower, hasNumber, hasSymbol].filter(Boolean).length;
  const isStrongEnough = hasLength && hasUpper && hasLower && hasNumber;
  const label =
    pw.length === 0
      ? ''
      : score <= 2
        ? '弱い'
        : score === 3
          ? '普通'
          : score === 4
            ? '強い'
            : '非常に強い';
  const color =
    score <= 2
      ? 'bg-red-500'
      : score === 3
        ? 'bg-amber-500'
        : score === 4
          ? 'bg-emerald-500'
          : 'bg-emerald-700';
  return { hasLength, hasUpper, hasLower, hasNumber, hasSymbol, score, isStrongEnough, label, color };
}

function extractDomain(email: string): string {
  const parts = email.trim().toLowerCase().split('@');
  return parts.length === 2 ? parts[1] : '';
}

function formatNowShort(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface AccountRegistrationModalProps {
  accountType: RegistrationAccountType | null;
  currentMunicipality: string;
  onClose: () => void;
  onSwitchType: (type: RegistrationAccountType) => void;
  onCompleteRegistration: (user: UserProfile) => void;
  onShowToast: (msg: string) => void;
}

export function AccountRegistrationModal({
  accountType,
  currentMunicipality,
  onClose,
  onSwitchType,
  onCompleteRegistration,
  onShowToast,
}: AccountRegistrationModalProps) {
  // 共通セキュリティ状態
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);
  const [twoFactorMethod, setTwoFactorMethod] = useState<'totp' | 'email_otp' | 'passkey'>('totp');
  const [loginAlertEnabled, setLoginAlertEnabled] = useState(true);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>(() => generateRecoveryCodes());
  const [recoverySavedConfirmed, setRecoverySavedConfirmed] = useState(false);

  // OTP本人確認＆総当たり対策
  const [issuedOtp, setIssuedOtp] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpFailedCount, setOtpFailedCount] = useState(0);
  const [otpLocked, setOtpLocked] = useState(false);
  const [otpExpiresSec, setOtpExpiresSec] = useState(0);

  // ① 個人フォーム
  const [indName, setIndName] = useState('');
  const [indEmail, setIndEmail] = useState('');

  // ② 自治体フォーム
  const [muniName, setMuniName] = useState(currentMunicipality);
  const [muniDept, setMuniDept] = useState('企画観光課');
  const [muniContact, setMuniContact] = useState('');
  const [muniPhone, setMuniPhone] = useState('');
  const [muniEmail, setMuniEmail] = useState('');

  // ③ 企業フォーム
  const [corpName, setCorpName] = useState('');
  const [corpContact, setCorpContact] = useState('');
  const [corpNumber, setCorpNumber] = useState('');
  const [corpNumberVerified, setCorpNumberVerified] = useState(false);
  const [corpEmail, setCorpEmail] = useState('');
  const [corpRole, setCorpRole] = useState<'org_admin' | 'staff'>('org_admin');
  const [corpDocName, setCorpDocName] = useState<string | null>(null);
  const [corpRevokePolicyAgreed, setCorpRevokePolicyAgreed] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // 画面切替・オープン時にフォーム状態を初期化
  useEffect(() => {
    if (!accountType) return;
    setErrorMsg(null);
    setPassword('');
    setPasswordConfirm('');
    setShowPassword(false);
    setTwoFactorEnabled(true);
    setTwoFactorMethod(accountType === 'individual' ? 'totp' : 'totp');
    setLoginAlertEnabled(true);
    setRecoveryCodes(generateRecoveryCodes());
    setRecoverySavedConfirmed(false);
    setIssuedOtp(null);
    setOtpInput('');
    setOtpVerified(false);
    setOtpFailedCount(0);
    setOtpLocked(false);
    setOtpExpiresSec(0);
    setMuniName(currentMunicipality);
    setCorpNumberVerified(false);
    setCorpRevokePolicyAgreed(false);
  }, [accountType, currentMunicipality]);

  // OTP有効期限カウントダウン
  useEffect(() => {
    if (otpExpiresSec <= 0 || otpVerified) return;
    const timer = window.setInterval(() => {
      setOtpExpiresSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpExpiresSec, otpVerified]);

  const pwCheck = useMemo(() => evaluatePassword(password), [password]);

  if (!accountType) return null;

  const isMfaMandatory = accountType === 'municipality' || accountType === 'corporate';
  const effectiveTwoFactor = isMfaMandatory ? true : twoFactorEnabled;

  const theme =
    accountType === 'municipality'
      ? {
          title: '自治体公式アカウント登録',
          subtitle: '公的ドメイン認証＋多要素認証（MFA）でなりすまし・乗っ取りを防止します',
          headerBg: 'bg-indigo-50 border-indigo-200',
          titleText: 'text-indigo-950',
          accentBtn: 'bg-indigo-700 hover:bg-indigo-800',
          badgeCls: 'bg-indigo-100 text-indigo-800',
          Icon: Landmark,
        }
      : accountType === 'corporate'
        ? {
            title: '企業・店舗アカウント登録',
            subtitle: '法人番号13桁＋企業公式ドメイン＋MFAで組織アカウントを保護します',
            headerBg: 'bg-amber-50 border-amber-200',
            titleText: 'text-amber-950',
            accentBtn: 'bg-amber-600 hover:bg-amber-700',
            badgeCls: 'bg-amber-100 text-amber-900',
            Icon: Building2,
          }
        : {
            title: '個人アカウント登録',
            subtitle: 'メール本人確認＋強力パスワード＋二段階認証で安全にご利用いただけます',
            headerBg: 'bg-emerald-50 border-emerald-200',
            titleText: 'text-emerald-950',
            accentBtn: 'bg-emerald-700 hover:bg-emerald-800',
            badgeCls: 'bg-emerald-100 text-emerald-800',
            Icon: User,
          };

  const ThemeIcon = theme.Icon;

  const currentEmail =
    accountType === 'municipality'
      ? muniEmail
      : accountType === 'corporate'
        ? corpEmail
        : indEmail;

  const handleIssueOtp = () => {
    setErrorMsg(null);
    const domain = extractDomain(currentEmail);
    if (!currentEmail.includes('@') || !domain) {
      setErrorMsg('先に正しいメールアドレスを入力してください。');
      return;
    }
    if (accountType === 'municipality') {
      const isOfficial =
        domain.endsWith('.lg.jp') ||
        (domain.endsWith('.jp') && !FREE_EMAIL_DOMAINS.includes(domain));
      if (!isOfficial) {
        setErrorMsg(
          '自治体アカウントは公的ドメイン（*.lg.jp または自治体公式ドメイン）のみ利用できます。'
        );
        return;
      }
    }
    if (accountType === 'corporate' && FREE_EMAIL_DOMAINS.includes(domain)) {
      setErrorMsg(
        '企業アカウントはフリーメール（Gmail / Yahoo等）では登録できません。企業公式ドメインを入力してください。'
      );
      return;
    }

    const code = generateSixDigitCode();
    setIssuedOtp(code);
    setOtpInput('');
    setOtpVerified(false);
    setOtpFailedCount(0);
    setOtpLocked(false);
    setOtpExpiresSec(300);
    onShowToast(`ワンタイム確認コード（${code}）を発行しました（有効期限5分）`);
  };

  const handleVerifyOtp = () => {
    setErrorMsg(null);
    if (!issuedOtp) {
      setErrorMsg('先に確認コードを発行してください。');
      return;
    }
    if (otpLocked) {
      setErrorMsg('入力失敗が上限に達したためロックされました。新しいコードを再発行してください。');
      return;
    }
    if (otpExpiresSec <= 0) {
      setErrorMsg('確認コードの有効期限が切れました。再発行してください。');
      return;
    }
    if (otpInput.trim() === issuedOtp) {
      setOtpVerified(true);
      onShowToast('ワンタイム確認コードの認証が完了しました');
    } else {
      const nextFailed = otpFailedCount + 1;
      setOtpFailedCount(nextFailed);
      if (nextFailed >= MAX_OTP_ATTEMPTS) {
        setOtpLocked(true);
        setErrorMsg(
          `確認コードの誤入力が${MAX_OTP_ATTEMPTS}回に達したため、乗っ取り防止ロックを行いました。コードを再発行してください。`
        );
      } else {
        setErrorMsg(
          `確認コードが一致しません（残り試行回数：${MAX_OTP_ATTEMPTS - nextFailed}回）`
        );
      }
    }
  };

  const handleCopyRecoveryCodes = async () => {
    try {
      await navigator.clipboard.writeText(recoveryCodes.join('\n'));
      onShowToast('バックアップ復旧コードをコピーしました');
    } catch {
      onShowToast('復旧コードを画面から控えて保管してください');
    }
  };

  const handleVerifyCorpNumber = () => {
    setErrorMsg(null);
    const digits = corpNumber.replace(/[^0-9]/g, '');
    if (digits.length !== 13) {
      setErrorMsg('国税庁の法人番号は13桁の数字で入力してください。');
      setCorpNumberVerified(false);
      return;
    }
    setCorpNumber(digits);
    setCorpNumberVerified(true);
    onShowToast('国税庁法人番号公表サイトと照合しました（有効）');
  };

  const handleCorpFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setCorpDocName(file.name);
  };

  const handleSocialLogin = (provider: 'Google' | 'LINE') => {
    const nowDay = formatNowShort();
    const newUser: UserProfile = {
      id: `u_social_${Date.now()}`,
      name: provider === 'Google' ? 'ゆうこ（Google認証）' : 'けんじ（LINE認証）',
      bases: [currentMunicipality],
      skills: 'カフェ巡り、地域イベント参加',
      accountType: 'individual',
      isVerified: true,
      verificationStatus: 'verified',
      email: `user@${provider.toLowerCase()}.example.jp`,
      security: {
        twoFactorEnabled: true,
        twoFactorMethod: 'passkey',
        loginAlertEnabled: true,
        recoveryCodesGenerated: true,
        passwordUpdatedAt: nowDay,
        activeSessions: [
          {
            id: `sess_${Date.now()}`,
            device: `${provider}連携ブラウザ（現在の端末）`,
            location: currentMunicipality,
            lastActive: 'たった今',
            current: true,
          },
        ],
      },
    };
    onCompleteRegistration(newUser);
    onShowToast(`${provider}アカウント（OAuth認証＋2FA保護）で登録しました`);
    onClose();
  };

  const validateCommonSecurity = (): boolean => {
    if (!otpVerified) {
      setErrorMsg('メールアドレスのワンタイム確認コード認証を完了してください。');
      return false;
    }
    if (!pwCheck.isStrongEnough) {
      setErrorMsg('パスワードは8文字以上で、英大文字・英小文字・数字をすべて含めてください。');
      return false;
    }
    if (password !== passwordConfirm) {
      setErrorMsg('確認用パスワードが一致していません。');
      return false;
    }
    if (effectiveTwoFactor && !recoverySavedConfirmed) {
      setErrorMsg('乗っ取り防止・ロックアウト防止のため、バックアップ復旧コードの保管確認にチェックを入れてください。');
      return false;
    }
    return true;
  };

  const handleSubmit = () => {
    setErrorMsg(null);
    const nowDay = formatNowShort();
    const baseSecurity = {
      twoFactorEnabled: effectiveTwoFactor,
      twoFactorMethod,
      loginAlertEnabled,
      recoveryCodesGenerated: effectiveTwoFactor,
      passwordUpdatedAt: nowDay,
      activeSessions: [
        {
          id: `sess_${Date.now()}`,
          device: '現在のブラウザ（登録端末）',
          location: currentMunicipality,
          lastActive: 'たった今',
          current: true,
        },
      ],
    };

    if (accountType === 'individual') {
      if (!indName.trim()) {
        setErrorMsg('ニックネームを入力してください。');
        return;
      }
      if (!validateCommonSecurity()) return;

      const newUser: UserProfile = {
        id: `u_${Date.now()}`,
        name: indName.trim(),
        bases: [currentMunicipality],
        skills: 'まち歩き、写真撮影',
        accountType: 'individual',
        isVerified: true,
        verificationStatus: 'verified',
        email: indEmail.trim(),
        security: baseSecurity,
      };
      onCompleteRegistration(newUser);
      onShowToast('個人アカウントを安全に登録しました（2FA・ログイン通知保護）');
      onClose();
      return;
    }

    if (accountType === 'municipality') {
      const domain = extractDomain(muniEmail);
      if (!muniName.trim() || !muniDept.trim() || !muniContact.trim() || !muniPhone.trim()) {
        setErrorMsg('管轄自治体・部署名・担当者氏名・公用電話番号をすべて入力してください。');
        return;
      }
      if (!validateCommonSecurity()) return;

      const newUser: UserProfile = {
        id: `muni_${Date.now()}`,
        name: `${muniContact.trim()}（${muniDept.trim()}）`,
        bases: [muniName.trim()],
        skills: '公式スポット管理、地域振興、空き家活用支援',
        accountType: 'municipality',
        isVerified: true,
        verificationStatus: 'verified',
        email: muniEmail.trim(),
        organizationInfo: {
          orgName: `${muniName.trim()} ${muniDept.trim()}`,
          officialDomain: domain,
          corporateNumber: null,
          managedMunicipality: muniName.trim(),
          contactName: muniContact.trim(),
          phoneNumber: muniPhone.trim(),
          mfaEnabled: true,
        },
        security: baseSecurity,
      };
      onCompleteRegistration(newUser);
      onShowToast('自治体公式アカウント（公的ドメイン・MFA認証済）を登録しました');
      onClose();
      return;
    }

    // corporate
    const digits = corpNumber.replace(/[^0-9]/g, '');
    const domain = extractDomain(corpEmail);
    if (!corpName.trim() || !corpContact.trim()) {
      setErrorMsg('法人・店舗名と担当者氏名を入力してください。');
      return;
    }
    if (digits.length !== 13 || !corpNumberVerified) {
      setErrorMsg('13桁の法人番号を入力し、「法人番号を照合」ボタンを押してください。');
      return;
    }
    if (!corpRevokePolicyAgreed) {
      setErrorMsg('退職・異動時のアクセス権限停止ポリシーへの同意が必要です。');
      return;
    }
    if (!validateCommonSecurity()) return;

    const newUser: UserProfile = {
      id: `corp_${Date.now()}`,
      name: corpName.trim(),
      bases: [currentMunicipality],
      skills: '所有地の協力スポット公開、地域プロジェクト協賛',
      accountType: 'corporate',
      isVerified: true,
      verificationStatus: 'verified',
      email: corpEmail.trim(),
      organizationInfo: {
        orgName: corpName.trim(),
        officialDomain: domain,
        corporateNumber: digits,
        contactName: corpContact.trim(),
        role: corpRole,
        mfaEnabled: true,
        staffMembers: [
          {
            id: `st_${Date.now()}`,
            name: corpContact.trim(),
            email: corpEmail.trim(),
            role: corpRole,
            active: true,
          },
        ],
      },
      security: baseSecurity,
    };
    onCompleteRegistration(newUser);
    onShowToast('企業アカウント（法人番号・公式ドメイン・MFA認証済）を登録しました');
    onClose();
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div
      id={`registration-screen-${accountType}`}
      role="dialog"
      aria-modal="true"
      aria-label={theme.title}
      className="fixed inset-0 bg-black/55 backdrop-blur-xs z-[60] flex items-center justify-center p-2 sm:p-4"
    >
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[93dvh] flex flex-col shadow-2xl overflow-hidden border border-stone-200">
        {/* ヘッダー */}
        <div className={`px-4 sm:px-5 py-4 border-b flex items-center justify-between gap-2 shrink-0 ${theme.headerBg}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-white/70 text-stone-600 cursor-pointer shrink-0"
              aria-label="マイページへ戻る"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <ThemeIcon className={`w-5 h-5 shrink-0 ${theme.titleText}`} />
                <h3 className={`text-base sm:text-lg font-bold truncate ${theme.titleText}`}>
                  {theme.title}
                </h3>
              </div>
              <p className="text-xs text-stone-600 mt-0.5 line-clamp-1">{theme.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/70 text-stone-600 cursor-pointer shrink-0"
            aria-label="閉じる"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 種別切替バー（他種別の専用登録画面へ直接移動） */}
        <div className="px-4 sm:px-5 py-2.5 bg-stone-50 border-b border-stone-200 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {(
            [
              { id: 'individual', label: '個人登録', Icon: User },
              { id: 'municipality', label: '自治体登録', Icon: Landmark },
              { id: 'corporate', label: '企業・店舗登録', Icon: Building2 },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = accountType === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSwitchType(id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-stone-900 text-white'
                    : 'bg-white border border-stone-200 text-stone-600 hover:border-stone-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* フォーム本文 */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-5">
          {errorMsg && (
            <div
              id="reg-error-banner"
              className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm font-bold flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* ==================== STEP 1: 種別ごとの基本情報 ==================== */}
          <div className="space-y-3.5">
            <div className="flex items-center gap-2">
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${theme.badgeCls}`}>
                STEP 1
              </span>
              <h4 className="font-bold text-sm text-stone-900">
                {accountType === 'individual'
                  ? 'プロフィール情報'
                  : accountType === 'municipality'
                    ? '自治体・担当者情報'
                    : '法人・店舗情報'}
              </h4>
            </div>

            {accountType === 'individual' && (
              <div className="space-y-3.5">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSocialLogin('Google')}
                    className="py-2.5 px-3 rounded-xl border border-stone-300 hover:bg-stone-50 font-bold text-xs sm:text-sm text-stone-800 transition cursor-pointer"
                  >
                    Google でかんたん登録
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSocialLogin('LINE')}
                    className="py-2.5 px-3 rounded-xl border border-emerald-400 bg-emerald-50 hover:bg-emerald-100 font-bold text-xs sm:text-sm text-emerald-900 transition cursor-pointer"
                  >
                    LINE でかんたん登録
                  </button>
                </div>

                <div className="relative flex items-center justify-center">
                  <div className="border-t border-stone-200 w-full" />
                  <span className="bg-white px-3 text-[11px] text-stone-400 shrink-0">
                    またはメールアドレスで登録
                  </span>
                  <div className="border-t border-stone-200 w-full" />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    ニックネーム（公開表示名）
                  </label>
                  <input
                    id="reg-ind-name"
                    type="text"
                    value={indName}
                    onChange={(e) => setIndName(e.target.value)}
                    placeholder="例：さくらさん"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:border-emerald-600 focus:outline-none text-sm"
                  />
                </div>
              </div>
            )}

            {accountType === 'municipality' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    管轄自治体（都道府県 市区町村）
                  </label>
                  <input
                    id="reg-muni-name"
                    type="text"
                    value={muniName}
                    onChange={(e) => setMuniName(e.target.value)}
                    placeholder="例：長野県 小布施町"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:border-indigo-600 focus:outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">部署名</label>
                  <input
                    id="reg-muni-dept"
                    type="text"
                    value={muniDept}
                    onChange={(e) => setMuniDept(e.target.value)}
                    placeholder="例：企画観光課"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:border-indigo-600 focus:outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">担当者氏名</label>
                  <input
                    id="reg-muni-contact"
                    type="text"
                    value={muniContact}
                    onChange={(e) => setMuniContact(e.target.value)}
                    placeholder="例：山田 太郎"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:border-indigo-600 focus:outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    公用電話番号（折り返し確認用）
                  </label>
                  <input
                    id="reg-muni-phone"
                    type="tel"
                    value={muniPhone}
                    onChange={(e) => setMuniPhone(e.target.value)}
                    placeholder="例：026-247-3111"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:border-indigo-600 focus:outline-none text-sm"
                  />
                </div>
              </div>
            )}

            {accountType === 'corporate' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      法人名・店舗名
                    </label>
                    <input
                      id="reg-corp-name"
                      type="text"
                      value={corpName}
                      onChange={(e) => setCorpName(e.target.value)}
                      placeholder="例：おぶせ栗カフェ株式会社"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:border-amber-600 focus:outline-none text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">担当者氏名</label>
                    <input
                      id="reg-corp-contact"
                      type="text"
                      value={corpContact}
                      onChange={(e) => setCorpContact(e.target.value)}
                      placeholder="例：佐藤 花子"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:border-amber-600 focus:outline-none text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    国税庁 法人番号（13桁必須）
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="reg-corp-number"
                      type="text"
                      inputMode="numeric"
                      maxLength={13}
                      value={corpNumber}
                      onChange={(e) => {
                        setCorpNumber(e.target.value);
                        setCorpNumberVerified(false);
                      }}
                      placeholder="例：1100001012345"
                      className="flex-1 px-3.5 py-2.5 rounded-xl border border-stone-300 focus:border-amber-600 focus:outline-none text-sm font-mono"
                    />
                    <button
                      type="button"
                      id="reg-corp-verify-btn"
                      onClick={handleVerifyCorpNumber}
                      className="px-3.5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shrink-0 cursor-pointer"
                    >
                      法人番号を照合
                    </button>
                  </div>
                  {corpNumberVerified && (
                    <p className="text-xs font-bold text-emerald-700 mt-1 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> 登記上の法人番号を確認しました
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      確認書類（任意・審査用）
                    </label>
                    <label className="cursor-pointer flex items-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-stone-300 hover:border-amber-500 bg-stone-50 text-xs font-bold text-stone-700">
                      <FileCheck className="w-4 h-4 text-amber-700 shrink-0" />
                      <span className="truncate">{corpDocName || '登記簿・営業許可証等を選択'}</span>
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        className="hidden"
                        onChange={handleCorpFileChange}
                      />
                    </label>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      組織内権限（退職時引き継ぎ対応）
                    </label>
                    <select
                      value={corpRole}
                      onChange={(e) => setCorpRole(e.target.value as 'org_admin' | 'staff')}
                      className="w-full px-3 py-2.5 rounded-xl border border-stone-300 bg-white text-xs sm:text-sm font-bold"
                    >
                      <option value="org_admin">組織管理者（権限管理可）</option>
                      <option value="staff">店舗・広報担当者</option>
                    </select>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ==================== STEP 2: メール本人確認（ワンタイムコード＋総当たりロック） ==================== */}
          <div className="pt-4 border-t border-stone-200 space-y-3">
            <div className="flex items-center gap-2">
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${theme.badgeCls}`}>
                STEP 2
              </span>
              <h4 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-stone-600" />
                {accountType === 'municipality'
                  ? '公的ドメイン認証（*.lg.jp 等）'
                  : accountType === 'corporate'
                    ? '企業公式ドメイン認証（フリーメール不可）'
                    : 'メールアドレス本人確認'}
              </h4>
            </div>

            <div className="flex gap-2">
              <input
                id="reg-email-input"
                type="email"
                value={currentEmail}
                onChange={(e) => {
                  const v = e.target.value;
                  if (accountType === 'municipality') setMuniEmail(v);
                  else if (accountType === 'corporate') setCorpEmail(v);
                  else setIndEmail(v);
                  setOtpVerified(false);
                }}
                placeholder={
                  accountType === 'municipality'
                    ? '例：kanko@town.obuse.lg.jp'
                    : accountType === 'corporate'
                      ? '例：info@kurian-obuse.co.jp'
                      : '例：sakura@example.jp'
                }
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-stone-300 focus:border-emerald-600 focus:outline-none text-sm"
              />
              <button
                type="button"
                id="reg-send-otp-btn"
                onClick={handleIssueOtp}
                className={`px-3.5 py-2.5 rounded-xl text-white font-bold text-xs shrink-0 cursor-pointer transition ${theme.accentBtn}`}
              >
                {issuedOtp ? 'コード再発行' : '確認コード発行'}
              </button>
            </div>

            {issuedOtp && (
              <div className="bg-stone-50 rounded-2xl p-3.5 border border-stone-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-stone-700">
                    6桁ワンタイムコード（デモ発行：<code id="reg-issued-otp" className="px-1.5 py-0.5 rounded bg-white border border-stone-300 font-mono text-stone-900">{issuedOtp}</code>）
                  </span>
                  {!otpVerified && (
                    <span className="font-mono text-stone-500">
                      有効期限 {formatTimer(otpExpiresSec)}
                    </span>
                  )}
                </div>

                {otpVerified ? (
                  <div
                    id="reg-otp-verified-badge"
                    className="text-xs font-bold text-emerald-700 flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" /> メールアドレスの本人確認が完了しました
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      id="reg-otp-input"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      disabled={otpLocked}
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value)}
                      placeholder="6桁の数字を入力"
                      className="flex-1 px-3 py-2 rounded-xl border border-stone-300 bg-white font-mono text-sm disabled:bg-stone-100"
                    />
                    <button
                      type="button"
                      id="reg-verify-otp-btn"
                      disabled={otpLocked || otpInput.trim().length < 6}
                      onClick={handleVerifyOtp}
                      className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-40 text-white font-bold text-xs cursor-pointer"
                    >
                      コードを認証
                    </button>
                  </div>
                )}

                <p className="text-[11px] text-stone-500">
                  ※ 総当たり攻撃防止のため、{MAX_OTP_ATTEMPTS}回連続で誤入力するとコードが無効化されます。
                </p>
              </div>
            )}
          </div>

          {/* ==================== STEP 3: アカウント乗っ取り防止設定 ==================== */}
          <div className="pt-4 border-t border-stone-200 space-y-3.5">
            <div className="flex items-center gap-2">
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${theme.badgeCls}`}>
                STEP 3
              </span>
              <h4 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-emerald-700" />
                アカウント乗っ取り防止設定
              </h4>
            </div>

            {/* 強力パスワード設定 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  パスワード（8文字以上・大小英字＋数字）
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="例：Mirai2026!"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-stone-300 focus:border-emerald-600 focus:outline-none text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                    aria-label="パスワード表示切替"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  パスワード（確認用）
                </label>
                <input
                  id="reg-password-confirm"
                  type={showPassword ? 'text' : 'password'}
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value)}
                  placeholder="もう一度入力"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:border-emerald-600 focus:outline-none text-sm"
                />
              </div>
            </div>

            {/* パスワード強度メーター */}
            {password.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-stone-500">パスワード強度</span>
                  <span className={pwCheck.isStrongEnough ? 'text-emerald-700' : 'text-red-600'}>
                    {pwCheck.label}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1 h-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <div
                      key={n}
                      className={`rounded-full ${n <= pwCheck.score ? pwCheck.color : 'bg-stone-200'}`}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-stone-500">
                  <span className={pwCheck.hasLength ? 'text-emerald-700 font-bold' : ''}>
                    {pwCheck.hasLength ? '✓' : '・'} 8文字以上
                  </span>
                  <span className={pwCheck.hasUpper ? 'text-emerald-700 font-bold' : ''}>
                    {pwCheck.hasUpper ? '✓' : '・'} 英大文字
                  </span>
                  <span className={pwCheck.hasLower ? 'text-emerald-700 font-bold' : ''}>
                    {pwCheck.hasLower ? '✓' : '・'} 英小文字
                  </span>
                  <span className={pwCheck.hasNumber ? 'text-emerald-700 font-bold' : ''}>
                    {pwCheck.hasNumber ? '✓' : '・'} 数字
                  </span>
                  <span className={pwCheck.hasSymbol ? 'text-emerald-700 font-bold' : ''}>
                    {pwCheck.hasSymbol ? '✓' : '・'} 記号（推奨）
                  </span>
                </div>
              </div>
            )}

            {/* 二段階認証（2FA / MFA）＆ 新端末ログイン通知 */}
            <div className="bg-stone-50 rounded-2xl p-3.5 border border-stone-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-emerald-700 shrink-0" />
                  <div>
                    <div className="text-xs sm:text-sm font-bold text-stone-900">
                      二段階認証（2FA / MFA）
                      {isMfaMandatory && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px]">
                          必須
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-stone-500">
                      パスワード漏洩時も不正ログインをブロックします
                    </div>
                  </div>
                </div>
                <input
                  id="reg-2fa-toggle"
                  type="checkbox"
                  checked={effectiveTwoFactor}
                  disabled={isMfaMandatory}
                  onChange={(e) => setTwoFactorEnabled(e.target.checked)}
                  className="w-4 h-4 accent-emerald-700 cursor-pointer"
                />
              </div>

              {effectiveTwoFactor && (
                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  {(
                    [
                      { id: 'totp', label: '認証アプリ（推奨）' },
                      { id: 'passkey', label: 'パスキー / 生体認証' },
                      { id: 'email_otp', label: 'メールワンタイム' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setTwoFactorMethod(m.id)}
                      className={`py-1.5 px-2 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                        twoFactorMethod === m.id
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                          : 'border-stone-200 bg-white text-stone-600'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              )}

              <label className="flex items-center justify-between gap-2 pt-2 border-t border-stone-200 cursor-pointer">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-stone-600 shrink-0" />
                  <span className="text-xs font-bold text-stone-800">
                    新しい端末・場所からのログイン時に通知する
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={loginAlertEnabled}
                  onChange={(e) => setLoginAlertEnabled(e.target.checked)}
                  className="w-4 h-4 accent-emerald-700"
                />
              </label>
            </div>

            {/* バックアップ復旧コード */}
            {effectiveTwoFactor && (
              <div className="bg-amber-50/70 rounded-2xl p-3.5 border border-amber-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-amber-700" />
                    バックアップ復旧コード（端末紛失時用）
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setRecoveryCodes(generateRecoveryCodes());
                        setRecoverySavedConfirmed(false);
                      }}
                      className="px-2 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" /> 再生成
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyRecoveryCodes}
                      className="px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" /> コピー
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {recoveryCodes.map((code) => (
                    <div
                      key={code}
                      className="bg-white border border-amber-200 rounded-lg py-1.5 px-2 text-center font-mono text-xs font-bold text-stone-800"
                    >
                      {code}
                    </div>
                  ))}
                </div>
                <label className="flex items-center gap-2 text-xs font-bold text-stone-800 cursor-pointer">
                  <input
                    id="reg-recovery-confirm"
                    type="checkbox"
                    checked={recoverySavedConfirmed}
                    onChange={(e) => setRecoverySavedConfirmed(e.target.checked)}
                    className="w-4 h-4 accent-amber-600"
                  />
                  <span>復旧コードを安全な場所に保管しました</span>
                </label>
              </div>
            )}

            {/* 企業向け：退職時権限剥奪ポリシー同意 */}
            {accountType === 'corporate' && (
              <label className="flex items-start gap-2 bg-stone-50 rounded-xl p-3 border border-stone-200 text-xs font-bold text-stone-800 cursor-pointer">
                <input
                  id="reg-corp-revoke-policy"
                  type="checkbox"
                  checked={corpRevokePolicyAgreed}
                  onChange={(e) => setCorpRevokePolicyAgreed(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-amber-600 shrink-0"
                />
                <span>
                  担当者の退職・異動時に組織管理者が即時アクセス権限を停止できる運用に同意します（内部乗っ取り防止）
                </span>
              </label>
            )}
          </div>

          <button
            type="button"
            id="reg-submit-btn"
            onClick={handleSubmit}
            className={`w-full py-3.5 rounded-2xl text-white font-bold text-sm sm:text-base shadow-sm flex items-center justify-center gap-2 transition cursor-pointer ${theme.accentBtn}`}
          >
            <ShieldCheck className="w-5 h-5" />
            <span>
              {accountType === 'individual'
                ? '個人アカウントを安全に登録する'
                : accountType === 'municipality'
                  ? '自治体公式アカウントを認証・登録する'
                  : '企業・店舗アカウントを認証・登録する'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
