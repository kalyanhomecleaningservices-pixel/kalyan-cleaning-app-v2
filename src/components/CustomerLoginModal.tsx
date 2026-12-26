import React, { useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  LogOut,
  MessageCircle,
  Phone,
  UserCheck,
  X,
} from 'lucide-react';
import { BUSINESS } from '../data/services';
import type { CustomerSession } from '../types';
import {
  generateStartOtp,
  normalizeIndianPhone,
  openExternalLink,
} from '../utils/helpers';

interface CustomerLoginModalProps {
  open: boolean;
  session: CustomerSession | null;
  suggestedName?: string;
  onClose: () => void;
  onLoginSuccess: (session: CustomerSession) => void;
  onLogout: () => void;
}

export const CustomerLoginModal: React.FC<CustomerLoginModalProps> = ({
  open,
  session,
  suggestedName = '',
  onClose,
  onLoginSuccess,
  onLogout,
}) => {
  const [step, setStep] = useState<'phone' | 'verify'>('phone');
  const [phoneInput, setPhoneInput] = useState(session?.phone || '');
  const [nameInput, setNameInput] = useState(session?.name || suggestedName);
  const [generatedCode, setGeneratedCode] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const cleanPhone = normalizeIndianPhone(phoneInput);

  const buildVerificationWhatsAppUrl = (phone: string, code: string) => {
    const message = [
      `*${BUSINESS.name} — Verification Code*`,
      '',
      `Your 4-digit customer login code is: *${code}*`,
      '',
      'Enter this code in the app to view only your bookings, Start OTPs, and Official PDF Receipts.',
    ].join('\n');
    return `https://wa.me/91${phone}?text=${encodeURIComponent(message)}`;
  };

  const handleClose = () => {
    setError(null);
    setStep('phone');
    setGeneratedCode('');
    setCodeInput('');
    onClose();
  };

  const handleSendCode = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (cleanPhone.length !== 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    const freshCode = generateStartOtp();
    setGeneratedCode(freshCode);
    setCodeInput('');
    setStep('verify');
  };

  const handleVerifyCode = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const entered = codeInput.replace(/\D/g, '').trim();
    if (entered !== generatedCode) {
      setError('Incorrect 4-digit code. Please enter the verification code shown above.');
      return;
    }
    const nextSession: CustomerSession = {
      phone: cleanPhone,
      name: nameInput.trim() || undefined,
      verifiedAt: new Date().toISOString(),
    };
    onLoginSuccess(nextSession);
    handleClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-login-title"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2
              id="customer-login-title"
              className="font-display text-lg font-extrabold text-neutral-950"
            >
              {session ? 'Your Customer Account' : 'Customer Mobile Login'}
            </h2>
            <p className="text-xs text-neutral-600">
              {session
                ? 'Signed in to view only your bookings, Start OTPs, and PDF receipts.'
                : 'Optional quick sign-in to pre-fill Book Now and view only your own orders.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close customer login"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {session ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex items-start gap-3">
              <UserCheck className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0 space-y-0.5">
                {session.name && (
                  <p className="text-sm font-bold text-neutral-950 truncate">
                    {session.name}
                  </p>
                )}
                <p className="text-sm font-extrabold text-emerald-950 tabular-nums">
                  +91 {session.phone}
                </p>
                <p className="text-[11px] text-emerald-800">
                  Verified &amp; saved on this device
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onLogout();
                handleClose();
              }}
              className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-900 hover:bg-neutral-100 transition-colors"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Log Out</span>
            </button>
          </div>
        ) : step === 'phone' ? (
          <form onSubmit={handleSendCode} className="space-y-4">
            {error && (
              <p
                role="alert"
                className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-900"
              >
                {error}
              </p>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-neutral-800">
                10-Digit Mobile Number *
              </span>
              <div className="flex items-stretch rounded-xl border border-neutral-300 bg-white overflow-hidden focus-within:border-neutral-950">
                <span className="inline-flex items-center px-3 bg-neutral-100 border-r border-neutral-200 text-xs font-bold text-neutral-700 tabular-nums">
                  +91
                </span>
                <input
                  type="tel"
                  required
                  inputMode="numeric"
                  maxLength={12}
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="98765 43210"
                  className="w-full min-h-[46px] px-3.5 py-2 text-sm text-neutral-950 tabular-nums focus:outline-none"
                  autoFocus
                />
              </div>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-neutral-800">
                Your Name (Optional)
              </span>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g., Rohan Mehta"
                className="w-full min-h-[44px] rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-sm text-neutral-950 focus:border-neutral-950"
              />
            </label>

            <button
              type="submit"
              className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-neutral-950 px-5 py-3 text-sm font-bold text-white hover:bg-neutral-800 transition-colors"
            >
              <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Get 4-Digit Verification Code</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyCode} className="space-y-4">
            <div className="rounded-xl bg-neutral-950 text-white p-4 text-center space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-neutral-300">
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Your 4-Digit Verification Code</span>
              </div>
              <p className="font-display text-3xl font-extrabold tracking-[0.28em] pl-[0.28em] tabular-nums">
                {generatedCode}
              </p>
              <p className="text-[11px] text-neutral-400 tabular-nums">
                For +91 {cleanPhone}
              </p>
            </div>

            <button
              type="button"
              onClick={() => openExternalLink(buildVerificationWhatsAppUrl(cleanPhone, generatedCode))}
              className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2 text-xs font-bold text-white hover:bg-[#1ebe5d] transition-colors"
            >
              <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Send Code to My WhatsApp</span>
            </button>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-900"
              >
                {error}
              </p>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-neutral-800">
                Enter 4-Digit Code
              </span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                required
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 4-digit code"
                className="w-full min-h-[46px] rounded-xl border border-neutral-300 bg-white px-4 py-2 text-center text-lg font-extrabold tracking-[0.3em] pl-[calc(1rem+0.3em)] text-neutral-950 tabular-nums focus:border-neutral-950"
                autoFocus
              />
            </label>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setStep('phone');
                  setError(null);
                  setCodeInput('');
                }}
                className="min-h-[46px] flex-1 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50"
              >
                Change No.
              </button>
              <button
                type="submit"
                className="min-h-[46px] flex-[1.6] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 transition-colors"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Verify &amp; Sign In</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
