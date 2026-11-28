import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle } from 'lucide-react';
import { AccountRegistrationModal } from './components/AccountRegistrationModal';
import { AiStudioModal } from './components/AiStudioModal';
import { ArCameraModal } from './components/ArCameraModal';
import { AuthModal } from './components/AuthModal';
import { CreateView } from './components/CreateView';
import { GoogleMapsApiKeyModal } from './components/GoogleMapsApiKeyModal';
import { Header } from './components/Header';
import {
  BaseSelectModal,
  DetailModal,
  JapanMapModal,
  NotificationModal,
  ProjectBoardModal,
} from './components/Modals';
import { MyPageView } from './components/MyPageView';
import { ProjectsView } from './components/ProjectsView';
import { QrCodeModal, StampCardModal } from './components/QrCodeModal';
import { CoopDesignateModal, SpotReportModal } from './components/SpotModals';
import { TimelineView } from './components/TimelineView';
import { ProfileTarget, UserProfileModal } from './components/UserProfileModal';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_POSTS,
  INITIAL_PROJECTS,
  INITIAL_USER,
  MUNICIPALITY_COORDS,
} from './data/municipalities';
import { useVoiceInput } from './hooks/useVoiceInput';
import { getGoogleMapsApiKey, setGoogleMapsApiKey } from './services/googleMaps';
import {
  AiStudioContext,
  ArStamp,
  AuditLogEntry,
  BaseModalMode,
  Post,
  PostType,
  Project,
  RegistrationAccountType,
  SecuritySettings,
  SpotReport,
  StudioSession,
  TabName,
  TimelineFilter,
  TimelineViewMode,
  UserProfile,
  UserReport,
} from './types/app';

const STORAGE_KEY = 'machi_mirai_canvas_state_v2';

interface PersistedData {
  currentMunicipality: string;
  currentUser: UserProfile;
  interestedRegions: string[];
  posts: Post[];
  projects: Project[];
  stamps: ArStamp[];
  auditLogs: AuditLogEntry[];
  spotReports: SpotReport[];
  userReports: UserReport[];
  registeredAccounts: UserProfile[];
}

function migrateLocalPhotos(posts: Post[], projects: Project[]): { posts: Post[]; projects: Project[] } {
  const seedPostMap = new Map(INITIAL_POSTS.map((p) => [p.id, p]));
  const seedProjMap = new Map(INITIAL_PROJECTS.map((p) => [p.id, p]));

  const OLD_SEED_COORDS: Record<string, [number, number][]> = {
    p1: [[36.6946, 138.3183]],
    p2: [[36.6971, 138.3214]],
    p3: [[36.1055, 133.095]],
    proj1: [
      [36.6935, 138.3208],
      [36.69895, 138.31305],
    ],
  };

  const nextPosts = posts.map((p) => {
    const seed = seedPostMap.get(p.id);
    if (!seed) return p;
    const oldCoords = OLD_SEED_COORDS[p.id] || [];
    const isOldCoord =
      p.location &&
      oldCoords.some(
        (oc) => Math.abs(p.location!.lat - oc[0]) < 0.0001 && Math.abs(p.location!.lng - oc[1]) < 0.0001
      );
    return {
      ...p,
      beforeImage:
        !p.beforeImage || p.beforeImage.includes('unsplash.com') ? seed.beforeImage : p.beforeImage,
      afterImage:
        !p.afterImage || p.afterImage.includes('unsplash.com') ? seed.afterImage : p.afterImage,
      location: p.location
        ? {
            ...p.location,
            lat: isOldCoord && seed.location ? seed.location.lat : p.location.lat,
            lng: isOldCoord && seed.location ? seed.location.lng : p.location.lng,
            panorama360Image: seed.location?.panorama360Image,
            streetNodes: seed.location?.streetNodes,
          }
        : seed.location,
      arStatus: p.arStatus
        ? {
            ...p.arStatus,
            designatedByUserId: p.arStatus.designatedByUserId || seed.arStatus?.designatedByUserId,
            designatedByAccountType:
              p.arStatus.designatedByAccountType || seed.arStatus?.designatedByAccountType,
          }
        : seed.arStatus,
      comments: p.comments.map((c) => {
        const seedComment = seed.comments.find((sc) => sc.id === c.id);
        if (seedComment && c.image && c.image.includes('unsplash.com')) {
          return { ...c, image: seedComment.image };
        }
        return c;
      }),
    };
  });

  const nextProjects = projects.map((pr) => {
    const seed = seedProjMap.get(pr.id);
    if (!seed) return pr;
    const oldCoords = OLD_SEED_COORDS[pr.id] || [];
    const isOldCoord =
      pr.location &&
      oldCoords.some(
        (oc) => Math.abs(pr.location!.lat - oc[0]) < 0.0001 && Math.abs(pr.location!.lng - oc[1]) < 0.0001
      );
    return {
      ...pr,
      image: !pr.image || pr.image.includes('unsplash.com') ? seed.image : pr.image,
      location:
        isOldCoord && pr.location && seed.location
          ? {
              ...pr.location,
              lat: seed.location.lat,
              lng: seed.location.lng,
              streetViewHeading: seed.location.streetViewHeading,
            }
          : pr.location,
    };
  });

  return { posts: nextPosts, projects: nextProjects };
}

function loadInitialData(): PersistedData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedData>;
      if (
        parsed &&
        parsed.currentUser &&
        Array.isArray(parsed.posts) &&
        Array.isArray(parsed.projects)
      ) {
        const migrated = migrateLocalPhotos(parsed.posts, parsed.projects);
        return {
          currentMunicipality: parsed.currentMunicipality || '長野県 小布施町',
          currentUser: {
            ...INITIAL_USER,
            ...parsed.currentUser,
            accountType: parsed.currentUser.accountType || 'individual',
            isVerified: parsed.currentUser.isVerified ?? true,
          },
          interestedRegions: Array.isArray(parsed.interestedRegions)
            ? parsed.interestedRegions
            : [],
          posts: migrated.posts,
          projects: migrated.projects,
          stamps: Array.isArray(parsed.stamps) ? parsed.stamps : [],
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : INITIAL_AUDIT_LOGS,
          spotReports: Array.isArray(parsed.spotReports) ? parsed.spotReports : [],
          userReports: Array.isArray(parsed.userReports) ? parsed.userReports : [],
          registeredAccounts: Array.isArray(parsed.registeredAccounts)
            ? parsed.registeredAccounts
            : [],
        };
      }
    }
  } catch {
    // Fallback to initial seed data
  }
  return {
    currentMunicipality: '長野県 小布施町',
    currentUser: INITIAL_USER,
    interestedRegions: [],
    posts: INITIAL_POSTS,
    projects: INITIAL_PROJECTS,
    stamps: [],
    auditLogs: INITIAL_AUDIT_LOGS,
    spotReports: [],
    userReports: [],
    registeredAccounts: [],
  };
}

function formatNowTimestamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

const EMPTY_STUDIO_SESSION: StudioSession = {
  generatedImageUrl: null,
  selectedMessageId: null,
  uiMessages: [],
};

export default function App() {
  const [initialData] = useState<PersistedData>(() => loadInitialData());

  // コア状態
  const [currentMunicipality, setCurrentMunicipality] = useState<string>(
    initialData.currentMunicipality
  );
  const [currentTab, setCurrentTab] = useState<TabName>('timeline');
  const [timelineViewMode, setTimelineViewMode] = useState<TimelineViewMode>('list');
  const [selectedMapPostId, setSelectedMapPostId] = useState<string | null>(null);
  const [timelineFilter, setTimelineFilter] = useState<TimelineFilter>('all');
  const [currentUser, setCurrentUser] = useState<UserProfile>(initialData.currentUser);
  const [interestedRegions, setInterestedRegions] = useState<string[]>(
    initialData.interestedRegions
  );
  const [posts, setPosts] = useState<Post[]>(initialData.posts);
  const [projects, setProjects] = useState<Project[]>(initialData.projects);
  const [stamps, setStamps] = useState<ArStamp[]>(initialData.stamps);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(initialData.auditLogs);
  const [spotReports, setSpotReports] = useState<SpotReport[]>(initialData.spotReports);
  const [userReports, setUserReports] = useState<UserReport[]>(initialData.userReports);
  const [registeredAccounts, setRegisteredAccounts] = useState<UserProfile[]>(
    initialData.registeredAccounts
  );

  // マイページ編集用ドラフト
  const [draftName, setDraftName] = useState<string>(initialData.currentUser.name);
  const [draftSkills, setDraftSkills] = useState<string>(initialData.currentUser.skills);
  const [editingBases, setEditingBases] = useState<string[]>([
    ...initialData.currentUser.bases,
  ]);

  // 新規投稿フォーム状態（ピンは任意）
  const [postType, setPostType] = useState<PostType>('future');
  const [baseImageDataUrl, setBaseImageDataUrl] = useState<string | null>(null);
  const [attachedPostAiImage, setAttachedPostAiImage] = useState<string | null>(null);
  const [aiQuickPrompt, setAiQuickPrompt] = useState<string>('');
  const [postTitle, setPostTitle] = useState<string>('');
  const [postDesc, setPostDesc] = useState<string>('');
  const [postSpotName, setPostSpotName] = useState<string>('');
  const [postSpotLat, setPostSpotLat] = useState<number | null>(null);
  const [postSpotLng, setPostSpotLng] = useState<number | null>(null);
  const [createDesignateAsCoop, setCreateDesignateAsCoop] = useState<boolean>(false);
  const [createOwnerConfirmed, setCreateOwnerConfirmed] = useState<boolean>(false);

  // AIスタジオセッション（新規投稿用 / コメント提案用）
  const [postStudio, setPostStudio] = useState<StudioSession>(EMPTY_STUDIO_SESSION);
  const [commentStudio, setCommentStudio] = useState<StudioSession>(EMPTY_STUDIO_SESSION);
  const [aiStudioOpen, setAiStudioOpen] = useState<boolean>(false);
  const [aiStudioContext, setAiStudioContext] = useState<AiStudioContext>('post');
  const [studioPromptText, setStudioPromptText] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  // 各種モーダル状態
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [registrationModalType, setRegistrationModalType] =
    useState<RegistrationAccountType | null>(null);
  const [notificationOpen, setNotificationOpen] = useState<boolean>(false);
  const [japanMapOpen, setJapanMapOpen] = useState<boolean>(false);
  const [baseModalOpen, setBaseModalOpen] = useState<boolean>(false);
  const [baseModalMode, setBaseModalMode] = useState<BaseModalMode>('mypage');
  const [baseModalTargetIndex, setBaseModalTargetIndex] = useState<number | null>(null);

  const [activeDetailPostId, setActiveDetailPostId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState<string>('');
  const [commentImage, setCommentImage] = useState<string | null>(null);

  const [activeBoardProjectId, setActiveBoardProjectId] = useState<string | null>(null);
  const [boardMessageText, setBoardMessageText] = useState<string>('');

  // 協力スポット指定・通報モーダル状態
  const [designateTargetPostId, setDesignateTargetPostId] = useState<string | null>(null);
  const [reportTargetPostId, setReportTargetPostId] = useState<string | null>(null);

  // AR/QR/スタンプ/Google APIキーモーダル状態
  const [activeArPostId, setActiveArPostId] = useState<string | null>(null);
  const [arAutoStartFromQr, setArAutoStartFromQr] = useState<boolean>(false);
  const [activeQrPostId, setActiveQrPostId] = useState<string | null>(null);
  const [profileModalTarget, setProfileModalTarget] = useState<ProfileTarget | null>(null);
  const [stampModalOpen, setStampModalOpen] = useState<boolean>(false);
  const [googleApiKey, setGoogleApiKeyState] = useState<string>(() => getGoogleMapsApiKey());
  const [apiKeyModalOpen, setApiKeyModalOpen] = useState<boolean>(false);

  // トースト通知
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  }, []);

  const { recordingId, toggleVoiceInput } = useVoiceInput(showToast);

  // アプリ更新・HMR時にも組み込みスポットの最新streetNodes・arStatusを即座に反映
  useEffect(() => {
    setPosts((prev) => {
      const { posts: migrated } = migrateLocalPhotos(prev, INITIAL_PROJECTS);
      const changed = migrated.some(
        (m, i) =>
          JSON.stringify(m.location?.streetNodes) !==
            JSON.stringify(prev[i]?.location?.streetNodes) ||
          m.arStatus?.designatedByUserId !== prev[i]?.arStatus?.designatedByUserId
      );
      return changed ? migrated : prev;
    });
  }, []);

  // ローカルストレージへの保存
  useEffect(() => {
    try {
      const payload: PersistedData = {
        currentMunicipality,
        currentUser,
        interestedRegions,
        posts,
        projects,
        stamps,
        auditLogs,
        spotReports,
        userReports,
        registeredAccounts,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Storage quota exceeded or disabled
    }
  }, [
    currentMunicipality,
    currentUser,
    interestedRegions,
    posts,
    projects,
    stamps,
    auditLogs,
    spotReports,
    userReports,
    registeredAccounts,
  ]);

  // QRコードURL（?arSpot=<postId>）からのディープリンク起動（即AR表示＆スタンプ自動押印）
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const arSpotId = params.get('arSpot');
    if (!arSpotId) return;
    const found = posts.find((p) => p.id === arSpotId);
    if (!found) return;
    if (found.arStatus?.isReportedHidden) {
      showToast('このスポットは通報により現在非表示となっています');
      return;
    }
    setCurrentMunicipality(found.municipality);
    setCurrentTab('timeline');
    setTimelineViewMode('map');
    setSelectedMapPostId(found.id);
    if (found.arStatus?.isCooperativeSpot) {
      setArAutoStartFromQr(true);
      setActiveArPostId(found.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSwitchTab = (tab: TabName) => {
    setCurrentTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // アカウント切替・新規登録反映
  const handleSwitchAccount = (user: UserProfile) => {
    setCurrentUser(user);
    setDraftName(user.name);
    setDraftSkills(user.skills);
    setEditingBases([...user.bases]);
    if (user.bases[0]) {
      setCurrentMunicipality(user.bases[0]);
    }
  };

  const handleCompleteRegistration = (user: UserProfile) => {
    setRegisteredAccounts((prev) => [user, ...prev.filter((a) => a.id !== user.id)]);
    handleSwitchAccount(user);
  };

  const handleUpdateSecurity = (patch: Partial<SecuritySettings>) => {
    setCurrentUser((prev) => {
      const nextSecurity: SecuritySettings = {
        twoFactorEnabled: prev.security?.twoFactorEnabled ?? false,
        loginAlertEnabled: prev.security?.loginAlertEnabled ?? true,
        ...prev.security,
        ...patch,
      };
      const updated = { ...prev, security: nextSecurity };
      setRegisteredAccounts((list) =>
        list.map((a) => (a.id === updated.id ? updated : a))
      );
      return updated;
    });
    if (typeof patch.twoFactorEnabled === 'boolean') {
      showToast(
        patch.twoFactorEnabled
          ? '二段階認証（2FA）を有効にしました'
          : '二段階認証（2FA）を無効にしました'
      );
    } else if (typeof patch.loginAlertEnabled === 'boolean') {
      showToast(
        patch.loginAlertEnabled
          ? '新端末ログイン通知をONにしました'
          : '新端末ログイン通知をOFFにしました'
      );
    }
  };

  const handleLogoutOtherSessions = () => {
    setCurrentUser((prev) => {
      const currentSession = (prev.security?.activeSessions || []).find((s) => s.current) || {
        id: 'sess_current',
        device: '現在のブラウザ（この端末）',
        location: prev.bases[0] || '日本',
        lastActive: '現在アクティブ',
        current: true,
      };
      const updated: UserProfile = {
        ...prev,
        security: {
          twoFactorEnabled: prev.security?.twoFactorEnabled ?? false,
          loginAlertEnabled: prev.security?.loginAlertEnabled ?? true,
          ...prev.security,
          activeSessions: [currentSession],
        },
      };
      setRegisteredAccounts((list) =>
        list.map((a) => (a.id === updated.id ? updated : a))
      );
      return updated;
    });
    showToast('この端末以外のすべてのセッションを強制ログアウトしました');
  };

  // お知らせ対象（昇格待ちの投稿 + 通報通知：管理者は全件のスポット通報＆ユーザー通報を確認可能）
  const isAdmin = currentUser.accountType === 'admin';
  const pendingPromotionPosts = posts.filter(
    (p) => p.authorId === currentUser.id && p.promotionStatus === 'pending_confirmation'
  );
  const mySpotReports = spotReports.filter((r) => r.targetUserId === currentUser.id);
  const visibleSpotReports = isAdmin ? spotReports : mySpotReports;
  const visibleUserReports = isAdmin ? userReports : [];
  const unreadSpotReportsCount = isAdmin
    ? spotReports.filter((r) => !r.readByAdmin).length
    : mySpotReports.filter((r) => !r.readByOwner).length;
  const unreadUserReportsCount = isAdmin
    ? userReports.filter((r) => !r.readByAdmin).length
    : 0;
  const totalNotificationCount =
    pendingPromotionPosts.length + unreadSpotReportsCount + unreadUserReportsCount;

  // 地域タブ操作
  const handleSelectRegion = (region: string) => {
    setCurrentMunicipality(region);
  };

  const handleRemoveInterestedRegion = (region: string) => {
    setInterestedRegions((prev) => prev.filter((r) => r !== region));
    if (currentMunicipality === region) {
      setCurrentMunicipality(currentUser.bases[0] || '長野県 小布施町');
    }
  };

  const handleSelectRegionFromJapanMap = (fullRegion: string) => {
    if (
      !currentUser.bases.includes(fullRegion) &&
      !interestedRegions.includes(fullRegion)
    ) {
      setInterestedRegions((prev) => [...prev, fullRegion]);
    }
    setCurrentMunicipality(fullRegion);
    setJapanMapOpen(false);
    handleSwitchTab('timeline');
  };

  const handleConfirmBaseModalRegion = (fullRegion: string) => {
    if (baseModalMode === 'mypage') {
      if (baseModalTargetIndex !== null) {
        setEditingBases((prev) => {
          const next = [...prev];
          next[baseModalTargetIndex] = fullRegion;
          return next;
        });
      }
    } else {
      if (
        !currentUser.bases.includes(fullRegion) &&
        !interestedRegions.includes(fullRegion)
      ) {
        setInterestedRegions((prev) => [...prev, fullRegion]);
      }
      setCurrentMunicipality(fullRegion);
    }
    setBaseModalOpen(false);
  };

  // 投稿リアクション（素敵！・参加する）
  const handleToggleLike = (postId: string) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const liked = !p.likedByMe;
        return {
          ...p,
          likedByMe: liked,
          likes: p.likes + (liked ? 1 : -1),
        };
      })
    );
  };

  const handleToggleSupport = (postId: string) => {
    let feedback = '';
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const exists = p.supporters.some((s) => s.id === currentUser.id);
        if (exists) {
          feedback = '参加を取り消しました';
          return {
            ...p,
            supporters: p.supporters.filter((s) => s.id !== currentUser.id),
          };
        }
        feedback = '「参加する」を押しました！';
        const nextSupporters = [
          ...p.supporters,
          {
            id: currentUser.id,
            name: currentUser.name,
            residence: currentUser.bases.join('・'),
            note: 'いっしょに活動したいです！',
          },
        ];
        const nextStatus =
          nextSupporters.length >= 3 && p.promotionStatus === 'none'
            ? 'pending_confirmation'
            : p.promotionStatus;
        return {
          ...p,
          supporters: nextSupporters,
          promotionStatus: nextStatus,
        };
      })
    );
    if (feedback) showToast(feedback);
  };

  // 未来キャンバス協力スポットの指定（自治体・企業・個人ユーザー全員が持ち主として指定可能）
  const handleRequestDesignateCoop = (post: Post) => {
    if (!post.location) {
      showToast('協力スポットに指定するには地図ピンの設定が必要です');
      return;
    }
    if (post.arStatus?.isReportedHidden) {
      showToast('通報により非表示となっているスポットは指定できません');
      return;
    }
    setDesignateTargetPostId(post.id);
  };

  const handleConfirmDesignateCoop = (postId: string, viewpointNote: string) => {
    const target = posts.find((p) => p.id === postId);
    if (!target) return;

    const orgName = currentUser.organizationInfo?.orgName || currentUser.name;
    const nowStr = formatNowTimestamp();
    const todayDate = nowStr.split(' ')[0];

    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        return {
          ...p,
          arStatus: {
            isCooperativeSpot: true,
            designatedByUserId: currentUser.id,
            designatedByOrg: orgName,
            designatedByAccountType: currentUser.accountType,
            ownerDeclaration: true,
            designatedAt: todayDate,
            publicPeriod: p.arStatus?.publicPeriod || '通年公開',
            viewpointNote:
              viewpointNote ||
              p.arStatus?.viewpointNote ||
              '公道・歩道上の安全な場所から周囲を確認してご覧ください',
            isReportedHidden: false,
            reports: p.arStatus?.reports || [],
          },
        };
      })
    );

    const newLog: AuditLogEntry = {
      id: `log_${Date.now()}`,
      actorName: currentUser.name,
      actorOrg: orgName,
      action: 'designate',
      postId: target.id,
      postTitle: target.title,
      detail: '所有者確認のうえ「未来キャンバス協力スポット」に指定（QR・AR公開）',
      timestamp: nowStr,
    };
    setAuditLogs((prev) => [newLog, ...prev]);
    setDesignateTargetPostId(null);
    showToast('✨ 未来キャンバス協力スポットに指定しました（QR・AR公開）');
  };

  // 協力スポット指定の解除（指定者本人または管轄自治体管理者）
  const handleRevokeCoop = (postId: string) => {
    const target = posts.find((p) => p.id === postId);
    if (!target) return;

    const isOwner = target.arStatus?.designatedByUserId === currentUser.id;
    const isManagedAdmin =
      currentUser.accountType === 'municipality' &&
      currentUser.isVerified &&
      currentUser.organizationInfo?.managedMunicipality === target.municipality;

    if (!isOwner && !isManagedAdmin) {
      showToast('指定したユーザー本人または管轄自治体アカウントのみ解除できます');
      return;
    }

    const orgName = currentUser.organizationInfo?.orgName || currentUser.name;
    const nowStr = formatNowTimestamp();

    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        return {
          ...p,
          arStatus: {
            ...p.arStatus,
            isCooperativeSpot: false,
          },
        };
      })
    );

    setAuditLogs((prev) => [
      {
        id: `log_${Date.now()}`,
        actorName: currentUser.name,
        actorOrg: orgName,
        action: 'revoke',
        postId: target.id,
        postTitle: target.title,
        detail: '協力スポット指定を解除し現地AR公開を停止',
        timestamp: nowStr,
      },
      ...prev,
    ]);

    showToast('協力スポットの指定を解除しました');
  };

  // 協力スポットの通報（指定ユーザーへ通知＋地図・ストリートビュー・投稿のピンを非表示）
  const handleReportCooperativeSpot = (postId: string, comment: string) => {
    const target = posts.find((p) => p.id === postId);
    if (!target) return;

    const nowStr = formatNowTimestamp();
    const targetUserId = target.arStatus?.designatedByUserId || target.authorId;
    const targetUserName = target.arStatus?.designatedByOrg || target.authorName;

    const report: SpotReport = {
      id: `rep_${Date.now()}`,
      postId: target.id,
      postTitle: target.title,
      spotName: target.location?.spotName || target.title,
      municipality: target.municipality,
      reporterId: currentUser.id,
      reporterName: currentUser.name,
      targetUserId,
      targetUserName,
      comment,
      createdAt: nowStr,
      readByOwner: false,
      readByAdmin: false,
    };

    setSpotReports((prev) => [report, ...prev]);

    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        return {
          ...p,
          arStatus: {
            ...p.arStatus,
            isCooperativeSpot: false,
            isReportedHidden: true,
            reports: [report, ...(p.arStatus?.reports || [])],
          },
        };
      })
    );

    setAuditLogs((prev) => [
      {
        id: `log_${Date.now()}`,
        actorName: currentUser.name,
        actorOrg: currentUser.organizationInfo?.orgName || currentUser.name,
        action: 'report',
        postId: target.id,
        postTitle: target.title,
        detail: `通報を受理（ピン非表示化）：${comment}`,
        timestamp: nowStr,
      },
      ...prev,
    ]);

    // 該当スポットのモーダル・選択を閉じる
    setReportTargetPostId(null);
    if (activeQrPostId === postId) setActiveQrPostId(null);
    if (activeArPostId === postId) setActiveArPostId(null);
    if (selectedMapPostId === postId) setSelectedMapPostId(null);

    showToast('通報を送信しました。指定ユーザーへ通知され、このピンは非表示になります');
  };

  const handleMarkReportRead = (reportId: string) => {
    setSpotReports((prev) =>
      prev.map((r) =>
        r.id === reportId
          ? isAdmin
            ? { ...r, readByAdmin: true }
            : { ...r, readByOwner: true }
          : r
      )
    );
  };

  // ユーザー通報（他ユーザープロフィールから通報→管理画面＆管理者通知へ反映）
  const handleReportUser = (payload: {
    targetUserId: string;
    targetUserName: string;
    comment: string;
  }) => {
    const newReport: UserReport = {
      id: `urep_${Date.now()}`,
      targetUserId: payload.targetUserId,
      targetUserName: payload.targetUserName,
      reporterId: currentUser.id,
      reporterName: currentUser.name,
      comment: payload.comment,
      createdAt: formatNowTimestamp(),
      readByAdmin: false,
    };
    setUserReports((prev) => [newReport, ...prev]);
    showToast(`${payload.targetUserName} さんに関する通報を運営管理者へ送信しました`);
  };

  const handleMarkUserReportRead = (reportId: string) => {
    setUserReports((prev) =>
      prev.map((r) => (r.id === reportId ? { ...r, readByAdmin: true } : r))
    );
  };

  // 推奨ビューポイント＆公開期間の更新（指定者本人または管轄自治体管理者）
  const handleUpdateViewpoint = (
    postId: string,
    updates: { lat: number; lng: number; viewpointNote: string; publicPeriod: string }
  ) => {
    const target = posts.find((p) => p.id === postId);
    if (!target) return;
    const isOwner = target.arStatus?.designatedByUserId === currentUser.id;
    const isManagedAdmin =
      currentUser.accountType === 'municipality' &&
      currentUser.organizationInfo?.managedMunicipality === target.municipality;
    if (!isOwner && !isManagedAdmin) {
      showToast('指定者本人または管轄自治体アカウントのみ更新できます');
      return;
    }

    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        return {
          ...p,
          location: {
            ...p.location,
            lat: updates.lat,
            lng: updates.lng,
            spotName: p.location?.spotName || p.title.slice(0, 18),
            streetViewHeading: p.location?.streetViewHeading ?? 120,
          },
          arStatus: {
            ...p.arStatus,
            isCooperativeSpot: Boolean(p.arStatus?.isCooperativeSpot),
            designatedByUserId: p.arStatus?.designatedByUserId || currentUser.id,
            designatedByOrg:
              p.arStatus?.designatedByOrg || currentUser.organizationInfo?.orgName || currentUser.name,
            designatedAt: p.arStatus?.designatedAt || formatNowTimestamp().split(' ')[0],
            publicPeriod: updates.publicPeriod,
            viewpointNote: updates.viewpointNote,
          },
        };
      })
    );

    setAuditLogs((prev) => [
      {
        id: `log_${Date.now()}`,
        actorName: currentUser.name,
        actorOrg: currentUser.organizationInfo?.orgName || currentUser.name,
        action: 'update_viewpoint',
        postId: target.id,
        postTitle: target.title,
        detail: `公道ビューポイント（${updates.lat.toFixed(4)}, ${updates.lng.toFixed(4)}）・公開期間「${updates.publicPeriod}」を更新`,
        timestamp: formatNowTimestamp(),
      },
      ...prev,
    ]);
    showToast('ビューポイントと公開期間を更新しました');
  };

  // 企業ユーザー：プロジェクト協賛表明
  const handleSponsorPost = (postId: string) => {
    if (currentUser.accountType !== 'corporate' || !currentUser.isVerified) {
      showToast('企業公式アカウントでログインすると協賛表明できます');
      return;
    }
    const orgName = currentUser.organizationInfo?.orgName || currentUser.name;
    let added = false;
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const currentSponsors = p.sponsors || [];
        const exists = currentSponsors.some((s) => s.corpUserId === currentUser.id);
        if (exists) {
          return {
            ...p,
            sponsors: currentSponsors.filter((s) => s.corpUserId !== currentUser.id),
          };
        }
        added = true;
        return {
          ...p,
          sponsors: [...currentSponsors, { corpUserId: currentUser.id, orgName }],
        };
      })
    );
    showToast(added ? `${orgName} として協賛・連携を表明しました！` : '協賛表明を取り消しました');
  };

  // 企業ユーザー：担当者アクセス権限の停止・再有効化
  const handleToggleStaffActive = (staffId: string) => {
    setCurrentUser((prev) => {
      if (!prev.organizationInfo?.staffMembers) return prev;
      return {
        ...prev,
        organizationInfo: {
          ...prev.organizationInfo,
          staffMembers: prev.organizationInfo.staffMembers.map((st) =>
            st.id === staffId ? { ...st, active: !st.active } : st
          ),
        },
      };
    });
    showToast('担当者のアクセス権限を更新しました');
  };

  // QRコード読み込みからAR映像を起動（自動でスタンプ押印）
  const handleScanQrToAr = (post: Post) => {
    if (!post.arStatus?.isCooperativeSpot || post.arStatus?.isReportedHidden) {
      showToast('このスポットでは現在AR映像を表示できません');
      return;
    }
    setActiveQrPostId(null);
    setArAutoStartFromQr(true);
    setActiveArPostId(post.id);
  };

  // 未来応援スタンプ獲得（AR映像表示時に自動押印）
  const handleEarnStamp = useCallback(
    (post: Post) => {
      let earned = false;
      setStamps((prev) => {
        if (prev.some((s) => s.postId === post.id)) return prev;
        earned = true;
        return [
          {
            postId: post.id,
            spotName: post.location?.spotName || post.title,
            postTitle: post.title,
            municipality: post.municipality,
            stampedAt: formatNowTimestamp(),
          },
          ...prev,
        ];
      });
      if (earned) {
        showToast('🎫 AR映像を表示しました！スタンプ帳にスタンプが押されました');
      }
    },
    [showToast]
  );

  // プロジェクト昇格確認への応答
  const handleRespondToPromotion = (postId: string, isApproved: boolean) => {
    const targetPost = posts.find((p) => p.id === postId);
    if (!targetPost) return;

    if (isApproved) {
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, promotionStatus: 'approved' } : p))
      );
      const members = [
        { name: targetPost.authorName, residence: targetPost.authorResidence },
        ...targetPost.supporters.map((s) => ({
          name: s.name,
          residence: s.residence,
        })),
      ];
      const newProject: Project = {
        id: `proj_${Date.now()}`,
        sourcePostId: targetPost.id,
        municipality: targetPost.municipality,
        title: targetPost.title,
        description: targetPost.description,
        image:
          targetPost.afterImage ||
          targetPost.beforeImage ||
          '/images/spots/obuse-bench.jpg',
        members,
        messages: [
          {
            sender: currentUser.name,
            residence: currentUser.bases.join('・'),
            text: 'みなさん参加ありがとうございます！まずはできることから相談しましょう。',
            time: 'たった今',
          },
        ],
        location: targetPost.arStatus?.isReportedHidden ? undefined : targetPost.location,
      };
      setProjects((prev) => [newProject, ...prev]);
      setNotificationOpen(false);
      handleSwitchTab('projects');
      showToast('活動グループと相談掲示板を開設しました！');
    } else {
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, promotionStatus: 'declined' } : p))
      );
      setNotificationOpen(false);
      showToast('そのままタイムラインで交流を続けます');
    }
  };

  // 対話型AIスタジオ呼び出し
  const runAiStudioGeneration = async (
    context: AiStudioContext,
    promptToSend: string
  ) => {
    const trimmed = promptToSend.trim();
    if (!trimmed) {
      showToast('要望を入力してください');
      return;
    }
    if (isGenerating) return;

    const currentSession = context === 'post' ? postStudio : commentStudio;
    const setSession = context === 'post' ? setPostStudio : setCommentStudio;

    const userMsgId = `msg_${Date.now()}_u`;
    const historyForApi = currentSession.uiMessages
      .filter((m) => !m.isError)
      .map((m) => ({ sender: m.sender, text: m.text }));

    setSession((prev) => ({
      ...prev,
      uiMessages: [
        ...prev.uiMessages,
        { id: userMsgId, sender: 'user', text: trimmed },
      ],
    }));
    setStudioPromptText('');
    setIsGenerating(true);

    let referenceUrl: string | null = null;
    if (context === 'post') {
      referenceUrl = baseImageDataUrl;
    } else if (activeDetailPostId) {
      const targetPost = posts.find((p) => p.id === activeDetailPostId);
      if (targetPost) {
        referenceUrl = targetPost.beforeImage || targetPost.afterImage;
      }
    }

    try {
      const res = await fetch('/api/studio/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          municipality: currentMunicipality,
          history: historyForApi,
          referenceImageUrl: referenceUrl,
          context,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        text?: string;
        imageUrl?: string;
        error?: string;
      };

      if (!res.ok || !data.imageUrl) {
        const errMsg =
          data.error ||
          '未来図の作成に失敗しました。時間をおいてもう一度お試しください。';
        setSession((prev) => ({
          ...prev,
          uiMessages: [
            ...prev.uiMessages,
            {
              id: `msg_${Date.now()}_err`,
              sender: 'ai',
              text: errMsg,
              isError: true,
            },
          ],
        }));
        return;
      }

      const aiMsgId = `msg_${Date.now()}_ai`;
      setSession((prev) => ({
        generatedImageUrl: data.imageUrl!,
        selectedMessageId: aiMsgId,
        uiMessages: [
          ...prev.uiMessages,
          {
            id: aiMsgId,
            sender: 'ai',
            text:
              data.text ||
              'ご希望に合わせて未来の風景を描きました。修正したい点があれば続けてお話しください。',
            imageUrl: data.imageUrl!,
          },
        ],
      }));
    } catch {
      setSession((prev) => ({
        ...prev,
        uiMessages: [
          ...prev.uiMessages,
          {
            id: `msg_${Date.now()}_err`,
            sender: 'ai',
            text: 'サーバーと通信できませんでした。ネットワーク接続をご確認のうえ、もう一度お試しください。',
            isError: true,
          },
        ],
      }));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleOpenAiStudio = (context: AiStudioContext) => {
    setAiStudioContext(context);
    setStudioPromptText('');
    setAiStudioOpen(true);
  };

  const handleStartPostAiFromQuickPrompt = () => {
    const initial = aiQuickPrompt.trim();
    setAiQuickPrompt('');
    setAiStudioContext('post');
    setStudioPromptText('');
    setAiStudioOpen(true);
    if (initial) {
      void runAiStudioGeneration('post', initial);
    }
  };

  const handleSelectStudioMessageImage = (msgId: string) => {
    const setSession = aiStudioContext === 'post' ? setPostStudio : setCommentStudio;
    setSession((prev) => {
      const target = prev.uiMessages.find((m) => m.id === msgId && m.imageUrl);
      if (!target || !target.imageUrl) return prev;
      return {
        ...prev,
        selectedMessageId: msgId,
        generatedImageUrl: target.imageUrl,
      };
    });
  };

  const handleConfirmStudioImage = () => {
    if (aiStudioContext === 'post') {
      if (!postStudio.generatedImageUrl) return;
      setAttachedPostAiImage(postStudio.generatedImageUrl);
      setAiStudioOpen(false);
      showToast('画像を投稿フォームに添付しました');
    } else {
      if (!commentStudio.generatedImageUrl) return;
      setCommentImage(commentStudio.generatedImageUrl);
      setAiStudioOpen(false);
      showToast('画像をコメント欄に添付しました');
    }
  };

  // 投稿位置情報の取得・設定
  const handleSetSpotPin = (lat: number, lng: number, suggestedName?: string) => {
    setPostSpotLat(lat);
    setPostSpotLng(lng);
    if (suggestedName) {
      setPostSpotName(suggestedName);
    }
  };

  const handleClearSpotPin = () => {
    setPostSpotLat(null);
    setPostSpotLng(null);
    setPostSpotName('');
  };

  const handleDetectCurrentLocation = () => {
    const fallback = MUNICIPALITY_COORDS[currentMunicipality] || { lat: 36.6952, lng: 138.3195 };
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setPostSpotLat(pos.coords.latitude);
          setPostSpotLng(pos.coords.longitude);
          if (!postSpotName.trim()) {
            setPostSpotName(`${currentMunicipality} 現在地付近`);
          }
          showToast('現在地にピンを設定しました');
        },
        () => {
          setPostSpotLat(fallback.lat);
          setPostSpotLng(fallback.lng);
          if (!postSpotName.trim()) {
            setPostSpotName(`${currentMunicipality} 中心付近`);
          }
          showToast(`${currentMunicipality} 中心付近にピンを設定しました`);
        },
        { timeout: 3000 }
      );
    } else {
      setPostSpotLat(fallback.lat);
      setPostSpotLng(fallback.lng);
      if (!postSpotName.trim()) {
        setPostSpotName(`${currentMunicipality} 中心付近`);
      }
      showToast(`${currentMunicipality} 中心付近にピンを設定しました`);
    }
  };

  // 新規投稿の公開（ピン指定は任意）
  const handlePublishPost = () => {
    const trimmedTitle = postTitle.trim();
    if (!trimmedTitle) {
      showToast('タイトルを入力してください');
      return;
    }

    const hasPin = postSpotLat !== null && postSpotLng !== null;
    if (hasPin && createDesignateAsCoop && !createOwnerConfirmed) {
      showToast('協力スポットに指定するには、持ち主であることの確認チェックが必要です');
      return;
    }

    const nowStr = formatNowTimestamp();
    const todayDate = nowStr.split(' ')[0];
    const orgName = currentUser.organizationInfo?.orgName || currentUser.name;
    const shouldCoop = hasPin && createDesignateAsCoop && createOwnerConfirmed;

    const newPost: Post = {
      id: `p_${Date.now()}`,
      municipality: currentMunicipality,
      type: postType,
      authorId: currentUser.id,
      authorName: currentUser.name,
      authorResidence: currentUser.bases.join('・'),
      title: trimmedTitle,
      description: postDesc.trim() || 'みんなで素敵な地域にしていきましょう！',
      beforeImage: baseImageDataUrl,
      afterImage: attachedPostAiImage,
      likes: 1,
      likedByMe: true,
      supporters: [],
      promotionStatus: 'none',
      comments: [],
      createdAt: 'たった今',
      location: hasPin
        ? {
            lat: postSpotLat!,
            lng: postSpotLng!,
            spotName: postSpotName.trim() || `${currentMunicipality} の指定スポット`,
            streetViewHeading: 120,
          }
        : undefined,
      arStatus: shouldCoop
        ? {
            isCooperativeSpot: true,
            designatedByUserId: currentUser.id,
            designatedByOrg: orgName,
            designatedByAccountType: currentUser.accountType,
            ownerDeclaration: true,
            designatedAt: todayDate,
            publicPeriod: '通年公開',
            viewpointNote: '公道・歩道上の安全な場所から周囲を確認してご覧ください',
          }
        : {
            isCooperativeSpot: false,
          },
    };

    setPosts((prev) => [newPost, ...prev]);
    setPostTitle('');
    setPostDesc('');
    setPostSpotName('');
    setPostSpotLat(null);
    setPostSpotLng(null);
    setCreateDesignateAsCoop(false);
    setCreateOwnerConfirmed(false);
    setAiQuickPrompt('');
    setBaseImageDataUrl(null);
    setAttachedPostAiImage(null);
    setPostStudio(EMPTY_STUDIO_SESSION);

    handleSwitchTab('timeline');
    showToast(
      shouldCoop
        ? '投稿し、未来キャンバス協力スポットに指定しました！'
        : hasPin
          ? '投稿しました！地図ピンにも表示されます'
          : '投稿しました！（場所ピンなし）'
    );
  };

  // モーダル対象データ
  const activeDetailPost = posts.find((p) => p.id === activeDetailPostId) || null;
  const activeArPost = posts.find((p) => p.id === activeArPostId) || null;
  const activeQrPost = posts.find((p) => p.id === activeQrPostId) || null;
  const designateTargetPost = posts.find((p) => p.id === designateTargetPostId) || null;
  const reportTargetPost = posts.find((p) => p.id === reportTargetPostId) || null;

  const handleOpenDetail = (postId: string) => {
    setActiveDetailPostId(postId);
    setCommentText('');
    setCommentImage(null);
    setCommentStudio(EMPTY_STUDIO_SESSION);
  };

  const handleSubmitComment = () => {
    if (!activeDetailPostId) return;
    const text = commentText.trim();
    if (!text && !commentImage) {
      showToast('コメントまたは画像を入力してください');
      return;
    }

    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== activeDetailPostId) return p;
        return {
          ...p,
          comments: [
            ...p.comments,
            {
              id: `c_${Date.now()}`,
              authorName: currentUser.name,
              authorResidence: currentUser.bases.join('・'),
              text,
              image: commentImage,
              createdAt: 'たった今',
            },
          ],
        };
      })
    );

    setCommentText('');
    setCommentImage(null);
    setCommentStudio(EMPTY_STUDIO_SESSION);
    showToast('コメントを送信しました');
  };

  // 相談掲示板メッセージ送信
  const activeBoardProject =
    projects.find((p) => p.id === activeBoardProjectId) || null;

  const handleSubmitBoardMessage = () => {
    if (!activeBoardProjectId) return;
    const text = boardMessageText.trim();
    if (!text) return;

    setProjects((prev) =>
      prev.map((proj) => {
        if (proj.id !== activeBoardProjectId) return proj;
        return {
          ...proj,
          messages: [
            ...proj.messages,
            {
              sender: currentUser.name,
              residence: currentUser.bases.join('・'),
              text,
              time: 'たった今',
            },
          ],
        };
      })
    );
    setBoardMessageText('');
  };

  // マイページ保存
  const handleSaveProfile = () => {
    const trimmedName = draftName.trim();
    const validBases = Array.from(
      new Set(editingBases.filter((b) => b && b.trim() !== ''))
    );
    if (!trimmedName) {
      showToast('ニックネームを入力してください');
      return;
    }
    if (validBases.length === 0) {
      showToast('拠点を1つ以上選択してください');
      return;
    }

    const updatedUser: UserProfile = {
      ...currentUser,
      name: trimmedName,
      bases: validBases,
      skills: draftSkills.trim(),
    };
    setCurrentUser(updatedUser);
    setEditingBases([...validBases]);

    if (
      !validBases.includes(currentMunicipality) &&
      !interestedRegions.includes(currentMunicipality)
    ) {
      setCurrentMunicipality(validBases[0]);
    }
    showToast('保存しました');
  };

  // プロフィール画像変更
  const handleChangeAvatar = (avatarDataUrl: string | null) => {
    setCurrentUser((prev) => ({
      ...prev,
      avatarImage: avatarDataUrl,
    }));
    showToast(avatarDataUrl ? 'プロフィール画像を変更しました' : 'プロフィール画像を元に戻しました');
  };

  // AIスタジオ用の参照画像情報
  let studioRefImage: string | null = null;
  let studioRefCaption = '';
  if (aiStudioContext === 'post' && baseImageDataUrl) {
    studioRefImage = baseImageDataUrl;
    studioRefCaption = 'この現在の写真をもとに未来図を描きます';
  } else if (aiStudioContext === 'comment' && activeDetailPost) {
    const ref = activeDetailPost.beforeImage || activeDetailPost.afterImage;
    if (ref) {
      studioRefImage = ref;
      studioRefCaption = `投稿「${activeDetailPost.title}」の画像をもとに提案を描きます`;
    }
  }

  return (
    <div className="min-h-screen flex flex-col pb-24 md:pb-6 overflow-x-hidden">
      <Header
        currentTab={currentTab}
        currentMunicipality={currentMunicipality}
        currentUser={currentUser}
        projectCount={projects.length}
        pendingNotificationCount={totalNotificationCount}
        onSwitchTab={handleSwitchTab}
        onOpenJapanMap={() => setJapanMapOpen(true)}
        onOpenNotifications={() => setNotificationOpen(true)}
        onOpenAuthModal={() => setAuthModalOpen(true)}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto bg-white sm:border-x border-stone-200">
        {currentTab === 'timeline' && (
          <TimelineView
            currentUser={currentUser}
            currentMunicipality={currentMunicipality}
            interestedRegions={interestedRegions}
            timelineFilter={timelineFilter}
            viewMode={timelineViewMode}
            selectedMapPostId={selectedMapPostId}
            googleApiKey={googleApiKey}
            posts={posts}
            projects={projects}
            stamps={stamps}
            onChangeViewMode={setTimelineViewMode}
            onFocusPostOnMap={(postId) => {
              setSelectedMapPostId(postId);
              setTimelineViewMode('map');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSelectRegion={handleSelectRegion}
            onRemoveInterestedRegion={handleRemoveInterestedRegion}
            onOpenInterestModal={() => {
              setBaseModalMode('interest');
              setBaseModalTargetIndex(null);
              setBaseModalOpen(true);
            }}
            onSetFilter={setTimelineFilter}
            onToggleLike={handleToggleLike}
            onToggleSupport={handleToggleSupport}
            onOpenDetail={handleOpenDetail}
            onOpenQrModal={(post) => setActiveQrPostId(post.id)}
            onOpenStampModal={() => setStampModalOpen(true)}
            onOpenProjectBoard={(id) => {
              setActiveBoardProjectId(id);
              setBoardMessageText('');
            }}
            onOpenApiKeyModal={() => setApiKeyModalOpen(true)}
            onRequestDesignateCoop={handleRequestDesignateCoop}
            onRevokeCoop={handleRevokeCoop}
            onOpenReportModal={(post) => setReportTargetPostId(post.id)}
            onUpdateViewpoint={handleUpdateViewpoint}
            onSponsorPost={handleSponsorPost}
            onGoCreate={() => handleSwitchTab('create')}
            onOpenUserProfile={(target) => setProfileModalTarget(target)}
          />
        )}

        {currentTab === 'create' && (
          <CreateView
            currentMunicipality={currentMunicipality}
            postType={postType}
            baseImageDataUrl={baseImageDataUrl}
            generatedImageUrl={attachedPostAiImage}
            aiQuickPrompt={aiQuickPrompt}
            title={postTitle}
            description={postDesc}
            spotName={postSpotName}
            spotLat={postSpotLat}
            spotLng={postSpotLng}
            designateAsCoop={createDesignateAsCoop}
            ownerConfirmed={createOwnerConfirmed}
            recordingId={recordingId}
            onSelectPostType={setPostType}
            onUploadBaseImage={setBaseImageDataUrl}
            onClearBaseImage={() => setBaseImageDataUrl(null)}
            onClearGeneratedImage={() => {
              setAttachedPostAiImage(null);
              setPostStudio((prev) => ({
                ...prev,
                generatedImageUrl: null,
                selectedMessageId: null,
              }));
            }}
            onChangeAiQuickPrompt={setAiQuickPrompt}
            onChangeTitle={setPostTitle}
            onChangeDescription={setPostDesc}
            onChangeSpotName={setPostSpotName}
            onSetSpotPin={handleSetSpotPin}
            onClearSpotPin={handleClearSpotPin}
            onChangeDesignateAsCoop={setCreateDesignateAsCoop}
            onChangeOwnerConfirmed={setCreateOwnerConfirmed}
            onDetectCurrentLocation={handleDetectCurrentLocation}
            onOpenAiStudio={() => handleOpenAiStudio('post')}
            onStartAiFromQuickPrompt={handleStartPostAiFromQuickPrompt}
            onToggleVoice={toggleVoiceInput}
            onPublish={handlePublishPost}
          />
        )}

        {currentTab === 'projects' && (
          <ProjectsView
            projects={projects}
            posts={posts}
            onOpenBoard={(id) => {
              setActiveBoardProjectId(id);
              setBoardMessageText('');
            }}
          />
        )}

        {currentTab === 'mypage' && (
          <MyPageView
            currentUser={currentUser}
            draftName={draftName}
            draftSkills={draftSkills}
            editingBases={editingBases}
            recordingId={recordingId}
            posts={posts}
            stamps={stamps}
            auditLogs={auditLogs}
            spotReports={spotReports}
            userReports={userReports}
            onChangeDraftName={setDraftName}
            onChangeDraftSkills={setDraftSkills}
            onOpenBaseSelect={(idx) => {
              setBaseModalMode('mypage');
              setBaseModalTargetIndex(idx);
              setBaseModalOpen(true);
            }}
            onAddBaseSlot={() => {
              const newIndex = editingBases.length;
              setEditingBases((prev) => [...prev, '']);
              setBaseModalMode('mypage');
              setBaseModalTargetIndex(newIndex);
              setBaseModalOpen(true);
            }}
            onRemoveBaseSlot={(idx) =>
              setEditingBases((prev) => prev.filter((_, i) => i !== idx))
            }
            onToggleVoice={toggleVoiceInput}
            onSaveProfile={handleSaveProfile}
            onChangeAvatar={handleChangeAvatar}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onOpenStampModal={() => setStampModalOpen(true)}
            onRequestDesignateCoop={handleRequestDesignateCoop}
            onRevokeCoop={handleRevokeCoop}
            onOpenQrModal={(post) => setActiveQrPostId(post.id)}
            onToggleStaffActive={handleToggleStaffActive}
            onMarkUserReportRead={handleMarkUserReportRead}
            onMarkSpotReportRead={handleMarkReportRead}
            onOpenRegistration={(type) => setRegistrationModalType(type)}
            onUpdateSecurity={handleUpdateSecurity}
            onLogoutOtherSessions={handleLogoutOtherSessions}
          />
        )}
      </main>

      {/* モーダル群 */}
      <AuthModal
        isOpen={authModalOpen}
        currentUser={currentUser}
        registeredAccounts={registeredAccounts}
        onClose={() => setAuthModalOpen(false)}
        onSwitchAccount={handleSwitchAccount}
        onOpenRegistration={(type) => setRegistrationModalType(type)}
        onShowToast={showToast}
      />

      <AccountRegistrationModal
        accountType={registrationModalType}
        currentMunicipality={currentMunicipality}
        onClose={() => setRegistrationModalType(null)}
        onSwitchType={(type) => setRegistrationModalType(type)}
        onCompleteRegistration={handleCompleteRegistration}
        onShowToast={showToast}
      />

      <NotificationModal
        isOpen={notificationOpen}
        isAdmin={isAdmin}
        pendingPosts={pendingPromotionPosts}
        spotReports={visibleSpotReports}
        userReports={visibleUserReports}
        onClose={() => setNotificationOpen(false)}
        onRespond={handleRespondToPromotion}
        onMarkReportRead={handleMarkReportRead}
        onMarkUserReportRead={handleMarkUserReportRead}
        onOpenAdminPanel={() => handleSwitchTab('mypage')}
      />

      <DetailModal
        post={activeDetailPost}
        currentUserId={currentUser.id}
        currentUserAvatar={currentUser.avatarImage}
        commentText={commentText}
        commentImage={commentImage}
        recordingId={recordingId}
        onClose={() => setActiveDetailPostId(null)}
        onChangeCommentText={setCommentText}
        onSetCommentImage={setCommentImage}
        onOpenCommentAiStudio={() => handleOpenAiStudio('comment')}
        onToggleVoice={toggleVoiceInput}
        onToggleLike={handleToggleLike}
        onToggleSupport={handleToggleSupport}
        onOpenQrModal={(post) => setActiveQrPostId(post.id)}
        onOpenReportModal={(post) => setReportTargetPostId(post.id)}
        onOpenUserProfile={(target) => setProfileModalTarget(target)}
        onSubmitComment={handleSubmitComment}
      />

      <ProjectBoardModal
        project={activeBoardProject}
        messageText={boardMessageText}
        recordingId={recordingId}
        onClose={() => setActiveBoardProjectId(null)}
        onChangeMessage={setBoardMessageText}
        onToggleVoice={toggleVoiceInput}
        onSubmitMessage={handleSubmitBoardMessage}
      />

      <BaseSelectModal
        isOpen={baseModalOpen}
        posts={posts}
        onClose={() => setBaseModalOpen(false)}
        onSelectRegion={handleConfirmBaseModalRegion}
      />

      <JapanMapModal
        isOpen={japanMapOpen}
        posts={posts}
        onClose={() => setJapanMapOpen(false)}
        onSelectRegion={handleSelectRegionFromJapanMap}
      />

      <AiStudioModal
        isOpen={aiStudioOpen}
        context={aiStudioContext}
        session={aiStudioContext === 'post' ? postStudio : commentStudio}
        isGenerating={isGenerating}
        promptText={studioPromptText}
        referenceImageUrl={studioRefImage}
        referenceCaption={studioRefCaption}
        recordingId={recordingId}
        onChangePrompt={setStudioPromptText}
        onSubmitPrompt={() =>
          void runAiStudioGeneration(aiStudioContext, studioPromptText)
        }
        onSelectMessageImage={handleSelectStudioMessageImage}
        onConfirmImage={handleConfirmStudioImage}
        onClose={() => setAiStudioOpen(false)}
        onToggleVoice={toggleVoiceInput}
      />

      <CoopDesignateModal
        post={designateTargetPost}
        currentUser={currentUser}
        onClose={() => setDesignateTargetPostId(null)}
        onConfirm={handleConfirmDesignateCoop}
      />

      <SpotReportModal
        post={reportTargetPost}
        onClose={() => setReportTargetPostId(null)}
        onSubmitReport={handleReportCooperativeSpot}
      />

      <ArCameraModal
        post={activeArPost}
        allPosts={posts}
        projects={projects}
        stamps={stamps}
        autoStartFromQr={arAutoStartFromQr}
        onClose={() => {
          setActiveArPostId(null);
          setArAutoStartFromQr(false);
        }}
        onOpenDetail={handleOpenDetail}
        onEarnStamp={handleEarnStamp}
        onOpenStampModal={() => setStampModalOpen(true)}
        onShowToast={showToast}
      />

      <QrCodeModal
        post={activeQrPost}
        onClose={() => setActiveQrPostId(null)}
        onScanQrToAr={handleScanQrToAr}
        onShowToast={showToast}
      />

      <StampCardModal
        isOpen={stampModalOpen}
        stamps={stamps}
        onClose={() => setStampModalOpen(false)}
      />

      <UserProfileModal
        target={profileModalTarget}
        currentUser={currentUser}
        posts={posts}
        onClose={() => setProfileModalTarget(null)}
        onEditOwnProfile={() => handleSwitchTab('mypage')}
        onOpenPostDetail={handleOpenDetail}
        onReportUser={handleReportUser}
      />

      <GoogleMapsApiKeyModal
        isOpen={apiKeyModalOpen}
        currentKey={googleApiKey}
        onClose={() => setApiKeyModalOpen(false)}
        onSaveKey={(key) => {
          setGoogleMapsApiKey(key);
          setGoogleApiKeyState(key);
          showToast(
            key
              ? 'Google Maps APIキーを保存しました（Googleマップ・ストリートビューに接続します）'
              : 'Google Maps APIキーを解除しました（モダン3D地図＋実写パノラマで表示します）'
          );
        }}
      />

      {/* トースト通知 */}
      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[80]">
          <div className="bg-stone-900 text-white px-6 py-3.5 rounded-2xl shadow-xl font-bold text-base flex items-center gap-2.5">
            <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}
    </div>
  );
}
