import React, { useState } from 'react';
import { Check, Download, MessageCircle } from 'lucide-react';
import { BUSINESS } from '../data/services';
import type { Booking } from '../types';
import { formatDateDisplay, getTodayISO } from '../utils/helpers';
import { downloadOfficialReceiptPdf } from '../utils/pdfReceipt';
import { SafeImage } from './SafeImage';

interface OfficialReceiptCardProps {
  booking: Booking;
  receiptUrl: string;
}

export const OfficialReceiptCard: React.FC<OfficialReceiptCardProps> = ({
  booking,
  receiptUrl,
}) => {
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  const paidNum = Number(booking.paidAmount || 0);
  const formattedTotal = paidNum.toLocaleString('en-IN');
  const receiptNo = booking.receiptNo || '#KHCS-1042';
  const receiptDate = formatDateDisplay(booking.paidAt || getTodayISO());
  const agentName = booking.agentName || `${BUSINESS.proprietor} Team`;

  const handleDownloadPdf = async () => {
    try {
      setDownloading(true);
      await downloadOfficialReceiptPdf(booking);
      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 2500);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Printable Official Invoice / Payment Receipt Card */}
      <div className="rounded-2xl border border-neutral-300 bg-white overflow-hidden shadow-sm">
        {/* Top Letterhead Header */}
        <div className="bg-neutral-950 text-white p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-white p-1">
                <SafeImage
                  src={BUSINESS.logoPath}
                  alt="Kalyan Home Cleaning Services Logo"
                  fallbackTitle="K"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <h4 className="font-display text-sm sm:text-base font-extrabold tracking-wide leading-tight">
                  {BUSINESS.name.toUpperCase()}
                </h4>
                <p className="mt-0.5 text-xs text-neutral-300 font-medium">
                  {BUSINESS.tagline}
                </p>
                <p className="mt-1.5 text-[11px] text-neutral-200 font-semibold">
                  Proprietor / Founder: {BUSINESS.proprietor}
                </p>
                <p className="text-[11px] text-neutral-300 tabular-nums">
                  Govt. Registered MSME: {BUSINESS.udyam}
                </p>
              </div>
            </div>

            <div className="text-right shrink-0 hidden sm:block">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-neutral-400">
                Official Receipt
              </p>
              <p className="mt-0.5 font-display text-base font-extrabold tabular-nums">
                {receiptNo}
              </p>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/15 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-neutral-300 leading-relaxed">
            <p>{BUSINESS.fullAddress}</p>
            <div className="sm:text-right space-y-0.5 tabular-nums">
              <p>Phone / WhatsApp: {BUSINESS.phoneReceiptDisplay}</p>
              <p>
                Email: {BUSINESS.email} · {BUSINESS.instagramHandle}
              </p>
            </div>
          </div>
        </div>

        {/* Receipt Metadata & Customer Block */}
        <div className="p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border-b border-neutral-200 pb-4">
            <div>
              <p className="text-neutral-500">Receipt No.</p>
              <p className="font-bold text-neutral-950 tabular-nums mt-0.5">
                {receiptNo}
              </p>
            </div>
            <div>
              <p className="text-neutral-500">Date</p>
              <p className="font-bold text-neutral-950 tabular-nums mt-0.5">
                {receiptDate}
              </p>
            </div>
            <div>
              <p className="text-neutral-500">Time Slot</p>
              <p className="font-bold text-neutral-950 tabular-nums mt-0.5">
                {booking.timeSlot}
              </p>
            </div>
            <div>
              <p className="text-neutral-500">Assigned Agent</p>
              <p className="font-bold text-neutral-950 mt-0.5 truncate">
                {agentName}
              </p>
            </div>
          </div>

          <div className="space-y-1 text-xs sm:text-sm">
            <p className="text-xs font-semibold text-neutral-500">Billed To</p>
            <p className="font-bold text-neutral-950">{booking.customerName}</p>
            <p className="text-neutral-700 tabular-nums">+91 {booking.phone}</p>
            <p className="text-neutral-600 text-xs leading-relaxed">
              {booking.address}
            </p>
          </div>

          {/* Invoice Line Items Breakdown */}
          <div className="rounded-xl border border-neutral-200 overflow-hidden">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Description</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                <tr>
                  <td className="px-4 py-3 font-semibold text-neutral-950">
                    {booking.service}
                    <span className="block text-[11px] font-normal text-neutral-500 mt-0.5">
                      Completed Service
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-neutral-950 tabular-nums whitespace-nowrap">
                    ₹{formattedTotal}
                  </td>
                </tr>
                <tr className="bg-neutral-50/60">
                  <td className="px-4 py-2.5 text-neutral-800">
                    Complimentary 3-Seater Sofa Shampooing
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                    FREE (₹0)
                  </td>
                </tr>
              </tbody>
              <tfoot className="bg-neutral-950 text-white">
                <tr>
                  <td className="px-4 py-3 font-bold">Total Paid Amount</td>
                  <td className="px-4 py-3 text-right font-display text-base font-extrabold tabular-nums whitespace-nowrap">
                    ₹{formattedTotal}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Payment Mode & Verified UTR */}
          <div className="rounded-lg bg-neutral-50 border border-neutral-200 px-3.5 py-2.5 text-xs text-neutral-700 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong className="text-neutral-950">Payment Mode:</strong>{' '}
                {booking.paymentMethod === 'cash' ? (
                  <span className="font-semibold text-neutral-950">
                    Cash Collected by Expert
                  </span>
                ) : (
                  <>
                    UPI / PhonePe:{' '}
                    <span className="font-mono font-semibold text-neutral-950">
                      {BUSINESS.upiId}
                    </span>
                  </>
                )}
              </span>
              <span className="font-semibold text-neutral-950">Status: Settled</span>
            </div>
            {booking.utrNumber && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-neutral-200">
                <span>
                  <strong className="text-emerald-800">12-Digit UTR / Ref No.:</strong>{' '}
                  <span className="font-mono font-extrabold text-neutral-950 tabular-nums">
                    {booking.utrNumber}
                  </span>
                </span>
                <span className="font-bold text-emerald-700">Screenshot Verified</span>
              </div>
            )}
          </div>

          {/* Footer: Green PAID IN FULL Stamp & Authorized Signatory */}
          <div className="pt-3 border-t border-neutral-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="inline-flex items-center justify-center self-start border-2 border-emerald-700 text-emerald-800 rounded-md px-3.5 py-1.5 -rotate-3 font-display text-xs sm:text-sm font-extrabold tracking-widest uppercase">
              PAID IN FULL
            </div>

            <div className="sm:text-right">
              <div className="inline-block min-w-[180px] border-t border-neutral-400 pt-1.5">
                <p className="text-xs font-bold text-neutral-950">
                  Authorized Signatory: {BUSINESS.proprietor}
                </p>
                <p className="text-[11px] text-neutral-500">
                  ({BUSINESS.name})
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-center text-xs font-bold text-emerald-900">
            🛡️ 7-Day Free Touch-Up &amp; Re-Clean Guarantee
          </div>
        </div>
      </div>

      {/* Receipt Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={handleDownloadPdf}
          disabled={downloading}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-neutral-950 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-neutral-950 hover:bg-neutral-50 transition-colors disabled:opacity-60"
        >
          {downloaded ? (
            <>
              <Check className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <span>Downloaded PDF!</span>
            </>
          ) : (
            <>
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{downloading ? 'Generating PDF...' : 'Download PDF Receipt'}</span>
            </>
          )}
        </button>

        <a
          href={receiptUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#1ebe5d] transition-colors"
        >
          <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Send Full Receipt on Customer WhatsApp</span>
        </a>
      </div>
    </div>
  );
};
