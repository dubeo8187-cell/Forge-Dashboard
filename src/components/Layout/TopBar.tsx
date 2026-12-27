import React from 'react';
import { Download, Menu, Radio, RefreshCw, Search, Table2 } from 'lucide-react';
import { ActiveRoute, CompanyDataStore, GoogleApiConfig } from '../../data/types';
import { exportAllCompaniesCsv, triggerFileDownload } from '../../services/googleApi';
import { getActiveProviderLabel } from '../../services/liveOpenings';

interface TopBarProps {
  companies: CompanyDataStore[];
  route: ActiveRoute;
  globalQuery: string;
  onGlobalQueryChange: (q: string) => void;
  onOpenMobileMenu: () => void;
  onNavigate: (next: ActiveRoute) => void;
  apiConfig: GoogleApiConfig;
  isSyncingAll: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  companies,
  route,
  globalQuery,
  onGlobalQueryChange,
  onOpenMobileMenu,
  onNavigate,
  apiConfig,
  isSyncingAll,
}) => {
  const activeLiveProvider = getActiveProviderLabel(apiConfig);
  const hasGemini = Boolean(apiConfig.geminiApiKey.trim());

  const pageTitle = (() => {
    switch (route.view) {
      case 'overview':
        return 'Executive Research Overview';
      case 'jobs-table':
        return 'Master Jobs & Skills Table';
      case 'comparison':
        return 'Cross-Platform Recruitment Comparison';
      case 'skills':
        return 'Skills, Keywords & Taxonomy Matrix';
      case 'analyzer':
        return 'AI Job Description Analyzer';
      case 'sources':
        return 'Skill Sources & Google API Integrations';
      case 'company': {
        const c = companies.find((x) => x.id === route.companyId);
        return c ? `Priority #${c.priority} · ${c.shortName}` : 'Company Intelligence';
      }
    }
  })();

  const handleExportMasterCsv = () => {
    const csv = exportAllCompaniesCsv(companies);
    triggerFileDownload('forge_7_companies_master_sheet.csv', csv, 'text/csv;charset=utf-8;');
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="truncate">
          <h1 className="truncate font-display text-base font-bold text-slate-900 sm:text-lg">
            {pageTitle}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        {/* Global Quick Search */}
        <div className="relative hidden md:block w-64 lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={globalQuery}
            onChange={(e) => onGlobalQueryChange(e.target.value)}
            placeholder="Filter jobs, skills, keywords..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
          />
        </div>

        {/* Live API & Auto-Sync status pill */}
        <button
          onClick={() => onNavigate({ view: 'sources' })}
          className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
            isSyncingAll || activeLiveProvider || hasGemini
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
          }`}
          title="Configure free Live Openings APIs, automation schedule & Gemini AI"
        >
          {isSyncingAll ? (
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Radio className="h-3.5 w-3.5" />
          )}
          <span>
            {isSyncingAll
              ? 'Syncing 7...'
              : activeLiveProvider
              ? apiConfig.autoSyncOnRefresh
                ? 'Live Auto-Sync'
                : activeLiveProvider.split(' ')[0]
              : 'Setup Live API'}
          </span>
        </button>

        {/* Jump to Master Jobs & Skills Table */}
        <button
          onClick={() => onNavigate({ view: 'jobs-table' })}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold shadow-2xs transition-colors ${
            route.view === 'jobs-table'
              ? 'bg-slate-900 text-amber-300'
              : 'bg-slate-900 text-white hover:bg-slate-800'
          }`}
          title="View interactive table of all jobs, skills, locations & experience"
        >
          <Table2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Master Table</span>
        </button>

        {/* Secondary CSV export */}
        <button
          onClick={handleExportMasterCsv}
          className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 shadow-2xs hover:bg-slate-50 hover:text-slate-900 transition-colors"
          title="Optional: Download CSV for Google Sheets / Excel"
          aria-label="Download CSV"
        >
          <Download className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
};
