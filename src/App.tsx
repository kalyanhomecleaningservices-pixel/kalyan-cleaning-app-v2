/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Home,
  LayoutGrid,
  Lock,
  LockOpen,
  MessageCircle,
  ShieldAlert,
  Star,
  User,
  UserCheck,
} from 'lucide-react';
import { BUSINESS } from './data/services';
import { INITIAL_TESTIMONIALS } from './data/services';
import {
  isPermissionDeniedError,
  isQuotaExceededError,
  testFirestoreConnection,
} from './lib/firebase';
import {
  DEFAULT_CHECKLIST,
  allocateNextReceiptNo,
  loadActiveAgentId,
  loadCustomerSession,
  loadLocalAgents,
  loadLocalBookings,
  loadLocalPartnerApplications,
  loadLocalTestimonials,
  saveActiveAgentId,
  saveCustomerSession,
  saveLocalAgents,
  saveLocalBookings,
  saveLocalPartnerApplications,
  saveLocalTestimonials,
  syncReceiptSeqFromRemote,
} from './services/bookingStore';
import {
  acceptJobAtomic,
  approvePartnerApplicationInFirestore,
  assignAgentInFirestore,
  cancelBookingInFirestore,
  completeJobWithPhotoInFirestore,
  confirmPaymentInFirestore,
  createBookingInFirestore,
  createPartnerApplicationInFirestore,
  deleteBookingInFirestore,
  deletePartnerApplicationInFirestore,
  releaseJobToPoolInFirestore,
  rescheduleBookingInFirestore,
  saveCustomerProfileInFirestore,
  saveOnSiteCheckinInFirestore,
  saveTeamRosterInFirestore,
  submitReviewInFirestore,
  subscribeToBookings,
  verifyCheckinByBossInFirestore,
  verifyPartnerKycByBossInFirestore,
  verifyPaymentScreenshotByBossInFirestore,
  subscribeToPartnerApplications,
  subscribeToReceiptCounter,
  subscribeToSingleBooking,
  subscribeToTeamRoster,
  subscribeToTestimonials,
  toggleChecklistInFirestore,
  unlockAgentCommissionInFirestore,
  updateCommissionInFirestore,
  verifyStartOtpInFirestore,
} from './services/firestoreSync';
import type {
  Booking,
  CleaningChecklist,
  CustomerReview,
  CustomerSession,
  PartnerApplication,
  RoleView,
  StaffAuthRole,
  TabId,
  TeamAgent,
  Testimonial,
} from './types';
import {
  buildJobAcceptedBossWhatsAppUrl,
  buildReceiptWhatsAppUrl,
  formatDateDisplay,
  getTodayISO,
  openExternalLink,
} from './utils/helpers';
import { HomeTab } from './components/HomeTab';
import { PackagesTab } from './components/PackagesTab';
import { BookNowTab } from './components/BookNowTab';
import { BookingsContactTab } from './components/BookingsContactTab';
import { AcceptJobModal } from './components/AcceptJobModal';
import { BossPinModal } from './components/BossPinModal';
import { CustomerLoginModal } from './components/CustomerLoginModal';
import { CustomerWelcomeLogin } from './components/CustomerWelcomeLogin';
import { OfficialReceiptCard } from './components/OfficialReceiptCard';
import { SOSModal } from './components/SOSSafetyCard';
import {
  startOrderRingtone,
  stopOrderRingtone,
  unlockAudioContext,
} from './utils/ringtone';
import { NewOrderAlertOverlay } from './components/NewOrderAlertOverlay';
import type { OnSiteCheckinPayload } from './components/OnSiteCheckinPanel';
import { PartnerApplicationModal } from './components/PartnerApplicationModal';
import { OfflineBanner, PWAInstallButton } from './components/PWAControls';
import { SafeImage } from './components/SafeImage';

function readSharedReceiptFromUrl(): Booking | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  if (params.get('view') !== 'receipt') return null;

  const amount = (params.get('amount') || '0').replace(/[^\d.]/g, '') || '0';
  const receiptId = params.get('id') || '#KHCS-1042';
  return {
    id: receiptId,
    receiptNo: receiptId.startsWith('#') ? receiptId : `#${receiptId}`,
    customerName: params.get('name') || 'Valued Customer',
    phone: params.get('phone') || '8005734896',
    service: params.get('service') || 'Home Deep Cleaning',
    paidAmount: amount,
    paidAt: params.get('date') || getTodayISO(),
    preferredDate: params.get('date') || getTodayISO(),
    timeSlot: params.get('slot') || '—',
    agentName: params.get('agent') || `${BUSINESS.proprietor} Team`,
    address: params.get('address') || 'Ahmedabad, Gujarat',
    utrNumber: params.get('utr') || undefined,
    startOtp: '',
    createdAt: new Date().toISOString(),
    stage: 'paid',
    checklist: { ...DEFAULT_CHECKLIST },
  };
}

function readSharedAcceptJobFromUrl(): Booking | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  if (params.get('view') !== 'accept-job') return null;

  const jobId = params.get('id') || `KH-${Date.now().toString().slice(-6)}`;
  return {
    id: jobId,
    customerName: params.get('customer') || 'Ahmedabad Customer',
    phone: params.get('phone') || '8005734896',
    service: params.get('service') || 'Home Deep Cleaning',
    address: params.get('address') || 'Ahmedabad, Gujarat',
    preferredDate: params.get('date') || getTodayISO(),
    timeSlot: params.get('slot') || '11:00 AM',
    startOtp: '',
    createdAt: new Date().toISOString(),
    stage: 'booked',
    commissionPercent: 20,
    checklist: { ...DEFAULT_CHECKLIST },
  };
}

export default function App() {
  const [sharedReceipt, setSharedReceipt] = useState<Booking | null>(
    readSharedReceiptFromUrl
  );
  const [sharedAcceptJob, setSharedAcceptJob] = useState<Booking | null>(
    readSharedAcceptJobFromUrl
  );
  const [sharedAcceptedBy, setSharedAcceptedBy] = useState<string | null>(null);
  const [showSharedAcceptModal, setShowSharedAcceptModal] = useState(false);

  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [preselectedService, setPreselectedService] = useState<string>('');
  const [preselectedPromoNote, setPreselectedPromoNote] = useState<string>('');
  const [bookings, setBookings] = useState<Booking[]>(loadLocalBookings);
  const [agents, setAgents] = useState<TeamAgent[]>(loadLocalAgents);
  const [testimonials, setTestimonials] = useState<Testimonial[]>(
    loadLocalTestimonials
  );
  const [partnerApplications, setPartnerApplications] = useState<PartnerApplication[]>(
    loadLocalPartnerApplications
  );
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Dual PIN auth (defaults strictly to locked Customer View)
  const [authRole, setAuthRole] = useState<StaffAuthRole>('none');
  const [roleView, setRoleView] = useState<RoleView>('customer');
  const [activeAgentId, setActiveAgentId] = useState<string>(loadActiveAgentId);
  const [showPinModal, setShowPinModal] = useState(false);
  const [showSosModal, setShowSosModal] = useState(false);
  const [showPartnerModal, setShowPartnerModal] = useState(false);

  // Optional Customer Mobile Number Login (saved in localStorage + Firestore)
  const [customerSession, setCustomerSession] = useState<CustomerSession | null>(
    loadCustomerSession
  );
  const [showCustomerLoginModal, setShowCustomerLoginModal] = useState(false);
  const [welcomeDismissed, setWelcomeDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('kalyan_welcome_skipped_v1') === '1';
    } catch {
      return false;
    }
  });

  // Live New Order Ringtone Alert & Flashing Popup (Boss & Field Agents only)
  const [alertBooking, setAlertBooking] = useState<Booking | null>(null);
  const [isTestAlert, setIsTestAlert] = useState(false);
  const [alertAcceptTarget, setAlertAcceptTarget] = useState<Booking | null>(null);
  const [acceptedBanner, setAcceptedBanner] = useState<string | null>(null);

  const authRoleRef = useRef<StaffAuthRole>('none');
  const roleViewRef = useRef<RoleView>('customer');
  const activeAgentLockedRef = useRef(false);
  const prevStageMapRef = useRef<Map<string, Booking['stage']> | null>(null);
  const alertBookingRef = useRef<Booking | null>(null);
  const isTestAlertRef = useRef(false);
  const acceptedBannerTimerRef = useRef<number | null>(null);

  const activeAgentObj = agents.find((a) => a.id === activeAgentId) || agents[0];
  const isCurrentAgentLocked =
    (authRole === 'agent' || roleView === 'agent') &&
    Math.max(0, Math.round(Number(activeAgentObj?.pendingCommissionDue || 0))) > 0;

  useEffect(() => {
    authRoleRef.current = authRole;
    roleViewRef.current = roleView;
  }, [authRole, roleView]);

  useEffect(() => {
    saveActiveAgentId(activeAgentId);
  }, [activeAgentId]);

  useEffect(() => {
    activeAgentLockedRef.current = isCurrentAgentLocked;
    // Immediately mute ringtone & close new-order popup if this agent's account is locked
    if (isCurrentAgentLocked && !isTestAlertRef.current) {
      stopOrderRingtone();
      setAlertBooking(null);
    }
  }, [isCurrentAgentLocked]);

  useEffect(() => {
    alertBookingRef.current = alertBooking;
    isTestAlertRef.current = isTestAlert;
  }, [alertBooking, isTestAlert]);

  // Unlock Web Audio API on the first tap so remote order alerts ring immediately
  useEffect(() => {
    const unlock = () => unlockAudioContext();
    window.addEventListener('pointerdown', unlock, { passive: true, once: true });
    window.addEventListener('keydown', unlock, { passive: true, once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      stopOrderRingtone();
      if (acceptedBannerTimerRef.current !== null) {
        window.clearTimeout(acceptedBannerTimerRef.current);
      }
    };
  }, []);

  const showAcceptedBanner = (agentName: string) => {
    setAcceptedBanner(`Order Accepted by ${agentName}`);
    if (acceptedBannerTimerRef.current !== null) {
      window.clearTimeout(acceptedBannerTimerRef.current);
    }
    acceptedBannerTimerRef.current = window.setTimeout(() => {
      setAcceptedBanner(null);
      acceptedBannerTimerRef.current = null;
    }, 6500);
  };

  const reportFirestoreFailure = (error: unknown) => {
    if (isPermissionDeniedError(error)) {
      setSyncError(
        'Firestore security rules blocked this action. Please publish the rules from firestore.rules in your Firebase Console.'
      );
      return;
    }
    if (isQuotaExceededError(error)) {
      setSyncError(
        'Daily Firebase Firestore quota exceeded. Quota resets at midnight Pacific.'
      );
      return;
    }
    setSyncError(
      error instanceof Error && error.message
        ? error.message
        : 'Could not sync changes to Firebase Firestore. Please check your connection.'
    );
  };

  const clearUrlParams = () => {
    if (typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  // Cache state locally for instant offline PWA reloads (no echo writes to Firestore)
  useEffect(() => {
    const ok = saveLocalBookings(bookings);
    setStorageWarning(
      ok
        ? null
        : 'Device storage is nearly full. Delete older booking photos to save new ones.'
    );
  }, [bookings]);

  useEffect(() => {
    saveLocalAgents(agents);
  }, [agents]);

  useEffect(() => {
    saveLocalTestimonials(testimonials);
  }, [testimonials]);

  useEffect(() => {
    saveLocalPartnerApplications(partnerApplications);
  }, [partnerApplications]);

  // Startup Firestore connectivity check + real-time multi-device listeners
  useEffect(() => {
    let active = true;
    void testFirestoreConnection().then((res) => {
      if (!active) return;
      if (!res.ok && res.errorMessage) {
        setSyncError(res.errorMessage);
      }
    });

    const unsubBookings = subscribeToBookings(
      (remoteBookings) => {
        setSyncError(null);
        const prevMap = prevStageMapRef.current;
        const staffActive =
          authRoleRef.current === 'boss' || authRoleRef.current === 'agent';

        if (prevMap !== null && staffActive) {
          // 1) Detect any booking that was accepted by an agent -> stop ringtone across all devices
          const currentAlert = alertBookingRef.current;
          for (const b of remoteBookings) {
            const prevStage = prevMap.get(b.id);
            if (prevStage === 'booked' && b.stage !== 'booked') {
              if (currentAlert && !isTestAlertRef.current && currentAlert.id === b.id) {
                stopOrderRingtone();
                setAlertBooking(null);
                setIsTestAlert(false);
              }
              if (b.stage !== 'cancelled') {
                const acceptedBy = b.agentName || 'Field Agent';
                showAcceptedBanner(acceptedBy);
              }
            }
          }

          // 2) Detect any brand-new booking arriving in 'booked' pool -> ring & flash popup
          // Automatically muted when active Field Agent is locked due to pending cash commission
          const brandNewBooked = remoteBookings.find(
            (b) => b.stage === 'booked' && !prevMap.has(b.id)
          );
          if (brandNewBooked && !activeAgentLockedRef.current) {
            setIsTestAlert(false);
            setAlertBooking(brandNewBooked);
            startOrderRingtone();
          }
        }

        const nextMap = new Map<string, Booking['stage']>();
        for (const b of remoteBookings) {
          nextMap.set(b.id, b.stage);
        }
        prevStageMapRef.current = nextMap;
        setBookings(remoteBookings);
      },
      (err) => reportFirestoreFailure(err)
    );

    const unsubRoster = subscribeToTeamRoster(
      (remoteAgents) => setAgents(remoteAgents),
      (err) => reportFirestoreFailure(err)
    );

    const unsubTestimonials = subscribeToTestimonials(
      (remoteReviews) => {
        if (remoteReviews.length === 0) return;
        const remoteIds = new Set(remoteReviews.map((r) => r.id));
        const merged = [
          ...remoteReviews,
          ...INITIAL_TESTIMONIALS.filter((t) => !remoteIds.has(t.id)),
        ];
        setTestimonials(merged);
      },
      () => {
        // Non-critical testimonial listener error; keep built-in reviews visible
      }
    );

    const unsubCounter = subscribeToReceiptCounter((remoteNextSeq) => {
      syncReceiptSeqFromRemote(remoteNextSeq);
    });

    const unsubPartnerApps = subscribeToPartnerApplications(
      (remoteApps) => setPartnerApplications(remoteApps),
      () => {
        // Non-critical listener error if rules haven't been published yet
      }
    );

    return () => {
      active = false;
      unsubBookings();
      unsubRoster();
      unsubTestimonials();
      unsubCounter();
      unsubPartnerApps();
    };
  }, []);

  // Real-time lock listener for standalone WhatsApp broadcast links (?view=accept-job&id=...)
  const sharedJobId = sharedAcceptJob?.id || null;
  useEffect(() => {
    if (!sharedJobId) return;
    return subscribeToSingleBooking(
      sharedJobId,
      (remoteDoc) => {
        if (!remoteDoc) return;
        if (remoteDoc.stage !== 'booked') {
          setSharedAcceptedBy(remoteDoc.agentName || 'Another Agent');
        } else {
          setSharedAcceptedBy(null);
        }
        setSharedAcceptJob((prev) =>
          prev && prev.id === remoteDoc.id ? { ...prev, ...remoteDoc, startOtp: '' } : prev
        );
      },
      (err) => reportFirestoreFailure(err)
    );
  }, [sharedJobId]);

  const handleNavigate = (tab: TabId) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickBook = (serviceName: string) => {
    setPreselectedService(serviceName);
    handleNavigate('book');
  };

  const handleClaimNewYearOffer = () => {
    setPreselectedService('2 BHK Full Home Deep Cleaning');
    setPreselectedPromoNote('NEWYEAR2027 Offer Applied');
    handleNavigate('book');
  };

  const handleUnlockStaff = (
    role: Exclude<StaffAuthRole, 'none'>,
    agent?: TeamAgent
  ) => {
    unlockAudioContext();
    setAuthRole(role);
    setRoleView(role);
    if (role === 'agent' && agent) {
      setActiveAgentId(agent.id);
    }
    setWelcomeDismissed(true);
    try {
      sessionStorage.setItem('kalyan_welcome_skipped_v1', '1');
    } catch {
      // Ignore storage restriction
    }
    handleNavigate('bookings');
  };

  const handleLockStaff = () => {
    stopOrderRingtone();
    setAlertBooking(null);
    setIsTestAlert(false);
    setAuthRole('none');
    setRoleView('customer');
  };

  const handleTestRingtone = () => {
    unlockAudioContext();
    const preview: Booking =
      bookings.find((b) => b.stage === 'booked') || {
        id: 'TEST-SOUND',
        customerName: 'Sound Check',
        phone: '',
        address: 'Ahmedabad (Ringtone Preview Only)',
        service: 'New Cleaning Order Alert Sound Check',
        preferredDate: getTodayISO(),
        timeSlot: 'Now',
        startOtp: '',
        createdAt: new Date().toISOString(),
        stage: 'booked',
        checklist: { ...DEFAULT_CHECKLIST },
      };
    setIsTestAlert(true);
    setAlertBooking(preview);
    startOrderRingtone();
  };

  const handleMuteAlert = () => {
    stopOrderRingtone();
    setAlertBooking(null);
    setIsTestAlert(false);
  };

  const handleAcceptFromAlert = (target: Booking) => {
    stopOrderRingtone();
    const wasTest = isTestAlert;
    setAlertBooking(null);
    setIsTestAlert(false);
    if (!wasTest) {
      setAlertAcceptTarget(target);
    }
  };

  const handleSaveAgents = (updatedAgents: TeamAgent[]) => {
    setAgents(updatedAgents);
    void saveTeamRosterInFirestore(updatedAgents).catch((err) =>
      reportFirestoreFailure(err)
    );
  };

  const handleUnlockAgent = (agentId: string) => {
    const now = new Date().toISOString();
    setAgents((prev) =>
      prev.map((a) =>
        a.id === agentId
          ? { ...a, pendingCommissionDue: 0, unlockedAt: now }
          : a
      )
    );
    void unlockAgentCommissionInFirestore(agentId).catch((err) =>
      reportFirestoreFailure(err)
    );
  };

  const handleCreateBooking = (booking: Booking) => {
    const broadcasted: Booking = {
      ...booking,
      stage: 'booked',
      broadcastedAt: new Date().toISOString(),
    };
    setBookings((prev) =>
      prev.some((item) => item.id === broadcasted.id)
        ? prev
        : [broadcasted, ...prev]
    );
    void createBookingInFirestore(broadcasted).catch((err) =>
      reportFirestoreFailure(err)
    );
    // Remember customer name onto their logged-in mobile session automatically
    if (
      customerSession &&
      booking.customerName.trim() &&
      customerSession.phone === booking.phone &&
      !customerSession.name
    ) {
      const updatedSession: CustomerSession = {
        ...customerSession,
        name: booking.customerName.trim(),
      };
      setCustomerSession(updatedSession);
      saveCustomerSession(updatedSession);
      void saveCustomerProfileInFirestore(updatedSession);
    }
  };

  const handleCustomerLogin = (session: CustomerSession) => {
    setCustomerSession(session);
    saveCustomerSession(session);
    setWelcomeDismissed(true);
    try {
      sessionStorage.setItem('kalyan_welcome_skipped_v1', '1');
    } catch {
      // Ignore storage restriction
    }
    void saveCustomerProfileInFirestore(session);
  };

  const handleSkipWelcomeToPackages = () => {
    setWelcomeDismissed(true);
    try {
      sessionStorage.setItem('kalyan_welcome_skipped_v1', '1');
    } catch {
      // Ignore storage restriction
    }
    setActiveTab('packages');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCustomerLogout = () => {
    setCustomerSession(null);
    saveCustomerSession(null);
  };

  const handleAcceptJob = async (
    bookingId: string,
    agentName: string,
    agentPhone: string
  ): Promise<{
    ok: boolean;
    alreadyAcceptedBy?: string;
    lockedCommissionDue?: number;
    error?: string;
  }> => {
    try {
      const result = await acceptJobAtomic(
        bookingId,
        agentName,
        agentPhone,
        sharedAcceptJob && sharedAcceptJob.id === bookingId
          ? sharedAcceptJob
          : undefined
      );

      if (!result.ok) {
        if (result.lockedCommissionDue && result.lockedCommissionDue > 0) {
          return {
            ok: false,
            lockedCommissionDue: result.lockedCommissionDue,
            error: `🔒 ACCOUNT ON HOLD: You have ₹${result.lockedCommissionDue.toLocaleString('en-IN')} pending company commission.`,
          };
        }
        if (result.alreadyAcceptedBy && sharedAcceptJob?.id === bookingId) {
          setSharedAcceptedBy(result.alreadyAcceptedBy);
        }
        return {
          ok: false,
          alreadyAcceptedBy: result.alreadyAcceptedBy,
          error: result.alreadyAcceptedBy
            ? `This job was already accepted by ${result.alreadyAcceptedBy}.`
            : 'This booking is no longer available.',
        };
      }

      stopOrderRingtone();
      if (alertBookingRef.current?.id === bookingId && !isTestAlertRef.current) {
        setAlertBooking(null);
        setIsTestAlert(false);
      }

      const now = new Date().toISOString();
      setBookings((prev) => {
        const exists = prev.some((item) => item.id === bookingId);
        if (exists) {
          return prev.map((item) =>
            item.id === bookingId
              ? {
                  ...item,
                  stage: 'assigned',
                  agentName,
                  agentPhone,
                  acceptedAt: now,
                  assignedAt: now,
                }
              : item
          );
        }
        if (sharedAcceptJob && sharedAcceptJob.id === bookingId) {
          return [
            {
              ...sharedAcceptJob,
              stage: 'assigned',
              agentName,
              agentPhone,
              acceptedAt: now,
              assignedAt: now,
            },
            ...prev,
          ];
        }
        return prev;
      });

      if (sharedAcceptJob && sharedAcceptJob.id === bookingId) {
        setSharedAcceptedBy(agentName);
      }

      // Notify Boss immediately on WhatsApp once Firestore lock succeeds
      const bossAlertUrl = buildJobAcceptedBossWhatsAppUrl(bookingId, agentName);
      openExternalLink(bossAlertUrl);
      return { ok: true };
    } catch (err) {
      reportFirestoreFailure(err);
      return {
        ok: false,
        error: isPermissionDeniedError(err)
          ? 'Firestore rules blocked this action. Please publish firestore.rules in Firebase Console.'
          : 'Could not lock job in Firebase Firestore. Check your internet and try again.',
      };
    }
  };

  const handleAssignAgent = (
    bookingId: string,
    agentName: string,
    agentPhone: string,
    commissionPercent: number
  ) => {
    const now = new Date().toISOString();
    setBookings((prev) =>
      prev.map((item) =>
        item.id === bookingId
          ? {
              ...item,
              stage: 'assigned',
              agentName,
              agentPhone,
              commissionPercent,
              acceptedAt: now,
              assignedAt: now,
            }
          : item
      )
    );
    void assignAgentInFirestore(
      bookingId,
      agentName,
      agentPhone,
      commissionPercent
    ).catch((err) => reportFirestoreFailure(err));
  };

  const handleReleaseToPool = (bookingId: string) => {
    setBookings((prev) =>
      prev.map((item) =>
        item.id === bookingId
          ? {
              ...item,
              stage: 'booked',
              agentName: undefined,
              agentPhone: undefined,
              acceptedAt: undefined,
              assignedAt: undefined,
            }
          : item
      )
    );
    void releaseJobToPoolInFirestore(bookingId).catch((err) =>
      reportFirestoreFailure(err)
    );
  };

  const handleCheckinComplete = async (
    bookingId: string,
    payload: OnSiteCheckinPayload
  ) => {
    setBookings((prev) =>
      prev.map((item) =>
        item.id === bookingId ? { ...item, ...payload } : item
      )
    );
    try {
      await saveOnSiteCheckinInFirestore(bookingId, payload);
    } catch (err) {
      reportFirestoreFailure(err);
      throw err;
    }
  };

  const handleVerifyStartOtp = (bookingId: string) => {
    const now = new Date().toISOString();
    setBookings((prev) =>
      prev.map((item) =>
        item.id === bookingId
          ? { ...item, stage: 'in_progress', startedAt: now }
          : item
      )
    );
    void verifyStartOtpInFirestore(bookingId).catch((err) =>
      reportFirestoreFailure(err)
    );
  };

  const handleToggleChecklist = (
    bookingId: string,
    key: keyof CleaningChecklist
  ) => {
    const target = bookings.find((item) => item.id === bookingId);
    const nextValue = target ? !target.checklist[key] : true;
    setBookings((prev) =>
      prev.map((item) =>
        item.id === bookingId
          ? {
              ...item,
              checklist: { ...item.checklist, [key]: nextValue },
            }
          : item
      )
    );
    void toggleChecklistInFirestore(bookingId, key, nextValue).catch((err) =>
      reportFirestoreFailure(err)
    );
  };

  const handleCompleteWithPhoto = (bookingId: string, photoDataUrl: string) => {
    const now = new Date().toISOString();
    setBookings((prev) =>
      prev.map((item) =>
        item.id === bookingId
          ? {
              ...item,
              stage: 'completed_unpaid',
              afterPhoto: photoDataUrl,
              completedAt: now,
            }
          : item
      )
    );
    void completeJobWithPhotoInFirestore(bookingId, photoDataUrl).catch((err) =>
      reportFirestoreFailure(err)
    );
  };

  const handleUpdateCommission = (
    bookingId: string,
    commissionPercent: number
  ) => {
    setBookings((prev) =>
      prev.map((item) =>
        item.id === bookingId ? { ...item, commissionPercent } : item
      )
    );
    void updateCommissionInFirestore(bookingId, commissionPercent).catch((err) =>
      reportFirestoreFailure(err)
    );
  };

  const handleUtrVerified = (
    bookingId: string,
    payload: {
      utrNumber: string;
      amount: number;
      paymentDate: string;
      recipientName: string;
      paymentScreenshot?: string;
    }
  ) => {
    const now = new Date().toISOString();
    setBookings((prev) =>
      prev.map((item) =>
        item.id === bookingId
          ? {
              ...item,
              utrNumber: payload.utrNumber,
              utrAmount: payload.amount,
              utrPaymentDate: payload.paymentDate,
              utrRecipient: payload.recipientName,
              utrVerifiedAt: now,
              ...(payload.paymentScreenshot
                ? {
                    paymentScreenshot: payload.paymentScreenshot,
                    paymentScreenshotStatus: 'ai_verified' as const,
                    paymentScreenshotNote: 'Verified by Gemini Vision OCR & duplicate UTR check.',
                  }
                : {}),
              paidAmount: payload.amount > 0 ? String(Math.round(payload.amount)) : item.paidAmount,
            }
          : item
      )
    );
  };

  const handleScreenshotSaved = (
    bookingId: string,
    payload: {
      paymentScreenshot: string;
      paymentScreenshotStatus: import('./types').VerificationStatus;
      paymentScreenshotNote?: string;
    }
  ) => {
    setBookings((prev) =>
      prev.map((item) => (item.id === bookingId ? { ...item, ...payload } : item))
    );
  };

  const handleBossVerifyCheckin = (bookingId: string) => {
    setBookings((prev) =>
      prev.map((item) =>
        item.id === bookingId
          ? {
              ...item,
              checkinFaceVerified: true,
              checkinVerificationStatus: 'boss_verified' as const,
              checkinFaceNote: 'Verified manually by Boss (Hardik Patidar).',
            }
          : item
      )
    );
    void verifyCheckinByBossInFirestore(bookingId).catch((err) =>
      reportFirestoreFailure(err)
    );
  };

  const handleBossVerifyPaymentScreenshot = (bookingId: string) => {
    setBookings((prev) =>
      prev.map((item) =>
        item.id === bookingId
          ? {
              ...item,
              paymentScreenshotStatus: 'boss_verified' as const,
              paymentScreenshotNote: 'Payment screenshot verified manually by Boss (Hardik Patidar).',
            }
          : item
      )
    );
    void verifyPaymentScreenshotByBossInFirestore(bookingId).catch((err) =>
      reportFirestoreFailure(err)
    );
  };

  const handleConfirmPayment = (
    bookingId: string,
    paidAmount: string,
    paymentMethod: 'upi' | 'cash',
    commissionDueToAdd: number
  ): string => {
    const existing = bookings.find((item) => item.id === bookingId);
    const allocated = existing?.receiptNo
      ? { receiptNo: existing.receiptNo, nextSeq: undefined }
      : allocateNextReceiptNo();
    const assignedReceiptNo = allocated.receiptNo;
    const paidAt = getTodayISO();

    setBookings((prev) =>
      prev.map((item) =>
        item.id === bookingId
          ? {
              ...item,
              stage: 'paid',
              paidAmount,
              paidAt,
              paymentMethod,
              receiptNo: assignedReceiptNo,
            }
          : item
      )
    );

    // Optimistically update matching agent's pending commission balance if paid in Cash
    const addDue = Math.round(Number(commissionDueToAdd || 0));
    if (paymentMethod === 'cash' && addDue > 0 && existing && (existing.agentName || existing.agentPhone)) {
      const targetPhone = (existing.agentPhone || '').replace(/\D/g, '').slice(-10);
      const targetName = (existing.agentName || '').trim().toLowerCase();
      setAgents((prev) => {
        let matched = false;
        return prev.map((a) => {
          const aPhone = (a.phone || '').replace(/\D/g, '').slice(-10);
          const isHit =
            !matched &&
            ((targetPhone && aPhone && targetPhone === aPhone) ||
              (targetName && a.name.trim().toLowerCase() === targetName));
          if (isHit) {
            matched = true;
            return {
              ...a,
              pendingCommissionDue:
                Math.max(0, Math.round(Number(a.pendingCommissionDue || 0))) + addDue,
            };
          }
          return a;
        });
      });
    }

    void confirmPaymentInFirestore(
      bookingId,
      paidAmount,
      paidAt,
      assignedReceiptNo,
      allocated.nextSeq,
      {
        paymentMethod,
        commissionDueToAdd: addDue,
        agentName: existing?.agentName,
        agentPhone: existing?.agentPhone,
      }
    ).catch((err) => reportFirestoreFailure(err));
    return assignedReceiptNo;
  };

  const handleSubmitReview = (bookingId: string, review: CustomerReview) => {
    const target = bookings.find((b) => b.id === bookingId);
    setBookings((prev) =>
      prev.map((item) =>
        item.id === bookingId ? { ...item, review } : item
      )
    );
    let newTestimonial: Testimonial | undefined;
    if (target) {
      newTestimonial = {
        id: `rev-${bookingId}`,
        name: target.customerName,
        area: 'Ahmedabad',
        service: target.service,
        rating: review.rating,
        date: new Date().toLocaleDateString('en-IN', {
          month: 'short',
          year: 'numeric',
        }),
        comment: review.comment,
      };
      setTestimonials((prev) => [
        newTestimonial!,
        ...prev.filter((t) => t.id !== newTestimonial!.id),
      ]);
    }
    void submitReviewInFirestore(bookingId, review, newTestimonial).catch((err) =>
      reportFirestoreFailure(err)
    );
  };

  const handleRescheduleBooking = (
    bookingId: string,
    preferredDate: string,
    timeSlot: string
  ) => {
    const now = new Date().toISOString();
    setBookings((prev) =>
      prev.map((item) =>
        item.id === bookingId
          ? { ...item, preferredDate, timeSlot, rescheduledAt: now }
          : item
      )
    );
    void rescheduleBookingInFirestore(bookingId, preferredDate, timeSlot).catch(
      (err) => reportFirestoreFailure(err)
    );
  };

  const handleCancelBooking = (bookingId: string) => {
    const now = new Date().toISOString();
    if (alertBookingRef.current?.id === bookingId && !isTestAlertRef.current) {
      stopOrderRingtone();
      setAlertBooking(null);
      setIsTestAlert(false);
    }
    setBookings((prev) =>
      prev.map((item) =>
        item.id === bookingId
          ? { ...item, stage: 'cancelled', cancelledAt: now }
          : item
      )
    );
    void cancelBookingInFirestore(bookingId).catch((err) =>
      reportFirestoreFailure(err)
    );
  };

  const handleDeleteBooking = (bookingId: string) => {
    setBookings((prev) => prev.filter((item) => item.id !== bookingId));
    void deleteBookingInFirestore(bookingId).catch((err) =>
      reportFirestoreFailure(err)
    );
  };

  const handleSubmitPartnerApplication = async (app: PartnerApplication) => {
    setPartnerApplications((prev) =>
      prev.some((item) => item.id === app.id) ? prev : [app, ...prev]
    );
    try {
      await createPartnerApplicationInFirestore(app);
    } catch (err) {
      reportFirestoreFailure(err);
    }
  };

  const handleApprovePartner = async (app: PartnerApplication) => {
    const now = new Date().toISOString();
    const cleanPhone = app.phone.replace(/\D/g, '').slice(-10);
    setPartnerApplications((prev) =>
      prev.map((item) =>
        item.id === app.id
          ? { ...item, status: 'approved', commissionPercent: 25, approvedAt: now }
          : item
      )
    );
    try {
      const addedAgent = await approvePartnerApplicationInFirestore(app, 25);
      setAgents((prev) => {
        const existsIdx = prev.findIndex(
          (a) =>
            (a.phone || '').replace(/\D/g, '').slice(-10) === cleanPhone &&
            cleanPhone.length === 10
        );
        if (existsIdx >= 0) {
          return prev.map((a, idx) => (idx === existsIdx ? addedAgent : a));
        }
        return [...prev, addedAgent];
      });
    } catch (err) {
      reportFirestoreFailure(err);
    }
  };

  const handleVerifyPartnerKyc = async (app: PartnerApplication) => {
    setPartnerApplications((prev) =>
      prev.map((item) =>
        item.id === app.id
          ? {
              ...item,
              kycVerifiedByBoss: true,
              kycSelfieStatus: item.kycSelfie ? 'boss_verified' : item.kycSelfieStatus,
              aadhaarPhotoStatus: item.aadhaarPhoto ? 'boss_verified' : item.aadhaarPhotoStatus,
            }
          : item
      )
    );
    try {
      await verifyPartnerKycByBossInFirestore(app);
    } catch (err) {
      reportFirestoreFailure(err);
    }
  };

  const handleDeletePartnerApplication = (appId: string) => {
    setPartnerApplications((prev) => prev.filter((item) => item.id !== appId));
    void deletePartnerApplicationInFirestore(appId).catch((err) =>
      reportFirestoreFailure(err)
    );
  };

  const pendingCount = bookings.filter(
    (b) => b.stage !== 'paid' && b.stage !== 'cancelled'
  ).length;

  // Standalone clickable ?view=receipt screen
  if (sharedReceipt) {
    const receiptWaUrl = buildReceiptWhatsAppUrl(
      sharedReceipt,
      sharedReceipt.paidAmount || '0'
    );
    return (
      <div className="min-h-screen bg-neutral-100 text-neutral-950 py-6 px-4 sm:py-10">
        <div className="mx-auto max-w-2xl space-y-5">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setSharedReceipt(null);
                clearUrlParams();
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-900 hover:bg-neutral-50 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to App</span>
            </button>
            <p className="text-xs font-semibold text-neutral-500">
              Official Digital Receipt
            </p>
          </div>

          <OfficialReceiptCard
            booking={sharedReceipt}
            receiptUrl={receiptWaUrl}
          />

          <a
            href={BUSINESS.googleReviewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-neutral-950 px-5 py-3 text-sm font-semibold text-white hover:bg-neutral-800 transition-colors"
          >
            <Star className="h-4 w-4 fill-white text-white" aria-hidden="true" />
            <span>Post Review on Google</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    );
  }

  // Standalone clickable ?view=accept-job screen from Boss WhatsApp Group Broadcast Link
  if (sharedAcceptJob) {
    const localMatch = bookings.find((b) => b.id === sharedAcceptJob.id);
    const alreadyAcceptedBy =
      sharedAcceptedBy ||
      (localMatch && localMatch.stage !== 'booked' ? localMatch.agentName || 'Another Agent' : null);

    return (
      <div className="min-h-screen bg-neutral-100 text-neutral-950 py-6 px-4 sm:py-10">
        <div className="mx-auto max-w-lg space-y-5">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setSharedAcceptJob(null);
                clearUrlParams();
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-900 hover:bg-neutral-50 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Open Full App</span>
            </button>
            <p className="text-xs font-semibold text-neutral-500">
              Live Job Broadcast
            </p>
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white p-6 space-y-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-neutral-200 bg-white p-1">
                <SafeImage
                  src={BUSINESS.logoPath}
                  alt="Kalyan Logo"
                  fallbackTitle="K"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <h1 className="font-display text-lg font-bold text-neutral-950 leading-tight">
                  {sharedAcceptJob.service}
                </h1>
                <p className="text-xs text-neutral-500 tabular-nums">
                  Booking ID #{sharedAcceptJob.id} · {formatDateDisplay(sharedAcceptJob.preferredDate)} · {sharedAcceptJob.timeSlot}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-4 space-y-1 text-sm">
              <p className="text-xs font-semibold text-neutral-500">Job Location</p>
              <p className="font-semibold text-neutral-950 leading-relaxed">
                {sharedAcceptJob.address}
              </p>
              <p className="text-xs text-neutral-500 pt-1">
                Customer Start OTP is kept private until you arrive on site.
              </p>
            </div>

            {alreadyAcceptedBy ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-3 text-center">
                <CheckCircle2 className="h-8 w-8 text-emerald-700 mx-auto" aria-hidden="true" />
                <p className="text-sm font-bold text-neutral-950">
                  Accepted by {alreadyAcceptedBy}
                </p>
                <p className="text-xs text-neutral-600">
                  This order is now locked and removed from the available pool.
                </p>
                <a
                  href={buildJobAcceptedBossWhatsAppUrl(
                    sharedAcceptJob.id,
                    alreadyAcceptedBy
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1ebe5d]"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Send Acceptance Alert to Boss</span>
                </a>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowSharedAcceptModal(true)}
                className="flex w-full min-h-[54px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-base font-bold text-white shadow-sm hover:bg-emerald-700 transition-colors"
              >
                <UserCheck className="h-5 w-5" aria-hidden="true" />
                <span>Accept Job Now</span>
              </button>
            )}
          </div>
        </div>

        <AcceptJobModal
          open={showSharedAcceptModal}
          booking={sharedAcceptJob}
          agents={agents}
          onClose={() => setShowSharedAcceptModal(false)}
          onConfirmAccept={(bookingId, name, phone) => {
            return handleAcceptJob(bookingId, name, phone);
          }}
        />
      </div>
    );
  }

  const navItems: Array<{
    id: TabId;
    label: string;
    mobileLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'home', label: 'Home', mobileLabel: 'Home', icon: Home },
    { id: 'packages', label: 'Packages', mobileLabel: 'Packages', icon: LayoutGrid },
    { id: 'book', label: 'Book Now', mobileLabel: 'Book Now', icon: CalendarCheck },
    {
      id: 'bookings',
      label: 'Bookings & Contact',
      mobileLabel: 'Bookings',
      icon: ClipboardList,
    },
  ];

  // Show Urban Company-style Mobile Number & OTP Login Screen when a new user opens the app
  if (!customerSession && authRole === 'none' && !welcomeDismissed) {
    return (
      <>
        <CustomerWelcomeLogin
          onLoginSuccess={handleCustomerLogin}
          onSkipToPackages={handleSkipWelcomeToPackages}
          onOpenStaffLogin={() => setShowPinModal(true)}
        />
        <BossPinModal
          open={showPinModal}
          agents={agents}
          onClose={() => setShowPinModal(false)}
          onUnlock={handleUnlockStaff}
        />
        <OfflineBanner />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-950 flex flex-col">
      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 h-14 border-b border-neutral-200 bg-white/95 backdrop-blur-md no-print">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-2 sm:gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className="flex items-center gap-2.5 min-w-0 text-left"
          >
            <div className="h-8 w-8 shrink-0 overflow-hidden rounded-lg border border-neutral-200 bg-white">
              <SafeImage
                src={BUSINESS.logoPath}
                alt="Kalyan Logo"
                fallbackTitle="K"
                className="h-full w-full object-contain"
              />
            </div>
            <span className="font-display text-sm sm:text-base font-extrabold tracking-tight text-neutral-950 truncate whitespace-nowrap">
              {BUSINESS.name}
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowSosModal(true)}
              title="SOS Emergency Safety Helpline"
              aria-label="Open SOS Emergency Safety Helpline"
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-red-700 transition-colors whitespace-nowrap shrink-0"
            >
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">SOS</span>
            </button>

            <PWAInstallButton />

            {authRole === 'none' && (
              <button
                type="button"
                onClick={() => setShowCustomerLoginModal(true)}
                title={
                  customerSession
                    ? `Customer Account: +91 ${customerSession.phone}`
                    : 'Customer Mobile Login'
                }
                aria-label={
                  customerSession
                    ? `Open customer account for +91 ${customerSession.phone}`
                    : 'Customer Mobile Login'
                }
                className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  customerSession
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                    : 'border-neutral-300 bg-white text-neutral-800 hover:border-neutral-950 hover:text-neutral-950'
                }`}
              >
                {customerSession ? (
                  <>
                    <UserCheck className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
                    <span className="hidden sm:inline tabular-nums">
                      ··{customerSession.phone.slice(-4)}
                    </span>
                  </>
                ) : (
                  <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
              </button>
            )}

            {authRole !== 'none' ? (
              <button
                type="button"
                onClick={handleLockStaff}
                title="Lock Staff Panel"
                aria-label="Lock Staff Panel"
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 ${
                  authRole === 'boss'
                    ? 'bg-neutral-950 hover:bg-neutral-800'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                <LockOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {authRole === 'boss' ? 'Boss Active' : 'Agent Active'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowPinModal(true)}
                title="Boss & Agent Login"
                aria-label="Boss & Agent Login"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-neutral-800 hover:border-neutral-950 hover:text-neutral-950 transition-colors whitespace-nowrap shrink-0"
              >
                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Boss &amp; Agent Login</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 pt-5 sm:pt-8 pb-24 sm:pb-28">
        {acceptedBanner && (
          <div
            role="status"
            className="mb-5 rounded-xl border-2 border-emerald-600 bg-emerald-50 px-4 py-3 text-xs sm:text-sm font-bold text-emerald-950 flex items-center justify-between gap-3 no-print"
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>{acceptedBanner}</span>
            </span>
            <button
              type="button"
              onClick={() => setAcceptedBanner(null)}
              className="text-xs font-semibold text-emerald-800 hover:underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {syncError && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-900 no-print"
          >
            {syncError}
          </div>
        )}

        {storageWarning && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-neutral-900 bg-white px-4 py-3 text-xs font-semibold text-neutral-950 no-print"
          >
            {storageWarning}
          </div>
        )}

        {activeTab === 'home' && (
          <HomeTab
            testimonials={testimonials}
            onNavigate={handleNavigate}
            onQuickBook={handleQuickBook}
            onClaimNewYearOffer={handleClaimNewYearOffer}
            onOpenPartnerModal={() => setShowPartnerModal(true)}
          />
        )}

        {activeTab === 'packages' && (
          <PackagesTab onSelectService={handleQuickBook} />
        )}

        {activeTab === 'book' && (
          <BookNowTab
            preselectedService={preselectedService}
            preselectedPromoNote={preselectedPromoNote}
            customerSession={authRole === 'none' ? customerSession : null}
            onCreateBooking={handleCreateBooking}
            onGoToBookings={() => handleNavigate('bookings')}
          />
        )}

        {activeTab === 'bookings' && (
          <BookingsContactTab
            bookings={bookings}
            agents={agents}
            authRole={authRole}
            roleView={roleView}
            onChangeRole={setRoleView}
            onOpenStaffLogin={() => setShowPinModal(true)}
            onLockStaff={handleLockStaff}
            onSaveAgents={handleSaveAgents}
            onUnlockAgent={handleUnlockAgent}
            activeAgentId={activeAgentId}
            onSelectActiveAgent={setActiveAgentId}
            onGoToBook={() => handleNavigate('book')}
            onAcceptJob={handleAcceptJob}
            onAssignAgent={handleAssignAgent}
            onReleaseToPool={handleReleaseToPool}
            onCheckinComplete={handleCheckinComplete}
            onVerifyStartOtp={handleVerifyStartOtp}
            onToggleChecklist={handleToggleChecklist}
            onCompleteWithPhoto={handleCompleteWithPhoto}
            onUpdateCommission={handleUpdateCommission}
            onUtrVerified={handleUtrVerified}
            onScreenshotSaved={handleScreenshotSaved}
            onBossVerifyCheckin={handleBossVerifyCheckin}
            onBossVerifyPaymentScreenshot={handleBossVerifyPaymentScreenshot}
            onConfirmPayment={handleConfirmPayment}
            onSubmitReview={handleSubmitReview}
            onRescheduleBooking={handleRescheduleBooking}
            onCancelBooking={handleCancelBooking}
            onDeleteBooking={handleDeleteBooking}
            onTestRingtone={handleTestRingtone}
            partnerApplications={partnerApplications}
            onOpenPartnerModal={() => setShowPartnerModal(true)}
            onApprovePartner={handleApprovePartner}
            onVerifyPartnerKyc={handleVerifyPartnerKyc}
            onDeletePartnerApplication={handleDeletePartnerApplication}
            customerSession={customerSession}
            onOpenCustomerLogin={() => setShowCustomerLoginModal(true)}
            onLogoutCustomer={handleCustomerLogout}
          />
        )}
      </main>

      {/* Floating Green WhatsApp Icon */}
      <a
        href={BUSINESS.whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Chat on WhatsApp ${BUSINESS.phoneDisplay}`}
        className="fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg shadow-black/20 transition-transform hover:scale-105 hover:bg-[#1ebe5d] active:scale-95 no-print"
      >
        <MessageCircle className="h-7 w-7 fill-white text-[#25D366]" aria-hidden="true" />
      </a>

      {/* Fixed 4-Tab Bottom Navigation Bar */}
      <nav
        aria-label="Primary Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-neutral-200 bg-white/95 backdrop-blur-md pb-safe no-print"
      >
        <div className="mx-auto grid max-w-6xl grid-cols-4 h-16 items-center px-1 sm:px-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex h-full min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl transition-colors px-1 ${
                  isActive
                    ? 'text-neutral-950 font-bold'
                    : 'text-neutral-500 font-medium hover:text-neutral-800'
                }`}
              >
                <span className="relative inline-flex items-center justify-center">
                  <Icon
                    className={`h-5 w-5 transition-transform ${
                      isActive ? 'scale-105 stroke-[2.3]' : 'stroke-[1.75]'
                    }`}
                    aria-hidden="true"
                  />
                  {item.id === 'bookings' && pendingCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 rounded-full bg-neutral-950 px-1 text-[10px] font-bold leading-4 text-white text-center tabular-nums">
                      {pendingCount}
                    </span>
                  )}
                </span>
                <span className="text-[11px] leading-none whitespace-nowrap">
                  <span className="sm:hidden">{item.mobileLabel}</span>
                  <span className="hidden sm:inline">{item.label}</span>
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Unique Personal PIN Login Modal (Boss: 8005 | Agents: Unique 4-Digit Personal PINs) */}
      <BossPinModal
        open={showPinModal}
        agents={agents}
        onClose={() => setShowPinModal(false)}
        onUnlock={handleUnlockStaff}
      />

      {/* SOS / Emergency Safety Helpline Modal */}
      <SOSModal
        open={showSosModal}
        onClose={() => setShowSosModal(false)}
      />

      {/* Join as a Cleaning Partner Registration Modal */}
      <PartnerApplicationModal
        open={showPartnerModal}
        onClose={() => setShowPartnerModal(false)}
        onSubmitApplication={handleSubmitPartnerApplication}
      />

      {/* Optional Customer Mobile Number Login Modal */}
      <CustomerLoginModal
        open={showCustomerLoginModal}
        session={customerSession}
        onClose={() => setShowCustomerLoginModal(false)}
        onLoginSuccess={handleCustomerLogin}
        onLogout={handleCustomerLogout}
      />

      {/* Live Flashing New Order Alert Overlay (Boss & Field Agents) */}
      <NewOrderAlertOverlay
        booking={alertBooking}
        isTestAlert={isTestAlert}
        onAcceptNow={handleAcceptFromAlert}
        onMute={handleMuteAlert}
      />

      {/* Accept Job Picker triggered directly from New Order Alert Overlay */}
      <AcceptJobModal
        open={Boolean(alertAcceptTarget)}
        booking={alertAcceptTarget}
        agents={agents}
        lockedAgent={authRole === 'agent' ? activeAgentObj || null : null}
        onClose={() => setAlertAcceptTarget(null)}
        onConfirmAccept={(bookingId, name, phone) => {
          return handleAcceptJob(bookingId, name, phone);
        }}
      />

      <OfflineBanner />
    </div>
  );
}
