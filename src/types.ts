export type ScreenId =
  | 'splash'
  | 'auth'
  | 'home'
  | 'categories'
  | 'search'
  | 'listing_detail'
  | 'create_listing'
  | 'profile'
  | 'messages'
  | 'notifications'
  | 'settings'
  | 'privacy_security'
  | 'message_settings'
  | 'notification_settings'
  | 'about'
  | 'admin_panel';

export type ListingCondition = 'second_hand' | 'new';
export type ListingStatus = 'pending' | 'approved' | 'rejected' | 'archived';
export const AUTHORIZED_ADMIN_UID = 'w4PvQvGQVnhZupKOVfCl5TwHT1Y2';

export interface PublicUserProfile {
  uid: string;
  username: string;
  createdAt: unknown;
}

export interface PrivateUserInfo {
  uid: string;
  username: string;
  fullName: string;
  email: string;
  authProvider: 'password' | 'google';
  createdAt: unknown;
}

export interface UserSettings {
  allowMessages: boolean;
  showReadReceipts: boolean;
  notifyListingStatus: boolean;
  notifyNewMessages: boolean;
  updatedAt?: unknown;
}

export interface Listing {
  id: string;
  ownerId: string;
  ownerUsername: string;
  title: string;
  description: string;
  price: number;
  condition: ListingCondition;
  category: string;
  location: string;
  images: string[];
  status: ListingStatus;
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAt?: unknown;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface Conversation {
  id: string;
  listingId: string;
  listingTitle: string;
  listingPrice: number;
  listingImage?: string;
  buyerId: string;
  buyerUsername: string;
  sellerId: string;
  sellerUsername: string;
  participants: string[];
  lastMessage: string;
  lastMessageAt: unknown;
  createdAt: unknown;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderUsername: string;
  text: string;
  createdAt: unknown;
}

export interface DeletedConversationRecord {
  id: string;
  userId: string;
  conversationId: string;
  hidden: boolean;
  deletedAt: unknown;
  updatedAt: unknown;
}

export type AppNotificationType =
  | 'listing_approved'
  | 'listing_rejected'
  | 'listing_revision'
  | 'listing_pending'
  | 'new_message'
  | 'favorite_added'
  | 'listing_comment'
  | 'announcement'
  | 'profile_verified';

export interface AppNotification {
  id: string;
  userId: string;
  type: AppNotificationType;
  title: string;
  body: string;
  listingId?: string;
  conversationId?: string;
  read: boolean;
  createdAt: unknown;
}

export interface CategoryOption {
  id: string;
  label: string;
  description: string;
}

export const CATEGORIES: CategoryOption[] = [
  { id: 'elektronik', label: 'Elektronik', description: 'Telefon, bilgisayar, TV, küçük ev aletleri' },
  { id: 'ev_mobilya', label: 'Ev & Mobilya', description: 'Koltuk, masa, beyaz eşya, mutfak gereçleri' },
  { id: 'giyim_aksesuar', label: 'Giyim & Aksesuar', description: 'Kıyafet, ayakkabı, çanta, saat' },
  { id: 'arac_yedek_parca', label: 'Araç & Parça', description: 'Motosiklet, bisiklet, oto aksesuar ve parça' },
  { id: 'spor_hobi', label: 'Spor & Hobi', description: 'Spor ekipmanları, müzik aletleri, koleksiyon' },
  { id: 'bebek_cocuk', label: 'Bebek & Çocuk', description: 'Bebek arabası, oyuncak, çocuk giyim' },
  { id: 'kitap_kirtasiye', label: 'Kitap & Kırtasiye', description: 'Kitap, ders materyali, ofis malzemeleri' },
  { id: 'bahce_yapi', label: 'Bahçe & Yapı', description: 'El aletleri, bahçe ekipmanı, hırdavat' },
  { id: 'diger', label: 'Diğer', description: 'Yukarıdaki kategoriler dışındaki ürünler' },
];

export const FETHIYE_LOCATIONS: string[] = [
  'Fethiye Merkez',
  'Tuzla',
  'Taşyaka',
  'Patlangıç',
  'Akarca',
  'Foça / Çalış',
  'Karaçulha',
  'Çamköy',
  'Esenköy',
  'Günlükbaşı',
  'Kargı',
  'Yanıklar',
  'Göcek',
  'Hisarönü',
  'Ovacık',
  'Ölüdeniz',
  'Kayaköy',
  'Seydikemer',
  'Diğer Fethiye / Çevre',
];

export interface SearchFilters {
  query: string;
  category: string;
  location: string;
  condition: 'all' | ListingCondition;
  minPrice: string;
  maxPrice: string;
  sortBy: 'newest' | 'oldest' | 'price_asc' | 'price_desc';
}

export const DEFAULT_FILTERS: SearchFilters = {
  query: '',
  category: 'all',
  location: 'all',
  condition: 'all',
  minPrice: '',
  maxPrice: '',
  sortBy: 'newest',
};

export function formatPriceTRY(price: number): string {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    maximumFractionDigits: 0,
  }).format(price);
}

export interface AdminUserRecord {
  uid: string;
  username: string;
  createdAt: unknown;
  accountStatus?: 'active' | 'suspended';
  statusReason?: string;
  statusUpdatedAt?: unknown;
  statusUpdatedBy?: string;
}

export type ReportStatus = 'open' | 'in_review' | 'resolved' | 'dismissed';

export interface UserReport {
  id: string;
  reporterId: string;
  reporterUsername: string;
  reportedUserId: string;
  reportedUsername: string;
  listingId?: string;
  listingTitle?: string;
  reason: string;
  details: string;
  status: ReportStatus;
  resolutionNote?: string;
  reviewedBy?: string;
  reviewedAt?: unknown;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface AdminActionLog {
  id: string;
  adminId: string;
  actionType:
    | 'listing_approved'
    | 'listing_rejected'
    | 'listing_archived'
    | 'listing_pending'
    | 'user_suspended'
    | 'user_activated'
    | 'report_updated';
  targetType: 'listing' | 'user' | 'report';
  targetId: string;
  targetLabel: string;
  details: string;
  createdAt: unknown;
}

export function formatFirestoreDate(value: unknown): string {
  if (!value) return '';
  let date: Date | null = null;
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    date = (value as { toDate: () => Date }).toDate();
  } else if (value instanceof Date) {
    date = value;
  }
  if (!date) return '';
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatRelativeDateTR(value: unknown): string {
  if (!value) return '';
  let date: Date | null = null;
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    date = (value as { toDate: () => Date }).toDate();
  } else if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'number') {
    date = new Date(value);
  }
  if (!date) return '';
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Az önce';
  if (diffMins < 60) return `${diffMins} dk önce`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours} saat önce`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays <= 14) return `${diffDays} gün önce`;
  return formatFirestoreDate(date);
}

export function getCategoryLabel(id: string): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? id;
}

export function getConditionLabel(condition: ListingCondition): string {
  return condition === 'new' ? 'Yeni' : 'İkinci El';
}
