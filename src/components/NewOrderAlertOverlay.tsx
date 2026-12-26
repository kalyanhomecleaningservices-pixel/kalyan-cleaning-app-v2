import React from 'react';
import { BellRing, CheckCircle2, Clock, IndianRupee, MapPin, UserCheck, VolumeX } from 'lucide-react';
import { getEstimatedPrice } from '../data/services';
import type { Booking } from '../types';
import { formatDateDisplay } from '../utils/helpers';

interface NewOrderAlertOverlayProps {
  booking: Booking | null;
  isTestAlert?: boolean;
  onAcceptNow: (booking: Booking) => void;
  onMute: () => void;
}

export const NewOrderAlertOverlay: React.FC<NewOrderAlertOverlayProps> = ({
  booking,
  isTestAlert = false,
  onAcceptNow,
  onMute,
}) => {
  if (!booking) return null;

  const estPrice = getEstimatedPrice(booking.service);
  const priceDisplay = estPrice
    ? `₹${Number(estPrice).toLocaleString('en-IN')}`
    : 'Custom Quote';

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="new-order-alert-heading"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-neutral-950/92 p-4 backdrop-blur-sm animate-[pulse_1.4s_ease-in-out_infinite] motion-reduce:animate-none"
    >
      <div className="w-full max-w-md rounded-3xl border-4 border-emerald-400 bg-white shadow-2xl overflow-hidden">
        {/* Flashing Alert Header */}
        <div className="bg-emerald-600 px-5 py-4 text-white text-center space-y-1">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white/20 mx-auto">
            <BellRing className="h-7 w-7 text-white animate-bounce" aria-hidden="true" />
          </div>
          <h2
            id="new-order-alert-heading"
            className="font-display text-lg sm:text-xl font-extrabold tracking-tight"
          >
            🔔 NEW CLEANING ORDER ALERT!
          </h2>
          <p className="text-xs font-semibold text-emerald-100 tabular-nums">
            {isTestAlert
              ? 'Test Alert — Ringtone & Vibration Preview'
              : `Booking ID #${booking.id} · First agent to accept gets this job`}
          </p>
        </div>

        {/* Order Details */}
        <div className="p-5 sm:p-6 space-y-4">
          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 space-y-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">
                Service Package
              </p>
              <p className="font-display text-base sm:text-lg font-extrabold text-neutral-950 leading-snug">
                {booking.service}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-neutral-200 text-xs">
              <div className="flex items-start gap-2">
                <IndianRupee className="h-4 w-4 text-emerald-700 mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-neutral-500">Est. Amount</p>
                  <p className="font-extrabold text-neutral-950 text-sm tabular-nums">
                    {priceDisplay}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Clock className="h-4 w-4 text-neutral-700 mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-neutral-500">Time Slot</p>
                  <p className="font-bold text-neutral-950 text-sm tabular-nums">
                    {booking.timeSlot}
                  </p>
                  <p className="text-[11px] text-neutral-500">
                    {formatDateDisplay(booking.preferredDate)}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2 pt-2 border-t border-neutral-200 text-xs">
              <MapPin className="h-4 w-4 text-neutral-700 mt-0.5 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-neutral-500">Customer Area</p>
                <p className="font-semibold text-neutral-900 leading-relaxed">
                  {booking.address}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => onAcceptNow(booking)}
              className="flex w-full min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3.5 text-base font-extrabold text-white shadow-md hover:bg-emerald-700 active:scale-[0.99] transition-all"
            >
              {isTestAlert ? (
                <>
                  <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Stop Test &amp; Looks Good</span>
                </>
              ) : (
                <>
                  <UserCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Accept Job Now</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onMute}
              className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-neutral-700 px-5 py-3 text-sm font-bold text-white hover:bg-neutral-800 transition-colors"
            >
              <VolumeX className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Mute Ringtone</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
