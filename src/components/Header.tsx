import {
  Bell,
  Building2,
  ChevronDown,
  Home,
  Landmark,
  MapPin,
  Shield,
  User,
  UserCircle,
  Users,
  Wand2,
} from 'lucide-react';
import { TabName, UserProfile } from '../types/app';

interface HeaderProps {
  currentTab: TabName;
  currentMunicipality: string;
  currentUser: UserProfile;
  projectCount: number;
  pendingNotificationCount: number;
  onSwitchTab: (tab: TabName) => void;
  onOpenJapanMap: () => void;
  onOpenNotifications: () => void;
  onOpenAuthModal: () => void;
}

export function Header({
  currentTab,
  currentMunicipality,
  currentUser,
  projectCount,
  pendingNotificationCount,
  onSwitchTab,
  onOpenJapanMap,
  onOpenNotifications,
  onOpenAuthModal,
}: HeaderProps) {
  const roleBadge =
    currentUser.accountType === 'admin'
      ? { label: '管理者', cls: 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-800', Icon: Shield }
      : currentUser.accountType === 'municipality'
        ? { label: '自治体', cls: 'bg-indigo-50 hover:bg-indigo-100 border-indigo-200 text-indigo-800', Icon: Landmark }
        : currentUser.accountType === 'corporate'
          ? { label: '企業', cls: 'bg-orange-50 hover:bg-orange-100 border-orange-200 text-orange-800', Icon: Building2 }
          : { label: '個人', cls: 'bg-stone-50 hover:bg-stone-100 border-stone-200 text-stone-700', Icon: User };
  const RoleIcon = roleBadge.Icon;
  const shortMunicipality = currentMunicipality.split(' ').pop() || currentMunicipality;
  return (
    <>
      <header className="bg-white/95 backdrop-blur border-b border-stone-200/80 sticky top-0 z-30">
        <div className="max-w-3xl mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-1.5 sm:gap-2">
          {/* アプリロゴ・タイトル */}
          <button
            type="button"
            onClick={() => onSwitchTab('timeline')}
            className="flex items-center gap-1.5 sm:gap-2 cursor-pointer min-w-0 text-left"
          >
            <div className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center shrink-0">
              <svg
                viewBox="0 0 64 64"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-full h-full text-emerald-700"
                aria-hidden="true"
              >
                <defs>
                  <clipPath id="header-logo-globe-clip">
                    <circle cx="30" cy="44" r="17.5" />
                  </clipPath>
                </defs>
                <g
                  stroke="currentColor"
                  strokeWidth="2.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  clipPath="url(#header-logo-globe-clip)"
                >
                  <line x1="30" y1="26.5" x2="30" y2="61.5" />
                  <ellipse cx="30" cy="44" rx="9.2" ry="17.5" />
                  <line x1="12.5" y1="44" x2="47.5" y2="44" />
                  <path d="M 14.5 34.8 Q 30 40.5 45.5 34.8" />
                  <path d="M 14.5 53.2 Q 30 47.5 45.5 53.2" />
                </g>
                <circle cx="30" cy="44" r="17.5" stroke="currentColor" strokeWidth="2.8" />
                <g transform="translate(30, 26.8) rotate(26)">
                  <path
                    d="M 0 0 C -3.4 -7.6 -8.8 -13.2 -8.8 -18.2 A 8.8 8.8 0 1 1 8.8 -18.2 C 8.8 -13.2 3.4 -7.6 0 0 Z M 0 -22.2 A 4 4 0 1 0 0 -14.2 A 4 4 0 1 0 0 -22.2 Z"
                    fill="currentColor"
                    fillRule="evenodd"
                  />
                </g>
              </svg>
            </div>
            <h1 className="text-[15px] sm:text-xl font-bold text-emerald-950 tracking-tight whitespace-nowrap">
              未来まちキャンバス
            </h1>
          </button>

          {/* 地域・アカウント・お知らせ */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenJapanMap}
              className="px-2 sm:px-3 py-1.5 rounded-full bg-emerald-50/80 hover:bg-emerald-100 border border-emerald-200/80 text-emerald-900 font-bold text-xs sm:text-sm transition flex items-center gap-1 cursor-pointer"
              aria-label="日本地図から他の地域の投稿を見る"
            >
              <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span className="sm:hidden">{shortMunicipality}</span>
              <span className="hidden sm:inline">{currentMunicipality}</span>
              <ChevronDown className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            </button>

            <button
              type="button"
              onClick={onOpenAuthModal}
              className={`px-2.5 py-1.5 rounded-full border font-bold text-xs transition flex items-center gap-1 shrink-0 cursor-pointer ${roleBadge.cls}`}
              aria-label="アカウント登録・権限切替を開く"
              title="アカウント切替・登録"
            >
              <RoleIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{roleBadge.label}</span>
            </button>

            <button
              type="button"
              onClick={onOpenNotifications}
              className="relative p-2 rounded-full hover:bg-stone-100 text-stone-600 hover:text-stone-900 transition shrink-0 cursor-pointer"
              aria-label="あなたへのお知らせを見る"
              title="お知らせ"
            >
              <Bell className="w-5 h-5" />
              {pendingNotificationCount > 0 && (
                <span className="absolute top-0.5 right-0.5 bg-red-600 text-white text-[10px] font-bold min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center">
                  {pendingNotificationCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* デスクトップ用 4大メインメニュー */}
        <nav className="hidden md:block bg-white border-t border-stone-100">
          <div className="max-w-3xl mx-auto flex">
            <button
              type="button"
              onClick={() => onSwitchTab('timeline')}
              className={`flex-1 py-2.5 text-center font-bold text-sm border-b-2 flex items-center justify-center gap-1.5 transition cursor-pointer ${
                currentTab === 'timeline'
                  ? 'border-emerald-700 text-emerald-800'
                  : 'border-transparent text-stone-500 hover:text-stone-800'
              }`}
            >
              <Home className="w-4 h-4" /> ホーム
            </button>
            <button
              type="button"
              onClick={() => onSwitchTab('create')}
              className={`flex-1 py-2.5 text-center font-bold text-sm border-b-2 flex items-center justify-center gap-1.5 transition cursor-pointer ${
                currentTab === 'create'
                  ? 'border-emerald-700 text-emerald-800'
                  : 'border-transparent text-stone-500 hover:text-stone-800'
              }`}
            >
              <Wand2 className="w-4 h-4" /> 投稿
            </button>
            <button
              type="button"
              onClick={() => onSwitchTab('projects')}
              className={`flex-1 py-2.5 text-center font-bold text-sm border-b-2 flex items-center justify-center gap-1.5 transition cursor-pointer ${
                currentTab === 'projects'
                  ? 'border-emerald-700 text-emerald-800'
                  : 'border-transparent text-stone-500 hover:text-stone-800'
              }`}
            >
              <Users className="w-4 h-4" /> 活動
              {projectCount > 0 && (
                <span className="bg-emerald-100 text-emerald-800 text-[11px] px-1.5 rounded-full">
                  {projectCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onSwitchTab('mypage')}
              className={`flex-1 py-2.5 text-center font-bold text-sm border-b-2 flex items-center justify-center gap-1.5 transition cursor-pointer ${
                currentTab === 'mypage'
                  ? 'border-emerald-700 text-emerald-800'
                  : 'border-transparent text-stone-500 hover:text-stone-800'
              }`}
            >
              <UserCircle className="w-4 h-4" /> マイページ
            </button>
          </div>
        </nav>
      </header>

      {/* モバイル用 固定下部ナビゲーション */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur border-t border-stone-200 z-30 pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-4 py-1.5">
          <button
            type="button"
            onClick={() => onSwitchTab('timeline')}
            className={`flex flex-col items-center justify-center py-1 font-bold ${
              currentTab === 'timeline' ? 'text-emerald-800' : 'text-stone-400'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[11px] mt-0.5">ホーム</span>
          </button>
          <button
            type="button"
            onClick={() => onSwitchTab('create')}
            className={`flex flex-col items-center justify-center py-1 font-bold ${
              currentTab === 'create' ? 'text-emerald-800' : 'text-stone-400'
            }`}
          >
            <Wand2 className="w-5 h-5" />
            <span className="text-[11px] mt-0.5">投稿</span>
          </button>
          <button
            type="button"
            onClick={() => onSwitchTab('projects')}
            className={`relative flex flex-col items-center justify-center py-1 font-bold ${
              currentTab === 'projects' ? 'text-emerald-800' : 'text-stone-400'
            }`}
          >
            <Users className="w-5 h-5" />
            <span className="text-[11px] mt-0.5">活動</span>
            {projectCount > 0 && (
              <span className="absolute top-0.5 right-5 bg-emerald-600 text-white text-[10px] px-1.5 rounded-full">
                {projectCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => onSwitchTab('mypage')}
            className={`flex flex-col items-center justify-center py-1 font-bold ${
              currentTab === 'mypage' ? 'text-emerald-800' : 'text-stone-400'
            }`}
          >
            <UserCircle className="w-5 h-5" />
            <span className="text-[11px] mt-0.5">マイページ</span>
          </button>
        </div>
      </nav>
    </>
  );
}
