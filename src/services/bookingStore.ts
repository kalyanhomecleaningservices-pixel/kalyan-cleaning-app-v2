import type {
  Booking,
  BookingStage,
  CleaningChecklist,
  CustomerSession,
  PartnerApplication,
  TeamAgent,
  Testimonial,
} from '../types';
import { INITIAL_TESTIMONIALS } from '../data/services';
import { generateStartOtp, getTodayISO, normalizeIndianPhone } from '../utils/helpers';

export const STORAGE_KEYS = {
  bookings: 'kalyan_cleaning_bookings_v1',
  reviews: 'kalyan_cleaning_reviews_v1',
  agents: 'kalyan_team_agents_v1',
  partnerApplications: 'kalyan_partner_applications_v1',
  activeAgentId: 'kalyan_active_agent_id_v1',
  customerAuth: 'kalyan_customer_auth_v1',
  receiptSeq: 'kalyan_receipt_seq_v1',
  zeroDummyPurged: 'kalyan_zero_dummy_v1',
} as const;

export const DEFAULT_CHECKLIST: CleaningChecklist = {
  livingRoom: false,
  kitchen: false,
  bathroom: false,
  freeSofa: false,
};

/**
 * Zero dummy data: active agents are strictly real records added or approved
 * by Boss (PIN: 8005) and synced from Firebase Firestore.
 */
export const DEFAULT_TEAM_AGENTS: TeamAgent[] = [];

/**
 * Optional Firebase Realtime Database URL for instant multi-phone live sync.
 * Set VITE_FIREBASE_RTDB_URL in .env (e.g. "https://your-app-default-rtdb.firebaseio.com")
 * to automatically mirror bookings & agents to Firebase RTDB via REST.
 */
const FIREBASE_RTDB_URL = (
  import.meta.env.VITE_FIREBASE_RTDB_URL as string | undefined
)?.replace(/\/+$/, '');

export function isLiveSyncConfigured(): boolean {
  return Boolean(FIREBASE_RTDB_URL);
}

export function normalizeBooking(raw: Partial<Booking> & { stage?: string }): Booking {
  let stage: BookingStage = 'booked';
  if (
    raw.stage === 'booked' ||
    raw.stage === 'assigned' ||
    raw.stage === 'in_progress' ||
    raw.stage === 'completed_unpaid' ||
    raw.stage === 'paid' ||
    raw.stage === 'cancelled'
  ) {
    stage = raw.stage;
  } else if (raw.stage === 'pending') {
    stage = 'booked';
  }

  return {
    id: raw.id || `KH-${Date.now().toString().slice(-6)}`,
    customerName: raw.customerName || 'Customer',
    phone: raw.phone || '8005734896',
    address: raw.address || 'Ahmedabad',
    service: raw.service || '2 BHK Full Home Deep Cleaning',
    preferredDate: raw.preferredDate || getTodayISO(),
    timeSlot: raw.timeSlot || '11:00 AM',
    startOtp: raw.startOtp || generateStartOtp(),
    createdAt: raw.createdAt || new Date().toISOString(),
    stage,
    agentName: raw.agentName,
    agentPhone: raw.agentPhone,
    commissionPercent: raw.commissionPercent ?? 20,
    assignedAt: raw.assignedAt,
    acceptedAt: raw.acceptedAt,
    broadcastedAt: raw.broadcastedAt,
    startedAt: raw.startedAt,
    checkinSelfie: raw.checkinSelfie,
    checkinLat: typeof raw.checkinLat === 'number' ? raw.checkinLat : undefined,
    checkinLng: typeof raw.checkinLng === 'number' ? raw.checkinLng : undefined,
    checkinAccuracy: typeof raw.checkinAccuracy === 'number' ? raw.checkinAccuracy : undefined,
    checkinAt: raw.checkinAt,
    checkinFaceVerified: Boolean(raw.checkinFaceVerified),
    checkinVerificationStatus: raw.checkinVerificationStatus,
    checkinFaceNote: raw.checkinFaceNote,
    checklist: {
      livingRoom: Boolean(raw.checklist?.livingRoom),
      kitchen: Boolean(raw.checklist?.kitchen),
      bathroom: Boolean(raw.checklist?.bathroom),
      freeSofa: Boolean(raw.checklist?.freeSofa),
    },
    afterPhoto: raw.afterPhoto,
    completedAt: raw.completedAt,
    paidAmount: raw.paidAmount,
    paidAt: raw.paidAt,
    paymentMethod: raw.paymentMethod === 'cash' ? 'cash' : raw.paymentMethod === 'upi' ? 'upi' : undefined,
    paymentScreenshot: raw.paymentScreenshot,
    paymentScreenshotStatus: raw.paymentScreenshotStatus,
    paymentScreenshotNote: raw.paymentScreenshotNote,
    receiptNo: raw.receiptNo,
    utrNumber: raw.utrNumber,
    utrAmount: raw.utrAmount,
    utrPaymentDate: raw.utrPaymentDate,
    utrRecipient: raw.utrRecipient,
    utrVerifiedAt: raw.utrVerifiedAt,
    rescheduledAt: raw.rescheduledAt,
    cancelledAt: raw.cancelledAt,
    promoNote: raw.promoNote,
    review: raw.review,
  };
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadLocalBookings(): Booking[] {
  const rawList = readJson<Array<Partial<Booking> & { stage?: string; isDemo?: boolean }>>(
    STORAGE_KEYS.bookings,
    []
  );
  // Filter out any legacy demo booking records permanently
  return rawList
    .filter((b) => b.id !== 'KH-104289' && !b.isDemo)
    .map(normalizeBooking);
}

export function saveLocalBookings(bookings: Booking[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEYS.bookings, JSON.stringify(bookings));
    return true;
  } catch {
    return false;
  }
}

export function loadLocalAgents(): TeamAgent[] {
  const stored = readJson<TeamAgent[]>(STORAGE_KEYS.agents, []);
  const legacySampleIds = new Set(['ag-1', 'ag-2', 'ag-3', 'ag-4', 'ag-5', 'ag-6']);
  const legacySamplePhones = new Set([
    '9825011101',
    '9825011102',
    '9825011103',
    '9825011104',
    '9825011105',
    '9825011106',
  ]);
  return Array.isArray(stored)
    ? stored.filter((a) => !legacySampleIds.has(a.id) && !legacySamplePhones.has((a.phone || '').replace(/\D/g, '').slice(-10)))
    : [];
}

export function saveLocalAgents(agents: TeamAgent[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.agents, JSON.stringify(agents));
  } catch {
    // Ignore non-critical storage error
  }
}

export function loadActiveAgentId(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.activeAgentId) || '';
  } catch {
    return '';
  }
}

export function saveActiveAgentId(agentId: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.activeAgentId, agentId);
  } catch {
    // Ignore non-critical storage error
  }
}

export function loadCustomerSession(): CustomerSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.customerAuth);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CustomerSession>;
    const cleanPhone = normalizeIndianPhone(parsed.phone || '');
    if (cleanPhone.length !== 10) return null;
    return {
      phone: cleanPhone,
      name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim() : undefined,
      verifiedAt: parsed.verifiedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveCustomerSession(session: CustomerSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(STORAGE_KEYS.customerAuth);
      return;
    }
    const cleanPhone = normalizeIndianPhone(session.phone);
    if (cleanPhone.length !== 10) return;
    localStorage.setItem(
      STORAGE_KEYS.customerAuth,
      JSON.stringify({
        phone: cleanPhone,
        name: session.name?.trim() || undefined,
        verifiedAt: session.verifiedAt || new Date().toISOString(),
      })
    );
  } catch {
    // Ignore non-critical storage error
  }
}

export function loadLocalTestimonials(): Testimonial[] {
  return readJson<Testimonial[]>(STORAGE_KEYS.reviews, INITIAL_TESTIMONIALS);
}

export function saveLocalTestimonials(testimonials: Testimonial[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.reviews, JSON.stringify(testimonials));
  } catch {
    // Ignore non-critical storage error
  }
}

export function loadLocalPartnerApplications(): PartnerApplication[] {
  return readJson<PartnerApplication[]>(STORAGE_KEYS.partnerApplications, []);
}

export function saveLocalPartnerApplications(apps: PartnerApplication[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.partnerApplications, JSON.stringify(apps));
  } catch {
    // Ignore non-critical storage error
  }
}

export function syncReceiptSeqFromRemote(remoteNextSeq: number): void {
  try {
    const stored = Number(localStorage.getItem(STORAGE_KEYS.receiptSeq)) || 1042;
    if (remoteNextSeq > stored) {
      localStorage.setItem(STORAGE_KEYS.receiptSeq, String(remoteNextSeq));
    }
  } catch {
    // Ignore storage error
  }
}

export function allocateNextReceiptNo(): { receiptNo: string; nextSeq: number } {
  let seq = 1042;
  try {
    const stored = Number(localStorage.getItem(STORAGE_KEYS.receiptSeq));
    if (!Number.isNaN(stored) && stored >= 1042) {
      seq = stored;
    }
    localStorage.setItem(STORAGE_KEYS.receiptSeq, String(seq + 1));
  } catch {
    seq = 1042;
  }
  return { receiptNo: `#KHCS-${seq}`, nextSeq: seq + 1 };
}

export function getNextReceiptNo(): string {
  return allocateNextReceiptNo().receiptNo;
}

/**
 * Push bookings to Firebase Realtime Database if VITE_FIREBASE_RTDB_URL is set.
 * Safe no-op in local-only mode so zero errors appear without backend setup.
 */
export async function syncBookingsToRemote(bookings: Booking[]): Promise<void> {
  if (!FIREBASE_RTDB_URL) return;
  try {
    await fetch(`${FIREBASE_RTDB_URL}/bookings.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bookings),
    });
  } catch {
    // Fall back silently to local state when offline
  }
}

/**
 * Fetch latest bookings from Firebase Realtime Database if VITE_FIREBASE_RTDB_URL is set.
 */
export async function fetchBookingsFromRemote(): Promise<Booking[] | null> {
  if (!FIREBASE_RTDB_URL) return null;
  try {
    const res = await fetch(`${FIREBASE_RTDB_URL}/bookings.json`);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data) return [];
    const list = Array.isArray(data)
      ? (data.filter(Boolean) as Array<Partial<Booking> & { stage?: string }>)
      : (Object.values(data) as Array<Partial<Booking> & { stage?: string }>);
    return list.map(normalizeBooking);
  } catch {
    return null;
  }
}

/**
 * Subscribe to cross-tab updates immediately on this device (and remote polls when RTDB is configured).
 */
export function subscribeBookingsSync(
  onBookingsUpdate: (bookings: Booking[]) => void,
  onAgentsUpdate: (agents: TeamAgent[]) => void
): () => void {
  const handleStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEYS.bookings && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue) as Array<Partial<Booking> & { stage?: string }>;
        onBookingsUpdate(parsed.map(normalizeBooking));
      } catch {
        // Ignore invalid storage JSON
      }
    }
    if (e.key === STORAGE_KEYS.agents && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue) as TeamAgent[];
        if (Array.isArray(parsed)) onAgentsUpdate(parsed);
      } catch {
        // Ignore invalid storage JSON
      }
    }
  };

  window.addEventListener('storage', handleStorage);

  let intervalId: number | undefined;
  if (FIREBASE_RTDB_URL) {
    intervalId = window.setInterval(async () => {
      const remote = await fetchBookingsFromRemote();
      if (remote) {
        saveLocalBookings(remote);
        onBookingsUpdate(remote);
      }
    }, 8000);
  }

  return () => {
    window.removeEventListener('storage', handleStorage);
    if (intervalId !== undefined) window.clearInterval(intervalId);
  };
}
