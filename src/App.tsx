import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { AlertCircle, Bell, Loader2, X } from 'lucide-react';
import { BottomNav } from './components/BottomNav';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NotificationPopover } from './components/NotificationPopover';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  cleanupNativeAndroidBanner,
  isNativeAndroidAdMobSupported,
  measureBottomNavClearanceDp,
  subscribeBannerHeight,
  syncNativeAndroidBanner,
} from './utils/admobBanner';
import {
  preloadNativeAndroidRewardedAd,
  showNativeAndroidRewardedAd,
} from './utils/admobRewarded';
import {
  getAndroidNotificationPermissionStatus,
  hasPromptedNotificationPermission,
  isNativeAndroidPermissionsSupported,
  markNotificationPermissionPrompted,
  openAndroidAppNotificationSettings,
  requestAndroidNotificationPermission,
} from './utils/androidPermissions';
import { AdminPanelScreen } from './screens/AdminPanelScreen';
import { AuthScreen } from './screens/AuthScreen';
import { CategoriesScreen } from './screens/CategoriesScreen';
import { CreateListingScreen } from './screens/CreateListingScreen';
import { HomeScreen } from './screens/HomeScreen';
import { ListingDetailScreen } from './screens/ListingDetailScreen';
import { MessagesScreen } from './screens/MessagesScreen';
import { NotificationsScreen } from './screens/NotificationsScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { SearchScreen } from './screens/SearchScreen';
import {
  AboutScreen,
  MessageSettingsScreen,
  NotificationSettingsScreen,
  PrivacySecurityScreen,
  SettingsMenuScreen,
} from './screens/SettingsScreens';
import { SplashScreen } from './screens/SplashScreen';
import {
  AdminActionLog,
  AdminUserRecord,
  AppNotification,
  AUTHORIZED_ADMIN_UID,
  Conversation,
  DEFAULT_FILTERS,
  DeletedConversationRecord,
  Listing,
  PrivateUserInfo,
  ScreenId,
  SearchFilters,
  UserReport,
  UserSettings,
} from './types';

const DEFAULT_SETTINGS: UserSettings = {
  allowMessages: true,
  showReadReceipts: true,
  notifyListingStatus: true,
  notifyNewMessages: true,
};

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

function AppContent() {
  const [screen, setScreen] = useState<ScreenId>('splash');
  const [history, setHistory] = useState<ScreenId[]>([]);

  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [privateInfo, setPrivateInfo] = useState<PrivateUserInfo | null>(null);
  const [userSettings, setUserSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminVerificationMethod, setAdminVerificationMethod] = useState<
    'claim' | 'doc' | 'both' | 'none'
  >('none');
  const [needsProfileCompletion, setNeedsProfileCompletion] = useState(false);

  const [approvedListings, setApprovedListings] = useState<Listing[]>([]);
  const [listingsLoading, setListingsLoading] = useState(true);
  const [myListings, setMyListings] = useState<Listing[]>([]);
  const [adminListings, setAdminListings] = useState<Listing[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserRecord[]>([]);
  const [adminReports, setAdminReports] = useState<UserReport[]>([]);
  const [adminLogs, setAdminLogs] = useState<AdminActionLog[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [deletedConvRecords, setDeletedConvRecords] = useState<
    Record<string, DeletedConversationRecord>
  >({});
  const [deletedConvsReady, setDeletedConvsReady] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const [homeCategory, setHomeCategory] = useState('all');
  const [homeLocation, setHomeLocation] = useState('all');
  const [searchFilters, setSearchFilters] = useState<SearchFilters>(DEFAULT_FILTERS);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('login');
  const [profileInitialTab, setProfileInitialTab] = useState<'my_listings' | 'favorites' | 'history'>('my_listings');
  const [notifMasterEnabled, setNotifMasterEnabled] = useState(true);
  const [notifFavoritesEnabled, setNotifFavoritesEnabled] = useState(true);
  const [notifAnnouncementsEnabled, setNotifAnnouncementsEnabled] = useState(true);
  const [notifPopoverOpen, setNotifPopoverOpen] = useState(false);
  const [adBannerHeight, setAdBannerHeight] = useState(0);
  const [rewardedAdBusy, setRewardedAdBusy] = useState(false);
  const [rewardedAdNotice, setRewardedAdNotice] = useState<{
    title: string;
    message: string;
    isError: boolean;
  } | null>(null);
  const rewardedAdFlowRef = useRef(false);
  const [notifPermissionRationaleOpen, setNotifPermissionRationaleOpen] = useState(false);
  const [notifPermissionRequesting, setNotifPermissionRequesting] = useState(false);
  const [notifPermissionDeniedNotice, setNotifPermissionDeniedNotice] = useState<string | null>(null);
  const notifPermissionCheckedRef = useRef<string | null>(null);

  const isAuthenticatedSession = Boolean(
    authReady && currentUser && !needsProfileCompletion && username
  );

  const navigate = (next: ScreenId) => {
    setNotifPopoverOpen(false);
    if (
      next === 'admin_panel' &&
      (!currentUser || currentUser.uid !== AUTHORIZED_ADMIN_UID || !isAdmin)
    ) {
      return;
    }
    if (isAuthenticatedSession && (next === 'splash' || next === 'auth')) {
      setScreen('home');
      window.scrollTo({ top: 0 });
      return;
    }
    setHistory((prev) => [...prev, screen]);
    setScreen(next);
    window.scrollTo({ top: 0 });
  };

  const goBack = () => {
    setNotifPopoverOpen(false);
    const fallback: ScreenId = isAuthenticatedSession ? 'home' : 'splash';
    if (history.length === 0) {
      setScreen(fallback);
      return;
    }
    const filteredHistory = isAuthenticatedSession
      ? history.filter((item) => item !== 'splash' && item !== 'auth')
      : history;
    if (filteredHistory.length === 0) {
      setHistory([]);
      setScreen(fallback);
      return;
    }
    const next = filteredHistory[filteredHistory.length - 1];
    setHistory(filteredHistory.slice(0, -1));
    setScreen(next);
  };

  const registrationInProgressRef = useRef(false);
  const activeSessionLoadRef = useRef<{ uid: string; promise: Promise<void> } | null>(null);

  const loadUserSession = useCallback(async (user: User) => {
    if (activeSessionLoadRef.current?.uid === user.uid) {
      return activeSessionLoadRef.current.promise;
    }

    const loadPromise = (async () => {
      try {
        const publicSnap = await getDoc(doc(db, 'users', user.uid));
        if (publicSnap.exists()) {
          setUsername(String(publicSnap.data().username ?? ''));
          setNeedsProfileCompletion(false);

          const privSnap = await getDoc(doc(db, 'users', user.uid, 'private', 'info'));
          if (privSnap.exists()) {
            setPrivateInfo(privSnap.data() as PrivateUserInfo);
          }

          const settingsSnap = await getDoc(doc(db, 'users', user.uid, 'private', 'settings'));
          if (settingsSnap.exists()) {
            setUserSettings(settingsSnap.data() as UserSettings);
          }
        } else {
          setUsername(null);
          setPrivateInfo(null);
          setNeedsProfileCompletion(true);
        }

        if (user.uid !== AUTHORIZED_ADMIN_UID) {
          setIsAdmin(false);
          setAdminVerificationMethod('none');
        } else {
          try {
            const [tokenRes, adminDocRes] = await Promise.allSettled([
              user.getIdTokenResult(),
              getDoc(doc(db, 'admins', user.uid)),
            ]);
            const hasClaim =
              tokenRes.status === 'fulfilled' && tokenRes.value.claims.admin === true;
            const adminSnap =
              adminDocRes.status === 'fulfilled' ? adminDocRes.value : null;
            const adminData = adminSnap?.exists() ? adminSnap.data() : null;
            const hasDoc = Boolean(
              adminSnap?.exists() &&
                adminData?.active !== false &&
                adminData?.enabled !== false
            );
            setIsAdmin(hasClaim || hasDoc);
            setAdminVerificationMethod(
              hasClaim && hasDoc ? 'both' : hasClaim ? 'claim' : hasDoc ? 'doc' : 'none'
            );
          } catch {
            setIsAdmin(false);
            setAdminVerificationMethod('none');
          }
        }
      } catch (err) {
        console.warn('User session metadata notice:', err);
      } finally {
        activeSessionLoadRef.current = null;
        setAuthReady(true);
      }
    })();

    activeSessionLoadRef.current = { uid: user.uid, promise: loadPromise };
    return loadPromise;
  }, []);

  // 1. Auth State Observer
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (!user) {
        setUsername(null);
        setPrivateInfo(null);
        setUserSettings(DEFAULT_SETTINGS);
        setIsAdmin(false);
        setAdminVerificationMethod('none');
        setNeedsProfileCompletion(false);
        setAuthReady(true);
        return;
      }

      // Skip premature profile reads while registration transaction is still running
      if (registrationInProgressRef.current) {
        return;
      }

      await loadUserSession(user);
    });

    return () => unsub();
  }, [loadUserSession]);

  useEffect(() => {
    const syncNotifPrefs = () => {
      if (!currentUser) {
        setNotifMasterEnabled(true);
        setNotifFavoritesEnabled(true);
        setNotifAnnouncementsEnabled(true);
        return;
      }
      try {
        setNotifMasterEnabled(
          window.localStorage.getItem(`fethiyede_ara_notif_master_${currentUser.uid}`) !== 'false'
        );
        setNotifFavoritesEnabled(
          window.localStorage.getItem(`fethiyede_ara_notif_favorites_${currentUser.uid}`) !== 'false'
        );
        setNotifAnnouncementsEnabled(
          window.localStorage.getItem(`fethiyede_ara_notif_announcements_${currentUser.uid}`) !==
            'false'
        );
      } catch {
        setNotifMasterEnabled(true);
        setNotifFavoritesEnabled(true);
        setNotifAnnouncementsEnabled(true);
      }
    };
    syncNotifPrefs();
    window.addEventListener('fethiyede-ara-notif-prefs-changed', syncNotifPrefs);
    return () => {
      window.removeEventListener('fethiyede-ara-notif-prefs-changed', syncNotifPrefs);
    };
  }, [currentUser]);

  // Keep authenticated users on home instead of bouncing back to splash/auth
  useEffect(() => {
    if (isAuthenticatedSession && (screen === 'splash' || screen === 'auth')) {
      setHistory([]);
      setScreen('home');
    }
  }, [isAuthenticatedSession, screen]);

  // 2. Public Approved Listings Listener (client-side sort avoids composite index requirement)
  useEffect(() => {
    const q = query(
      collection(db, 'listings'),
      where('status', '==', 'approved')
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const items: Listing[] = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Listing, 'id'>),
          }))
          .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
        setApprovedListings(items);
        setListingsLoading(false);
      },
      (err) => {
        setListingsLoading(false);
        console.warn('Approved listings listener notice:', err);
      }
    );

    return () => unsub();
  }, []);

  // 3. Authenticated User Listeners (My Listings, Conversations, Deleted Conversations, Notifications)
  useEffect(() => {
    if (!authReady || !currentUser || needsProfileCompletion || !username) {
      setMyListings([]);
      setConversations([]);
      setDeletedConvRecords({});
      setDeletedConvsReady(false);
      setNotifications([]);
      return;
    }

    setDeletedConvRecords({});
    setDeletedConvsReady(false);

    const myQ = query(
      collection(db, 'listings'),
      where('ownerId', '==', currentUser.uid)
    );
    const unsubMy = onSnapshot(
      myQ,
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Listing, 'id'>) }))
          .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
        setMyListings(items);
      },
      (err) => {
        if (auth.currentUser) {
          console.warn('My listings listener notice:', err);
        }
      }
    );

    const convQ = query(
      collection(db, 'conversations'),
      where('participants', 'array-contains', currentUser.uid)
    );
    const unsubConv = onSnapshot(
      convQ,
      (snap) => {
        const items = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Conversation, 'id'>),
          }))
          .sort((a, b) => getTimestampMs(b.lastMessageAt) - getTimestampMs(a.lastMessageAt));
        setConversations(items);
      },
      (err) => {
        if (auth.currentUser) {
          console.warn('Conversations listener notice:', err);
        }
      }
    );

    const deletedConvsQ = collection(db, 'users', currentUser.uid, 'deletedConversations');
    const unsubDeletedConvs = onSnapshot(
      deletedConvsQ,
      (snap) => {
        const map: Record<string, DeletedConversationRecord> = {};
        for (const d of snap.docs) {
          map[d.id] = {
            id: d.id,
            ...(d.data() as Omit<DeletedConversationRecord, 'id'>),
          };
        }
        setDeletedConvRecords(map);
        setDeletedConvsReady(true);
      },
      (err) => {
        if (auth.currentUser) {
          console.warn('Deleted conversations listener notice:', err);
        }
        setDeletedConvsReady(true);
      }
    );

    const notifQ = query(
      collection(db, 'notifications'),
      where('userId', '==', currentUser.uid)
    );
    const unsubNotif = onSnapshot(
      notifQ,
      (snap) => {
        const items = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<AppNotification, 'id'>),
          }))
          .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
        setNotifications(items);
      },
      (err) => {
        if (auth.currentUser) {
          console.warn('Notifications listener notice:', err);
        }
      }
    );

    return () => {
      unsubMy();
      unsubConv();
      unsubDeletedConvs();
      unsubNotif();
    };
  }, [authReady, currentUser, needsProfileCompletion, username]);

  // 4. Admin Listeners (strictly gated on verified primary admin)
  useEffect(() => {
    if (!authReady || !currentUser || currentUser.uid !== AUTHORIZED_ADMIN_UID || !isAdmin) {
      setAdminListings([]);
      setAdminUsers([]);
      setAdminReports([]);
      setAdminLogs([]);
      return;
    }

    const listingsQ = query(collection(db, 'listings'), orderBy('createdAt', 'desc'));
    const unsubListings = onSnapshot(
      listingsQ,
      (snap) => {
        setAdminListings(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Listing, 'id'>) }))
        );
      },
      (err) => {
        if (auth.currentUser) {
          console.warn('Admin listings listener notice:', err);
        }
      }
    );

    const usersQ = query(collection(db, 'users'));
    const unsubUsers = onSnapshot(
      usersQ,
      (snap) => {
        const items = snap.docs
          .map((d) => {
            const data = d.data() as Partial<AdminUserRecord>;
            return {
              uid: data.uid ?? d.id,
              username: data.username ?? d.id.slice(0, 8),
              createdAt: data.createdAt,
              accountStatus: data.accountStatus,
              statusReason: data.statusReason,
              statusUpdatedAt: data.statusUpdatedAt,
              statusUpdatedBy: data.statusUpdatedBy,
            } satisfies AdminUserRecord;
          })
          .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
        setAdminUsers(items);
      },
      (err) => {
        if (auth.currentUser) {
          console.warn('Admin users listener notice:', err);
        }
      }
    );

    const reportsQ = query(collection(db, 'reports'));
    const unsubReports = onSnapshot(
      reportsQ,
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<UserReport, 'id'>) }))
          .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
        setAdminReports(items);
      },
      (err) => {
        if (auth.currentUser) {
          console.warn('Admin reports listener notice:', err);
        }
      }
    );

    const logsQ = query(collection(db, 'adminLogs'));
    const unsubLogs = onSnapshot(
      logsQ,
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AdminActionLog, 'id'>) }))
          .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
        setAdminLogs(items);
      },
      (err) => {
        if (auth.currentUser) {
          console.warn('Admin logs listener notice:', err);
        }
      }
    );

    return () => {
      unsubListings();
      unsubUsers();
      unsubReports();
      unsubLogs();
    };
  }, [authReady, currentUser, isAdmin]);

  // Route incomplete profiles to auth, and authenticated users away from splash/auth
  const effectiveScreen: ScreenId =
    authReady && currentUser
      ? needsProfileCompletion
        ? 'auth'
        : Boolean(username) && (screen === 'splash' || screen === 'auth')
        ? 'home'
        : screen
      : screen;

  const filteredHomeListings = approvedListings.filter((item) => {
    if (homeCategory !== 'all' && item.category !== homeCategory) return false;
    if (homeLocation !== 'all' && item.location !== homeLocation) return false;
    return true;
  });

  const visibleNotifications = !notifMasterEnabled
    ? []
    : notifications.filter((n) => {
        if (n.type === 'new_message' && !userSettings.notifyNewMessages) return false;
        if (
          (n.type === 'listing_approved' ||
            n.type === 'listing_rejected' ||
            n.type === 'listing_revision' ||
            n.type === 'listing_pending') &&
          !userSettings.notifyListingStatus
        ) {
          return false;
        }
        if (n.type === 'favorite_added' && !notifFavoritesEnabled) return false;
        if (n.type === 'announcement' && !notifAnnouncementsEnabled) return false;
        return true;
      });

  const unreadNotifications = visibleNotifications.filter((n) => !n.read).length;

  const toggleNotifPopover = () => {
    setNotifPopoverOpen((prev) => !prev);
  };

  const handleOpenListingById = async (listingId: string) => {
    const localMatch =
      approvedListings.find((l) => l.id === listingId) ??
      myListings.find((l) => l.id === listingId);
    if (localMatch) {
      handleOpenListing(localMatch);
      return;
    }
    const snap = await getDoc(doc(db, 'listings', listingId));
    if (snap.exists()) {
      handleOpenListing({
        id: snap.id,
        ...(snap.data() as Omit<Listing, 'id'>),
      });
    }
  };

  const handleOpenListing = (listing: Listing) => {
    try {
      const histKey = `fethiyede_ara_history_${currentUser?.uid ?? 'guest'}`;
      const rawHist = window.localStorage.getItem(histKey);
      const prevHist = rawHist ? (JSON.parse(rawHist) as string[]) : [];
      const nextHist = [
        listing.id,
        ...(Array.isArray(prevHist) ? prevHist.filter((id) => id !== listing.id) : []),
      ].slice(0, 30);
      window.localStorage.setItem(histKey, JSON.stringify(nextHist));

      const viewsKey = 'fethiyede_ara_listing_views';
      const rawViews = window.localStorage.getItem(viewsKey);
      const viewsMap = rawViews ? (JSON.parse(rawViews) as Record<string, number>) : {};
      viewsMap[listing.id] = (typeof viewsMap[listing.id] === 'number' ? viewsMap[listing.id] : 0) + 1;
      window.localStorage.setItem(viewsKey, JSON.stringify(viewsMap));
    } catch {
      // Ignore storage errors
    }
    setSelectedListing(listing);
    navigate('listing_detail');
  };

  const handleStartChat = async (listing: Listing) => {
    if (!currentUser || !username) {
      navigate('auth');
      return;
    }
    if (listing.ownerId === currentUser.uid) {
      return;
    }
    const convId = `${listing.id}_${currentUser.uid}`;
    const deletedRef = doc(db, 'users', currentUser.uid, 'deletedConversations', convId);

    const reopenDeletedChatIfNeeded = async () => {
      try {
        const localDeleted = deletedConvRecords[convId];
        if (localDeleted) {
          if (localDeleted.hidden) {
            await updateDoc(deletedRef, {
              hidden: false,
              updatedAt: serverTimestamp(),
            });
          }
          return;
        }
        if (!deletedConvsReady) {
          const deletedSnap = await getDoc(deletedRef);
          if (deletedSnap.exists() && deletedSnap.data().hidden === true) {
            await updateDoc(deletedRef, {
              hidden: false,
              updatedAt: serverTimestamp(),
            });
          }
        }
      } catch (err) {
        console.warn('Reopen deleted conversation notice:', err);
      }
    };

    const existingLocal = conversations.find((c) => c.id === convId);
    if (existingLocal) {
      await reopenDeletedChatIfNeeded();
      setActiveConversationId(convId);
      navigate('messages');
      return;
    }

    const convRef = doc(db, 'conversations', convId);
    const safeTitle = listing.title.trim().slice(0, 100) || 'İlan';
    const safeImage =
      listing.images[0] && listing.images[0].length <= 1024 ? listing.images[0] : '';

    try {
      await setDoc(convRef, {
        listingId: listing.id,
        listingTitle: safeTitle,
        listingPrice: typeof listing.price === 'number' && listing.price >= 0 ? listing.price : 0,
        ...(safeImage ? { listingImage: safeImage } : {}),
        buyerId: currentUser.uid,
        buyerUsername: username,
        sellerId: listing.ownerId,
        sellerUsername: listing.ownerUsername,
        participants: [currentUser.uid, listing.ownerId],
        lastMessage: '',
        lastMessageAt: serverTimestamp(),
        createdAt: serverTimestamp(),
      });
      await reopenDeletedChatIfNeeded();
      setActiveConversationId(convId);
      navigate('messages');
    } catch (err) {
      // If the conversation already exists on the server before local snapshot synced, open it cleanly
      try {
        const existingServer = await getDoc(convRef);
        if (existingServer.exists()) {
          await reopenDeletedChatIfNeeded();
          setActiveConversationId(convId);
          navigate('messages');
          return;
        }
      } catch {
        // Ignore fallback lookup failure and surface original write error below
      }
      handleFirestoreError(err, OperationType.WRITE, `conversations/${convId}`);
    }
  };

  const handleArchiveListing = async (listing: Listing) => {
    try {
      await updateDoc(doc(db, 'listings', listing.id), {
        status: 'archived',
        updatedAt: serverTimestamp(),
      });
      setSelectedListing({ ...listing, status: 'archived' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${listing.id}`);
    }
  };

  const showBottomNav =
    authReady &&
    (['home', 'categories', 'profile', 'messages', 'create_listing', 'settings'] as ScreenId[]).includes(
      effectiveScreen
    ) &&
    !(effectiveScreen === 'messages' && activeConversationId);

  const shouldShowAdBanner =
    authReady && effectiveScreen !== 'splash' && effectiveScreen !== 'auth';

  useEffect(() => {
    if (!isNativeAndroidAdMobSupported()) return;
    const unsubscribe = subscribeBannerHeight(setAdBannerHeight);
    return () => {
      unsubscribe();
      void cleanupNativeAndroidBanner();
    };
  }, []);

  useEffect(() => {
    if (!isNativeAndroidAdMobSupported()) return;

    let rafId = 0;
    let resizeObserver: ResizeObserver | null = null;

    const updateBannerPlacement = () => {
      const marginDp = showBottomNav ? measureBottomNavClearanceDp() : 0;
      void syncNativeAndroidBanner({
        visible: shouldShowAdBanner,
        marginDp,
      });
    };

    rafId = window.requestAnimationFrame(updateBannerPlacement);

    const navEl = showBottomNav
      ? document.querySelector<HTMLElement>('[data-bottom-nav="true"]')
      : null;
    if (navEl && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        updateBannerPlacement();
      });
      resizeObserver.observe(navEl);
    }

    window.addEventListener('resize', updateBannerPlacement);
    window.addEventListener('orientationchange', updateBannerPlacement);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', updateBannerPlacement);
      window.removeEventListener('orientationchange', updateBannerPlacement);
    };
  }, [shouldShowAdBanner, showBottomNav, effectiveScreen, isAdmin]);

  useEffect(() => {
    if (!isNativeAndroidAdMobSupported()) return;
    if (!authReady || effectiveScreen === 'splash' || effectiveScreen === 'auth') return;
    void preloadNativeAndroidRewardedAd();
  }, [authReady, effectiveScreen]);

  useEffect(() => {
    if (!isNativeAndroidPermissionsSupported()) return;
    if (!authReady || !currentUser || needsProfileCompletion || !username) return;
    if (effectiveScreen !== 'home') return;
    if (rewardedAdBusy || rewardedAdNotice) return;
    if (!notifMasterEnabled) return;
    if (!userSettings.notifyNewMessages && !userSettings.notifyListingStatus) return;
    if (notifPermissionCheckedRef.current === currentUser.uid) return;
    if (hasPromptedNotificationPermission(currentUser.uid)) {
      notifPermissionCheckedRef.current = currentUser.uid;
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
        const res = await getAndroidNotificationPermissionStatus();
        if (cancelled) return;
        notifPermissionCheckedRef.current = currentUser.uid;
        if (
          res.requiresRuntimePrompt &&
          (res.status === 'prompt' || res.status === 'prompt-with-rationale')
        ) {
          setNotifPermissionRationaleOpen(true);
        }
      })();
    }, 450);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    authReady,
    currentUser,
    needsProfileCompletion,
    username,
    effectiveScreen,
    rewardedAdBusy,
    rewardedAdNotice,
    notifMasterEnabled,
    userSettings.notifyNewMessages,
    userSettings.notifyListingStatus,
  ]);

  const handleApproveNotificationPermission = async () => {
    if (currentUser) {
      markNotificationPermissionPrompted(currentUser.uid);
    }
    setNotifPermissionRequesting(true);
    try {
      const res = await requestAndroidNotificationPermission();
      setNotifPermissionRationaleOpen(false);
      if (res.status !== 'granted' && res.status !== 'unavailable') {
        setNotifPermissionDeniedNotice(
          res.status === 'denied'
            ? 'Bildirim izni verilmedi. Uygulamayı sorunsuz kullanmaya devam edebilirsiniz; bildirimleri açmak isterseniz daha sonra Ayarlar > Bildirim Ayarları üzerinden cihaz ayarlarına geçebilirsiniz.'
            : 'Bildirim izni şu anda verilmedi. Uygulamayı kullanmaya devam edebilirsiniz; istediğiniz zaman Ayarlar > Bildirim Ayarları ekranından yeniden izin verebilirsiniz.'
        );
      }
    } finally {
      setNotifPermissionRequesting(false);
    }
  };

  const handleDismissNotificationPermission = () => {
    if (currentUser) {
      markNotificationPermissionPrompted(currentUser.uid);
    }
    setNotifPermissionRationaleOpen(false);
  };

  const handleCreateListingWithRewardedAd = async (source: 'home' | 'bottom_nav') => {
    setNotifPopoverOpen(false);
    if (rewardedAdFlowRef.current) return;

    if (effectiveScreen === 'create_listing' && !editingListing) {
      return;
    }

    if (!isNativeAndroidAdMobSupported()) {
      setEditingListing(null);
      if (source === 'home') {
        navigate('create_listing');
      } else {
        setHistory((prev) => [...prev, screen]);
        setScreen('create_listing');
        window.scrollTo({ top: 0 });
      }
      return;
    }

    rewardedAdFlowRef.current = true;
    setRewardedAdBusy(true);
    setRewardedAdNotice(null);

    try {
      const result = await showNativeAndroidRewardedAd();
      if (result.outcome === 'rewarded') {
        setEditingListing(null);
        if (source === 'home') {
          navigate('create_listing');
        } else {
          setHistory((prev) => [...prev, screen]);
          setScreen('create_listing');
          window.scrollTo({ top: 0 });
        }
        return;
      }

      if (result.outcome === 'cancelled') {
        setRewardedAdNotice({
          title: 'Reklam Tamamlanmadı',
          message:
            'İlan oluşturma ekranına geçebilmek için ödüllü reklamı sonuna kadar izlemeniz gerekir.',
          isError: false,
        });
        return;
      }

      if (result.outcome === 'error') {
        setRewardedAdNotice({
          title: 'Reklam Yüklenemedi',
          message: result.message,
          isError: true,
        });
      }
    } finally {
      rewardedAdFlowRef.current = false;
      setRewardedAdBusy(false);
    }
  };

  if (!authReady) {
    return <div className="min-h-[100dvh] w-full bg-[#011D41]" />;
  }

  return (
    <div
      className="min-h-screen bg-[#F8FAFC]"
      style={
        adBannerHeight > 0
          ? { paddingBottom: `${adBannerHeight}px`, backgroundColor: '#011D41' }
          : undefined
      }
    >
      {effectiveScreen === 'splash' && (
        <SplashScreen
          onGoToLogin={() => {
            setAuthInitialMode('login');
            navigate('auth');
          }}
          onGoToRegister={() => {
            setAuthInitialMode('register');
            navigate('auth');
          }}
        />
      )}

      {effectiveScreen === 'auth' && (
        <AuthScreen
          key={authInitialMode}
          initialMode={authInitialMode}
          onRegistrationStateChange={(inProgress) => {
            registrationInProgressRef.current = inProgress;
          }}
          onBack={goBack}
          onAuthSuccess={async () => {
            registrationInProgressRef.current = false;
            if (auth.currentUser) {
              setCurrentUser(auth.currentUser);
              await loadUserSession(auth.currentUser);
            }
            setHistory([]);
            setScreen('home');
          }}
        />
      )}

      {effectiveScreen === 'home' && (
        <HomeScreen
          listings={filteredHomeListings}
          loading={listingsLoading}
          currentUid={currentUser?.uid ?? null}
          selectedCategory={homeCategory}
          selectedLocation={homeLocation}
          unreadNotifications={unreadNotifications}
          onSelectCategory={setHomeCategory}
          onSelectLocation={setHomeLocation}
          onOpenSearch={(initialQuery) => {
            if (typeof initialQuery === 'string') {
              setSearchFilters({
                ...DEFAULT_FILTERS,
                query: initialQuery,
                location: homeLocation,
              });
            }
            navigate('search');
          }}
          onOpenCategoryPage={(catId) => {
            setSearchFilters({
              ...DEFAULT_FILTERS,
              category: catId,
              location: homeLocation,
            });
            navigate('search');
          }}
          onOpenCategories={() => navigate('categories')}
          onOpenNotifications={toggleNotifPopover}
          onOpenSettings={() => navigate('settings')}
          onSelectListing={handleOpenListing}
          onCreateListing={() => void handleCreateListingWithRewardedAd('home')}
          createListingDisabled={rewardedAdBusy}
        />
      )}

      {effectiveScreen === 'categories' && (
        <CategoriesScreen
          listings={approvedListings}
          unreadNotifications={unreadNotifications}
          onSearchClick={() => navigate('search')}
          onOpenNotifications={toggleNotifPopover}
          onOpenSettings={() => navigate('settings')}
          onSelectCategory={(catId) => {
            setSearchFilters({ ...DEFAULT_FILTERS, category: catId });
            navigate('search');
          }}
        />
      )}

      {effectiveScreen === 'search' && (
        <SearchScreen
          listings={approvedListings}
          filters={searchFilters}
          unreadNotifications={unreadNotifications}
          onChangeFilters={setSearchFilters}
          onBack={goBack}
          onOpenNotifications={toggleNotifPopover}
          onOpenSettings={() => navigate('settings')}
          onSelectListing={handleOpenListing}
        />
      )}

      {effectiveScreen === 'listing_detail' && selectedListing && (
        <ListingDetailScreen
          listing={selectedListing}
          currentUid={currentUser?.uid ?? null}
          onBack={goBack}
          onStartChat={handleStartChat}
          onEditListing={(listing) => {
            setEditingListing(listing);
            navigate('create_listing');
          }}
          onArchiveListing={handleArchiveListing}
          onRequireAuth={() => navigate('auth')}
        />
      )}

      {effectiveScreen === 'create_listing' && (
        <CreateListingScreen
          key={editingListing?.id ?? 'new'}
          currentUid={currentUser?.uid ?? null}
          currentUsername={username}
          editingListing={editingListing}
          unreadNotifications={unreadNotifications}
          onBack={() => {
            setEditingListing(null);
            goBack();
          }}
          onSubmitted={() => {
            setEditingListing(null);
            setHistory([]);
            setScreen('profile');
          }}
          onRequireAuth={() => navigate('auth')}
          onOpenNotifications={toggleNotifPopover}
          onOpenSettings={() => navigate('settings')}
        />
      )}

      {effectiveScreen === 'profile' && (
        <ProfileScreen
          currentUid={currentUser?.uid ?? null}
          username={username}
          privateInfo={privateInfo}
          isAdmin={isAdmin}
          myListings={myListings}
          approvedListings={approvedListings}
          unreadNotifications={unreadNotifications}
          currentUserPhotoUrl={currentUser?.photoURL ?? null}
          emailVerified={currentUser?.emailVerified ?? false}
          accountCreatedAt={currentUser?.metadata.creationTime ?? null}
          initialTab={profileInitialTab}
          onOpenNotifications={toggleNotifPopover}
          onOpenSettings={() => navigate('settings')}
          onOpenAdminPanel={() => navigate('admin_panel')}
          onSelectListing={handleOpenListing}
          onEditListing={(listing) => {
            setEditingListing(listing);
            navigate('create_listing');
          }}
          onCreateListing={() => {
            setEditingListing(null);
            navigate('create_listing');
          }}
          onRequireAuth={() => navigate('auth')}
        />
      )}

      {effectiveScreen === 'messages' && (
        <MessagesScreen
          currentUid={currentUser?.uid ?? null}
          currentUsername={username}
          conversations={conversations}
          deletedConvRecords={deletedConvRecords}
          deletedConvsReady={deletedConvsReady}
          listings={approvedListings}
          notifications={notifications}
          unreadNotifications={unreadNotifications}
          activeConversationId={activeConversationId}
          onSelectConversation={setActiveConversationId}
          onRequireAuth={() => navigate('auth')}
          onOpenListingById={handleOpenListingById}
          onOpenNotifications={toggleNotifPopover}
          onOpenSettings={() => navigate('settings')}
        />
      )}

      {effectiveScreen === 'notifications' && (
        <NotificationsScreen
          currentUid={currentUser?.uid ?? null}
          notifications={visibleNotifications}
          listings={[...approvedListings, ...myListings]}
          unreadNotifications={unreadNotifications}
          onBack={goBack}
          onOpenSettings={() => navigate('settings')}
          onRequireAuth={() => navigate('auth')}
          onOpenProfile={() => {
            setProfileInitialTab('my_listings');
            navigate('profile');
          }}
          onOpenConversationById={(convId) => {
            setActiveConversationId(convId);
            navigate('messages');
          }}
          onOpenListingById={handleOpenListingById}
        />
      )}

      {effectiveScreen === 'settings' && (
        <SettingsMenuScreen
          unreadNotifications={unreadNotifications}
          onBack={goBack}
          onNavigate={(target) => {
            if (
              !currentUser &&
              (target === 'message_settings' || target === 'notification_settings')
            ) {
              navigate('auth');
              return;
            }
            navigate(target);
          }}
          onOpenNotifications={toggleNotifPopover}
          onOpenMyListings={() => {
            setProfileInitialTab('my_listings');
            navigate('profile');
          }}
          onOpenFavorites={() => {
            setProfileInitialTab('favorites');
            navigate('profile');
          }}
          onLoggedOut={() => {
            setNotifPopoverOpen(false);
            setCurrentUser(null);
            setUsername(null);
            setPrivateInfo(null);
            setUserSettings(DEFAULT_SETTINGS);
            setIsAdmin(false);
            setAdminVerificationMethod('none');
            setNeedsProfileCompletion(false);
            setHistory([]);
            setScreen('splash');
          }}
        />
      )}

      {effectiveScreen === 'privacy_security' && (
        <PrivacySecurityScreen
          currentUid={currentUser?.uid ?? null}
          privateInfo={privateInfo}
          settings={userSettings}
          unreadNotifications={unreadNotifications}
          onBack={goBack}
          onOpenNotifications={toggleNotifPopover}
          onOpenSettings={() => navigate('settings')}
          onOpenNotificationSettings={() => {
            if (!currentUser) {
              navigate('auth');
              return;
            }
            navigate('notification_settings');
          }}
          onUpdateSettings={setUserSettings}
          onRequireAuth={() => navigate('auth')}
          onLoggedOut={() => {
            setNotifPopoverOpen(false);
            setCurrentUser(null);
            setUsername(null);
            setPrivateInfo(null);
            setUserSettings(DEFAULT_SETTINGS);
            setIsAdmin(false);
            setAdminVerificationMethod('none');
            setNeedsProfileCompletion(false);
            setHistory([]);
            setScreen('splash');
          }}
        />
      )}

      {effectiveScreen === 'message_settings' && currentUser && (
        <MessageSettingsScreen
          uid={currentUser.uid}
          settings={userSettings}
          onUpdateLocal={setUserSettings}
          onBack={goBack}
          unreadNotifications={unreadNotifications}
          onOpenNotifications={toggleNotifPopover}
        />
      )}

      {effectiveScreen === 'notification_settings' && currentUser && (
        <NotificationSettingsScreen
          uid={currentUser.uid}
          settings={userSettings}
          onUpdateLocal={setUserSettings}
          onBack={goBack}
          unreadNotifications={unreadNotifications}
          onOpenNotifications={toggleNotifPopover}
        />
      )}

      {effectiveScreen === 'about' && (
        <AboutScreen
          unreadNotifications={unreadNotifications}
          onBack={goBack}
          onOpenNotifications={toggleNotifPopover}
          onOpenSettings={() => navigate('settings')}
        />
      )}

      {effectiveScreen === 'admin_panel' && (
        <AdminPanelScreen
          currentUid={currentUser?.uid ?? null}
          currentEmail={currentUser?.email ?? null}
          isAdmin={isAdmin}
          adminVerificationMethod={adminVerificationMethod}
          allListings={adminListings}
          allUsers={adminUsers}
          reports={adminReports}
          adminLogs={adminLogs}
          unreadNotifications={unreadNotifications}
          onBack={goBack}
          onSelectListing={handleOpenListing}
          onOpenNotifications={toggleNotifPopover}
          onLoggedOut={() => {
            setNotifPopoverOpen(false);
            setCurrentUser(null);
            setUsername(null);
            setPrivateInfo(null);
            setUserSettings(DEFAULT_SETTINGS);
            setIsAdmin(false);
            setAdminVerificationMethod('none');
            setNeedsProfileCompletion(false);
            setHistory([]);
            setScreen('splash');
          }}
        />
      )}

      <NotificationPopover
        open={notifPopoverOpen && effectiveScreen !== 'notifications'}
        currentUid={currentUser?.uid ?? null}
        notifications={visibleNotifications}
        listings={[...approvedListings, ...myListings]}
        onClose={() => setNotifPopoverOpen(false)}
        onSeeAll={() => navigate('notifications')}
        onOpenProfile={() => {
          setProfileInitialTab('my_listings');
          navigate('profile');
        }}
        onOpenConversationById={(convId) => {
          setActiveConversationId(convId);
          navigate('messages');
        }}
        onOpenListingById={handleOpenListingById}
        onRequireAuth={() => navigate('auth')}
      />

      {showBottomNav && (
        <BottomNav
          activeScreen={effectiveScreen}
          showAdminTab={Boolean(
            authReady && currentUser && currentUser.uid === AUTHORIZED_ADMIN_UID && isAdmin
          )}
          disableCreateListing={rewardedAdBusy}
          variant={
            effectiveScreen === 'home' ||
            effectiveScreen === 'categories' ||
            effectiveScreen === 'create_listing' ||
            effectiveScreen === 'messages' ||
            effectiveScreen === 'profile' ||
            effectiveScreen === 'settings'
              ? 'dark'
              : 'light'
          }
          onNavigate={(target) => {
            setNotifPopoverOpen(false);
            if (target === 'admin_panel') {
              navigate('admin_panel');
              return;
            }
            if (target === 'create_listing') {
              void handleCreateListingWithRewardedAd('bottom_nav');
              return;
            }
            if (target === 'messages') {
              setActiveConversationId(null);
            }
            if (target === 'profile') {
              setProfileInitialTab('my_listings');
            }
            setScreen(target);
          }}
        />
      )}

      {rewardedAdBusy && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="rounded-2xl bg-[#042143] border border-[#22D3EE]/60 shadow-[0_14px_36px_rgba(0,0,0,0.6)] px-5 py-4 flex items-center gap-3 text-white">
            <Loader2 className="w-5 h-5 text-[#22D3EE] animate-spin shrink-0" />
            <span className="text-sm font-semibold">Ödüllü reklam hazırlanıyor...</span>
          </div>
        </div>
      )}

      {rewardedAdNotice && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="rewarded-ad-notice-title"
            className="w-full max-w-sm rounded-[22px] bg-[#042143] border border-[#22D3EE]/60 shadow-[0_16px_42px_rgba(0,0,0,0.65)] p-5 space-y-4 text-white"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <AlertCircle
                  className={`w-5 h-5 shrink-0 ${
                    rewardedAdNotice.isError ? 'text-red-400' : 'text-[#FBBF24]'
                  }`}
                />
                <h2
                  id="rewarded-ad-notice-title"
                  className="font-display text-base font-bold text-white"
                >
                  {rewardedAdNotice.title}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Kapat"
                onClick={() => setRewardedAdNotice(null)}
                className="w-8 h-8 rounded-full bg-[#062B52] border border-[#22D3EE]/40 flex items-center justify-center text-white/80 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
              {rewardedAdNotice.message}
            </p>

            <button
              type="button"
              onClick={() => setRewardedAdNotice(null)}
              className="w-full min-h-[42px] rounded-full bg-gradient-to-r from-[#FFAE19] via-[#F97316] to-[#EA580C] text-white text-xs font-bold shadow-[0_4px_14px_rgba(249,115,22,0.4)] hover:brightness-105 active:scale-[0.99] transition-all"
            >
              Tamam
            </button>
          </div>
        </div>
      )}

      {notifPermissionRationaleOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="notif-perm-rationale-title"
            className="w-full max-w-sm rounded-[22px] bg-[#042143] border border-[#22D3EE]/60 shadow-[0_16px_42px_rgba(0,0,0,0.65)] p-5 space-y-4 text-white"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-[#22D3EE]/15 border border-[#22D3EE]/60 flex items-center justify-center shrink-0">
                  <Bell className="w-4.5 h-4.5 text-[#22D3EE]" aria-hidden="true" />
                </div>
                <h2
                  id="notif-perm-rationale-title"
                  className="font-display text-base font-bold text-white"
                >
                  Bildirim İzni
                </h2>
              </div>
              <button
                type="button"
                aria-label="Kapat"
                disabled={notifPermissionRequesting}
                onClick={handleDismissNotificationPermission}
                className="w-8 h-8 rounded-full bg-[#062B52] border border-[#22D3EE]/40 flex items-center justify-center text-white/80 hover:text-white disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
              Yeni sohbet mesajları ile ilanlarınızın onay ve durum güncellemelerinden zamanında
              haberdar olabilmeniz için bildirim izni istiyoruz. Bu izni istemezseniz uygulamayı
              kullanmaya devam edebilirsiniz.
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={notifPermissionRequesting}
                onClick={handleDismissNotificationPermission}
                className="min-h-[42px] rounded-full border border-[#22D3EE]/45 text-white text-xs font-semibold hover:bg-white/5 disabled:opacity-50"
              >
                Şimdi Değil
              </button>
              <button
                type="button"
                disabled={notifPermissionRequesting}
                onClick={() => void handleApproveNotificationPermission()}
                className="min-h-[42px] rounded-full bg-gradient-to-r from-[#FFAE19] via-[#F97316] to-[#EA580C] text-white text-xs font-bold shadow-[0_4px_14px_rgba(249,115,22,0.4)] hover:brightness-105 active:scale-[0.99] transition-all disabled:opacity-50"
              >
                {notifPermissionRequesting ? 'Bekleniyor...' : 'İzin Ver'}
              </button>
            </div>
          </div>
        </div>
      )}

      {notifPermissionDeniedNotice && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="notif-perm-denied-title"
            className="w-full max-w-sm rounded-[22px] bg-[#042143] border border-[#22D3EE]/60 shadow-[0_16px_42px_rgba(0,0,0,0.65)] p-5 space-y-4 text-white"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-5 h-5 text-[#FBBF24] shrink-0" aria-hidden="true" />
                <h2
                  id="notif-perm-denied-title"
                  className="font-display text-base font-bold text-white"
                >
                  Bildirim İzni Verilmedi
                </h2>
              </div>
              <button
                type="button"
                aria-label="Kapat"
                onClick={() => setNotifPermissionDeniedNotice(null)}
                className="w-8 h-8 rounded-full bg-[#062B52] border border-[#22D3EE]/40 flex items-center justify-center text-white/80 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
              {notifPermissionDeniedNotice}
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setNotifPermissionDeniedNotice(null);
                  void openAndroidAppNotificationSettings();
                }}
                className="min-h-[42px] rounded-full border border-[#22D3EE]/45 text-white text-xs font-semibold hover:bg-white/5"
              >
                Cihaz Ayarları
              </button>
              <button
                type="button"
                onClick={() => setNotifPermissionDeniedNotice(null)}
                className="min-h-[42px] rounded-full bg-gradient-to-r from-[#FFAE19] via-[#F97316] to-[#EA580C] text-white text-xs font-bold shadow-[0_4px_14px_rgba(249,115,22,0.4)] hover:brightness-105 active:scale-[0.99] transition-all"
              >
                Tamam
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
