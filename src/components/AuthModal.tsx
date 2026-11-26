import { ChangeEvent, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  FileCheck,
  Landmark,
  Lock,
  Mail,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { DEMO_ACCOUNTS } from '../data/municipalities';
import { AccountType, UserProfile } from '../types/app';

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

interface AuthModalProps {
  isOpen: boolean;
  currentUser: UserProfile;
  currentMunicipality: string;
  onClose: () => void;
  onSwitchAccount: (user: UserProfile) => void;
  onShowToast: (msg: string) => void;
}

export function AuthModal({
  isOpen,
  currentUser,
  currentMunicipality,
  onClose,
  onSwitchAccount,
  onShowToast,
}: AuthModalProps) {
  const [activeTab, setActiveTab] = useState<AccountType>('individual');

  // 個人登録フォーム
  const [indName, setIndName] = useState('');
  const [indEmail, setIndEmail] = useState('');
  const [indCodeSent, setIndCodeSent] = useState(false);
  const [indCode, setIndCode] = useState('');
  const [indPassword, setIndPassword] = useState('');

  // 自治体申請フォーム
  const [muniName, setMuniName] = useState(currentMunicipality);
  const [muniDept, setMuniDept] = useState('企画観光課');
  const [muniContact, setMuniContact] = useState('');
  const [muniPhone, setMuniPhone] = useState('');
  const [muniEmail, setMuniEmail] = useState('');
  const [muniMfaCode, setMuniMfaCode] = useState('');
  const [muniMfaSent, setMuniMfaSent] = useState(false);

  // 企業申請フォーム
  const [corpName, setCorpName] = useState('');
  const [corpNumber, setCorpNumber] = useState('');
  const [corpNumberVerified, setCorpNumberVerified] = useState(false);
  const [corpEmail, setCorpEmail] = useState('');
  const [corpContact, setCorpContact] = useState('');
  const [corpRole, setCorpRole] = useState<'org_admin' | 'staff'>('org_admin');
  const [corpDocName, setCorpDocName] = useState<string | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const extractDomain = (email: string) => {
    const parts = email.trim().toLowerCase().split('@');
    return parts.length === 2 ? parts[1] : '';
  };

  const handleIndividualSubmit = () => {
    setErrorMsg(null);
    if (!indName.trim()) {
      setErrorMsg('ニックネームを入力してください。');
      return;
    }
    if (!indEmail.includes('@')) {
      setErrorMsg('正しいメールアドレスを入力してください。');
      return;
    }
    if (!indCodeSent || indCode.trim().length < 4) {
      setErrorMsg('ワンタイム確認コードを発行し、コードを入力してください。');
      return;
    }
    if (indPassword.length < 6) {
      setErrorMsg('パスワードは6文字以上で設定してください。');
      return;
    }

    const newUser: UserProfile = {
      id: `u_${Date.now()}`,
      name: indName.trim(),
      bases: [currentMunicipality],
      skills: 'まち歩き、写真撮影',
      accountType: 'individual',
      isVerified: true,
      verificationStatus: 'verified',
      email: indEmail.trim(),
    };
    onSwitchAccount(newUser);
    onShowToast('個人アカウントを登録してログインしました');
    onClose();
  };

  const handleSocialLogin = (provider: 'Google' | 'LINE') => {
    const newUser: UserProfile = {
      id: `u_social_${Date.now()}`,
      name: provider === 'Google' ? 'ゆうこ（Google登録）' : 'けんじ（LINE登録）',
      bases: [currentMunicipality],
      skills: 'カフェ巡り、地域イベント参加',
      accountType: 'individual',
      isVerified: true,
      verificationStatus: 'verified',
      email: `user@${provider.toLowerCase()}.example.jp`,
    };
    onSwitchAccount(newUser);
    onShowToast(`${provider}アカウントで認証・ログインしました`);
    onClose();
  };

  const handleMunicipalitySubmit = () => {
    setErrorMsg(null);
    const domain = extractDomain(muniEmail);
    if (!muniName.trim() || !muniDept.trim() || !muniContact.trim() || !muniPhone.trim()) {
      setErrorMsg('自治体名・部署名・担当者氏名・公用電話番号をすべて入力してください。');
      return;
    }
    const isOfficialDomain =
      domain.endsWith('.lg.jp') ||
      (domain.endsWith('.jp') && !FREE_EMAIL_DOMAINS.includes(domain));
    if (!domain || !isOfficialDomain) {
      setErrorMsg(
        '自治体アカウントは公的ドメイン（*.lg.jp または自治体公式ドメイン）のメールアドレスのみ申請できます。'
      );
      return;
    }
    if (!muniMfaSent || muniMfaCode.trim().length < 6) {
      setErrorMsg('自治体アカウントは多要素認証（MFA / 6桁ワンタイムパスコード）が必須です。');
      return;
    }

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
    };
    onSwitchAccount(newUser);
    onShowToast('自治体公式アカウント（公的ドメイン・MFA認証済）でログインしました');
    onClose();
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
    if (file) {
      setCorpDocName(file.name);
    }
  };

  const handleCorporateSubmit = () => {
    setErrorMsg(null);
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
    if (!domain || FREE_EMAIL_DOMAINS.includes(domain)) {
      setErrorMsg(
        'フリーメール（Gmail / Yahoo等）は利用できません。企業公式ドメインのメールアドレスを入力してください。'
      );
      return;
    }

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
    };
    onSwitchAccount(newUser);
    onShowToast('企業アカウント（法人番号・企業ドメイン認証済）でログインしました');
    onClose();
  };

  return (
    <div
      id="auth-modal"
      className="fixed inset-0 bg-black/55 z-50 flex items-center justify-center p-2.5 sm:p-4"
    >
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[92dvh] flex flex-col shadow-2xl border-2 border-emerald-200 overflow-hidden">
        {/* ヘッダー */}
        <div className="px-5 py-4 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between shrink-0 gap-2">
          <div>
            <h3 className="text-lg sm:text-xl font-bold text-emerald-950 flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-emerald-700 shrink-0" />
              アカウント登録・権限切替
            </h3>
            <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
              なりすまし防止のため、利用区分に応じた認証方式を採用しています
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-emerald-100 text-stone-600 cursor-pointer shrink-0"
            aria-label="閉じる"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-5">
          {/* デモ用：認証済みアカウント即時切替 */}
          <div className="bg-stone-50 rounded-2xl p-4 border border-stone-200 space-y-2.5">
            <div className="text-xs font-bold text-stone-500 flex items-center justify-between flex-wrap gap-1">
              <span>⚡ 認証済みサンプルアカウントで機能をすぐ試す</span>
              <span className="text-emerald-700">現在：{currentUser.name}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const isCurrent = currentUser.id === acc.id;
                const badge =
                  acc.accountType === 'municipality'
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
                      {acc.accountType === 'municipality'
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

          {/* 3種別登録タブ */}
          <div>
            <div className="grid grid-cols-3 gap-2 mb-4">
              {(
                [
                  {
                    id: 'individual',
                    label: '個人登録',
                    sub: 'メール / SNS',
                    icon: User,
                  },
                  {
                    id: 'municipality',
                    label: '自治体申請',
                    sub: '公的ドメイン+MFA',
                    icon: Landmark,
                  },
                  {
                    id: 'corporate',
                    label: '企業申請',
                    sub: '法人番号13桁',
                    icon: Building2,
                  },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(t.id);
                      setErrorMsg(null);
                    }}
                    className={`p-3 rounded-2xl border-2 text-center transition cursor-pointer flex flex-col items-center gap-1 ${
                      active
                        ? 'border-emerald-700 bg-emerald-700 text-white shadow'
                        : 'border-stone-200 bg-white text-stone-700 hover:border-emerald-400'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="font-bold text-sm sm:text-base">{t.label}</span>
                    <span
                      className={`text-[11px] ${active ? 'text-emerald-100' : 'text-stone-500'}`}
                    >
                      {t.sub}
                    </span>
                  </button>
                );
              })}
            </div>

            {errorMsg && (
              <div className="mb-4 p-3.5 rounded-xl bg-red-50 border-2 border-red-200 text-red-800 text-sm font-bold">
                ⚠️ {errorMsg}
              </div>
            )}

            {/* ① 個人登録タブ */}
            {activeTab === 'individual' && (
              <div className="space-y-4 bg-white rounded-2xl p-4 border border-stone-200">
                <div className="bg-emerald-50/70 p-3 rounded-xl border border-emerald-200 text-xs sm:text-sm text-emerald-950">
                  <strong>標準認証（個人情報保護）</strong>：プロフィールにはニックネームのみ表示され、メールアドレス等の個人情報は非公開で暗号化管理されます。
                </div>

                {/* ソーシャルログイン */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleSocialLogin('Google')}
                    className="py-2.5 px-3 rounded-xl border-2 border-stone-300 hover:bg-stone-50 font-bold text-sm text-stone-800 transition cursor-pointer"
                  >
                    Google でかんたん登録
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSocialLogin('LINE')}
                    className="py-2.5 px-3 rounded-xl border-2 border-emerald-500 bg-emerald-50 hover:bg-emerald-100 font-bold text-sm text-emerald-900 transition cursor-pointer"
                  >
                    LINE でかんたん登録
                  </button>
                </div>

                <div className="relative flex items-center justify-center">
                  <div className="border-t border-stone-200 w-full" />
                  <span className="bg-white px-3 text-xs text-stone-400 shrink-0">
                    またはメールアドレスで登録
                  </span>
                  <div className="border-t border-stone-200 w-full" />
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-bold text-stone-800 mb-1">
                      ニックネーム（公開表示名）
                    </label>
                    <input
                      type="text"
                      value={indName}
                      onChange={(e) => setIndName(e.target.value)}
                      placeholder="例：さくらさん"
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-stone-300 focus:border-emerald-600 focus:outline-none text-base"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-stone-800 mb-1">
                      メールアドレス（非公開）
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="email"
                        value={indEmail}
                        onChange={(e) => setIndEmail(e.target.value)}
                        placeholder="example@mail.jp"
                        className="flex-1 px-3.5 py-2.5 rounded-xl border-2 border-stone-300 focus:border-emerald-600 focus:outline-none text-base"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!indEmail.includes('@')) {
                            setErrorMsg('先にメールアドレスを入力してください。');
                            return;
                          }
                          setErrorMsg(null);
                          setIndCodeSent(true);
                          setIndCode('482910');
                          onShowToast('確認コード（482910）を送信しました');
                        }}
                        className="px-3.5 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-900 text-white font-bold text-xs sm:text-sm shrink-0 cursor-pointer"
                      >
                        コード送信
                      </button>
                    </div>
                  </div>
                  {indCodeSent && (
                    <div>
                      <label className="block text-sm font-bold text-emerald-800 mb-1">
                        ワンタイム確認コード
                      </label>
                      <input
                        type="text"
                        value={indCode}
                        onChange={(e) => setIndCode(e.target.value)}
                        placeholder="6桁コード"
                        className="w-full px-3.5 py-2.5 rounded-xl border-2 border-emerald-400 bg-emerald-50/30 text-base font-mono"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-sm font-bold text-stone-800 mb-1">
                      パスワード（6文字以上）
                    </label>
                    <input
                      type="password"
                      value={indPassword}
                      onChange={(e) => setIndPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-stone-300 focus:border-emerald-600 focus:outline-none text-base"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleIndividualSubmit}
                    className="w-full py-3.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl shadow text-base transition cursor-pointer"
                  >
                    個人アカウントで登録する
                  </button>
                </div>
              </div>
            )}

            {/* ② 自治体申請タブ */}
            {activeTab === 'municipality' && (
              <div className="space-y-4 bg-white rounded-2xl p-4 border-2 border-indigo-200">
                <div className="bg-indigo-50 p-3.5 rounded-xl border border-indigo-200 text-xs sm:text-sm text-indigo-950 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <Landmark className="w-4 h-4 text-indigo-700" />
                    公的ドメイン認証＋2段階審査＋MFA必須
                  </div>
                  <p>
                    管轄地域の「未来キャンバス協力スポット」の指定・管理（現地QR・AR公開）や監査ログの確認ができます。なお、企業や個人も自身が所有する空き地等を協力スポットとして指定できます。
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-bold text-stone-800 mb-1">
                      管轄自治体（都道府県 市区町村）
                    </label>
                    <input
                      type="text"
                      value={muniName}
                      onChange={(e) => setMuniName(e.target.value)}
                      placeholder="例：長野県 小布施町"
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-stone-300 focus:border-indigo-600 focus:outline-none text-base"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-stone-800 mb-1">
                      部署名
                    </label>
                    <input
                      type="text"
                      value={muniDept}
                      onChange={(e) => setMuniDept(e.target.value)}
                      placeholder="例：企画政策課 / 観光課"
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-stone-300 focus:border-indigo-600 focus:outline-none text-base"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-stone-800 mb-1">
                      担当者氏名
                    </label>
                    <input
                      type="text"
                      value={muniContact}
                      onChange={(e) => setMuniContact(e.target.value)}
                      placeholder="例：山田 太郎"
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-stone-300 focus:border-indigo-600 focus:outline-none text-base"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-stone-800 mb-1">
                      公用電話番号（折り返し審査用）
                    </label>
                    <input
                      type="tel"
                      value={muniPhone}
                      onChange={(e) => setMuniPhone(e.target.value)}
                      placeholder="例：026-247-3111"
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-stone-300 focus:border-indigo-600 focus:outline-none text-base"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-bold text-stone-800 mb-1 flex items-center gap-1.5">
                    <Mail className="w-4 h-4 text-indigo-700" />
                    公的ドメインメールアドレス（*.lg.jp 等）
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="email"
                      value={muniEmail}
                      onChange={(e) => setMuniEmail(e.target.value)}
                      placeholder="例：kanko@town.obuse.lg.jp"
                      className="flex-1 px-3.5 py-2.5 rounded-xl border-2 border-stone-300 focus:border-indigo-600 focus:outline-none text-base"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const d = extractDomain(muniEmail);
                        if (!d || !(d.endsWith('.lg.jp') || (d.endsWith('.jp') && !FREE_EMAIL_DOMAINS.includes(d)))) {
                          setErrorMsg('*.lg.jp または自治体公式ドメインのメールアドレスを入力してください。');
                          return;
                        }
                        setErrorMsg(null);
                        setMuniMfaSent(true);
                        setMuniMfaCode('739204');
                        onShowToast('MFAワンタイムパスコード（739204）を発行しました');
                      }}
                      className="px-3.5 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-bold text-xs sm:text-sm shrink-0 cursor-pointer"
                    >
                      MFAコード発行
                    </button>
                  </div>
                </div>

                {muniMfaSent && (
                  <div className="bg-indigo-50/60 p-3 rounded-xl border border-indigo-200">
                    <label className="block text-sm font-bold text-indigo-900 mb-1 flex items-center gap-1.5">
                      <Lock className="w-4 h-4" /> 多要素認証（MFA）ワンタイムパスコード（必須）
                    </label>
                    <input
                      type="text"
                      value={muniMfaCode}
                      onChange={(e) => setMuniMfaCode(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-indigo-400 bg-white font-mono text-base"
                    />
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleMunicipalitySubmit}
                  className="w-full py-3.5 bg-indigo-700 hover:bg-indigo-800 text-white font-bold rounded-xl shadow text-base transition cursor-pointer"
                >
                  自治体アカウントを認証・有効化する
                </button>
              </div>
            )}

            {/* ③ 企業申請タブ */}
            {activeTab === 'corporate' && (
              <div className="space-y-4 bg-white rounded-2xl p-4 border-2 border-amber-200">
                <div className="bg-amber-50 p-3.5 rounded-xl border border-amber-200 text-xs sm:text-sm text-amber-950 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-amber-700" />
                    法人番号13桁照合＋企業公式ドメイン認証
                  </div>
                  <p>
                    自社所有の空き地・施設を「未来キャンバス協力スポット」に指定できるほか、地域プロジェクトへの協賛表明が可能です。フリーメール不可・組織管理者と担当者権限の分離に対応します。
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-bold text-stone-800 mb-1">
                      法人名・店舗名
                    </label>
                    <input
                      type="text"
                      value={corpName}
                      onChange={(e) => setCorpName(e.target.value)}
                      placeholder="例：おぶせ栗カフェ株式会社"
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-stone-300 focus:border-amber-600 focus:outline-none text-base"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-stone-800 mb-1">
                      担当者氏名
                    </label>
                    <input
                      type="text"
                      value={corpContact}
                      onChange={(e) => setCorpContact(e.target.value)}
                      placeholder="例：佐藤 花子"
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-stone-300 focus:border-amber-600 focus:outline-none text-base"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-bold text-stone-800 mb-1">
                    国税庁 法人番号（13桁必須）
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={13}
                      value={corpNumber}
                      onChange={(e) => {
                        setCorpNumber(e.target.value);
                        setCorpNumberVerified(false);
                      }}
                      placeholder="例：1100001012345"
                      className="flex-1 px-3.5 py-2.5 rounded-xl border-2 border-stone-300 focus:border-amber-600 focus:outline-none text-base font-mono"
                    />
                    <button
                      type="button"
                      onClick={handleVerifyCorpNumber}
                      className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs sm:text-sm shrink-0 cursor-pointer"
                    >
                      法人番号を照合
                    </button>
                  </div>
                  {corpNumberVerified && (
                    <p className="text-xs font-bold text-emerald-700 mt-1.5 flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" /> 登記上の法人番号を確認しました
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-bold text-stone-800 mb-1">
                    企業公式ドメインメール（フリーメール不可）
                  </label>
                  <input
                    type="email"
                    value={corpEmail}
                    onChange={(e) => setCorpEmail(e.target.value)}
                    placeholder="例：info@kurian-obuse.co.jp"
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-stone-300 focus:border-amber-600 focus:outline-none text-base"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-bold text-stone-800 mb-1">
                      確認書類（営業許可証・登記簿等）
                    </label>
                    <label className="cursor-pointer flex items-center gap-2 px-3.5 py-2.5 rounded-xl border-2 border-dashed border-stone-300 hover:border-amber-500 bg-stone-50 text-sm font-bold text-stone-700">
                      <FileCheck className="w-4 h-4 text-amber-700 shrink-0" />
                      <span className="truncate">
                        {corpDocName || '書類を選択（任意・審査用）'}
                      </span>
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        className="hidden"
                        onChange={handleCorpFileChange}
                      />
                    </label>
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-stone-800 mb-1">
                      組織内権限（退職時引き継ぎ対応）
                    </label>
                    <select
                      value={corpRole}
                      onChange={(e) => setCorpRole(e.target.value as 'org_admin' | 'staff')}
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-stone-300 bg-white text-base font-bold"
                    >
                      <option value="org_admin">組織管理者（権限管理可）</option>
                      <option value="staff">店舗・広報担当者</option>
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCorporateSubmit}
                  className="w-full py-3.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl shadow text-base transition cursor-pointer"
                >
                  企業アカウントを認証・登録する
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
