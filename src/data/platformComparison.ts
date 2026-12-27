import { PlatformKey, PresenceStatus } from './types';

export interface PlatformMeta {
  key: PlatformKey;
  label: string;
  shortLabel: string;
  color: string;
  bgClass: string;
  textClass: string;
  description: string;
  typicalAudience: string;
  jdDepth: string;
  strengths: string[];
  limitations: string[];
}

export const PLATFORM_ORDER: PlatformKey[] = [
  'official',
  'naukri',
  'linkedin',
  'indeed',
  'glassdoor',
  'foundit',
];

export const PLATFORM_META: Record<PlatformKey, PlatformMeta> = {
  official: {
    key: 'official',
    label: 'Official Career Portals',
    shortLabel: 'Official',
    color: '#0f172a',
    bgClass: 'bg-slate-900',
    textClass: 'text-white',
    description: 'Corporate career pages, talent submission forms, or published direct HR/department emails.',
    typicalAudience: 'Freshers (GET), corporate roles, direct CV submissions',
    jdDepth: 'Varies wildly: role-specific (KTFL) vs email-only (Bharat Forge, S.B. Forgetech, SSM Forge)',
    strengths: [
      'Authoritative HR contacts, phone numbers, and fraud warnings (CIE)',
      'Exact technical capabilities, certifications (CQI-9, ISO/IEC 17025, IBR)',
      'Direct corporate/R&D roles (e.g., Differential Design, CAE)',
    ],
    limitations: [
      'Most companies lack a live searchable ATS listing shop-floor openings',
      'Rarely disclose salary bands or granular CNC/ITI trade requirements',
    ],
  },
  naukri: {
    key: 'naukri',
    label: 'Naukri.com',
    shortLabel: 'Naukri',
    color: '#2563eb',
    bgClass: 'bg-blue-600',
    textClass: 'text-white',
    description: 'India’s dominant manufacturing & engineering recruitment portal across Tier-1 and mid-sized plants.',
    typicalAudience: 'Shop-floor engineers, ITI trades, QA/QC, maintenance, costing, SAP executives',
    jdDepth: 'Highest technical specificity (exact machines, tools, year bands, certs)',
    strengths: [
      'Most complete keyword & machine lists (HMC, VTL, HPDC, CNC, Tool & Die)',
      'Explicit qualification tags (ITI Fitter/COPA, DME, B.E., ICWA/CMA)',
      'Active for 4/7 companies consistently, intermittent for 3/7 SMEs',
    ],
    limitations: [
      'Dual-brand fragmentation ("Mahindra CIE" vs "CIE Automotive India")',
      'Rarely surfaces strategic/global employer context or culture insights',
    ],
  },
  linkedin: {
    key: 'linkedin',
    label: 'LinkedIn',
    shortLabel: 'LinkedIn',
    color: '#0a66c2',
    bgClass: 'bg-sky-700',
    textClass: 'text-white',
    description: 'Professional networking & corporate hiring platform dominant for Tier-1 engineering, R&D & leadership.',
    typicalAudience: 'Mid-to-senior engineers, managers, R&D, international marketing, HR/IR',
    jdDepth: 'Strategic & business-oriented; lighter on machine acronyms',
    strengths: [
      'Best for leadership, EV/Defence/Aerospace strategy & global shared services (US Payroll/HRSD)',
      'Direct recruiter & Plant Head outreach even when SMEs post zero jobs',
      'Cleanest rebranding adoption (CIE Automotive India)',
    ],
    limitations: [
      'Very low activity for SME forging firms (S.B. Forgetech, Krishanveer, SSM Forge)',
      'Rarely captures ITI shop-floor trades (Fitter, Turner, Welder)',
    ],
  },
  indeed: {
    key: 'indeed',
    label: 'Indeed India',
    shortLabel: 'Indeed',
    color: '#1d4ed8',
    bgClass: 'bg-indigo-600',
    textClass: 'text-white',
    description: 'Aggregator pairing local plant-level job cards with rich employee reviews and salary ranges.',
    typicalAudience: 'Regional plant technicians, operators, local Pune/Rajkot job seekers',
    jdDepth: 'Moderate (condensed JDs enriched by employee reviews)',
    strengths: [
      'Honest shop-floor reviews (TPM learning, shift hours, month-end workload)',
      'Good regional visibility outside Pune (e.g., CIE Rajkot, KTFL Bhiwadi)',
    ],
    limitations: [
      'Frequently mirrors Naukri/consultant listings rather than original specs',
      'Near-zero footprint for specialized Bhosari/Chakan SMEs',
    ],
  },
  glassdoor: {
    key: 'glassdoor',
    label: 'Glassdoor',
    shortLabel: 'Glassdoor',
    color: '#059669',
    bgClass: 'bg-emerald-600',
    textClass: 'text-white',
    description: 'Employer review, interview experience, and salary transparency hub.',
    typicalAudience: 'Candidates researching culture, GET tests, and CTC benchmarks',
    jdDepth: 'Low for live JDs; high for interview prep & culture sentiment',
    strengths: [
      'Valuable GET interview patterns & compensation ranges (Bharat Forge, CIE, KTFL)',
      'Highlights shop-floor vs corporate hierarchy sentiment',
    ],
    limitations: [
      'Split profiles under legacy brand names (Mahindra CIE)',
      'Virtually unpopulated for S.B. Forgetech, Krishanveer Forge & SSM Forge',
    ],
  },
  foundit: {
    key: 'foundit',
    label: 'Foundit (Monster)',
    shortLabel: 'Foundit',
    color: '#7c3aed',
    bgClass: 'bg-violet-600',
    textClass: 'text-white',
    description: 'Legacy Monster India portal carrying syndicated core-sector & mid-level manufacturing jobs.',
    typicalAudience: 'Mid-career manufacturing, SCM, and finance/costing professionals',
    jdDepth: 'Low–Moderate (syndicated recruiter templates)',
    strengths: [
      'Periodic cross-posts for Tier-1 SCM, costing, and automotive engineering',
    ],
    limitations: [
      'Lowest freshness & smallest unique JD count across all 7 researched companies',
      'Almost no visibility for the bottom 4 priority SMEs/specialists',
    ],
  },
};

export const STATUS_META: Record<
  PresenceStatus,
  { label: string; short: string; bgClass: string; textClass: string; borderClass: string; score: number }
> = {
  active: {
    label: 'Active Listings',
    short: 'Active',
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-800',
    borderClass: 'border-emerald-200',
    score: 100,
  },
  direct_email: {
    label: 'Direct HR Email / Info',
    short: 'Direct HR',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-800',
    borderClass: 'border-amber-200',
    score: 75,
  },
  occasional: {
    label: 'Occasional / Fluctuating',
    short: 'Occasional',
    bgClass: 'bg-sky-50',
    textClass: 'text-sky-800',
    borderClass: 'border-sky-200',
    score: 55,
  },
  reviews_only: {
    label: 'Reviews / Info Only',
    short: 'Reviews Only',
    bgClass: 'bg-indigo-50',
    textClass: 'text-indigo-800',
    borderClass: 'border-indigo-200',
    score: 35,
  },
  minimal: {
    label: 'Minimal / Unverified',
    short: 'Minimal',
    bgClass: 'bg-slate-100',
    textClass: 'text-slate-600',
    borderClass: 'border-slate-200',
    score: 15,
  },
};

export const CROSS_PLATFORM_INSIGHTS = {
  headlineFindings: [
    {
      title: 'Two Distinct Hiring Playbooks',
      detail: 'Tier-1 & Mid-Large firms (Bharat Forge, CIE Automotive, Kalyani Technoforge, WHF) actively syndicate structured JDs on Naukri/LinkedIn/Indeed. Mid-sized specialists & SMEs (S.B. Forgetech, Krishanveer Forge, SSM Forge) rely heavily on direct HR email, referrals, and local Bhosari/Chakan walk-ins.',
    },
    {
      title: 'Naukri Dominates Technical Keyword Density',
      detail: 'Across every company that posts externally, Naukri JDs contain 2–3× more specific technical terminology (machine acronyms like HMC/VTL/VMC, trade labels like Fitter/Turner/COPA, lab specs like NDT/7QC/8D) than corporate career sites or LinkedIn.',
    },
    {
      title: 'Legacy & Sister-Concern Naming Traps',
      detail: '4 of 7 companies carry critical alias names: Mahindra CIE → CIE Automotive India, Rajkumar Forge → Krishanveer Forge, S.B. Engineers / S.B. Precicomp → S.B. Forgetech, and Shree Siddheshwari Metal Forging → SSM Forge. Searching only one name misses live data.',
    },
    {
      title: 'Automotive vs. Heavy Non-Auto Skill Split',
      detail: 'Automotive-focused forgers (Bharat Forge, CIE, KTFL) emphasize IATF 16949, APQP/PPAP, TPM, Poka-Yoke & HPDC/EV. Heavy industrial & Oil & Gas specialists (WHF, Krishanveer, SSM Forge) emphasize Open-Die/1600T presses, NDT (UT/MPI), IBR, ANSI B16.11, and Weld Cladding.',
    },
  ],
  platformVsKeywordThemes: [
    { platform: 'Official', technicalDepth: 55, businessStrategy: 80, blueCollarVisibility: 25, salaryCultureData: 30 },
    { platform: 'Naukri', technicalDepth: 96, businessStrategy: 58, blueCollarVisibility: 92, salaryCultureData: 50 },
    { platform: 'LinkedIn', technicalDepth: 68, businessStrategy: 95, blueCollarVisibility: 20, salaryCultureData: 45 },
    { platform: 'Indeed', technicalDepth: 65, businessStrategy: 40, blueCollarVisibility: 78, salaryCultureData: 88 },
    { platform: 'Glassdoor', technicalDepth: 40, businessStrategy: 55, blueCollarVisibility: 35, salaryCultureData: 92 },
    { platform: 'Foundit', technicalDepth: 50, businessStrategy: 52, blueCollarVisibility: 30, salaryCultureData: 32 },
  ],
};
