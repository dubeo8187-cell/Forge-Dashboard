import React, { useState } from 'react';
import {
  CheckCircle2,
  Database,
  ExternalLink,
  KeyRound,
  Radio,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { SKILL_SOURCES } from '../../data/skillSources';
import { GoogleApiConfig, LiveSearchProvider } from '../../data/types';
import { DEFAULT_GOOGLE_API_CONFIG } from '../../services/googleApi';
import { getActiveProviderLabel, hasLiveApiConfigured } from '../../services/liveOpenings';

interface SkillSourcesPageProps {
  apiConfig: GoogleApiConfig;
  onSaveApiConfig: (cfg: GoogleApiConfig) => void;
  onSyncAllNow: () => void;
  isSyncingAll: boolean;
  lastFullSyncMeta: { lastFullSyncAt?: string; lastFullSyncAdded?: number; lastProviderUsed?: string };
}

export const SkillSourcesPage: React.FC<SkillSourcesPageProps> = ({
  apiConfig,
  onSaveApiConfig,
  onSyncAllNow,
  isSyncingAll,
  lastFullSyncMeta,
}) => {
  const [draft, setDraft] = useState<GoogleApiConfig>(apiConfig);
  const [saved, setSaved] = useState(false);
  const [catFilter, setCatFilter] = useState<string>('ALL');

  const activeProvider = getActiveProviderLabel(draft);
  const hasAnyLive = hasLiveApiConfigured(draft);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveApiConfig(draft);
    setSaved(true);
    setTimeout(() => setSaved(false), 2200);
  };

  const handleClear = () => {
    setDraft(DEFAULT_GOOGLE_API_CONFIG);
    onSaveApiConfig(DEFAULT_GOOGLE_API_CONFIG);
  };

  const filteredSources =
    catFilter === 'ALL'
      ? SKILL_SOURCES
      : SKILL_SOURCES.filter((s) => s.category === catFilter);

  return (
    <div className="space-y-6">
      {/* Unified Live Openings API + Automation Settings */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Radio className="h-5 w-5 text-emerald-600" />
              <h2 className="font-display text-lg font-bold text-slate-900">
                Live Openings Automation & Free Job API Settings
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-600 max-w-3xl">
              Configure <strong>one</strong> free job search API (no credit card required for free tiers) to power the{' '}
              <strong>Live Openings</strong> button in every company header and automatic refresh syncing across all 7 companies.
              New openings are deduplicated, skill-mapped, and saved to both{' '}
              <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px]">data/forge-live-db.json</code> and browser storage.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-semibold text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" /> Local Proxy · Zero CORS
          </span>
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          {/* Automation Controls */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-emerald-950">
                  Automation Schedule (All 7 Companies)
                </div>
                <div className="text-[11px] text-emerald-800">
                  {activeProvider
                    ? `Active Live Provider: ${activeProvider}`
                    : 'No live provider key entered yet — auto-sync will wait until a key is saved.'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onSaveApiConfig(draft);
                  onSyncAllNow();
                }}
                disabled={isSyncingAll || !hasAnyLive}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncingAll ? 'animate-spin' : ''}`} />
                {isSyncingAll ? 'Syncing All 7...' : 'Sync All 7 Companies Now'}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
              <label className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-white p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.autoSyncOnRefresh}
                  onChange={(e) => setDraft({ ...draft, autoSyncOnRefresh: e.target.checked })}
                  className="mt-0.5 h-4 w-4 accent-emerald-600"
                />
                <div>
                  <div className="text-xs font-bold text-slate-900">Auto-Sync on Refresh</div>
                  <div className="text-[10px] text-slate-500">
                    Automatically check all 7 companies when the dashboard reloads
                  </div>
                </div>
              </label>

              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Provider Priority
                </label>
                <select
                  value={draft.liveProvider}
                  onChange={(e) =>
                    setDraft({ ...draft, liveProvider: e.target.value as LiveSearchProvider })
                  }
                  className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-800"
                >
                  <option value="auto">Auto (First Configured Key)</option>
                  <option value="jsearch">JSearch (RapidAPI Free)</option>
                  <option value="adzuna">Adzuna India (Free)</option>
                  <option value="jooble">Jooble API (Free)</option>
                  <option value="serpapi">SerpApi Google Jobs (Free Trial)</option>
                  <option value="google_cse">Google Custom Search (Fallback)</option>
                </select>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Refresh Cooldown (Quota Guard)
                </label>
                <select
                  value={draft.syncCooldownMinutes}
                  onChange={(e) =>
                    setDraft({ ...draft, syncCooldownMinutes: Number(e.target.value) })
                  }
                  className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-800"
                >
                  <option value={0}>Every refresh (0 min)</option>
                  <option value={15}>15 minutes</option>
                  <option value={30}>30 minutes (Recommended)</option>
                  <option value={60}>1 hour</option>
                  <option value={360}>6 hours</option>
                  <option value={1440}>24 hours</option>
                </select>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Background Interval
                </label>
                <select
                  value={draft.autoSyncIntervalMinutes}
                  onChange={(e) =>
                    setDraft({ ...draft, autoSyncIntervalMinutes: Number(e.target.value) })
                  }
                  className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-800"
                >
                  <option value={0}>Off (Refresh + Button only)</option>
                  <option value={30}>Every 30 minutes</option>
                  <option value={60}>Every 1 hour</option>
                  <option value={360}>Every 6 hours</option>
                </select>
              </div>
            </div>

            {lastFullSyncMeta.lastFullSyncAt && (
              <div className="text-[11px] text-emerald-900">
                Last full 7-company sync:{' '}
                <strong>{new Date(lastFullSyncMeta.lastFullSyncAt).toLocaleString()}</strong> · Added{' '}
                <strong>+{lastFullSyncMeta.lastFullSyncAdded ?? 0}</strong> new opening(s)
                {lastFullSyncMeta.lastProviderUsed ? ` via ${lastFullSyncMeta.lastProviderUsed}` : ''}.
              </div>
            )}
          </div>

          {/* Free Job Search API Cards */}
          <div>
            <div className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <KeyRound className="h-4 w-4 text-amber-500" />
              Free Multi-Board Job Search APIs (India · No Credit Card for Free Tier)
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* 1. JSearch */}
              <div className="rounded-xl border border-amber-300 bg-amber-50/40 p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      1. JSearch via RapidAPI (Recommended)
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Aggregates Google for Jobs India (Naukri, LinkedIn, Indeed, Glassdoor).
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    Free · No CC
                  </span>
                </div>
                <input
                  type="password"
                  value={draft.jsearchApiKey}
                  onChange={(e) => setDraft({ ...draft, jsearchApiKey: e.target.value })}
                  placeholder="X-RapidAPI-Key..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs focus:border-amber-500 focus:outline-none"
                />
                <a
                  href="https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                >
                  Get free JSearch key on RapidAPI <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              {/* 2. Adzuna India */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      2. Adzuna API (India `in`)
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Official REST API with salary estimates across India (`api.adzuna.com/v1/api/jobs/in`).
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    Free · No CC
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={draft.adzunaAppId}
                    onChange={(e) => setDraft({ ...draft, adzunaAppId: e.target.value })}
                    placeholder="App ID"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs focus:border-amber-500 focus:outline-none"
                  />
                  <input
                    type="password"
                    value={draft.adzunaAppKey}
                    onChange={(e) => setDraft({ ...draft, adzunaAppKey: e.target.value })}
                    placeholder="App Key"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <a
                  href="https://developer.adzuna.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                >
                  Register free Adzuna developer account <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              {/* 3. Jooble */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      3. Jooble API (Global / India Aggregator)
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Free partner key aggregating corporate & job board listings.
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    Free Key
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="password"
                    value={draft.joobleApiKey}
                    onChange={(e) => setDraft({ ...draft, joobleApiKey: e.target.value })}
                    placeholder="Jooble API Key"
                    className="sm:col-span-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs focus:border-amber-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={draft.joobleHost}
                    onChange={(e) => setDraft({ ...draft, joobleHost: e.target.value })}
                    placeholder="https://jooble.org"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-[11px] focus:border-amber-500 focus:outline-none"
                    title="Jooble regional host matching your key (e.g., https://jooble.org or https://in.jooble.org)"
                  />
                </div>
                <a
                  href="https://jooble.org/api/about"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                >
                  Request free Jooble API key <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              {/* 4. SerpApi Google Jobs */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      4. SerpApi — Google Jobs (India)
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Structured `google_jobs` JSON localized to `google.co.in` (`gl=in`).
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                    Free Tier
                  </span>
                </div>
                <input
                  type="password"
                  value={draft.serpapiKey}
                  onChange={(e) => setDraft({ ...draft, serpapiKey: e.target.value })}
                  placeholder="SerpApi private API key..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs focus:border-amber-500 focus:outline-none"
                />
                <a
                  href="https://serpapi.com/google-jobs-api"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                >
                  Get free SerpApi trial key <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </div>

          {/* Existing Google Gemini & CSE Config */}
          <div>
            <div className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              Google AI Skill Extraction & Fallback Search
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="text-xs font-bold text-slate-900">Google Gemini API (Optional AI Skill Mapper)</div>
                <input
                  type="password"
                  value={draft.geminiApiKey}
                  onChange={(e) => setDraft({ ...draft, geminiApiKey: e.target.value })}
                  placeholder="AIzaSy... (falls back to Local NLP when empty)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs focus:border-amber-500 focus:outline-none"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <select
                    value={draft.geminiModel}
                    onChange={(e) => setDraft({ ...draft, geminiModel: e.target.value })}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="gemini-2.5-flash">gemini-2.5-flash (Recommended)</option>
                    <option value="gemini-2.5-pro">gemini-2.5-pro</option>
                    <option value="gemini-2.0-flash">gemini-2.0-flash</option>
                  </select>
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                  >
                    Get free Gemini key <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="text-xs font-bold text-slate-900">
                  Google Custom Search JSON API (Fallback)
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="password"
                    value={draft.customSearchApiKey}
                    onChange={(e) => setDraft({ ...draft, customSearchApiKey: e.target.value })}
                    placeholder="API Key (AIzaSy...)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs focus:border-amber-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={draft.customSearchCx}
                    onChange={(e) => setDraft({ ...draft, customSearchCx: e.target.value })}
                    placeholder="Search Engine ID (CX)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <a
                  href="https://programmablesearchengine.google.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                >
                  Create Search Engine ID (CX) <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100">
            <div className="flex items-center gap-2">
              {saved && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" /> Settings saved! Live Openings & auto-sync updated.
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-red-700 hover:border-red-200"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear Keys
              </button>
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                Save API & Automation Settings
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Where to Retrieve Relevant Job Skills */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Database className="h-5 w-5 text-sky-600" />
              <h2 className="font-display text-lg font-bold text-slate-900">
                Where to Retrieve Relevant Job Skills & Taxonomies
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              Authoritative global & Indian sources to standardize forging, metallurgy, CNC, quality, and automotive skills
            </p>
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Source Categories</option>
            <option value="Google API & AI">Google API & AI</option>
            <option value="Global Taxonomy API">Global Taxonomy API</option>
            <option value="Indian Sector Standard">Indian Sector Standard</option>
            <option value="Commercial / Labor Graph">Commercial / Labor Graph</option>
          </select>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredSources.map((src) => (
            <article
              key={src.id}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                      {src.category}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                        src.accessType.includes('Free')
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {src.accessType}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-900">{src.name}</h3>
                  <div className="text-[11px] text-slate-500">
                    {src.organization} · {src.region}
                  </div>
                </div>
                <a
                  href={src.url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>

              <p className="text-xs leading-relaxed text-slate-700">{src.relevanceToForging}</p>

              <div className="rounded-lg bg-slate-950 px-3 py-2 font-mono text-[10px] text-amber-300 overflow-x-auto">
                {src.sampleCodesOrEndpoints}
              </div>

              <div className="mt-auto rounded-lg border border-sky-200 bg-sky-50/70 px-3 py-2 text-[11px] text-sky-950">
                <strong>In This App:</strong> {src.howToUseInApp}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
