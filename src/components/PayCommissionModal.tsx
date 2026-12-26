import React, { useState } from 'react';
import { Check, Copy, MessageCircle, X } from 'lucide-react';
import { BUSINESS } from '../data/services';
import type { TeamAgent } from '../types';
import { buildCommissionPaidBossWhatsAppUrl } from '../utils/helpers';
import { SafeImage } from './SafeImage';

interface PayCommissionModalProps {
  open: boolean;
  agent: TeamAgent | null;
  onClose: () => void;
}

export const PayCommissionModal: React.FC<PayCommissionModalProps> = ({
  open,
  agent,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  if (!open || !agent) return null;

  const dueAmount = Math.max(0, Math.round(Number(agent.pendingCommissionDue || 0)));

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(BUSINESS.upiId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const bossWaUrl = buildCommissionPaidBossWhatsAppUrl({
    agentName: agent.name,
    agentPhone: agent.phone,
    amountDue: dueAmount,
  });

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pay-commission-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm max-h-[92vh] overflow-y-auto rounded-2xl bg-white p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="pay-commission-title"
              className="font-display text-base font-bold text-neutral-950"
            >
              Pay Pending Commission to Boss
            </h2>
            <p className="text-xs text-neutral-600 mt-0.5">
              {agent.name} · Transfer{' '}
              <strong className="text-red-700 tabular-nums">
                ₹{dueAmount.toLocaleString('en-IN')}
              </strong>{' '}
              to unlock your ID
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close commission payment QR modal"
            className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-neutral-100 shrink-0"
          >
            <X className="h-5 w-5 text-neutral-800" />
          </button>
        </div>

        <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 flex flex-col items-center">
          <SafeImage
            src={BUSINESS.qrPath}
            alt="Boss PhonePe UPI QR Code for Commission Transfer"
            fallbackTitle="PhonePe QR"
            className="w-full max-w-[240px] max-h-[300px] object-contain mx-auto rounded-lg bg-white p-2"
          />
        </div>

        <div>
          <p className="text-[11px] font-semibold text-neutral-500 mb-1">
            Boss UPI ID ({BUSINESS.proprietor})
          </p>
          <div className="flex items-center justify-between gap-2 rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-2">
            <span className="font-mono text-xs sm:text-sm font-bold text-neutral-950 truncate">
              {BUSINESS.upiId}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-neutral-950 px-2.5 py-1 text-xs font-semibold text-white hover:bg-neutral-800 shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>

        <a
          href={bossWaUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-xs sm:text-sm font-bold text-white hover:bg-[#1ebe5d] transition-colors text-center"
        >
          <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Notify {BUSINESS.proprietor} on WhatsApp to Unlock</span>
        </a>
      </div>
    </div>
  );
};
