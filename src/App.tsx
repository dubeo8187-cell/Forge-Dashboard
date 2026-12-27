import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Radio, RefreshCw, X } from 'lucide-react';
import { GeminiAnalyzerPage } from './components/Analyzer/GeminiAnalyzerPage';
import { CompanyDetailPage } from './components/Company/CompanyDetailPage';
import { PlatformComparisonPage } from './components/Comparison/PlatformComparisonPage';
import { MasterJobsTablePage } from './components/Jobs/MasterJobsTablePage';
import { Sidebar } from './components/Layout/Sidebar';
import { TopBar } from './components/Layout/TopBar';
import { OverviewPage } from './components/Overview/OverviewPage';
import { SkillsMatrixPage } from './components/Skills/SkillsMatrixPage';
import { SkillSourcesPage } from './components/Sources/SkillSourcesPage';
import { ActiveRoute, CompanyDataStore, CompanyTab, GoogleApiConfig } from './data/types';
import {
  getLastFullSyncMeta,
  hydrateStoresFromDiskDb,
  loadAllCompanyStores,
} from './services/companyStore';
import { loadGoogleApiConfig, saveGoogleApiConfig } from './services/googleApi';
import {
  FullSyncProgress,
  hasLiveApiConfigured,
  syncAllCompaniesLiveOpenings,
} from './services/liveOpenings';

export default function App() {
  const [companies, setCompanies] = useState<CompanyDataStore[]>(() => loadAllCompanyStores());
  const [route, setRoute] = useState<ActiveRoute>({ view: 'overview' });
  const [globalQuery, setGlobalQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [apiConfig, setApiConfig] = useState<GoogleApiConfig>(() => loadGoogleApiConfig());

  // Automated 7-company live sync state
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [syncProgress, setSyncProgress] = useState<FullSyncProgress | null>(null);
  const [syncBanner, setSyncBanner] = useState<{
    tone: 'success' | 'info' | 'warn';
    text: string;
  } | null>(null);
  const [lastFullSyncMeta, setLastFullSyncMeta] = useState<{
    lastFullSyncAt?: string;
    lastFullSyncAdded?: number;
    lastProviderUsed?: string;
  }>(() => getLastFullSyncMeta());

  const companiesRef = useRef(companies);
  companiesRef.current = companies;
  const syncingRef = useRef(false);
  const didAutoRunRef = useRef(false);

  const handleCompanyUpdated = useCallback((updated: CompanyDataStore) => {
    setCompanies((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  }, []);

  const handleSaveApiConfig = (cfg: GoogleApiConfig) => {
    setApiConfig(cfg);
    saveGoogleApiConfig(cfg);
  };

  const runFullSync = useCallback(
    async (cfg: GoogleApiConfig, sourceCompanies?: CompanyDataStore[]) => {
      if (syncingRef.current) return;
      if (!hasLiveApiConfigured(cfg)) {
        setSyncBanner({
          tone: 'warn',
          text: 'Live auto-sync is ready — add one free API key (JSearch RapidAPI, Adzuna India, Jooble, SerpApi, or Google CSE) in Skill Sources & APIs to pull openings across all 7 companies.',
        });
        return;
      }

      syncingRef.current = true;
      setIsSyncingAll(true);
      setSyncBanner(null);

      try {
        const list = sourceCompanies ?? companiesRef.current;
        const summary = await syncAllCompaniesLiveOpenings(
          list,
          cfg,
          (p) => setSyncProgress(p),
          (updated) => handleCompanyUpdated(updated)
        );

        const nowMeta = {
          lastFullSyncAt: new Date().toISOString(),
          lastFullSyncAdded: summary.totalAdded,
          lastProviderUsed: summary.providerLabel,
        };
        setLastFullSyncMeta(nowMeta);

        const firstErr = summary.results.find((r) => r.error);
        if (firstErr && summary.totalAdded === 0) {
          setSyncBanner({
            tone: 'warn',
            text: `Live sync issue (${firstErr.companyName}): ${firstErr.error}`,
          });
        } else if (summary.totalAdded > 0) {
          setSyncBanner({
            tone: 'success',
            text: `Synced all 7 companies via ${summary.providerLabel ?? 'Live API'} — stored +${summary.totalAdded} new opening${
              summary.totalAdded === 1 ? '' : 's'
            } in DB & updated Master + Company tables.`,
          });
        } else {
          setSyncBanner({
            tone: 'info',
            text: `Auto-synced all 7 companies via ${summary.providerLabel ?? 'Live API'} — database is already up to date.`,
          });
        }
      } finally {
        syncingRef.current = false;
        setIsSyncingAll(false);
        setSyncProgress(null);
      }
    },
    [handleCompanyUpdated]
  );

  // Hydrate persistent local DB (data/forge-live-db.json) on refresh, then auto-sync all 7 companies if enabled
  useEffect(() => {
    let active = true;
    (async () => {
      const { companies: hydrated, syncMeta } = await hydrateStoresFromDiskDb();
      if (!active) return;
      setCompanies(hydrated);
      setLastFullSyncMeta(syncMeta);

      if (didAutoRunRef.current) return;
      didAutoRunRef.current = true;

      const cfg = loadGoogleApiConfig();
      if (!cfg.autoSyncOnRefresh || !hasLiveApiConfigured(cfg)) return;

      const lastMs = syncMeta.lastFullSyncAt ? new Date(syncMeta.lastFullSyncAt).getTime() : 0;
      const cooldownMs = Math.max(0, cfg.syncCooldownMinutes) * 60 * 1000;
      if (cooldownMs === 0 || Date.now() - lastMs >= cooldownMs) {
        await runFullSync(cfg, hydrated);
      }
    })();

    return () => {
      active = false;
    };
  }, [runFullSync]);

  // Optional background polling interval while tab remains open
  useEffect(() => {
    const mins = apiConfig.autoSyncIntervalMinutes;
    if (!mins || mins <= 0 || !hasLiveApiConfigured(apiConfig)) return;
    const id = window.setInterval(() => {
      void runFullSync(apiConfig);
    }, mins * 60 * 1000);
    return () => window.clearInterval(id);
  }, [apiConfig, runFullSync]);

  const activeCompany =
    route.view === 'company' ? companies.find((c) => c.id === route.companyId) : undefined;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        companies={companies}
        route={route}
        onNavigate={setRoute}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="lg:pl-64 flex min-h-screen flex-col">
        <TopBar
          companies={companies}
          route={route}
          globalQuery={globalQuery}
          onGlobalQueryChange={setGlobalQuery}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onNavigate={setRoute}
          apiConfig={apiConfig}
          isSyncingAll={isSyncingAll}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8 space-y-5">
          {/* Live Auto-Sync Progress / Summary Banner */}
          {isSyncingAll && syncProgress && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-950 shadow-2xs">
              <div className="flex items-center gap-2">
                <RefreshCw className="h-4 w-4 animate-spin text-emerald-600" />
                <span>
                  Auto-syncing live openings ({syncProgress.currentIndex}/{syncProgress.total}):{' '}
                  <strong>{syncProgress.companyName}</strong>
                  {syncProgress.addedSoFar > 0 ? ` · +${syncProgress.addedSoFar} saved so far` : ''}
                </span>
              </div>
              <span className="font-mono text-[10px] font-semibold text-emerald-700">
                Updating DB & tables...
              </span>
            </div>
          )}

          {!isSyncingAll && syncBanner && (
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs shadow-2xs ${
                syncBanner.tone === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                  : syncBanner.tone === 'warn'
                  ? 'border-amber-200 bg-amber-50 text-amber-950'
                  : 'border-sky-200 bg-sky-50 text-sky-950'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {syncBanner.tone === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : syncBanner.tone === 'warn' ? (
                  <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
                ) : (
                  <Radio className="h-4 w-4 shrink-0 text-sky-600" />
                )}
                <span>{syncBanner.text}</span>
              </div>
              <div className="flex items-center gap-2">
                {syncBanner.tone === 'warn' && (
                  <button
                    onClick={() => setRoute({ view: 'sources' })}
                    className="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
                  >
                    API Settings
                  </button>
                )}
                <button
                  onClick={() => setSyncBanner(null)}
                  className="rounded-md p-1 opacity-70 hover:opacity-100"
                  aria-label="Dismiss notice"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {route.view === 'overview' && (
            <OverviewPage
              companies={companies}
              onNavigate={setRoute}
              globalQuery={globalQuery}
            />
          )}

          {route.view === 'jobs-table' && (
            <MasterJobsTablePage
              companies={companies}
              onNavigate={setRoute}
              globalQuery={globalQuery}
            />
          )}

          {route.view === 'company' && activeCompany && (
            <CompanyDetailPage
              key={activeCompany.id}
              company={activeCompany}
              activeTab={route.tab ?? 'portals'}
              onTabChange={(tab: CompanyTab) =>
                setRoute({ view: 'company', companyId: activeCompany.id, tab })
              }
              onCompanyUpdated={handleCompanyUpdated}
              apiConfig={apiConfig}
              globalQuery={globalQuery}
              onOpenSettings={() => setRoute({ view: 'sources' })}
            />
          )}

          {route.view === 'comparison' && (
            <PlatformComparisonPage companies={companies} onNavigate={setRoute} />
          )}

          {route.view === 'skills' && (
            <SkillsMatrixPage
              companies={companies}
              onNavigate={setRoute}
              globalQuery={globalQuery}
            />
          )}

          {route.view === 'analyzer' && (
            <GeminiAnalyzerPage
              companies={companies}
              apiConfig={apiConfig}
              onCompanyUpdated={handleCompanyUpdated}
              onOpenSettings={() => setRoute({ view: 'sources' })}
            />
          )}

          {route.view === 'sources' && (
            <SkillSourcesPage
              apiConfig={apiConfig}
              onSaveApiConfig={handleSaveApiConfig}
              onSyncAllNow={() => void runFullSync(apiConfig)}
              isSyncingAll={isSyncingAll}
              lastFullSyncMeta={lastFullSyncMeta}
            />
          )}
        </main>

        <footer className="border-t border-slate-200 bg-white px-6 py-3 text-[11px] text-slate-500">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
            <span>
              <strong>ForgeTalent Hub</strong> · 7 Isolated Company Data Stores (Bharat Forge → SSM Forge)
            </span>
            <span>
              Live Sync DB: data/forge-live-db.json · Skills: O*NET · ESCO · ASDC · Google CTS
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
