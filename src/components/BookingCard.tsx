import React, { useRef, useState } from 'react';
import {
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  CheckSquare,
  Copy,
  ExternalLink,
  KeyRound,
  Lock,
  Maximize2,
  Megaphone,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Square,
  Star,
  Trash2,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { BUSINESS, CHECKLIST_TASKS, TIME_SLOTS, getEstimatedPrice } from '../data/services';
import type {
  Booking,
  CleaningChecklist,
  CustomerReview,
  RoleView,
  TeamAgent,
} from '../types';
import {
  buildAgentAssignmentWhatsAppUrl,
  buildAgentPayoutWhatsAppUrl,
  buildBroadcastGroupWhatsAppUrl,
  buildCancelBookingBossWhatsAppUrl,
  buildJobAcceptedBossWhatsAppUrl,
  buildReceiptWhatsAppUrl,
  buildReCleanClaimWhatsAppUrl,
  calculateCommissionSplit,
  compressImageFile,
  formatDateDisplay,
  getTodayISO,
  normalizeIndianPhone,
  openExternalLink,
} from '../utils/helpers';
import { SafeImage } from './SafeImage';
import { OfficialReceiptCard } from './OfficialReceiptCard';
import {
  CheckinVerifiedSummary,
  OnSiteCheckinPanel,
  type OnSiteCheckinPayload,
} from './OnSiteCheckinPanel';
import { PaymentScreenshotVerifier } from './PaymentScreenshotVerifier';

interface BookingCardProps {
  booking: Booking;
  roleView: RoleView;
  agents: TeamAgent[];
  onRequestAccept: (booking: Booking) => void;
  onAssignAgent: (
    bookingId: string,
    agentName: string,
    agentPhone: string,
    commissionPercent: number
  ) => void;
  onReleaseToPool: (bookingId: string) => void;
  onCheckinComplete: (
    bookingId: string,
    payload: OnSiteCheckinPayload
  ) => Promise<void> | void;
  onVerifyStartOtp: (bookingId: string) => void;
  onToggleChecklist: (bookingId: string, key: keyof CleaningChecklist) => void;
  onCompleteWithPhoto: (bookingId: string, photoDataUrl: string) => void;
  onUpdateCommission: (bookingId: string, commissionPercent: number) => void;
  onUtrVerified: (
    bookingId: string,
    payload: {
      utrNumber: string;
      amount: number;
      paymentDate: string;
      recipientName: string;
      paymentScreenshot?: string;
    }
  ) => void;
  onScreenshotSaved?: (
    bookingId: string,
    payload: {
      paymentScreenshot: string;
      paymentScreenshotStatus: import('../types').VerificationStatus;
      paymentScreenshotNote?: string;
    }
  ) => void;
  onBossVerifyCheckin?: (bookingId: string) => void;
  onBossVerifyPaymentScreenshot?: (bookingId: string) => void;
  onConfirmPayment: (
    bookingId: string,
    paidAmount: string,
    paymentMethod: 'upi' | 'cash',
    commissionDueToAdd: number
  ) => string;
  onSubmitReview: (bookingId: string, review: CustomerReview) => void;
  onRescheduleBooking: (bookingId: string, preferredDate: string, timeSlot: string) => void;
  onCancelBooking: (bookingId: string) => void;
  onDelete: (bookingId: string) => void;
  activeAgentDue?: number;
}

const STAGE_INDEX: Record<Booking['stage'], number> = {
  booked: 1,
  assigned: 2,
  in_progress: 3,
  completed_unpaid: 4,
  paid: 5,
  cancelled: 0,
};

const STAGE_LABEL: Record<Booking['stage'], string> = {
  booked: 'Step 1 · Available in Broadcast Pool',
  assigned: 'Step 2 · Accepted — Waiting for Start OTP',
  in_progress: 'Step 3 · Cleaning In Progress',
  completed_unpaid: 'Step 4 · Work Completed — Payment Pending',
  paid: 'Step 5 · Paid & Official Receipt Ready',
  cancelled: 'Booking Cancelled',
};

export const BookingCard: React.FC<BookingCardProps> = ({
  booking,
  roleView,
  agents,
  onRequestAccept,
  onAssignAgent,
  onReleaseToPool,
  onCheckinComplete,
  onVerifyStartOtp,
  onToggleChecklist,
  onCompleteWithPhoto,
  onUpdateCommission,
  onUtrVerified,
  onScreenshotSaved,
  onBossVerifyCheckin,
  onBossVerifyPaymentScreenshot,
  onConfirmPayment,
  onSubmitReview,
  onRescheduleBooking,
  onCancelBooking,
  onDelete,
  activeAgentDue = 0,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const currentStep = STAGE_INDEX[booking.stage];
  const isStaff = roleView === 'agent' || roleView === 'boss';
  const isBoss = roleView === 'boss';

  // Step 1: Boss manual assign
  const [agentName, setAgentName] = useState(booking.agentName || '');
  const [agentPhone, setAgentPhone] = useState(booking.agentPhone || '');
  const [commissionInput, setCommissionInput] = useState(
    String(booking.commissionPercent ?? 20)
  );
  const [assignError, setAssignError] = useState<string | null>(null);

  // Boss manual reassign toggle
  const [showReassign, setShowReassign] = useState(false);
  const [reassignAgentId, setReassignAgentId] = useState(agents[0]?.id || '');

  // Step 2: Agent enters Start OTP
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);

  // Step 3: After-cleaning photo
  const [stagedPhoto, setStagedPhoto] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  // Step 4: Payment & Commission Split
  const [paidAmount, setPaidAmount] = useState(
    booking.paidAmount || getEstimatedPrice(booking.service) || '0'
  );
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'cash'>(
    booking.paymentMethod || 'upi'
  );
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [showFullQR, setShowFullQR] = useState(false);

  // Step 5: Review
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);

  // Customer Reschedule / Cancel controls (before Start OTP is verified)
  const [showReschedule, setShowReschedule] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState(booking.preferredDate || getTodayISO());
  const [rescheduleSlot, setRescheduleSlot] = useState(booking.timeSlot || TIME_SLOTS[0]);
  const [rescheduleSaved, setRescheduleSaved] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const commissionPercent = booking.commissionPercent ?? (Number(commissionInput) || 20);
  const numericAmount = Number(String(paidAmount).replace(/[^\d.]/g, '')) || 0;
  const split = calculateCommissionSplit(numericAmount, commissionPercent);
  const completedTasksCount = CHECKLIST_TASKS.filter(
    (t) => booking.checklist?.[t.key]
  ).length;

  const handleAssignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAssignError(null);
    const trimmedName = agentName.trim();
    const cleanedPhone = normalizeIndianPhone(agentPhone);
    const comm = Math.max(0, Math.min(100, Number(commissionInput)));

    if (trimmedName.length < 2) {
      setAssignError('Please enter the assigned Agent Name.');
      return;
    }
    if (cleanedPhone.length !== 10) {
      setAssignError('Please enter a valid 10-digit Agent WhatsApp Number.');
      return;
    }
    if (Number.isNaN(comm) || comm < 0 || comm > 100) {
      setAssignError('Company commission % must be between 0 and 100.');
      return;
    }

    const url = buildAgentAssignmentWhatsAppUrl(booking, trimmedName, cleanedPhone, comm);
    onAssignAgent(booking.id, trimmedName, cleanedPhone, comm);
    openExternalLink(url);
  };

  const handleReassignConfirm = () => {
    const picked = agents.find((a) => a.id === reassignAgentId);
    if (!picked) return;
    const url = buildAgentAssignmentWhatsAppUrl(
      booking,
      picked.name,
      picked.phone,
      commissionPercent
    );
    onAssignAgent(booking.id, picked.name, picked.phone, commissionPercent);
    setShowReassign(false);
    openExternalLink(url);
  };

  const handleOtpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError(null);
    const entered = otpInput.replace(/\D/g, '').trim();
    if (entered !== booking.startOtp) {
      setOtpError('Invalid 4-digit Start OTP. Please confirm the code with the customer.');
      return;
    }
    setOtpInput('');
    onVerifyStartOtp(booking.id);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError(null);
    if (!file.type.startsWith('image/')) {
      setPhotoError('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }
    try {
      setPhotoBusy(true);
      const compressed = await compressImageFile(file);
      setStagedPhoto(compressed);
    } catch {
      setPhotoError('Could not process this photo. Please try another image.');
    } finally {
      setPhotoBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleMarkCompleted = () => {
    if (!stagedPhoto) {
      setPhotoError('Please upload an after-cleaning photo before marking work completed.');
      fileInputRef.current?.click();
      return;
    }
    onCompleteWithPhoto(booking.id, stagedPhoto);
    setStagedPhoto(null);
  };

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(BUSINESS.upiId);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      setCopiedUpi(false);
    }
  };

  const handleConfirmPayment = () => {
    setPaymentError(null);
    if (!numericAmount || numericAmount <= 0) {
      setPaymentError('Please enter a valid Final Amount Paid (₹) greater than 0.');
      return;
    }
    const formattedAmount = String(Math.round(numericAmount));
    const commissionToAdd = paymentMethod === 'cash' ? split.bossShare : 0;
    const assignedReceiptNo = onConfirmPayment(
      booking.id,
      formattedAmount,
      paymentMethod,
      commissionToAdd
    );
    const receiptUrl = buildReceiptWhatsAppUrl(
      {
        ...booking,
        paidAt: getTodayISO(),
        receiptNo: assignedReceiptNo,
        paymentMethod,
      },
      formattedAmount
    );
    openExternalLink(receiptUrl);
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError(null);
    if (rating < 1 || rating > 5) {
      setReviewError('Please select a star rating.');
      return;
    }
    onSubmitReview(booking.id, {
      rating,
      comment: comment.trim() || 'Spotless cleaning service!',
      submittedAt: new Date().toISOString(),
    });
  };

  const broadcastGroupUrl = buildBroadcastGroupWhatsAppUrl(booking);

  const assignUrl =
    booking.agentName && booking.agentPhone
      ? buildAgentAssignmentWhatsAppUrl(
          booking,
          booking.agentName,
          booking.agentPhone,
          commissionPercent
        )
      : '';

  const acceptedBossUrl =
    booking.agentName
      ? buildJobAcceptedBossWhatsAppUrl(booking.id, booking.agentName)
      : '';

  const payoutUrl =
    booking.agentPhone && numericAmount > 0
      ? buildAgentPayoutWhatsAppUrl(booking, numericAmount, commissionPercent)
      : '';

  const receiptUrl =
    booking.stage === 'paid' && booking.paidAmount
      ? buildReceiptWhatsAppUrl(booking, booking.paidAmount)
      : '';

  return (
    <article className="rounded-2xl border border-neutral-200 bg-white overflow-hidden">
      {/* Header Summary */}
      <div className="p-5 border-b border-neutral-100 flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-500">
            <span className="font-semibold text-neutral-900 tabular-nums">#{booking.id}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatDateDisplay(booking.preferredDate)}</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-neutral-800 tabular-nums">{booking.timeSlot}</span>
          </div>
          <h3 className="font-display text-base sm:text-lg font-bold text-neutral-950 leading-snug">
            {booking.service}
          </h3>
          <p className="text-sm text-neutral-700">
            {booking.customerName} ·{' '}
            <span className="tabular-nums">+91 {booking.phone}</span>
          </p>
          <p className="text-xs text-neutral-500 leading-relaxed">{booking.address}</p>
          {booking.promoNote && (
            <p className="mt-1 inline-flex items-center rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-950">
              🎉 {booking.promoNote}
            </p>
          )}
        </div>

        {(isBoss || roleView === 'customer') && (
          <button
            type="button"
            onClick={() => onDelete(booking.id)}
            aria-label={`Delete booking ${booking.id}`}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 transition-colors no-print"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* 5-Step Progress Rail (hidden when cancelled) */}
      {booking.stage === 'cancelled' ? (
        <div className="px-4 sm:px-5 py-3 bg-red-50 border-b border-red-200 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-red-900">
            Booking Cancelled
          </p>
          {booking.cancelledAt && (
            <span className="text-[11px] font-medium text-red-700 tabular-nums">
              {formatDateDisplay(booking.cancelledAt.slice(0, 10))}
            </span>
          )}
        </div>
      ) : (
        <div className="px-4 sm:px-5 py-3 bg-neutral-50 border-b border-neutral-100 space-y-2 no-print">
          <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] font-semibold">
            {[
              { num: 1, label: 'Broadcast' },
              { num: 2, label: 'OTP' },
              { num: 3, label: 'Clean' },
              { num: 4, label: 'Pay' },
              { num: 5, label: 'Receipt' },
            ].map((step, idx) => (
              <React.Fragment key={step.num}>
                <span
                  className={`whitespace-nowrap ${
                    currentStep >= step.num ? 'text-neutral-950' : 'text-neutral-400'
                  }`}
                >
                  {step.num}. {step.label}
                </span>
                {idx < 4 && (
                  <span
                    className={`h-px flex-1 ${
                      currentStep > step.num ? 'bg-neutral-950' : 'bg-neutral-300'
                    }`}
                    aria-hidden="true"
                  />
                )}
              </React.Fragment>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-neutral-900">
              {roleView === 'customer' && booking.stage === 'booked'
                ? 'Booking Confirmed — Assigning Nearest Expert'
                : STAGE_LABEL[booking.stage]}
            </p>
            {booking.agentName && booking.stage !== 'booked' && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Accepted by {booking.agentName}</span>
              </span>
            )}
          </div>
        </div>
      )}

      <div className="p-5 space-y-5">
        {booking.stage === 'cancelled' && (
          <div className="rounded-xl border border-red-200 bg-red-50/70 p-4 space-y-2">
            <p className="text-sm font-bold text-red-950">
              This booking was cancelled before service started.
            </p>
            <p className="text-xs text-red-800 leading-relaxed">
              Need to re-book or change your plan? You can schedule a new cleaning anytime with zero advance payment.
            </p>
            {roleView === 'customer' && (
              <a
                href={buildCancelBookingBossWhatsAppUrl(booking)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#25D366] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1ebe5d] transition-colors"
              >
                <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Alert Boss on WhatsApp</span>
              </a>
            )}
          </div>
        )}

        {/* Customer View: Start OTP display + Reschedule / Cancel before cleaning starts */}
        {roleView === 'customer' &&
          (booking.stage === 'booked' || booking.stage === 'assigned') && (
            <div className="space-y-3">
              <div className="rounded-xl bg-neutral-950 text-white p-4 flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-300">
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Service Start OTP</span>
                  </p>
                  <p className="text-xs text-neutral-400">
                    Share this code with your expert on arrival.
                  </p>
                </div>
                <span className="font-display text-2xl font-extrabold tracking-[0.2em] tabular-nums shrink-0">
                  {booking.startOtp}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={() => {
                    setRescheduleDate(booking.preferredDate || getTodayISO());
                    setRescheduleSlot(booking.timeSlot || TIME_SLOTS[0]);
                    setRescheduleSaved(false);
                    setConfirmCancel(false);
                    setShowReschedule((v) => !v);
                  }}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-900 hover:border-neutral-950 transition-colors"
                >
                  <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Reschedule Date/Slot</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowReschedule(false);
                    setConfirmCancel((v) => !v);
                  }}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors"
                >
                  <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Cancel Booking</span>
                </button>

                {rescheduleSaved && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                    <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Schedule updated!</span>
                  </span>
                )}
              </div>

              {showReschedule && (
                <div className="rounded-xl border border-neutral-300 bg-neutral-50 p-4 space-y-3 no-print">
                  <p className="text-xs font-bold text-neutral-950">
                    Choose New Date &amp; Time Slot
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-neutral-600">
                        New Date
                      </span>
                      <input
                        type="date"
                        min={getTodayISO()}
                        value={rescheduleDate}
                        onChange={(e) => setRescheduleDate(e.target.value)}
                        className="w-full min-h-[42px] rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-neutral-950 tabular-nums focus:border-neutral-950"
                      />
                    </label>
                    <div className="space-y-1">
                      <span className="block text-[11px] font-semibold text-neutral-600">
                        New Time Slot
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {TIME_SLOTS.map((slot) => (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => setRescheduleSlot(slot)}
                            className={`min-h-[38px] rounded-lg border px-2 py-1 text-[11px] font-bold tabular-nums transition-colors ${
                              rescheduleSlot === slot
                                ? 'border-neutral-950 bg-neutral-950 text-white'
                                : 'border-neutral-300 bg-white text-neutral-700 hover:border-neutral-600'
                            }`}
                          >
                            {slot}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!rescheduleDate) return;
                        onRescheduleBooking(booking.id, rescheduleDate, rescheduleSlot);
                        setShowReschedule(false);
                        setRescheduleSaved(true);
                      }}
                      className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-neutral-950 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 transition-colors"
                    >
                      Save New Date &amp; Slot
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowReschedule(false)}
                      className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-100"
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}

              {confirmCancel && (
                <div className="rounded-xl border border-red-300 bg-red-50 p-4 space-y-2.5 no-print">
                  <p className="text-xs font-bold text-red-950">
                    Cancel booking #{booking.id}? This will alert Hardik Patidar on WhatsApp.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const url = buildCancelBookingBossWhatsAppUrl(booking);
                        onCancelBooking(booking.id);
                        setConfirmCancel(false);
                        openExternalLink(url);
                      }}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 transition-colors"
                    >
                      <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Yes, Cancel &amp; Alert Boss</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmCancel(false)}
                      className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-100"
                    >
                      Keep Booking
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

        {/* ════════════════ STEP 1: Broadcast Pool / First-to-Accept / Boss Assign ════════════════ */}
        {booking.stage === 'booked' && roleView === 'customer' && (
          <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-4 space-y-1">
            <p className="text-sm font-bold text-neutral-950">
              Booking Confirmed — No Advance Payment
            </p>
            <p className="text-xs text-neutral-600 leading-relaxed">
              Your order has been broadcast to our verified Ahmedabad field team for your {booking.timeSlot} slot. Your Payment QR, PDF receipt, and review card will unlock after cleaning completion.
            </p>
          </div>
        )}

        {booking.stage === 'booked' && roleView === 'agent' && (
          <div className="space-y-3">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-emerald-800">
                  New Available Order · First-to-Accept
                </p>
                <p className="text-sm font-bold text-neutral-950 mt-0.5 tabular-nums">
                  Est. Bill: ₹{Number(getEstimatedPrice(booking.service) || 0).toLocaleString('en-IN')}{' '}
                  <span className="text-xs font-medium text-neutral-600">
                    ({100 - commissionPercent}% Expert Share)
                  </span>
                </p>
              </div>
            </div>

            {activeAgentDue > 0 ? (
              <button
                type="button"
                disabled
                className="flex w-full min-h-[52px] items-center justify-center gap-2 rounded-xl bg-red-100 border border-red-300 px-5 py-3 text-sm font-bold text-red-800 cursor-not-allowed"
              >
                <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Locked — Pay ₹{activeAgentDue.toLocaleString('en-IN')} Commission Due
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onRequestAccept(booking)}
                className="flex w-full min-h-[52px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 transition-colors"
              >
                <UserCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Accept Job Now</span>
              </button>
            )}
          </div>
        )}

        {booking.stage === 'booked' && isBoss && (
          <div className="space-y-5">
            {/* Boss Broadcast to WhatsApp Group button */}
            <a
              href={broadcastGroupUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full min-h-[50px] items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#1ebe5d] transition-colors text-center"
            >
              <Megaphone className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Broadcast Order to All Agents (WhatsApp Group/Link)</span>
            </a>

            {/* Manual Assign Fallback */}
            <form onSubmit={handleAssignSubmit} className="space-y-4 rounded-xl border border-neutral-200 bg-neutral-50/70 p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-neutral-950">
                <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Or Manually Assign Specific Agent</span>
              </div>

              {assignError && (
                <p
                  role="alert"
                  className="rounded-xl border border-neutral-900 bg-white px-3 py-2 text-xs font-semibold text-neutral-950"
                >
                  {assignError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={agentName}
                  onChange={(e) => setAgentName(e.target.value)}
                  placeholder="Enter agent full name"
                  aria-label="Agent Name"
                  className="w-full min-h-[42px] rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-sm text-neutral-950 focus:border-neutral-950"
                />
                <input
                  type="tel"
                  inputMode="numeric"
                  value={agentPhone}
                  onChange={(e) => setAgentPhone(e.target.value)}
                  placeholder="Agent WhatsApp (10 digits)"
                  aria-label="Agent WhatsApp Number"
                  className="w-full min-h-[42px] rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-sm text-neutral-950 tabular-nums focus:border-neutral-950"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-700">
                  <span>Commission %</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={commissionInput}
                    onChange={(e) => setCommissionInput(e.target.value)}
                    className="w-20 min-h-[38px] rounded-lg border border-neutral-300 bg-white px-2.5 py-1 text-sm font-bold text-neutral-950 tabular-nums"
                  />
                </label>
                <span className="text-xs text-neutral-500">
                  Expert keeps <strong className="text-neutral-900 tabular-nums">{Math.max(0, 100 - (Number(commissionInput) || 0))}%</strong>
                </span>
              </div>

              <button
                type="submit"
                className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-neutral-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 transition-colors"
              >
                <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Transfer Order on WhatsApp</span>
              </button>
            </form>
          </div>
        )}

        {/* ════════════════ STEP 2: Accepted / Assigned — Start OTP Gate ════════════════ */}
        {booking.stage === 'assigned' && (
          <div className="space-y-4">
            <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-neutral-500">
                    Order Locked &amp; Assigned
                  </p>
                  <p className="text-sm font-bold text-neutral-950">
                    Accepted by {booking.agentName} ·{' '}
                    <span className="tabular-nums font-medium">+91 {booking.agentPhone}</span>
                  </p>
                  {isBoss && (
                    <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
                      Commission: {commissionPercent}% Company / {100 - commissionPercent}% Agent
                    </p>
                  )}
                </div>

                {roleView === 'agent' && acceptedBossUrl && (
                  <a
                    href={acceptedBossUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1ebe5d] whitespace-nowrap shrink-0"
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Notify Boss on WhatsApp</span>
                  </a>
                )}

                {isBoss && (
                  <div className="flex flex-wrap gap-2 shrink-0">
                    {assignUrl && (
                      <a
                        href={assignUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-900 hover:bg-neutral-100 whitespace-nowrap"
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Resend Job</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowReassign((v) => !v)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-neutral-900 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-950 hover:bg-neutral-950 hover:text-white transition-colors whitespace-nowrap"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reassign</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Boss Manual Reassign / Release Override */}
              {isBoss && showReassign && (
                <div className="pt-3 border-t border-neutral-200 flex flex-col sm:flex-row gap-2.5">
                  <select
                    value={reassignAgentId}
                    onChange={(e) => setReassignAgentId(e.target.value)}
                    aria-label="Select replacement agent"
                    className="flex-1 min-h-[40px] rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-950"
                  >
                    {agents.map((ag) => (
                      <option key={ag.id} value={ag.id}>
                        {ag.name} (+91 {ag.phone})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleReassignConfirm}
                    className="min-h-[40px] rounded-lg bg-neutral-950 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 whitespace-nowrap"
                  >
                    Reassign &amp; Notify
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowReassign(false);
                      onReleaseToPool(booking.id);
                    }}
                    className="min-h-[40px] rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 whitespace-nowrap"
                  >
                    Release to Pool
                  </button>
                </div>
              )}
            </div>

            {/* Verified On-Site Live Face Selfie & GPS Location Badge */}
            <CheckinVerifiedSummary
              booking={booking}
              showMapsLink={true}
              isBoss={isBoss}
              onBossVerifyCheckin={onBossVerifyCheckin}
            />

            {isStaff && (() => {
              const isCheckinComplete = Boolean(
                booking.checkinSelfie &&
                  typeof booking.checkinLat === 'number' &&
                  typeof booking.checkinLng === 'number' &&
                  (booking.checkinFaceVerified ||
                    booking.checkinVerificationStatus === 'pending_boss_review' ||
                    booking.checkinVerificationStatus === 'boss_verified')
              );

              if (!isCheckinComplete) {
                return (
                  <div className="space-y-3">
                    <OnSiteCheckinPanel
                      booking={booking}
                      onCheckinComplete={onCheckinComplete}
                    />
                    <div className="rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-4 flex items-center gap-2.5 text-xs text-neutral-500">
                      <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        <strong>Start OTP Box Locked:</strong> Complete Live Face Selfie &amp; GPS check-in above to unlock OTP entry.
                      </span>
                    </div>
                  </div>
                );
              }

              return (
                <form onSubmit={handleOtpSubmit} className="space-y-3 rounded-xl border border-neutral-200 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`otp-input-${booking.id}`}
                      className="inline-flex items-center gap-1.5 text-sm font-bold text-neutral-950"
                    >
                      <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Step 2: Enter Customer 4-Digit Start OTP</span>
                    </label>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      id={`otp-input-${booking.id}`}
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                      placeholder="Enter 4-digit OTP"
                      className="flex-1 min-h-[46px] rounded-xl border border-neutral-300 bg-white px-4 py-2 text-base font-bold tracking-[0.25em] text-neutral-950 tabular-nums placeholder:tracking-normal placeholder:font-normal placeholder:text-sm focus:border-neutral-950"
                    />
                    <button
                      type="submit"
                      className="min-h-[46px] rounded-xl bg-neutral-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 transition-colors whitespace-nowrap"
                    >
                      Verify OTP &amp; Start
                    </button>
                  </div>

                  {otpError && (
                    <p role="alert" className="text-xs font-semibold text-red-700">
                      {otpError}
                    </p>
                  )}
                </form>
              );
            })()}
          </div>
        )}

        {/* ════════════════ STEP 3: Cleaning Checklist & After-Cleaning Photo ════════════════ */}
        {booking.stage === 'in_progress' && (
          <div className="space-y-4">
            <div className="rounded-xl bg-neutral-950 text-white px-4 py-3 flex items-center justify-between gap-2">
              <p className="text-sm font-bold">Cleaning In Progress</p>
              <span className="text-xs font-medium text-neutral-300 tabular-nums">
                {completedTasksCount} / {CHECKLIST_TASKS.length} Tasks Done
              </span>
            </div>

            <CheckinVerifiedSummary
              booking={booking}
              showMapsLink={true}
              isBoss={isBoss}
              onBossVerifyCheckin={onBossVerifyCheckin}
            />

            <div className="space-y-2">
              <p className="text-xs font-semibold text-neutral-600">Cleaning Checklist</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {CHECKLIST_TASKS.map((task) => {
                  const checked = Boolean(booking.checklist?.[task.key]);
                  if (!isStaff) {
                    return (
                      <div
                        key={task.key}
                        className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${
                          checked
                            ? 'border-neutral-950 bg-neutral-50 font-semibold text-neutral-950'
                            : 'border-neutral-200 bg-white text-neutral-500'
                        }`}
                      >
                        {checked ? (
                          <CheckSquare className="h-4 w-4 text-neutral-950 shrink-0" aria-hidden="true" />
                        ) : (
                          <Square className="h-4 w-4 text-neutral-400 shrink-0" aria-hidden="true" />
                        )}
                        <span>{task.label}</span>
                      </div>
                    );
                  }
                  return (
                    <button
                      key={task.key}
                      type="button"
                      onClick={() => onToggleChecklist(booking.id, task.key)}
                      className={`flex min-h-[46px] items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors ${
                        checked
                          ? 'border-neutral-950 bg-neutral-950 text-white font-semibold'
                          : 'border-neutral-300 bg-white text-neutral-900 hover:border-neutral-900'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="h-4 w-4 text-white shrink-0" aria-hidden="true" />
                      ) : (
                        <Square className="h-4 w-4 text-neutral-500 shrink-0" aria-hidden="true" />
                      )}
                      <span>{task.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {!isStaff ? (
              <p className="text-xs text-neutral-500">
                Payment QR code will unlock automatically once your expert uploads the after-cleaning verification photo.
              </p>
            ) : (
              <div className="space-y-3 pt-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                  aria-label="Upload after-cleaning photo"
                />

                {photoError && (
                  <p role="alert" className="text-xs font-semibold text-neutral-950">
                    {photoError}
                  </p>
                )}

                {stagedPhoto ? (
                  <div className="space-y-3">
                    <div className="relative overflow-hidden rounded-xl border border-neutral-200 bg-neutral-100">
                      <img
                        src={stagedPhoto}
                        alt="After-cleaning preview"
                        className="max-h-56 w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setStagedPhoto(null)}
                        aria-label="Remove photo"
                        className="absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-950/80 text-white hover:bg-neutral-950"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <button
                        type="button"
                        onClick={handleMarkCompleted}
                        className="flex flex-1 min-h-[48px] items-center justify-center gap-2 rounded-xl bg-neutral-950 px-4 py-3 text-sm font-semibold text-white hover:bg-neutral-800 transition-colors"
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Work Completed — Unlock Payment QR</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="min-h-[48px] rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-900 hover:bg-neutral-50 whitespace-nowrap"
                      >
                        Change Photo
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={photoBusy}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-neutral-950 px-4 py-3 text-sm font-semibold text-white hover:bg-neutral-800 transition-colors disabled:opacity-60"
                  >
                    <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {photoBusy
                        ? 'Processing photo...'
                        : 'Agent: Upload After-Cleaning Photo & Mark Complete'}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* ════════════════ STEP 4: QR Code Payment & Commission Split ════════════════ */}
        {booking.stage === 'completed_unpaid' && (
          <div className="space-y-5">
            <div className="rounded-xl bg-neutral-950 text-white px-4 py-3 flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <p className="text-sm font-semibold">
                Work Completed — Scan PhonePe QR Below to Pay
              </p>
            </div>

            <CheckinVerifiedSummary
              booking={booking}
              showMapsLink={true}
              isBoss={isBoss}
              onBossVerifyCheckin={onBossVerifyCheckin}
            />

            {booking.afterPhoto && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-neutral-500">
                  After-Cleaning Verification Photo
                </p>
                <div className="overflow-hidden rounded-xl border border-neutral-200 bg-neutral-100">
                  <img
                    src={booking.afterPhoto}
                    alt={`After-cleaning proof for ${booking.service}`}
                    className="max-h-56 w-full object-cover"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center rounded-2xl border border-neutral-200 bg-neutral-50 p-4 sm:p-5">
              <div className="sm:col-span-5 flex flex-col items-center">
                <div className="w-full max-w-[220px] overflow-hidden rounded-xl border border-neutral-200 bg-white p-2">
                  <SafeImage
                    src={BUSINESS.qrPath}
                    alt="Kalyan Home Cleaning Services PhonePe UPI QR Code"
                    fallbackTitle="PhonePe QR"
                    className="w-full h-auto max-h-[280px] object-contain mx-auto"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowFullQR(true)}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-700 hover:text-neutral-950"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Enlarge QR Code</span>
                </button>
              </div>

              <div className="sm:col-span-7 space-y-4">
                <div>
                  <p className="text-xs font-semibold text-neutral-500">
                    UPI ID (PhonePe / GPay / Paytm)
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2 rounded-xl border border-neutral-300 bg-white px-3 py-2">
                    <span className="font-mono text-xs sm:text-sm font-semibold text-neutral-950 truncate">
                      {BUSINESS.upiId}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyUpi}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-neutral-950 px-2.5 py-1 text-xs font-semibold text-white hover:bg-neutral-800 whitespace-nowrap shrink-0"
                    >
                      {copiedUpi ? (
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

                <div>
                  <label
                    htmlFor={`paid-amount-${booking.id}`}
                    className="block text-xs font-semibold text-neutral-700 mb-1"
                  >
                    Final Paid Amount (₹)
                  </label>
                  <div className="flex items-stretch rounded-xl border border-neutral-300 bg-white overflow-hidden focus-within:border-neutral-950">
                    <span className="inline-flex items-center px-3.5 bg-neutral-100 border-r border-neutral-200 text-sm font-bold text-neutral-900">
                      ₹
                    </span>
                    <input
                      id={`paid-amount-${booking.id}`}
                      type="number"
                      min={1}
                      inputMode="numeric"
                      value={paidAmount}
                      onChange={(e) => setPaidAmount(e.target.value)}
                      placeholder="4599"
                      className="w-full min-h-[46px] px-3.5 py-2 text-sm font-bold text-neutral-950 tabular-nums focus:outline-none"
                    />
                  </div>
                  {paymentError && (
                    <p role="alert" className="mt-1.5 text-xs font-semibold text-neutral-950">
                      {paymentError}
                    </p>
                  )}
                </div>

                {isBoss && (
                  <div className="rounded-xl border border-neutral-300 bg-white p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-950">
                        <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Auto Commission Split</span>
                      </span>
                      <label className="flex items-center gap-1 text-[11px] font-medium text-neutral-600">
                        <span>Rate:</span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={commissionPercent}
                          onChange={(e) =>
                            onUpdateCommission(
                              booking.id,
                              Math.max(0, Math.min(100, Number(e.target.value) || 0))
                            )
                          }
                          aria-label="Company commission percentage"
                          className="w-12 rounded-md border border-neutral-300 px-1.5 py-0.5 text-center text-xs font-bold text-neutral-950 tabular-nums"
                        />
                        <span>%</span>
                      </label>
                    </div>

                    <dl className="space-y-1 text-xs tabular-nums">
                      <div className="flex justify-between">
                        <dt className="text-neutral-600">Total Bill Paid:</dt>
                        <dd className="font-bold text-neutral-950">
                          ₹{split.total.toLocaleString('en-IN')}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-neutral-600">
                          Company Commission ({split.percent}%):
                        </dt>
                        <dd className="font-bold text-neutral-950">
                          ₹{split.bossShare.toLocaleString('en-IN')}
                        </dd>
                      </div>
                      <div className="flex justify-between pt-1.5 border-t border-neutral-200 text-sm">
                        <dt className="font-bold text-neutral-950">Agent Net Payout:</dt>
                        <dd className="font-extrabold text-neutral-950">
                          ₹{split.agentShare.toLocaleString('en-IN')}
                        </dd>
                      </div>
                    </dl>

                    {payoutUrl && (
                      <a
                        href={payoutUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex w-full min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-neutral-900 bg-white px-3 py-2 text-xs font-semibold text-neutral-950 hover:bg-neutral-100 transition-colors"
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Send Payout Summary to Agent WhatsApp</span>
                      </a>
                    )}
                  </div>
                )}

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-neutral-700">
                    Payment Received Via
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('upi')}
                      className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                        paymentMethod === 'upi'
                          ? 'border-neutral-950 bg-neutral-950 text-white'
                          : 'border-neutral-300 bg-white text-neutral-700 hover:border-neutral-600'
                      }`}
                    >
                      UPI / PhonePe
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('cash')}
                      className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                        paymentMethod === 'cash'
                          ? 'border-red-700 bg-red-600 text-white'
                          : 'border-neutral-300 bg-white text-neutral-700 hover:border-neutral-600'
                      }`}
                    >
                      Cash by Agent
                    </button>
                  </div>
                  {paymentMethod === 'cash' && booking.agentName && (
                    <p className="rounded-lg bg-amber-50 border border-amber-300 px-3 py-2 text-[11px] font-semibold text-amber-950 leading-relaxed tabular-nums">
                      ₹{split.bossShare.toLocaleString('en-IN')} ({split.percent}% company commission) will be added to{' '}
                      <strong>{booking.agentName}</strong>&apos;s Pending Commission Due and auto-lock new orders until transferred to Boss UPI.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleConfirmPayment}
                  className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-neutral-950 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-neutral-800"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Confirm Payment &amp; Send Receipt</span>
                </button>
              </div>
            </div>

            {/* AI Payment Screenshot & Duplicate UTR Fraud Verification */}
            <PaymentScreenshotVerifier
              booking={booking}
              expectedAmount={numericAmount}
              isBoss={isBoss}
              onUtrVerified={(payload) => {
                if (payload.amount > 0) {
                  setPaidAmount(String(Math.round(payload.amount)));
                }
                onUtrVerified(booking.id, payload);
              }}
              onScreenshotSaved={
                onScreenshotSaved
                  ? (payload) => onScreenshotSaved(booking.id, payload)
                  : undefined
              }
              onBossVerifyScreenshot={onBossVerifyPaymentScreenshot}
            />
          </div>
        )}

        {/* ════════════════ STEP 5: Official PDF Receipt & Google Review Unlock ════════════════ */}
        {booking.stage === 'paid' && (
          <div className="space-y-5">
            <OfficialReceiptCard booking={booking} receiptUrl={receiptUrl} />

            <CheckinVerifiedSummary
              booking={booking}
              showMapsLink={true}
              isBoss={isBoss}
              onBossVerifyCheckin={onBossVerifyCheckin}
            />

            {roleView === 'customer' && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 no-print">
                <div className="flex items-start gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="text-xs font-bold text-emerald-950 leading-snug">
                    Covered by our 7-Day Free Touch-Up &amp; Re-Clean Guarantee
                  </p>
                </div>
                <a
                  href={buildReCleanClaimWhatsAppUrl(booking)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Need Touch-Up? Claim 7-Day Free Re-Clean</span>
                </a>
              </div>
            )}

            {isBoss && (
              <div className="rounded-xl border border-neutral-200 bg-white p-4 space-y-2.5 no-print">
                <p className="text-xs font-bold text-neutral-950">
                  Final Payout &amp; Commission Split
                </p>
                <dl className="grid grid-cols-3 gap-2 text-center tabular-nums">
                  <div className="rounded-lg bg-neutral-50 p-2.5">
                    <dt className="text-[11px] text-neutral-500">Total Bill</dt>
                    <dd className="text-sm font-bold text-neutral-950 mt-0.5">
                      ₹{calculateCommissionSplit(Number(booking.paidAmount || 0), commissionPercent).total.toLocaleString('en-IN')}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-neutral-50 p-2.5">
                    <dt className="text-[11px] text-neutral-500">Company ({commissionPercent}%)</dt>
                    <dd className="text-sm font-bold text-neutral-950 mt-0.5">
                      ₹{calculateCommissionSplit(Number(booking.paidAmount || 0), commissionPercent).bossShare.toLocaleString('en-IN')}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-neutral-950 text-white p-2.5">
                    <dt className="text-[11px] text-neutral-300">Agent Payout</dt>
                    <dd className="text-sm font-bold mt-0.5">
                      ₹{calculateCommissionSplit(Number(booking.paidAmount || 0), commissionPercent).agentShare.toLocaleString('en-IN')}
                    </dd>
                  </div>
                </dl>
                {booking.agentPhone && (
                  <a
                    href={buildAgentPayoutWhatsAppUrl(
                      booking,
                      Number(booking.paidAmount || 0),
                      commissionPercent
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-semibold text-neutral-900 hover:bg-neutral-50"
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Send Payout Summary to Agent WhatsApp</span>
                  </a>
                )}
              </div>
            )}

            {booking.afterPhoto && (
              <div className="overflow-hidden rounded-xl border border-neutral-200 bg-neutral-100 no-print">
                <img
                  src={booking.afterPhoto}
                  alt={`Completed cleaning photo for ${booking.service}`}
                  className="max-h-48 w-full object-cover"
                />
              </div>
            )}

            {isBoss && booking.paymentScreenshot && (
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 flex items-center gap-3 no-print">
                <img
                  src={booking.paymentScreenshot}
                  alt={`Payment screenshot for ${booking.id}`}
                  className="h-14 w-14 rounded-lg object-cover border border-neutral-300 bg-white shrink-0"
                />
                <div className="min-w-0 flex-1 text-xs">
                  <p className="font-bold text-neutral-950">
                    {booking.paymentScreenshotStatus === 'boss_verified'
                      ? '✅ Payment Screenshot Verified by Boss'
                      : booking.paymentScreenshotStatus === 'ai_verified'
                        ? '✅ Payment Screenshot AI Verified'
                        : 'Saved · Pending Boss Verification'}
                  </p>
                  {booking.paymentScreenshotStatus === 'pending_boss_review' &&
                    onBossVerifyPaymentScreenshot && (
                      <button
                        type="button"
                        onClick={() => onBossVerifyPaymentScreenshot(booking.id)}
                        className="mt-1 inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>Mark Screenshot Verified</span>
                      </button>
                    )}
                </div>
              </div>
            )}

            <div className="rounded-2xl border-2 border-neutral-950 bg-white p-5 space-y-4 no-print">
              <div>
                <h4 className="font-display text-base font-bold text-neutral-950">
                  Rate Your Experience (5 ⭐)
                </h4>
                <p className="mt-0.5 text-xs text-neutral-600">
                  Thank you for completing payment! Share a rating below or post your review on Google.
                </p>
              </div>

              {booking.review ? (
                <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-4 space-y-1.5">
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`h-4 w-4 ${
                          i < booking.review!.rating
                            ? 'fill-neutral-950 text-neutral-950'
                            : 'text-neutral-300'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <p className="text-sm text-neutral-800">{booking.review.comment}</p>
                  <p className="text-xs font-semibold text-neutral-500">
                    Feedback saved. Thank you for choosing {BUSINESS.shortName}!
                  </p>
                </div>
              ) : (
                <form onSubmit={handleReviewSubmit} className="space-y-3">
                  <div className="flex items-center gap-1.5" role="group" aria-label="Select star rating">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                        className="flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-200 hover:border-neutral-950 transition-colors"
                      >
                        <Star
                          className={`h-5 w-5 ${
                            star <= rating
                              ? 'fill-neutral-950 text-neutral-950'
                              : 'text-neutral-300'
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </div>

                  <textarea
                    rows={2}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share a quick note about our cleaning team..."
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-950 resize-none"
                  />

                  {reviewError && (
                    <p role="alert" className="text-xs font-semibold text-neutral-950">
                      {reviewError}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="w-full min-h-[44px] rounded-xl border border-neutral-950 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-950 hover:bg-neutral-50 transition-colors"
                  >
                    Submit In-App Rating
                  </button>
                </form>
              )}

              <a
                href={BUSINESS.googleReviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-neutral-950 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-neutral-800"
              >
                <Star className="h-4 w-4 fill-white text-white" aria-hidden="true" />
                <span>Post Review on Google</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Fullscreen QR preview modal */}
      {showFullQR && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Full Screen PhonePe Payment QR Code"
          onClick={() => setShowFullQR(false)}
        >
          <div
            className="relative w-full max-w-sm rounded-2xl bg-white p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-neutral-950">Scan to Pay via UPI</p>
              <button
                type="button"
                onClick={() => setShowFullQR(false)}
                aria-label="Close QR preview"
                className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-neutral-100"
              >
                <X className="h-5 w-5 text-neutral-900" />
              </button>
            </div>
            <SafeImage
              src={BUSINESS.qrPath}
              alt="Full Screen PhonePe UPI QR Code"
              fallbackTitle="PhonePe QR"
              className="w-full max-h-[70vh] object-contain mx-auto rounded-lg"
            />
            <p className="text-center font-mono text-xs font-semibold text-neutral-800">
              UPI ID: {BUSINESS.upiId}
            </p>
          </div>
        </div>
      )}
    </article>
  );
};
