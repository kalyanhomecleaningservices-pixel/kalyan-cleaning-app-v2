export type TabId = 'home' | 'packages' | 'book' | 'bookings';

export type BookingStage =
  | 'booked'
  | 'assigned'
  | 'in_progress'
  | 'completed_unpaid'
  | 'paid'
  | 'cancelled';

export type RoleView = 'customer' | 'agent' | 'boss';

export type StaffAuthRole = 'none' | 'agent' | 'boss';

export interface CustomerSession {
  phone: string;
  name?: string;
  verifiedAt: string;
}

export interface TeamAgent {
  id: string;
  name: string;
  phone: string;
  specialty?: string;
  loginPin?: string;
  pendingCommissionDue?: number;
  defaultCommissionPercent?: number;
  unlockedAt?: string;
}

export type PartnerExperience = 'Fresher' | '1-2 Years' | '3+ Years';

export type VerificationStatus = 'ai_verified' | 'pending_boss_review' | 'boss_verified';

export interface PartnerApplication {
  id: string;
  fullName: string;
  phone: string;
  area: string;
  experience: PartnerExperience;
  aadhaarAvailable: boolean;
  kycSelfie?: string;
  kycSelfieStatus?: VerificationStatus;
  kycSelfieNote?: string;
  aadhaarPhoto?: string;
  aadhaarPhotoStatus?: VerificationStatus;
  aadhaarPhotoNote?: string;
  kycVerifiedByBoss?: boolean;
  status: 'pending' | 'approved' | 'rejected';
  commissionPercent?: number;
  createdAt: string;
  approvedAt?: string;
}

export interface CleaningChecklist {
  livingRoom: boolean;
  kitchen: boolean;
  bathroom: boolean;
  freeSofa: boolean;
}

export interface CustomerReview {
  rating: number;
  comment: string;
  submittedAt: string;
}

export interface Booking {
  id: string;
  customerName: string;
  phone: string;
  address: string;
  service: string;
  preferredDate: string;
  timeSlot: string;
  startOtp: string;
  createdAt: string;
  stage: BookingStage;
  agentName?: string;
  agentPhone?: string;
  commissionPercent?: number;
  assignedAt?: string;
  acceptedAt?: string;
  broadcastedAt?: string;
  startedAt?: string;
  checkinSelfie?: string;
  checkinLat?: number;
  checkinLng?: number;
  checkinAccuracy?: number;
  checkinAt?: string;
  checkinFaceVerified?: boolean;
  checkinVerificationStatus?: VerificationStatus;
  checkinFaceNote?: string;
  checklist: CleaningChecklist;
  afterPhoto?: string;
  completedAt?: string;
  paidAmount?: string;
  paidAt?: string;
  paymentMethod?: 'upi' | 'cash';
  paymentScreenshot?: string;
  paymentScreenshotStatus?: VerificationStatus;
  paymentScreenshotNote?: string;
  receiptNo?: string;
  utrNumber?: string;
  utrAmount?: number;
  utrPaymentDate?: string;
  utrRecipient?: string;
  utrVerifiedAt?: string;
  rescheduledAt?: string;
  cancelledAt?: string;
  promoNote?: string;
  review?: CustomerReview;
}

export interface PackageItem {
  id: string;
  name: string;
  priceLabel: string;
  baseAmount?: number;
  subtitle: string;
  category: 'full_home' | 'addon';
  highlight?: string;
  tag?: string;
}

export interface BeforeAfterItem {
  id: string;
  title: string;
  location: string;
  duration: string;
  beforeImage: string;
  afterImage: string;
  summary: string;
}

export interface Testimonial {
  id: string;
  name: string;
  area: string;
  service: string;
  rating: number;
  date: string;
  comment: string;
}
