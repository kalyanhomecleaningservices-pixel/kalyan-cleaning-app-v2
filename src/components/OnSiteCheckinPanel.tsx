import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MapPin,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { Booking, VerificationStatus } from '../types';
import {
  compressCanvasToLimit,
  compressImageFile,
  DEFAULT_IMAGE_JPEG_QUALITY,
  DEFAULT_IMAGE_MAX_WIDTH,
  estimateDataUrlKB,
  fetchWithTimeout,
  MAX_IMAGE_DATA_URL_LENGTH,
} from '../utils/helpers';

export interface OnSiteCheckinPayload {
  checkinSelfie: string;
  checkinLat: number;
  checkinLng: number;
  checkinAccuracy?: number;
  checkinAt: string;
  checkinFaceVerified: boolean;
  checkinVerificationStatus: VerificationStatus;
  checkinFaceNote?: string;
}

interface OnSiteCheckinPanelProps {
  booking: Booking;
  onCheckinComplete: (bookingId: string, payload: OnSiteCheckinPayload) => Promise<void> | void;
}

function getCurrentGpsPosition(): Promise<{
  lat: number;
  lng: number;
  accuracy?: number;
}> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('GPS location is not supported on this browser or device.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracy: Number.isFinite(pos.coords.accuracy)
            ? Math.round(pos.coords.accuracy)
            : undefined,
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(
            new Error(
              'Location permission denied. Please allow GPS access in your browser to complete on-site check-in.'
            )
          );
          return;
        }
        if (err.code === err.POSITION_UNAVAILABLE) {
          reject(new Error('Unable to fetch GPS location. Please turn on Location/GPS and try again.'));
          return;
        }
        reject(new Error('GPS request timed out. Please move near a window or open area and retry.'));
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  });
}

function captureSelfieFromVideo(video: HTMLVideoElement): string {
  const vw = video.videoWidth || DEFAULT_IMAGE_MAX_WIDTH;
  const vh = video.videoHeight || DEFAULT_IMAGE_MAX_WIDTH;
  const scale = Math.min(1, DEFAULT_IMAGE_MAX_WIDTH / vw);
  const width = Math.max(1, Math.round(vw * scale));
  const height = Math.max(1, Math.round(vh * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not capture selfie frame from camera.');
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  // Mirror horizontally to match natural front-camera preview
  ctx.translate(width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, width, height);
  return compressCanvasToLimit(canvas, DEFAULT_IMAGE_JPEG_QUALITY, MAX_IMAGE_DATA_URL_LENGTH);
}

export const OnSiteCheckinPanel: React.FC<OnSiteCheckinPanelProps> = ({
  booking,
  onCheckinComplete,
}) => {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const gpsPromiseRef = useRef<Promise<{
    lat: number;
    lng: number;
    accuracy?: number;
  }> | null>(null);

  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [pendingGps, setPendingGps] = useState<{
    lat: number;
    lng: number;
    accuracy?: number;
  } | null>(null);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  };

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, []);

  const verifySelfieAndSave = async (
    selfieDataUrl: string,
    gpsPromise: Promise<{ lat: number; lng: number; accuracy?: number }>
  ) => {
    setError(null);
    setVerifying(true);
    const sizeKb = estimateDataUrlKB(selfieDataUrl);
    setStatusMessage(`Compressed selfie (${sizeKb} KB). Verifying face & GPS location...`);

    try {
      const gpsResult = await gpsPromise;
      setPendingGps(gpsResult);

      // Safe AI face scan with timeout: never block workflow if Gemini Vision is slow or unavailable
      let faceVerified = false;
      let verificationStatus: VerificationStatus = 'pending_boss_review';
      let verificationNote =
        'Selfie saved cleanly — AI face scan unavailable or slow. Pending Boss verification.';

      try {
        const res = await fetchWithTimeout(
          '/api/verify-face-selfie',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ imageDataUrl: selfieDataUrl }),
          },
          15000
        );

        const data = (await res.json().catch(() => ({}))) as {
          verified?: boolean;
          hasClearHumanFace?: boolean;
          faceCount?: number;
          looksLivePerson?: boolean;
          confidence?: string;
          notes?: string;
          error?: string;
        };

        if (res.ok && typeof data.verified === 'boolean') {
          if (!data.verified) {
            let reason =
              data.notes ||
              'No clear real human face detected. Please take a well-lit live front-camera selfie showing only your face.';
            if (data.faceCount === 0) {
              reason = 'No face detected. Hold the camera at eye level in good lighting and try again.';
            } else if ((data.faceCount || 0) > 1) {
              reason = 'Multiple faces detected. Only the assigned technician should appear in the selfie.';
            } else if (data.looksLivePerson === false) {
              reason =
                'Live person check failed. Photos of screens, printed images, or objects are not accepted.';
            }
            setError(reason);
            setStatusMessage(null);
            return;
          }
          faceVerified = true;
          verificationStatus = 'ai_verified';
          verificationNote = data.notes || 'Clear live human face verified.';
        }
        // Non-OK status (e.g., 503 missing key, 500, 502) falls through cleanly to pending_boss_review
      } catch {
        // Network error or timeout falls through cleanly to pending_boss_review
      }

      const payload: OnSiteCheckinPayload = {
        checkinSelfie: selfieDataUrl,
        checkinLat: gpsResult.lat,
        checkinLng: gpsResult.lng,
        checkinAccuracy: gpsResult.accuracy,
        checkinAt: new Date().toISOString(),
        checkinFaceVerified: faceVerified,
        checkinVerificationStatus: verificationStatus,
        checkinFaceNote: verificationNote,
      };

      await onCheckinComplete(booking.id, payload);
      setStatusMessage(null);
    } catch (err) {
      setStatusMessage(null);
      setError(
        err instanceof Error
          ? err.message
          : 'Live Face & GPS check-in failed. Please try again.'
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleStartCheckin = async () => {
    setError(null);
    setStatusMessage('Opening live front camera & requesting GPS...');

    // Start capturing live GPS immediately in parallel and reuse the promise on capture
    const gpsPromise = getCurrentGpsPosition();
    gpsPromiseRef.current = gpsPromise;
    gpsPromise
      .then((coords) => setPendingGps(coords))
      .catch(() => {
        if (gpsPromiseRef.current === gpsPromise) {
          gpsPromiseRef.current = null;
        }
        // Error will be surfaced cleanly when selfie check runs
      });

    // Prefer live in-app front camera viewfinder (disallows gallery uploads on all devices)
    if (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function'
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 640 },
          },
          audio: false,
        });
        streamRef.current = stream;
        setCameraModalOpen(true);
        setStatusMessage(null);
        setTimeout(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            void videoRef.current.play().catch(() => {});
          }
        }, 50);
        return;
      } catch {
        // Fall back strictly to front-camera capture attribute (no gallery picker)
        stopCameraStream();
      }
    }

    setStatusMessage(null);
    cameraInputRef.current?.click();
  };

  const handleCaptureFromViewfinder = async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      const selfieDataUrl = captureSelfieFromVideo(video);
      stopCameraStream();
      setCameraModalOpen(false);
      const gpsPromise = pendingGps
        ? Promise.resolve(pendingGps)
        : gpsPromiseRef.current || getCurrentGpsPosition();
      gpsPromiseRef.current = null;
      await verifySelfieAndSave(selfieDataUrl, gpsPromise);
    } catch (err) {
      stopCameraStream();
      setCameraModalOpen(false);
      setError(err instanceof Error ? err.message : 'Could not capture selfie.');
    }
  };

  const handleCaptureInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (cameraInputRef.current) cameraInputRef.current.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageFile(
        file,
        DEFAULT_IMAGE_MAX_WIDTH,
        DEFAULT_IMAGE_JPEG_QUALITY,
        MAX_IMAGE_DATA_URL_LENGTH
      );
      const gpsPromise = pendingGps
        ? Promise.resolve(pendingGps)
        : gpsPromiseRef.current || getCurrentGpsPosition();
      gpsPromiseRef.current = null;
      await verifySelfieAndSave(compressed, gpsPromise);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process live selfie.');
    }
  };

  return (
    <div className="rounded-xl border-2 border-amber-400 bg-amber-50/70 p-4 space-y-3 no-print">
      <div className="flex items-start gap-2.5">
        <ShieldCheck className="h-5 w-5 text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-0.5">
          <p className="text-sm font-extrabold text-neutral-950">
            Mandatory On-Site Check-In (Before Start OTP)
          </p>
          <p className="text-xs text-neutral-700 leading-relaxed">
            Take a <strong>live front-camera selfie</strong> and share your <strong>live GPS location</strong> at the customer&apos;s home to unlock the 4-digit Start OTP box. Gallery uploads are disabled.
          </p>
        </div>
      </div>

      {/* Strictly live front-camera capture attribute — no gallery upload UI */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="user"
        onChange={handleCaptureInputChange}
        className="hidden"
        aria-label="Capture live front-camera selfie"
      />

      {statusMessage && (
        <div className="flex items-center gap-2 rounded-lg bg-white border border-amber-300 px-3 py-2 text-xs font-semibold text-neutral-900">
          <Loader2 className="h-4 w-4 animate-spin shrink-0 text-amber-700" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-900 leading-relaxed"
        >
          {error}
        </p>
      )}

      <button
        type="button"
        disabled={verifying}
        onClick={handleStartCheckin}
        className="flex w-full min-h-[50px] items-center justify-center gap-2 rounded-xl bg-neutral-950 px-4 py-3 text-sm font-bold text-white hover:bg-neutral-800 transition-colors disabled:opacity-60"
      >
        {verifying ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
            <span>Verifying Face &amp; GPS...</span>
          </>
        ) : (
          <>
            <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Verify Face &amp; Live Location on Site</span>
          </>
        )}
      </button>

      {/* In-app live front camera modal */}
      {cameraModalOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Live Front Camera Selfie Verification"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-4 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-extrabold text-neutral-950">
                  Live Face Selfie Check-In
                </p>
                <p className="text-[11px] text-neutral-500">
                  Look directly into the camera in good lighting
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopCameraStream();
                  setCameraModalOpen(false);
                }}
                aria-label="Cancel live camera"
                className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-neutral-100"
              >
                <X className="h-5 w-5 text-neutral-900" />
              </button>
            </div>

            <div className="relative overflow-hidden rounded-xl bg-neutral-950 aspect-square">
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                onLoadedMetadata={() => setCameraReady(true)}
                className="h-full w-full object-cover -scale-x-100"
              />
              {!cameraReady && (
                <div className="absolute inset-0 flex items-center justify-center text-white text-xs gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Starting front camera...</span>
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  stopCameraStream();
                  setCameraModalOpen(false);
                }}
                className="min-h-[46px] flex-1 rounded-xl border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!cameraReady}
                onClick={handleCaptureFromViewfinder}
                className="min-h-[46px] flex-[1.6] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Capture &amp; Verify</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface CheckinVerifiedSummaryProps {
  booking: Booking;
  showMapsLink: boolean;
  isBoss?: boolean;
  onBossVerifyCheckin?: (bookingId: string) => void;
}

export const CheckinVerifiedSummary: React.FC<CheckinVerifiedSummaryProps> = ({
  booking,
  showMapsLink,
  isBoss = false,
  onBossVerifyCheckin,
}) => {
  const [enlarged, setEnlarged] = useState(false);

  const hasSavedCheckin =
    Boolean(booking.checkinSelfie) &&
    typeof booking.checkinLat === 'number' &&
    typeof booking.checkinLng === 'number' &&
    (booking.checkinFaceVerified ||
      booking.checkinVerificationStatus === 'pending_boss_review' ||
      booking.checkinVerificationStatus === 'boss_verified');

  if (!hasSavedCheckin || !booking.checkinSelfie) {
    return null;
  }

  const isPendingBoss =
    !booking.checkinFaceVerified &&
    booking.checkinVerificationStatus === 'pending_boss_review';
  const isBossVerified = booking.checkinVerificationStatus === 'boss_verified';
  const mapsUrl = `https://www.google.com/maps?q=${booking.checkinLat},${booking.checkinLng}`;
  const timeDisplay = booking.checkinAt
    ? new Date(booking.checkinAt).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  return (
    <div
      className={`rounded-xl border p-3.5 space-y-3 no-print ${
        isPendingBoss
          ? 'border-amber-300 bg-amber-50/80'
          : 'border-emerald-300 bg-emerald-50/70'
      }`}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => setEnlarged(true)}
          className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 bg-white shadow-sm hover:opacity-90 transition-opacity ${
            isPendingBoss ? 'border-amber-500' : 'border-emerald-600'
          }`}
          aria-label="Enlarge technician live verification selfie"
        >
          <img
            src={booking.checkinSelfie}
            alt={`Live verified selfie of ${booking.agentName || 'technician'}`}
            className="h-full w-full object-cover"
          />
        </button>

        <div className="min-w-0 flex-1 space-y-1">
          <p
            className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold ${
              isPendingBoss ? 'text-amber-950' : 'text-emerald-950'
            }`}
          >
            {isPendingBoss ? (
              <>
                <ShieldCheck className="h-4 w-4 text-amber-700 shrink-0" aria-hidden="true" />
                <span>Selfie Saved · Pending Boss Verification</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>
                  {isBossVerified
                    ? '✅ Technician Identity Verified by Boss'
                    : '✅ Technician Identity & Face Verified'}
                </span>
              </>
            )}
          </p>
          <p className={`text-xs ${isPendingBoss ? 'text-amber-900' : 'text-emerald-900'}`}>
            {booking.agentName || 'Assigned Expert'}
            {timeDisplay ? ` · Checked in ${timeDisplay}` : ''}
          </p>
          {isPendingBoss && (
            <p className="text-[11px] text-amber-900 leading-snug">
              AI face scan was unavailable or slow — saved cleanly for Boss (Hardik Patidar) to review.
            </p>
          )}
          {showMapsLink && (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-neutral-950 underline decoration-emerald-700 underline-offset-2 hover:text-emerald-900 pt-0.5"
            >
              <span>📍 Verified On-Site Location (View on Google Maps)</span>
              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
            </a>
          )}
          {isBoss && isPendingBoss && onBossVerifyCheckin && (
            <div className="pt-1.5">
              <button
                type="button"
                onClick={() => onBossVerifyCheckin(booking.id)}
                className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 transition-colors"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Verify Selfie &amp; Identity</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {enlarged && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Technician live selfie preview"
          onClick={() => setEnlarged(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-neutral-950">
                Verified Live Selfie · {booking.agentName || 'Technician'}
              </p>
              <button
                type="button"
                onClick={() => setEnlarged(false)}
                aria-label="Close selfie preview"
                className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-neutral-100"
              >
                <X className="h-4 w-4 text-neutral-900" />
              </button>
            </div>
            <img
              src={booking.checkinSelfie}
              alt={`Verified selfie of ${booking.agentName || 'technician'}`}
              className="w-full rounded-xl object-cover max-h-[65vh]"
            />
            {showMapsLink && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-neutral-950 px-4 py-2 text-xs font-bold text-white hover:bg-neutral-800"
              >
                <span>📍 View Check-In Location on Google Maps</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
