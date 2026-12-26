import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import type { PartnerApplication, TeamAgent } from '../types';
import { formatDateDisplay, normalizeIndianPhone } from '../utils/helpers';

interface PartnerApplicationsCardProps {
  applications: PartnerApplication[];
  agents: TeamAgent[];
  onApprove: (app: PartnerApplication) => Promise<void> | void;
  onVerifyKyc?: (app: PartnerApplication) => Promise<void> | void;
  onDelete: (appId: string) => void;
}

export const PartnerApplicationsCard: React.FC<PartnerApplicationsCardProps> = ({
  applications,
  agents,
  onApprove,
  onVerifyKyc,
  onDelete,
}) => {
  const pendingCount = applications.filter((a) => a.status === 'pending').length;
  const [open, setOpen] = useState(pendingCount > 0 || applications.length > 0);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [verifyingKycId, setVerifyingKycId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ title: string; src: string } | null>(null);

  const handleApproveClick = async (app: PartnerApplication) => {
    try {
      setApprovingId(app.id);
      await onApprove(app);
    } finally {
      setApprovingId(null);
    }
  };

  return (
    <section className="rounded-2xl border border-neutral-200 bg-white overflow-hidden no-print">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full min-h-[54px] items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-neutral-50 transition-colors"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <UserPlus className="h-4 w-4 text-neutral-950 shrink-0" aria-hidden="true" />
          <span className="font-display text-sm font-bold text-neutral-950">
            New Partner Applications ({applications.length})
          </span>
          {pendingCount > 0 && (
            <span className="text-xs font-extrabold text-emerald-700 tabular-nums">
              · {pendingCount} Pending Approval
            </span>
          )}
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 text-neutral-500 shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4 text-neutral-500 shrink-0" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="border-t border-neutral-200 p-4 sm:p-5 space-y-3">
          <p className="text-xs text-neutral-500">
            Approving an applicant immediately adds them to your active agent team roster with a <strong>unique 4-digit Personal Agent PIN</strong> and default <strong>25% company commission</strong>.
          </p>

          {applications.length === 0 ? (
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-5 text-center">
              <p className="text-xs font-semibold text-neutral-600">
                No partner applications yet. New submissions from the &ldquo;Join as a Cleaning Partner&rdquo; form will appear here live.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {applications.map((app) => {
                const isApproved = app.status === 'approved';
                const cleanPhone = normalizeIndianPhone(app.phone);
                const matchedAgent = agents.find(
                  (a) =>
                    (a.phone || '').replace(/\D/g, '').slice(-10) === cleanPhone &&
                    cleanPhone.length === 10
                );
                const personalPin = matchedAgent?.loginPin || '----';
                const workerWaUrl = `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(
                  `Hi ${app.fullName}, congratulations! Your application to join Kalyan Home Cleaning Services as a Cleaning Partner has been APPROVED.\n\nYour Personal 4-Digit Login PIN: ${personalPin}\nCommission Split: 25% Company / 75% Your Payout\n\nOpen the app, tap the Lock icon, and enter your private PIN to access your own job dashboard.`
                )}`;

                return (
                  <div
                    key={app.id}
                    className={`rounded-xl border p-4 space-y-3 ${
                      isApproved
                        ? 'border-emerald-200 bg-emerald-50/50'
                        : 'border-neutral-200 bg-neutral-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <h3 className="text-sm font-bold text-neutral-950">
                            {app.fullName}
                          </h3>
                          {isApproved && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-700 tabular-nums">
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>
                                Approved · {app.commissionPercent ?? 25}% Comm. · PIN: {personalPin}
                              </span>
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-neutral-700 tabular-nums">
                          +91 {cleanPhone} · {app.area}
                        </p>
                        <p className="text-[11px] text-neutral-500">
                          Experience: <strong className="text-neutral-800">{app.experience}</strong> · Aadhaar:{' '}
                          <strong className={app.aadhaarAvailable ? 'text-emerald-700' : 'text-red-700'}>
                            {app.aadhaarAvailable ? 'Yes' : 'No'}
                          </strong>{' '}
                          · {formatDateDisplay(app.createdAt.slice(0, 10))}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onDelete(app.id)}
                        aria-label={`Remove application from ${app.fullName}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-200 hover:text-neutral-900 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    {(app.kycSelfie || app.aadhaarPhoto) && (
                      <div className="rounded-lg border border-neutral-200 bg-white p-3 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-[11px] font-bold text-neutral-900">
                            Uploaded KYC Documents (Compressed)
                          </p>
                          {(app.kycSelfieStatus === 'pending_boss_review' ||
                            app.aadhaarPhotoStatus === 'pending_boss_review') &&
                            !app.kycVerifiedByBoss &&
                            onVerifyKyc && (
                              <button
                                type="button"
                                disabled={verifyingKycId === app.id}
                                onClick={async () => {
                                  try {
                                    setVerifyingKycId(app.id);
                                    await onVerifyKyc(app);
                                  } finally {
                                    setVerifyingKycId(null);
                                  }
                                }}
                                className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                              >
                                <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                                <span>
                                  {verifyingKycId === app.id
                                    ? 'Verifying...'
                                    : 'Mark KYC Verified'}
                                </span>
                              </button>
                            )}
                        </div>
                        <div className="flex flex-wrap gap-3">
                          {app.kycSelfie && (
                            <button
                              type="button"
                              onClick={() =>
                                setLightbox({
                                  title: `KYC Selfie · ${app.fullName}`,
                                  src: app.kycSelfie!,
                                })
                              }
                              className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 p-1.5 pr-3 text-left hover:bg-neutral-100"
                            >
                              <img
                                src={app.kycSelfie}
                                alt={`KYC selfie for ${app.fullName}`}
                                className="h-11 w-11 rounded object-cover shrink-0"
                              />
                              <div className="text-[11px]">
                                <p className="font-bold text-neutral-900">KYC Selfie</p>
                                <p
                                  className={`font-semibold ${
                                    app.kycSelfieStatus === 'ai_verified' ||
                                    app.kycSelfieStatus === 'boss_verified' ||
                                    app.kycVerifiedByBoss
                                      ? 'text-emerald-700'
                                      : 'text-amber-800'
                                  }`}
                                >
                                  {app.kycSelfieStatus === 'boss_verified' || app.kycVerifiedByBoss
                                    ? 'Boss Verified'
                                    : app.kycSelfieStatus === 'ai_verified'
                                      ? 'AI Verified'
                                      : 'Needs Review'}
                                </p>
                              </div>
                            </button>
                          )}
                          {app.aadhaarPhoto && (
                            <button
                              type="button"
                              onClick={() =>
                                setLightbox({
                                  title: `Aadhaar Card · ${app.fullName}`,
                                  src: app.aadhaarPhoto!,
                                })
                              }
                              className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 p-1.5 pr-3 text-left hover:bg-neutral-100"
                            >
                              <img
                                src={app.aadhaarPhoto}
                                alt={`Aadhaar card photo for ${app.fullName}`}
                                className="h-11 w-14 rounded object-cover shrink-0"
                              />
                              <div className="text-[11px]">
                                <p className="font-bold text-neutral-900">Aadhaar Card</p>
                                <p
                                  className={`font-semibold ${
                                    app.aadhaarPhotoStatus === 'ai_verified' ||
                                    app.aadhaarPhotoStatus === 'boss_verified' ||
                                    app.kycVerifiedByBoss
                                      ? 'text-emerald-700'
                                      : 'text-amber-800'
                                  }`}
                                >
                                  {app.aadhaarPhotoStatus === 'boss_verified' ||
                                  app.kycVerifiedByBoss
                                    ? 'Boss Verified'
                                    : app.aadhaarPhotoStatus === 'ai_verified'
                                      ? 'AI Checked'
                                      : 'Needs Review'}
                                </p>
                              </div>
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-2">
                      {!isApproved ? (
                        <button
                          type="button"
                          disabled={approvingId === app.id}
                          onClick={() => handleApproveClick(app)}
                          className="flex flex-1 min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-emerald-700 transition-colors disabled:opacity-60"
                        >
                          <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>
                            {approvingId === app.id
                              ? 'Approving...'
                              : 'Approve & Add to Active Agents'}
                          </span>
                        </button>
                      ) : (
                        <a
                          href={workerWaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex flex-1 min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-4 py-2 text-xs font-bold text-white hover:bg-[#1ebe5d] transition-colors"
                        >
                          <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Send Approval &amp; PIN on WhatsApp</span>
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {lightbox && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.title}
          onClick={() => setLightbox(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-neutral-950">{lightbox.title}</p>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="rounded-lg px-2.5 py-1 text-xs font-bold text-neutral-700 hover:bg-neutral-100"
              >
                Close
              </button>
            </div>
            <img
              src={lightbox.src}
              alt={lightbox.title}
              className="w-full rounded-xl object-contain max-h-[70vh] bg-neutral-100"
            />
          </div>
        </div>
      )}
    </section>
  );
};
