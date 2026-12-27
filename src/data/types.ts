export type PlatformKey =
  | 'official'
  | 'linkedin'
  | 'naukri'
  | 'indeed'
  | 'glassdoor'
  | 'foundit';

export type PresenceStatus =
  | 'active'          // Regularly posts live roles
  | 'occasional'      // Periodic/intermittent postings
  | 'reviews_only'    // Company profile / reviews exist, rare direct job posts
  | 'minimal'         // Very limited footprint / unverified indirect listings
  | 'direct_email';   // Official route uses email submission rather than ATS portal

export type SkillCategory =
  | 'forging_metallurgy'
  | 'machining_tooling'
  | 'quality_standards'
  | 'maintenance_automation'
  | 'software_erp_cad'
  | 'supply_chain_business'
  | 'soft_leadership';

export type TaxonomySource = 'O*NET' | 'ESCO' | 'ASDC India' | 'Google CTS' | 'Industry Std';

export interface CanonicalSkill {
  id: string;
  name: string;
  category: SkillCategory;
  aliases: string[];
  taxonomySource: TaxonomySource;
  taxonomyCode: string;
  description: string;
}

export interface PlatformPresence {
  platform: PlatformKey;
  label: string;
  status: PresenceStatus;
  url: string;
  searchQuery: string;
  estimatedActivity: string;
  postingStyle: string;
  notes: string;
  rating?: number;
  lastVerified: string;
}

export interface JobOpening {
  id: string;
  title: string;
  department: 'Production' | 'Quality & Metallurgy' | 'Maintenance' | 'Design / R&D' | 'Supply Chain' | 'Sales & Marketing' | 'HR & Admin' | 'Finance & Costing' | 'Operations';
  location: string;
  experienceRange: string;
  minExpYears: number;
  maxExpYears: number;
  qualifications: string[];
  platformsFound: PlatformKey[];
  primarySource: PlatformKey;
  summary: string;
  responsibilities: string[];
  mappedSkillIds: string[];
  rawKeywords: string[];
  terminologyNotes: string;
  postingDateLabel: string;
  employmentType: 'Full-Time' | 'Trainee / GET' | 'Contract';
  /** Google Cloud Talent Solution aligned occupation category */
  googleCtsCategory: string;
  isUserAdded?: boolean;
  /** True when discovered & saved automatically by the Live Openings sync */
  isLiveSynced?: boolean;
  /** External job identifier from JSearch / Adzuna / Jooble / SerpApi / CSE for deduplication */
  externalId?: string;
  /** Direct URL to the live posting */
  externalUrl?: string;
  /** Optional salary text returned by live job APIs */
  salaryText?: string;
  /** ISO timestamp when this opening was synced into the database */
  syncedAt?: string;
  /** Live API provider name */
  liveProvider?: string;
}

export interface PlatformJDComparison {
  platform: PlatformKey;
  toneAndFormat: string;
  keywordEmphasis: string[];
  qualificationFraming: string;
  experienceFraming: string;
  missingOrUniqueDetails: string;
  completenessScore: number; // 0-100
}

export interface CompanySkillMapping {
  skillId: string;
  frequencyScore: number; // 1-100 prominence in this company's JDs
  priorityLevel: 'Core' | 'Important' | 'Emerging';
  platformsObserved: PlatformKey[];
  roleContexts: string[];
}

export interface CompanyDataStore {
  id: string;
  slug: string;
  priority: number;
  name: string;
  shortName: string;
  formerName?: string;
  group?: string;
  tier: 'Tier-1 Global Leader' | 'Tier-1 Automotive Group' | 'Mid-Large Specialist' | 'Mid-Sized Specialist' | 'Public Open-Die Specialist' | 'Precision Closed-Die SME';
  headquarters: string;
  plantLocations: string[];
  founded?: string;
  specialties: string[];
  sectorsServed: string[];
  capacitySummary: string;
  certifications: string[];
  officialWebsite: string;
  careersPageUrl: string;
  hrEmail?: string;
  hrPhone?: string;
  hrContactNote: string;
  portalSummary: string;
  accentColor: string;
  /** Per-company recruitment platform audit */
  platforms: PlatformPresence[];
  /** Representative researched job descriptions (aligned with CTS schema) */
  jobOpenings: JobOpening[];
  /** Company-specific skill mapping with frequency & context */
  skillMappings: CompanySkillMapping[];
  /** Cross-platform JD similarities & differences */
  platformJdComparisons: PlatformJDComparison[];
  /** Key similarities across platforms */
  crossPlatformSimilarities: string[];
  /** Key differences across platforms */
  crossPlatformDifferences: string[];
  /** Distinct terminology/jargon used by this company */
  companyTerminology: { term: string; meaning: string }[];
  lastUpdated: string;
  lastLiveSyncAt?: string;
}

export type LiveSearchProvider =
  | 'auto'
  | 'jsearch'
  | 'adzuna'
  | 'jooble'
  | 'serpapi'
  | 'google_cse';

export interface GoogleApiConfig {
  geminiApiKey: string;
  geminiModel: string;
  customSearchApiKey: string;
  customSearchCx: string;
  /** Free live job search API keys (no credit card required for free tiers) */
  liveProvider: LiveSearchProvider;
  jsearchApiKey: string;
  adzunaAppId: string;
  adzunaAppKey: string;
  joobleApiKey: string;
  joobleHost: string;
  serpapiKey: string;
  /** Automation settings */
  autoSyncOnRefresh: boolean;
  syncCooldownMinutes: number;
  autoSyncIntervalMinutes: number;
}

export interface RawLiveJob {
  externalId: string;
  title: string;
  companyName: string;
  location: string;
  description: string;
  url: string;
  source: string;
  postedAt: string;
  employmentType: string;
  salaryText?: string;
  provider: string;
}

export interface CompanyLiveSyncResult {
  companyId: string;
  companyName: string;
  updatedCompany: CompanyDataStore;
  newJobsCount: number;
  scannedCount: number;
  matchedCount: number;
  providerLabel?: string;
  syncedAt: string;
  error?: string;
  needsApiKey?: boolean;
}

export interface AnalyzedJdResult {
  jobTitle: string;
  department: JobOpening['department'];
  experienceRange: string;
  minExpYears: number;
  maxExpYears: number;
  qualifications: string[];
  technicalSkills: string[];
  softSkills: string[];
  toolsAndSoftware: string[];
  certificationsAndStandards: string[];
  distinctTerminology: { term: string; note: string }[];
  matchedCanonicalSkillIds: string[];
  platformToneAssessment: string;
  googleCtsCategory: string;
  analysisMode: 'gemini-live' | 'local-nlp';
  recommendations: string[];
}

export type ActiveRoute =
  | { view: 'overview' }
  | { view: 'jobs-table' }
  | { view: 'company'; companyId: string; tab?: CompanyTab }
  | { view: 'comparison' }
  | { view: 'skills' }
  | { view: 'analyzer' }
  | { view: 'sources' };

export type CompanyTab = 'portals' | 'jobs' | 'skills' | 'diff' | 'store';
