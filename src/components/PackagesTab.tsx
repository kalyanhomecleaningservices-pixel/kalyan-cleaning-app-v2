import React, { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Info } from 'lucide-react';
import {
  ADDON_SERVICES,
  FULL_HOME_PACKAGES,
  INCLUDED_SECTIONS,
  PACKAGE_TERMS,
} from '../data/services';

interface PackagesTabProps {
  onSelectService: (serviceName: string) => void;
}

export const PackagesTab: React.FC<PackagesTabProps> = ({ onSelectService }) => {
  const [termsOpen, setTermsOpen] = useState(false);

  return (
    <div className="space-y-8">
      {/* Intro Header */}
      <header className="space-y-2">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950">
          Packages &amp; Pricing
        </h1>
        <p className="text-sm sm:text-base text-neutral-600 max-w-[60ch]">
          All prices are in Indian Rupees (INR ₹) and negotiable based on flat condition. Free home visit before starting — no advance payment required.
        </p>
      </header>

      {/* Full Home Deep Cleaning Packages */}
      <section aria-labelledby="full-home-heading" className="space-y-4">
        <div className="border-b border-neutral-200 pb-3">
          <h2
            id="full-home-heading"
            className="font-display text-lg sm:text-xl font-bold text-neutral-950"
          >
            Full Home Deep Cleaning
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-neutral-600">
            Every package includes <strong className="text-neutral-950">FREE 3-Seater Sofa Shampooing</strong>. Larger sofas charged at ₹150 per extra seat.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {FULL_HOME_PACKAGES.map((pkg) => (
            <div
              key={pkg.id}
              className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-5 transition-colors hover:border-neutral-400"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <h3 className="text-base font-bold text-neutral-950 leading-snug">
                    {pkg.name}
                  </h3>
                  <div className="text-right shrink-0">
                    <span className="block text-xs text-neutral-500">
                      {pkg.baseAmount ? 'Starting at' : 'Visit required'}
                    </span>
                    <span className="font-display text-lg font-extrabold text-neutral-950 tabular-nums whitespace-nowrap">
                      {pkg.priceLabel}
                    </span>
                  </div>
                </div>
                <p className="mt-2 text-sm text-neutral-600">
                  {pkg.highlight}
                </p>
                <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-900">
                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  FREE 3-Seater Sofa Cleaning included
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-neutral-100 flex items-center justify-between gap-3">
                <span className="text-xs text-neutral-500">Rates negotiable</span>
                <button
                  type="button"
                  onClick={() =>
                    onSelectService(
                      pkg.id === '4bhk'
                        ? '4 BHK / Bungalow / Villa (Quote after Free Visit)'
                        : pkg.name
                    )
                  }
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-neutral-950 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-neutral-800 whitespace-nowrap shrink-0"
                >
                  {pkg.baseAmount ? 'Book Package' : 'Request Free Visit'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Individual / Add-On Services */}
      <section aria-labelledby="addons-heading" className="space-y-4">
        <div className="border-b border-neutral-200 pb-3">
          <h2
            id="addons-heading"
            className="font-display text-lg sm:text-xl font-bold text-neutral-950"
          >
            Individual &amp; Add-On Services
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-neutral-600">
            Book targeted deep cleaning for specific rooms or upholstery.
          </p>
        </div>

        <div className="divide-y divide-neutral-200 rounded-2xl border border-neutral-200 bg-white overflow-hidden">
          {ADDON_SERVICES.map((service) => (
            <div
              key={service.id}
              className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-4 sm:p-5 hover:bg-neutral-50/70 transition-colors"
            >
              <div className="min-w-0">
                <h3 className="text-base font-bold text-neutral-950">
                  {service.name}
                </h3>
                <p className="mt-0.5 text-sm text-neutral-600">
                  {service.subtitle}
                </p>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                <span className="font-display text-base font-extrabold text-neutral-950 tabular-nums whitespace-nowrap">
                  {service.priceLabel}
                  {service.id === 'curtain' && (
                    <span className="text-xs font-medium text-neutral-500"> / panel</span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onSelectService(
                      service.id === 'sofa' ? 'Sofa Shampooing (3-Seater)' : service.name
                    )
                  }
                  className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-neutral-900 bg-white px-4 py-2 text-xs font-semibold text-neutral-950 transition-colors hover:bg-neutral-950 hover:text-white whitespace-nowrap shrink-0"
                >
                  Book Now
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Expandable What's Included & Terms */}
      <section className="rounded-2xl border border-neutral-200 bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setTermsOpen((prev) => !prev)}
          aria-expanded={termsOpen}
          className="flex w-full min-h-[56px] items-center justify-between gap-4 px-5 py-4 text-left hover:bg-neutral-50 transition-colors"
        >
          <div className="flex items-center gap-2.5">
            <Info className="h-5 w-5 text-neutral-900 shrink-0" aria-hidden="true" />
            <span className="font-display text-base font-bold text-neutral-950">
              What&rsquo;s Included &amp; Terms
            </span>
          </div>
          {termsOpen ? (
            <ChevronUp className="h-5 w-5 text-neutral-600 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-5 w-5 text-neutral-600 shrink-0" aria-hidden="true" />
          )}
        </button>

        {termsOpen && (
          <div className="border-t border-neutral-200 p-5 sm:p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {INCLUDED_SECTIONS.map((section) => (
                <div key={section.title} className="space-y-2.5">
                  <h3 className="text-sm font-bold text-neutral-950">
                    {section.title}
                  </h3>
                  <ul className="space-y-2 text-sm text-neutral-600 leading-relaxed">
                    {section.items.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <Check
                          className="h-4 w-4 text-neutral-900 mt-0.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-4 sm:p-5 space-y-2">
              <h3 className="text-sm font-bold text-neutral-950">
                Important Terms
              </h3>
              <ul className="space-y-1.5 text-sm text-neutral-700 list-disc pl-5">
                {PACKAGE_TERMS.map((term) => (
                  <li key={term}>{term}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
