import React, { useRef, useState } from 'react';
import { Camera, CheckCircle2, FileImage, Loader2, MessageCircle, ShieldCheck, UserPlus, X } from 'lucide-react';
import { BUSINESS } from '../data/services';
import type { PartnerApplication, PartnerExperience, VerificationStatus } from '../types';
import {
  buildPartnerApplicationWhatsAppUrl,
  compressImageFile,
  DEFAULT_IMAGE_JPEG_QUALITY,
  DEFAULT_IMAGE_MAX_WIDTH,
  estimateDataUrlKB,
  fetchWithTimeout,
  MAX_IMAGE_DATA_URL_LENGTH,
  normalizeIndianPhone,
  openExternalLink,
} from '../utils/helpers';

interface PartnerApplicationModalProps {
  open: boolean;
  onClose: () => void;
  onSubmitApplication: (app: PartnerApplication) => Promise<void> | void;
}

const EXPERIENCE_OPTIONS: PartnerExperience[] = [
  'Fresher',
  '1-2 Years',
  '3+ Years',
];

export const PartnerApplicationModal: React.FC<PartnerApplicationModalProps> = ({
  open,
  onClose,
  onSubmitApplication,
}) => {
  const selfieInputRef = useRef<HTMLInputElement>(null);
  const aadhaarInputRef = useRef<HTMLInputElement>(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState('');
  const [experience, setExperience] = useState<PartnerExperience>('Fresher');
  const [aadhaarAvailable, setAadhaarAvailable] = useState<boolean>(true);
  const [kycSelfie, setKycSelfie] = useState<string | null>(null);
  const [kycSelfieStatus, setKycSelfieStatus] = useState<VerificationStatus | undefined>(undefined);
  const [kycSelfieNote, setKycSelfieNote] = useState<string | undefined>(undefined);
  const [kycSelfieBusy, setKycSelfieBusy] = useState(false);
  const [aadhaarPhoto, setAadhaarPhoto] = useState<string | null>(null);
  const [aadhaarPhotoStatus, setAadhaarPhotoStatus] = useState<VerificationStatus | undefined>(undefined);
  const [aadhaarPhotoNote, setAadhaarPhotoNote] = useState<string | undefined>(undefined);
  const [aadhaarPhotoBusy, setAadhaarPhotoBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedApp, setSubmittedApp] = useState<PartnerApplication | null>(null);

  if (!open) return null;

  const resetAndClose = () => {
    setError(null);
    setSubmittedApp(null);
    setFullName('');
    setPhone('');
    setArea('');
    setExperience('Fresher');
    setAadhaarAvailable(true);
    setKycSelfie(null);
    setKycSelfieStatus(undefined);
    setKycSelfieNote(undefined);
    setAadhaarPhoto(null);
    setAadhaarPhotoStatus(undefined);
    setAadhaarPhotoNote(undefined);
    onClose();
  };

  const handleKycSelfieUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (selfieInputRef.current) selfieInputRef.current.value = '';
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid selfie image.');
      return;
    }
    try {
      setKycSelfieBusy(true);
      const compressed = await compressImageFile(
        file,
        DEFAULT_IMAGE_MAX_WIDTH,
        DEFAULT_IMAGE_JPEG_QUALITY,
        MAX_IMAGE_DATA_URL_LENGTH
      );
      setKycSelfie(compressed);
      let status: VerificationStatus = 'pending_boss_review';
      let note = 'Saved cleanly — pending Boss manual verification.';
      try {
        const res = await fetchWithTimeout(
          '/api/verify-face-selfie',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ imageDataUrl: compressed }),
          },
          12000
        );
        const data = (await res.json().catch(() => ({}))) as {
          verified?: boolean;
          notes?: string;
        };
        if (res.ok && data.verified === true) {
          status = 'ai_verified';
          note = data.notes || 'Clear live face verified.';
        } else if (res.ok && data.verified === false) {
          status = 'pending_boss_review';
          note = data.notes || 'Saved for Boss manual review.';
        }
      } catch {
        // Safe fallback: never block partner onboarding if AI scan is slow or offline
      }
      setKycSelfieStatus(status);
      setKycSelfieNote(note);
    } catch {
      setError('Could not process KYC selfie. Please try another photo.');
    } finally {
      setKycSelfieBusy(false);
    }
  };

  const handleAadhaarPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (aadhaarInputRef.current) aadhaarInputRef.current.value = '';
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid Aadhaar card image (JPG, PNG, or WebP).');
      return;
    }
    try {
      setAadhaarPhotoBusy(true);
      const compressed = await compressImageFile(
        file,
        DEFAULT_IMAGE_MAX_WIDTH,
        DEFAULT_IMAGE_JPEG_QUALITY,
        MAX_IMAGE_DATA_URL_LENGTH
      );
      setAadhaarPhoto(compressed);
      let status: VerificationStatus = 'pending_boss_review';
      let note = 'Saved cleanly — pending Boss manual verification.';
      try {
        const res = await fetchWithTimeout(
          '/api/verify-aadhaar-card',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ imageDataUrl: compressed }),
          },
          12000
        );
        const data = (await res.json().catch(() => ({}))) as {
          verified?: boolean;
          notes?: string;
        };
        if (res.ok && data.verified === true) {
          status = 'ai_verified';
          note = data.notes || 'Aadhaar card photo looks clear.';
        } else if (res.ok && data.verified === false) {
          status = 'pending_boss_review';
          note = data.notes || 'Saved for Boss manual review.';
        }
      } catch {
        // Safe fallback: never block Aadhaar upload if AI scan is slow or offline
      }
      setAadhaarPhotoStatus(status);
      setAadhaarPhotoNote(note);
    } catch {
      setError('Could not process Aadhaar card photo. Please try another image.');
    } finally {
      setAadhaarPhotoBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = fullName.trim();
    const cleanPhone = normalizeIndianPhone(phone);
    const trimmedArea = area.trim();

    if (trimmedName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (cleanPhone.length !== 10) {
      setError('Please enter a valid 10-digit WhatsApp mobile number.');
      return;
    }
    if (trimmedArea.length < 2) {
      setError('Please enter your Ahmedabad area or location.');
      return;
    }

    const app: PartnerApplication = {
      id: `PA-${Date.now().toString().slice(-6)}-${Math.floor(10 + Math.random() * 89)}`,
      fullName: trimmedName,
      phone: cleanPhone,
      area: trimmedArea,
      experience,
      aadhaarAvailable,
      ...(kycSelfie
        ? {
            kycSelfie,
            kycSelfieStatus: kycSelfieStatus || 'pending_boss_review',
            kycSelfieNote,
          }
        : {}),
      ...(aadhaarAvailable && aadhaarPhoto
        ? {
            aadhaarPhoto,
            aadhaarPhotoStatus: aadhaarPhotoStatus || 'pending_boss_review',
            aadhaarPhotoNote,
          }
        : {}),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    try {
      setSubmitting(true);
      await onSubmitApplication(app);
      setSubmittedApp(app);
      const waUrl = buildPartnerApplicationWhatsAppUrl(app);
      openExternalLink(waUrl);
    } catch {
      setError('Could not submit application right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="partner-modal-title"
      onClick={resetAndClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-2xl space-y-5 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2
              id="partner-modal-title"
              className="font-display text-lg font-extrabold text-neutral-950 leading-tight"
            >
              👷 Join as a Cleaning Partner
            </h2>
            <p className="text-xs text-neutral-600">
              Work &amp; earn with {BUSINESS.name} across Ahmedabad.
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close partner registration form"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {submittedApp ? (
          <div className="space-y-4 text-center py-2">
            <CheckCircle2
              className="h-12 w-12 text-emerald-600 mx-auto"
              aria-hidden="true"
            />
            <div className="space-y-1.5">
              <p className="font-display text-base font-bold text-neutral-950">
                Application Submitted!
              </p>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Thank you, <strong>{submittedApp.fullName}</strong>. Your application (#{submittedApp.id}) has been saved and WhatsApp is opening to alert {BUSINESS.proprietor}. Once approved, you can log in with Field Agent mode to start accepting jobs!
              </p>
            </div>
            <div className="space-y-2.5 pt-1">
              <a
                href={buildPartnerApplicationWhatsAppUrl(submittedApp)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-sm font-bold text-white hover:bg-[#1ebe5d] transition-colors"
              >
                <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Send Application on WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={resetAndClose}
                className="w-full min-h-[42px] rounded-xl border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <p
                role="alert"
                className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-900"
              >
                {error}
              </p>
            )}

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-neutral-800">
                Full Name *
              </span>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Rajesh Patel"
                className="w-full min-h-[44px] rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-sm text-neutral-950 focus:border-neutral-950"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-neutral-800">
                WhatsApp Mobile Number *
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
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/[^\d]/g, ''))}
                  placeholder="10-digit WhatsApp number"
                  className="w-full min-h-[44px] px-3 py-2 text-sm text-neutral-950 tabular-nums focus:outline-none"
                />
              </div>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-neutral-800">
                Ahmedabad Area / Location *
              </span>
              <input
                type="text"
                required
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="e.g., Vastrapur, Bopal, Nikol, Naroda"
                className="w-full min-h-[44px] rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-sm text-neutral-950 focus:border-neutral-950"
              />
            </label>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-neutral-800">
                Cleaning Experience *
              </span>
              <div className="grid grid-cols-3 gap-2">
                {EXPERIENCE_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setExperience(opt)}
                    className={`min-h-[42px] rounded-xl border px-2 py-2 text-xs font-bold transition-colors ${
                      experience === opt
                        ? 'border-neutral-950 bg-neutral-950 text-white'
                        : 'border-neutral-300 bg-white text-neutral-700 hover:border-neutral-600'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-neutral-800">
                Aadhaar Card Available? *
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAadhaarAvailable(true)}
                  className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                    aadhaarAvailable
                      ? 'border-emerald-700 bg-emerald-600 text-white'
                      : 'border-neutral-300 bg-white text-neutral-700 hover:border-neutral-600'
                  }`}
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={() => setAadhaarAvailable(false)}
                  className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                    !aadhaarAvailable
                      ? 'border-neutral-950 bg-neutral-950 text-white'
                      : 'border-neutral-300 bg-white text-neutral-700 hover:border-neutral-600'
                  }`}
                >
                  No
                </button>
              </div>
            </div>

            {/* Optional KYC Selfie & Aadhaar Photo Uploads (auto-compressed < 150 KB with safe AI fallback) */}
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 space-y-3">
              <div className="flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 text-neutral-900 mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-xs font-bold text-neutral-950">
                    Fast KYC Verification Photos (Optional)
                  </p>
                  <p className="text-[11px] text-neutral-600">
                    Auto-compressed under 150 KB for fast upload on any mobile phone.
                  </p>
                </div>
              </div>

              <input
                ref={selfieInputRef}
                type="file"
                accept="image/*"
                capture="user"
                onChange={handleKycSelfieUpload}
                className="hidden"
                aria-label="Upload KYC live selfie"
              />
              <button
                type="button"
                disabled={kycSelfieBusy}
                onClick={() => selfieInputRef.current?.click()}
                className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-bold text-neutral-900 hover:bg-neutral-100 disabled:opacity-60"
              >
                {kycSelfieBusy ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                    <span>Compressing &amp; Scanning Selfie...</span>
                  </>
                ) : (
                  <>
                    <Camera className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{kycSelfie ? 'Retake KYC Selfie' : 'Take KYC Selfie'}</span>
                  </>
                )}
              </button>

              {kycSelfie && (
                <div className="flex items-center gap-2.5 rounded-lg bg-white border border-neutral-200 p-2">
                  <img
                    src={kycSelfie}
                    alt="KYC selfie preview"
                    className="h-11 w-11 rounded-lg object-cover shrink-0 border border-neutral-200"
                  />
                  <div className="min-w-0 flex-1 text-[11px]">
                    <p
                      className={`font-bold ${
                        kycSelfieStatus === 'ai_verified'
                          ? 'text-emerald-700'
                          : 'text-amber-800'
                      }`}
                    >
                      {kycSelfieStatus === 'ai_verified'
                        ? '✅ Selfie AI Verified'
                        : 'Saved · Pending Boss Review'}
                    </p>
                    <p className="text-neutral-500 tabular-nums">
                      Compressed ({estimateDataUrlKB(kycSelfie)} KB)
                    </p>
                  </div>
                </div>
              )}

              {aadhaarAvailable && (
                <>
                  <input
                    ref={aadhaarInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAadhaarPhotoUpload}
                    className="hidden"
                    aria-label="Upload Aadhaar card front photo"
                  />
                  <button
                    type="button"
                    disabled={aadhaarPhotoBusy}
                    onClick={() => aadhaarInputRef.current?.click()}
                    className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-bold text-neutral-900 hover:bg-neutral-100 disabled:opacity-60"
                  >
                    {aadhaarPhotoBusy ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                        <span>Compressing &amp; Scanning Aadhaar...</span>
                      </>
                    ) : (
                      <>
                        <FileImage className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {aadhaarPhoto
                            ? 'Replace Aadhaar Card Photo'
                            : 'Upload Aadhaar Card Photo (Front)'}
                        </span>
                      </>
                    )}
                  </button>

                  {aadhaarPhoto && (
                    <div className="flex items-center gap-2.5 rounded-lg bg-white border border-neutral-200 p-2">
                      <img
                        src={aadhaarPhoto}
                        alt="Aadhaar card preview"
                        className="h-11 w-14 rounded-lg object-cover shrink-0 border border-neutral-200"
                      />
                      <div className="min-w-0 flex-1 text-[11px]">
                        <p
                          className={`font-bold ${
                            aadhaarPhotoStatus === 'ai_verified'
                              ? 'text-emerald-700'
                              : 'text-amber-800'
                          }`}
                        >
                          {aadhaarPhotoStatus === 'ai_verified'
                            ? '✅ Aadhaar Photo AI Checked'
                            : 'Saved · Pending Boss Review'}
                        </p>
                        <p className="text-neutral-500 tabular-nums">
                          Compressed ({estimateDataUrlKB(aadhaarPhoto)} KB)
                        </p>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting || kycSelfieBusy || aadhaarPhotoBusy}
              className="flex w-full min-h-[50px] items-center justify-center gap-2 rounded-xl bg-neutral-950 px-5 py-3 text-sm font-bold text-white hover:bg-neutral-800 transition-colors disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {submitting
                  ? 'Submitting...'
                  : 'Submit & Send Application on WhatsApp'}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
