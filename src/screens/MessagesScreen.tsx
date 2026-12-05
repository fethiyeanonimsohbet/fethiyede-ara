import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Ban,
  Bell,
  CheckCheck,
  ChevronRight,
  ExternalLink,
  Image as ImageIcon,
  MessageCircle,
  MoreHorizontal,
  MoreVertical,
  Package,
  Search,
  Send,
  Settings,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  AppNotification,
  ChatMessage,
  Conversation,
  DeletedConversationRecord,
  formatPriceTRY,
  Listing,
} from '../types';

interface MessagesScreenProps {
  currentUid: string | null;
  currentUsername: string | null;
  conversations: Conversation[];
  deletedConvRecords?: Record<string, DeletedConversationRecord>;
  deletedConvsReady?: boolean;
  listings?: Listing[];
  notifications?: AppNotification[];
  unreadNotifications?: number;
  activeConversationId: string | null;
  onSelectConversation: (convId: string | null) => void;
  onRequireAuth: () => void;
  onOpenListingById?: (listingId: string) => void;
  onOpenNotifications?: () => void;
  onOpenSettings?: () => void;
}

function toDateValue(value: unknown): Date | null {
  if (!value) return null;
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate();
  }
  if (value instanceof Date) return value;
  if (typeof value === 'number') return new Date(value);
  return null;
}

function formatMessageListTime(value: unknown): string {
  const date = toDateValue(value);
  if (!date) return '';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday);
  startOfYesterday.setDate(startOfToday.getDate() - 1);

  const timeStr = new Intl.DateTimeFormat('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);

  if (date >= startOfToday) {
    return timeStr;
  }
  if (date >= startOfYesterday) {
    return `Dün ${timeStr}`;
  }

  const dateStr = new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
  }).format(date);
  return `${dateStr} ${timeStr}`;
}

function formatChatMessageTime(value: unknown): string {
  const date = toDateValue(value) ?? new Date();
  return new Intl.DateTimeFormat('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function parseChatMessageContent(rawText: string): { imageUrl: string | null; caption: string } {
  if (!rawText.startsWith('[img]')) {
    return { imageUrl: null, caption: rawText };
  }
  const rest = rawText.slice(5);
  const newlineIdx = rest.indexOf('\n');
  if (newlineIdx === -1) {
    return { imageUrl: rest.trim() || null, caption: '' };
  }
  return {
    imageUrl: rest.slice(0, newlineIdx).trim() || null,
    caption: rest.slice(newlineIdx + 1).trim(),
  };
}

function loadBlockedUserIds(uid: string | null): string[] {
  if (!uid) return [];
  try {
    const raw = window.localStorage.getItem(`fethiyede_ara_blocked_${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveBlockedUserIds(uid: string | null, ids: string[]): void {
  if (!uid) return;
  try {
    window.localStorage.setItem(`fethiyede_ara_blocked_${uid}`, JSON.stringify(ids));
  } catch {
    // Ignore storage write errors
  }
}

function toFirestoreTimestamp(value: unknown): Timestamp | null {
  if (!value) return null;
  if (value instanceof Timestamp) return value;
  if (
    typeof value === 'object' &&
    value !== null &&
    'seconds' in value &&
    'nanoseconds' in value &&
    typeof (value as { seconds: unknown }).seconds === 'number' &&
    typeof (value as { nanoseconds: unknown }).nanoseconds === 'number'
  ) {
    const ts = value as { seconds: number; nanoseconds: number };
    return new Timestamp(ts.seconds, ts.nanoseconds);
  }
  return null;
}

function getDeletedCutoffMs(record?: DeletedConversationRecord): number {
  if (!record) return 0;
  return toDateValue(record.deletedAt)?.getTime() ?? 0;
}

const ChatImageAttachment: React.FC<{
  imageUrl: string;
  alt: string;
  borderClass: string;
}> = ({ imageUrl, alt, borderClass }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`mb-1.5 rounded-xl border ${borderClass} bg-[#021936]/60 px-3 py-2.5 flex items-center gap-2 text-xs text-white/75`}
      >
        <ImageIcon className="w-4 h-4 text-[#22D3EE] shrink-0" />
        <span>Fotoğraf artık mevcut değil</span>
      </div>
    );
  }

  return (
    <a
      href={imageUrl}
      target="_blank"
      rel="noreferrer"
      className={`block mb-1.5 rounded-xl overflow-hidden border ${borderClass}`}
    >
      <img
        src={imageUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="max-h-56 w-full object-cover"
      />
    </a>
  );
};

const ConversationAvatar: React.FC<{
  username: string;
  avatarUrl?: string;
  isOnline?: boolean;
  size?: 'sm' | 'md';
}> = ({ username, avatarUrl, isOnline = false, size = 'md' }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const dimClass = size === 'sm' ? 'w-8 h-8' : 'w-12 h-12';
  const iconClass = size === 'sm' ? 'w-4 h-4' : 'w-6 h-6';

  return (
    <div className={`relative ${dimClass} shrink-0`}>
      {avatarUrl && !imgFailed ? (
        <img
          src={avatarUrl}
          alt={username}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`${dimClass} rounded-full object-cover border-2 border-white/85 bg-[#083059]`}
        />
      ) : (
        <div
          className={`${dimClass} rounded-full bg-gradient-to-br from-[#0F4C81] to-[#062547] border-2 border-white/80 text-white flex items-center justify-center shadow-[0_2px_10px_rgba(0,0,0,0.28)]`}
        >
          <UserIcon className={`${iconClass} text-[#67E8F9]`} />
        </div>
      )}
      {isOnline && size === 'md' && (
        <span
          aria-label="Çevrimiçi"
          className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-[#22C55E] border-2 border-[#032043] shadow-[0_0_6px_rgba(34,197,94,0.8)]"
        />
      )}
    </div>
  );
};

export const MessagesScreen: React.FC<MessagesScreenProps> = ({
  currentUid,
  currentUsername,
  conversations,
  deletedConvRecords = {},
  deletedConvsReady = true,
  listings = [],
  notifications = [],
  unreadNotifications = 0,
  activeConversationId,
  onSelectConversation,
  onRequireAuth,
  onOpenListingById,
  onOpenNotifications,
  onOpenSettings,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState('');
  const [chatNotice, setChatNotice] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [blockConfirmOpen, setBlockConfirmOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Dolandırıcılık / Şüpheli Davranış');
  const [reportDetails, setReportDetails] = useState('');
  const [blockedIds, setBlockedIds] = useState<string[]>(() => loadBlockedUserIds(currentUid));
  const [openListMenuConvId, setOpenListMenuConvId] = useState<string | null>(null);
  const [deleteTargetConv, setDeleteTargetConv] = useState<Conversation | null>(null);
  const [deletingConv, setDeletingConv] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [thumbFailed, setThumbFailed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const activeConv = conversations.find((c) => c.id === activeConversationId) ?? null;
  const activeDeletedRecord = activeConversationId
    ? deletedConvRecords[activeConversationId]
    : undefined;
  const activeDeletedAtTs = toFirestoreTimestamp(activeDeletedRecord?.deletedAt);
  const activeDeletedAtMs = activeDeletedAtTs ? activeDeletedAtTs.toMillis() : null;
  const hasPendingDeletedTimestamp = Boolean(activeDeletedRecord && !activeDeletedAtTs);

  useEffect(() => {
    setBlockedIds(loadBlockedUserIds(currentUid));
    setOpenListMenuConvId(null);
    setDeleteTargetConv(null);
    setDeleteError('');
  }, [currentUid]);

  useEffect(() => {
    setMenuOpen(false);
    setProfileModalOpen(false);
    setBlockConfirmOpen(false);
    setReportModalOpen(false);
    setChatError('');
    setChatNotice('');
    setThumbFailed(false);
  }, [activeConversationId]);

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!currentUid || !activeConversationId || hasPendingDeletedTimestamp) {
      setMessages([]);
      return;
    }

    const path = `conversations/${activeConversationId}/messages`;
    const messagesRef = collection(db, path);
    const cutoffTs =
      activeDeletedAtMs !== null ? Timestamp.fromMillis(activeDeletedAtMs) : null;
    const q = cutoffTs
      ? query(messagesRef, where('createdAt', '>', cutoffTs), orderBy('createdAt', 'asc'))
      : query(messagesRef, orderBy('createdAt', 'asc'));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ChatMessage[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ChatMessage, 'id'>),
        }));
        setMessages(list);
      },
      (err) => {
        if (auth.currentUser) {
          console.warn('Messages listener notice:', err);
        }
      }
    );

    return () => unsub();
  }, [currentUid, activeConversationId, activeDeletedAtMs, hasPendingDeletedTimestamp]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const visibleConversations = useMemo(() => {
    if (!deletedConvsReady) return [];
    return conversations.filter((conv) => {
      const record = deletedConvRecords[conv.id];
      if (!record) return true;
      if (!record.deletedAt) {
        return !record.hidden;
      }
      const deletedAtMs = getDeletedCutoffMs(record);
      const lastMsgMs = toDateValue(conv.lastMessageAt ?? conv.createdAt)?.getTime() ?? 0;
      if (lastMsgMs > deletedAtMs) {
        return true;
      }
      return !record.hidden;
    });
  }, [conversations, deletedConvRecords, deletedConvsReady]);

  const unreadCountByConv = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of notifications) {
      if (!item.read && item.type === 'new_message' && item.conversationId) {
        map.set(item.conversationId, (map.get(item.conversationId) ?? 0) + 1);
      }
    }
    return map;
  }, [notifications]);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    if (!q) return visibleConversations;
    return visibleConversations.filter((conv) => {
      const otherUsername =
        conv.buyerId === currentUid ? conv.sellerUsername : conv.buyerUsername;
      const deletedAtMs = getDeletedCutoffMs(deletedConvRecords[conv.id]);
      const lastMsgMs = toDateValue(conv.lastMessageAt ?? conv.createdAt)?.getTime() ?? 0;
      const hasVisibleLastMsg = deletedAtMs === 0 || lastMsgMs > deletedAtMs;
      const visibleLastMsg = hasVisibleLastMsg ? conv.lastMessage : '';
      const haystack = `${otherUsername} ${visibleLastMsg} ${conv.listingTitle}`.toLocaleLowerCase(
        'tr-TR'
      );
      return haystack.includes(q);
    });
  }, [visibleConversations, currentUid, searchQuery, deletedConvRecords]);

  const handleConfirmDeleteConversation = async () => {
    if (!currentUid || !deleteTargetConv || deletingConv) return;
    const targetConvId = deleteTargetConv.id;
    setDeletingConv(true);
    setDeleteError('');

    try {
      const deletedRef = doc(db, 'users', currentUid, 'deletedConversations', targetConvId);
      const hasExistingRecord =
        Boolean(deletedConvRecords[targetConvId]) || (await getDoc(deletedRef)).exists();

      const ownNotifs = notifications.filter(
        (n) => n.userId === currentUid && n.conversationId === targetConvId
      );

      const batch = writeBatch(db);
      if (hasExistingRecord) {
        batch.update(deletedRef, {
          hidden: true,
          deletedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(deletedRef, {
          userId: currentUid,
          conversationId: targetConvId,
          hidden: true,
          deletedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const maxNotifsInFirstBatch = 490;
      ownNotifs.slice(0, maxNotifsInFirstBatch).forEach((notif) => {
        batch.delete(doc(db, 'notifications', notif.id));
      });
      await batch.commit();

      for (let i = maxNotifsInFirstBatch; i < ownNotifs.length; i += 490) {
        const extraBatch = writeBatch(db);
        ownNotifs.slice(i, i + 490).forEach((notif) => {
          extraBatch.delete(doc(db, 'notifications', notif.id));
        });
        await extraBatch.commit();
      }

      if (activeConversationId === targetConvId) {
        onSelectConversation(null);
      }
      setDeleteTargetConv(null);
    } catch (err) {
      console.warn('Conversation delete error:', err);
      setDeleteError('Sohbet silinirken bir hata oluştu. Lütfen tekrar deneyin.');
    } finally {
      setDeletingConv(false);
    }
  };

  const handleOpenConversation = async (convId: string) => {
    onSelectConversation(convId);

    const unreadForConv = notifications.filter(
      (n) => !n.read && n.type === 'new_message' && n.conversationId === convId
    );
    for (const notif of unreadForConv) {
      try {
        await updateDoc(doc(db, 'notifications', notif.id), { read: true });
      } catch (err) {
        console.warn('Notification mark-read notice:', err);
      }
    }
  };

  const renderDarkHeaderShell = (content: React.ReactNode) => (
    <div className="min-h-[100dvh] w-full bg-[#011D41] text-white relative overflow-x-hidden pb-28">
      {/* Top-Left Turquoise & Orange Wave Detail */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 280"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-0 left-0 w-[56%] max-w-[360px] h-[96px] sm:h-[118px] z-0"
      >
        <defs>
          <linearGradient id="msgTopOrangeGrad" x1="0%" y1="50%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="55%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#C2410C" />
          </linearGradient>
          <linearGradient id="msgTopTealBack" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0E7490" />
            <stop offset="50%" stopColor="#0891B2" />
            <stop offset="100%" stopColor="#022C4D" />
          </linearGradient>
          <linearGradient id="msgTopCyanFront" x1="0%" y1="20%" x2="100%" y2="80%">
            <stop offset="0%" stopColor="#033F63" />
            <stop offset="55%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
        <path d="M0,130 C95,120 190,85 280,45 L0,255 Z" fill="url(#msgTopOrangeGrad)" />
        <path d="M0,0 L560,0 C410,90 220,165 0,152 Z" fill="url(#msgTopTealBack)" />
        <path d="M0,0 L390,0 C285,78 145,132 0,122 Z" fill="url(#msgTopCyanFront)" />
      </svg>

      <div className="relative z-10 max-w-3xl mx-auto">
        {/* Top Brand Header */}
        <header className="px-3.5 pt-2.5 pb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <img
              src="/assets/splash/logo.webp"
              alt="Fethiyede Ara logosu"
              width={384}
              height={304}
              decoding="async"
              fetchPriority="high"
              className="w-[52px] sm:w-[58px] h-auto shrink-0 select-none pointer-events-none"
            />
            <div className="flex flex-col items-start min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-[20px] sm:text-[22px] font-extrabold italic tracking-tight text-white leading-none whitespace-nowrap">
                  Fethiyede
                </span>
                <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-lg bg-gradient-to-br from-[#22D3EE] to-[#0891B2] -skew-x-6 shadow-sm shrink-0">
                  <span className="font-display text-[20px] sm:text-[22px] font-extrabold italic tracking-tight text-white leading-none skew-x-6">
                    Ara
                  </span>
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1.5 max-w-full">
                <span className="w-3 h-[1.5px] rounded-full bg-[#F97316] shrink-0" />
                <p className="text-[9.5px] sm:text-[10.5px] font-semibold italic text-white/95 tracking-wide whitespace-nowrap truncate">
                  İkinci El Eşya İlan Platformu
                </p>
                <span className="w-3 h-[1.5px] rounded-full bg-[#F97316] shrink-0" />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label="Bildirimler"
              className="relative min-w-[42px] min-h-[42px] rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
            >
              <Bell className="w-6 h-6 stroke-[1.9]" />
              {unreadNotifications > 0 ? (
                <span className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F97316] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-sm">
                  {unreadNotifications > 99 ? '99+' : unreadNotifications}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Ayarlar"
              className="min-w-[42px] min-h-[42px] rounded-full bg-[#06294B]/80 border border-[#22D3EE]/50 flex items-center justify-center text-white hover:bg-[#0B3966] shadow-[0_0_10px_rgba(34,211,238,0.18)] active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
            >
              <Settings className="w-5 h-5 stroke-[1.9]" />
            </button>
          </div>
        </header>

        {content}
      </div>
    </div>
  );

  if (!currentUid || !currentUsername) {
    return renderDarkHeaderShell(
      <main className="px-3.5 py-8 max-w-md mx-auto">
        <div className="rounded-[22px] bg-gradient-to-b from-[#062B52]/95 to-[#021936]/98 border border-[#22D3EE]/55 shadow-[0_0_24px_rgba(34,211,238,0.14)] p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#22D3EE]/35 to-[#0891B2]/55 border border-[#22D3EE] shadow-[0_0_16px_rgba(34,211,238,0.45)] flex items-center justify-center mx-auto text-white">
            <MessageCircle className="w-6 h-6" />
          </div>
          <h1 className="font-display text-lg font-bold text-white">
            Mesajlar için Giriş Yapın
          </h1>
          <p className="text-sm text-white/80 leading-relaxed">
            İlan sahipleriyle veya alıcılarla yazışmak için hesabınıza giriş yapın.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#FFAE19] via-[#F97316] to-[#EA580C] hover:brightness-105 text-white text-sm font-bold shadow-[0_6px_18px_rgba(249,115,22,0.45)] transition-all active:scale-[0.99]"
          >
            Giriş Yap veya Kayıt Ol
          </button>
        </div>
      </main>
    );
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || sending) return;

    const recipientId =
      activeConv.buyerId === currentUid ? activeConv.sellerId : activeConv.buyerId;

    if (blockedIds.includes(recipientId)) {
      setChatError('Bu kullanıcıyı engellediniz. Mesaj göndermek için engeli kaldırın.');
      return;
    }

    const cleanText = text.trim().slice(0, 500);
    if (!cleanText) return;

    setChatError('');
    setSending(true);
    setText('');

    const msgPath = `conversations/${activeConv.id}/messages`;

    try {
      await addDoc(collection(db, msgPath), {
        senderId: currentUid,
        senderUsername: currentUsername,
        text: cleanText,
        createdAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'conversations', activeConv.id), {
        lastMessage: cleanText,
        lastMessageAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'notifications'), {
        userId: recipientId,
        type: 'new_message',
        title: `@${currentUsername} size mesaj gönderdi`,
        body: `${activeConv.listingTitle}: ${cleanText.slice(0, 120)}`,
        listingId: activeConv.listingId,
        conversationId: activeConv.id,
        read: false,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, msgPath);
    } finally {
      setSending(false);
    }
  };

  if (activeConv) {
    const otherUid =
      activeConv.buyerId === currentUid ? activeConv.sellerId : activeConv.buyerId;
    const otherUsername =
      activeConv.buyerId === currentUid
        ? activeConv.sellerUsername
        : activeConv.buyerUsername;
    const convMeta = activeConv as Conversation & {
      otherAvatarUrl?: string;
      otherOnline?: boolean;
    };
    const matchedListing = listings.find((l) => l.id === activeConv.listingId);
    const listingThumbUrl =
      !thumbFailed
        ? activeConv.listingImage || matchedListing?.images?.[0] || null
        : null;
    const isBlocked = blockedIds.includes(otherUid);
    const isOnline = convMeta.otherOnline === true;
    const otherUserListings = listings.filter(
      (l) => l.ownerId === otherUid && l.status === 'approved'
    );

    const handleToggleBlock = () => {
      if (isBlocked) {
        const next = blockedIds.filter((id) => id !== otherUid);
        setBlockedIds(next);
        saveBlockedUserIds(currentUid, next);
        setBlockConfirmOpen(false);
        setChatNotice(`${otherUsername} kullanıcısının engeli kaldırıldı.`);
      } else {
        const next = [...blockedIds, otherUid];
        setBlockedIds(next);
        saveBlockedUserIds(currentUid, next);
        setBlockConfirmOpen(false);
        setChatNotice(`${otherUsername} engellendi.`);
      }
    };

    const handleSubmitReport = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!currentUid || !currentUsername) return;
      const cleanDetails = reportDetails.trim().slice(0, 600);
      const cleanReason = reportReason.trim().slice(0, 120) || 'Diğer';
      setReportModalOpen(false);
      setReportDetails('');
      try {
        await addDoc(collection(db, 'reports'), {
          reporterId: currentUid,
          reporterUsername: currentUsername,
          reportedUserId: otherUid,
          reportedUsername: otherUsername,
          listingId: activeConv.listingId,
          listingTitle: activeConv.listingTitle.slice(0, 100),
          reason: cleanReason,
          details: cleanDetails,
          status: 'open',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setChatNotice(
          `${otherUsername} hakkındaki şikâyetiniz (${cleanReason}) yönetici incelemesi için kaydedildi.`
        );
      } catch {
        setChatNotice(
          `${otherUsername} hakkındaki şikâyetiniz kaydedilemedi. Lütfen tekrar deneyin.`
        );
      }
    };

    return (
      <div className="min-h-[100dvh] w-full bg-[#011D41] text-white flex flex-col relative overflow-x-hidden">
        {/* Top-Left Turquoise & Orange Wave Detail */}
        <svg
          aria-hidden="true"
          viewBox="0 0 600 280"
          preserveAspectRatio="none"
          className="pointer-events-none absolute top-0 left-0 w-[56%] max-w-[360px] h-[96px] sm:h-[118px] z-0"
        >
          <defs>
            <linearGradient id="chatTopOrangeGrad" x1="0%" y1="50%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#F59E0B" />
              <stop offset="55%" stopColor="#F97316" />
              <stop offset="100%" stopColor="#C2410C" />
            </linearGradient>
            <linearGradient id="chatTopTealBack" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0E7490" />
              <stop offset="50%" stopColor="#0891B2" />
              <stop offset="100%" stopColor="#022C4D" />
            </linearGradient>
            <linearGradient id="chatTopCyanFront" x1="0%" y1="20%" x2="100%" y2="80%">
              <stop offset="0%" stopColor="#033F63" />
              <stop offset="55%" stopColor="#06B6D4" />
              <stop offset="100%" stopColor="#22D3EE" />
            </linearGradient>
          </defs>
          <path d="M0,130 C95,120 190,85 280,45 L0,255 Z" fill="url(#chatTopOrangeGrad)" />
          <path d="M0,0 L560,0 C410,90 220,165 0,152 Z" fill="url(#chatTopTealBack)" />
          <path d="M0,0 L390,0 C285,78 145,132 0,122 Z" fill="url(#chatTopCyanFront)" />
        </svg>

        {/* Top Sticky Header Wrapper */}
        <div className="sticky top-0 z-30 bg-[#011D41]/92 backdrop-blur-md">
          <div className="max-w-3xl mx-auto">
            {/* Brand Header */}
            <header className="px-3.5 pt-2.5 pb-1.5 flex items-center justify-between gap-2 relative z-10">
              <div className="flex items-center gap-1.5 min-w-0">
                <img
                  src="/assets/splash/logo.webp"
                  alt="Fethiyede Ara logosu"
                  width={384}
                  height={304}
                  decoding="async"
                  fetchPriority="high"
                  className="w-[50px] sm:w-[56px] h-auto shrink-0 select-none pointer-events-none"
                />
                <div className="flex flex-col items-start min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-[19px] sm:text-[21px] font-extrabold italic tracking-tight text-white leading-none whitespace-nowrap">
                      Fethiyede
                    </span>
                    <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-lg bg-gradient-to-br from-[#22D3EE] to-[#0891B2] -skew-x-6 shadow-sm shrink-0">
                      <span className="font-display text-[19px] sm:text-[21px] font-extrabold italic tracking-tight text-white leading-none skew-x-6">
                        Ara
                      </span>
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 max-w-full">
                    <span className="w-3 h-[1.5px] rounded-full bg-[#F97316] shrink-0" />
                    <p className="text-[9.5px] sm:text-[10.5px] font-semibold italic text-white/95 tracking-wide whitespace-nowrap truncate">
                      İkinci El Eşya İlan Platformu
                    </p>
                    <span className="w-3 h-[1.5px] rounded-full bg-[#F97316] shrink-0" />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onOpenNotifications}
                  aria-label="Bildirimler"
                  className="relative min-w-[42px] min-h-[42px] rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
                >
                  <Bell className="w-6 h-6 stroke-[1.9]" />
                  {unreadNotifications > 0 ? (
                    <span className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F97316] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-sm">
                      {unreadNotifications > 99 ? '99+' : unreadNotifications}
                    </span>
                  ) : null}
                </button>

                <button
                  type="button"
                  onClick={onOpenSettings}
                  aria-label="Ayarlar"
                  className="min-w-[42px] min-h-[42px] rounded-full bg-[#06294B]/80 border border-[#22D3EE]/50 flex items-center justify-center text-white hover:bg-[#0B3966] shadow-[0_0_10px_rgba(34,211,238,0.18)] active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
                >
                  <Settings className="w-5 h-5 stroke-[1.9]" />
                </button>
              </div>
            </header>

            {/* Chat User Header */}
            <div className="px-3.5 py-2 flex items-center justify-between gap-2.5 relative z-20">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => onSelectConversation(null)}
                  aria-label="Mesaj listesine dön"
                  className="min-w-[40px] min-h-[40px] w-10 h-10 rounded-full bg-[#06294B]/85 border border-[#22D3EE]/70 shadow-[0_0_12px_rgba(34,211,238,0.28)] flex items-center justify-center text-white hover:bg-[#0B3C6A] active:scale-95 transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>

                <ConversationAvatar
                  username={otherUsername}
                  avatarUrl={convMeta.otherAvatarUrl}
                  isOnline={isOnline}
                  size="md"
                />

                <div className="min-w-0">
                  <h1 className="font-display text-[17px] sm:text-[18px] font-bold text-white leading-tight truncate">
                    {otherUsername}
                  </h1>
                  <p
                    className={`text-[12px] font-medium leading-tight mt-0.5 ${
                      isOnline ? 'text-[#67E8F9]' : 'text-white/75'
                    }`}
                  >
                    {isOnline ? 'Çevrimiçi' : 'Çevrimdışı'}
                  </p>
                </div>
              </div>

              {/* Three-Dot Menu Button & Dropdown */}
              <div className="relative shrink-0">
                <button
                  type="button"
                  aria-label="Sohbet seçenekleri"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((prev) => !prev)}
                  className="min-w-[40px] min-h-[40px] w-10 h-10 rounded-full bg-[#06294B]/85 border border-[#22D3EE]/70 shadow-[0_0_12px_rgba(34,211,238,0.28)] flex items-center justify-center text-white hover:bg-[#0B3C6A] active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
                >
                  <MoreHorizontal className="w-5 h-5" />
                </button>

                {menuOpen && (
                  <>
                    <button
                      type="button"
                      aria-label="Menüyü kapat"
                      onClick={() => setMenuOpen(false)}
                      className="fixed inset-0 z-30 cursor-default"
                    />
                    <div
                      role="menu"
                      className="absolute right-0 top-[48px] z-40 w-52 rounded-2xl bg-[#052347]/95 backdrop-blur-md border border-[#22D3EE]/70 shadow-[0_14px_34px_rgba(0,0,0,0.6),0_0_18px_rgba(34,211,238,0.2)] divide-y divide-[#22D3EE]/25 overflow-hidden"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          setProfileModalOpen(true);
                        }}
                        className="w-full min-h-[46px] px-3.5 flex items-center gap-3 text-left text-[13.5px] font-semibold text-white hover:bg-[#0B3866]/80 transition-colors"
                      >
                        <UserIcon className="w-4 h-4 text-white shrink-0" />
                        <span>Kullanıcı Profili</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          setBlockConfirmOpen(true);
                        }}
                        className="w-full min-h-[46px] px-3.5 flex items-center gap-3 text-left text-[13.5px] font-semibold text-white hover:bg-[#0B3866]/80 transition-colors"
                      >
                        <Ban className="w-4 h-4 text-[#EF4444] shrink-0" />
                        <span>
                          {isBlocked ? 'Engeli Kaldır' : 'Kullanıcıyı Engelle'}
                        </span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          setReportModalOpen(true);
                        }}
                        className="w-full min-h-[46px] px-3.5 flex items-center gap-3 text-left text-[13.5px] font-semibold text-white hover:bg-[#0B3866]/80 transition-colors"
                      >
                        <AlertTriangle className="w-4 h-4 text-[#FBBF24] shrink-0" />
                        <span>Şikâyet Et</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Listing Info Card */}
            <div className="px-3.5 pb-2.5">
              <div className="rounded-2xl bg-gradient-to-r from-[#062B52]/95 to-[#042040]/95 border border-[#22D3EE]/55 shadow-[0_0_16px_rgba(34,211,238,0.14)] p-2.5 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-16 h-12 rounded-xl overflow-hidden border border-[#22D3EE]/45 bg-[#052345] shrink-0 flex items-center justify-center">
                    {listingThumbUrl ? (
                      <img
                        src={listingThumbUrl}
                        alt={activeConv.listingTitle}
                        referrerPolicy="no-referrer"
                        onError={() => setThumbFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Package className="w-5 h-5 text-[#22D3EE]" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <p className="text-[12.5px] sm:text-[13px] font-semibold text-white truncate">
                      {activeConv.listingTitle}
                    </p>
                    <p className="font-display text-[16px] sm:text-[17px] font-extrabold text-[#FBBF24] tabular-nums leading-tight mt-0.5">
                      {formatPriceTRY(activeConv.listingPrice)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenListingById?.(activeConv.listingId)}
                  className="min-h-[38px] px-3 rounded-full bg-[#06294B]/90 border border-[#22D3EE]/70 text-white text-xs font-bold flex items-center gap-1.5 shadow-[0_0_10px_rgba(34,211,238,0.22)] hover:bg-[#0B3C6A] active:scale-95 transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
                >
                  <span>İlanı Gör</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#22D3EE]" />
                </button>
              </div>
            </div>

            <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#22D3EE]/55 to-transparent" />
          </div>
        </div>

        {/* Messages Thread */}
        <main
          className="flex-1 max-w-3xl w-full mx-auto px-3.5 py-3.5 space-y-3 overflow-y-auto pb-28 relative z-10"
          style={{ paddingBottom: 'calc(7rem + var(--admob-banner-height, 0px))' }}
        >
          {chatNotice && (
            <div className="p-3 rounded-xl bg-[#06365A]/90 border border-[#22D3EE]/55 text-xs text-[#A5F3FC] flex items-center justify-between gap-2">
              <span>{chatNotice}</span>
              <button
                type="button"
                aria-label="Bildirimi kapat"
                onClick={() => setChatNotice('')}
                className="text-white/75 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {chatError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-950/85 border border-red-400/60 text-xs text-red-100 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span className="flex-1">{chatError}</span>
              <button
                type="button"
                aria-label="Hatayı kapat"
                onClick={() => setChatError('')}
                className="text-red-200 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {messages.length === 0 ? (
            <div className="rounded-2xl bg-[#052345]/75 border border-[#22D3EE]/35 p-6 text-center my-4">
              <p className="text-xs sm:text-sm text-white/75">
                İlk mesajınızı göndererek iletişime geçin.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = msg.senderId === currentUid;
              const { imageUrl, caption } = parseChatMessageContent(msg.text);
              const timeText = formatChatMessageTime(msg.createdAt);

              if (isMine) {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[82%] sm:max-w-[72%] rounded-[18px] rounded-br-[4px] px-3.5 py-2.5 bg-gradient-to-br from-[#06B6D4] via-[#0891B2] to-[#0E7490] border border-[#67E8F9]/60 text-white shadow-[0_4px_16px_rgba(6,182,212,0.28)]">
                      {imageUrl && (
                        <ChatImageAttachment
                          imageUrl={imageUrl}
                          alt="Gönderilen fotoğraf"
                          borderClass="border-white/25"
                        />
                      )}
                      {caption && (
                        <p className="text-[13.5px] sm:text-[14px] leading-snug whitespace-pre-wrap break-words">
                          {caption}
                        </p>
                      )}
                      <div className="mt-1 flex items-center justify-end gap-1 text-[10.5px] text-white/90 tabular-nums">
                        <span>{timeText}</span>
                        <CheckCheck
                          aria-label="Gönderildi"
                          className="w-3.5 h-3.5 text-[#A5F3FC]"
                        />
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="flex items-end gap-2 justify-start">
                  <ConversationAvatar
                    username={otherUsername}
                    avatarUrl={convMeta.otherAvatarUrl}
                    size="sm"
                  />
                  <div className="max-w-[80%] sm:max-w-[70%] rounded-[18px] rounded-bl-[4px] px-3.5 py-2.5 bg-gradient-to-b from-[#2B4E70]/92 to-[#1D3B5B]/95 border border-[#7DD3FC]/35 text-white shadow-[0_4px_14px_rgba(0,0,0,0.3)]">
                    {imageUrl && (
                      <ChatImageAttachment
                        imageUrl={imageUrl}
                        alt="Gelen fotoğraf"
                        borderClass="border-white/20"
                      />
                    )}
                    {caption && (
                      <p className="text-[13.5px] sm:text-[14px] leading-snug whitespace-pre-wrap break-words">
                        {caption}
                      </p>
                    )}
                    <div className="mt-1 flex items-center justify-end text-[10.5px] text-white/75 tabular-nums">
                      <span>{timeText}</span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </main>

        {/* Bottom Sticky Message Composer */}
        <form
          onSubmit={handleSend}
          style={{ bottom: 'var(--admob-banner-height, 0px)' }}
          className="fixed bottom-0 left-0 right-0 z-30 bg-gradient-to-t from-[#011836] via-[#021D3F]/98 to-[#03234A]/95 backdrop-blur-md border-t border-[#22D3EE]/40 rounded-t-[20px] px-3 py-2.5 pb-safe shadow-[0_-8px_24px_rgba(0,0,0,0.45)]"
        >
          <div className="max-w-3xl mx-auto space-y-2">
            {isBlocked && (
              <div className="px-3 py-2 rounded-xl bg-red-950/80 border border-red-400/50 flex items-center justify-between gap-2 text-xs text-red-100">
                <span>Bu kullanıcıyı engellediniz.</span>
                <button
                  type="button"
                  onClick={handleToggleBlock}
                  className="font-bold text-[#22D3EE] underline shrink-0"
                >
                  Engeli Kaldır
                </button>
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={500}
                disabled={isBlocked}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Mesajınızı yazın..."
                className="flex-1 min-h-[44px] px-4 rounded-full bg-[#1C3B5B]/85 border border-[#22D3EE]/45 text-sm text-white placeholder:text-white/65 focus:outline-none focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/30 disabled:opacity-55"
              />

              <button
                type="submit"
                disabled={isBlocked || !text.trim() || sending}
                aria-label="Mesaj gönder"
                className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full bg-gradient-to-br from-[#FFAE19] via-[#F97316] to-[#EA580C] border border-[#FED7AA]/75 shadow-[0_0_14px_rgba(249,115,22,0.6)] hover:brightness-105 disabled:opacity-50 text-white flex items-center justify-center active:scale-95 transition-all shrink-0"
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          </div>
        </form>

        {/* Modal: Kullanıcı Profili */}
        {profileModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-[22px] bg-[#042143] border border-[#22D3EE]/60 shadow-[0_16px_42px_rgba(0,0,0,0.65)] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-white">
                  Kullanıcı Profili
                </h2>
                <button
                  type="button"
                  aria-label="Kapat"
                  onClick={() => setProfileModalOpen(false)}
                  className="w-9 h-9 rounded-full bg-[#062B52] border border-[#22D3EE]/45 flex items-center justify-center text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#072B50]/80 border border-[#22D3EE]/35">
                <ConversationAvatar
                  username={otherUsername}
                  avatarUrl={convMeta.otherAvatarUrl}
                  isOnline={isOnline}
                  size="md"
                />
                <div className="min-w-0">
                  <p className="font-display text-base font-bold text-white truncate">
                    @{otherUsername}
                  </p>
                  <p className="text-xs text-white/75">
                    {isOnline ? 'Çevrimiçi' : 'Fethiyede Ara üyesi'}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-[#67E8F9]">
                  Onaylı İlanları ({otherUserListings.length})
                </p>
                {otherUserListings.length === 0 ? (
                  <p className="text-xs text-white/70">
                    Kullanıcının aktif ilanı bulunmuyor.
                  </p>
                ) : (
                  <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                    {otherUserListings.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setProfileModalOpen(false);
                          onOpenListingById?.(item.id);
                        }}
                        className="w-full p-2.5 rounded-xl bg-[#06294D] border border-[#22D3EE]/35 hover:border-[#22D3EE] flex items-center justify-between gap-2 text-left transition-colors"
                      >
                        <span className="text-xs font-semibold text-white truncate">
                          {item.title}
                        </span>
                        <span className="text-xs font-bold text-[#FBBF24] tabular-nums shrink-0">
                          {formatPriceTRY(item.price)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Modal: Kullanıcıyı Engelle */}
        {blockConfirmOpen && (
          <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-[22px] bg-[#042143] border border-[#22D3EE]/60 shadow-[0_16px_42px_rgba(0,0,0,0.65)] p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <Ban className="w-5 h-5 text-[#EF4444] shrink-0" />
                <h2 className="font-display text-base font-bold text-white">
                  {isBlocked ? 'Engeli Kaldır' : 'Kullanıcıyı Engelle'}
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
                {isBlocked
                  ? `@${otherUsername} kullanıcısının engelini kaldırmak istiyor musunuz?`
                  : `@${otherUsername} kullanıcısını engellediğinizde bu sohbetten mesaj gönderemezsiniz.`}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setBlockConfirmOpen(false)}
                  className="min-h-[42px] rounded-full border border-[#22D3EE]/45 text-white text-xs font-semibold"
                >
                  Vazgeç
                </button>
                <button
                  type="button"
                  onClick={handleToggleBlock}
                  className="min-h-[42px] rounded-full bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-bold"
                >
                  {isBlocked ? 'Engeli Kaldır' : 'Engelle'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Şikâyet Et */}
        {reportModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
            <form
              onSubmit={handleSubmitReport}
              className="w-full max-w-md rounded-[22px] bg-[#042143] border border-[#22D3EE]/60 shadow-[0_16px_42px_rgba(0,0,0,0.65)] p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-[#FBBF24] shrink-0" />
                  <h2 className="font-display text-base font-bold text-white">
                    Kullanıcıyı Şikâyet Et
                  </h2>
                </div>
                <button
                  type="button"
                  aria-label="Kapat"
                  onClick={() => setReportModalOpen(false)}
                  className="w-9 h-9 rounded-full bg-[#062B52] border border-[#22D3EE]/45 flex items-center justify-center text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                {[
                  'Dolandırıcılık / Şüpheli Davranış',
                  'Hakaret veya Uygunsuz Mesaj',
                  'Yanıltıcı İlan Bilgisi',
                  'Diğer',
                ].map((reason) => (
                  <label
                    key={reason}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer text-xs sm:text-sm ${
                      reportReason === reason
                        ? 'bg-[#083861] border-[#22D3EE] text-white'
                        : 'bg-[#062647] border-[#22D3EE]/30 text-white/80'
                    }`}
                  >
                    <input
                      type="radio"
                      name="reportReason"
                      value={reason}
                      checked={reportReason === reason}
                      onChange={(e) => setReportReason(e.target.value)}
                      className="accent-[#22D3EE]"
                    />
                    <span>{reason}</span>
                  </label>
                ))}
              </div>

              <textarea
                rows={3}
                maxLength={300}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Ek açıklama yazabilirsiniz (isteğe bağlı)..."
                className="w-full p-3 rounded-xl bg-[#072B50] border border-[#22D3EE]/45 text-xs sm:text-sm text-white placeholder:text-white/55 focus:outline-none focus:border-[#22D3EE]"
              />

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setReportModalOpen(false)}
                  className="min-h-[42px] rounded-full border border-[#22D3EE]/45 text-white text-xs font-semibold"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] rounded-full bg-gradient-to-r from-[#FFAE19] via-[#F97316] to-[#EA580C] text-white text-xs font-bold"
                >
                  Şikâyeti Gönder
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  return renderDarkHeaderShell(
    <>
      {/* Sub-Header: Mesajlar + Search Toggle */}
      <div className="px-3.5 pt-1.5 pb-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span
              aria-hidden="true"
              className="w-11 h-11 rounded-full bg-gradient-to-br from-[#22D3EE]/35 to-[#0891B2]/55 border border-[#22D3EE] shadow-[0_0_16px_rgba(34,211,238,0.5)] flex items-center justify-center text-white shrink-0"
            >
              <MessageCircle className="w-6 h-6 stroke-[2]" />
            </span>
            <h1 className="font-display text-[23px] sm:text-[26px] font-bold text-white tracking-tight truncate">
              Mesajlar
            </h1>
          </div>

          <button
            type="button"
            onClick={() => {
              if (searchOpen && searchQuery) {
                setSearchQuery('');
              } else {
                setSearchOpen((prev) => !prev);
              }
            }}
            aria-label={searchOpen ? 'Aramayı kapat' : 'Mesajlarda ara'}
            className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full bg-[#06294B]/85 border border-[#22D3EE]/60 shadow-[0_0_12px_rgba(34,211,238,0.22)] flex items-center justify-center text-white hover:bg-[#0B3C6A] active:scale-95 transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
          >
            {searchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
          </button>
        </div>

        <div className="mt-2.5 h-[1px] w-full bg-gradient-to-r from-transparent via-[#22D3EE]/65 to-transparent" />

        {searchOpen && (
          <div className="mt-3 relative">
            <Search className="w-4 h-4 text-[#22D3EE] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Kullanıcı adı, ilan veya mesaj ara..."
              className="w-full min-h-[44px] pl-10 pr-10 rounded-full bg-[#06264B]/90 border border-[#22D3EE]/55 text-sm text-white placeholder:text-white/55 focus:outline-none focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/30"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Aramayı temizle"
                onClick={() => setSearchQuery('')}
                className="w-8 h-8 rounded-full flex items-center justify-center text-white/75 hover:text-white absolute right-2 top-1/2 -translate-y-1/2"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Conversations List */}
      <main className="px-3.5 pb-4">
        {deleteError && !deleteTargetConv && (
          <div
            role="alert"
            className="mb-3 p-3 rounded-xl bg-red-950/85 border border-red-400/60 text-xs text-red-100 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span className="flex-1">{deleteError}</span>
            <button
              type="button"
              aria-label="Hatayı kapat"
              onClick={() => setDeleteError('')}
              className="text-red-200 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {visibleConversations.length === 0 ? (
          <div className="rounded-[22px] bg-gradient-to-b from-[#062B52]/90 via-[#032043]/95 to-[#021936]/95 border border-[#22D3EE]/55 shadow-[0_0_24px_rgba(34,211,238,0.14)] p-8 text-center space-y-2.5">
            <div className="w-12 h-12 rounded-full bg-[#06345C] border border-[#22D3EE]/50 flex items-center justify-center mx-auto text-[#22D3EE]">
              <MessageCircle className="w-6 h-6" />
            </div>
            <p className="font-display text-base font-bold text-white">
              Henüz mesajınız bulunmuyor
            </p>
            <p className="text-sm text-white/75 leading-relaxed">
              İlgilendiğiniz bir ilana giderek satıcıyla kullanıcı adı üzerinden sohbet
              başlatabilirsiniz.
            </p>
          </div>
        ) : filteredConversations.length === 0 ? (
          <div className="rounded-[22px] bg-gradient-to-b from-[#062B52]/90 via-[#032043]/95 to-[#021936]/95 border border-[#22D3EE]/55 shadow-[0_0_24px_rgba(34,211,238,0.14)] p-8 text-center space-y-2">
            <Search className="w-7 h-7 text-[#22D3EE] mx-auto" />
            <p className="font-display text-base font-bold text-white">
              Eşleşen sohbet bulunamadı
            </p>
            <p className="text-xs text-white/75">
              Farklı bir kullanıcı adı veya mesaj kelimesi deneyin.
            </p>
          </div>
        ) : (
          <div className="rounded-[22px] bg-gradient-to-b from-[#062B52]/90 via-[#032043]/95 to-[#021936]/95 border border-[#22D3EE]/55 shadow-[0_0_24px_rgba(34,211,238,0.14),0_12px_32px_rgba(0,0,0,0.4)] divide-y divide-[#22D3EE]/25 overflow-visible">
            {filteredConversations.map((conv) => {
              const otherUsername =
                conv.buyerId === currentUid ? conv.sellerUsername : conv.buyerUsername;
              const unreadCount = unreadCountByConv.get(conv.id) ?? 0;
              const timeLabel = formatMessageListTime(conv.lastMessageAt ?? conv.createdAt);
              const deletedAtMs = getDeletedCutoffMs(deletedConvRecords[conv.id]);
              const lastMsgMs = toDateValue(conv.lastMessageAt ?? conv.createdAt)?.getTime() ?? 0;
              const hasVisibleLastMsg = deletedAtMs === 0 || lastMsgMs > deletedAtMs;
              const previewText = hasVisibleLastMsg
                ? conv.lastMessage || 'Sohbet başlatıldı'
                : 'Sohbet başlatıldı';
              const extraMeta = conv as Conversation & {
                otherAvatarUrl?: string;
                otherOnline?: boolean;
              };
              const avatarUrl = extraMeta.otherAvatarUrl;
              const isOnline = extraMeta.otherOnline === true;
              const isRowMenuOpen = openListMenuConvId === conv.id;

              return (
                <div
                  key={conv.id}
                  className="relative flex items-center min-h-[78px] hover:bg-[#0A3866]/55 transition-colors first:rounded-t-[22px] last:rounded-b-[22px]"
                >
                  <button
                    type="button"
                    onClick={() => handleOpenConversation(conv.id)}
                    className="flex-1 min-w-0 min-h-[78px] pl-3.5 pr-1 py-3 text-left flex items-center gap-3 active:bg-[#0B4275]/65 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#22D3EE]"
                  >
                    {/* Avatar + Optional Real Online Indicator */}
                    <ConversationAvatar
                      username={otherUsername}
                      avatarUrl={avatarUrl}
                      isOnline={isOnline}
                    />

                    {/* Username & Last Message Preview */}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-[15.5px] font-bold text-white truncate leading-tight">
                        {otherUsername}
                      </div>
                      <p className="text-[13px] text-white/80 truncate leading-snug">
                        {previewText}
                      </p>
                    </div>

                    {/* Time + Unread Count / Double Check */}
                    <div className="flex flex-col items-end justify-center gap-1.5 shrink-0">
                      <span className="text-[11.5px] font-medium text-white/75 tabular-nums whitespace-nowrap">
                        {timeLabel}
                      </span>
                      {unreadCount > 0 ? (
                        <span className="min-w-[24px] h-[24px] px-1.5 rounded-full bg-gradient-to-br from-[#FFAE19] via-[#F97316] to-[#EA580C] text-white text-[12px] font-extrabold flex items-center justify-center tabular-nums shadow-[0_2px_10px_rgba(249,115,22,0.55)]">
                          {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                      ) : hasVisibleLastMsg && conv.lastMessage ? (
                        <CheckCheck
                          aria-label="Okundu"
                          className="w-[18px] h-[18px] text-[#38BDF8]"
                        />
                      ) : null}
                    </div>

                    {/* Right Arrow */}
                    <ChevronRight className="w-5 h-5 text-white/90 shrink-0" />
                  </button>

                  {/* Three-dot Menu Trigger */}
                  <div className="relative pr-1.5 shrink-0">
                    <button
                      type="button"
                      aria-label={`${otherUsername} sohbet menüsü`}
                      aria-expanded={isRowMenuOpen}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenListMenuConvId((prev) => (prev === conv.id ? null : conv.id));
                      }}
                      className="min-w-[40px] min-h-[44px] w-10 h-11 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
                    >
                      <MoreVertical className="w-5 h-5" />
                    </button>

                    {isRowMenuOpen && (
                      <>
                        <button
                          type="button"
                          aria-label="Menüyü kapat"
                          onClick={() => setOpenListMenuConvId(null)}
                          className="fixed inset-0 z-30 cursor-default"
                        />
                        <div
                          role="menu"
                          className="absolute right-1.5 top-[48px] z-40 w-44 rounded-2xl bg-[#052347]/95 backdrop-blur-md border border-[#22D3EE]/70 shadow-[0_14px_34px_rgba(0,0,0,0.6),0_0_18px_rgba(34,211,238,0.2)] overflow-hidden"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenListMenuConvId(null);
                              setDeleteError('');
                              setDeleteTargetConv(conv);
                            }}
                            className="w-full min-h-[46px] px-3.5 flex items-center gap-2.5 text-left text-[13.5px] font-semibold text-red-200 hover:bg-red-950/50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4 text-[#EF4444] shrink-0" />
                            <span>Sohbeti Sil</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Modal: Sohbeti Sil Onayı */}
      {deleteTargetConv && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-conversation-title"
            className="w-full max-w-sm rounded-[22px] bg-[#042143] border border-[#22D3EE]/60 shadow-[0_16px_42px_rgba(0,0,0,0.65)] p-5 space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <Trash2 className="w-5 h-5 text-[#EF4444] shrink-0" />
              <h2
                id="delete-conversation-title"
                className="font-display text-base font-bold text-white"
              >
                Sohbeti Sil
              </h2>
            </div>

            <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
              Bu sohbeti silmek istediğinize emin misiniz?
            </p>

            {deleteError && (
              <div
                role="alert"
                className="p-2.5 rounded-xl bg-red-950/85 border border-red-400/60 text-xs text-red-100 flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={deletingConv}
                onClick={() => {
                  setDeleteTargetConv(null);
                  setDeleteError('');
                }}
                className="min-h-[42px] rounded-full border border-[#22D3EE]/45 text-white text-xs font-semibold hover:bg-white/5 disabled:opacity-50"
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={deletingConv}
                onClick={handleConfirmDeleteConversation}
                className="min-h-[42px] rounded-full bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-bold disabled:opacity-50"
              >
                {deletingConv ? 'Siliniyor...' : 'Sohbeti Sil'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
