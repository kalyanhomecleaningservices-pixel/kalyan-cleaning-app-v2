import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Lock,
  MessageCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { BUSINESS } from '../data/services';
import type { CustomerSession } from '../types';
import {
  generateStartOtp,
  normalizeIndianPhone,
  openExternalLink,
} from '../utils/helpers';
import { SafeImage } from './SafeImage';

interface CustomerWelcomeLoginProps {
  onLoginSuccess: (session: CustomerSession) => void;
  onSkipToPackages: () => void;
  onOpenStaffLogin: () => void;
}

export const CustomerWelcomeLogin: React.FC<CustomerWelcomeLoginProps> = ({
  onLoginSuccess,
  onSkipToPackages,
  onOpenStaffLogin,
}) => {
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phoneInput, setPhoneInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const cleanPhone = normalizeIndianPhone(phoneInput);

  const buildOtpWhatsAppUrl = (phone: string, otp: string) => {
    const message = [
      `*${BUSINESS.name} — Login OTP*`,
      '',
      `Your 4-digit login OTP is: *${otp}*`,
      '',
      'Use this OTP to sign in and view your Bookings, Start OTPs, and Official PDF Receipts.',
    ].join('\n');
    return `https://wa.me/91${phone}?text=${encodeURIComponent(message)}`;
  };

  const completeLogin = () => {
    const session: CustomerSession = {
      phone: cleanPhone,
      name: nameInput.trim() || undefined,
      verifiedAt: new Date().toISOString(),
    };
    onLoginSuccess(session);
  };

  const handleGetOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (cleanPhone.length !== 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    const freshOtp = generateStartOtp();
    setGeneratedOtp(freshOtp);
    setOtpInput('');
    setStep('otp');
  };

  const handleAutoFillAndVerify = () => {
    setError(null);
    setOtpInput(generatedOtp);
    completeLogin();
  };

  const handleManualVerify = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const entered = otpInput.replace(/\D/g, '').trim();
    if (entered !== generatedOtp) {
      setError('Incorrect 4-digit OTP. Please tap Verify OTP (Auto-Fill) or enter the code shown.');
      return;
    }
    completeLogin();
  };

  return (
    <div className="min-h-screen bg-[#F6F6F5] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-4">
        <div className="rounded-3xl border border-neutral-200 bg-white p-6 sm:p-8 shadow-xl shadow-black/5 space-y-6">
          {/* Brand Logo Lockup */}
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="h-20 w-20 overflow-hidden rounded-2xl border border-neutral-200 bg-white p-1.5 shadow-sm">
              <SafeImage
                src={BUSINESS.logoPath}
                alt="Kalyan Home Cleaning Services Logo"
                fallbackTitle="K"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="space-y-1">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-neutral-950 leading-tight">
                {BUSINESS.name}
              </h1>
              <p className="text-xs font-medium text-neutral-600">
                {BUSINESS.city} · Free Home Visit · No Advance Payment
              </p>
              <div className="inline-flex items-center gap-1 pt-0.5 text-[11px] font-semibold text-neutral-700">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                <span className="tabular-nums">Govt. Registered ({BUSINESS.udyam})</span>
              </div>
            </div>
          </div>

          <div className="border-t border-neutral-100 pt-5 space-y-4">
            <p className="text-center text-sm sm:text-base font-bold text-neutral-950 leading-snug">
              Enter your 10-digit Mobile Number to Continue
            </p>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-900"
              >
                {error}
              </p>
            )}

            {step === 'phone' ? (
              <form onSubmit={handleGetOtp} className="space-y-3.5">
                <label className="block space-y-1.5">
                  <span className="sr-only">10-digit Mobile Number</span>
                  <div className="flex items-stretch rounded-xl border-2 border-neutral-300 bg-white overflow-hidden focus-within:border-neutral-950 transition-colors">
                    <span className="inline-flex items-center px-3.5 bg-neutral-100 border-r border-neutral-200 text-sm font-bold text-neutral-800 tabular-nums">
                      +91
                    </span>
                    <input
                      type="tel"
                      required
                      inputMode="numeric"
                      maxLength={12}
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, ''))}
                      placeholder="10-digit mobile number"
                      className="w-full min-h-[52px] px-4 py-2.5 text-base font-semibold text-neutral-950 tabular-nums placeholder:font-normal placeholder:text-neutral-400 focus:outline-none"
                      autoFocus
                    />
                  </div>
                </label>

                <label className="block">
                  <span className="sr-only">Your Name (Optional)</span>
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Your Name (optional — auto-fills Book Now)"
                    className="w-full min-h-[46px] rounded-xl border border-neutral-300 bg-neutral-50 px-4 py-2 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-950 focus:bg-white transition-colors"
                  />
                </label>

                <button
                  type="submit"
                  className="flex w-full min-h-[52px] items-center justify-center gap-2 rounded-xl bg-neutral-950 px-5 py-3 text-sm font-bold text-white hover:bg-neutral-800 active:scale-[0.99] transition-all"
                >
                  <span>Get OTP</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="rounded-2xl bg-neutral-950 text-white p-4 text-center space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-neutral-300">
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Instant 4-Digit Login OTP</span>
                  </div>
                  <p className="font-display text-3xl sm:text-4xl font-extrabold tracking-[0.28em] pl-[0.28em] tabular-nums">
                    {generatedOtp}
                  </p>
                  <p className="text-[11px] text-neutral-400 tabular-nums">
                    Sent for +91 {cleanPhone}
                  </p>
                </div>

                {/* 1-Tap Verify OTP (Auto-Fill) */}
                <button
                  type="button"
                  onClick={handleAutoFillAndVerify}
                  className="flex w-full min-h-[52px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-emerald-700 active:scale-[0.99] transition-all"
                >
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Verify OTP (Auto-Fill)</span>
                </button>

                <button
                  type="button"
                  onClick={() => openExternalLink(buildOtpWhatsAppUrl(cleanPhone, generatedOtp))}
                  className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1ebe5d] transition-colors"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Send OTP to My WhatsApp</span>
                </button>

                <form onSubmit={handleManualVerify} className="space-y-2.5 pt-1 border-t border-neutral-100">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                      placeholder="Or enter 4-digit OTP"
                      className="min-h-[44px] flex-1 rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-center text-sm font-bold tracking-[0.2em] text-neutral-950 tabular-nums placeholder:tracking-normal placeholder:font-normal focus:border-neutral-950"
                    />
                    <button
                      type="submit"
                      className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-neutral-950 px-4 py-2 text-xs font-bold text-white hover:bg-neutral-800 whitespace-nowrap"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Verify</span>
                    </button>
                  </div>
                </form>

                <button
                  type="button"
                  onClick={() => {
                    setStep('phone');
                    setError(null);
                    setOtpInput('');
                  }}
                  className="block mx-auto text-xs font-semibold text-neutral-600 hover:text-neutral-950 underline underline-offset-2"
                >
                  Change Mobile Number
                </button>
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-neutral-100 text-center space-y-2.5">
            <button
              type="button"
              onClick={onSkipToPackages}
              className="inline-flex min-h-[40px] w-full items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-2 text-xs font-bold text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950 transition-colors"
            >
              Browse Packages First
            </button>
            <p className="text-[11px] text-neutral-500">
              Your bookings, Start OTPs &amp; PDF receipts stay linked to your mobile number.
            </p>
          </div>
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={onOpenStaffLogin}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-neutral-500 hover:text-neutral-950 transition-colors"
          >
            <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>Boss &amp; Agent Login</span>
          </button>
        </div>
      </div>
    </div>
  );
};
