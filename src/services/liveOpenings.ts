import {
  CompanyDataStore,
  CompanyLiveSyncResult,
  GoogleApiConfig,
  JobOpening,
  LiveSearchProvider,
  PlatformKey,
  RawLiveJob,
} from '../data/types';
import {
  mergeLiveJobsIntoCompanyStore,
  recordFullSyncMeta,
  saveCompanyStore,
} from './companyStore';
import { analyzeJdLocally, analyzeJdWithGemini } from './googleApi';

interface CompanySearchProfile {
  primaryQuery: string;
  matchTokens: string[];
  locationHint: string;
}

/**
 * Tailored queries + fuzzy company-name matchers including former/alias names
 * so live results for Mahindra CIE / Rajkumar Forge / SSM etc. aren't missed.
 */
const COMPANY_SEARCH_PROFILES: Record<string, CompanySearchProfile> = {
  'bharat-forge': {
    primaryQuery: 'Bharat Forge',
    matchTokens: ['bharat forge', 'kalyani'],
    locationHint: 'Pune',
  },
  'cie-automotive': {
    primaryQuery: 'CIE Automotive India',
    matchTokens: ['cie automotive', 'mahindra cie', 'cie forging', 'cie'],
    locationHint: 'Pune',
  },
  'kalyani-technoforge': {
    primaryQuery: 'Kalyani Technoforge',
    matchTokens: ['kalyani technoforge', 'ktfl'],
    locationHint: 'Pune',
  },
  'western-heat-forge': {
    primaryQuery: 'Western Heat & Forge',
    matchTokens: ['western heat', 'whf'],
    locationHint: 'Pune',
  },
  'sb-forgetech': {
    primaryQuery: 'S. B. Forgetech',
    matchTokens: ['forgetech', 'sb forgetech', 's.b. forgetech', 's b forgetech', 'precicomp'],
    locationHint: 'Pune',
  },
  'krishanveer-forge': {
    primaryQuery: 'Krishanveer Forge',
    matchTokens: ['krishanveer', 'rajkumar forge'],
    locationHint: 'Pune',
  },
  'ssm-forge': {
    primaryQuery: 'SSM Forge',
    matchTokens: ['ssm forge', 'siddheshwari metal'],
    locationHint: 'Pune',
  },
};

export function hasLiveApiConfigured(config: GoogleApiConfig): boolean {
  return Boolean(
    config.jsearchApiKey.trim() ||
      (config.adzunaAppId.trim() && config.adzunaAppKey.trim()) ||
      config.joobleApiKey.trim() ||
      config.serpapiKey.trim() ||
      (config.customSearchApiKey.trim() && config.customSearchCx.trim())
  );
}

export function getActiveProviderLabel(config: GoogleApiConfig): string | null {
  const map: Record<Exclude<LiveSearchProvider, 'auto'>, { ok: boolean; label: string }> = {
    jsearch: { ok: Boolean(config.jsearchApiKey.trim()), label: 'JSearch (RapidAPI)' },
    adzuna: {
      ok: Boolean(config.adzunaAppId.trim() && config.adzunaAppKey.trim()),
      label: 'Adzuna India',
    },
    jooble: { ok: Boolean(config.joobleApiKey.trim()), label: 'Jooble API' },
    serpapi: { ok: Boolean(config.serpapiKey.trim()), label: 'SerpApi Google Jobs' },
    google_cse: {
      ok: Boolean(config.customSearchApiKey.trim() && config.customSearchCx.trim()),
      label: 'Google Custom Search',
    },
  };

  if (config.liveProvider !== 'auto') {
    return map[config.liveProvider].ok ? map[config.liveProvider].label : null;
  }
  const order: Array<Exclude<LiveSearchProvider, 'auto'>> = [
    'jsearch',
    'adzuna',
    'jooble',
    'serpapi',
    'google_cse',
  ];
  const hit = order.find((k) => map[k].ok);
  return hit ? map[hit].label : null;
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function detectPlatform(source: string, url: string): PlatformKey {
  const s = `${source} ${url}`.toLowerCase();
  if (s.includes('naukri')) return 'naukri';
  if (s.includes('linkedin')) return 'linkedin';
  if (s.includes('indeed')) return 'indeed';
  if (s.includes('glassdoor')) return 'glassdoor';
  if (s.includes('foundit') || s.includes('monster')) return 'foundit';
  return 'official';
}

function mapEmploymentType(raw: string): JobOpening['employmentType'] {
  const lower = raw.toLowerCase();
  if (lower.includes('trainee') || lower.includes('intern') || lower.includes('get')) {
    return 'Trainee / GET';
  }
  if (lower.includes('contract') || lower.includes('temp')) {
    return 'Contract';
  }
  return 'Full-Time';
}

function belongsToCompany(raw: RawLiveJob, company: CompanyDataStore): boolean {
  const profile = COMPANY_SEARCH_PROFILES[company.id];
  const haystack = normalize(`${raw.companyName} ${raw.title} ${raw.url}`);
  const tokens = profile?.matchTokens ?? [normalize(company.shortName)];
  return tokens.some((tok) => {
    const normTok = normalize(tok);
    if (!normTok) return false;
    if (normTok.length <= 3) {
      return new RegExp(`\\b${normTok}\\b`).test(haystack);
    }
    return haystack.includes(normTok);
  });
}

function isDuplicateOpening(existing: JobOpening[], candidate: RawLiveJob): boolean {
  const candId = candidate.externalId?.trim();
  const candUrl = candidate.url?.trim().toLowerCase();
  const candTitle = normalize(candidate.title);
  const candLoc = normalize(candidate.location).split(' ')[0] ?? '';

  return existing.some((job) => {
    if (candId && job.externalId && job.externalId === candId) return true;
    if (candUrl && job.externalUrl && job.externalUrl.toLowerCase() === candUrl) return true;
    const jobTitle = normalize(job.title);
    if (jobTitle === candTitle) {
      const jobLoc = normalize(job.location);
      if (!candLoc || !jobLoc || jobLoc.includes(candLoc)) return true;
    }
    return false;
  });
}

async function enrichRawJob(
  raw: RawLiveJob,
  company: CompanyDataStore,
  config: GoogleApiConfig,
  syncedAt: string
): Promise<JobOpening> {
  const combinedText = `${raw.title}\n${raw.companyName}\n${raw.location}\n${raw.description}`;
  let analyzed;
  if (config.geminiApiKey.trim() && raw.description.length > 60) {
    try {
      analyzed = await analyzeJdWithGemini(combinedText, config, raw.title);
    } catch {
      analyzed = analyzeJdLocally(combinedText, raw.title);
    }
  } else {
    analyzed = analyzeJdLocally(combinedText, raw.title);
  }

  const platform = detectPlatform(raw.source, raw.url);
  const cleanSummary =
    raw.description.length > 260
      ? raw.description.slice(0, 260).trim() + '…'
      : raw.description || `Live opening fetched via ${raw.provider} (${raw.source}).`;

  const slugHash = Math.abs(
    `${raw.externalId}:${raw.title}`.split('').reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 7)
  );

  return {
    id: `${company.slug}-live-${slugHash}`,
    title: raw.title || analyzed.jobTitle,
    department: analyzed.department,
    location: raw.location || company.plantLocations[0] || company.headquarters,
    experienceRange: analyzed.experienceRange,
    minExpYears: analyzed.minExpYears,
    maxExpYears: analyzed.maxExpYears,
    qualifications: analyzed.qualifications,
    platformsFound: [platform],
    primarySource: platform,
    summary: cleanSummary,
    responsibilities: analyzed.recommendations.slice(0, 3),
    mappedSkillIds: analyzed.matchedCanonicalSkillIds,
    rawKeywords: [
      ...analyzed.technicalSkills,
      ...analyzed.certificationsAndStandards,
      ...analyzed.toolsAndSoftware,
    ].slice(0, 10),
    terminologyNotes: `Live synced from ${raw.source || raw.provider} via ${raw.provider} (${
      analyzed.analysisMode === 'gemini-live' ? 'Gemini AI mapped' : 'Local NLP mapped'
    }).`,
    postingDateLabel: raw.postedAt || 'Live Opening',
    employmentType: mapEmploymentType(raw.employmentType),
    googleCtsCategory: analyzed.googleCtsCategory,
    isLiveSynced: true,
    externalId: raw.externalId || raw.url,
    externalUrl: raw.url || undefined,
    salaryText: raw.salaryText,
    syncedAt,
    liveProvider: raw.provider,
  };
}

/**
 * Fetches live openings for a single company through the Vite API proxy (/api/live-openings),
 * filters & deduplicates them, extracts skills, stores new openings in the database
 * (localStorage + data/forge-live-db.json), and returns the updated company store.
 */
export async function syncCompanyLiveOpenings(
  company: CompanyDataStore,
  config: GoogleApiConfig
): Promise<CompanyLiveSyncResult> {
  const syncedAt = new Date().toISOString();

  if (!hasLiveApiConfigured(config)) {
    return {
      companyId: company.id,
      companyName: company.shortName,
      updatedCompany: company,
      newJobsCount: 0,
      scannedCount: 0,
      matchedCount: 0,
      syncedAt,
      needsApiKey: true,
      error:
        'Add a free Live Job Search API key (JSearch RapidAPI, Adzuna India, Jooble, SerpApi, or Google CSE) in Settings to pull live openings.',
    };
  }

  const profile = COMPANY_SEARCH_PROFILES[company.id];
  const query = profile?.primaryQuery ?? company.shortName;

  try {
    const res = await fetch('/api/live-openings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: config.liveProvider,
        companyName: company.name,
        query,
        location: profile?.locationHint ?? 'Pune',
        config: {
          jsearchApiKey: config.jsearchApiKey,
          adzunaAppId: config.adzunaAppId,
          adzunaAppKey: config.adzunaAppKey,
          joobleApiKey: config.joobleApiKey,
          joobleHost: config.joobleHost,
          serpapiKey: config.serpapiKey,
          customSearchApiKey: config.customSearchApiKey,
          customSearchCx: config.customSearchCx,
        },
      }),
    });

    const data = (await res.json()) as {
      provider?: string;
      providerLabel?: string;
      jobs?: RawLiveJob[];
      message?: string;
      error?: string;
    };

    if (!res.ok) {
      return {
        companyId: company.id,
        companyName: company.shortName,
        updatedCompany: company,
        newJobsCount: 0,
        scannedCount: 0,
        matchedCount: 0,
        syncedAt,
        needsApiKey: data.error === 'NO_PROVIDER_CONFIGURED',
        error: data.message || `Live search failed (${res.status})`,
      };
    }

    const rawJobs = Array.isArray(data.jobs) ? data.jobs : [];
    const matched = rawJobs.filter((j) => j.title && belongsToCompany(j, company));
    const novel = matched.filter((j) => !isDuplicateOpening(company.jobOpenings, j));

    // Cap per-sync enrichments at 8 jobs per company to protect Gemini quota
    const toInsert = novel.slice(0, 8);
    const converted: JobOpening[] = [];
    for (const raw of toInsert) {
      converted.push(await enrichRawJob(raw, company, config, syncedAt));
    }

    let updatedCompany: CompanyDataStore;
    if (converted.length > 0) {
      updatedCompany = mergeLiveJobsIntoCompanyStore(company.id, converted, syncedAt);
    } else {
      updatedCompany = { ...company, lastLiveSyncAt: syncedAt };
      saveCompanyStore(updatedCompany, true);
    }

    return {
      companyId: company.id,
      companyName: company.shortName,
      updatedCompany,
      newJobsCount: converted.length,
      scannedCount: rawJobs.length,
      matchedCount: matched.length,
      providerLabel: data.providerLabel || data.provider,
      syncedAt,
    };
  } catch (err) {
    return {
      companyId: company.id,
      companyName: company.shortName,
      updatedCompany: company,
      newJobsCount: 0,
      scannedCount: 0,
      matchedCount: 0,
      syncedAt,
      error:
        err instanceof Error
          ? err.message
          : 'Could not reach local /api/live-openings proxy. Make sure Vite dev server is running.',
    };
  }
}

export interface FullSyncProgress {
  currentIndex: number;
  total: number;
  companyName: string;
  addedSoFar: number;
}

/**
 * Automates live openings sync sequentially across all 7 companies.
 */
export async function syncAllCompaniesLiveOpenings(
  companies: CompanyDataStore[],
  config: GoogleApiConfig,
  onProgress?: (p: FullSyncProgress) => void,
  onCompanyUpdated?: (updated: CompanyDataStore) => void
): Promise<{
  totalAdded: number;
  results: CompanyLiveSyncResult[];
  providerLabel?: string;
}> {
  const results: CompanyLiveSyncResult[] = [];
  let totalAdded = 0;
  let providerLabel: string | undefined;

  for (let i = 0; i < companies.length; i++) {
    const c = companies[i];
    onProgress?.({
      currentIndex: i + 1,
      total: companies.length,
      companyName: c.shortName,
      addedSoFar: totalAdded,
    });

    const result = await syncCompanyLiveOpenings(c, config);
    results.push(result);
    totalAdded += result.newJobsCount;
    if (result.providerLabel) providerLabel = result.providerLabel;

    if (result.newJobsCount > 0 || !result.error) {
      onCompanyUpdated?.(result.updatedCompany);
    }

    // Stop early if API key is missing so we don't repeat the same error 7x
    if (result.needsApiKey) break;

    // Gentle pacing between requests to respect free API rate limits
    if (i < companies.length - 1) {
      await new Promise((r) => setTimeout(r, 350));
    }
  }

  await recordFullSyncMeta({
    lastFullSyncAt: new Date().toISOString(),
    lastFullSyncAdded: totalAdded,
    lastProviderUsed: providerLabel,
  });

  return { totalAdded, results, providerLabel };
}
