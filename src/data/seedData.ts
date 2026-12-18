import {
  CatalogProduct,
  Inquiry,
  ServiceItem,
  ServiceReview,
  Stylist,
  UserAccount,
} from '../types';
import { simpleHash } from '../utils/format';

// Verified Pexels real human photography URLs (no AI-generated images).
export const PHOTOS = {
  heroSalon:
    'https://images.pexels.com/photos/7755536/pexels-photo-7755536.jpeg?auto=compress&cs=tinysrgb&w=1400',
  authStudio:
    'https://images.pexels.com/photos/15420320/pexels-photo-15420320.jpeg?auto=compress&cs=tinysrgb&w=1200',
  wigInstall:
    'https://images.pexels.com/photos/6923241/pexels-photo-6923241.jpeg?auto=compress&cs=tinysrgb&w=900',
  knotlessWithAttach:
    'https://images.pexels.com/photos/8422336/pexels-photo-8422336.jpeg?auto=compress&cs=tinysrgb&w=900',
  knotlessWithoutAttach:
    'https://images.pexels.com/photos/36587243/pexels-photo-36587243.jpeg?auto=compress&cs=tinysrgb&w=900',
  packingGel:
    'https://images.pexels.com/photos/5319504/pexels-photo-5319504.jpeg?auto=compress&cs=tinysrgb&w=900',
  revamping:
    'https://images.pexels.com/photos/3993328/pexels-photo-3993328.jpeg?auto=compress&cs=tinysrgb&w=900',
  classicBraid:
    'https://images.pexels.com/photos/7446909/pexels-photo-7446909.jpeg?auto=compress&cs=tinysrgb&w=900',
  femaleStyling:
    'https://images.pexels.com/photos/28743778/pexels-photo-28743778.jpeg?auto=compress&cs=tinysrgb&w=900',
  hairMaintenance:
    'https://images.pexels.com/photos/3993461/pexels-photo-3993461.jpeg?auto=compress&cs=tinysrgb&w=900',
  maleHaircut:
    'https://images.pexels.com/photos/4625626/pexels-photo-4625626.jpeg?auto=compress&cs=tinysrgb&w=900',
  childHaircut:
    'https://images.pexels.com/photos/36741613/pexels-photo-36741613.jpeg?auto=compress&cs=tinysrgb&w=900',
  longWavyHair:
    'https://images.pexels.com/photos/3880274/pexels-photo-3880274.jpeg?auto=compress&cs=tinysrgb&w=900',
  curlyWig:
    'https://images.pexels.com/photos/4718638/pexels-photo-4718638.jpeg?auto=compress&cs=tinysrgb&w=900',
  hairOilBottles:
    'https://images.pexels.com/photos/4408447/pexels-photo-4408447.jpeg?auto=compress&cs=tinysrgb&w=900',
  careProducts:
    'https://images.pexels.com/photos/7440140/pexels-photo-7440140.jpeg?auto=compress&cs=tinysrgb&w=900',
  salonInterior:
    'https://images.pexels.com/photos/13068377/pexels-photo-13068377.jpeg?auto=compress&cs=tinysrgb&w=900',
  salonChairs:
    'https://images.pexels.com/photos/7750137/pexels-photo-7750137.jpeg?auto=compress&cs=tinysrgb&w=900',
  stylistJane:
    'https://images.pexels.com/photos/3065017/pexels-photo-3065017.jpeg?auto=compress&cs=tinysrgb&w=700',
  stylistAmaka:
    'https://images.pexels.com/photos/14296197/pexels-photo-14296197.jpeg?auto=compress&cs=tinysrgb&w=700',
  stylistTunde:
    'https://images.pexels.com/photos/12706272/pexels-photo-12706272.jpeg?auto=compress&cs=tinysrgb&w=700',
  stylistChisom:
    'https://images.pexels.com/photos/5368632/pexels-photo-5368632.jpeg?auto=compress&cs=tinysrgb&w=700',
  fadeRear:
    'https://images.pexels.com/photos/6487911/pexels-photo-6487911.jpeg?auto=compress&cs=tinysrgb&w=900',
  kidChair:
    'https://images.pexels.com/photos/7697363/pexels-photo-7697363.jpeg?auto=compress&cs=tinysrgb&w=900',
};

export const STUDIO_BANK = {
  bankName: 'GTBank (Guaranty Trust Bank)',
  accountName: "Jane's World Beauty Studio",
  accountNumber: '0492817365',
};

export const STUDIO_CONTACT = {
  address: '14 Admiralty Way, Lekki Phase 1, Lagos, Nigeria',
  phone: '+234 809 555 0142',
  email: 'hello@janesworld.ng',
  whatsapp: '2348095550142',
  hours: 'Mon – Sat: 8:30 AM – 7:30 PM · Sun: 1:00 PM – 6:30 PM',
};

export const SEED_USERS: UserAccount[] = [
  {
    id: 'admin_jane',
    name: 'Jane Okafor (Admin)',
    email: 'admin@janesworld.ng',
    phone: '08095550142',
    passwordHash: simpleHash('JaneAdmin2026!'),
    role: 'admin',
    authMethod: 'email',
    referralCode: 'JW-JANE0001',
    joinedAt: '2025-01-10T09:00:00.000Z',
    avatarUrl: PHOTOS.stylistJane,
  },
];

export const SEED_SERVICES: ServiceItem[] = [
  {
    id: 'svc_wig_install',
    name: 'Wig & Frontal Installation',
    category: 'Wigs & Frontals',
    description:
      'Custom hairline plucking, HD lace melt, sleek cornrow base, and precision styling for a seamless scalp finish.',
    priceMin: 20000,
    priceMax: 25000,
    durationMins: 120,
    imageUrl: PHOTOS.wigInstall,
    rating: 4.9,
    reviewCount: 412,
    featured: true,
    active: true,
    tiers: [
      { label: 'Closure Wig Installation', price: 20000 },
      { label: '13x4 / 13x6 Frontal Installation', price: 25000 },
    ],
  },
  {
    id: 'svc_knotless_with_attach',
    name: 'Knotless Braid with Attachment',
    category: 'Braids',
    description:
      'Tension-free knotless braids finished with salon-supplied silky pre-stretched attachments in neat parted rows.',
    priceMin: 15000,
    priceMax: 15000,
    durationMins: 240,
    imageUrl: PHOTOS.knotlessWithAttach,
    rating: 4.9,
    reviewCount: 628,
    featured: true,
    active: true,
  },
  {
    id: 'svc_knotless_without_attach',
    name: 'Knotless Braid without Attachment',
    category: 'Braids',
    description:
      'Full-volume, extra-long bespoke knotless braiding session tailored with your own brought-in hair extensions and custom finishing.',
    priceMin: 30000,
    priceMax: 30000,
    durationMins: 300,
    imageUrl: PHOTOS.knotlessWithoutAttach,
    rating: 4.8,
    reviewCount: 284,
    featured: true,
    active: true,
  },
  {
    id: 'svc_packing_gel',
    name: 'Packing Gel',
    category: 'Styling',
    description:
      'Ultra-sleek edge-laid packing gel ponytail or sculpted low bun with heat-protected satin shine finish.',
    priceMin: 8000,
    priceMax: 8000,
    durationMins: 75,
    imageUrl: PHOTOS.packingGel,
    rating: 4.8,
    reviewCount: 319,
    featured: true,
    active: true,
  },
  {
    id: 'svc_revamping',
    name: 'Hair Revamping',
    category: 'Wigs & Frontals',
    description:
      'Deep clarifying wash, steam hydration bath, lace restoration, detangling, and bouncy blow-dry or silk press on tired wigs.',
    priceMin: 12000,
    priceMax: 12000,
    durationMins: 90,
    imageUrl: PHOTOS.revamping,
    rating: 4.9,
    reviewCount: 205,
    featured: false,
    active: true,
  },
  {
    id: 'svc_classic_braid',
    name: 'Classic Braid',
    category: 'Braids',
    description:
      'Timeless neat box braids, Ghana weaving, or sleek cornrow lines crafted for comfort, longevity, and scalp health.',
    priceMin: 10000,
    priceMax: 10000,
    durationMins: 180,
    imageUrl: PHOTOS.classicBraid,
    rating: 4.7,
    reviewCount: 374,
    featured: false,
    active: true,
  },
  {
    id: 'svc_female_styling',
    name: 'Female Hair Styling',
    category: 'Styling',
    description:
      'Event-ready curls, silk presses, bridal updos, wand waves, and tailored blow-outs designed to hold all day.',
    priceMin: 12000,
    priceMax: 12000,
    durationMins: 90,
    imageUrl: PHOTOS.femaleStyling,
    rating: 4.8,
    reviewCount: 291,
    featured: true,
    active: true,
  },
  {
    id: 'svc_hair_maintenance',
    name: 'Hair Maintenance',
    category: 'Hair Care',
    description:
      'Full scalp detox, nourishing wash, deep conditioning steam treatment, trim assessment, and protective moisture sealing.',
    priceMin: 10000,
    priceMax: 10000,
    durationMins: 75,
    imageUrl: PHOTOS.hairMaintenance,
    rating: 4.9,
    reviewCount: 198,
    featured: false,
    active: true,
  },
  {
    id: 'svc_men_haircut',
    name: 'Haircut for Men (Mature)',
    category: 'Haircuts',
    description:
      'Sharp fade, low cut, or sculpted Afro taper with precision razor lineup, hot towel finish, and beard trim option.',
    priceMin: 3000,
    priceMax: 3000,
    durationMins: 40,
    imageUrl: PHOTOS.maleHaircut,
    rating: 4.9,
    reviewCount: 540,
    featured: true,
    active: true,
  },
  {
    id: 'svc_child_haircut',
    name: 'Haircut for Children',
    category: 'Haircuts',
    description:
      'Gentle, patient, school-ready haircut for kids in a welcoming chair with clean edges and zero rush.',
    priceMin: 1500,
    priceMax: 1500,
    durationMins: 30,
    imageUrl: PHOTOS.childHaircut,
    rating: 4.9,
    reviewCount: 416,
    featured: false,
    active: true,
  },
];

export const SEED_CATALOG: CatalogProduct[] = [
  {
    id: 'cat_bone_straight_wig',
    name: 'Silk Bone Straight Frontal Wig',
    category: 'Wigs',
    description:
      '100% double-drawn Vietnamese human hair with transparent 13x4 HD lace ready for custom plucking and melt.',
    price: 145000,
    stock: 9,
    imageUrl: PHOTOS.longWavyHair,
    featured: true,
    lengthOrSize: '20 inches · 200% Density',
  },
  {
    id: 'cat_curly_bounce_wig',
    name: 'Water Curl Glueless Unit',
    category: 'Wigs',
    description:
      'Defined bouncy curl pattern with breathable stretch cap and pre-cut hairline for effortless everyday wear.',
    price: 118000,
    stock: 6,
    imageUrl: PHOTOS.curlyWig,
    featured: true,
    lengthOrSize: '16 inches · 180% Density',
  },
  {
    id: 'cat_raw_bundles',
    name: 'Raw Virgin Hair Bundles (3 pcs)',
    category: 'Hair Bundles',
    description:
      'Unprocessed tangle-free weft bundles with rich natural luster ideal for sew-ins, custom wigs, and styling.',
    price: 88000,
    stock: 14,
    imageUrl: PHOTOS.wigInstall,
    featured: true,
    lengthOrSize: '18" / 20" / 22" Set',
  },
  {
    id: 'cat_braid_attachment',
    name: 'Featherlight Pre-Stretched Attachment',
    category: 'Attachments',
    description:
      'Itch-free, hot-water-set braiding hair fibers formulated specifically for silky knotless braids.',
    price: 6500,
    stock: 48,
    imageUrl: PHOTOS.knotlessWithAttach,
    featured: false,
    lengthOrSize: '2 Packs · 26 inches',
  },
  {
    id: 'cat_growth_oil',
    name: 'Botanical Scalp & Growth Elixir',
    category: 'Hair Care Products',
    description:
      'Cold-pressed rosemary, castor, and jojoba oil blend formulated to nourish roots under braids and wigs.',
    price: 7500,
    stock: 32,
    imageUrl: PHOTOS.hairOilBottles,
    featured: false,
    lengthOrSize: '100 ml Dropper Bottle',
  },
  {
    id: 'cat_care_kit',
    name: 'Complete Wig & Hair Care Kit',
    category: 'Hair Care Products',
    description:
      'Sulfate-free hydrating shampoo, silk conditioner, heat protectant mist, and melting lace band.',
    price: 18500,
    stock: 21,
    imageUrl: PHOTOS.careProducts,
    featured: true,
    lengthOrSize: '4-Piece Studio Set',
  },
];

export const SEED_STYLISTS: Stylist[] = [
  {
    id: 'sty_jane',
    name: 'Jane Okafor',
    title: 'Founder & Lead Wig Specialist',
    specialties: ['Wigs & Frontals', 'Styling', 'Hair Care'],
    experienceYears: 10,
    bio: 'Known across Lagos for undetectable HD frontal melts, bespoke bridal styling, and restorative wig revamping.',
    imageUrl: PHOTOS.stylistJane,
    rating: 4.95,
    reviewCount: 482,
    completedJobs: 1840,
    recommended: true,
    active: true,
  },
  {
    id: 'sty_amaka',
    name: 'Amaka Eze',
    title: 'Senior Knotless & Braid Artist',
    specialties: ['Braids', 'Styling'],
    experienceYears: 7,
    bio: 'Master of lightweight, tension-free knotless braids, crisp parting geometry, and neat long-lasting weaving.',
    imageUrl: PHOTOS.stylistAmaka,
    rating: 4.92,
    reviewCount: 396,
    completedJobs: 1420,
    recommended: true,
    active: true,
  },
  {
    id: 'sty_tunde',
    name: 'Tunde Balogun',
    title: 'Master Barber & Kids Groomer',
    specialties: ['Haircuts'],
    experienceYears: 8,
    bio: 'Delivers razor-sharp skin fades, classic gentlemen cuts, and calm, patient haircuts for young boys.',
    imageUrl: PHOTOS.stylistTunde,
    rating: 4.9,
    reviewCount: 518,
    completedJobs: 2190,
    recommended: true,
    active: true,
  },
  {
    id: 'sty_chisom',
    name: 'Chisom Nwosu',
    title: 'Hair Maintenance & Styling Lead',
    specialties: ['Hair Care', 'Styling', 'Wigs & Frontals'],
    experienceYears: 6,
    bio: 'Focuses on healthy scalp therapy, sleek packing gel finishes, deep steam hydration, and natural hair care.',
    imageUrl: PHOTOS.stylistChisom,
    rating: 4.88,
    reviewCount: 274,
    completedJobs: 980,
    recommended: false,
    active: true,
  },
];

export const SEED_REVIEWS: ServiceReview[] = [
  {
    id: 'rev_1',
    userId: 'seed_user_1',
    userName: 'Adaeze M.',
    serviceId: 'svc_wig_install',
    serviceName: 'Wig & Frontal Installation',
    stylistId: 'sty_jane',
    stylistName: 'Jane Okafor',
    rating: 5,
    comment:
      'My frontal melt lasted over two weeks without lifting once. Easily the neatest installation in town.',
    createdAt: '2026-11-28T11:20:00.000Z',
  },
  {
    id: 'rev_2',
    userId: 'seed_user_2',
    userName: 'Kemi A.',
    serviceId: 'svc_knotless_with_attach',
    serviceName: 'Knotless Braid with Attachment',
    stylistId: 'sty_amaka',
    stylistName: 'Amaka Eze',
    rating: 5,
    comment:
      'Zero tension on my edges and the parts were razor clean. Booking and paying the 60% deposit online saved me hours.',
    createdAt: '2026-12-03T15:05:00.000Z',
  },
  {
    id: 'rev_3',
    userId: 'seed_user_3',
    userName: 'Ibrahim S.',
    serviceId: 'svc_men_haircut',
    serviceName: 'Haircut for Men (Mature)',
    stylistId: 'sty_tunde',
    stylistName: 'Tunde Balogun',
    rating: 5,
    comment:
      'Tunde gave me the cleanest low fade and lineup, and my six-year-old got his school cut right after without fuss.',
    createdAt: '2026-12-09T10:15:00.000Z',
  },
];

export const SEED_INQUIRIES: Inquiry[] = [
  {
    id: 'inq_1',
    name: 'Ngozi Uche',
    contact: '08031234567',
    subject: 'Bridal team booking availability',
    message: 'Do you accept early morning bridal wig installations for a group of four bridesmaids?',
    status: 'open',
    createdAt: '2026-12-16T08:40:00.000Z',
  },
];

export const TIME_SLOTS = [
  '09:00 AM',
  '10:30 AM',
  '12:00 PM',
  '01:30 PM',
  '03:00 PM',
  '04:30 PM',
  '06:00 PM',
];

export const STUDIO_POLICIES = [
  {
    title: '60% Upfront Deposit Policy',
    body: 'Every confirmed appointment requires a 60% upfront deposit via bank transfer receipt or checkout card. The remaining 40% balance may be scheduled in advance and settled on or before your appointment day.',
  },
  {
    title: '5% Refund Processing Fee',
    body: 'All approved refund requests carry a mandatory 5% processing fee deducted from the total confirmed amount paid. The remaining 95% net refund is processed to your nominated bank account after admin confirmation.',
  },
  {
    title: 'Rescheduling & Cancellations',
    body: 'You may request to reschedule any active appointment from your Appointments dashboard. Admin confirms all rescheduled slots based on stylist availability. Cancellations made before your slot remain eligible for refund minus the 5% fee.',
  },
  {
    title: 'Punctuality & Preparation',
    body: 'Please arrive at least 10 minutes before your confirmed time. For Hair Maintenance or Wig Revamping, kindly bring wigs at least 24 hours ahead when custom bleaching or deep steam restoration is requested.',
  },
  {
    title: 'Referrals & Community Rewards',
    body: 'Share your unique Jane’s World invite link or referral code with friends. Every new user who registers through your link is linked to your account for loyalty tracking and seasonal salon perks.',
  },
  {
    title: 'Privacy & Secure Checkout',
    body: 'Customer contact details and payment receipts are used strictly for appointment confirmation and service delivery. Card checkout in this studio preview is simulated and never stores full card numbers or CVV codes.',
  },
];
