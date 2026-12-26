import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, KeyRound, MessageCircle, ShieldCheck } from 'lucide-react';
import { BOOKABLE_SERVICES, BUSINESS, TIME_SLOTS } from '../data/services';
import type { Booking, CustomerSession } from '../types';
import {
  buildBookingWhatsAppUrl,
  formatDateDisplay,
  generateStartOtp,
  getTodayISO,
  normalizeIndianPhone,
  openExternalLink,
} from '../utils/helpers';

interface BookNowTabProps {
  preselectedService: string;
  preselectedPromoNote?: string;
  customerSession?: CustomerSession | null;
  onCreateBooking: (booking: Booking) => void;
  onGoToBookings: () => void;
}

export const BookNowTab: React.FC<BookNowTabProps> = ({
  preselectedService,
  preselectedPromoNote = '',
  customerSession = null,
  onCreateBooking,
  onGoToBookings,
}) => {
  const [customerName, setCustomerName] = useState(customerSession?.name || '');
  const [phone, setPhone] = useState(customerSession?.phone || '');
  const [address, setAddress] = useState('');
  const [service, setService] = useState<string>(
    preselectedService || BOOKABLE_SERVICES[2]
  );
  const [promoNote, setPromoNote] = useState<string>(preselectedPromoNote);
  const [preferredDate, setPreferredDate] = useState(getTodayISO());
  const [timeSlot, setTimeSlot] = useState<string>(TIME_SLOTS[0]);
  const [error, setError] = useState<string | null>(null);
  const [submittedInfo, setSubmittedInfo] = useState<{
    booking: Booking;
    whatsappUrl: string;
  } | null>(null);

  useEffect(() => {
    if (preselectedService) {
      setService(preselectedService);
      setSubmittedInfo(null);
    }
  }, [preselectedService]);

  useEffect(() => {
    if (preselectedPromoNote) {
      setPromoNote(preselectedPromoNote);
      setSubmittedInfo(null);
    }
  }, [preselectedPromoNote]);

  useEffect(() => {
    if (customerSession) {
      setPhone(customerSession.phone);
      if (customerSession.name) {
        setCustomerName((prev) => prev || customerSession.name || '');
      }
    }
  }, [customerSession]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = customerName.trim();
    const normalizedPhone = normalizeIndianPhone(phone);
    const trimmedAddress = address.trim();

    if (trimmedName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (normalizedPhone.length !== 10) {
      setError('Please enter a valid 10-digit WhatsApp mobile number.');
      return;
    }
    if (trimmedAddress.length < 5) {
      setError('Please enter your Ahmedabad area or complete address.');
      return;
    }
    if (!preferredDate) {
      setError('Please choose a preferred cleaning date.');
      return;
    }

    const startOtp = generateStartOtp();
    const newBooking: Booking = {
      id: `KH-${Date.now().toString().slice(-6)}`,
      customerName: trimmedName,
      phone: normalizedPhone,
      address: trimmedAddress,
      service,
      preferredDate,
      timeSlot,
      startOtp,
      ...(promoNote.trim() ? { promoNote: promoNote.trim().slice(0, 120) } : {}),
      createdAt: new Date().toISOString(),
      stage: 'booked',
      commissionPercent: 20,
      checklist: {
        livingRoom: false,
        kitchen: false,
        bathroom: false,
        freeSofa: false,
      },
    };

    const whatsappUrl = buildBookingWhatsAppUrl(newBooking);

    onCreateBooking(newBooking);
    setSubmittedInfo({ booking: newBooking, whatsappUrl });
    openExternalLink(whatsappUrl);

    setCustomerName(customerSession?.name || '');
    setPhone(customerSession?.phone || '');
    setAddress('');
  };

  if (submittedInfo) {
    return (
      <div className="max-w-xl mx-auto">
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-7 w-7 text-neutral-950 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-neutral-950">
                Booking Confirmed &amp; OTP Generated
              </h1>
              <p className="mt-1 text-sm text-neutral-600">
                Booking details and your Service Start OTP were prepared for Boss WhatsApp ({BUSINESS.phoneDisplay}). No advance payment required.
              </p>
            </div>
          </div>

          {/* Prominent Start OTP display */}
          <div className="rounded-2xl bg-neutral-950 text-white p-5 text-center space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-300">
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Your 4-Digit Service Start OTP</span>
            </div>
            <p className="font-display text-3xl sm:text-4xl font-extrabold tracking-[0.25em] tabular-nums pl-[0.25em]">
              {submittedInfo.booking.startOtp}
            </p>
            <p className="text-xs text-neutral-400">
              Share this OTP with your assigned cleaning expert when they arrive.
            </p>
          </div>

          <dl className="divide-y divide-neutral-100 rounded-xl bg-neutral-50 border border-neutral-200 px-4 text-sm">
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-neutral-500">Booking ID</dt>
              <dd className="font-semibold text-neutral-950 tabular-nums">
                {submittedInfo.booking.id}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-neutral-500">Customer</dt>
              <dd className="font-semibold text-neutral-950 text-right">
                {submittedInfo.booking.customerName}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-neutral-500">Service</dt>
              <dd className="font-semibold text-neutral-950 text-right">
                {submittedInfo.booking.service}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-neutral-500">Date &amp; Slot</dt>
              <dd className="font-semibold text-neutral-950 tabular-nums text-right">
                {formatDateDisplay(submittedInfo.booking.preferredDate)} · {submittedInfo.booking.timeSlot}
              </dd>
            </div>
            {submittedInfo.booking.promoNote && (
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-neutral-500">Offer Applied</dt>
                <dd className="font-bold text-amber-800 text-right">
                  {submittedInfo.booking.promoNote}
                </dd>
              </div>
            )}
          </dl>

          <div className="space-y-3">
            <a
              href={submittedInfo.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#25D366] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1ebe5d]"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>Send Booking + OTP to Boss WhatsApp</span>
            </a>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onGoToBookings}
                className="min-h-[44px] rounded-xl border border-neutral-900 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-950 transition-colors hover:bg-neutral-50"
              >
                Open Bookings Tab
              </button>
              <button
                type="button"
                onClick={() => setSubmittedInfo(null)}
                className="min-h-[44px] rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-sm font-medium text-neutral-700 transition-colors hover:bg-neutral-50"
              >
                Book Another Home
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-8 space-y-5"
        >
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-neutral-950">
              Book a Cleaning Service
            </h1>
            <p className="mt-1 text-sm text-neutral-600">
              Choose your preferred date and time slot. A unique 4-digit Start OTP will be generated and sent with your booking to Boss WhatsApp ({BUSINESS.phoneDisplay}).
            </p>
          </div>

          {customerSession && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-950 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">
                Signed in as{' '}
                {customerSession.name ? `${customerSession.name} · ` : ''}
                +91 {customerSession.phone} (auto-filled below)
              </span>
            </div>
          )}

          {promoNote && (
            <div className="rounded-xl border-2 border-amber-400 bg-amber-50 px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-amber-950">
                  🎉 {promoNote}
                </p>
                <p className="text-[11px] text-amber-900">
                  FLAT 15% OFF + FREE 3-Seater Sofa Shampooing on Full Home Deep Cleaning
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPromoNote('')}
                className="text-xs font-bold text-amber-900 hover:underline shrink-0"
              >
                Remove
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-neutral-900 bg-neutral-50 px-4 py-3 text-sm font-medium text-neutral-950"
            >
              {error}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label
                htmlFor="customer-name"
                className="block text-sm font-semibold text-neutral-900 mb-1.5"
              >
                Customer Name
              </label>
              <input
                id="customer-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g., Rohan Mehta"
                className="w-full min-h-[48px] rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-950 transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="customer-phone"
                className="block text-sm font-semibold text-neutral-900 mb-1.5"
              >
                Customer WhatsApp Number
              </label>
              <div className="flex items-stretch rounded-xl border border-neutral-300 bg-white overflow-hidden focus-within:border-neutral-950">
                <span className="inline-flex items-center px-3.5 bg-neutral-50 border-r border-neutral-200 text-sm font-semibold text-neutral-700 tabular-nums">
                  +91
                </span>
                <input
                  id="customer-phone"
                  type="tel"
                  inputMode="numeric"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="98765 43210"
                  className="w-full min-h-[48px] px-4 py-2.5 text-sm text-neutral-950 tabular-nums placeholder:text-neutral-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="customer-address"
                className="block text-sm font-semibold text-neutral-900 mb-1.5"
              >
                Ahmedabad Address
              </label>
              <textarea
                id="customer-address"
                required
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Flat no., society name, landmark, area (e.g., Vastrapur, Satellite, Prahlad Nagar)"
                className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-950 transition-colors resize-none"
              />
            </div>

            <div>
              <label
                htmlFor="service-needed"
                className="block text-sm font-semibold text-neutral-900 mb-1.5"
              >
                Service Needed
              </label>
              <select
                id="service-needed"
                value={service}
                onChange={(e) => setService(e.target.value)}
                className="w-full min-h-[48px] rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm text-neutral-950 focus:border-neutral-950 transition-colors"
              >
                {BOOKABLE_SERVICES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="preferred-date"
                className="block text-sm font-semibold text-neutral-900 mb-1.5"
              >
                Preferred Date
              </label>
              <input
                id="preferred-date"
                type="date"
                required
                min={getTodayISO()}
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
                className="w-full min-h-[48px] rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm text-neutral-950 tabular-nums focus:border-neutral-950 transition-colors"
              />
            </div>

            {/* Preferred Time Slot Selector */}
            <div>
              <span className="flex items-center gap-1.5 text-sm font-semibold text-neutral-900 mb-2">
                <Clock className="h-4 w-4 text-neutral-700" aria-hidden="true" />
                <span>Preferred Time Slot</span>
              </span>
              <div
                className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
                role="radiogroup"
                aria-label="Preferred Time Slot"
              >
                {TIME_SLOTS.map((slot) => {
                  const active = timeSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setTimeSlot(slot)}
                      className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs sm:text-sm font-semibold tabular-nums transition-colors whitespace-nowrap ${
                        active
                          ? 'border-neutral-950 bg-neutral-950 text-white'
                          : 'border-neutral-300 bg-white text-neutral-900 hover:border-neutral-900'
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="flex w-full min-h-[52px] items-center justify-center gap-2 rounded-xl bg-neutral-950 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-neutral-800 active:scale-[0.99]"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>Confirm Booking, Generate OTP &amp; Send</span>
          </button>
        </form>
      </div>

      {/* 5-Step Urban Company Assurance panel */}
      <aside className="lg:col-span-5 space-y-4">
        <div className="rounded-2xl bg-neutral-950 text-white p-6 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-base font-bold">
              5-Step Verified Cleaning System
            </h2>
          </div>
          <p className="text-sm text-neutral-300 leading-relaxed">
            Zero advance payment. Every job is protected by a unique 4-digit Service Start OTP, task checklist, after-cleaning photo proof, and official Udyam receipt.
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-6 space-y-3">
          <h2 className="font-display text-base font-bold text-neutral-950">
            How It Works
          </h2>
          <ol className="space-y-2.5 text-sm text-neutral-600 leading-relaxed">
            <li className="flex gap-3">
              <span className="font-bold text-neutral-950 tabular-nums">1.</span>
              <span>Boss assigns a verified cleaning expert &amp; sends the order via WhatsApp.</span>
            </li>
            <li className="flex gap-3">
              <span className="font-bold text-neutral-950 tabular-nums">2.</span>
              <span>Expert arrives and enters your 4-digit Start OTP to begin cleaning.</span>
            </li>
            <li className="flex gap-3">
              <span className="font-bold text-neutral-950 tabular-nums">3.</span>
              <span>Checklist tasks are completed and an after-cleaning photo is uploaded.</span>
            </li>
            <li className="flex gap-3">
              <span className="font-bold text-neutral-950 tabular-nums">4.</span>
              <span>PhonePe QR unlocks with automatic commission &amp; expert payout split.</span>
            </li>
            <li className="flex gap-3">
              <span className="font-bold text-neutral-950 tabular-nums">5.</span>
              <span>Official WhatsApp receipt is sent and Google review is unlocked.</span>
            </li>
          </ol>
        </div>
      </aside>
    </div>
  );
};
