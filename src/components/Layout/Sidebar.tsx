import React from 'react';
import {
  Building2,
  GitCompareArrows,
  LayoutDashboard,
  Layers,
  Sparkles,
  Database,
  Table2,
  X,
  Hammer,
} from 'lucide-react';
import { ActiveRoute, CompanyDataStore } from '../../data/types';

interface SidebarProps {
  companies: CompanyDataStore[];
  route: ActiveRoute;
  onNavigate: (next: ActiveRoute) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  companies,
  route,
  onNavigate,
  mobileOpen,
  onCloseMobile,
}) => {
  const isNavActive = (view: ActiveRoute['view']) => route.view === view;
  const isCompanyActive = (id: string) => route.view === 'company' && route.companyId === id;

  const handleNav = (next: ActiveRoute) => {
    onNavigate(next);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      {/* Brand */}
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
        <button
          onClick={() => handleNav({ view: 'overview' })}
          className="flex items-center gap-3 text-left group"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 shadow-sm">
            <Hammer className="h-5 w-5" strokeWidth={2.2} />
          </div>
          <div>
            <div className="font-display text-sm font-bold tracking-tight text-white group-hover:text-amber-300 transition-colors">
              ForgeTalent Hub
            </div>
            <div className="text-[11px] font-medium text-slate-400">
              7-Company Portal Intel
            </div>
          </div>
        </button>
        <button
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Scrollable Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {/* Core Analytics */}
        <div>
          <div className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
            Intelligence Views
          </div>
          <nav className="space-y-1">
            <NavItem
              icon={<LayoutDashboard className="h-4 w-4" />}
              label="Executive Overview"
              active={isNavActive('overview')}
              onClick={() => handleNav({ view: 'overview' })}
            />
            <NavItem
              icon={<Table2 className="h-4 w-4" />}
              label="Master Jobs Table"
              active={isNavActive('jobs-table')}
              onClick={() => handleNav({ view: 'jobs-table' })}
              badge={String(companies.reduce((s, c) => s + c.jobOpenings.length, 0))}
            />
            <NavItem
              icon={<GitCompareArrows className="h-4 w-4" />}
              label="Platform Comparison"
              active={isNavActive('comparison')}
              onClick={() => handleNav({ view: 'comparison' })}
            />
            <NavItem
              icon={<Layers className="h-4 w-4" />}
              label="Skills & Keywords Matrix"
              active={isNavActive('skills')}
              onClick={() => handleNav({ view: 'skills' })}
            />
          </nav>
        </div>

        {/* Dedicated 7 Company Sections */}
        <div>
          <div className="mb-2 flex items-center justify-between px-2.5">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              Companies (Priority 1–7)
            </span>
            <Building2 className="h-3.5 w-3.5 text-slate-500" />
          </div>
          <nav className="space-y-1">
            {companies.map((c) => {
              const active = isCompanyActive(c.id);
              return (
                <button
                  key={c.id}
                  onClick={() => handleNav({ view: 'company', companyId: c.id, tab: 'portals' })}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-all ${
                    active
                      ? 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/30'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-mono text-[11px] font-bold ${
                      active ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {c.priority}
                  </span>
                  <span className="truncate flex-1">{c.shortName}</span>
                  <span className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                    {c.jobOpenings.length}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* AI & Taxonomy Tools */}
        <div>
          <div className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
            Google API & Taxonomy
          </div>
          <nav className="space-y-1">
            <NavItem
              icon={<Sparkles className="h-4 w-4 text-amber-400" />}
              label="JD Analyzer (Gemini AI)"
              active={isNavActive('analyzer')}
              onClick={() => handleNav({ view: 'analyzer' })}
              badge="API"
            />
            <NavItem
              icon={<Database className="h-4 w-4 text-sky-400" />}
              label="Skill Sources & Google APIs"
              active={isNavActive('sources')}
              onClick={() => handleNav({ view: 'sources' })}
            />
          </nav>
        </div>
      </div>

      {/* Footer Metadata */}
      <div className="border-t border-slate-800 px-4 py-3 text-[11px] text-slate-400">
        <div className="flex items-center justify-between">
          <span>Data Architecture</span>
          <span className="font-mono text-[10px] text-emerald-400">7 Isolated Stores</span>
        </div>
        <div className="mt-1 text-[10px] text-slate-500">
          O*NET · ESCO · ASDC · Google CTS
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64 lg:border-r lg:border-slate-800">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
};

interface NavItemProps {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
  badge?: string;
}

const NavItem: React.FC<NavItemProps> = ({ icon, label, active, onClick, badge }) => (
  <button
    onClick={onClick}
    className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-all ${
      active
        ? 'bg-slate-800 text-white shadow-xs ring-1 ring-slate-700'
        : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
    }`}
  >
    <span className={active ? 'text-amber-400' : 'text-slate-400'}>{icon}</span>
    <span className="flex-1 truncate text-left">{label}</span>
    {badge && (
      <span className="rounded bg-amber-400/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-amber-300">
        {badge}
      </span>
    )}
  </button>
);
