import React from 'react';
import { ArrowRight, CheckCircle2, ExternalLink, ShieldCheck, Star } from 'lucide-react';
import {
  ASSETS,
  BEFORE_AFTER_GALLERY,
  BUSINESS,
  QUICK_CATEGORIES,
} from '../data/services';
import type { TabId, Testimonial } from '../types';
import { BeforeAfterSlider } from './BeforeAfterSlider';
import { SafeImage } from './SafeImage';

interface HomeTabProps {
  testimonials: Testimonial[];
  onNavigate: (tab: TabId) => void;
  onQuickBook: (serviceName: string) => void;
  onClaimNewYearOffer: () => void;
  onOpenPartnerModal: () => void;
}

export const HomeTab: React.FC<HomeTabProps> = ({
  testimonials,
  onNavigate,
  onQuickBook,
  onClaimNewYearOffer,
  onOpenPartnerModal,
}) => {
  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Brand Identity & Hero Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-5 sm:p-8">
          <div className="space-y-5">
            {/* Uploaded Logo Lockup + Name + Tagline + Verified Badge */}
            <div className="flex items-start gap-4">
              <div className="h-16 w-16 sm:h-[72px] sm:w-[72px] shrink-0 overflow-hidden rounded-xl border border-neutral-200 bg-white p-1">
                <SafeImage
                  src={BUSINESS.logoPath}
                  alt="Kalyan Home Cleaning Services Logo"
                  fallbackTitle="K"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-neutral-950 leading-tight [text-wrap:balance]">
                  {BUSINESS.name}
                </h1>
                <p className="mt-1 text-sm font-medium text-neutral-600">
                  {BUSINESS.tagline} · {BUSINESS.city}
                </p>
                <div className="mt-2 flex flex-col items-start gap-1.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-900">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-neutral-950" aria-hidden="true" />
                    <span className="tabular-nums">
                      Govt. Registered ({BUSINESS.udyam})
                    </span>
                  </div>
                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-900">
                    <span>🛡️ 7-Day Free Touch-Up &amp; Re-Clean Guarantee</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <p className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950 leading-[1.18] [text-wrap:balance]">
                Spotless deep cleaning for Ahmedabad homes.
              </p>
              <p className="mt-3 text-sm sm:text-base text-neutral-600 leading-relaxed max-w-[52ch]">
                Trained crew, safe solutions, transparent INR pricing, and zero advance payment — pay only after inspecting our completed work.
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('book')}
              className="inline-flex min-h-[48px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-neutral-950 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-neutral-800 whitespace-nowrap shrink-0"
            >
              <span>Book Free Visit</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('packages')}
              className="inline-flex min-h-[48px] flex-1 sm:flex-none items-center justify-center rounded-xl border border-neutral-300 bg-white px-5 py-3 text-sm font-semibold text-neutral-900 transition-colors hover:bg-neutral-50 whitespace-nowrap shrink-0"
            >
              View Packages
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 relative overflow-hidden rounded-2xl bg-neutral-100 min-h-[220px] sm:min-h-[280px] lg:min-h-full">
          <SafeImage
            src={ASSETS.fullHomeHero}
            alt="Spotless modern Ahmedabad living room after full home deep cleaning"
            fallbackTitle="Full Home Deep Cleaning"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-4 sm:p-6">
            <p className="text-sm font-semibold text-white">
              Trusted across Vastrapur, Satellite, Prahlad Nagar & Bodakdev
            </p>
            <p className="mt-0.5 text-xs text-neutral-200 tabular-nums">
              4.9 ★ Customer Rating · Free Home Visit · Pay After Work
            </p>
          </div>
        </div>
      </section>

      {/* Top Offer Banner — New Year 2027 Special */}
      <section
        aria-label="New Year 2027 Special Offer"
        className="relative overflow-hidden rounded-2xl border-2 border-amber-400/80 bg-gradient-to-br from-neutral-950 via-[#2a1905] to-neutral-950 text-white p-5 sm:p-7 shadow-lg shadow-amber-950/15"
      >
        <div className="pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full bg-amber-400/15 blur-2xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-12 -left-12 h-36 w-36 rounded-full bg-amber-500/10 blur-2xl" aria-hidden="true" />
        <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <p className="font-display text-base sm:text-xl font-extrabold leading-snug tracking-tight text-amber-300">
              🎉 NEW YEAR 2027 MEGA CLEANING OFFER 🎉
            </p>
            <p className="text-sm sm:text-base font-semibold text-white leading-relaxed">
              Get FLAT 15% OFF + FREE 3-Seater Sofa Shampooing on ANY Full Home Deep Cleaning! Use Code:{' '}
              <span className="font-mono font-extrabold text-amber-300">NEWYEAR2027</span>
            </p>
            <p className="text-xs sm:text-sm text-amber-100/85">
              Valid for Limited Bookings in Ahmedabad • Free Home Visit • No Advance Payment
            </p>
          </div>
          <button
            type="button"
            onClick={onClaimNewYearOffer}
            className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-amber-400 px-6 py-3 text-sm font-extrabold text-neutral-950 shadow-md shadow-amber-500/20 transition-colors hover:bg-amber-300 active:scale-[0.98] whitespace-nowrap shrink-0"
          >
            Claim New Year Offer
          </button>
        </div>
      </section>

      {/* Quick Category Cards */}
      <section aria-labelledby="categories-heading">
        <div className="flex items-end justify-between gap-4 mb-4">
          <h2
            id="categories-heading"
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-neutral-950"
          >
            Quick Services
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('packages')}
            className="text-xs sm:text-sm font-semibold text-neutral-600 hover:text-neutral-950 transition-colors whitespace-nowrap shrink-0"
          >
            All rates →
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {QUICK_CATEGORIES.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => onQuickBook(category.defaultService)}
              className="group text-left flex flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white transition-colors hover:border-neutral-400 focus-visible:border-neutral-950"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-neutral-100">
                <SafeImage
                  src={category.image}
                  alt={category.title}
                  fallbackTitle={category.title}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-3.5 sm:p-4">
                <h3 className="text-sm font-bold text-neutral-950 leading-snug">
                  {category.title}
                </h3>
                <p className="mt-1 text-xs font-medium text-neutral-500 tabular-nums">
                  {category.subtitle}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Before & After Photo Gallery */}
      <section aria-labelledby="gallery-heading">
        <div className="mb-4">
          <h2
            id="gallery-heading"
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-neutral-950"
          >
            Before &amp; After Results
          </h2>
          <p className="mt-1 text-sm text-neutral-600">
            Slide across any photo to compare pre-cleaning condition with our finished result.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {BEFORE_AFTER_GALLERY.map((item) => (
            <BeforeAfterSlider key={item.id} item={item} />
          ))}
        </div>

        {/* Highlight row for Sofa & Upholstery */}
        <div className="mt-4 sm:mt-6 grid grid-cols-1 md:grid-cols-12 overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50">
          <div className="md:col-span-5 aspect-[4/3] md:aspect-auto bg-neutral-100 overflow-hidden">
            <SafeImage
              src={ASSETS.sofaAfter}
              alt="Freshly shampooed 3-seater fabric sofa in Ahmedabad apartment"
              fallbackTitle="Sofa Shampooing"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-center">
            <p className="text-xs font-semibold text-neutral-500">
              Complimentary Add-On · Full Home Packages
            </p>
            <h3 className="mt-1.5 font-display text-lg font-bold text-neutral-950">
              Free 3-Seater Sofa Shampooing Included
            </h3>
            <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
              Every 1 RK, 1 BHK, 2 BHK, 3 BHK, and Villa deep cleaning includes deep foam shampooing for one 3-seater sofa at zero extra cost. Extra seats charged at ₹150 per seat.
            </p>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-neutral-700">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-neutral-950" aria-hidden="true" />
                Zero advance required
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-neutral-950" aria-hidden="true" />
                Pay after photo verification
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Customer Testimonials (NO Write a Review button on Home tab) */}
      <section aria-labelledby="reviews-heading" className="pb-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5">
            <h2
              id="reviews-heading"
              className="font-display text-lg sm:text-xl font-bold tracking-tight text-neutral-950"
            >
              Customer Reviews
            </h2>
            <span className="inline-flex items-center gap-1 text-sm font-bold text-neutral-950 tabular-nums">
              <Star className="h-4 w-4 fill-neutral-950 text-neutral-950" aria-hidden="true" />
              4.9
            </span>
          </div>
          <p className="text-xs text-neutral-500">
            Verified Ahmedabad homeowners
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {testimonials.slice(0, 3).map((review) => (
            <article
              key={review.id}
              className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-5"
            >
              <div>
                <div className="flex items-center gap-0.5 mb-3" aria-label={`${review.rating} out of 5 stars`}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-3.5 w-3.5 ${
                        i < review.rating
                          ? 'fill-neutral-950 text-neutral-950'
                          : 'text-neutral-300'
                      }`}
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <p className="text-sm text-neutral-700 leading-relaxed">
                  &ldquo;{review.comment}&rdquo;
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-neutral-100">
                <p className="text-sm font-bold text-neutral-950">{review.name}</p>
                <p className="text-xs text-neutral-500 mt-0.5">
                  {review.area} · {review.service}
                </p>
              </div>
            </article>
          ))}
        </div>

        <div className="mt-5 flex justify-center sm:justify-start">
          <a
            href={BUSINESS.googleReviewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-neutral-950 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-neutral-800"
          >
            <Star className="h-4 w-4 fill-white text-white" aria-hidden="true" />
            <span>Read All Reviews &amp; Rate Us on Google</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* Partner Recruitment Banner */}
      <section
        aria-label="Join as a Cleaning Partner"
        className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="space-y-1">
          <h2 className="font-display text-base sm:text-lg font-bold text-neutral-950">
            👷 Join as a Cleaning Partner — Work &amp; Earn with Us
          </h2>
          <p className="text-xs sm:text-sm text-neutral-600">
            Flexible shifts across Ahmedabad, verified customer bookings, and fast weekly payouts.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenPartnerModal}
          className="inline-flex min-h-[46px] items-center justify-center rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
        >
          Apply Now
        </button>
      </section>
    </div>
  );
};
