import React from 'react';
import {
  ExternalLink,
  MapPin,
  MessageCircle,
  Phone,
  ShieldAlert,
  X,
} from 'lucide-react';
import { BUSINESS } from '../data/services';

const EMERGENCY_NUMBERS = [
  {
    id: '112',
    label: 'All-in-One Emergency',
    subtitle: 'Police / Fire / Medical',
    dial: '112',
    href: 'tel:112',
    primary: true,
  },
  {
    id: '100',
    label: 'Ahmedabad Police Control Room',
    subtitle: 'Immediate Police Assistance',
    dial: '100',
    href: 'tel:100',
    primary: false,
  },
  {
    id: '101',
    label: 'Fire Brigade (AMC Fire)',
    subtitle: 'Fire & Rescue Services',
    dial: '101',
    href: 'tel:101',
    primary: false,
  },
  {
    id: '108',
    label: '108 Ambulance Service',
    subtitle: 'Medical Emergency Dispatch',
    dial: '108',
    href: 'tel:108',
    primary: false,
  },
  {
    id: '181',
    label: 'Abhayam Women Helpline',
    subtitle: '24/7 Women Safety Support',
    dial: '181',
    href: 'tel:181',
    primary: false,
  },
] as const;

const NEARBY_POLICE_MAPS_URL =
  'https://www.google.com/maps/search/nearest+police+station+near+me';
const NEARBY_HOSPITAL_FIRE_MAPS_URL =
  'https://www.google.com/maps/search/nearest+hospital+and+fire+station+near+me';

export function buildEmergencyOwnerWhatsAppUrl(): string {
  const timestamp = new Date().toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const message = [
    `🚨 *URGENT SOS EMERGENCY ALERT — ${BUSINESS.name}*`,
    `To: ${BUSINESS.proprietor} (${BUSINESS.phoneReceiptDisplay})`,
    `Time: ${timestamp}`,
    '',
    'I need immediate emergency assistance right now. Please call me back urgently or help dispatch support.',
    '',
    '(Sending my live WhatsApp location next if possible.)',
  ].join('\n');

  return `https://wa.me/${BUSINESS.phoneDigits}?text=${encodeURIComponent(message)}`;
}

interface SOSSafetyCardProps {
  compact?: boolean;
}

export const SOSSafetyCard: React.FC<SOSSafetyCardProps> = ({ compact = false }) => {
  const ownerAlertUrl = buildEmergencyOwnerWhatsAppUrl();
  const headingId = React.useId();

  return (
    <section
      aria-labelledby={headingId}
      className={`rounded-2xl border border-red-200 bg-white overflow-hidden no-print ${
        compact ? '' : ''
      }`}
    >
      {/* Subtle high-contrast red safety header */}
      <div className="bg-red-600 text-white px-5 py-4 flex items-center gap-3 pr-14">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
          <ShieldAlert className="h-5 w-5 text-white" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2
            id={headingId}
            className="font-display text-base font-bold leading-tight"
          >
            SOS / Emergency Safety Helpline
          </h2>
          <p className="text-xs text-red-100 mt-0.5">
            Ahmedabad · One-tap calls, live maps &amp; urgent owner alert
          </p>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {/* 1. One-Tap Direct Emergency Call Buttons */}
        <div className="space-y-2.5">
          <p className="text-xs font-bold text-neutral-700">
            One-Tap Emergency Calls
          </p>
          <div className="space-y-2">
            {EMERGENCY_NUMBERS.map((item) => (
              <a
                key={item.id}
                href={item.href}
                className={`flex min-h-[48px] items-center justify-between gap-3 rounded-xl border px-4 py-2.5 transition-colors ${
                  item.primary
                    ? 'border-red-600 bg-red-600 text-white hover:bg-red-700'
                    : 'border-neutral-200 bg-white text-neutral-950 hover:border-red-300 hover:bg-red-50/40'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold leading-snug">{item.label}</p>
                  <p
                    className={`text-xs ${
                      item.primary ? 'text-red-100' : 'text-neutral-500'
                    }`}
                  >
                    {item.subtitle}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-extrabold tabular-nums whitespace-nowrap shrink-0 ${
                    item.primary
                      ? 'bg-white text-red-700'
                      : 'bg-red-50 text-red-700'
                  }`}
                >
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dial {item.dial}</span>
                </span>
              </a>
            ))}
          </div>
        </div>

        {/* 2. Nearby Emergency Locations (Google Maps Lookup) */}
        <div className="space-y-2.5 pt-2 border-t border-neutral-100">
          <p className="text-xs font-bold text-neutral-700">
            Nearby Emergency Locations (Google Maps)
          </p>
          <div className="grid grid-cols-1 gap-2">
            <a
              href={NEARBY_POLICE_MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[46px] items-center justify-between gap-2 rounded-xl border border-neutral-300 bg-neutral-50 px-4 py-2.5 text-sm font-semibold text-neutral-950 hover:bg-neutral-100 transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <MapPin className="h-4 w-4 text-red-600 shrink-0" aria-hidden="true" />
                <span className="truncate">Find Nearest Police Station</span>
              </span>
              <ExternalLink className="h-3.5 w-3.5 text-neutral-500 shrink-0" aria-hidden="true" />
            </a>

            <a
              href={NEARBY_HOSPITAL_FIRE_MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[46px] items-center justify-between gap-2 rounded-xl border border-neutral-300 bg-neutral-50 px-4 py-2.5 text-sm font-semibold text-neutral-950 hover:bg-neutral-100 transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <MapPin className="h-4 w-4 text-red-600 shrink-0" aria-hidden="true" />
                <span className="truncate">Find Nearest Hospital / Fire Station</span>
              </span>
              <ExternalLink className="h-3.5 w-3.5 text-neutral-500 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* 3. Urgent Emergency Alert to Owner (Hardik Patidar) */}
        <div className="pt-2 border-t border-neutral-100 space-y-2">
          <a
            href={ownerAlertUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full min-h-[50px] items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-red-700 transition-colors text-center"
          >
            <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Send Emergency Alert to Owner ({BUSINESS.phoneReceiptDisplay})</span>
          </a>
          <p className="text-[11px] text-center text-neutral-500">
            Sends an urgent WhatsApp alert directly to {BUSINESS.proprietor}.
          </p>
        </div>
      </div>
    </section>
  );
};

interface SOSModalProps {
  open: boolean;
  onClose: () => void;
}

export const SOSModal: React.FC<SOSModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-3 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="SOS Emergency Safety Helpline"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close SOS Helpline"
          className="absolute top-3.5 right-3.5 z-10 flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25 transition-colors"
        >
          <X className="h-5 w-5" />
        </button>
        <SOSSafetyCard compact />
      </div>
    </div>
  );
};
