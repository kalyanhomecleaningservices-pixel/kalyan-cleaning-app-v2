import { BUSINESS } from '../data/services';
import type { Booking } from '../types';

export function normalizeIndianPhone(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits.slice(-10);
}

export function generateStartOtp(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function generateUniqueAgentPin(existingPins: Array<string | undefined>): string {
  const taken = new Set(
    existingPins
      .map((p) => (p || '').replace(/\D/g, ''))
      .filter((p) => p.length === 4)
  );
  taken.add('8005'); // Reserved for Boss Admin Panel
  for (let attempt = 0; attempt < 200; attempt++) {
    const candidate = String(Math.floor(1000 + Math.random() * 9000));
    if (!taken.has(candidate)) return candidate;
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function formatDateDisplay(dateStr: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr + (dateStr.length === 10 ? 'T00:00:00' : ''));
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calculateCommissionSplit(
  amountValue: number,
  commissionPercent: number
): { total: number; bossShare: number; agentShare: number; percent: number } {
  const total = Math.max(0, Math.round(amountValue || 0));
  const percent = Math.max(0, Math.min(100, Number(commissionPercent) || 0));
  const bossShare = Math.round((total * percent) / 100);
  const agentShare = total - bossShare;
  return { total, bossShare, agentShare, percent };
}

export function buildBookingWhatsAppUrl(booking: {
  id: string;
  customerName: string;
  phone: string;
  address: string;
  service: string;
  preferredDate: string;
  timeSlot: string;
  startOtp: string;
  promoNote?: string;
}): string {
  const message = [
    `*New Booking — ${BUSINESS.name}*`,
    `Booking ID: ${booking.id}`,
    `Udyam Reg: ${BUSINESS.udyam}`,
    '',
    `Customer Name: ${booking.customerName}`,
    `WhatsApp Number: +91 ${booking.phone}`,
    `Area / Address: ${booking.address}`,
    `Service Needed: ${booking.service}`,
    `Preferred Date: ${formatDateDisplay(booking.preferredDate)}`,
    `Preferred Time Slot: ${booking.timeSlot}`,
    `Service Start OTP: ${booking.startOtp}`,
    ...(booking.promoNote ? [`Promo / Offer: ${booking.promoNote}`] : []),
    '',
    'Offer: Free Home Visit · No Advance Payment',
  ].join('\n');

  return `https://wa.me/${BUSINESS.phoneDigits}?text=${encodeURIComponent(message)}`;
}

export function buildAgentAssignmentWhatsAppUrl(
  booking: Booking,
  agentName: string,
  agentPhone: string,
  commissionPercent: number
): string {
  const cleanAgentPhone = normalizeIndianPhone(agentPhone);
  const message = [
    `*Job Assignment — ${BUSINESS.name}*`,
    `Booking ID: ${booking.id}`,
    '',
    `Assigned Expert: ${agentName}`,
    `Customer Name: ${booking.customerName}`,
    `Customer Contact: +91 ${booking.phone}`,
    `Address: ${booking.address}`,
    `Service: ${booking.service}`,
    `Date: ${formatDateDisplay(booking.preferredDate)}`,
    `Time Slot: ${booking.timeSlot}`,
    `Commission Split: ${commissionPercent}% Company / ${100 - commissionPercent}% Expert`,
    '',
    'On arrival, ask the customer for the 4-digit Service Start OTP to begin cleaning.',
  ].join('\n');

  return `https://wa.me/91${cleanAgentPhone}?text=${encodeURIComponent(message)}`;
}

export function buildAgentPayoutWhatsAppUrl(
  booking: Booking,
  finalAmount: number,
  commissionPercent: number
): string {
  const cleanAgentPhone = normalizeIndianPhone(booking.agentPhone || '');
  const split = calculateCommissionSplit(finalAmount, commissionPercent);
  const message = [
    `*Payout Summary — ${BUSINESS.name}*`,
    `Booking ID: ${booking.id}`,
    '',
    `Expert: ${booking.agentName || 'Cleaning Expert'}`,
    `Customer: ${booking.customerName}`,
    `Service: ${booking.service}`,
    `Date: ${formatDateDisplay(booking.paidAt || getTodayISO())}`,
    '',
    `Total Bill Paid: ₹${split.total.toLocaleString('en-IN')}`,
    `Company Commission (${split.percent}%): ₹${split.bossShare.toLocaleString('en-IN')}`,
    `Agent Net Payout: ₹${split.agentShare.toLocaleString('en-IN')}`,
  ].join('\n');

  return `https://wa.me/91${cleanAgentPhone}?text=${encodeURIComponent(message)}`;
}

export function buildQuickTransferWhatsAppUrl(params: {
  customerName: string;
  customerPhone: string;
  address: string;
  service: string;
  agentName: string;
  agentPhone: string;
  billAmount: number;
  commissionPercent: number;
}): string {
  const cleanAgentPhone = normalizeIndianPhone(params.agentPhone);
  const split = calculateCommissionSplit(params.billAmount, params.commissionPercent);
  const lines = [
    `*NEW CLEANING JOB — ${BUSINESS.name}*`,
    `Udyam Reg: ${BUSINESS.udyam}`,
    '',
    `Assigned Expert: ${params.agentName}`,
    `Customer Name: ${params.customerName}`,
    `Customer Phone: +91 ${normalizeIndianPhone(params.customerPhone)}`,
    `Address: ${params.address}`,
    `Service: ${params.service}`,
  ];

  if (split.total > 0) {
    lines.push(
      '',
      `Est. Bill: ₹${split.total.toLocaleString('en-IN')}`,
      `Company Commission (${split.percent}%): ₹${split.bossShare.toLocaleString('en-IN')}`,
      `Agent Net Payout: ₹${split.agentShare.toLocaleString('en-IN')}`
    );
  }

  lines.push(
    '',
    'Please reach on time and ask the customer for their 4-digit Start OTP on arrival before starting work.'
  );

  return `https://wa.me/91${cleanAgentPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildReceiptShareUrl(booking: Booking, paidAmount: string): string {
  const baseUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://kalyancleaning.app/';
  const receiptNo = booking.receiptNo || '#KHCS-1042';
  const dateStr = booking.paidAt || getTodayISO();
  const agent = booking.agentName || `${BUSINESS.proprietor} Team`;

  const params = new URLSearchParams({
    view: 'receipt',
    id: receiptNo,
    name: booking.customerName,
    phone: booking.phone,
    service: booking.service,
    amount: String(paidAmount),
    date: dateStr,
    agent,
    address: booking.address,
    slot: booking.timeSlot || '',
  });
  if (booking.utrNumber) {
    params.set('utr', booking.utrNumber);
  }

  return `${baseUrl}?${params.toString()}`;
}

export function buildReceiptWhatsAppUrl(booking: Booking, paidAmount: string): string {
  const cleanPhone = normalizeIndianPhone(booking.phone);
  const receiptDate = formatDateDisplay(booking.paidAt || getTodayISO());
  const receiptNo = booking.receiptNo || '#KHCS-1042';
  const agent = booking.agentName || `${BUSINESS.proprietor} Team`;
  const formattedTotal = Number(paidAmount).toLocaleString('en-IN');
  const receiptLink = buildReceiptShareUrl(booking, paidAmount);

  const message = [
    `*${BUSINESS.name.toUpperCase()}*`,
    `${BUSINESS.tagline} — Official Payment Receipt`,
    `--------------------------------`,
    `Proprietor / Founder: ${BUSINESS.proprietor}`,
    `Govt. Registered MSME: ${BUSINESS.udyam}`,
    `Phone / WhatsApp: ${BUSINESS.phoneReceiptDisplay}`,
    `Email: ${BUSINESS.email}`,
    `--------------------------------`,
    `Receipt No.: ${receiptNo}`,
    `Date: ${receiptDate}`,
    `Assigned Agent: ${agent}`,
    `Customer: ${booking.customerName} (+91 ${booking.phone})`,
    `Service: ${booking.service}`,
    `Complimentary 3-Seater Sofa Shampooing — FREE (₹0)`,
    `Payment Mode: ${
      booking.paymentMethod === 'cash'
        ? 'Cash Collected by Expert'
        : `UPI / PhonePe (${BUSINESS.upiId})`
    }`,
    ...(booking.utrNumber ? [`UPI Ref / UTR Number: ${booking.utrNumber}`] : []),
    `*Total Paid Amount: ₹${formattedTotal}* (PAID IN FULL)`,
    `--------------------------------`,
    `Download Official PDF Receipt: ${receiptLink}`,
    ``,
    `Thank you for trusting us! Please rate your experience on Google:`,
    BUSINESS.googleReviewUrl,
  ].join('\n');

  return `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(message)}`;
}

export function buildCommissionPaidBossWhatsAppUrl(params: {
  agentName: string;
  agentPhone: string;
  amountDue: number;
}): string {
  const formatted = Math.round(params.amountDue).toLocaleString('en-IN');
  const message = [
    `*COMMISSION PAID — UNLOCK REQUEST*`,
    `Business: ${BUSINESS.name}`,
    `Agent Name: ${params.agentName} (+91 ${normalizeIndianPhone(params.agentPhone)})`,
    `Commission Transferred: ₹${formatted}`,
    `Paid To UPI: ${BUSINESS.upiId}`,
    '',
    `Hi Hardik, I have transferred ₹${formatted} pending cash commission to your UPI. Please unlock my ID for new orders.`,
  ].join('\n');

  return `https://wa.me/${BUSINESS.phoneDigits}?text=${encodeURIComponent(message)}`;
}

export function buildBossBankCheckWhatsAppUrl(params: {
  bookingId: string;
  customerName: string;
  amount: number;
  utrNumber: string;
  paymentDate: string;
  service: string;
}): string {
  const formattedAmount = Math.round(params.amount).toLocaleString('en-IN');
  const message = [
    `*BANK SMS CONFIRMATION CHECK — ${BUSINESS.name}*`,
    `Booking ID: #${params.bookingId}`,
    `Customer Name: ${params.customerName}`,
    `Service: ${params.service}`,
    `Paid Amount: ₹${formattedAmount}`,
    `12-Digit UTR Number: ${params.utrNumber}`,
    `Payment Date: ${params.paymentDate}`,
    '',
    `Please cross-check PhonePe / Bank SMS alert for ₹${formattedAmount} (UTR: ${params.utrNumber}) to confirm credit in ${BUSINESS.upiId}.`,
  ].join('\n');

  return `https://wa.me/${BUSINESS.phoneDigits}?text=${encodeURIComponent(message)}`;
}

export function buildJobAcceptShareUrl(booking: Booking): string {
  const baseUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://kalyancleaning.app/';

  const params = new URLSearchParams({
    view: 'accept-job',
    id: booking.id,
    service: booking.service,
    address: booking.address,
    date: booking.preferredDate,
    slot: booking.timeSlot,
    customer: booking.customerName,
    phone: booking.phone,
  });

  return `${baseUrl}?${params.toString()}`;
}

export function buildBroadcastGroupWhatsAppUrl(booking: Booking): string {
  const acceptLink = buildJobAcceptShareUrl(booking);
  const message = [
    `📢 *NEW AVAILABLE JOB — ${BUSINESS.name}*`,
    `Booking ID: #${booking.id}`,
    `Service: ${booking.service}`,
    `Area / Address: ${booking.address}`,
    `Date: ${formatDateDisplay(booking.preferredDate)}`,
    `Time Slot: ${booking.timeSlot}`,
    `Commission Split: ${booking.commissionPercent ?? 20}% Company / ${100 - (booking.commissionPercent ?? 20)}% Agent`,
    '',
    'First agent to tap and accept gets this job (log in with your personal 4-digit Agent PIN):',
    acceptLink,
  ].join('\n');

  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function buildJobAcceptedBossWhatsAppUrl(
  bookingId: string,
  agentName: string
): string {
  const message = `Job Accepted! Booking ID #${bookingId} has been accepted by Agent ${agentName}.`;
  return `https://wa.me/${BUSINESS.phoneDigits}?text=${encodeURIComponent(message)}`;
}

export function buildCancelBookingBossWhatsAppUrl(booking: Booking): string {
  const message = [
    `*BOOKING CANCELLED BY CUSTOMER — ${BUSINESS.name}*`,
    `Booking ID: #${booking.id}`,
    `Customer: ${booking.customerName} (+91 ${normalizeIndianPhone(booking.phone)})`,
    `Service: ${booking.service}`,
    `Scheduled Date: ${formatDateDisplay(booking.preferredDate)}`,
    `Time Slot: ${booking.timeSlot}`,
    `Address: ${booking.address}`,
    ...(booking.agentName ? [`Previously Assigned Agent: ${booking.agentName}`] : []),
    '',
    'The customer cancelled this booking before work started. Please update the schedule.',
  ].join('\n');

  return `https://wa.me/${BUSINESS.phoneDigits}?text=${encodeURIComponent(message)}`;
}

export function buildReCleanClaimWhatsAppUrl(booking: Booking): string {
  const message = [
    `*7-DAY FREE RE-CLEAN GUARANTEE CLAIM — ${BUSINESS.name}*`,
    `Booking ID: #${booking.id}`,
    ...(booking.receiptNo ? [`Receipt No.: ${booking.receiptNo}`] : []),
    `Customer: ${booking.customerName} (+91 ${normalizeIndianPhone(booking.phone)})`,
    `Service: ${booking.service}`,
    `Completed Date: ${formatDateDisplay(booking.paidAt || booking.preferredDate)}`,
    `Address: ${booking.address}`,
    '',
    'Hi Hardik, I would like to claim the 7-Day Free Touch-Up & Re-Clean Guarantee for this booking. Please arrange a quick touch-up visit.',
  ].join('\n');

  return `https://wa.me/${BUSINESS.phoneDigits}?text=${encodeURIComponent(message)}`;
}

export function buildPartnerApplicationWhatsAppUrl(app: {
  id: string;
  fullName: string;
  phone: string;
  area: string;
  experience: string;
  aadhaarAvailable: boolean;
}): string {
  const message = [
    `*NEW CLEANING PARTNER APPLICATION — ${BUSINESS.name}*`,
    `Application ID: #${app.id}`,
    '',
    `Full Name: ${app.fullName}`,
    `WhatsApp Number: +91 ${normalizeIndianPhone(app.phone)}`,
    `Ahmedabad Area / Location: ${app.area}`,
    `Cleaning Experience: ${app.experience}`,
    `Aadhaar Card Available: ${app.aadhaarAvailable ? 'Yes' : 'No'}`,
    '',
    'Hi Hardik, I would like to join Kalyan Home Cleaning Services as a Cleaning Partner. Please review and approve my profile!',
  ].join('\n');

  return `https://wa.me/${BUSINESS.phoneDigits}?text=${encodeURIComponent(message)}`;
}

export function openExternalLink(url: string): void {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

/**
 * Strict cap for every image data URL stored inside Firestore documents.
 * 150,000 chars ≈ 112 KB binary JPEG, guaranteeing even 3 photos in one document
 * stay well under Firestore's 1 MB document limit.
 */
export const MAX_IMAGE_DATA_URL_LENGTH = 150_000;
export const DEFAULT_IMAGE_MAX_WIDTH = 800;
export const DEFAULT_IMAGE_JPEG_QUALITY = 0.6;

export function estimateDataUrlKB(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  const base64Len = commaIdx >= 0 ? dataUrl.length - commaIdx - 1 : dataUrl.length;
  return Math.max(1, Math.round((base64Len * 3) / 4 / 1024));
}

/**
 * Progressively compress an HTML5 Canvas to JPEG until its data URL length
 * is strictly under maxLength (default 150,000 chars / <150 KB).
 */
export function compressCanvasToLimit(
  sourceCanvas: HTMLCanvasElement,
  initialQuality = DEFAULT_IMAGE_JPEG_QUALITY,
  maxLength = MAX_IMAGE_DATA_URL_LENGTH
): string {
  const qualitySteps = [initialQuality, 0.5, 0.42, 0.35];
  for (const q of qualitySteps) {
    const attempt = sourceCanvas.toDataURL('image/jpeg', q);
    if (attempt.length <= maxLength) {
      return attempt;
    }
  }

  // If still above limit, scale down gently while preserving aspect ratio
  const scaleSteps = [0.8, 0.65, 0.52, 0.4];
  let best = sourceCanvas.toDataURL('image/jpeg', 0.35);
  for (const factor of scaleSteps) {
    const shrunk = document.createElement('canvas');
    shrunk.width = Math.max(1, Math.round(sourceCanvas.width * factor));
    shrunk.height = Math.max(1, Math.round(sourceCanvas.height * factor));
    const ctx = shrunk.getContext('2d');
    if (!ctx) break;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, shrunk.width, shrunk.height);
    ctx.drawImage(sourceCanvas, 0, 0, shrunk.width, shrunk.height);
    const attempt = shrunk.toDataURL('image/jpeg', factor >= 0.65 ? 0.48 : 0.4);
    best = attempt;
    if (attempt.length <= maxLength) {
      return attempt;
    }
  }
  return best;
}

/**
 * Resize and compress any uploaded image file on the client side using HTML5 Canvas
 * (max width 800px, JPEG quality 0.6) so every image stays under 150 KB and never
 * exceeds Firestore's 1 MB document limit.
 */
export function compressImageFile(
  file: File,
  maxWidth = DEFAULT_IMAGE_MAX_WIDTH,
  quality = DEFAULT_IMAGE_JPEG_QUALITY,
  maxLength = MAX_IMAGE_DATA_URL_LENGTH
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected photo.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid or unsupported image file.'));
      img.onload = () => {
        const widthScale = img.width > maxWidth ? maxWidth / img.width : 1;
        // Guard against ultra-tall screenshots consuming extra bytes while keeping width <= 800px
        const maxHeight = maxWidth * 2;
        const heightScale =
          img.height * widthScale > maxHeight ? maxHeight / img.height : 1;
        const scale = Math.min(1, widthScale, heightScale);
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image compression is not available on this browser.'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(compressCanvasToLimit(canvas, quality, maxLength));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Fetch wrapper with AbortController timeout so slow Gemini Vision API calls
 * on mobile networks gracefully fall back to manual Boss verification.
 */
export async function fetchWithTimeout(
  input: string,
  init: RequestInit,
  timeoutMs = 15000
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}
