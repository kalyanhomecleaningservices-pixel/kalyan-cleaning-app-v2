import type { BeforeAfterItem, PackageItem, Testimonial } from '../types';

const BASE = import.meta.env.BASE_URL;

export const BUSINESS = {
  name: 'Kalyan Home Cleaning Services',
  shortName: 'Kalyan',
  proprietor: 'Hardik Patidar',
  city: 'Ahmedabad',
  tagline: 'Faster. Cleaner. Safer.',
  udyam: 'UDYAM-GJ-01-0720805',
  phoneDisplay: '+91 8005734896',
  phoneReceiptDisplay: '+91 80057 34896',
  phoneDigits: '918005734896',
  telHref: 'tel:+918005734896',
  whatsappHref: 'https://wa.me/918005734896',
  email: 'hrpatel40574@gmail.com',
  emailHref: 'mailto:hrpatel40574@gmail.com',
  upiId: '8005734896-g9a4-2@ybl',
  instagramHandle: '@kalyan_home_cleaning_55',
  instagramHref: 'https://instagram.com/kalyan_home_cleaning_55',
  address:
    '3rd Floor, Block 6, Krishna Dham, AUDA Avas 2, Near Vastrapur Railway Crossing, Ahmedabad - 380015',
  fullAddress:
    '3rd Floor, Block 6, Krishna Dham, AUDA Avas 2, Near Vastrapur Railway Crossing, Ahmedabad - 380015, Gujarat',
  googleReviewUrl: 'https://g.page/r/CUBgm3Yksi1ZECE/review',
  logoPath: `${BASE}assets/aistudio/IMG-20261119-WA7642_9290be34.jpg`,
  qrPath:
    `${BASE}assets/aistudio/Screenshot_2026-12-25-20-04-54-25_944a2809ea1b4cda6ef12d1db9048ed3_0ebcc591.jpg`,
} as const;

export const ASSETS = {
  fullHomeHero: `${BASE}src/assets/images/fullhome_hero_1798263126189.jpg`,
  kitchenBefore: `${BASE}src/assets/images/kitchen_before_1798263124360.jpg`,
  kitchenAfter: `${BASE}src/assets/images/kitchen_after_1798263123873.jpg`,
  bathroomBefore: `${BASE}src/assets/images/bathroom_before_1798263124749.jpg`,
  bathroomAfter: `${BASE}src/assets/images/bathroom_after_1798263123907.jpg`,
  sofaAfter: `${BASE}src/assets/images/sofa_after_1798263124823.jpg`,
} as const;

export const QUICK_CATEGORIES = [
  {
    id: 'full-home',
    title: 'Full Home Cleaning',
    subtitle: 'Starting ₹999',
    defaultService: '1 BHK Full Home Deep Cleaning',
    image: ASSETS.fullHomeHero,
  },
  {
    id: 'kitchen',
    title: 'Kitchen Cleaning',
    subtitle: 'Starting ₹1,399',
    defaultService: 'Kitchen Deep Cleaning',
    image: ASSETS.kitchenAfter,
  },
  {
    id: 'bathroom',
    title: 'Bathroom Cleaning',
    subtitle: 'Starting ₹499',
    defaultService: 'Bathroom Deep Cleaning',
    image: ASSETS.bathroomAfter,
  },
  {
    id: 'sofa-mattress',
    title: 'Sofa & Mattress',
    subtitle: 'From ₹449',
    defaultService: 'Sofa Shampooing (3-Seater)',
    image: ASSETS.sofaAfter,
  },
] as const;

export const FULL_HOME_PACKAGES: PackageItem[] = [
  {
    id: '1rk',
    name: '1 RK Full Home Deep Cleaning',
    priceLabel: '₹999',
    baseAmount: 999,
    subtitle: 'Starting at ₹999 · Includes FREE 3-Seater Sofa Cleaning',
    category: 'full_home',
    highlight: 'Best for studios & compact homes',
  },
  {
    id: '1bhk',
    name: '1 BHK Full Home Deep Cleaning',
    priceLabel: '₹2,999',
    baseAmount: 2999,
    subtitle: 'Starting at ₹2,999 · Includes FREE 3-Seater Sofa Cleaning',
    category: 'full_home',
    highlight: 'Complete living, bedroom, kitchen, bathroom & balcony care',
  },
  {
    id: '2bhk',
    name: '2 BHK Full Home Deep Cleaning',
    priceLabel: '₹4,599',
    baseAmount: 4599,
    subtitle: 'Starting at ₹4,599 · Includes FREE 3-Seater Sofa Cleaning',
    category: 'full_home',
    highlight: 'Most booked package across Ahmedabad apartments',
  },
  {
    id: '3bhk',
    name: '3 BHK Full Home Deep Cleaning',
    priceLabel: '₹7,399',
    baseAmount: 7399,
    subtitle: 'Starting at ₹7,399 · Includes FREE 3-Seater Sofa Cleaning',
    category: 'full_home',
    highlight: 'Deep multi-room scrubbing with machine floor cleaning',
  },
  {
    id: '4bhk',
    name: '4 BHK / Bungalow / Villa',
    priceLabel: 'Custom Quote',
    subtitle: 'Quote after Free Home Visit · Includes FREE 3-Seater Sofa Cleaning',
    category: 'full_home',
    highlight: 'Tailored crew size and checklist after free site inspection',
  },
];

export const ADDON_SERVICES: PackageItem[] = [
  {
    id: 'bathroom',
    name: 'Bathroom Deep Cleaning',
    priceLabel: '₹499',
    baseAmount: 499,
    subtitle: 'Hard-water descaling, tiles, mirrors, fittings & sanitization',
    category: 'addon',
  },
  {
    id: 'kitchen',
    name: 'Kitchen Deep Cleaning',
    priceLabel: '₹1,399',
    baseAmount: 1399,
    subtitle: 'Oil & grease removal from stove, tiles, cabinets, sink & platform',
    category: 'addon',
  },
  {
    id: 'sofa',
    name: 'Sofa Shampooing',
    priceLabel: '₹499',
    baseAmount: 499,
    subtitle: '₹499 for 3-Seater · ₹150 per extra seat',
    category: 'addon',
  },
  {
    id: 'mattress',
    name: 'Mattress Cleaning',
    priceLabel: '₹449',
    baseAmount: 449,
    subtitle: 'Vacuuming, stain removal, shampooing & sanitization',
    category: 'addon',
  },
  {
    id: 'curtain',
    name: 'Curtain Cleaning',
    priceLabel: '₹199',
    baseAmount: 199,
    subtitle: '₹199 per panel · Dust extraction & steam freshening',
    category: 'addon',
  },
  {
    id: 'carpet-chair',
    name: 'Carpet / Chair Cleaning',
    priceLabel: '₹299',
    baseAmount: 299,
    subtitle: 'Deep foam wash & quick extraction for rugs or dining chairs',
    category: 'addon',
  },
];

export const BOOKABLE_SERVICES = [
  '1 RK Full Home Deep Cleaning',
  '1 BHK Full Home Deep Cleaning',
  '2 BHK Full Home Deep Cleaning',
  '3 BHK Full Home Deep Cleaning',
  '4 BHK / Bungalow / Villa (Quote after Free Visit)',
  'Kitchen Deep Cleaning',
  'Bathroom Deep Cleaning',
  'Sofa Shampooing (3-Seater)',
  'Mattress Cleaning',
  'Curtain Cleaning',
  'Carpet / Chair Cleaning',
] as const;

export const INCLUDED_SECTIONS = [
  {
    title: 'Living Room & Bedrooms',
    items: [
      'Ceiling cobweb removal, fan blades, switchboards & AC exterior dusting',
      'Window glass, tracks, grills, doors & wardrobe exteriors wiped clean',
      'Dry vacuuming & deep floor scrubbing with safe cleaning solutions',
      'Complimentary 3-seater sofa shampooing on every Full Home package',
    ],
  },
  {
    title: 'Kitchen Deep Cleaning',
    items: [
      'Heavy grease & oil removal from gas stove, chimney exterior & backsplash tiles',
      'Granite platform scrubbing, sink descaling & chrome tap polishing',
      'Exterior wiping of modular cabinets, drawers, loft doors & exhaust fan',
      'Kitchen floor degreasing and corner sanitation',
    ],
  },
  {
    title: 'Bathroom Deep Cleaning',
    items: [
      'Hard-water stain & limescale removal from taps, showers & glass partitions',
      'Deep scrubbing of wall tiles, grout lines, floor & drain traps',
      'WC pot, seat, washbasin & mirror sparkling disinfection',
      'Exhaust fan, door & ceiling cobweb cleaning',
    ],
  },
  {
    title: 'Balcony & Utility Area',
    items: [
      'Railings, sliding door channels & window panes cleaned thoroughly',
      'Floor scrubbing to remove dust, bird droppings & stubborn marks',
      'Exterior utility sink and wall tile wipe-down',
    ],
  },
];

export const PACKAGE_TERMS = [
  'Only a 3-seater sofa shampooing is included FREE with Full Home Deep Cleaning.',
  'Larger sofas are charged at ₹150 per extra seat.',
  'Mattress cleaning (₹449) and Curtain cleaning (₹199 per panel) are charged separately.',
  'All prices shown are starting rates in INR (₹) and are negotiable based on home condition.',
  'Free home visit provided before work begins with zero advance payment required.',
];

export const BEFORE_AFTER_GALLERY: BeforeAfterItem[] = [
  {
    id: 'kitchen-transform',
    title: 'Kitchen Degreasing & Restoration',
    location: 'Vastrapur, Ahmedabad',
    duration: '3.5 hrs',
    beforeImage: ASSETS.kitchenBefore,
    afterImage: ASSETS.kitchenAfter,
    summary: 'Burner grease, backsplash oil splatters, and granite stains completely lifted.',
  },
  {
    id: 'bathroom-transform',
    title: 'Bathroom Hard-Water Descaling',
    location: 'Bodakdev, Ahmedabad',
    duration: '2 hrs',
    beforeImage: ASSETS.bathroomBefore,
    afterImage: ASSETS.bathroomAfter,
    summary: 'Cloudy limescale removed from shower glass, chrome fittings, and tile grout.',
  },
];

export const INITIAL_TESTIMONIALS: Testimonial[] = [
  {
    id: 'rev-1',
    name: 'Priya Shah',
    area: 'Vastrapur, Ahmedabad',
    service: '2 BHK Full Home Deep Cleaning',
    rating: 5,
    date: 'Nov 2026',
    comment:
      'Booked for our flat near Vastrapur Lake. The team arrived on time, cleaned every kitchen tile and bathroom glass, and even shampooed our 3-seater sofa for free. No advance payment asked.',
  },
  {
    id: 'rev-2',
    name: 'Hitesh Patel',
    area: 'Prahlad Nagar, Ahmedabad',
    service: 'Kitchen & Bathroom Deep Cleaning',
    rating: 5,
    date: 'Dec 2026',
    comment:
      'The hard-water marks on our bathroom glass partition are completely gone. Very polite crew, transparent pricing, and spotless finishing.',
  },
  {
    id: 'rev-3',
    name: 'Neha Desai',
    area: 'Satellite, Ahmedabad',
    service: '3 BHK Full Home Deep Cleaning',
    rating: 5,
    date: 'Dec 2026',
    comment:
      'Got our home cleaned before a family function. Floors shone like new and the sofa looked refreshed. Best value home cleaning service in Ahmedabad.',
  },
];

export const TIME_SLOTS = [
  '09:00 AM',
  '11:00 AM',
  '02:00 PM',
  '04:00 PM',
] as const;

export const CHECKLIST_TASKS = [
  { key: 'livingRoom', label: 'Living Room' },
  { key: 'kitchen', label: 'Kitchen' },
  { key: 'bathroom', label: 'Bathroom' },
  { key: 'freeSofa', label: 'Free 3-Seater Sofa' },
] as const;

export function getEstimatedPrice(serviceName: string): string {
  const lower = serviceName.toLowerCase();
  const all = [...FULL_HOME_PACKAGES, ...ADDON_SERVICES];
  const matched = all.find((item) => lower.includes(item.name.toLowerCase()) || item.name.toLowerCase().includes(lower));
  if (matched?.baseAmount) {
    return String(matched.baseAmount);
  }
  if (lower.includes('sofa')) return '499';
  return '';
}
