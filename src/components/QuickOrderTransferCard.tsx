import React, { useState } from 'react';
import { MessageCircle, Zap } from 'lucide-react';
import { BOOKABLE_SERVICES, getEstimatedPrice } from '../data/services';
import type { Booking } from '../types';
import {
  buildQuickTransferWhatsAppUrl,
  calculateCommissionSplit,
  normalizeIndianPhone,
  openExternalLink,
} from '../utils/helpers';

interface QuickOrderTransferCardProps {
  bookings: Booking[];
}

export const QuickOrderTransferCard: React.FC<QuickOrderTransferCardProps> = ({
  bookings,
}) => {
  const [selectedBookingId, setSelectedBookingId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [address, setAddress] = useState('');
  const [service, setService] = useState<string>(BOOKABLE_SERVICES[2]);
  const [agentName, setAgentName] = useState('');
  const [agentPhone, setAgentPhone] = useState('');
  const [billAmount, setBillAmount] = useState('4599');
  const [commissionPercent, setCommissionPercent] = useState('20');
  const [error, setError] = useState<string | null>(null);
  const [sentUrl, setSentUrl] = useState<string | null>(null);

  const handlePickRecentBooking = (id: string) => {
    setSelectedBookingId(id);
    setSentUrl(null);
    const matched = bookings.find((b) => b.id === id);
    if (!matched) return;
    setCustomerName(matched.customerName);
    setCustomerPhone(matched.phone);
    setAddress(matched.address);
    setService(matched.service);
    const est = matched.paidAmount || getEstimatedPrice(matched.service);
    if (est) setBillAmount(est);
    if (matched.agentName) setAgentName(matched.agentName);
    if (matched.agentPhone) setAgentPhone(matched.agentPhone);
    if (matched.commissionPercent !== undefined) {
      setCommissionPercent(String(matched.commissionPercent));
    }
  };

  const handleServiceChange = (nextService: string) => {
    setService(nextService);
    const est = getEstimatedPrice(nextService);
    if (est) setBillAmount(est);
  };

  const split = calculateCommissionSplit(
    Number(billAmount) || 0,
    Number(commissionPercent) || 0
  );

  const handleTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSentUrl(null);

    if (customerName.trim().length < 2) {
      setError('Please enter Customer Name.');
      return;
    }
    if (normalizeIndianPhone(customerPhone).length !== 10) {
      setError('Please enter a valid 10-digit Customer Phone.');
      return;
    }
    if (address.trim().length < 4) {
      setError('Please enter Customer Address.');
      return;
    }
    if (agentName.trim().length < 2) {
      setError('Please enter Agent Name.');
      return;
    }
    if (normalizeIndianPhone(agentPhone).length !== 10) {
      setError('Please enter a valid 10-digit Agent WhatsApp Number.');
      return;
    }

    const url = buildQuickTransferWhatsAppUrl({
      customerName: customerName.trim(),
      customerPhone,
      address: address.trim(),
      service,
      agentName: agentName.trim(),
      agentPhone,
      billAmount: Number(billAmount) || 0,
      commissionPercent: Number(commissionPercent) || 0,
    });

    setSentUrl(url);
    openExternalLink(url);
  };

  return (
    <section
      aria-labelledby="quick-transfer-heading"
      className="rounded-2xl border-2 border-neutral-950 bg-white p-5 sm:p-6 space-y-5 no-print"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-neutral-200 pb-3.5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-950 text-white shrink-0">
            <Zap className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="quick-transfer-heading"
              className="font-display text-base sm:text-lg font-bold text-neutral-950 leading-tight"
            >
              ⚡ Quick Order Transfer to Agent
            </h2>
            <p className="text-xs text-neutral-500">
              Sends clean job sheet to Agent WhatsApp (Start OTP stays private with customer).
            </p>
          </div>
        </div>
      </div>

      {bookings.length > 0 && (
        <div>
          <label
            htmlFor="quick-fill-booking"
            className="block text-xs font-semibold text-neutral-600 mb-1"
          >
            Select from recent bookings (optional)
          </label>
          <select
            id="quick-fill-booking"
            value={selectedBookingId}
            onChange={(e) => handlePickRecentBooking(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-neutral-300 bg-neutral-50 px-3.5 py-2 text-xs sm:text-sm font-medium text-neutral-900 focus:border-neutral-950"
          >
            <option value="">— Enter manually or choose a booking —</option>
            {bookings.map((b) => (
              <option key={b.id} value={b.id}>
                {b.customerName} — {b.service} ({b.id})
              </option>
            ))}
          </select>
        </div>
      )}

      <form onSubmit={handleTransfer} className="space-y-4">
        {/* Field 1: Customer Name & Phone */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="qt-cust-name"
              className="block text-xs font-semibold text-neutral-800 mb-1"
            >
              1. Customer Name
            </label>
            <input
              id="qt-cust-name"
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g., Meera Patel"
              className="w-full min-h-[44px] rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-sm text-neutral-950 focus:border-neutral-950"
            />
          </div>
          <div>
            <label
              htmlFor="qt-cust-phone"
              className="block text-xs font-semibold text-neutral-800 mb-1"
            >
              Customer Phone
            </label>
            <input
              id="qt-cust-phone"
              type="tel"
              inputMode="numeric"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="10-digit mobile number"
              className="w-full min-h-[44px] rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-sm text-neutral-950 tabular-nums focus:border-neutral-950"
            />
          </div>
        </div>

        {/* Field 2: Customer Address & Service */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="qt-address"
              className="block text-xs font-semibold text-neutral-800 mb-1"
            >
              2. Customer Address
            </label>
            <input
              id="qt-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Flat, Society, Area in Ahmedabad"
              className="w-full min-h-[44px] rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-sm text-neutral-950 focus:border-neutral-950"
            />
          </div>
          <div>
            <label
              htmlFor="qt-service"
              className="block text-xs font-semibold text-neutral-800 mb-1"
            >
              Service
            </label>
            <select
              id="qt-service"
              value={service}
              onChange={(e) => handleServiceChange(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-sm text-neutral-950 focus:border-neutral-950"
            >
              {BOOKABLE_SERVICES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Field 3: Agent Name & Agent WhatsApp Number */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="qt-agent-name"
              className="block text-xs font-semibold text-neutral-800 mb-1"
            >
              3. Agent Name
            </label>
            <input
              id="qt-agent-name"
              type="text"
              value={agentName}
              onChange={(e) => setAgentName(e.target.value)}
              placeholder="Enter agent full name"
              className="w-full min-h-[44px] rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-sm text-neutral-950 focus:border-neutral-950"
            />
          </div>
          <div>
            <label
              htmlFor="qt-agent-phone"
              className="block text-xs font-semibold text-neutral-800 mb-1"
            >
              Agent WhatsApp Number
            </label>
            <input
              id="qt-agent-phone"
              type="tel"
              inputMode="numeric"
              value={agentPhone}
              onChange={(e) => setAgentPhone(e.target.value)}
              placeholder="10-digit WhatsApp number"
              className="w-full min-h-[44px] rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-sm text-neutral-950 tabular-nums focus:border-neutral-950"
            />
          </div>
        </div>

        {/* Field 4: Company Commission % & Auto Payout Preview */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch rounded-xl bg-neutral-50 border border-neutral-200 p-3.5">
          <div className="sm:col-span-3">
            <label
              htmlFor="qt-bill"
              className="block text-[11px] font-semibold text-neutral-600 mb-1"
            >
              Est. Bill (₹)
            </label>
            <input
              id="qt-bill"
              type="number"
              min={0}
              inputMode="numeric"
              value={billAmount}
              onChange={(e) => setBillAmount(e.target.value)}
              className="w-full min-h-[40px] rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm font-bold text-neutral-950 tabular-nums focus:border-neutral-950"
            />
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="qt-commission"
              className="block text-[11px] font-semibold text-neutral-600 mb-1"
            >
              4. Commission %
            </label>
            <input
              id="qt-commission"
              type="number"
              min={0}
              max={100}
              value={commissionPercent}
              onChange={(e) => setCommissionPercent(e.target.value)}
              className="w-full min-h-[40px] rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm font-bold text-neutral-950 tabular-nums focus:border-neutral-950"
            />
          </div>

          <div className="sm:col-span-6 flex items-center justify-between gap-3 rounded-lg bg-neutral-950 text-white px-4 py-2.5 tabular-nums">
            <div className="text-[11px] text-neutral-300 leading-snug">
              <p>Company ({split.percent}%): ₹{split.bossShare.toLocaleString('en-IN')}</p>
              <p className="text-white font-semibold mt-0.5">Agent Net Payout</p>
            </div>
            <p className="font-display text-xl font-extrabold whitespace-nowrap">
              ₹{split.agentShare.toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-neutral-900 bg-neutral-50 px-3.5 py-2.5 text-xs font-semibold text-neutral-950"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          className="flex w-full min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#25D366] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#1ebe5d] transition-colors"
        >
          <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>Transfer Order to Agent on WhatsApp</span>
        </button>

        {sentUrl && (
          <p className="text-center text-xs text-neutral-600">
            WhatsApp job sheet prepared.{' '}
            <a
              href={sentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-neutral-950 underline"
            >
              Tap here if WhatsApp didn&rsquo;t open
            </a>
          </p>
        )}
      </form>
    </section>
  );
};
