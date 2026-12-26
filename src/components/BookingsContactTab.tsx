import React, { useState } from 'react';
import {
  BellRing,
  Briefcase,
  CalendarPlus,
  ExternalLink,
  Instagram,
  Lock,
  LockOpen,
  Mail,
  MapPin,
  Megaphone,
  MessageCircle,
  Phone,
  ShieldCheck,
  Star,
  User,
  UserCheck,
} from 'lucide-react';
import { BUSINESS } from '../data/services';
import type {
  Booking,
  CleaningChecklist,
  CustomerReview,
  CustomerSession,
  PartnerApplication,
  RoleView,
  StaffAuthRole,
  TeamAgent,
} from '../types';
import { calculateCommissionSplit, normalizeIndianPhone } from '../utils/helpers';
import { AcceptJobModal } from './AcceptJobModal';
import { BookingCard } from './BookingCard';
import type { OnSiteCheckinPayload } from './OnSiteCheckinPanel';
import { PartnerApplicationsCard } from './PartnerApplicationsCard';
import { PayCommissionModal } from './PayCommissionModal';
import { QuickOrderTransferCard } from './QuickOrderTransferCard';
import { SOSSafetyCard } from './SOSSafetyCard';
import { TeamRosterCard } from './TeamRosterCard';

interface BookingsContactTabProps {
  bookings: Booking[];
  agents: TeamAgent[];
  authRole: StaffAuthRole;
  roleView: RoleView;
  onChangeRole: (role: RoleView) => void;
  onOpenStaffLogin: () => void;
  onLockStaff: () => void;
  onSaveAgents: (agents: TeamAgent[]) => void;
  onUnlockAgent: (agentId: string) => void;
  activeAgentId: string;
  onSelectActiveAgent: (agentId: string) => void;
  onGoToBook: () => void;
  onAcceptJob: (
    bookingId: string,
    agentName: string,
    agentPhone: string
  ) => Promise<{ ok: boolean; alreadyAcceptedBy?: string; lockedCommissionDue?: number; error?: string }> | void;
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
  onDeleteBooking: (bookingId: string) => void;
  onTestRingtone: () => void;
  partnerApplications: PartnerApplication[];
  onOpenPartnerModal: () => void;
  onApprovePartner: (app: PartnerApplication) => Promise<void> | void;
  onVerifyPartnerKyc?: (app: PartnerApplication) => Promise<void> | void;
  onDeletePartnerApplication: (appId: string) => void;
  customerSession?: CustomerSession | null;
  onOpenCustomerLogin?: () => void;
  onLogoutCustomer?: () => void;
}

export const BookingsContactTab: React.FC<BookingsContactTabProps> = ({
  bookings,
  agents,
  authRole,
  roleView,
  onChangeRole,
  onOpenStaffLogin,
  onLockStaff,
  onSaveAgents,
  onUnlockAgent,
  activeAgentId,
  onSelectActiveAgent,
  onGoToBook,
  onAcceptJob,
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
  onDeleteBooking,
  onTestRingtone,
  partnerApplications,
  onOpenPartnerModal,
  onApprovePartner,
  onVerifyPartnerKyc,
  onDeletePartnerApplication,
  customerSession = null,
  onOpenCustomerLogin,
  onLogoutCustomer,
}) => {
  const [acceptTarget, setAcceptTarget] = useState<Booking | null>(null);
  const [showCommissionModal, setShowCommissionModal] = useState(false);

  const isStaffUnlocked = authRole === 'agent' || authRole === 'boss';
  const isBoss = authRole === 'boss' && roleView === 'boss';
  const isAgentView = isStaffUnlocked && roleView === 'agent';
  const isPersonalAgentSession = authRole === 'agent';

  const activeAgent = agents.find((a) => a.id === activeAgentId) || agents[0] || null;
  const activeAgentDue = Math.max(
    0,
    Math.round(Number(activeAgent?.pendingCommissionDue || 0))
  );
  const isActiveAgentLocked = isAgentView && activeAgentDue > 0;

  const matchesActiveAgent = (b: Booking): boolean => {
    if (!activeAgent) return false;
    const bPhone = (b.agentPhone || '').replace(/\D/g, '').slice(-10);
    const aPhone = (activeAgent.phone || '').replace(/\D/g, '').slice(-10);
    if (bPhone && aPhone && bPhone === aPhone) return true;
    return (
      Boolean(b.agentName) &&
      b.agentName!.trim().toLowerCase() === activeAgent.name.trim().toLowerCase()
    );
  };

  const broadcastPool = bookings.filter((b) => b.stage === 'booked');
  const activeAccepted = bookings.filter((b) => {
    if (b.stage === 'booked' || b.stage === 'cancelled') return false;
    // In personal Agent View, strictly show ONLY that logged-in agent's own jobs
    if (isPersonalAgentSession) return matchesActiveAgent(b);
    return true;
  });

  // Live Boss earnings summary from completed ('paid') bookings
  const completedBookings = bookings.filter((b) => b.stage === 'paid');
  const totalCompletedJobs = completedBookings.length;
  const totalGrossRevenue = completedBookings.reduce((sum, b) => {
    const amt = Number(String(b.paidAmount || 0).replace(/[^\d.]/g, '')) || 0;
    return sum + Math.round(amt);
  }, 0);
  const bossNetCommission = completedBookings.reduce((sum, b) => {
    const amt = Number(String(b.paidAmount || 0).replace(/[^\d.]/g, '')) || 0;
    return sum + calculateCommissionSplit(amt, b.commissionPercent ?? 20).bossShare;
  }, 0);

  const effectiveRole: RoleView =
    authRole === 'boss' ? roleView : authRole === 'agent' ? 'agent' : 'customer';

  const isCustomerView = effectiveRole === 'customer';
  const displayedBookings =
    isCustomerView && customerSession
      ? bookings.filter(
          (b) => normalizeIndianPhone(b.phone) === customerSession.phone
        )
      : bookings;

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header + Staff Login / Role Switcher */}
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 no-print">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950">
            Bookings &amp; Contact
          </h1>
          <p className="text-sm text-neutral-600">
            {isBoss
              ? `Boss Panel active — Logged in as ${BUSINESS.proprietor}. Broadcast orders, override assignments, or download receipts.`
              : isAgentView
                ? 'Field Agent Work Mode — Accept available jobs (first-come, first-served) and complete Start OTP checks.'
                : 'Track your booking status, Start OTP, PhonePe payment QR, official PDF receipt, and reviews.'}
          </p>
        </div>

        {!isStaffUnlocked ? (
          <button
            type="button"
            onClick={onOpenStaffLogin}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-neutral-800 hover:border-neutral-950 hover:text-neutral-950 transition-colors whitespace-nowrap shrink-0"
          >
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Boss &amp; Agent Login</span>
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {authRole === 'boss' ? (
              <div
                role="tablist"
                aria-label="Booking View Role Switcher"
                className="inline-grid grid-cols-3 rounded-xl bg-neutral-200/80 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={roleView === 'customer'}
                  onClick={() => onChangeRole('customer')}
                  className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    roleView === 'customer'
                      ? 'bg-neutral-950 text-white shadow-sm'
                      : 'text-neutral-700 hover:text-neutral-950'
                  }`}
                >
                  <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Customer</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={roleView === 'agent'}
                  onClick={() => onChangeRole('agent')}
                  className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    roleView === 'agent'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-neutral-700 hover:text-neutral-950'
                  }`}
                >
                  <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Agent</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={roleView === 'boss'}
                  onClick={() => onChangeRole('boss')}
                  className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    roleView === 'boss'
                      ? 'bg-neutral-950 text-white shadow-sm'
                      : 'text-neutral-700 hover:text-neutral-950'
                  }`}
                >
                  <Briefcase className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Boss</span>
                </button>
              </div>
            ) : (
              <span className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white whitespace-nowrap">
                <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Field Agent Mode</span>
              </span>
            )}

            <button
              type="button"
              onClick={onLockStaff}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:border-neutral-950 hover:text-neutral-950 transition-colors whitespace-nowrap"
              title="Lock Staff Mode"
            >
              <LockOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Lock</span>
            </button>
          </div>
        )}
      </header>

      {/* Boss-Only Live Earnings Summary, Quick Order Transfer, Team Roster & Test Mode */}
      {isBoss && (
        <div className="space-y-4">
          {/* Boss Live Earnings Summary Card */}
          <section
            aria-label="Boss Live Earnings Summary"
            className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5 space-y-3 no-print"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm sm:text-base font-bold text-neutral-950">
                Live Earnings Summary
              </h2>
              <span className="text-[11px] font-medium text-neutral-500">
                Completed Orders Only
              </span>
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5">
                <dt className="text-xs font-medium text-neutral-600">
                  Total Completed Jobs
                </dt>
                <dd className="mt-1 font-display text-2xl font-extrabold text-neutral-950">
                  {totalCompletedJobs}
                </dd>
              </div>
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5">
                <dt className="text-xs font-medium text-neutral-600">
                  Total Gross Revenue
                </dt>
                <dd className="mt-1 font-display text-2xl font-extrabold text-neutral-950">
                  ₹{totalGrossRevenue.toLocaleString('en-IN')}
                </dd>
              </div>
              <div className="rounded-xl bg-neutral-950 text-white p-3.5">
                <dt className="text-xs font-medium text-neutral-300">
                  Boss Net Commission Earned
                </dt>
                <dd className="mt-1 font-display text-2xl font-extrabold text-white">
                  ₹{bossNetCommission.toLocaleString('en-IN')}
                </dd>
              </div>
            </dl>
          </section>

          <QuickOrderTransferCard bookings={bookings} />

          <PartnerApplicationsCard
            applications={partnerApplications}
            agents={agents}
            onApprove={onApprovePartner}
            onVerifyKyc={onVerifyPartnerKyc}
            onDelete={onDeletePartnerApplication}
          />

          <TeamRosterCard
            agents={agents}
            onSaveAgents={onSaveAgents}
            onUnlockAgent={onUnlockAgent}
          />

          <div className="rounded-2xl border border-neutral-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
            <div className="flex items-start gap-2.5">
              <BellRing className="h-4 w-4 text-emerald-700 mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-xs font-bold text-neutral-950">
                  Live New Order Sound Alert Preview
                </p>
                <p className="text-xs text-neutral-600">
                  Test the loud chime &amp; vibration alert popup anytime (zero fake bookings created).
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onTestRingtone}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
            >
              <BellRing className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Test Ringtone Alert</span>
            </button>
          </div>
        </div>
      )}

      {/* Field Agent Personal Dashboard Card (strictly isolated when logged in as an agent) */}
      {isAgentView && (
        <div className="space-y-4 no-print">
          {isPersonalAgentSession && activeAgent ? (
            <div className="rounded-2xl border border-neutral-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                  Personal Agent Dashboard
                </p>
                <p className="font-display text-base font-extrabold text-neutral-950">
                  {activeAgent.name} ·{' '}
                  <span className="text-xs font-medium text-neutral-600 tabular-nums">
                    +91 {activeAgent.phone}
                  </span>
                </p>
                <p className="text-xs text-neutral-600 tabular-nums">
                  Your Commission Rate:{' '}
                  <strong className="text-neutral-950">
                    {activeAgent.defaultCommissionPercent ?? 20}% Company
                  </strong>{' '}
                  / {100 - (activeAgent.defaultCommissionPercent ?? 20)}% Your Payout
                </p>
              </div>
              <span
                className={`text-xs font-extrabold tabular-nums ${
                  activeAgentDue > 0 ? 'text-red-700' : 'text-emerald-700'
                }`}
              >
                {activeAgentDue > 0
                  ? `Wallet Due: ₹${activeAgentDue.toLocaleString('en-IN')} 🔒`
                  : 'Wallet Clear · ₹0 Due ✅'}
              </span>
            </div>
          ) : (
            <div className="rounded-2xl border border-neutral-200 bg-white p-4 space-y-2.5">
              <p className="text-xs font-bold text-neutral-950">
                Preview Field Agent View (Boss Mode)
              </p>
              {agents.length === 0 ? (
                <p className="text-xs text-neutral-500">
                  No agents in your roster yet. Add an agent or approve a Partner Application in Boss Panel.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {agents.map((agent) => {
                    const selected = activeAgent?.id === agent.id;
                    const due = Math.max(
                      0,
                      Math.round(Number(agent.pendingCommissionDue || 0))
                    );
                    return (
                      <button
                        key={agent.id}
                        type="button"
                        onClick={() => onSelectActiveAgent(agent.id)}
                        className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                          selected
                            ? due > 0
                              ? 'border-red-700 bg-red-600 text-white'
                              : 'border-emerald-700 bg-emerald-600 text-white'
                            : due > 0
                              ? 'border-red-300 bg-red-50 text-red-800'
                              : 'border-neutral-300 bg-white text-neutral-800 hover:border-neutral-950'
                        }`}
                      >
                        <span>{agent.name}</span>
                        {due > 0 && (
                          <span className="tabular-nums">
                            (₹{due.toLocaleString('en-IN')} 🔒)
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {isActiveAgentLocked ? (
            <div
              role="alert"
              className="rounded-2xl border-2 border-red-600 bg-red-50 p-5 space-y-4"
            >
              <div className="flex items-start gap-3">
                <Lock className="h-6 w-6 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-sm sm:text-base font-extrabold text-red-900 leading-snug">
                    🔒 ACCOUNT ON HOLD: You have ₹{activeAgentDue.toLocaleString('en-IN')} pending company commission. Transfer it to Boss UPI ({BUSINESS.upiId}) and ask {BUSINESS.proprietor} to unlock your ID for new orders.
                  </p>
                  <p className="text-xs font-semibold text-red-800">
                    New order ringtone alerts are muted and &ldquo;Accept Job Now&rdquo; is disabled until Boss unlocks your account.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCommissionModal(true)}
                className="flex w-full sm:w-auto min-h-[48px] items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white hover:bg-red-700 transition-colors"
              >
                <span>Pay Commission to Boss UPI Now</span>
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <BellRing className="h-4 w-4 text-emerald-700 mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-xs font-bold text-neutral-950">
                    Live Order Ringtone &amp; Vibration Alerts Active ({activeAgent?.name || 'Agent'})
                  </p>
                  <p className="text-xs text-neutral-600">
                    Keep this screen open — new orders chime loudly and vibrate until any agent taps Accept Job Now.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onTestRingtone}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
              >
                <BellRing className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Test Ringtone Alert</span>
              </button>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Bookings Column */}
        <section className="lg:col-span-7 space-y-6" aria-labelledby="active-bookings-heading">
          {isAgentView ? (
            <>
              {/* Field Agent Section 1: Available New Orders (Broadcast Pool) */}
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3 border-b border-emerald-200 pb-3">
                  <div className="flex items-center gap-2">
                    <Megaphone className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
                    <h2 className="font-display text-lg font-bold text-neutral-950">
                      Available New Orders{' '}
                      <span className="text-emerald-700 font-bold tabular-nums">
                        ({broadcastPool.length})
                      </span>
                    </h2>
                  </div>
                  <span className="text-xs font-semibold text-neutral-500">
                    Broadcast Pool
                  </span>
                </div>

                {broadcastPool.length === 0 ? (
                  <div className="rounded-2xl border border-neutral-200 bg-white p-6 text-center space-y-1.5">
                    <p className="text-sm font-bold text-neutral-950">
                      No unclaimed orders in the broadcast pool
                    </p>
                    <p className="text-xs text-neutral-500">
                      New customer bookings will appear here automatically for first-to-accept.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {broadcastPool.map((booking) => (
                      <BookingCard
                        key={booking.id}
                        booking={booking}
                        roleView="agent"
                        agents={agents}
                        activeAgentDue={activeAgentDue}
                        onRequestAccept={setAcceptTarget}
                        onAssignAgent={onAssignAgent}
                        onReleaseToPool={onReleaseToPool}
                        onCheckinComplete={onCheckinComplete}
                        onVerifyStartOtp={onVerifyStartOtp}
                        onToggleChecklist={onToggleChecklist}
                        onCompleteWithPhoto={onCompleteWithPhoto}
                        onUpdateCommission={onUpdateCommission}
                        onUtrVerified={onUtrVerified}
                        onScreenshotSaved={onScreenshotSaved}
                        onBossVerifyCheckin={onBossVerifyCheckin}
                        onBossVerifyPaymentScreenshot={onBossVerifyPaymentScreenshot}
                        onConfirmPayment={onConfirmPayment}
                        onSubmitReview={onSubmitReview}
                        onRescheduleBooking={onRescheduleBooking}
                        onCancelBooking={onCancelBooking}
                        onDelete={onDeleteBooking}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Field Agent Section 2: Accepted / Active Jobs */}
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3 border-b border-neutral-200 pb-3">
                  <h2
                    id="active-bookings-heading"
                    className="font-display text-lg font-bold text-neutral-950"
                  >
                    Accepted &amp; Active Jobs{' '}
                    <span className="text-neutral-500 font-medium tabular-nums">
                      ({activeAccepted.length})
                    </span>
                  </h2>
                </div>

                {activeAccepted.length === 0 ? (
                  <div className="rounded-2xl border border-neutral-200 bg-white p-6 text-center">
                    <p className="text-sm text-neutral-600">
                      Accepted orders lock here so you can enter the Start OTP, complete the checklist, and upload after-cleaning photos.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {activeAccepted.map((booking) => (
                      <BookingCard
                        key={booking.id}
                        booking={booking}
                        roleView="agent"
                        agents={agents}
                        onRequestAccept={setAcceptTarget}
                        onAssignAgent={onAssignAgent}
                        onReleaseToPool={onReleaseToPool}
                        onCheckinComplete={onCheckinComplete}
                        onVerifyStartOtp={onVerifyStartOtp}
                        onToggleChecklist={onToggleChecklist}
                        onCompleteWithPhoto={onCompleteWithPhoto}
                        onUpdateCommission={onUpdateCommission}
                        onUtrVerified={onUtrVerified}
                        onScreenshotSaved={onScreenshotSaved}
                        onBossVerifyCheckin={onBossVerifyCheckin}
                        onBossVerifyPaymentScreenshot={onBossVerifyPaymentScreenshot}
                        onConfirmPayment={onConfirmPayment}
                        onSubmitReview={onSubmitReview}
                        onRescheduleBooking={onRescheduleBooking}
                        onCancelBooking={onCancelBooking}
                        onDelete={onDeleteBooking}
                      />
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              {isCustomerView && onOpenCustomerLogin && (
                <div
                  className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print ${
                    customerSession
                      ? 'border-emerald-200 bg-emerald-50'
                      : 'border-neutral-200 bg-white'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {customerSession ? (
                      <UserCheck
                        className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    ) : (
                      <User
                        className="h-5 w-5 text-neutral-900 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-neutral-950">
                        {customerSession
                          ? `Logged in as ${
                              customerSession.name ? `${customerSession.name} · ` : ''
                            }+91 ${customerSession.phone}`
                          : 'Customer Mobile Number Login (Optional)'}
                      </p>
                      <p className="text-[11px] sm:text-xs text-neutral-600 leading-relaxed">
                        {customerSession
                          ? 'Showing only bookings, Start OTPs, and Official PDF Receipts linked to your mobile number.'
                          : 'Sign in with your 10-digit mobile number to pre-fill Book Now and view only your own orders.'}
                      </p>
                    </div>
                  </div>
                  {customerSession && onLogoutCustomer ? (
                    <button
                      type="button"
                      onClick={onLogoutCustomer}
                      className="inline-flex min-h-[38px] items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 py-1.5 text-xs font-semibold text-neutral-900 hover:bg-neutral-100 whitespace-nowrap shrink-0"
                    >
                      Log Out
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenCustomerLogin}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-neutral-950 px-4 py-2 text-xs font-bold text-white hover:bg-neutral-800 whitespace-nowrap shrink-0"
                    >
                      <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Mobile Login</span>
                    </button>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between gap-4 border-b border-neutral-200 pb-3 no-print">
                <h2
                  id="active-bookings-heading"
                  className="font-display text-lg font-bold text-neutral-950"
                >
                  {isBoss
                    ? 'All Orders (Broadcast & Accepted)'
                    : customerSession
                      ? 'My Bookings'
                      : 'Active Bookings'}{' '}
                  <span className="text-neutral-500 font-medium tabular-nums">
                    ({displayedBookings.length})
                  </span>
                </h2>
                <button
                  type="button"
                  onClick={onGoToBook}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-neutral-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 whitespace-nowrap shrink-0"
                >
                  <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>New Booking</span>
                </button>
              </div>

              {displayedBookings.length === 0 ? (
                <div className="rounded-2xl border border-neutral-200 bg-white p-8 sm:p-10 text-center space-y-4">
                  <p className="font-display text-base sm:text-lg font-bold text-neutral-950">
                    {isCustomerView && customerSession
                      ? `No bookings linked to +91 ${customerSession.phone} yet.`
                      : "No active bookings yet. Tap 'Book Now' to schedule your home cleaning!"}
                  </p>
                  <p className="text-sm text-neutral-600 max-w-sm mx-auto">
                    Free home visit across Ahmedabad with zero advance payment required.
                  </p>
                  <button
                    type="button"
                    onClick={onGoToBook}
                    className="inline-flex min-h-[46px] items-center justify-center rounded-xl bg-neutral-950 px-6 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 transition-colors"
                  >
                    Book Now
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {displayedBookings.map((booking) => (
                    <BookingCard
                      key={booking.id}
                      booking={booking}
                      roleView={effectiveRole}
                      agents={agents}
                      onRequestAccept={setAcceptTarget}
                      onAssignAgent={onAssignAgent}
                      onReleaseToPool={onReleaseToPool}
                      onCheckinComplete={onCheckinComplete}
                      onVerifyStartOtp={onVerifyStartOtp}
                      onToggleChecklist={onToggleChecklist}
                      onCompleteWithPhoto={onCompleteWithPhoto}
                      onUpdateCommission={onUpdateCommission}
                      onUtrVerified={onUtrVerified}
                      onScreenshotSaved={onScreenshotSaved}
                      onBossVerifyCheckin={onBossVerifyCheckin}
                      onBossVerifyPaymentScreenshot={onBossVerifyPaymentScreenshot}
                      onConfirmPayment={onConfirmPayment}
                      onSubmitReview={onSubmitReview}
                      onRescheduleBooking={onRescheduleBooking}
                      onCancelBooking={onCancelBooking}
                      onDelete={onDeleteBooking}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right Column: Google Reviews + 24/7 Help & Support + SOS Helpline */}
        <aside className="lg:col-span-5 space-y-5 no-print">
          <section
            aria-labelledby="google-reviews-card-heading"
            className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 space-y-4"
          >
            <div>
              <h2
                id="google-reviews-card-heading"
                className="font-display text-lg font-bold text-neutral-950"
              >
                Google Reviews (4.9 ⭐)
              </h2>
              <p className="mt-1 text-xs text-neutral-600 leading-relaxed">
                Verified ratings from Ahmedabad homeowners across Vastrapur, Satellite, Bodakdev &amp; Prahlad Nagar.
              </p>
            </div>

            <div className="flex items-center gap-1" aria-label="4.9 out of 5 stars on Google">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className="h-4 w-4 fill-neutral-950 text-neutral-950"
                  aria-hidden="true"
                />
              ))}
              <span className="ml-1.5 text-sm font-bold text-neutral-950 tabular-nums">
                4.9 / 5.0
              </span>
            </div>

            <a
              href={BUSINESS.googleReviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-neutral-950 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-neutral-800"
            >
              <Star className="h-4 w-4 fill-white text-white" aria-hidden="true" />
              <span>Read All Reviews &amp; Rate Us on Google</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </a>
          </section>

          <section
            aria-labelledby="help-support-heading"
            className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 space-y-5"
          >
            <div>
              <h2
                id="help-support-heading"
                className="font-display text-lg font-bold text-neutral-950"
              >
                24/7 Help &amp; Support
              </h2>
              <p className="mt-1 text-xs text-neutral-600">
                {BUSINESS.name} · {BUSINESS.tagline}
              </p>
            </div>

            <div className="space-y-2.5">
              <a
                href={BUSINESS.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1ebe5d] transition-colors"
              >
                <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>WhatsApp Support ({BUSINESS.phoneDisplay})</span>
              </a>

              <a
                href={BUSINESS.telHref}
                className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-neutral-950 px-4 py-3 text-sm font-semibold text-white hover:bg-neutral-800 transition-colors tabular-nums"
              >
                <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Call {BUSINESS.phoneDisplay}</span>
              </a>

              <a
                href={BUSINESS.emailHref}
                className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl border border-neutral-900 bg-white px-4 py-3 text-sm font-semibold text-neutral-950 hover:bg-neutral-50 transition-colors"
              >
                <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">Email: {BUSINESS.email}</span>
              </a>
            </div>

            <div className="divide-y divide-neutral-100 border-t border-neutral-100 pt-2 text-sm">
              <div className="py-3 flex items-start gap-3">
                <ShieldCheck className="h-4 w-4 text-neutral-900 mt-0.5 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-neutral-500">
                    Udyam Registration No. (MSME)
                  </p>
                  <p className="font-semibold text-neutral-950 tabular-nums">
                    Udyam Reg: {BUSINESS.udyam}
                  </p>
                </div>
              </div>

              <div className="py-3 flex items-start gap-3">
                <Instagram className="h-4 w-4 text-neutral-900 mt-0.5 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-neutral-500">Instagram</p>
                  <a
                    href={BUSINESS.instagramHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-neutral-950 hover:underline break-all"
                  >
                    {BUSINESS.instagramHandle}
                  </a>
                </div>
              </div>

              <div className="py-3 flex items-start gap-3">
                <MapPin className="h-4 w-4 text-neutral-900 mt-0.5 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-neutral-500">Office Address</p>
                  <p className="font-medium text-neutral-800 leading-relaxed">
                    {BUSINESS.fullAddress}
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section
            aria-label="Join as a Cleaning Partner"
            className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 space-y-3"
          >
            <div className="space-y-1">
              <h2 className="font-display text-base font-bold text-neutral-950">
                👷 Join as a Cleaning Partner — Work &amp; Earn with Us
              </h2>
              <p className="text-xs text-neutral-700 leading-relaxed">
                Looking for steady home cleaning work in Ahmedabad? Apply in 30 seconds and start receiving verified job alerts.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenPartnerModal}
              className="flex w-full min-h-[46px] items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 transition-colors"
            >
              Join as a Cleaning Partner
            </button>
          </section>

          <SOSSafetyCard />
        </aside>
      </div>

      {/* First-to-Accept Agent Picker Modal */}
      <AcceptJobModal
        open={Boolean(acceptTarget)}
        booking={acceptTarget}
        agents={agents}
        lockedAgent={isPersonalAgentSession ? activeAgent : null}
        onClose={() => setAcceptTarget(null)}
        onConfirmAccept={(bookingId, name, phone) => {
          return onAcceptJob(bookingId, name, phone);
        }}
      />

      {/* Pay Pending Commission to Boss UPI QR Modal */}
      <PayCommissionModal
        open={showCommissionModal}
        agent={activeAgent}
        onClose={() => setShowCommissionModal(false)}
      />
    </div>
  );
};
