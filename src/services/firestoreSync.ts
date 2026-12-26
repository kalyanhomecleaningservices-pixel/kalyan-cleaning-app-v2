import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  type DocumentData,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  Booking,
  CleaningChecklist,
  CustomerReview,
  PartnerApplication,
  TeamAgent,
  Testimonial,
  VerificationStatus,
} from '../types';
import { normalizeBooking } from './bookingStore';
import { generateUniqueAgentPin } from '../utils/helpers';

const BOOKINGS_COL = 'bookings';
const SETTINGS_COL = 'settings';
const ROSTER_DOC_ID = 'teamRoster';
const TESTIMONIALS_COL = 'testimonials';
const COUNTERS_COL = 'counters';
const RECEIPT_COUNTER_ID = 'receipts';
const USED_UTRS_COL = 'used_utrs';
const PARTNER_APPS_COL = 'partner_applications';

// Keep tolerant read/serialization caps for any legacy photos while enforcing 150 KB on all new uploads
const MAX_PHOTO_DATA_URL_LENGTH = 700_000;
const MAX_SELFIE_DATA_URL_LENGTH = 400_000;
const MAX_SCREENSHOT_DATA_URL_LENGTH = 200_000;

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

function serializeBookingForFirestore(booking: Booking): Record<string, unknown> {
  return stripUndefined({
    id: booking.id,
    customerName: booking.customerName.trim().slice(0, 120),
    phone: booking.phone.trim().slice(0, 20),
    address: booking.address.trim().slice(0, 400),
    service: booking.service.trim().slice(0, 160),
    preferredDate: booking.preferredDate.slice(0, 30),
    timeSlot: booking.timeSlot.slice(0, 40),
    startOtp: booking.startOtp.slice(0, 10),
    createdAt: booking.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    stage: booking.stage,
    agentName: booking.agentName?.trim().slice(0, 120),
    agentPhone: booking.agentPhone?.trim().slice(0, 20),
    commissionPercent:
      typeof booking.commissionPercent === 'number'
        ? Math.max(0, Math.min(100, booking.commissionPercent))
        : 20,
    assignedAt: booking.assignedAt,
    acceptedAt: booking.acceptedAt,
    broadcastedAt: booking.broadcastedAt,
    startedAt: booking.startedAt,
    checkinSelfie:
      booking.checkinSelfie && booking.checkinSelfie.length <= MAX_SELFIE_DATA_URL_LENGTH
        ? booking.checkinSelfie
        : undefined,
    checkinLat: typeof booking.checkinLat === 'number' ? booking.checkinLat : undefined,
    checkinLng: typeof booking.checkinLng === 'number' ? booking.checkinLng : undefined,
    checkinAccuracy:
      typeof booking.checkinAccuracy === 'number' ? booking.checkinAccuracy : undefined,
    checkinAt: booking.checkinAt,
    checkinFaceVerified:
      typeof booking.checkinFaceVerified === 'boolean'
        ? booking.checkinFaceVerified
        : undefined,
    checkinVerificationStatus: booking.checkinVerificationStatus,
    checkinFaceNote: booking.checkinFaceNote?.slice(0, 240),
    checklist: {
      livingRoom: Boolean(booking.checklist?.livingRoom),
      kitchen: Boolean(booking.checklist?.kitchen),
      bathroom: Boolean(booking.checklist?.bathroom),
      freeSofa: Boolean(booking.checklist?.freeSofa),
    },
    afterPhoto:
      booking.afterPhoto && booking.afterPhoto.length <= MAX_PHOTO_DATA_URL_LENGTH
        ? booking.afterPhoto
        : undefined,
    completedAt: booking.completedAt,
    paidAmount: booking.paidAmount?.slice(0, 30),
    paidAt: booking.paidAt?.slice(0, 30),
    paymentMethod: booking.paymentMethod,
    paymentScreenshot:
      booking.paymentScreenshot &&
      booking.paymentScreenshot.length <= MAX_SCREENSHOT_DATA_URL_LENGTH
        ? booking.paymentScreenshot
        : undefined,
    paymentScreenshotStatus: booking.paymentScreenshotStatus,
    paymentScreenshotNote: booking.paymentScreenshotNote?.slice(0, 240),
    receiptNo: booking.receiptNo?.slice(0, 40),
    utrNumber: booking.utrNumber?.slice(0, 12),
    utrAmount:
      typeof booking.utrAmount === 'number' ? booking.utrAmount : undefined,
    utrPaymentDate: booking.utrPaymentDate?.slice(0, 30),
    utrRecipient: booking.utrRecipient?.slice(0, 160),
    utrVerifiedAt: booking.utrVerifiedAt,
    rescheduledAt: booking.rescheduledAt,
    cancelledAt: booking.cancelledAt,
    promoNote: booking.promoNote?.trim().slice(0, 120),
    review: booking.review
      ? {
          rating: Math.max(1, Math.min(5, Math.round(booking.review.rating))),
          comment: booking.review.comment.trim().slice(0, 600),
          submittedAt: booking.review.submittedAt,
        }
      : undefined,
  });
}

function docToBooking(id: string, data: DocumentData): Booking {
  return normalizeBooking({
    ...(data as Partial<Booking>),
    id: (data.id as string) || id,
  });
}

export function subscribeToBookings(
  onData: (bookings: Booking[]) => void,
  onError: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, BOOKINGS_COL),
    orderBy('createdAt', 'desc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((snap) => docToBooking(snap.id, snap.data()));
      onData(list);
    },
    (error) => {
      console.error('Firestore bookings listener error:', error);
      onError(error);
    }
  );
}

export function subscribeToSingleBooking(
  bookingId: string,
  onData: (booking: Booking | null) => void,
  onError: (err: unknown) => void
): () => void {
  const ref = doc(db, BOOKINGS_COL, bookingId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(docToBooking(snap.id, snap.data()));
    },
    (error) => {
      console.error('Firestore single booking listener error:', error);
      onError(error);
    }
  );
}

export function subscribeToTeamRoster(
  onData: (agents: TeamAgent[]) => void,
  onError: (err: unknown) => void
): () => void {
  const ref = doc(db, SETTINGS_COL, ROSTER_DOC_ID);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData([]);
        return;
      }
      const raw = snap.data()?.agents;
      if (Array.isArray(raw)) {
        onData(raw as TeamAgent[]);
      } else {
        onData([]);
      }
    },
    (error) => {
      console.error('Firestore team roster listener error:', error);
      onError(error);
    }
  );
}

export function subscribeToTestimonials(
  onData: (items: Testimonial[]) => void,
  onError: (err: unknown) => void
): () => void {
  const q = query(collection(db, TESTIMONIALS_COL), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((snap) => ({
        ...(snap.data() as Testimonial),
        id: snap.id,
      }));
      onData(list);
    },
    (error) => {
      console.error('Firestore testimonials listener error:', error);
      onError(error);
    }
  );
}

export function subscribeToReceiptCounter(
  onSeq: (nextSeq: number) => void
): () => void {
  const ref = doc(db, COUNTERS_COL, RECEIPT_COUNTER_ID);
  return onSnapshot(
    ref,
    (snap) => {
      const seq = Number(snap.data()?.nextSeq);
      if (!Number.isNaN(seq) && seq >= 1042) {
        onSeq(seq);
      }
    },
    () => {
      // Non-critical counter listener; local fallback remains available
    }
  );
}

export async function createBookingInFirestore(booking: Booking): Promise<void> {
  const path = `${BOOKINGS_COL}/${booking.id}`;
  try {
    await setDoc(doc(db, BOOKINGS_COL, booking.id), serializeBookingForFirestore(booking));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export interface AcceptJobResult {
  ok: boolean;
  alreadyAcceptedBy?: string;
  lockedCommissionDue?: number;
}

function matchAgentRecord(
  agent: TeamAgent,
  name: string,
  phone: string
): boolean {
  const cleanPhone = phone.replace(/\D/g, '').slice(-10);
  const agentPhone = (agent.phone || '').replace(/\D/g, '').slice(-10);
  if (cleanPhone && agentPhone && cleanPhone === agentPhone) return true;
  return agent.name.trim().toLowerCase() === name.trim().toLowerCase();
}

/**
 * Atomic First-to-Accept lock using Firestore runTransaction.
 * Also enforces Urban Company-style Pending Commission Auto-Lock:
 * rejects acceptance if the agent has pendingCommissionDue > 0.
 */
export async function acceptJobAtomic(
  bookingId: string,
  agentName: string,
  agentPhone: string,
  fallbackBooking?: Booking
): Promise<AcceptJobResult> {
  const path = `${BOOKINGS_COL}/${bookingId}`;
  const ref = doc(db, BOOKINGS_COL, bookingId);
  const rosterRef = doc(db, SETTINGS_COL, ROSTER_DOC_ID);
  const now = new Date().toISOString();

  try {
    return await runTransaction(db, async (tx) => {
      // Check agent's live pending commission balance before locking the job
      const rosterSnap = await tx.get(rosterRef);
      let matchedAgentCommission: number | undefined;
      if (rosterSnap.exists()) {
        const list = (rosterSnap.data()?.agents || []) as TeamAgent[];
        const matched = list.find((a) => matchAgentRecord(a, agentName, agentPhone));
        const due = Number(matched?.pendingCommissionDue || 0);
        if (due > 0) {
          return {
            ok: false,
            lockedCommissionDue: Math.round(due),
          };
        }
        if (typeof matched?.defaultCommissionPercent === 'number') {
          matchedAgentCommission = Math.max(
            0,
            Math.min(100, matched.defaultCommissionPercent)
          );
        }
      }

      const snap = await tx.get(ref);
      if (snap.exists()) {
        const data = snap.data() as Partial<Booking>;
        if (data.stage && data.stage !== 'booked') {
          return {
            ok: false,
            alreadyAcceptedBy: data.agentName || 'Another Agent',
          };
        }
        tx.update(ref, {
          stage: 'assigned',
          agentName: agentName.trim().slice(0, 120),
          agentPhone: agentPhone.trim().slice(0, 20),
          ...(matchedAgentCommission !== undefined
            ? { commissionPercent: matchedAgentCommission }
            : {}),
          acceptedAt: now,
          assignedAt: now,
          updatedAt: now,
        });
        return { ok: true };
      }

      if (fallbackBooking) {
        const newDoc: Booking = {
          ...fallbackBooking,
          id: bookingId,
          stage: 'assigned',
          agentName: agentName.trim().slice(0, 120),
          agentPhone: agentPhone.trim().slice(0, 20),
          acceptedAt: now,
          assignedAt: now,
        };
        tx.set(ref, serializeBookingForFirestore(newDoc));
        return { ok: true };
      }

      return { ok: false, alreadyAcceptedBy: undefined };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function assignAgentInFirestore(
  bookingId: string,
  agentName: string,
  agentPhone: string,
  commissionPercent: number
): Promise<void> {
  const path = `${BOOKINGS_COL}/${bookingId}`;
  const now = new Date().toISOString();
  try {
    await updateDoc(doc(db, BOOKINGS_COL, bookingId), {
      stage: 'assigned',
      agentName: agentName.trim().slice(0, 120),
      agentPhone: agentPhone.trim().slice(0, 20),
      commissionPercent: Math.max(0, Math.min(100, commissionPercent)),
      acceptedAt: now,
      assignedAt: now,
      updatedAt: now,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function releaseJobToPoolInFirestore(bookingId: string): Promise<void> {
  const path = `${BOOKINGS_COL}/${bookingId}`;
  try {
    await updateDoc(doc(db, BOOKINGS_COL, bookingId), {
      stage: 'booked',
      agentName: deleteField(),
      agentPhone: deleteField(),
      acceptedAt: deleteField(),
      assignedAt: deleteField(),
      checkinSelfie: deleteField(),
      checkinLat: deleteField(),
      checkinLng: deleteField(),
      checkinAccuracy: deleteField(),
      checkinAt: deleteField(),
      checkinFaceVerified: deleteField(),
      checkinVerificationStatus: deleteField(),
      checkinFaceNote: deleteField(),
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveOnSiteCheckinInFirestore(
  bookingId: string,
  payload: {
    checkinSelfie: string;
    checkinLat: number;
    checkinLng: number;
    checkinAccuracy?: number;
    checkinAt: string;
    checkinFaceVerified: boolean;
    checkinVerificationStatus?: VerificationStatus;
    checkinFaceNote?: string;
  }
): Promise<void> {
  if (payload.checkinSelfie.length > MAX_SELFIE_DATA_URL_LENGTH) {
    throw new Error('Live selfie image is too large to sync. Please retake the photo.');
  }
  const path = `${BOOKINGS_COL}/${bookingId}`;
  try {
    await updateDoc(
      doc(db, BOOKINGS_COL, bookingId),
      stripUndefined({
        checkinSelfie: payload.checkinSelfie,
        checkinLat: payload.checkinLat,
        checkinLng: payload.checkinLng,
        checkinAccuracy: payload.checkinAccuracy,
        checkinAt: payload.checkinAt,
        checkinFaceVerified: payload.checkinFaceVerified,
        checkinVerificationStatus:
          payload.checkinVerificationStatus ||
          (payload.checkinFaceVerified ? 'ai_verified' : 'pending_boss_review'),
        checkinFaceNote: payload.checkinFaceNote?.slice(0, 240),
        updatedAt: new Date().toISOString(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function verifyCheckinByBossInFirestore(bookingId: string): Promise<void> {
  const path = `${BOOKINGS_COL}/${bookingId}`;
  try {
    await updateDoc(doc(db, BOOKINGS_COL, bookingId), {
      checkinFaceVerified: true,
      checkinVerificationStatus: 'boss_verified',
      checkinFaceNote: 'Verified manually by Boss (Hardik Patidar).',
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function verifyStartOtpInFirestore(bookingId: string): Promise<void> {
  const path = `${BOOKINGS_COL}/${bookingId}`;
  const now = new Date().toISOString();
  try {
    await updateDoc(doc(db, BOOKINGS_COL, bookingId), {
      stage: 'in_progress',
      startedAt: now,
      updatedAt: now,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function rescheduleBookingInFirestore(
  bookingId: string,
  preferredDate: string,
  timeSlot: string
): Promise<void> {
  const path = `${BOOKINGS_COL}/${bookingId}`;
  const now = new Date().toISOString();
  try {
    await updateDoc(doc(db, BOOKINGS_COL, bookingId), {
      preferredDate: preferredDate.slice(0, 30),
      timeSlot: timeSlot.slice(0, 40),
      rescheduledAt: now,
      updatedAt: now,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelBookingInFirestore(bookingId: string): Promise<void> {
  const path = `${BOOKINGS_COL}/${bookingId}`;
  const now = new Date().toISOString();
  try {
    await updateDoc(doc(db, BOOKINGS_COL, bookingId), {
      stage: 'cancelled',
      cancelledAt: now,
      updatedAt: now,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleChecklistInFirestore(
  bookingId: string,
  key: keyof CleaningChecklist,
  nextValue: boolean
): Promise<void> {
  const path = `${BOOKINGS_COL}/${bookingId}`;
  try {
    await updateDoc(doc(db, BOOKINGS_COL, bookingId), {
      [`checklist.${key}`]: nextValue,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function completeJobWithPhotoInFirestore(
  bookingId: string,
  photoDataUrl: string
): Promise<void> {
  if (photoDataUrl.length > MAX_PHOTO_DATA_URL_LENGTH) {
    throw new Error('After-cleaning photo is too large to sync. Please pick a smaller photo.');
  }
  const path = `${BOOKINGS_COL}/${bookingId}`;
  const now = new Date().toISOString();
  try {
    await updateDoc(doc(db, BOOKINGS_COL, bookingId), {
      stage: 'completed_unpaid',
      afterPhoto: photoDataUrl,
      completedAt: now,
      updatedAt: now,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCommissionInFirestore(
  bookingId: string,
  commissionPercent: number
): Promise<void> {
  const path = `${BOOKINGS_COL}/${bookingId}`;
  try {
    await updateDoc(doc(db, BOOKINGS_COL, bookingId), {
      commissionPercent: Math.max(0, Math.min(100, commissionPercent)),
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function confirmPaymentInFirestore(
  bookingId: string,
  paidAmount: string,
  paidAt: string,
  receiptNo: string,
  nextReceiptSeq?: number,
  options?: {
    paymentMethod?: 'upi' | 'cash';
    commissionDueToAdd?: number;
    agentName?: string;
    agentPhone?: string;
  }
): Promise<void> {
  const path = `${BOOKINGS_COL}/${bookingId}`;
  const now = new Date().toISOString();
  const method = options?.paymentMethod === 'cash' ? 'cash' : 'upi';
  try {
    await updateDoc(doc(db, BOOKINGS_COL, bookingId), {
      stage: 'paid',
      paidAmount: String(paidAmount).slice(0, 30),
      paidAt: paidAt.slice(0, 30),
      paymentMethod: method,
      receiptNo: receiptNo.slice(0, 40),
      updatedAt: now,
    });

    if (typeof nextReceiptSeq === 'number' && nextReceiptSeq >= 1042) {
      await setDoc(
        doc(db, COUNTERS_COL, RECEIPT_COUNTER_ID),
        { nextSeq: nextReceiptSeq, updatedAt: now },
        { merge: true }
      );
    }

    // If agent collected CASH from customer, atomically add company commission due & auto-lock agent
    const addDue = Math.round(Number(options?.commissionDueToAdd || 0));
    if (method === 'cash' && addDue > 0 && (options?.agentName || options?.agentPhone)) {
      const rosterRef = doc(db, SETTINGS_COL, ROSTER_DOC_ID);
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(rosterRef);
        const currentList: TeamAgent[] =
          snap.exists() && Array.isArray(snap.data()?.agents)
            ? (snap.data().agents as TeamAgent[])
            : [];

        let matchedAny = false;
        const updated = currentList.map((a) => {
          if (
            !matchedAny &&
            matchAgentRecord(a, options?.agentName || '', options?.agentPhone || '')
          ) {
            matchedAny = true;
            const prevDue = Math.max(0, Math.round(Number(a.pendingCommissionDue || 0)));
            return stripUndefined({
              ...a,
              pendingCommissionDue: prevDue + addDue,
            });
          }
          return stripUndefined({
            ...a,
            pendingCommissionDue: Math.max(0, Math.round(Number(a.pendingCommissionDue || 0))),
          });
        });

        tx.set(rosterRef, { agents: updated, updatedAt: now });
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function unlockAgentCommissionInFirestore(agentId: string): Promise<void> {
  const path = `${SETTINGS_COL}/${ROSTER_DOC_ID}`;
  const rosterRef = doc(db, SETTINGS_COL, ROSTER_DOC_ID);
  const now = new Date().toISOString();
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(rosterRef);
      const currentList: TeamAgent[] =
        snap.exists() && Array.isArray(snap.data()?.agents)
          ? (snap.data().agents as TeamAgent[])
          : [];

      const updated = currentList.map((a) =>
        stripUndefined({
          ...a,
          pendingCommissionDue:
            a.id === agentId
              ? 0
              : Math.max(0, Math.round(Number(a.pendingCommissionDue || 0))),
          ...(a.id === agentId ? { unlockedAt: now } : {}),
        })
      );

      tx.set(rosterRef, { agents: updated, updatedAt: now });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitReviewInFirestore(
  bookingId: string,
  review: CustomerReview,
  testimonial?: Testimonial
): Promise<void> {
  const path = `${BOOKINGS_COL}/${bookingId}`;
  try {
    await updateDoc(doc(db, BOOKINGS_COL, bookingId), {
      review: {
        rating: Math.max(1, Math.min(5, Math.round(review.rating))),
        comment: review.comment.trim().slice(0, 600),
        submittedAt: review.submittedAt,
      },
      updatedAt: new Date().toISOString(),
    });

    if (testimonial) {
      await setDoc(
        doc(db, TESTIMONIALS_COL, testimonial.id),
        stripUndefined({
          id: testimonial.id,
          name: testimonial.name.trim().slice(0, 120),
          area: testimonial.area.trim().slice(0, 80),
          service: testimonial.service.trim().slice(0, 160),
          rating: Math.max(1, Math.min(5, Math.round(testimonial.rating))),
          date: testimonial.date.slice(0, 40),
          comment: testimonial.comment.trim().slice(0, 600),
        })
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBookingInFirestore(bookingId: string): Promise<void> {
  const path = `${BOOKINGS_COL}/${bookingId}`;
  try {
    await deleteDoc(doc(db, BOOKINGS_COL, bookingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface ReserveUtrResult {
  ok: boolean;
  duplicate?: boolean;
  existingBookingId?: string;
}

export async function savePaymentScreenshotInFirestore(
  bookingId: string,
  payload: {
    paymentScreenshot: string;
    paymentScreenshotStatus: VerificationStatus;
    paymentScreenshotNote?: string;
  }
): Promise<void> {
  if (payload.paymentScreenshot.length > MAX_SCREENSHOT_DATA_URL_LENGTH) {
    throw new Error('Compressed payment screenshot is still too large to sync.');
  }
  const path = `${BOOKINGS_COL}/${bookingId}`;
  try {
    await updateDoc(
      doc(db, BOOKINGS_COL, bookingId),
      stripUndefined({
        paymentScreenshot: payload.paymentScreenshot,
        paymentScreenshotStatus: payload.paymentScreenshotStatus,
        paymentScreenshotNote: payload.paymentScreenshotNote?.slice(0, 240),
        updatedAt: new Date().toISOString(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function verifyPaymentScreenshotByBossInFirestore(
  bookingId: string
): Promise<void> {
  const path = `${BOOKINGS_COL}/${bookingId}`;
  try {
    await updateDoc(doc(db, BOOKINGS_COL, bookingId), {
      paymentScreenshotStatus: 'boss_verified',
      paymentScreenshotNote: 'Payment screenshot verified manually by Boss (Hardik Patidar).',
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Atomically checks and reserves a 12-digit UPI UTR inside `used_utrs/{utrNumber}`
 * and attaches the verified UTR metadata to `bookings/{bookingId}`.
 * Blocks duplicate UTR reuse across all devices and bookings.
 */
export async function verifyAndReserveUtrInFirestore(params: {
  utrNumber: string;
  bookingId: string;
  customerName: string;
  amount: number;
  paymentDate: string;
  recipientName: string;
  paymentScreenshot?: string;
}): Promise<ReserveUtrResult> {
  const cleanUtr = params.utrNumber.replace(/\D/g, '');
  if (!/^\d{12}$/.test(cleanUtr)) {
    throw new Error('UTR number must be exactly 12 digits.');
  }

  const utrPath = `${USED_UTRS_COL}/${cleanUtr}`;
  const utrRef = doc(db, USED_UTRS_COL, cleanUtr);
  const bookingRef = doc(db, BOOKINGS_COL, params.bookingId);
  const now = new Date().toISOString();
  const safeScreenshot =
    params.paymentScreenshot &&
    params.paymentScreenshot.length <= MAX_SCREENSHOT_DATA_URL_LENGTH
      ? params.paymentScreenshot
      : undefined;

  try {
    return await runTransaction(db, async (tx) => {
      const existing = await tx.get(utrRef);
      if (existing.exists()) {
        const data = existing.data() as { bookingId?: string };
        if (data.bookingId && data.bookingId !== params.bookingId) {
          return {
            ok: false,
            duplicate: true,
            existingBookingId: data.bookingId,
          };
        }
        // Same booking re-verifying the same UTR is allowed idempotently
        tx.update(
          bookingRef,
          stripUndefined({
            utrNumber: cleanUtr,
            utrAmount: params.amount,
            utrPaymentDate: params.paymentDate.slice(0, 30),
            utrRecipient: params.recipientName.trim().slice(0, 160),
            utrVerifiedAt: now,
            paymentScreenshot: safeScreenshot,
            paymentScreenshotStatus: safeScreenshot ? 'ai_verified' : undefined,
            paymentScreenshotNote: safeScreenshot
              ? 'Verified by Gemini Vision OCR & duplicate UTR check.'
              : undefined,
            updatedAt: now,
          })
        );
        return { ok: true };
      }

      tx.set(utrRef, {
        utrNumber: cleanUtr,
        bookingId: params.bookingId.slice(0, 40),
        customerName: params.customerName.trim().slice(0, 120),
        amount: Math.max(0, Math.round(params.amount)),
        paymentDate: params.paymentDate.slice(0, 30),
        verifiedAt: now,
      });

      tx.update(
        bookingRef,
        stripUndefined({
          utrNumber: cleanUtr,
          utrAmount: Math.max(0, Math.round(params.amount)),
          utrPaymentDate: params.paymentDate.slice(0, 30),
          utrRecipient: params.recipientName.trim().slice(0, 160),
          utrVerifiedAt: now,
          paymentScreenshot: safeScreenshot,
          paymentScreenshotStatus: safeScreenshot ? 'ai_verified' : undefined,
          paymentScreenshotNote: safeScreenshot
            ? 'Verified by Gemini Vision OCR & duplicate UTR check.'
            : undefined,
          updatedAt: now,
        })
      );

      return { ok: true };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, utrPath);
  }
}

export async function saveTeamRosterInFirestore(agents: TeamAgent[]): Promise<void> {
  const path = `${SETTINGS_COL}/${ROSTER_DOC_ID}`;
  try {
    const usedPins: string[] = [];
    const cleaned = agents.slice(0, 50).map((a) => {
      let pin = (a.loginPin || '').replace(/\D/g, '');
      if (pin.length !== 4 || pin === '8005' || usedPins.includes(pin)) {
        pin = generateUniqueAgentPin(usedPins);
      }
      usedPins.push(pin);
      return stripUndefined({
        id: a.id.slice(0, 40),
        name: a.name.trim().slice(0, 100),
        phone: a.phone.trim().slice(0, 20),
        specialty: a.specialty?.trim().slice(0, 100),
        loginPin: pin,
        pendingCommissionDue: Math.max(
          0,
          Math.round(Number(a.pendingCommissionDue || 0))
        ),
        defaultCommissionPercent:
          typeof a.defaultCommissionPercent === 'number'
            ? Math.max(0, Math.min(100, a.defaultCommissionPercent))
            : undefined,
        unlockedAt: a.unlockedAt,
      });
    });
    await setDoc(doc(db, SETTINGS_COL, ROSTER_DOC_ID), {
      agents: cleaned,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToPartnerApplications(
  onData: (apps: PartnerApplication[]) => void,
  onError: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, PARTNER_APPS_COL),
    orderBy('createdAt', 'desc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((snap) => ({
        ...(snap.data() as PartnerApplication),
        id: (snap.data().id as string) || snap.id,
      }));
      onData(list);
    },
    (error) => {
      console.error('Firestore partner applications listener error:', error);
      onError(error);
    }
  );
}

export async function createPartnerApplicationInFirestore(
  app: PartnerApplication
): Promise<void> {
  const path = `${PARTNER_APPS_COL}/${app.id}`;
  const safeKycSelfie =
    app.kycSelfie && app.kycSelfie.length <= MAX_SCREENSHOT_DATA_URL_LENGTH
      ? app.kycSelfie
      : undefined;
  const safeAadhaarPhoto =
    app.aadhaarPhoto && app.aadhaarPhoto.length <= MAX_SCREENSHOT_DATA_URL_LENGTH
      ? app.aadhaarPhoto
      : undefined;
  try {
    await setDoc(
      doc(db, PARTNER_APPS_COL, app.id),
      stripUndefined({
        id: app.id.slice(0, 50),
        fullName: app.fullName.trim().slice(0, 120),
        phone: app.phone.trim().slice(0, 20),
        area: app.area.trim().slice(0, 160),
        experience: app.experience,
        aadhaarAvailable: Boolean(app.aadhaarAvailable),
        kycSelfie: safeKycSelfie,
        kycSelfieStatus: safeKycSelfie ? app.kycSelfieStatus : undefined,
        kycSelfieNote: safeKycSelfie ? app.kycSelfieNote?.slice(0, 240) : undefined,
        aadhaarPhoto: safeAadhaarPhoto,
        aadhaarPhotoStatus: safeAadhaarPhoto ? app.aadhaarPhotoStatus : undefined,
        aadhaarPhotoNote: safeAadhaarPhoto ? app.aadhaarPhotoNote?.slice(0, 240) : undefined,
        status: 'pending',
        createdAt: app.createdAt || new Date().toISOString(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function verifyPartnerKycByBossInFirestore(
  app: PartnerApplication
): Promise<void> {
  const path = `${PARTNER_APPS_COL}/${app.id}`;
  try {
    await updateDoc(
      doc(db, PARTNER_APPS_COL, app.id),
      stripUndefined({
        status: app.status,
        kycVerifiedByBoss: true,
        kycSelfieStatus: app.kycSelfie ? 'boss_verified' : app.kycSelfieStatus,
        kycSelfieNote: app.kycSelfie
          ? 'KYC selfie verified manually by Boss (Hardik Patidar).'
          : app.kycSelfieNote,
        aadhaarPhotoStatus: app.aadhaarPhoto ? 'boss_verified' : app.aadhaarPhotoStatus,
        aadhaarPhotoNote: app.aadhaarPhoto
          ? 'Aadhaar card verified manually by Boss (Hardik Patidar).'
          : app.aadhaarPhotoNote,
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Atomically approves a cleaning partner application and adds them to the
 * active agent team roster with a unique 4-digit Personal Agent PIN and
 * default 25% company commission.
 */
export async function approvePartnerApplicationInFirestore(
  app: PartnerApplication,
  defaultCommissionPercent = 25
): Promise<TeamAgent> {
  const appRef = doc(db, PARTNER_APPS_COL, app.id);
  const rosterRef = doc(db, SETTINGS_COL, ROSTER_DOC_ID);
  const now = new Date().toISOString();
  const cleanPhone = app.phone.replace(/\D/g, '').slice(-10);

  try {
    return await runTransaction(db, async (tx) => {
      const rosterSnap = await tx.get(rosterRef);
      const currentList: TeamAgent[] =
        rosterSnap.exists() && Array.isArray(rosterSnap.data()?.agents)
          ? (rosterSnap.data().agents as TeamAgent[])
          : [];

      const existingIdx = currentList.findIndex(
        (a) => (a.phone || '').replace(/\D/g, '').slice(-10) === cleanPhone && cleanPhone.length === 10
      );

      const existingPin =
        existingIdx >= 0 && currentList[existingIdx].loginPin
          ? currentList[existingIdx].loginPin
          : undefined;
      const assignedPin =
        existingPin && existingPin.length === 4 && existingPin !== '8005'
          ? existingPin
          : generateUniqueAgentPin(currentList.map((a) => a.loginPin));

      const newAgent: TeamAgent = {
        id: `ag-${app.id.slice(-8)}`,
        name: app.fullName.trim().slice(0, 100),
        phone: cleanPhone || app.phone.trim().slice(0, 20),
        specialty: `${app.experience} · ${app.area}`.slice(0, 100),
        loginPin: assignedPin,
        pendingCommissionDue: 0,
        defaultCommissionPercent,
      };

      let resultAgent = newAgent;
      let nextRoster: TeamAgent[];
      if (existingIdx >= 0) {
        resultAgent = {
          ...currentList[existingIdx],
          name: newAgent.name,
          specialty: newAgent.specialty,
          loginPin: assignedPin,
          defaultCommissionPercent,
        };
        nextRoster = currentList.map((a, idx) =>
          idx === existingIdx ? stripUndefined({ ...resultAgent }) : stripUndefined({ ...a })
        ) as unknown as TeamAgent[];
      } else {
        nextRoster = [
          ...currentList.map((a) => stripUndefined({ ...a })),
          stripUndefined({ ...newAgent }),
        ].slice(0, 50) as unknown as TeamAgent[];
      }

      tx.set(rosterRef, { agents: nextRoster, updatedAt: now });
      tx.set(
        appRef,
        stripUndefined({
          id: app.id.slice(0, 50),
          fullName: app.fullName.trim().slice(0, 120),
          phone: cleanPhone || app.phone.trim().slice(0, 20),
          area: app.area.trim().slice(0, 160),
          experience: app.experience,
          aadhaarAvailable: Boolean(app.aadhaarAvailable),
          kycSelfie:
            app.kycSelfie && app.kycSelfie.length <= MAX_SCREENSHOT_DATA_URL_LENGTH
              ? app.kycSelfie
              : undefined,
          kycSelfieStatus: app.kycSelfieStatus,
          kycSelfieNote: app.kycSelfieNote?.slice(0, 240),
          aadhaarPhoto:
            app.aadhaarPhoto && app.aadhaarPhoto.length <= MAX_SCREENSHOT_DATA_URL_LENGTH
              ? app.aadhaarPhoto
              : undefined,
          aadhaarPhotoStatus: app.aadhaarPhotoStatus,
          aadhaarPhotoNote: app.aadhaarPhotoNote?.slice(0, 240),
          kycVerifiedByBoss: app.kycVerifiedByBoss,
          status: 'approved',
          commissionPercent: defaultCommissionPercent,
          createdAt: app.createdAt || now,
          approvedAt: now,
        })
      );
      return resultAgent;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${PARTNER_APPS_COL}/${app.id}`);
  }
}

export async function deletePartnerApplicationInFirestore(appId: string): Promise<void> {
  const path = `${PARTNER_APPS_COL}/${appId}`;
  try {
    await deleteDoc(doc(db, PARTNER_APPS_COL, appId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCustomerProfileInFirestore(session: {
  phone: string;
  name?: string;
  verifiedAt: string;
}): Promise<void> {
  const cleanPhone = session.phone.replace(/\D/g, '').slice(-10);
  if (cleanPhone.length !== 10) return;
  try {
    const now = new Date().toISOString();
    await setDoc(
      doc(db, 'customers', cleanPhone),
      stripUndefined({
        phone: cleanPhone,
        name: session.name?.trim().slice(0, 120),
        verifiedAt: session.verifiedAt || now,
        lastLoginAt: now,
      }),
      { merge: true }
    );
  } catch {
    // Non-blocking: localStorage keeps customer logged in even if offline or before rules publish
  }
}
