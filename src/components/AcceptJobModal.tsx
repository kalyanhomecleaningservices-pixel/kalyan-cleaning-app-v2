import React, { useEffect, useState } from 'react';
import { KeyRound, UserCheck, X } from 'lucide-react';
import type { Booking, TeamAgent } from '../types';
import { formatDateDisplay } from '../utils/helpers';

interface AcceptJobModalProps {
  open: boolean;
  booking: Booking | null;
  agents: TeamAgent[];
  lockedAgent?: TeamAgent | null;
  onClose: () => void;
  onConfirmAccept: (
    bookingId: string,
    agentName: string,
    agentPhone: string
  ) => Promise<{ ok: boolean; alreadyAcceptedBy?: string; lockedCommissionDue?: number; error?: string }> | void;
}

/**
 * First-to-Accept job confirmation modal.
 * - If `lockedAgent` is logged in, locks directly to their own profile (hiding other agents).
 * - Otherwise (standalone WhatsApp broadcast link), requires entering their unique personal
 *   4-digit Agent PIN to verify identity without exposing the roster.
 */
export const AcceptJobModal: React.FC<AcceptJobModalProps> = ({
  open,
  booking,
  agents,
  lockedAgent = null,
  onClose,
  onConfirmAccept,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setPinInput('');
      setError(null);
    }
  }, [open, booking?.id]);

  if (!open || !booking) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    let targetAgent: TeamAgent | null = lockedAgent;

    if (!targetAgent) {
      const cleanedPin = pinInput.replace(/\D/g, '').slice(0, 4);
      if (cleanedPin.length !== 4) {
        setError('Please enter your unique personal 4-digit Agent PIN.');
        return;
      }
      targetAgent =
        agents.find(
          (a) =>
            typeof a.loginPin === 'string' &&
            a.loginPin.replace(/\D/g, '') === cleanedPin
        ) || null;
      if (!targetAgent) {
        setError('Invalid personal Agent PIN. Please ask Hardik Patidar for your unique 4-digit PIN.');
        return;
      }
    }

    const due = Math.max(0, Math.round(Number(targetAgent.pendingCommissionDue || 0)));
    if (due > 0) {
      setError(
        `🔒 ACCOUNT ON HOLD: You have ₹${due.toLocaleString('en-IN')} pending company commission. Pay Boss UPI and get unlocked before accepting new jobs.`
      );
      return;
    }

    try {
      setSubmitting(true);
      const res = await onConfirmAccept(
        booking.id,
        targetAgent.name,
        targetAgent.phone
      );
      if (res && !res.ok) {
        setError(
          res.lockedCommissionDue && res.lockedCommissionDue > 0
            ? `🔒 ACCOUNT ON HOLD: You have ₹${res.lockedCommissionDue.toLocaleString('en-IN')} pending company commission. Pay Boss UPI to unlock your ID.`
            : res.alreadyAcceptedBy
              ? `Too late! This job was just accepted by ${res.alreadyAcceptedBy}.`
              : res.error || 'Could not accept this job right now. Please try again.'
        );
        return;
      }
      onClose();
    } catch {
      setError('Network error while locking this job. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="accept-job-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <UserCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="accept-job-title"
                className="font-display text-base font-bold text-neutral-950"
              >
                Accept Job #{booking.id}
              </h2>
              <p className="text-xs text-neutral-500">
                First-come, first-served · Locks job securely to your account
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close accept job modal"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3.5 text-xs space-y-1">
          <p className="font-bold text-neutral-950 text-sm">{booking.service}</p>
          <p className="text-neutral-700">{booking.address}</p>
          <p className="text-neutral-500 tabular-nums">
            {formatDateDisplay(booking.preferredDate)} · {booking.timeSlot}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {lockedAgent ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 space-y-0.5">
              <p className="text-[11px] font-semibold text-emerald-800">
                Accepting as Logged-In Technician
              </p>
              <p className="text-sm font-bold text-neutral-950">
                {lockedAgent.name} ·{' '}
                <span className="tabular-nums font-medium">+91 {lockedAgent.phone}</span>
              </p>
              <p className="text-[11px] text-emerald-900 pt-0.5">
                On arrival, complete live face selfie &amp; GPS check-in before asking for Start OTP.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <label
                htmlFor="accept-job-pin"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-800"
              >
                <KeyRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Enter Your Personal 4-Digit Agent PIN</span>
              </label>
              <input
                id="accept-job-pin"
                type="password"
                inputMode="numeric"
                maxLength={4}
                autoComplete="one-time-code"
                value={pinInput}
                onChange={(e) => {
                  setError(null);
                  setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                }}
                placeholder="••••"
                className="w-full min-h-[52px] rounded-xl border border-neutral-300 bg-white px-4 py-2 text-center font-display text-2xl font-bold tracking-[0.45em] text-neutral-950 tabular-nums focus:border-neutral-950"
              />
              <p className="text-[11px] text-neutral-500">
                This verifies your identity and locks the job directly to your personal dashboard.
              </p>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-900">
              {error}
            </p>
          )}

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-[48px] flex-1 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || (!lockedAgent && pinInput.length !== 4)}
              className="min-h-[48px] flex-[1.6] rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 transition-colors disabled:opacity-60"
            >
              {submitting ? 'Locking Job...' : 'Confirm & Lock Job'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
