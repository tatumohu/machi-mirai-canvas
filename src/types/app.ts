export type TabName = 'timeline' | 'create' | 'projects' | 'mypage';
export type TimelineViewMode = 'list' | 'map';
export type TimelineFilter = 'all' | 'future' | 'issue';
export type PostType = 'future' | 'issue';
export type PromotionStatus = 'none' | 'pending_confirmation' | 'approved' | 'declined';
export type BaseModalMode = 'mypage' | 'interest';
export type AiStudioContext = 'post' | 'comment';
export type AccountType = 'individual' | 'municipality' | 'corporate' | 'admin';
export type RegistrationAccountType = 'individual' | 'municipality' | 'corporate';

export interface LoginSession {
  id: string;
  device: string;
  location: string;
  lastActive: string;
  current: boolean;
}

export interface SecuritySettings {
  twoFactorEnabled: boolean;
  twoFactorMethod?: 'totp' | 'email_otp' | 'passkey';
  loginAlertEnabled: boolean;
  recoveryCodesGenerated?: boolean;
  passwordUpdatedAt?: string;
  activeSessions?: LoginSession[];
}

export interface OrganizationInfo {
  orgName: string;
  officialDomain?: string;
  corporateNumber?: string | null;
  managedMunicipality?: string;
  contactName?: string;
  phoneNumber?: string;
  mfaEnabled?: boolean;
  role?: 'org_admin' | 'staff';
  staffMembers?: { id: string; name: string; email: string; role: 'org_admin' | 'staff'; active: boolean }[];
}

export interface UserProfile {
  id: string;
  name: string;
  bases: string[];
  skills: string;
  accountType: AccountType;
  isVerified: boolean;
  verificationStatus?: 'verified' | 'pending_review';
  email?: string;
  avatarImage?: string | null;
  organizationInfo?: OrganizationInfo;
  security?: SecuritySettings;
}

export interface Supporter {
  id: string;
  name: string;
  residence: string;
  note: string;
}

export interface CommentItem {
  id: string;
  authorName: string;
  authorResidence: string;
  text: string;
  image: string | null;
  createdAt: string;
}

export interface StreetViewNode {
  id: string;
  label: string;
  subLabel: string;
  lat: number;
  lng: number;
  pano360: string;
  futurePano360?: string;
  beforeImage?: string;
  futureImage?: string;
  roadDolly?: number;
  defaultYaw?: number;
  frontFaceYaw?: number;
  pinYaw?: number;
  pinPitch?: number;
  spotYaw?: number;
  spotPitch?: number;
  spotHalfH?: number;
  spotHalfV?: number;
  spotCrop?: [number, number, number, number];
  isStartSpot?: boolean;
  isHeroSpot?: boolean;
  mapX: number;
  mapY: number;
}

export interface PostLocation {
  lat: number;
  lng: number;
  spotName: string;
  streetViewHeading: number;
  panorama360Image?: string;
  streetNodes?: StreetViewNode[];
}

export interface SpotReport {
  id: string;
  postId: string;
  postTitle: string;
  spotName: string;
  municipality: string;
  reporterId: string;
  reporterName: string;
  targetUserId: string;
  targetUserName: string;
  comment: string;
  createdAt: string;
  readByOwner?: boolean;
  readByAdmin?: boolean;
}

export interface UserReport {
  id: string;
  targetUserId: string;
  targetUserName: string;
  reporterId: string;
  reporterName: string;
  comment: string;
  createdAt: string;
  readByAdmin: boolean;
}

export interface ArStatus {
  isCooperativeSpot: boolean;
  designatedByUserId?: string;
  designatedByOrg?: string;
  designatedByAccountType?: AccountType;
  ownerDeclaration?: boolean;
  designatedAt?: string;
  publicPeriod?: string;
  viewpointNote?: string;
  isReportedHidden?: boolean;
  reports?: SpotReport[];
}

export interface NearbyShop {
  id: string;
  corpUserId: string;
  municipality: string;
  name: string;
  category: string;
  walkMinutes: number;
  benefitText: string;
  lat: number;
  lng: number;
}

export interface CorporateSponsor {
  corpUserId: string;
  orgName: string;
  message?: string;
}

export interface Post {
  id: string;
  municipality: string;
  type: PostType;
  authorId: string;
  authorName: string;
  authorResidence: string;
  title: string;
  description: string;
  beforeImage: string | null;
  afterImage: string | null;
  likes: number;
  likedByMe: boolean;
  supporters: Supporter[];
  promotionStatus: PromotionStatus;
  comments: CommentItem[];
  createdAt: string;
  location?: PostLocation;
  arStatus?: ArStatus;
  nearbyShops?: NearbyShop[];
  sponsors?: CorporateSponsor[];
}

export interface ProjectMember {
  name: string;
  residence: string;
}

export interface ProjectMessage {
  sender: string;
  residence: string;
  text: string;
  time: string;
}

export interface Project {
  id: string;
  sourcePostId?: string;
  municipality: string;
  title: string;
  description: string;
  image: string;
  members: ProjectMember[];
  messages: ProjectMessage[];
  location?: PostLocation;
}

export interface AuditLogEntry {
  id: string;
  actorName: string;
  actorOrg: string;
  action: 'designate' | 'revoke' | 'update_viewpoint' | 'report';
  postId: string;
  postTitle: string;
  detail: string;
  timestamp: string;
}

export interface ArStamp {
  postId: string;
  spotName: string;
  postTitle: string;
  municipality: string;
  stampedAt: string;
}

export interface StudioMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  imageUrl?: string | null;
  isError?: boolean;
}

export interface StudioSession {
  generatedImageUrl: string | null;
  selectedMessageId: string | null;
  uiMessages: StudioMessage[];
}
