import React, { useState } from 'react';
import { Package } from 'lucide-react';
import {
  formatFirestoreDate,
  formatPriceTRY,
  getCategoryLabel,
  getConditionLabel,
  Listing,
} from '../types';

interface ListingCardProps {
  listing: Listing;
  onSelect: (listing: Listing) => void;
  showStatus?: boolean;
}

const STATUS_LABELS: Record<Listing['status'], { text: string; className: string }> = {
  approved: { text: 'Yayında', className: 'text-[#0F766E]' },
  pending: { text: 'Yönetici İncelemesinde', className: 'text-[#C2410C]' },
  rejected: { text: 'Reddedildi', className: 'text-red-700' },
  archived: { text: 'Arşivde', className: 'text-slate-500' },
};

export const ListingCard: React.FC<ListingCardProps> = ({
  listing,
  onSelect,
  showStatus = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const coverUrl = !imgFailed && listing.images.length > 0 ? listing.images[0] : null;
  const dateLabel = formatFirestoreDate(listing.createdAt);
  const statusInfo = STATUS_LABELS[listing.status];

  return (
    <button
      type="button"
      onClick={() => onSelect(listing)}
      className="w-full text-left bg-white border border-slate-200/90 rounded-2xl overflow-hidden hover:border-[#0D9488]/60 active:scale-[0.99] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]"
    >
      <div className="aspect-[4/3] w-full bg-slate-100 relative overflow-hidden">
        {coverUrl ? (
          <img
            src={coverUrl}
            alt={listing.title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200/70 text-slate-400 px-3 text-center">
            <Package className="w-8 h-8 mb-1.5 text-slate-400" />
            <span className="text-xs font-medium text-slate-500 line-clamp-1">
              {getCategoryLabel(listing.category)}
            </span>
          </div>
        )}
      </div>

      <div className="p-3.5 space-y-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-display text-base font-bold text-[#0F1E3A] tabular-nums">
            {formatPriceTRY(listing.price)}
          </span>
          {showStatus && (
            <span className={`text-[11px] font-semibold whitespace-nowrap ${statusInfo.className}`}>
              {statusInfo.text}
            </span>
          )}
        </div>

        <h3 className="text-sm font-semibold text-[#0F1E3A] line-clamp-2 leading-snug">
          {listing.title}
        </h3>

        <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-xs text-slate-500 pt-0.5">
          <span className="truncate max-w-[120px]">{listing.location}</span>
          <span aria-hidden="true">·</span>
          <span>{getConditionLabel(listing.condition)}</span>
          {dateLabel && (
            <>
              <span aria-hidden="true">·</span>
              <span>{dateLabel}</span>
            </>
          )}
        </div>

        {showStatus && listing.status === 'rejected' && listing.rejectionReason && (
          <p className="text-xs text-red-700 bg-red-50 rounded-lg px-2.5 py-1.5 mt-1 line-clamp-2">
            Ret nedeni: {listing.rejectionReason}
          </p>
        )}
      </div>
    </button>
  );
};
