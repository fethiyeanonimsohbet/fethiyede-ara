import React, { useMemo, useState } from 'react';
import { signOut } from 'firebase/auth';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  BarChart2,
  Bell,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  Home,
  Layers,
  LogOut,
  MapPin,
  Menu,
  Package,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Tag,
  User as UserIcon,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  AdminActionLog,
  AdminUserRecord,
  AUTHORIZED_ADMIN_UID,
  CATEGORIES,
  formatFirestoreDate,
  formatPriceTRY,
  formatRelativeDateTR,
  getCategoryLabel,
  getConditionLabel,
  Listing,
  ListingStatus,
  ReportStatus,
  UserReport,
} from '../types';

type AdminSection =
  | 'overview'
  | 'pending_listings'
  | 'all_listings'
  | 'rejected_listings'
  | 'users'
  | 'reports'
  | 'statistics'
  | 'admin_settings';

type OverviewTab = 'pending' | 'all' | 'rejected';

interface AdminPanelScreenProps {
  currentUid: string | null;
  currentEmail?: string | null;
  isAdmin: boolean;
  adminVerificationMethod?: 'claim' | 'doc' | 'both' | 'none';
  allListings: Listing[];
  allUsers: AdminUserRecord[];
  usersLoading?: boolean;
  usersFromCache?: boolean;
  usersError?: string | null;
  onRefreshUsers?: () => void;
  reports: UserReport[];
  adminLogs: AdminActionLog[];
  unreadNotifications?: number;
  onBack: () => void;
  onSelectListing: (listing: Listing) => void;
  onOpenNotifications?: () => void;
  onLoggedOut?: () => void;
}

const QUICK_REJECTION_REASONS = [
  'Fotoğraflar eksik, bulanık veya ürünü net göstermiyor.',
  'İlan açıklaması yetersiz veya ürün bilgisi eksik.',
  'Belirtilen fiyat gerçeğe aykırı veya hatalı girilmiş.',
  'Ürün kategori / alt kategori seçimi ilanla uyuşmuyor.',
  'Platform kurallarına uygun olmayan içerik tespit edildi.',
];

function getTimestampMs(value: unknown): number {
  if (!value) return 0;
  if (
    typeof value === 'object' &&
    value !== null &&
    'toMillis' in value &&
    typeof (value as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().getTime();
  }
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  return 0;
}

function formatLocationBadge(loc: string): string {
  const trimmed = loc.trim();
  if (!trimmed) return 'Fethiye';
  if (trimmed.startsWith('Fethiye') || trimmed.startsWith('Seydikemer')) {
    return trimmed;
  }
  return `Fethiye / ${trimmed}`;
}

export const AdminPanelScreen: React.FC<AdminPanelScreenProps> = ({
  currentUid,
  currentEmail,
  isAdmin,
  adminVerificationMethod = 'none',
  allListings,
  allUsers,
  usersLoading = false,
  usersFromCache = false,
  usersError = null,
  onRefreshUsers,
  reports,
  adminLogs,
  unreadNotifications = 0,
  onBack,
  onSelectListing,
  onOpenNotifications,
  onLoggedOut,
}) => {
  const [activeSection, setActiveSection] = useState<AdminSection>('overview');
  const [overviewTab, setOverviewTab] = useState<OverviewTab>('pending');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Listing filters & pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ListingStatus>('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem('fethiyede_ara_admin_page_size'));
      return saved === 10 || saved === 20 ? saved : 5;
    } catch {
      return 5;
    }
  });

  // Moderation modals & processing
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [rejectModalListing, setRejectModalListing] = useState<Listing | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [inspectListing, setInspectListing] = useState<Listing | null>(null);
  const [inspectImgIdx, setInspectImgIdx] = useState(0);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  // Users view state
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [inspectUser, setInspectUser] = useState<AdminUserRecord | null>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [updatingUserUid, setUpdatingUserUid] = useState<string | null>(null);

  // Reports view state
  const [reportsSubTab, setReportsSubTab] = useState<'reports' | 'logs'>('reports');
  const [reportStatusFilter, setReportStatusFilter] = useState<'all' | ReportStatus>('all');
  const [activeReport, setActiveReport] = useState<UserReport | null>(null);
  const [reportNote, setReportNote] = useState('');
  const [updatingReportId, setUpdatingReportId] = useState<string | null>(null);

  const [signingOut, setSigningOut] = useState(false);

  const showNotice = (msg: string) => {
    setActionError('');
    setActionSuccess(msg);
    window.setTimeout(() => {
      setActionSuccess((prev) => (prev === msg ? '' : prev));
    }, 3200);
  };

  // Real counts from Firebase data
  const pendingListings = useMemo(
    () => allListings.filter((l) => l.status === 'pending'),
    [allListings]
  );
  const approvedListings = useMemo(
    () => allListings.filter((l) => l.status === 'approved'),
    [allListings]
  );
  const rejectedListings = useMemo(
    () => allListings.filter((l) => l.status === 'rejected'),
    [allListings]
  );
  const archivedListings = useMemo(
    () => allListings.filter((l) => l.status === 'archived'),
    [allListings]
  );
  const openReportsCount = useMemo(
    () => reports.filter((r) => r.status === 'open' || r.status === 'in_review').length,
    [reports]
  );

  const userListingCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const l of allListings) {
      map[l.ownerId] = (map[l.ownerId] ?? 0) + 1;
    }
    return map;
  }, [allListings]);

  // Determine effective listing scope for current section/tab
  const activeScopeListings = useMemo(() => {
    let base: Listing[] = allListings;
    if (activeSection === 'pending_listings') {
      base = pendingListings;
    } else if (activeSection === 'rejected_listings') {
      base = rejectedListings;
    } else if (activeSection === 'all_listings') {
      base =
        statusFilter === 'all'
          ? allListings
          : allListings.filter((l) => l.status === statusFilter);
    } else if (activeSection === 'overview') {
      if (overviewTab === 'pending') base = pendingListings;
      else if (overviewTab === 'rejected') base = rejectedListings;
      else {
        base =
          statusFilter === 'all'
            ? allListings
            : allListings.filter((l) => l.status === statusFilter);
      }
    }

    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    const filtered = base.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (q) {
        const hay = `${item.title} ${item.ownerUsername} ${item.location} ${item.description}`.toLocaleLowerCase(
          'tr-TR'
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      const diff = getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt);
      return sortOrder === 'newest' ? diff : -diff;
    });
  }, [
    activeSection,
    overviewTab,
    allListings,
    pendingListings,
    rejectedListings,
    statusFilter,
    categoryFilter,
    searchQuery,
    sortOrder,
  ]);

  const totalPages = Math.max(1, Math.ceil(activeScopeListings.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedListings = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return activeScopeListings.slice(start, start + pageSize);
  }, [activeScopeListings, safePage, pageSize]);

  // Users filtered
  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLocaleLowerCase('tr-TR');
    return allUsers
      .filter((u) => {
        const st = u.accountStatus === 'suspended' ? 'suspended' : 'active';
        if (userStatusFilter !== 'all' && st !== userStatusFilter) return false;
        if (q) {
          const hay = `${u.username} ${u.uid}`.toLocaleLowerCase('tr-TR');
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
  }, [allUsers, userSearch, userStatusFilter]);

  // Reports filtered
  const filteredReports = useMemo(() => {
    return reports
      .filter((r) => (reportStatusFilter === 'all' ? true : r.status === reportStatusFilter))
      .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
  }, [reports, reportStatusFilter]);

  // Real time-based stats for Statistics view
  const statsBreakdown = useMemo(() => {
    const now = Date.now();
    const dayAgo = now - 24 * 60 * 60 * 1000;
    const monthAgo = now - 30 * 24 * 60 * 60 * 1000;

    const listingsToday = allListings.filter((l) => getTimestampMs(l.createdAt) >= dayAgo).length;
    const listingsMonth = allListings.filter((l) => getTimestampMs(l.createdAt) >= monthAgo).length;
    const usersToday = allUsers.filter((u) => getTimestampMs(u.createdAt) >= dayAgo).length;
    const usersMonth = allUsers.filter((u) => getTimestampMs(u.createdAt) >= monthAgo).length;

    const categoryStats = CATEGORIES.map((cat) => ({
      id: cat.id,
      label: cat.label,
      count: allListings.filter((l) => l.category === cat.id).length,
    })).sort((a, b) => b.count - a.count);

    // Monthly buckets (last 6 months based on real timestamps)
    const monthMap = new Map<string, { label: string; listings: number; users: number; sortKey: number }>();
    const pushMonth = (ms: number, kind: 'listing' | 'user') => {
      if (!ms) return;
      const d = new Date(ms);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric' }).format(d);
      const entry = monthMap.get(key) ?? {
        label,
        listings: 0,
        users: 0,
        sortKey: d.getFullYear() * 100 + (d.getMonth() + 1),
      };
      if (kind === 'listing') entry.listings += 1;
      else entry.users += 1;
      monthMap.set(key, entry);
    };

    allListings.forEach((l) => pushMonth(getTimestampMs(l.createdAt), 'listing'));
    allUsers.forEach((u) => pushMonth(getTimestampMs(u.createdAt), 'user'));

    const monthlySeries = Array.from(monthMap.values())
      .sort((a, b) => b.sortKey - a.sortKey)
      .slice(0, 6);

    return {
      listingsToday,
      listingsMonth,
      usersToday,
      usersMonth,
      categoryStats,
      monthlySeries,
    };
  }, [allListings, allUsers]);

  // Unauthorized guard (never trusts email alone; requires primary UID + server/rule-backed isAdmin)
  if (!currentUid || currentUid !== AUTHORIZED_ADMIN_UID || !isAdmin) {
    return (
      <div className="min-h-[100dvh] w-full bg-[#011D41] text-white flex flex-col items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-[24px] p-6 bg-gradient-to-b from-[#1691AD]/45 via-[#064366]/85 to-[#02203E]/96 border-[1.5px] border-[#F87171]/80 shadow-[0_0_24px_rgba(239,68,68,0.28)] text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-red-500/20 border border-[#F87171]/70 flex items-center justify-center">
            <ShieldAlert className="w-7 h-7 text-[#F87171]" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-xl font-bold text-white">Yetkisiz Erişim</h1>
            <p className="text-sm text-white/85 leading-relaxed">
              Bu alan yalnızca sunucu ve Firebase tarafından doğrulanmış yönetici hesapları için
              erişilebilirdir.
            </p>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="w-full min-h-[46px] rounded-full bg-gradient-to-r from-[#0891B2] to-[#22D3EE] text-[#011D41] font-display text-sm font-bold hover:brightness-110 transition-all"
          >
            Uygulamaya Dön
          </button>
        </div>
      </div>
    );
  }

  const writeAdminLog = async (
    actionType: AdminActionLog['actionType'],
    targetType: AdminActionLog['targetType'],
    targetId: string,
    targetLabel: string,
    details: string
  ) => {
    try {
      await addDoc(collection(db, 'adminLogs'), {
        adminId: currentUid,
        actionType,
        targetType,
        targetId: targetId.slice(0, 128),
        targetLabel: targetLabel.slice(0, 120),
        details: details.slice(0, 500),
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking audit log write notice
    }
  };

  const handleApproveListing = async (listing: Listing) => {
    setActionError('');
    setProcessingId(listing.id);
    try {
      await updateDoc(doc(db, 'listings', listing.id), {
        status: 'approved',
        reviewedBy: currentUid,
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'notifications'), {
        userId: listing.ownerId,
        type: 'listing_approved',
        title: 'İlanınız Onaylandı',
        body: `"${listing.title}" başlıklı ilanınız incelendi ve yayınlandı.`,
        listingId: listing.id,
        read: false,
        createdAt: serverTimestamp(),
      });

      await writeAdminLog(
        'listing_approved',
        'listing',
        listing.id,
        listing.title,
        `@${listing.ownerUsername} kullanıcısının ilanı onaylanarak yayına alındı.`
      );

      if (inspectListing?.id === listing.id) {
        setInspectListing({ ...listing, status: 'approved' });
      }
      showNotice(`"${listing.title}" onaylandı ve yayına alındı.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${listing.id}`);
    } finally {
      setProcessingId(null);
    }
  };

  const handleConfirmRejectListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModalListing) return;
    setActionError('');

    const reason = rejectionReason.trim();
    if (reason.length < 3) {
      setActionError('Lütfen en az 3 karakterlik zorunlu bir ret nedeni yazın.');
      return;
    }

    setProcessingId(rejectModalListing.id);
    try {
      await updateDoc(doc(db, 'listings', rejectModalListing.id), {
        status: 'rejected',
        rejectionReason: reason,
        reviewedBy: currentUid,
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'notifications'), {
        userId: rejectModalListing.ownerId,
        type: 'listing_rejected',
        title: 'İlanınız Reddedildi',
        body: `"${rejectModalListing.title}" ilanınız şu nedenle onaylanmadı: ${reason}. Düzenleyip tekrar gönderebilirsiniz.`,
        listingId: rejectModalListing.id,
        read: false,
        createdAt: serverTimestamp(),
      });

      await writeAdminLog(
        'listing_rejected',
        'listing',
        rejectModalListing.id,
        rejectModalListing.title,
        `Ret nedeni: ${reason}`
      );

      if (inspectListing?.id === rejectModalListing.id) {
        setInspectListing({
          ...rejectModalListing,
          status: 'rejected',
          rejectionReason: reason,
        });
      }
      const titleCopy = rejectModalListing.title;
      setRejectModalListing(null);
      setRejectionReason('');
      showNotice(`"${titleCopy}" reddedildi ve ret nedeni kullanıcıya iletildi.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${rejectModalListing.id}`);
    } finally {
      setProcessingId(null);
    }
  };

  const handleArchiveByAdmin = async (listing: Listing) => {
    setActionError('');
    setProcessingId(listing.id);
    try {
      await updateDoc(doc(db, 'listings', listing.id), {
        status: 'archived',
        reviewedBy: currentUid,
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await writeAdminLog(
        'listing_archived',
        'listing',
        listing.id,
        listing.title,
        `@${listing.ownerUsername} kullanıcısının ilanı yönetici tarafından arşive alındı.`
      );
      if (inspectListing?.id === listing.id) {
        setInspectListing({ ...listing, status: 'archived' });
      }
      showNotice(`"${listing.title}" arşive taşındı.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${listing.id}`);
    } finally {
      setProcessingId(null);
    }
  };

  const handleUpdateUserStatus = async (
    targetUser: AdminUserRecord,
    nextStatus: 'active' | 'suspended'
  ) => {
    const cleanReason =
      suspendReason.trim() ||
      (nextStatus === 'suspended'
        ? 'Yönetici incelemesi sonucunda hesap geçici olarak askıya alındı.'
        : 'Hesap yönetici tarafından yeniden aktifleştirildi.');

    setUpdatingUserUid(targetUser.uid);
    try {
      await updateDoc(doc(db, 'users', targetUser.uid), {
        accountStatus: nextStatus,
        statusReason: cleanReason.slice(0, 300),
        statusUpdatedAt: serverTimestamp(),
        statusUpdatedBy: currentUid,
      });

      await writeAdminLog(
        nextStatus === 'suspended' ? 'user_suspended' : 'user_activated',
        'user',
        targetUser.uid,
        `@${targetUser.username}`,
        cleanReason
      );

      setInspectUser((prev) =>
        prev && prev.uid === targetUser.uid
          ? { ...prev, accountStatus: nextStatus, statusReason: cleanReason }
          : prev
      );
      setSuspendReason('');
      showNotice(
        `@${targetUser.username} hesabı ${nextStatus === 'suspended' ? 'askıya alındı' : 'aktifleştirildi'}.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.uid}`);
    } finally {
      setUpdatingUserUid(null);
    }
  };

  const handleUpdateReportStatus = async (report: UserReport, nextStatus: ReportStatus) => {
    const cleanNote = reportNote.trim().slice(0, 500);
    setUpdatingReportId(report.id);
    try {
      await updateDoc(doc(db, 'reports', report.id), {
        status: nextStatus,
        ...(cleanNote ? { resolutionNote: cleanNote } : {}),
        reviewedBy: currentUid,
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await writeAdminLog(
        'report_updated',
        'report',
        report.id,
        `@${report.reportedUsername} şikâyeti`,
        `Durum "${nextStatus}" olarak güncellendi.${cleanNote ? ` Not: ${cleanNote}` : ''}`
      );

      setActiveReport(null);
      setReportNote('');
      showNotice('Şikâyet durumu güncellendi ve işlem kaydedildi.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reports/${report.id}`);
    } finally {
      setUpdatingReportId(null);
    }
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut(auth);
      if (onLoggedOut) onLoggedOut();
      else onBack();
    } finally {
      setSigningOut(false);
    }
  };

  const switchSection = (sec: AdminSection) => {
    setActiveSection(sec);
    setCurrentPage(1);
    setMobileMenuOpen(false);
    if (sec === 'all_listings') setStatusFilter('all');
  };

  const sidebarItems: {
    id: AdminSection;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    { id: 'overview', label: 'Panel (Özet)', icon: <Home className="w-5 h-5" /> },
    {
      id: 'pending_listings',
      label: 'Onay Bekleyen İlanlar',
      icon: <Layers className="w-5 h-5" />,
      badge: pendingListings.length,
    },
    { id: 'all_listings', label: 'Tüm İlanlar', icon: <FileText className="w-5 h-5" /> },
    { id: 'rejected_listings', label: 'Reddedilen İlanlar', icon: <XCircle className="w-5 h-5" /> },
    { id: 'users', label: 'Kullanıcılar', icon: <Users className="w-5 h-5" /> },
    {
      id: 'reports',
      label: 'Bildirim / Şikâyetler',
      icon: <Bell className="w-5 h-5" />,
      badge: openReportsCount,
    },
    { id: 'statistics', label: 'İstatistikler', icon: <BarChart2 className="w-5 h-5" /> },
    { id: 'admin_settings', label: 'Ayarlar', icon: <Settings className="w-5 h-5" /> },
  ];

  const renderStatusPill = (status: ListingStatus) => {
    if (status === 'pending') {
      return (
        <span className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-gradient-to-r from-[#FDE047] to-[#F59E0B] text-[#011D41] text-[12px] font-bold shadow-[0_0_10px_rgba(245,158,11,0.35)]">
          Onay Bekliyor
        </span>
      );
    }
    if (status === 'approved') {
      return (
        <span className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-gradient-to-r from-[#4ADE80] to-[#16A34A] text-white text-[12px] font-bold shadow-[0_0_10px_rgba(34,197,94,0.35)]">
          Yayında
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-gradient-to-r from-[#F87171] to-[#DC2626] text-white text-[12px] font-bold shadow-[0_0_10px_rgba(239,68,68,0.35)]">
          Reddedildi
        </span>
      );
    }
    return (
      <span className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-slate-600/80 text-white text-[12px] font-bold">
        Arşivde
      </span>
    );
  };

  const renderListingModerationCard = (listing: Listing) => (
    <div
      key={listing.id}
      className="relative overflow-hidden rounded-[20px] p-3 bg-gradient-to-r from-[#062C52]/90 via-[#042343]/94 to-[#021933]/96 border-[1.5px] border-[#22D3EE]/55 shadow-[inset_0_1px_6px_rgba(165,243,252,0.2),0_0_14px_rgba(34,211,238,0.16)] flex flex-col sm:flex-row sm:items-center gap-3"
    >
      {/* Left Thumbnail with Camera Count Badge */}
      <button
        type="button"
        onClick={() => {
          setInspectListing(listing);
          setInspectImgIdx(0);
        }}
        className="relative w-full sm:w-[150px] h-[145px] sm:h-[106px] rounded-xl overflow-hidden bg-[#01162E] border border-[#22D3EE]/35 shrink-0 group"
      >
        {listing.images[0] ? (
          <img
            src={listing.images[0]}
            alt={listing.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-white/40">
            <Package className="w-8 h-8" />
          </div>
        )}
        <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/75 border border-white/20 text-white text-[11px] font-bold inline-flex items-center gap-1 tabular-nums">
          <Camera className="w-3.5 h-3.5" />
          {listing.images.length}
        </span>
      </button>

      {/* Center Info Grid */}
      <div className="flex-1 min-w-0 grid grid-cols-1 md:grid-cols-[1.25fr_0.95fr] gap-2.5 items-center">
        <div className="min-w-0 space-y-1">
          <button
            type="button"
            onClick={() => {
              setInspectListing(listing);
              setInspectImgIdx(0);
            }}
            className="text-left font-display text-[15.5px] font-bold text-white hover:text-[#67E8F9] transition-colors line-clamp-1"
          >
            {listing.title}
          </button>
          <p className="font-display text-[18px] font-extrabold text-[#FACC15] tabular-nums leading-none">
            {formatPriceTRY(listing.price)}
          </p>
          <p className="text-[12px] text-white/85 flex items-center gap-1.5 truncate">
            <Tag className="w-3.5 h-3.5 text-[#67E8F9] shrink-0" />
            <span className="truncate">
              {getCategoryLabel(listing.category)} / {getConditionLabel(listing.condition)}
            </span>
          </p>
          <p className="text-[12px] text-white/85 flex items-center gap-1.5 truncate">
            <MapPin className="w-3.5 h-3.5 text-[#67E8F9] shrink-0" />
            <span className="truncate">{formatLocationBadge(listing.location)}</span>
          </p>
        </div>

        <div className="min-w-0 space-y-1.5 md:pl-2">
          <p className="text-[12.5px] font-semibold text-white flex items-center gap-1.5 truncate">
            <UserIcon className="w-3.5 h-3.5 text-white/80 shrink-0" />
            <span className="truncate">{listing.ownerUsername}</span>
          </p>
          <p className="text-[12px] text-white/80 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-white/75 shrink-0" />
            <span>{formatRelativeDateTR(listing.createdAt) || 'Yeni'}</span>
          </p>
          <div className="pt-0.5">{renderStatusPill(listing.status)}</div>
          {listing.status === 'rejected' && listing.rejectionReason ? (
            <p className="text-[11px] text-red-200 line-clamp-2 pt-0.5">
              <strong>Ret:</strong> {listing.rejectionReason}
            </p>
          ) : null}
        </div>
      </div>

      {/* Right Action Buttons */}
      <div className="flex sm:flex-col gap-1.5 sm:w-[124px] shrink-0">
        {listing.status !== 'approved' && (
          <button
            type="button"
            disabled={processingId === listing.id}
            onClick={() => handleApproveListing(listing)}
            className="flex-1 sm:flex-none min-h-[34px] px-3 rounded-full bg-gradient-to-r from-[#22C55E] to-[#16A34A] text-white text-[12.5px] font-bold shadow-[0_0_10px_rgba(34,197,94,0.3)] hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            <Check className="w-3.5 h-3.5 stroke-[2.6]" />
            <span>Onayla</span>
          </button>
        )}

        {listing.status !== 'rejected' && (
          <button
            type="button"
            disabled={processingId === listing.id}
            onClick={() => {
              setRejectModalListing(listing);
              setRejectionReason(listing.rejectionReason ?? '');
              setActionError('');
            }}
            className="flex-1 sm:flex-none min-h-[34px] px-3 rounded-full bg-gradient-to-r from-[#EF4444] to-[#DC2626] text-white text-[12.5px] font-bold shadow-[0_0_10px_rgba(239,68,68,0.3)] hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            <X className="w-3.5 h-3.5 stroke-[2.6]" />
            <span>Reddet</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setInspectListing(listing);
            setInspectImgIdx(0);
          }}
          className="flex-1 sm:flex-none min-h-[34px] px-3 rounded-full bg-[#02203E] border border-[#22D3EE]/60 text-white text-[12.5px] font-semibold hover:bg-[#073660] active:scale-95 transition-all flex items-center justify-center gap-1.5"
        >
          <Eye className="w-3.5 h-3.5 text-[#67E8F9]" />
          <span>İncele</span>
        </button>
      </div>
    </div>
  );

  const renderListingFilterBar = (showStatusDropdown: boolean) => (
    <div
      className={`grid grid-cols-1 ${
        showStatusDropdown
          ? 'sm:grid-cols-2 xl:grid-cols-[1.35fr_1fr_1fr_0.9fr]'
          : 'sm:grid-cols-[1.45fr_1fr_1fr]'
      } gap-2.5`}
    >
      <div className="relative">
        <Search className="w-4 h-4 text-[#67E8F9] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setCurrentPage(1);
          }}
          placeholder="İlan başlığı, kullanıcı adı ile ara..."
          className="w-full min-h-[40px] pl-10 pr-3 rounded-full bg-[#032447]/90 border border-[#22D3EE]/50 text-xs sm:text-[13px] text-white placeholder:text-white/60 focus:outline-none focus:border-[#67E8F9]"
        />
      </div>

      <select
        value={categoryFilter}
        onChange={(e) => {
          setCategoryFilter(e.target.value);
          setCurrentPage(1);
        }}
        aria-label="Kategori filtresi"
        className="w-full min-h-[40px] px-3.5 rounded-full bg-[#032447]/90 border border-[#22D3EE]/50 text-xs sm:text-[13px] text-white focus:outline-none focus:border-[#67E8F9]"
      >
        <option value="all" className="bg-[#021C38]">
          Tüm Kategoriler
        </option>
        {CATEGORIES.map((cat) => (
          <option key={cat.id} value={cat.id} className="bg-[#021C38]">
            {cat.label}
          </option>
        ))}
      </select>

      <select
        value={sortOrder}
        onChange={(e) => {
          setSortOrder(e.target.value as 'newest' | 'oldest');
          setCurrentPage(1);
        }}
        aria-label="Tarih sıralaması"
        className="w-full min-h-[40px] px-3.5 rounded-full bg-[#032447]/90 border border-[#22D3EE]/50 text-xs sm:text-[13px] text-white focus:outline-none focus:border-[#67E8F9]"
      >
        <option value="newest" className="bg-[#021C38]">
          Tarih (Yeni → Eski)
        </option>
        <option value="oldest" className="bg-[#021C38]">
          Tarih (Eski → Yeni)
        </option>
      </select>

      {showStatusDropdown && (
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'all' | ListingStatus);
            setCurrentPage(1);
          }}
          aria-label="Durum filtresi"
          className="w-full min-h-[40px] px-3.5 rounded-full bg-[#032447]/90 border border-[#22D3EE]/50 text-xs sm:text-[13px] text-white focus:outline-none focus:border-[#67E8F9]"
        >
          <option value="all" className="bg-[#021C38]">
            Tüm Durumlar
          </option>
          <option value="pending" className="bg-[#021C38]">
            Onay Bekleyen
          </option>
          <option value="approved" className="bg-[#021C38]">
            Yayındaki İlanlar
          </option>
          <option value="rejected" className="bg-[#021C38]">
            Reddedilenler
          </option>
          <option value="archived" className="bg-[#021C38]">
            Arşivdekiler
          </option>
        </select>
      )}
    </div>
  );

  const renderPagination = () => {
    if (activeScopeListings.length === 0) return null;
    const pages: number[] = [];
    for (let p = 1; p <= totalPages; p += 1) {
      if (p === 1 || p === totalPages || Math.abs(p - safePage) <= 1) {
        pages.push(p);
      }
    }
    return (
      <div className="pt-3 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
          className="min-h-[34px] px-3.5 rounded-xl bg-[#032344]/90 border border-[#22D3EE]/40 text-xs font-semibold text-white/85 hover:bg-[#073660] disabled:opacity-40 inline-flex items-center gap-1"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Önceki</span>
        </button>

        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setCurrentPage(p)}
            className={`min-w-[34px] min-h-[34px] px-2.5 rounded-xl text-xs font-bold tabular-nums transition-all ${
              p === safePage
                ? 'bg-[#22D3EE] text-[#011D41] shadow-[0_0_12px_rgba(34,211,238,0.55)]'
                : 'bg-[#032344]/90 border border-[#22D3EE]/40 text-white hover:bg-[#073660]'
            }`}
          >
            {p}
          </button>
        ))}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
          className="min-h-[34px] px-3.5 rounded-xl bg-[#032344]/90 border border-[#22D3EE]/40 text-xs font-semibold text-white/85 hover:bg-[#073660] disabled:opacity-40 inline-flex items-center gap-1"
        >
          <span>Sonraki</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  };

  return (
    <div className="min-h-[100dvh] w-full bg-[#011D41] text-white relative overflow-x-hidden pb-10">
      {/* Top-Left Turquoise & Orange Wave Detail */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 280"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-0 left-0 w-[52%] max-w-[360px] h-[96px] sm:h-[118px] z-0"
      >
        <defs>
          <linearGradient id="adminTopOrangeGrad" x1="0%" y1="50%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="55%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#C2410C" />
          </linearGradient>
          <linearGradient id="adminTopTealBack" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0E7490" />
            <stop offset="50%" stopColor="#0891B2" />
            <stop offset="100%" stopColor="#022C4D" />
          </linearGradient>
          <linearGradient id="adminTopCyanFront" x1="0%" y1="20%" x2="100%" y2="80%">
            <stop offset="0%" stopColor="#033F63" />
            <stop offset="55%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
        <path d="M0,130 C95,120 190,85 280,45 L0,255 Z" fill="url(#adminTopOrangeGrad)" />
        <path d="M0,0 L560,0 C410,90 220,165 0,152 Z" fill="url(#adminTopTealBack)" />
        <path d="M0,0 L390,0 C285,78 145,132 0,122 Z" fill="url(#adminTopCyanFront)" />
      </svg>

      <div className="relative z-10 max-w-[1240px] mx-auto">
        {/* Top Brand + Admin Title Header */}
        <header className="px-3.5 sm:px-5 pt-2.5 pb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Uygulamaya dön"
              className="min-w-[38px] min-h-[38px] rounded-full bg-[#06294B]/80 border border-[#22D3EE]/50 flex items-center justify-center text-white hover:bg-[#0B3966] transition-all shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <img
              src="/assets/splash/logo.webp"
              alt="Fethiyede Ara"
              width={384}
              height={304}
              className="w-[46px] sm:w-[54px] h-auto shrink-0 select-none pointer-events-none"
            />
            <div className="flex flex-col items-start min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-[18px] sm:text-[21px] font-extrabold italic tracking-tight text-white leading-none whitespace-nowrap">
                  Fethiyede
                </span>
                <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-lg bg-gradient-to-br from-[#22D3EE] to-[#0891B2] -skew-x-6 shadow-sm shrink-0">
                  <span className="font-display text-[18px] sm:text-[21px] font-extrabold italic tracking-tight text-white leading-none skew-x-6">
                    Ara
                  </span>
                </span>
              </div>
              <div className="mt-1 hidden sm:flex items-center gap-1.5 max-w-full">
                <span className="w-3 h-[1.5px] rounded-full bg-[#F97316] shrink-0" />
                <p className="text-[10px] font-semibold italic text-white/95 tracking-wide whitespace-nowrap">
                  İkinci El Eşya ve İlan Platformu
                </p>
                <span className="w-3 h-[1.5px] rounded-full bg-[#F97316] shrink-0" />
              </div>
            </div>

            <div className="hidden md:flex items-center gap-2.5 pl-3 ml-2 border-l border-white/25">
              <ShieldCheck className="w-6 h-6 text-[#FACC15] shrink-0" aria-hidden="true" />
              <span className="font-display text-[20px] font-bold text-white tracking-tight whitespace-nowrap">
                Yönetici Paneli
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => switchSection('reports')}
              aria-label="Bildirim ve şikâyetler"
              className="relative min-w-[42px] min-h-[42px] rounded-full bg-[#06294B]/80 border border-[#22D3EE]/50 flex items-center justify-center text-white hover:bg-[#0B3966] transition-all"
            >
              <Bell className="w-5 h-5 stroke-[1.9]" />
              {openReportsCount + unreadNotifications > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F97316] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {openReportsCount + unreadNotifications > 99
                    ? '99+'
                    : openReportsCount + unreadNotifications}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => switchSection('admin_settings')}
              aria-label="Yönetici Ayarları"
              className="min-w-[42px] min-h-[42px] rounded-full bg-[#06294B]/90 border border-[#22D3EE]/75 flex items-center justify-center text-white shadow-[0_0_12px_rgba(34,211,238,0.28)] hover:bg-[#0B3966] transition-all"
            >
              <Settings className="w-5 h-5 stroke-[1.9]" />
            </button>

            {onOpenNotifications && (
              <button
                type="button"
                onClick={onOpenNotifications}
                className="hidden sm:inline-flex min-h-[38px] px-3 rounded-full bg-[#042343] border border-[#22D3EE]/40 text-xs font-semibold text-[#67E8F9] hover:bg-[#073660]"
              >
                Uygulama Bildirimleri
              </button>
            )}
          </div>
        </header>

        <div aria-hidden="true" className="px-3.5 sm:px-5 pb-3">
          <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#22D3EE]/85 to-transparent shadow-[0_0_10px_rgba(34,211,238,0.68)]" />
        </div>

        {/* Mobile Admin Sub-header & Drawer Toggle */}
        <div className="md:hidden px-3.5 pb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-5 h-5 text-[#FACC15] shrink-0" />
            <span className="font-display text-base font-bold text-white truncate">
              Yönetici Paneli
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="min-h-[38px] px-3.5 rounded-full bg-[#06365E] border border-[#22D3EE]/70 text-xs font-bold text-white inline-flex items-center gap-1.5"
          >
            <Menu className="w-4 h-4 text-[#67E8F9]" />
            <span>{mobileMenuOpen ? 'Menüyü Kapat' : 'Yönetim Menüsü'}</span>
          </button>
        </div>

        {/* Action Banners */}
        <div className="px-3.5 sm:px-5 space-y-2 mb-3">
          {actionError && (
            <div className="p-3 rounded-2xl bg-red-950/85 border border-[#F87171]/80 text-xs text-red-100 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#F87171] shrink-0" />
              <span>{actionError}</span>
            </div>
          )}
          {actionSuccess && (
            <div className="p-3 rounded-2xl bg-[#04364A]/95 border border-[#22D3EE]/80 text-xs text-[#A5F3FC] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#22D3EE] shrink-0" />
              <span>{actionSuccess}</span>
            </div>
          )}
        </div>

        {/* Main 2-Column Workspace */}
        <div className="px-3.5 sm:px-5 flex flex-col md:flex-row gap-4 items-start">
          {/* Left Vertical Sidebar */}
          <aside
            className={`${
              mobileMenuOpen ? 'flex' : 'hidden'
            } md:flex flex-col w-full md:w-[238px] lg:w-[254px] shrink-0 rounded-[22px] bg-gradient-to-b from-[#042446]/90 to-[#011833]/96 border-[1.5px] border-[#22D3EE]/45 shadow-[0_0_20px_rgba(34,211,238,0.18)] p-2.5 md:min-h-[650px] justify-between`}
          >
            <nav aria-label="Yönetici menüsü" className="space-y-1">
              {sidebarItems.map((item) => {
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => switchSection(item.id)}
                    className={`w-full min-h-[46px] px-3.5 py-2 rounded-2xl flex items-center justify-between gap-2.5 text-left transition-all ${
                      isActive
                        ? 'bg-gradient-to-r from-[#22D3EE]/85 via-[#0891B2]/92 to-[#064E6B]/95 border border-[#A5F3FC]/80 text-white shadow-[inset_0_1.5px_6px_rgba(224,242,254,0.6),0_0_16px_rgba(34,211,238,0.45)]'
                        : 'text-white/90 hover:bg-white/5 border-b border-[#22D3EE]/15 rounded-none first:rounded-t-2xl'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="shrink-0 text-white">{item.icon}</span>
                      <span className="font-display text-[13.5px] font-semibold leading-tight">
                        {item.label}
                      </span>
                    </div>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#F97316] text-white text-[11px] font-bold flex items-center justify-center tabular-nums shadow-sm shrink-0">
                        {item.badge > 99 ? '99+' : item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="pt-4 mt-4 border-t border-[#22D3EE]/20">
              <button
                type="button"
                disabled={signingOut}
                onClick={handleSignOut}
                className="w-full min-h-[46px] px-4 rounded-2xl bg-[#021C38]/90 border border-[#22D3EE]/45 hover:border-[#F87171]/70 hover:bg-[#3F0D1E]/70 text-white font-display text-[14px] font-semibold flex items-center gap-3 transition-all disabled:opacity-60"
              >
                <LogOut className="w-5 h-5 text-white shrink-0" />
                <span>{signingOut ? 'Çıkış Yapılıyor...' : 'Çıkış Yap'}</span>
              </button>
            </div>
          </aside>

          {/* Right Main Content Panel */}
          <main className="flex-1 min-w-0 w-full space-y-3.5">
            {/* 1. OVERVIEW SECTION */}
            {activeSection === 'overview' && (
              <>
                <div className="flex items-center gap-2.5">
                  <BarChart2 className="w-6 h-6 text-[#FACC15] shrink-0" aria-hidden="true" />
                  <h1 className="font-display text-[19px] sm:text-[21px] font-bold text-white tracking-tight">
                    Yönetici Paneli – Genel Bakış
                  </h1>
                </div>

                {/* 4 Real-Time Summary Stat Cards */}
                <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5">
                  {/* Onay Bekleyen */}
                  <button
                    type="button"
                    onClick={() => {
                      setOverviewTab('pending');
                      setCurrentPage(1);
                    }}
                    className="rounded-[18px] px-3.5 py-3 bg-gradient-to-b from-[#3E2C07]/85 via-[#192338]/92 to-[#021C38]/96 border-[1.5px] border-[#F59E0B] shadow-[0_0_16px_rgba(245,158,11,0.22)] flex items-center gap-3 text-left hover:brightness-110 transition-all"
                  >
                    <div className="w-11 h-11 rounded-full bg-[#F59E0B] flex items-center justify-center text-[#011D41] shrink-0 shadow-[0_0_12px_rgba(245,158,11,0.45)]">
                      <Layers className="w-6 h-6 stroke-[2.2]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12px] text-white/90 font-medium truncate">
                        Onay Bekleyen
                      </p>
                      <p className="font-display text-[26px] font-extrabold text-white tabular-nums leading-none mt-1">
                        {pendingListings.length}
                      </p>
                    </div>
                  </button>

                  {/* Yayındaki İlan */}
                  <button
                    type="button"
                    onClick={() => {
                      setOverviewTab('all');
                      setStatusFilter('approved');
                      setCurrentPage(1);
                    }}
                    className="rounded-[18px] px-3.5 py-3 bg-gradient-to-b from-[#093D2D]/85 via-[#072B38]/92 to-[#021C38]/96 border-[1.5px] border-[#22C55E] shadow-[0_0_16px_rgba(34,197,94,0.22)] flex items-center gap-3 text-left hover:brightness-110 transition-all"
                  >
                    <div className="w-11 h-11 rounded-full bg-[#22C55E] flex items-center justify-center text-[#011D41] shrink-0 shadow-[0_0_12px_rgba(34,197,94,0.45)]">
                      <Check className="w-6 h-6 stroke-[3]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12px] text-white/90 font-medium truncate">
                        Yayındaki İlan
                      </p>
                      <p className="font-display text-[26px] font-extrabold text-white tabular-nums leading-none mt-1">
                        {approvedListings.length}
                      </p>
                    </div>
                  </button>

                  {/* Reddedilen */}
                  <button
                    type="button"
                    onClick={() => {
                      setOverviewTab('rejected');
                      setCurrentPage(1);
                    }}
                    className="rounded-[18px] px-3.5 py-3 bg-gradient-to-b from-[#4B1120]/85 via-[#25172C]/92 to-[#021C38]/96 border-[1.5px] border-[#EF4444] shadow-[0_0_16px_rgba(239,68,68,0.22)] flex items-center gap-3 text-left hover:brightness-110 transition-all"
                  >
                    <div className="w-11 h-11 rounded-full bg-[#EF4444] flex items-center justify-center text-white shrink-0 shadow-[0_0_12px_rgba(239,68,68,0.45)]">
                      <X className="w-6 h-6 stroke-[2.8]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12px] text-white/90 font-medium truncate">Reddedilen</p>
                      <p className="font-display text-[26px] font-extrabold text-white tabular-nums leading-none mt-1">
                        {rejectedListings.length}
                      </p>
                    </div>
                  </button>

                  {/* Toplam Kullanıcı */}
                  <button
                    type="button"
                    onClick={() => switchSection('users')}
                    className="rounded-[18px] px-3.5 py-3 bg-gradient-to-b from-[#0A4D66]/85 via-[#052E4D]/92 to-[#021C38]/96 border-[1.5px] border-[#22D3EE] shadow-[0_0_16px_rgba(34,211,238,0.22)] flex items-center gap-3 text-left hover:brightness-110 transition-all"
                  >
                    <div className="w-11 h-11 rounded-full bg-[#22D3EE] flex items-center justify-center text-[#011D41] shrink-0 shadow-[0_0_12px_rgba(34,211,238,0.45)]">
                      <Users className="w-6 h-6 stroke-[2.2]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12px] text-white/90 font-medium truncate">
                        Toplam Kullanıcı
                      </p>
                      <p className="font-display text-[26px] font-extrabold text-white tabular-nums leading-none mt-1">
                        {allUsers.length}
                      </p>
                    </div>
                  </button>
                </div>

                {/* Bottom Tabbed Moderation Container */}
                <section className="rounded-[22px] bg-[#021C38]/88 border-[1.5px] border-[#22D3EE]/50 shadow-[0_0_20px_rgba(34,211,238,0.14)] overflow-hidden">
                  {/* 3 Tabs */}
                  <div className="grid grid-cols-3 border-b border-[#22D3EE]/35">
                    {(
                      [
                        {
                          id: 'pending' as OverviewTab,
                          label: `Onay Bekleyen İlanlar (${pendingListings.length})`,
                          icon: <Layers className="w-4 h-4 shrink-0" />,
                        },
                        {
                          id: 'all' as OverviewTab,
                          label: 'Tüm İlanlar',
                          icon: <Layers className="w-4 h-4 shrink-0" />,
                        },
                        {
                          id: 'rejected' as OverviewTab,
                          label: 'Reddedilenler',
                          icon: <XCircle className="w-4 h-4 shrink-0" />,
                        },
                      ] as const
                    ).map((tab) => {
                      const active = overviewTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            setOverviewTab(tab.id);
                            if (tab.id === 'all') setStatusFilter('all');
                            setCurrentPage(1);
                          }}
                          className={`relative min-h-[48px] px-2.5 py-2 flex items-center justify-center gap-1.5 text-xs sm:text-[13.5px] font-display font-bold transition-all ${
                            active
                              ? 'bg-gradient-to-b from-[#1691AD]/85 to-[#064366]/95 text-white shadow-[inset_0_2px_6px_rgba(224,242,254,0.35)]'
                              : 'text-white/80 hover:bg-white/5'
                          }`}
                        >
                          {tab.icon}
                          <span className="truncate">{tab.label}</span>
                          {active && (
                            <span
                              aria-hidden="true"
                              className="absolute bottom-0 inset-x-0 h-[2.5px] bg-[#67E8F9] shadow-[0_0_10px_#22D3EE]"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="p-3 sm:p-4 space-y-3">
                    {renderListingFilterBar(overviewTab === 'all')}

                    {paginatedListings.length === 0 ? (
                      <div className="rounded-2xl p-8 bg-[#032344]/60 border border-[#22D3EE]/25 text-center text-sm text-white/75">
                        Seçilen kriterlere uygun ilan bulunmuyor.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {paginatedListings.map(renderListingModerationCard)}
                      </div>
                    )}

                    {renderPagination()}
                  </div>
                </section>
              </>
            )}

            {/* 2, 3, 4. DEDICATED LISTING SECTIONS */}
            {(activeSection === 'pending_listings' ||
              activeSection === 'all_listings' ||
              activeSection === 'rejected_listings') && (
              <section className="rounded-[22px] bg-[#021C38]/88 border-[1.5px] border-[#22D3EE]/50 shadow-[0_0_20px_rgba(34,211,238,0.14)] p-3.5 sm:p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#22D3EE]/25">
                  <div className="flex items-center gap-2.5">
                    {activeSection === 'pending_listings' && (
                      <Layers className="w-6 h-6 text-[#F59E0B]" />
                    )}
                    {activeSection === 'all_listings' && (
                      <FileText className="w-6 h-6 text-[#22D3EE]" />
                    )}
                    {activeSection === 'rejected_listings' && (
                      <XCircle className="w-6 h-6 text-[#EF4444]" />
                    )}
                    <h1 className="font-display text-lg sm:text-xl font-bold text-white">
                      {activeSection === 'pending_listings'
                        ? `Onay Bekleyen İlanlar (${pendingListings.length})`
                        : activeSection === 'rejected_listings'
                        ? `Reddedilen İlanlar (${rejectedListings.length})`
                        : `Tüm İlanlar (${allListings.length})`}
                    </h1>
                  </div>
                  <span className="text-xs text-white/75 tabular-nums">
                    Gösterilen: {activeScopeListings.length}
                  </span>
                </div>

                {renderListingFilterBar(activeSection === 'all_listings')}

                {paginatedListings.length === 0 ? (
                  <div className="rounded-2xl p-8 bg-[#032344]/60 border border-[#22D3EE]/25 text-center text-sm text-white/75">
                    Bu bölümde kriterlere uygun ilan bulunmuyor.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {paginatedListings.map(renderListingModerationCard)}
                  </div>
                )}

                {renderPagination()}
              </section>
            )}

            {/* 5. KULLANICILAR SECTION */}
            {activeSection === 'users' && (
              <section className="rounded-[22px] bg-[#021C38]/88 border-[1.5px] border-[#22D3EE]/50 shadow-[0_0_20px_rgba(34,211,238,0.14)] p-3.5 sm:p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#22D3EE]/25">
                  <div className="flex items-center gap-2.5">
                    <Users className="w-6 h-6 text-[#22D3EE]" />
                    <h1 className="font-display text-lg sm:text-xl font-bold text-white">
                      Kullanıcı Yönetimi ({allUsers.length})
                    </h1>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs text-white/75">
                      Kişisel veriler gizlilik gereği maskelenmiştir
                    </p>
                    {onRefreshUsers && (
                      <button
                        type="button"
                        disabled={usersLoading}
                        onClick={onRefreshUsers}
                        className="min-h-[34px] px-3 rounded-full bg-[#06365E] border border-[#22D3EE]/60 text-xs font-semibold text-white hover:bg-[#0B4B80] disabled:opacity-60 inline-flex items-center gap-1.5"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 text-[#67E8F9] ${usersLoading ? 'animate-spin' : ''}`} />
                        <span>{usersLoading ? 'Yenileniyor...' : 'Listeyi Yenile'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {usersError && (
                  <div className="p-3 rounded-2xl bg-red-950/85 border border-[#F87171]/80 text-xs text-red-100 flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" />
                    <div className="space-y-1 min-w-0">
                      <p className="font-bold text-white">Kullanıcı listesi sunucudan alınamadı.</p>
                      <p className="font-mono text-[11px] text-red-200 break-words">{usersError}</p>
                    </div>
                  </div>
                )}

                {!usersError && usersFromCache && (
                  <div className="p-3 rounded-2xl bg-amber-950/75 border border-amber-400/70 text-xs text-amber-100 flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                    <p>
                      Gösterilen liste cihaz önbelleğinden yüklendi; sunucudaki güncel kullanıcı
                      kayıtları bekleniyor.
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-[1.5fr_1fr] gap-2.5">
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#67E8F9] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Kullanıcı adı veya kullanıcı kimliği ara..."
                      className="w-full min-h-[40px] pl-10 pr-3 rounded-full bg-[#032447]/90 border border-[#22D3EE]/50 text-xs sm:text-[13px] text-white placeholder:text-white/60 focus:outline-none focus:border-[#67E8F9]"
                    />
                  </div>
                  <select
                    value={userStatusFilter}
                    onChange={(e) =>
                      setUserStatusFilter(e.target.value as 'all' | 'active' | 'suspended')
                    }
                    className="w-full min-h-[40px] px-3.5 rounded-full bg-[#032447]/90 border border-[#22D3EE]/50 text-xs sm:text-[13px] text-white focus:outline-none focus:border-[#67E8F9]"
                  >
                    <option value="all" className="bg-[#021C38]">
                      Tüm Hesap Durumları
                    </option>
                    <option value="active" className="bg-[#021C38]">
                      Aktif Hesaplar
                    </option>
                    <option value="suspended" className="bg-[#021C38]">
                      Askıya Alınmış Hesaplar
                    </option>
                  </select>
                </div>

                {filteredUsers.length === 0 ? (
                  <div className="rounded-2xl p-8 bg-[#032344]/60 border border-[#22D3EE]/25 text-center text-sm text-white/75">
                    Kayıtlı kullanıcı bulunamadı.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredUsers.map((u) => {
                      const isSuspended = u.accountStatus === 'suspended';
                      const count = userListingCounts[u.uid] ?? 0;
                      return (
                        <div
                          key={u.uid}
                          className="rounded-[20px] p-3.5 bg-gradient-to-r from-[#062C52]/90 to-[#021933]/96 border border-[#22D3EE]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-full bg-[#083862] border border-[#22D3EE]/60 flex items-center justify-center shrink-0">
                              <UserIcon className="w-5 h-5 text-[#67E8F9]" />
                            </div>
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="font-display text-base font-bold text-white truncate">
                                  @{u.username}
                                </p>
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                    isSuspended
                                      ? 'bg-red-500/90 text-white'
                                      : 'bg-emerald-500/90 text-white'
                                  }`}
                                >
                                  {isSuspended ? 'Askıda' : 'Aktif'}
                                </span>
                              </div>
                              <p className="text-xs text-white/75">
                                Kayıt: {formatFirestoreDate(u.createdAt) || '-'} · İlan Sayısı:{' '}
                                <strong className="text-[#FACC15]">{count}</strong>
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setInspectUser(u);
                              setSuspendReason(u.statusReason ?? '');
                            }}
                            className="min-h-[38px] px-4 rounded-full bg-[#02203E] border border-[#22D3EE]/65 text-xs font-semibold text-white hover:bg-[#073660] inline-flex items-center justify-center gap-1.5 shrink-0"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#67E8F9]" />
                            <span>İncele & Yönet</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* 6. BİLDİRİM / ŞİKÂYETLER SECTION */}
            {activeSection === 'reports' && (
              <section className="rounded-[22px] bg-[#021C38]/88 border-[1.5px] border-[#22D3EE]/50 shadow-[0_0_20px_rgba(34,211,238,0.14)] overflow-hidden">
                <div className="grid grid-cols-2 border-b border-[#22D3EE]/35">
                  <button
                    type="button"
                    onClick={() => setReportsSubTab('reports')}
                    className={`relative min-h-[48px] px-3 py-2 font-display text-xs sm:text-sm font-bold flex items-center justify-center gap-2 ${
                      reportsSubTab === 'reports'
                        ? 'bg-gradient-to-b from-[#1691AD]/85 to-[#064366]/95 text-white'
                        : 'text-white/80 hover:bg-white/5'
                    }`}
                  >
                    <AlertTriangle className="w-4 h-4 text-[#F97316]" />
                    <span>Şikâyetler ({reports.length})</span>
                    {reportsSubTab === 'reports' && (
                      <span className="absolute bottom-0 inset-x-0 h-[2.5px] bg-[#67E8F9]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportsSubTab('logs')}
                    className={`relative min-h-[48px] px-3 py-2 font-display text-xs sm:text-sm font-bold flex items-center justify-center gap-2 ${
                      reportsSubTab === 'logs'
                        ? 'bg-gradient-to-b from-[#1691AD]/85 to-[#064366]/95 text-white'
                        : 'text-white/80 hover:bg-white/5'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 text-[#22D3EE]" />
                    <span>Yönetici İşlem Kayıtları ({adminLogs.length})</span>
                    {reportsSubTab === 'logs' && (
                      <span className="absolute bottom-0 inset-x-0 h-[2.5px] bg-[#67E8F9]" />
                    )}
                  </button>
                </div>

                {reportsSubTab === 'reports' ? (
                  <div className="p-3.5 sm:p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-white/80">
                        Kullanıcılar tarafından bildirilen şikâyetler ve durum takibi
                      </p>
                      <select
                        value={reportStatusFilter}
                        onChange={(e) =>
                          setReportStatusFilter(e.target.value as 'all' | ReportStatus)
                        }
                        className="min-h-[38px] px-3.5 rounded-full bg-[#032447]/90 border border-[#22D3EE]/50 text-xs text-white"
                      >
                        <option value="all" className="bg-[#021C38]">
                          Tüm Durumlar
                        </option>
                        <option value="open" className="bg-[#021C38]">
                          Açık
                        </option>
                        <option value="in_review" className="bg-[#021C38]">
                          İnceleniyor
                        </option>
                        <option value="resolved" className="bg-[#021C38]">
                          Çözüldü
                        </option>
                        <option value="dismissed" className="bg-[#021C38]">
                          Reddedildi
                        </option>
                      </select>
                    </div>

                    {filteredReports.length === 0 ? (
                      <div className="rounded-2xl p-8 bg-[#032344]/60 border border-[#22D3EE]/25 text-center text-sm text-white/75">
                        Henüz kayıtlı kullanıcı şikâyeti bulunmuyor.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {filteredReports.map((rep) => {
                          const linkedListing = rep.listingId
                            ? allListings.find((l) => l.id === rep.listingId)
                            : undefined;
                          return (
                            <div
                              key={rep.id}
                              className="rounded-[20px] p-3.5 bg-gradient-to-r from-[#062C52]/90 to-[#021933]/96 border border-[#22D3EE]/45 space-y-2.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="px-2.5 py-0.5 rounded-full bg-[#F97316]/20 border border-[#F97316]/60 text-[#FDBA74] text-xs font-bold">
                                    {rep.reason}
                                  </span>
                                  <span
                                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                      rep.status === 'open'
                                        ? 'bg-red-500 text-white'
                                        : rep.status === 'in_review'
                                        ? 'bg-amber-400 text-[#011D41]'
                                        : rep.status === 'resolved'
                                        ? 'bg-emerald-500 text-white'
                                        : 'bg-slate-600 text-white'
                                    }`}
                                  >
                                    {rep.status === 'open'
                                      ? 'Açık'
                                      : rep.status === 'in_review'
                                      ? 'İnceleniyor'
                                      : rep.status === 'resolved'
                                      ? 'Çözüldü'
                                      : 'Kapatıldı'}
                                  </span>
                                </div>
                                <span className="text-[11.5px] text-white/70">
                                  {formatRelativeDateTR(rep.createdAt) || formatFirestoreDate(rep.createdAt)}
                                </span>
                              </div>

                              <div className="text-xs text-white/85 space-y-1">
                                <p>
                                  <strong>Şikâyet Eden:</strong> @{rep.reporterUsername} ·{' '}
                                  <strong>Şikâyet Edilen:</strong> @{rep.reportedUsername}
                                </p>
                                {rep.listingTitle && (
                                  <p>
                                    <strong>İlgili İlan:</strong>{' '}
                                    {linkedListing ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setInspectListing(linkedListing);
                                          setInspectImgIdx(0);
                                        }}
                                        className="text-[#67E8F9] underline hover:text-white"
                                      >
                                        {rep.listingTitle}
                                      </button>
                                    ) : (
                                      rep.listingTitle
                                    )}
                                  </p>
                                )}
                                {rep.details && (
                                  <p className="p-2.5 rounded-xl bg-[#011833]/85 border border-[#22D3EE]/20 text-white/90">
                                    {rep.details}
                                  </p>
                                )}
                                {rep.resolutionNote && (
                                  <p className="text-[#A5F3FC]">
                                    <strong>Yönetici Notu:</strong> {rep.resolutionNote}
                                  </p>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveReport(rep);
                                    setReportNote(rep.resolutionNote ?? '');
                                  }}
                                  className="min-h-[34px] px-3.5 rounded-full bg-[#083862] border border-[#22D3EE]/70 text-xs font-semibold text-white hover:bg-[#0D4D82]"
                                >
                                  Durumu Güncelle / İşlem Yap
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-3.5 sm:p-4 space-y-2.5">
                    {adminLogs.length === 0 ? (
                      <div className="rounded-2xl p-8 bg-[#032344]/60 border border-[#22D3EE]/25 text-center text-sm text-white/75">
                        Henüz yönetici işlem kaydı bulunmuyor.
                      </div>
                    ) : (
                      adminLogs.map((log) => (
                        <div
                          key={log.id}
                          className="rounded-2xl p-3 bg-[#042343]/90 border border-[#22D3EE]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-xs font-bold text-[#67E8F9]">
                              {log.targetLabel} · <span className="text-white/70">{log.actionType}</span>
                            </p>
                            <p className="text-xs text-white/90">{log.details}</p>
                            <p className="text-[11px] text-white/60">İşlemi Yapan: {log.adminId}</p>
                          </div>
                          <span className="text-[11px] text-white/70 shrink-0">
                            {formatRelativeDateTR(log.createdAt) || formatFirestoreDate(log.createdAt)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </section>
            )}

            {/* 7. İSTATİSTİKLER SECTION */}
            {activeSection === 'statistics' && (
              <section className="space-y-3.5">
                <div className="rounded-[22px] bg-[#021C38]/88 border-[1.5px] border-[#22D3EE]/50 p-4 space-y-4">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#22D3EE]/25">
                    <div className="flex items-center gap-2.5">
                      <BarChart2 className="w-6 h-6 text-[#FACC15]" />
                      <h1 className="font-display text-lg sm:text-xl font-bold text-white">
                        Platform İstatistikleri (Gerçek Firebase Verileri)
                      </h1>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                    {[
                      { label: 'Toplam Kullanıcı', val: allUsers.length, color: 'text-[#22D3EE]' },
                      { label: 'Toplam İlan', val: allListings.length, color: 'text-white' },
                      { label: 'Yayındaki İlanlar', val: approvedListings.length, color: 'text-[#4ADE80]' },
                      { label: 'Onay Bekleyenler', val: pendingListings.length, color: 'text-[#FACC15]' },
                      { label: 'Reddedilenler', val: rejectedListings.length, color: 'text-[#F87171]' },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-2xl p-3 bg-[#042343]/90 border border-[#22D3EE]/40 text-center"
                      >
                        <p className="text-[11.5px] text-white/80">{stat.label}</p>
                        <p className={`font-display text-2xl font-extrabold tabular-nums mt-1 ${stat.color}`}>
                          {stat.val}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-2xl p-3.5 bg-[#042343]/85 border border-[#22D3EE]/35 space-y-2.5">
                      <h2 className="font-display text-sm font-bold text-white">
                        Günlük ve Aylık Hareketler
                      </h2>
                      <div className="space-y-2 text-xs">
                        <div className="flex items-center justify-between py-1.5 border-b border-white/10">
                          <span className="text-white/80">Son 24 Saat Yeni Kullanıcı</span>
                          <strong className="text-[#67E8F9] tabular-nums">
                            {statsBreakdown.usersToday}
                          </strong>
                        </div>
                        <div className="flex items-center justify-between py-1.5 border-b border-white/10">
                          <span className="text-white/80">Son 24 Saat Yeni İlan</span>
                          <strong className="text-[#FACC15] tabular-nums">
                            {statsBreakdown.listingsToday}
                          </strong>
                        </div>
                        <div className="flex items-center justify-between py-1.5 border-b border-white/10">
                          <span className="text-white/80">Son 30 Gün Yeni Kullanıcı</span>
                          <strong className="text-[#67E8F9] tabular-nums">
                            {statsBreakdown.usersMonth}
                          </strong>
                        </div>
                        <div className="flex items-center justify-between py-1.5">
                          <span className="text-white/80">Son 30 Gün Yeni İlan</span>
                          <strong className="text-[#FACC15] tabular-nums">
                            {statsBreakdown.listingsMonth}
                          </strong>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl p-3.5 bg-[#042343]/85 border border-[#22D3EE]/35 space-y-2.5">
                      <h2 className="font-display text-sm font-bold text-white">
                        Aylık Kullanıcı / İlan Özeti
                      </h2>
                      {statsBreakdown.monthlySeries.length === 0 ? (
                        <p className="text-xs text-white/70">Henüz aylık hareket verisi oluşmadı.</p>
                      ) : (
                        <div className="space-y-2 text-xs">
                          {statsBreakdown.monthlySeries.map((row) => (
                            <div
                              key={row.label}
                              className="flex items-center justify-between py-1.5 border-b border-white/10 last:border-b-0"
                            >
                              <span className="text-white/85 capitalize">{row.label}</span>
                              <span className="tabular-nums text-white/90">
                                <strong className="text-[#67E8F9]">{row.users}</strong> kullanıcı ·{' '}
                                <strong className="text-[#FACC15]">{row.listings}</strong> ilan
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl p-3.5 bg-[#042343]/85 border border-[#22D3EE]/35 space-y-2.5">
                    <h2 className="font-display text-sm font-bold text-white">
                      Kategori Bazlı İlan Dağılımı
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {statsBreakdown.categoryStats.map((cat) => (
                        <div
                          key={cat.id}
                          className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#021C38]/85 border border-[#22D3EE]/25 text-xs"
                        >
                          <span className="text-white/90 truncate">{cat.label}</span>
                          <strong className="text-[#67E8F9] tabular-nums">{cat.count}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* 8. YÖNETİCİ AYARLARI SECTION */}
            {activeSection === 'admin_settings' && (
              <section className="rounded-[22px] bg-[#021C38]/88 border-[1.5px] border-[#22D3EE]/50 p-4 space-y-4">
                <div className="flex items-center gap-2.5 pb-2 border-b border-[#22D3EE]/25">
                  <Settings className="w-6 h-6 text-[#22D3EE]" />
                  <h1 className="font-display text-lg sm:text-xl font-bold text-white">
                    Yönetici Paneli Ayarları
                  </h1>
                </div>

                <div className="rounded-2xl p-4 bg-[#042343]/90 border border-[#22D3EE]/40 space-y-2.5 text-xs sm:text-[13px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-white/75">Yönetici Oturum E-postası</span>
                    <span className="font-bold text-white">{currentEmail ?? '-'}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-white/75">Doğrulanan Yönetici UID</span>
                    <span className="font-mono text-[11.5px] text-[#67E8F9]">{currentUid}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-white/75">Yetkilendirme Yöntemi</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-semibold">
                      {adminVerificationMethod === 'both'
                        ? 'Custom Claim + Sunucu Admin Kaydı'
                        : adminVerificationMethod === 'claim'
                        ? 'Firebase Auth Custom Claim'
                        : 'Sunucu Firestore Admin Kaydı'}
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl p-4 bg-[#042343]/90 border border-[#22D3EE]/40 space-y-2.5">
                  <label
                    htmlFor="admin-page-size"
                    className="block font-display text-sm font-bold text-white"
                  >
                    Sayfa Başına İlan Sayısı
                  </label>
                  <p className="text-xs text-white/75">
                    Yönetici listelerinde her sayfada gösterilecek ilan sayısını belirleyin.
                  </p>
                  <select
                    id="admin-page-size"
                    value={pageSize}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      setPageSize(next);
                      setCurrentPage(1);
                      try {
                        window.localStorage.setItem('fethiyede_ara_admin_page_size', String(next));
                      } catch {
                        // Ignore storage errors
                      }
                      showNotice(`Sayfa başına ilan sayısı ${next} olarak güncellendi.`);
                    }}
                    className="w-full sm:w-56 min-h-[42px] px-3.5 rounded-xl bg-[#021C38] border border-[#22D3EE]/55 text-sm text-white"
                  >
                    <option value={5}>5 İlan / Sayfa</option>
                    <option value={10}>10 İlan / Sayfa</option>
                    <option value={20}>20 İlan / Sayfa</option>
                  </select>
                </div>

                <div className="rounded-2xl p-4 bg-[#042343]/90 border border-[#22D3EE]/40 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="font-display text-sm font-bold text-white">
                      Normal Kullanıcı Görünümü
                    </p>
                    <p className="text-xs text-white/75">
                      Yönetici panelinden çıkıp standart Fethiyede Ara arayüzüne dönün.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onBack}
                    className="min-h-[42px] px-4 rounded-full bg-gradient-to-r from-[#0891B2] to-[#22D3EE] text-[#011D41] text-xs font-bold"
                  >
                    Uygulamaya Dön
                  </button>
                </div>
              </section>
            )}
          </main>
        </div>
      </div>

      {/* REJECTION MODAL */}
      {rejectModalListing && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmRejectListing}
            className="w-full max-w-md rounded-[24px] bg-[#021C38] border-[1.5px] border-[#EF4444]/80 shadow-[0_0_28px_rgba(239,68,68,0.3)] p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-white">İlanı Reddet</h2>
                <p className="text-xs text-white/80 line-clamp-1">{rejectModalListing.title}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRejectModalListing(null);
                  setRejectionReason('');
                }}
                aria-label="Kapat"
                className="p-1.5 rounded-full hover:bg-white/10 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-white/85">Hazır Ret Nedenleri</p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_REJECTION_REASONS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRejectionReason(preset)}
                    className="px-2.5 py-1 rounded-full bg-[#062E57] border border-[#22D3EE]/40 text-[11px] text-white/90 hover:border-[#22D3EE] text-left"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-white">
                Zorunlu Ret Nedeni (İlan sahibi bu açıklamayı görecektir)
              </label>
              <textarea
                rows={3}
                required
                minLength={3}
                maxLength={500}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="İlanın neden onaylanmadığını açıklayın..."
                className="w-full p-3 rounded-xl bg-[#01142A] border border-[#EF4444]/55 text-xs sm:text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-[#F87171]"
              />
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setRejectModalListing(null);
                  setRejectionReason('');
                }}
                className="flex-1 min-h-[44px] rounded-full border border-white/25 text-xs font-semibold text-white"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={processingId === rejectModalListing.id}
                className="flex-1 min-h-[44px] rounded-full bg-[#DC2626] text-xs font-bold text-white hover:bg-[#EF4444] disabled:opacity-60"
              >
                {processingId === rejectModalListing.id ? 'Kaydediliyor...' : 'Reddi Onayla'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* LISTING INSPECT MODAL */}
      {inspectListing && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-[24px] bg-[#021C38] border-[1.5px] border-[#22D3EE]/80 shadow-[0_0_28px_rgba(34,211,238,0.28)] p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Eye className="w-5 h-5 text-[#22D3EE] shrink-0" />
                <h2 className="font-display text-lg font-bold text-white truncate">
                  İlan İnceleme
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInspectListing(null)}
                aria-label="Kapat"
                className="p-1.5 rounded-full hover:bg-white/10 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Photos */}
            <div className="relative aspect-[16/9] rounded-2xl overflow-hidden bg-[#01142A] border border-[#22D3EE]/35">
              {inspectListing.images[inspectImgIdx] ? (
                <img
                  src={inspectListing.images[inspectImgIdx]}
                  alt={inspectListing.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-white/40">
                  <Package className="w-10 h-10" />
                </div>
              )}
              {inspectListing.images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setInspectImgIdx(
                        (i) => (i - 1 + inspectListing.images.length) % inspectListing.images.length
                      )
                    }
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setInspectImgIdx((i) => (i + 1) % inspectListing.images.length)
                    }
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <span className="absolute bottom-2 right-2 px-2.5 py-0.5 rounded-md bg-black/70 text-xs font-bold text-white tabular-nums">
                    {inspectImgIdx + 1} / {inspectListing.images.length}
                  </span>
                </>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-white">
                  {inspectListing.title}
                </h3>
                {renderStatusPill(inspectListing.status)}
              </div>
              <p className="font-display text-2xl font-extrabold text-[#FACC15] tabular-nums">
                {formatPriceTRY(inspectListing.price)}
              </p>
              <p className="text-xs text-white/80">
                @{inspectListing.ownerUsername} · {formatLocationBadge(inspectListing.location)} ·{' '}
                {getCategoryLabel(inspectListing.category)} ·{' '}
                {getConditionLabel(inspectListing.condition)} ·{' '}
                {formatFirestoreDate(inspectListing.createdAt)}
              </p>
              <div className="p-3.5 rounded-2xl bg-[#042343]/90 border border-[#22D3EE]/30 text-xs sm:text-sm text-white/90 whitespace-pre-line leading-relaxed">
                {inspectListing.description}
              </div>
              {inspectListing.status === 'rejected' && inspectListing.rejectionReason && (
                <div className="p-3 rounded-xl bg-red-950/75 border border-[#F87171]/60 text-xs text-red-100">
                  <strong>Mevcut Ret Nedeni:</strong> {inspectListing.rejectionReason}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#22D3EE]/20">
              {inspectListing.status !== 'approved' && (
                <button
                  type="button"
                  disabled={processingId === inspectListing.id}
                  onClick={() => handleApproveListing(inspectListing)}
                  className="flex-1 min-h-[42px] px-4 rounded-full bg-[#16A34A] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>Onayla ve Yayınla</span>
                </button>
              )}
              {inspectListing.status !== 'rejected' && (
                <button
                  type="button"
                  disabled={processingId === inspectListing.id}
                  onClick={() => {
                    setRejectModalListing(inspectListing);
                    setRejectionReason(inspectListing.rejectionReason ?? '');
                  }}
                  className="flex-1 min-h-[42px] px-4 rounded-full bg-[#DC2626] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <X className="w-4 h-4" />
                  <span>Reddet</span>
                </button>
              )}
              {inspectListing.status !== 'archived' && (
                <button
                  type="button"
                  disabled={processingId === inspectListing.id}
                  onClick={() => handleArchiveByAdmin(inspectListing)}
                  className="min-h-[42px] px-4 rounded-full bg-[#06365E] border border-[#22D3EE]/50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Archive className="w-4 h-4" />
                  <span>Arşivle</span>
                </button>
              )}
              {inspectListing.status === 'approved' && (
                <button
                  type="button"
                  onClick={() => onSelectListing(inspectListing)}
                  className="min-h-[42px] px-4 rounded-full border border-[#22D3EE]/60 text-[#67E8F9] text-xs font-semibold"
                >
                  Genel İlan Sayfası
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* USER INSPECT & MANAGEMENT MODAL */}
      {inspectUser && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-[24px] bg-[#021C38] border-[1.5px] border-[#22D3EE]/80 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-white">
                Kullanıcı İnceleme: @{inspectUser.username}
              </h2>
              <button
                type="button"
                onClick={() => setInspectUser(null)}
                className="p-1.5 rounded-full hover:bg-white/10 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl p-3.5 bg-[#042343]/90 border border-[#22D3EE]/35 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-white/70">Kullanıcı Kimliği</span>
                <span className="font-mono text-[#67E8F9]">{inspectUser.uid}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-white/70">Kayıt Tarihi</span>
                <span className="text-white">{formatFirestoreDate(inspectUser.createdAt) || '-'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-white/70">Hesap Durumu</span>
                <span className="font-bold text-white">
                  {inspectUser.accountStatus === 'suspended' ? 'Askıya Alınmış' : 'Aktif'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-white/70">Toplam İlanı</span>
                <span className="font-bold text-[#FACC15]">
                  {userListingCounts[inspectUser.uid] ?? 0}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-bold text-white">Kullanıcının Son İlanları</p>
              {allListings.filter((l) => l.ownerId === inspectUser.uid).length === 0 ? (
                <p className="text-xs text-white/65">Kullanıcının ilanı bulunmuyor.</p>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {allListings
                    .filter((l) => l.ownerId === inspectUser.uid)
                    .slice(0, 6)
                    .map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => {
                          setInspectUser(null);
                          setInspectListing(l);
                          setInspectImgIdx(0);
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-[#032344] border border-[#22D3EE]/30 flex items-center justify-between text-xs text-left hover:border-[#22D3EE]"
                      >
                        <span className="truncate pr-2 text-white">{l.title}</span>
                        {renderStatusPill(l.status)}
                      </button>
                    ))}
                </div>
              )}
            </div>

            <div className="space-y-2 pt-2 border-t border-[#22D3EE]/25">
              <label className="block text-xs font-semibold text-white/90">
                Yönetici İşlem Notu / Durum Gerekçesi
              </label>
              <input
                type="text"
                maxLength={300}
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                placeholder="İşlem gerekçesi (kayıt altına alınır)..."
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#01142A] border border-[#22D3EE]/45 text-xs text-white"
              />
              <div className="flex items-center gap-2 pt-1">
                {inspectUser.accountStatus === 'suspended' ? (
                  <button
                    type="button"
                    disabled={updatingUserUid === inspectUser.uid}
                    onClick={() => handleUpdateUserStatus(inspectUser, 'active')}
                    className="flex-1 min-h-[42px] rounded-full bg-[#16A34A] text-white text-xs font-bold"
                  >
                    Hesabı Aktifleştir
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={
                      updatingUserUid === inspectUser.uid || inspectUser.uid === currentUid
                    }
                    onClick={() => handleUpdateUserStatus(inspectUser, 'suspended')}
                    className="flex-1 min-h-[42px] rounded-full bg-[#DC2626] text-white text-xs font-bold disabled:opacity-50"
                  >
                    Hesabı Askıya Al
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* REPORT ACTION MODAL */}
      {activeReport && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-[24px] bg-[#021C38] border-[1.5px] border-[#22D3EE]/80 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-white">Şikâyet İşlemi</h2>
              <button
                type="button"
                onClick={() => setActiveReport(null)}
                className="p-1.5 rounded-full hover:bg-white/10 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-white/85 space-y-1">
              <p>
                <strong>Tür:</strong> {activeReport.reason}
              </p>
              <p>
                <strong>Şikâyet Edilen:</strong> @{activeReport.reportedUsername}
              </p>
              {activeReport.details && <p>{activeReport.details}</p>}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-white">
                Yönetici İnceleme / Çözüm Notu
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={reportNote}
                onChange={(e) => setReportNote(e.target.value)}
                placeholder="Yapılan inceleme veya alınan karar hakkında not..."
                className="w-full p-3 rounded-xl bg-[#01142A] border border-[#22D3EE]/50 text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={updatingReportId === activeReport.id}
                onClick={() => handleUpdateReportStatus(activeReport, 'in_review')}
                className="min-h-[40px] rounded-full bg-amber-400 text-[#011D41] text-xs font-bold"
              >
                İnceleniyor
              </button>
              <button
                type="button"
                disabled={updatingReportId === activeReport.id}
                onClick={() => handleUpdateReportStatus(activeReport, 'resolved')}
                className="min-h-[40px] rounded-full bg-emerald-500 text-white text-xs font-bold"
              >
                Çözüldü
              </button>
              <button
                type="button"
                disabled={updatingReportId === activeReport.id}
                onClick={() => handleUpdateReportStatus(activeReport, 'dismissed')}
                className="min-h-[40px] rounded-full bg-slate-600 text-white text-xs font-bold"
              >
                Reddet
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
