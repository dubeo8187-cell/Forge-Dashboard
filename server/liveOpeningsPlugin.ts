import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

interface PersistedCompanySlice {
  jobOpenings: unknown[];
  skillMappings: unknown[];
  platforms?: unknown[];
  lastUpdated?: string;
  lastLiveSyncAt?: string;
}

interface PersistedDb {
  version: number;
  companies: Record<string, PersistedCompanySlice>;
  syncMeta: {
    lastFullSyncAt?: string;
    lastFullSyncAdded?: number;
    lastProviderUsed?: string;
  };
}

interface RawLiveJob {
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

interface ProxyRequestBody {
  provider: 'auto' | 'jsearch' | 'adzuna' | 'jooble' | 'serpapi' | 'google_cse';
  companyName: string;
  query: string;
  location?: string;
  config: {
    jsearchApiKey?: string;
    adzunaAppId?: string;
    adzunaAppKey?: string;
    joobleApiKey?: string;
    joobleHost?: string;
    serpapiKey?: string;
    customSearchApiKey?: string;
    customSearchCx?: string;
  };
}

const DB_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DB_DIR, 'forge-live-db.json');

function ensureDb(): PersistedDb {
  try {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_FILE)) {
      const initial: PersistedDb = { version: 1, companies: {}, syncMeta: {} };
      fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
      return initial;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as PersistedDb;
    return {
      version: parsed.version ?? 1,
      companies: parsed.companies ?? {},
      syncMeta: parsed.syncMeta ?? {},
    };
  } catch {
    return { version: 1, companies: {}, syncMeta: {} };
  }
}

function writeDb(db: PersistedDb): void {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
}

function readJsonBody<T>(req: IncomingMessage): Promise<T> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf-8');
        resolve(text ? (JSON.parse(text) as T) : ({} as T));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function resolveProvider(body: ProxyRequestBody): 'jsearch' | 'adzuna' | 'jooble' | 'serpapi' | 'google_cse' | null {
  const cfg = body.config ?? {};
  const has = {
    jsearch: Boolean(cfg.jsearchApiKey?.trim()),
    adzuna: Boolean(cfg.adzunaAppId?.trim() && cfg.adzunaAppKey?.trim()),
    jooble: Boolean(cfg.joobleApiKey?.trim()),
    serpapi: Boolean(cfg.serpapiKey?.trim()),
    google_cse: Boolean(cfg.customSearchApiKey?.trim() && cfg.customSearchCx?.trim()),
  };
  if (body.provider && body.provider !== 'auto') {
    return has[body.provider] ? body.provider : null;
  }
  const order: Array<'jsearch' | 'adzuna' | 'jooble' | 'serpapi' | 'google_cse'> = [
    'jsearch',
    'adzuna',
    'jooble',
    'serpapi',
    'google_cse',
  ];
  return order.find((p) => has[p]) ?? null;
}

async function fetchJSearch(body: ProxyRequestBody): Promise<RawLiveJob[]> {
  const apiKey = body.config.jsearchApiKey!.trim();
  const q = `${body.query} India`;
  const url = new URL('https://jsearch.p.rapidapi.com/search');
  url.searchParams.set('query', q);
  url.searchParams.set('page', '1');
  url.searchParams.set('num_pages', '1');
  url.searchParams.set('country', 'in');
  url.searchParams.set('date_posted', 'month');

  const res = await fetch(url.toString(), {
    headers: {
      'X-RapidAPI-Key': apiKey,
      'X-RapidAPI-Host': 'jsearch.p.rapidapi.com',
    },
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`JSearch API error (${res.status}): ${txt.slice(0, 200)}`);
  }
  const data = (await res.json()) as { data?: Array<Record<string, unknown>> };
  return (data.data ?? []).map((item) => ({
    externalId: String(item.job_id ?? item.job_uid ?? item.job_apply_link ?? ''),
    title: String(item.job_title ?? '').trim(),
    companyName: String(item.employer_name ?? '').trim(),
    location: String(
      item.job_location ??
        [item.job_city, item.job_state, item.job_country].filter(Boolean).join(', ') ??
        'India'
    ).trim(),
    description: String(item.job_description ?? '').trim(),
    url: String(item.job_apply_link ?? item.job_google_link ?? '').trim(),
    source: String(item.job_publisher ?? 'web').trim(),
    postedAt: String(item.job_posted_at ?? 'Recently posted').trim(),
    employmentType: String(item.job_employment_type ?? 'Full-time').trim(),
    salaryText: item.job_salary_string ? String(item.job_salary_string) : undefined,
    provider: 'JSearch (RapidAPI)',
  }));
}

async function fetchAdzuna(body: ProxyRequestBody): Promise<RawLiveJob[]> {
  const appId = body.config.adzunaAppId!.trim();
  const appKey = body.config.adzunaAppKey!.trim();
  const url = new URL('https://api.adzuna.com/v1/api/jobs/in/search/1');
  url.searchParams.set('app_id', appId);
  url.searchParams.set('app_key', appKey);
  url.searchParams.set('results_per_page', '15');
  url.searchParams.set('what', body.query);
  if (body.location) {
    url.searchParams.set('where', body.location);
  }
  url.searchParams.set('content-type', 'application/json');

  const res = await fetch(url.toString());
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Adzuna API error (${res.status}): ${txt.slice(0, 200)}`);
  }
  const data = (await res.json()) as {
    results?: Array<{
      id?: string | number;
      title?: string;
      company?: { display_name?: string };
      location?: { display_name?: string };
      description?: string;
      redirect_url?: string;
      created?: string;
      contract_time?: string;
      salary_min?: number;
      salary_max?: number;
    }>;
  };
  return (data.results ?? []).map((item) => {
    const minSal = item.salary_min ? Math.round(item.salary_min) : undefined;
    const maxSal = item.salary_max ? Math.round(item.salary_max) : undefined;
    const salaryText =
      minSal && maxSal
        ? `₹${minSal.toLocaleString('en-IN')} – ₹${maxSal.toLocaleString('en-IN')}`
        : minSal
        ? `₹${minSal.toLocaleString('en-IN')}+`
        : undefined;
    return {
      externalId: `adzuna-${String(item.id ?? item.redirect_url ?? '')}`,
      title: String(item.title ?? '').trim(),
      companyName: String(item.company?.display_name ?? '').trim(),
      location: String(item.location?.display_name ?? 'India').trim(),
      description: String(item.description ?? '').trim(),
      url: String(item.redirect_url ?? '').trim(),
      source: 'Adzuna India',
      postedAt: item.created ? item.created.slice(0, 10) : 'Recently posted',
      employmentType: String(item.contract_time ?? 'Full-time').trim(),
      salaryText,
      provider: 'Adzuna (India)',
    };
  });
}

async function fetchJooble(body: ProxyRequestBody): Promise<RawLiveJob[]> {
  const apiKey = body.config.joobleApiKey!.trim();
  const host = (body.config.joobleHost?.trim() || 'https://jooble.org').replace(/\/$/, '');
  const endpoint = `${host}/api/${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      keywords: body.query,
      location: body.location || 'India',
      page: 1,
      ResultOnPage: 15,
    }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Jooble API error (${res.status}): ${txt.slice(0, 200)}`);
  }
  const data = (await res.json()) as { jobs?: Array<Record<string, unknown>> };
  return (data.jobs ?? []).map((item) => ({
    externalId: `jooble-${String(item.id ?? item.link ?? '')}`,
    title: String(item.title ?? '').replace(/<[^>]+>/g, '').trim(),
    companyName: String(item.company ?? '').trim(),
    location: String(item.location ?? 'India').trim(),
    description: String(item.snippet ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    url: String(item.link ?? '').trim(),
    source: String(item.source ?? 'Jooble').trim(),
    postedAt: item.updated ? String(item.updated).slice(0, 10) : 'Recently posted',
    employmentType: String(item.type ?? 'Full-time').trim(),
    salaryText: item.salary ? String(item.salary) : undefined,
    provider: 'Jooble API',
  }));
}

async function fetchSerpApi(body: ProxyRequestBody): Promise<RawLiveJob[]> {
  const apiKey = body.config.serpapiKey!.trim();
  const url = new URL('https://serpapi.com/search.json');
  url.searchParams.set('engine', 'google_jobs');
  url.searchParams.set('q', body.query);
  url.searchParams.set('location', body.location ? `${body.location}, India` : 'India');
  url.searchParams.set('gl', 'in');
  url.searchParams.set('hl', 'en');
  url.searchParams.set('google_domain', 'google.co.in');
  url.searchParams.set('api_key', apiKey);

  const res = await fetch(url.toString());
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`SerpApi error (${res.status}): ${txt.slice(0, 200)}`);
  }
  const data = (await res.json()) as {
    jobs_results?: Array<{
      job_id?: string;
      title?: string;
      company_name?: string;
      location?: string;
      description?: string;
      via?: string;
      detected_extensions?: { posted_at?: string; schedule_type?: string; salary?: string };
      apply_options?: Array<{ link?: string; title?: string }>;
      share_link?: string;
    }>;
  };
  return (data.jobs_results ?? []).map((item) => ({
    externalId: String(item.job_id ?? item.share_link ?? ''),
    title: String(item.title ?? '').trim(),
    companyName: String(item.company_name ?? '').trim(),
    location: String(item.location ?? 'India').trim(),
    description: String(item.description ?? '').trim(),
    url: String(item.apply_options?.[0]?.link ?? item.share_link ?? '').trim(),
    source: String(item.via ?? item.apply_options?.[0]?.title ?? 'Google Jobs').replace(/^via\s+/i, '').trim(),
    postedAt: String(item.detected_extensions?.posted_at ?? 'Recently posted').trim(),
    employmentType: String(item.detected_extensions?.schedule_type ?? 'Full-time').trim(),
    salaryText: item.detected_extensions?.salary,
    provider: 'SerpApi (Google Jobs India)',
  }));
}

async function fetchGoogleCse(body: ProxyRequestBody): Promise<RawLiveJob[]> {
  const key = body.config.customSearchApiKey!.trim();
  const cx = body.config.customSearchCx!.trim();
  const q = `"${body.companyName}" (jobs OR hiring OR careers OR opening) India`;
  const url = new URL('https://www.googleapis.com/customsearch/v1');
  url.searchParams.set('key', key);
  url.searchParams.set('cx', cx);
  url.searchParams.set('q', q);
  url.searchParams.set('num', '10');

  const res = await fetch(url.toString());
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Google Custom Search error (${res.status}): ${txt.slice(0, 200)}`);
  }
  const data = (await res.json()) as {
    items?: Array<{ title?: string; link?: string; snippet?: string; displayLink?: string }>;
  };
  return (data.items ?? []).map((item) => ({
    externalId: `cse-${String(item.link ?? '')}`,
    title: String(item.title ?? '')
      .replace(/\s*[-|–]\s*(Naukri\.com|LinkedIn|Indeed.*|Glassdoor.*|Foundit.*)$/i, '')
      .trim(),
    companyName: body.companyName,
    location: 'India',
    description: String(item.snippet ?? '').trim(),
    url: String(item.link ?? '').trim(),
    source: String(item.displayLink ?? 'Web Search').trim(),
    postedAt: 'Live Google Index',
    employmentType: 'Full-time',
    provider: 'Google Custom Search',
  }));
}

export function liveOpeningsPlugin(): Plugin {
  return {
    name: 'forge-live-openings-plugin',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url ?? '';
        const pathname = reqUrl.split('?')[0];

        if (!pathname.startsWith('/api/')) {
          return next();
        }

        try {
          // GET /api/db — read persisted database file
          if (req.method === 'GET' && pathname === '/api/db') {
            const db = ensureDb();
            return sendJson(res, 200, db);
          }

          // POST /api/db/company/:id — persist one company's updated store
          if (req.method === 'POST' && pathname.startsWith('/api/db/company/')) {
            const companyId = decodeURIComponent(pathname.replace('/api/db/company/', ''));
            if (!companyId || companyId.includes('/') || companyId.includes('..')) {
              return sendJson(res, 400, { error: 'Invalid company id' });
            }
            const payload = await readJsonBody<PersistedCompanySlice>(req);
            const db = ensureDb();
            db.companies[companyId] = {
              jobOpenings: Array.isArray(payload.jobOpenings) ? payload.jobOpenings : [],
              skillMappings: Array.isArray(payload.skillMappings) ? payload.skillMappings : [],
              platforms: Array.isArray(payload.platforms) ? payload.platforms : undefined,
              lastUpdated: payload.lastUpdated ?? new Date().toISOString().slice(0, 10),
              lastLiveSyncAt: payload.lastLiveSyncAt ?? new Date().toISOString(),
            };
            writeDb(db);
            return sendJson(res, 200, { ok: true, dbFile: 'data/forge-live-db.json', companyId });
          }

          // POST /api/db/meta — record full auto-sync metadata
          if (req.method === 'POST' && pathname === '/api/db/meta') {
            const payload = await readJsonBody<PersistedDb['syncMeta']>(req);
            const db = ensureDb();
            db.syncMeta = { ...db.syncMeta, ...payload };
            writeDb(db);
            return sendJson(res, 200, { ok: true, syncMeta: db.syncMeta });
          }

          // DELETE /api/db/company/:id — reset company persisted overrides
          if (req.method === 'DELETE' && pathname.startsWith('/api/db/company/')) {
            const companyId = decodeURIComponent(pathname.replace('/api/db/company/', ''));
            const db = ensureDb();
            delete db.companies[companyId];
            writeDb(db);
            return sendJson(res, 200, { ok: true, reset: companyId });
          }

          // POST /api/live-openings — server-side proxy to configured free job search API
          if (req.method === 'POST' && pathname === '/api/live-openings') {
            const body = await readJsonBody<ProxyRequestBody>(req);
            const provider = resolveProvider(body);
            if (!provider) {
              return sendJson(res, 400, {
                error: 'NO_PROVIDER_CONFIGURED',
                message:
                  'No free Live Job Search API key configured yet. Add JSearch (RapidAPI), Adzuna India, Jooble, SerpApi, or Google Custom Search in Skill Sources & APIs.',
              });
            }

            let jobs: RawLiveJob[] = [];
            if (provider === 'jsearch') jobs = await fetchJSearch(body);
            else if (provider === 'adzuna') jobs = await fetchAdzuna(body);
            else if (provider === 'jooble') jobs = await fetchJooble(body);
            else if (provider === 'serpapi') jobs = await fetchSerpApi(body);
            else if (provider === 'google_cse') jobs = await fetchGoogleCse(body);

            return sendJson(res, 200, {
              provider,
              providerLabel: jobs[0]?.provider ?? provider,
              fetchedAt: new Date().toISOString(),
              count: jobs.length,
              jobs,
            });
          }

          return sendJson(res, 404, { error: 'Not found' });
        } catch (err) {
          return sendJson(res, 502, {
            error: 'UPSTREAM_ERROR',
            message: err instanceof Error ? err.message : 'Live openings API request failed.',
          });
        }
      });
    },
  };
}
