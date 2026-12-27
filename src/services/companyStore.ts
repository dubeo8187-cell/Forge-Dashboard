import { BASE_COMPANIES } from '../data/companies';
import { CompanyDataStore, CompanySkillMapping, JobOpening, PlatformKey } from '../data/types';

const STORAGE_PREFIX = 'forge_company_store_v1_';

function storageKey(companyId: string): string {
  return `${STORAGE_PREFIX}${companyId}`;
}

export function loadCompanyStore(companyId: string): CompanyDataStore {
  const base = BASE_COMPANIES.find((c) => c.id === companyId);
  if (!base) {
    throw new Error(`Unknown company id: ${companyId}`);
  }
  try {
    const raw = localStorage.getItem(storageKey(companyId));
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<CompanyDataStore>;
    return {
      ...base,
      jobOpenings: Array.isArray(parsed.jobOpenings) ? parsed.jobOpenings : base.jobOpenings,
      skillMappings: Array.isArray(parsed.skillMappings) ? parsed.skillMappings : base.skillMappings,
      platforms: Array.isArray(parsed.platforms) ? parsed.platforms : base.platforms,
      lastUpdated: parsed.lastUpdated ?? base.lastUpdated,
      lastLiveSyncAt: parsed.lastLiveSyncAt ?? base.lastLiveSyncAt,
    };
  } catch {
    return base;
  }
}

export function loadAllCompanyStores(): CompanyDataStore[] {
  return BASE_COMPANIES.map((base) => loadCompanyStore(base.id));
}

export function saveCompanyStore(company: CompanyDataStore, syncToDisk = true): void {
  const payload = {
    jobOpenings: company.jobOpenings,
    skillMappings: company.skillMappings,
    platforms: company.platforms,
    lastUpdated: new Date().toISOString().slice(0, 10),
    lastLiveSyncAt: company.lastLiveSyncAt,
  };
  localStorage.setItem(storageKey(company.id), JSON.stringify(payload));

  if (syncToDisk) {
    void persistCompanyToDiskDb(company.id, payload);
  }
}

async function persistCompanyToDiskDb(
  companyId: string,
  payload: {
    jobOpenings: JobOpening[];
    skillMappings: CompanySkillMapping[];
    platforms: CompanyDataStore['platforms'];
    lastUpdated: string;
    lastLiveSyncAt?: string;
  }
): Promise<void> {
  try {
    await fetch(`/api/db/company/${encodeURIComponent(companyId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    // Graceful fallback when running as static build without Vite middleware
  }
}

export async function recordFullSyncMeta(meta: {
  lastFullSyncAt: string;
  lastFullSyncAdded: number;
  lastProviderUsed?: string;
}): Promise<void> {
  try {
    localStorage.setItem('forge_last_full_sync_meta_v1', JSON.stringify(meta));
    await fetch('/api/db/meta', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(meta),
    });
  } catch {
    // Ignore when static
  }
}

export function getLastFullSyncMeta(): {
  lastFullSyncAt?: string;
  lastFullSyncAdded?: number;
  lastProviderUsed?: string;
} {
  try {
    const raw = localStorage.getItem('forge_last_full_sync_meta_v1');
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/**
 * Hydrates all 7 company stores from the persistent local DB file (/api/db)
 * so synced jobs survive clearing browser cache or switching tabs/sessions.
 */
export async function hydrateStoresFromDiskDb(): Promise<{
  companies: CompanyDataStore[];
  syncMeta: { lastFullSyncAt?: string; lastFullSyncAdded?: number; lastProviderUsed?: string };
}> {
  const localCompanies = loadAllCompanyStores();
  try {
    const res = await fetch('/api/db');
    if (!res.ok) {
      return { companies: localCompanies, syncMeta: getLastFullSyncMeta() };
    }
    const db = (await res.json()) as {
      companies?: Record<
        string,
        {
          jobOpenings?: JobOpening[];
          skillMappings?: CompanySkillMapping[];
          platforms?: CompanyDataStore['platforms'];
          lastUpdated?: string;
          lastLiveSyncAt?: string;
        }
      >;
      syncMeta?: { lastFullSyncAt?: string; lastFullSyncAdded?: number; lastProviderUsed?: string };
    };

    const merged = BASE_COMPANIES.map((base) => {
      const diskSlice = db.companies?.[base.id];
      const localSlice = loadCompanyStore(base.id);
      if (!diskSlice || !Array.isArray(diskSlice.jobOpenings)) {
        return localSlice;
      }

      // Merge disk + local jobs without duplicating IDs/externalIds
      const seenKeys = new Set<string>();
      const combinedJobs: JobOpening[] = [];
      for (const job of [...diskSlice.jobOpenings, ...localSlice.jobOpenings]) {
        const key = job.externalId || job.id;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          combinedJobs.push(job);
        }
      }

      const next: CompanyDataStore = {
        ...base,
        jobOpenings: combinedJobs,
        skillMappings:
          Array.isArray(diskSlice.skillMappings) && diskSlice.skillMappings.length >= localSlice.skillMappings.length
            ? diskSlice.skillMappings
            : localSlice.skillMappings,
        platforms: Array.isArray(diskSlice.platforms) ? diskSlice.platforms : localSlice.platforms,
        lastUpdated: diskSlice.lastUpdated ?? localSlice.lastUpdated,
        lastLiveSyncAt: diskSlice.lastLiveSyncAt ?? localSlice.lastLiveSyncAt,
      };
      // Mirror merged copy into localStorage without bouncing back to disk
      saveCompanyStore(next, false);
      return next;
    });

    const syncMeta = db.syncMeta?.lastFullSyncAt ? db.syncMeta : getLastFullSyncMeta();
    if (syncMeta.lastFullSyncAt) {
      localStorage.setItem('forge_last_full_sync_meta_v1', JSON.stringify(syncMeta));
    }
    return { companies: merged, syncMeta };
  } catch {
    return { companies: localCompanies, syncMeta: getLastFullSyncMeta() };
  }
}

export function resetCompanyStore(companyId: string): CompanyDataStore {
  localStorage.removeItem(storageKey(companyId));
  void fetch(`/api/db/company/${encodeURIComponent(companyId)}`, { method: 'DELETE' }).catch(() => {});
  return loadCompanyStore(companyId);
}

function applyJobSkillMappings(
  existingMappings: CompanySkillMapping[],
  job: JobOpening
): CompanySkillMapping[] {
  const updatedMappings: CompanySkillMapping[] = existingMappings.map((m) => ({
    ...m,
    platformsObserved: [...m.platformsObserved],
    roleContexts: [...m.roleContexts],
  }));

  for (const skillId of job.mappedSkillIds) {
    const existing = updatedMappings.find((m) => m.skillId === skillId);
    if (existing) {
      existing.frequencyScore = Math.min(100, existing.frequencyScore + 5);
      const mergedPlatforms = new Set<PlatformKey>([
        ...existing.platformsObserved,
        ...job.platformsFound,
      ]);
      existing.platformsObserved = Array.from(mergedPlatforms);
      if (!existing.roleContexts.includes(job.title)) {
        existing.roleContexts = [...existing.roleContexts, job.title];
      }
    } else {
      updatedMappings.push({
        skillId,
        frequencyScore: 60,
        priorityLevel: 'Important',
        platformsObserved: [...job.platformsFound],
        roleContexts: [job.title],
      });
    }
  }
  return updatedMappings;
}

export function addJobToCompanyStore(
  companyId: string,
  newJob: Omit<JobOpening, 'id'>
): CompanyDataStore {
  const store = loadCompanyStore(companyId);
  const job: JobOpening = {
    ...newJob,
    id: `${store.slug}-user-${Date.now()}`,
    isUserAdded: true,
  };

  const next: CompanyDataStore = {
    ...store,
    jobOpenings: [job, ...store.jobOpenings],
    skillMappings: applyJobSkillMappings(store.skillMappings, job),
    lastUpdated: new Date().toISOString().slice(0, 10),
  };
  saveCompanyStore(next);
  return next;
}

/**
 * Bulk-adds newly discovered live openings into a company's isolated store
 * and persists both to localStorage and the local disk database (data/forge-live-db.json).
 */
export function mergeLiveJobsIntoCompanyStore(
  companyId: string,
  newJobs: JobOpening[],
  syncedAt: string
): CompanyDataStore {
  const store = loadCompanyStore(companyId);
  let skillMappings = store.skillMappings;
  for (const job of newJobs) {
    skillMappings = applyJobSkillMappings(skillMappings, job);
  }

  const next: CompanyDataStore = {
    ...store,
    jobOpenings: [...newJobs, ...store.jobOpenings],
    skillMappings,
    lastUpdated: new Date().toISOString().slice(0, 10),
    lastLiveSyncAt: syncedAt,
  };
  saveCompanyStore(next, true);
  return next;
}

export function deleteJobFromCompanyStore(companyId: string, jobId: string): CompanyDataStore {
  const store = loadCompanyStore(companyId);
  const next: CompanyDataStore = {
    ...store,
    jobOpenings: store.jobOpenings.filter((j) => j.id !== jobId),
    lastUpdated: new Date().toISOString().slice(0, 10),
  };
  saveCompanyStore(next);
  return next;
}

export function hasCustomEdits(companyId: string): boolean {
  return localStorage.getItem(storageKey(companyId)) !== null;
}
