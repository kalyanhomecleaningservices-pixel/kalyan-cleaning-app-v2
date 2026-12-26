import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MessageCircle,
  ScanLine,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { BUSINESS } from '../data/services';
import type { Booking, VerificationStatus } from '../types';
import {
  buildBossBankCheckWhatsAppUrl,
  compressImageFile,
  DEFAULT_IMAGE_JPEG_QUALITY,
  DEFAULT_IMAGE_MAX_WIDTH,
  estimateDataUrlKB,
  fetchWithTimeout,
  formatDateDisplay,
  getTodayISO,
  MAX_IMAGE_DATA_URL_LENGTH,
} from '../utils/helpers';
import {
  savePaymentScreenshotInFirestore,
  verifyAndReserveUtrInFirestore,
} from '../services/firestoreSync';

interface PaymentScreenshotVerifierProps {
  booking: Booking;
  expectedAmount: number;
  isBoss?: boolean;
  onUtrVerified: (payload: {
    utrNumber: string;
    amount: number;
    paymentDate: string;
    recipientName: string;
    paymentScreenshot?: string;
  }) => void;
  onScreenshotSaved?: (payload: {
    paymentScreenshot: string;
    paymentScreenshotStatus: VerificationStatus;
    paymentScreenshotNote?: string;
  }) => void;
  onBossVerifyScreenshot?: (bookingId: string) => void;
}

interface VerificationResponse {
  extracted: {
    utrNumber: string;
    paidAmount: number;
    paymentStatus: string;
    paymentDateISO: string;
    paymentDateDisplay: string;
    recipientName: string;
    looksTampered: boolean;
    notes: string;
  };
  checks: {
    genuineReceipt: boolean;
    utrValid: boolean;
    amountPositive: boolean;
    amountMatchesExpected: boolean;
    statusValid: boolean;
    dateValid: boolean;
    recipientValid: boolean;
  };
  allChecksPassed: boolean;
  todayISO: string;
  expectedAmount: number;
}

function getTodayISTISO(): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback to device local date
  }
  return getTodayISO();
}

export const PaymentScreenshotVerifier: React.FC<PaymentScreenshotVerifierProps> = ({
  booking,
  expectedAmount,
  isBoss = false,
  onUtrVerified,
  onScreenshotSaved,
  onBossVerifyScreenshot,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [fraudDuplicateMsg, setFraudDuplicateMsg] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<VerificationResponse | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const hasVerifiedUtr = Boolean(booking.utrNumber);
  const displayUtr = booking.utrNumber || lastResult?.extracted.utrNumber || '';
  const displayAmount =
    booking.utrAmount || lastResult?.extracted.paidAmount || expectedAmount || 0;
  const displayDate =
    booking.utrPaymentDate ||
    lastResult?.extracted.paymentDateDisplay ||
    formatDateDisplay(getTodayISTISO());

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg(null);
    setFallbackNotice(null);
    setFraudDuplicateMsg(null);
    setLastResult(null);

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid payment screenshot image (JPG, PNG, or WebP).');
      return;
    }

    const saveForBossFallback = async (compressedDataUrl: string, reason: string) => {
      const kb = estimateDataUrlKB(compressedDataUrl);
      const note = `Screenshot saved (${kb} KB) — ${reason}. Pending Boss verification.`;
      await savePaymentScreenshotInFirestore(booking.id, {
        paymentScreenshot: compressedDataUrl,
        paymentScreenshotStatus: 'pending_boss_review',
        paymentScreenshotNote: note,
      });
      onScreenshotSaved?.({
        paymentScreenshot: compressedDataUrl,
        paymentScreenshotStatus: 'pending_boss_review',
        paymentScreenshotNote: note,
      });
      setFallbackNotice(
        `Screenshot compressed (${kb} KB) & saved safely! ${reason} — Boss (${BUSINESS.proprietor}) can view and verify it anytime.`
      );
    };

    try {
      setBusy(true);
      // Compress every payment screenshot strictly under 150 KB (max 800px wide, JPEG quality 0.6)
      const compressedDataUrl = await compressImageFile(
        file,
        DEFAULT_IMAGE_MAX_WIDTH,
        DEFAULT_IMAGE_JPEG_QUALITY,
        MAX_IMAGE_DATA_URL_LENGTH
      );

      let response: Response;
      try {
        response = await fetchWithTimeout(
          '/api/verify-payment-screenshot',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              imageDataUrl: compressedDataUrl,
              expectedAmount,
              todayISO: getTodayISTISO(),
            }),
          },
          15000
        );
      } catch {
        // Network error or timeout on public device — never block workflow
        await saveForBossFallback(compressedDataUrl, 'AI OCR scan was slow or offline');
        return;
      }

      const payload = (await response.json().catch(() => ({}))) as Partial<VerificationResponse> & {
        error?: string;
      };
      if (!response.ok || !payload.extracted || !payload.checks) {
        await saveForBossFallback(
          compressedDataUrl,
          'AI OCR service is temporarily unavailable'
        );
        return;
      }

      const typedPayload = payload as VerificationResponse;
      setLastResult(typedPayload);

      if (!typedPayload.allChecksPassed) {
        setErrorMsg(
          typedPayload.extracted.notes ||
            'Screenshot did not pass all strict verification checks. Please check the items marked below.'
        );
        return;
      }

      // Check Firestore used_utrs collection atomically to block duplicate UTR fraud
      const reserveResult = await verifyAndReserveUtrInFirestore({
        utrNumber: typedPayload.extracted.utrNumber,
        bookingId: booking.id,
        customerName: booking.customerName,
        amount: typedPayload.extracted.paidAmount,
        paymentDate:
          typedPayload.extracted.paymentDateDisplay || typedPayload.extracted.paymentDateISO,
        recipientName: typedPayload.extracted.recipientName,
        paymentScreenshot: compressedDataUrl,
      });

      if (!reserveResult.ok && reserveResult.duplicate) {
        setFraudDuplicateMsg(
          '❌ FRAUD ALERT: This UTR Number has already been used for a previous booking!'
        );
        return;
      }

      onUtrVerified({
        utrNumber: typedPayload.extracted.utrNumber,
        amount: typedPayload.extracted.paidAmount,
        paymentDate:
          typedPayload.extracted.paymentDateDisplay || typedPayload.extracted.paymentDateISO,
        recipientName: typedPayload.extracted.recipientName,
        paymentScreenshot: compressedDataUrl,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not save payment screenshot. Please try again.'
      );
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const bossBankCheckUrl = displayUtr
    ? buildBossBankCheckWhatsAppUrl({
        bookingId: booking.id,
        customerName: booking.customerName,
        amount: displayAmount,
        utrNumber: displayUtr,
        paymentDate: displayDate,
        service: booking.service,
      })
    : null;

  return (
    <div className="rounded-2xl border border-neutral-300 bg-white p-4 space-y-3.5">
      <div className="flex items-start gap-2.5">
        <ShieldCheck className="h-5 w-5 text-emerald-700 mt-0.5 shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-bold text-neutral-950">
            AI Payment Screenshot &amp; Duplicate UTR Check
          </p>
          <p className="text-[11px] text-neutral-600 leading-relaxed">
            Verifies 12-digit UTR, exact amount (₹), Completed status, today&apos;s date, and recipient ({BUSINESS.shortName} / {BUSINESS.proprietor} / {BUSINESS.phoneDigits.slice(2)}).
          </p>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelected}
        className="hidden"
        aria-label="Upload PhonePe payment screenshot to verify"
      />

      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl border-2 border-neutral-950 bg-neutral-50 px-4 py-2.5 text-xs sm:text-sm font-bold text-neutral-950 hover:bg-neutral-100 transition-colors disabled:opacity-60"
      >
        {busy ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
            <span>Scanning Screenshot with AI OCR...</span>
          </>
        ) : (
          <>
            <ScanLine className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {hasVerifiedUtr
                ? 'Re-upload Payment Screenshot'
                : 'Upload Payment Screenshot to Verify'}
            </span>
          </>
        )}
      </button>

      {/* Duplicate UTR Fraud Alert */}
      {fraudDuplicateMsg && (
        <div
          role="alert"
          className="rounded-xl border-2 border-red-600 bg-red-50 p-3.5 text-xs sm:text-sm font-extrabold text-red-800 flex items-start gap-2.5"
        >
          <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p>{fraudDuplicateMsg}</p>
            {lastResult?.extracted.utrNumber && (
              <p className="text-xs font-mono font-bold text-red-900">
                Duplicate UTR: {lastResult.extracted.utrNumber}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Safe AI Scan Fallback Notice */}
      {fallbackNotice && (
        <div
          role="status"
          className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-950 leading-relaxed"
        >
          {fallbackNotice}
        </div>
      )}

      {/* General Verification Error */}
      {errorMsg && !fraudDuplicateMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-900"
        >
          {errorMsg}
        </div>
      )}

      {/* Saved Compressed Payment Screenshot Preview & Boss Review */}
      {booking.paymentScreenshot && (
        <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 flex items-start gap-3">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-neutral-300 bg-white hover:opacity-90 transition-opacity"
            aria-label="Enlarge uploaded payment screenshot"
          >
            <img
              src={booking.paymentScreenshot}
              alt={`Uploaded payment screenshot for booking ${booking.id}`}
              className="h-full w-full object-cover"
            />
          </button>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs font-bold text-neutral-950">
              {booking.paymentScreenshotStatus === 'boss_verified'
                ? '✅ Screenshot Verified by Boss'
                : booking.paymentScreenshotStatus === 'ai_verified'
                  ? '✅ Screenshot Verified by AI OCR'
                  : 'Saved · Pending Boss Verification'}
            </p>
            <p className="text-[11px] text-neutral-600 tabular-nums">
              Compressed ({estimateDataUrlKB(booking.paymentScreenshot)} KB) · Tap thumbnail to inspect full image
            </p>
            {isBoss &&
              booking.paymentScreenshotStatus === 'pending_boss_review' &&
              onBossVerifyScreenshot && (
                <button
                  type="button"
                  onClick={() => onBossVerifyScreenshot(booking.id)}
                  className="mt-1 inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-700 transition-colors"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Mark Screenshot Verified</span>
                </button>
              )}
          </div>
        </div>
      )}

      {previewOpen && booking.paymentScreenshot && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Payment screenshot preview"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-neutral-950">
                Payment Screenshot · #{booking.id}
              </p>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                aria-label="Close payment screenshot preview"
                className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-neutral-100"
              >
                <X className="h-4 w-4 text-neutral-900" />
              </button>
            </div>
            <img
              src={booking.paymentScreenshot}
              alt={`Full payment screenshot for booking ${booking.id}`}
              className="w-full rounded-xl object-contain max-h-[70vh] bg-neutral-100"
            />
          </div>
        </div>
      )}

      {/* Strict OCR Checklist Breakdown */}
      {lastResult && (
        <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 space-y-1.5 text-xs">
          <p className="font-bold text-neutral-900 pb-1 border-b border-neutral-200">
            Extracted Screenshot Details
          </p>
          {[
            {
              ok: lastResult.checks.genuineReceipt,
              label: 'Genuine Payment Receipt',
              value: lastResult.extracted.looksTampered
                ? 'Flagged as edited/cropped'
                : lastResult.checks.genuineReceipt
                  ? 'Looks authentic'
                  : 'Not a valid payment screenshot',
            },
            {
              ok: lastResult.checks.utrValid,
              label: '12-Digit UTR Number',
              value: lastResult.extracted.utrNumber || 'Not found',
            },
            {
              ok: lastResult.checks.amountPositive && lastResult.checks.amountMatchesExpected,
              label: 'Exact Paid Amount',
              value: lastResult.extracted.paidAmount
                ? `₹${lastResult.extracted.paidAmount.toLocaleString('en-IN')}`
                : 'Not found',
            },
            {
              ok: lastResult.checks.statusValid,
              label: 'Payment Status',
              value: lastResult.extracted.paymentStatus || 'Unknown',
            },
            {
              ok: lastResult.checks.dateValid,
              label: "Today's Date Match",
              value:
                lastResult.extracted.paymentDateDisplay ||
                lastResult.extracted.paymentDateISO ||
                'Not found',
            },
            {
              ok: lastResult.checks.recipientValid,
              label: 'Recipient Match',
              value: lastResult.extracted.recipientName || 'Not found',
            },
          ].map((row) => (
            <div key={row.label} className="flex items-start justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-neutral-700 shrink-0">
                {row.ok ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                ) : (
                  <XCircle className="h-3.5 w-3.5 text-red-600 shrink-0" aria-hidden="true" />
                )}
                <span>{row.label}</span>
              </span>
              <span
                className={`text-right font-semibold tabular-nums break-all ${
                  row.ok ? 'text-neutral-950' : 'text-red-700'
                }`}
              >
                {row.value}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Verified UTR Confirmation & Boss Bank Check Button */}
      {hasVerifiedUtr && !fraudDuplicateMsg && (
        <div className="rounded-xl border-2 border-emerald-600 bg-emerald-50 p-3.5 space-y-3">
          <div className="flex items-center gap-2 text-emerald-900 font-extrabold text-xs sm:text-sm">
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>Payment Screenshot Verified &amp; UTR Locked</span>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <div className="rounded-lg bg-white border border-emerald-200 px-3 py-2">
              <dt className="text-[10px] font-semibold uppercase text-neutral-500">
                12-Digit UTR
              </dt>
              <dd className="font-mono font-extrabold text-neutral-950 tabular-nums mt-0.5 break-all">
                {displayUtr}
              </dd>
            </div>
            <div className="rounded-lg bg-white border border-emerald-200 px-3 py-2">
              <dt className="text-[10px] font-semibold uppercase text-neutral-500">
                Amount Paid
              </dt>
              <dd className="font-extrabold text-neutral-950 tabular-nums mt-0.5">
                ₹{Number(displayAmount).toLocaleString('en-IN')}
              </dd>
            </div>
            <div className="rounded-lg bg-white border border-emerald-200 px-3 py-2">
              <dt className="text-[10px] font-semibold uppercase text-neutral-500">
                Payment Date
              </dt>
              <dd className="font-bold text-neutral-950 tabular-nums mt-0.5">
                {displayDate}
              </dd>
            </div>
          </dl>

          {bossBankCheckUrl && (
            <a
              href={bossBankCheckUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#1ebe5d] transition-colors text-center"
            >
              <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Send UTR &amp; Amount to Boss (Hardik Patidar) for Bank Confirmation</span>
            </a>
          )}
        </div>
      )}
    </div>
  );
};
