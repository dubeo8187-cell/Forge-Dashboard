import React, { useMemo } from 'react';
import {
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  ExternalLink,
  Globe,
  Layers,
  Sparkles,
  Table2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PLATFORM_META, PLATFORM_ORDER, STATUS_META } from '../../data/platformComparison';
import { CANONICAL_SKILLS, SKILL_CATEGORY_META, SKILL_MAP } from '../../data/skillTaxonomy';
import { ActiveRoute, CompanyDataStore } from '../../data/types';
import { PriorityBadge, StatusBadge } from '../Common/Badges';

interface OverviewPageProps {
  companies: CompanyDataStore[];
  onNavigate: (next: ActiveRoute) => void;
  globalQuery: string;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  companies,
  onNavigate,
  globalQuery,
}) => {
  const stats = useMemo(() => {
    const totalJobs = companies.reduce((sum, c) => sum + c.jobOpenings.length, 0);
    const activePlatformSlots = companies.reduce(
      (sum, c) => sum + c.platforms.filter((p) => p.status === 'active').length,
      0
    );
    const totalPlatformSlots = companies.length * PLATFORM_ORDER.length;
    const uniqueMappedSkills = new Set(
      companies.flatMap((c) => c.skillMappings.map((m) => m.skillId))
    ).size;

    return {
      totalJobs,
      activePlatformSlots,
      totalPlatformSlots,
      uniqueMappedSkills,
    };
  }, [companies]);

  // Top skills by average prominence across the 7 companies
  const topSkillsChart = useMemo(() => {
    const totals: Record<string, { sum: number; count: number }> = {};
    for (const c of companies) {
      for (const m of c.skillMappings) {
        if (!totals[m.skillId]) totals[m.skillId] = { sum: 0, count: 0 };
        totals[m.skillId].sum += m.frequencyScore;
        totals[m.skillId].count += 1;
      }
    }
    return Object.entries(totals)
      .map(([skillId, { sum, count }]) => {
        const sk = SKILL_MAP[skillId];
        return {
          name: sk ? sk.name.replace(' Operations', '').replace(' (AutoCAD, NX, SolidWorks)', '') : skillId,
          companies: count,
          avgScore: Math.round(sum / count),
          color: sk ? SKILL_CATEGORY_META[sk.category].color : '#475569',
        };
      })
      .sort((a, b) => b.companies * 10 + b.avgScore - (a.companies * 10 + a.avgScore))
      .slice(0, 10);
  }, [companies]);

  // Platform active counts chart
  const platformReachData = useMemo(
    () =>
      PLATFORM_ORDER.map((pk) => {
        const active = companies.filter((c) =>
          c.platforms.some((p) => p.platform === pk && p.status === 'active')
        ).length;
        const directOrOcc = companies.filter((c) =>
          c.platforms.some(
            (p) =>
              p.platform === pk &&
              (p.status === 'direct_email' || p.status === 'occasional')
          )
        ).length;
        const minimalOrReview = companies.length - active - directOrOcc;
        return {
          platform: PLATFORM_META[pk].shortLabel,
          Active: active,
          'Direct / Occasional': directOrOcc,
          'Minimal / Reviews': minimalOrReview,
        };
      }),
    [companies]
  );

  const filteredCompanies = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return companies;
    return companies.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.shortName.toLowerCase().includes(q) ||
        (c.formerName ?? '').toLowerCase().includes(q) ||
        c.specialties.some((s) => s.toLowerCase().includes(q)) ||
        c.jobOpenings.some(
          (j) =>
            j.title.toLowerCase().includes(q) ||
            j.rawKeywords.some((k) => k.toLowerCase().includes(q))
        )
    );
  }, [companies, globalQuery]);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-steel-900 p-6 text-white shadow-sm sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-12 h-64 w-64 rounded-full bg-amber-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-48 w-48 rounded-full bg-blue-500/15 blur-3xl" />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[11px] font-semibold text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Task 1 · Indian Forging Sector Job Portal & Skills Intelligence</span>
            </div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              7 Forging Companies · 6 Recruitment Channels · Isolated Skill Stores
            </h2>
            <p className="text-sm leading-relaxed text-slate-300">
              Structured research across official career portals, LinkedIn, Naukri, Indeed,
              Glassdoor, and Foundit — with standardized skill mapping (`O*NET`, `ESCO`, `ASDC India`,
              `Google Cloud Talent Solution`) and live Google Gemini AI job description extraction.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              onClick={() => onNavigate({ view: 'jobs-table' })}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-sm hover:bg-amber-400 transition-colors"
            >
              <Table2 className="h-4 w-4" />
              Open Jobs & Skills Table
            </button>
            <button
              onClick={() => onNavigate({ view: 'analyzer' })}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/15 transition-colors"
            >
              <Sparkles className="h-4 w-4 text-amber-300" />
              Analyze JD
            </button>
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          icon={<Building2 className="h-5 w-5 text-amber-600" />}
          iconBg="bg-amber-50"
          label="Companies Tracked"
          value="7"
          sub="Priority 1–7 · Pune/India Forging Belt"
        />
        <KpiCard
          icon={<Briefcase className="h-5 w-5 text-blue-600" />}
          iconBg="bg-blue-50"
          label="Analyzed Job Profiles"
          value={String(stats.totalJobs)}
          sub="Stored separately inside each company DB"
        />
        <KpiCard
          icon={<Globe className="h-5 w-5 text-emerald-600" />}
          iconBg="bg-emerald-50"
          label="Active Platform Channels"
          value={`${stats.activePlatformSlots} / ${stats.totalPlatformSlots}`}
          sub="Across Official, Naukri, LinkedIn, Indeed, etc."
        />
        <KpiCard
          icon={<Layers className="h-5 w-5 text-violet-600" />}
          iconBg="bg-violet-50"
          label="Mapped Canonical Skills"
          value={`${stats.uniqueMappedSkills} / ${CANONICAL_SKILLS.length}`}
          sub="O*NET · ESCO · ASDC India · Google CTS"
        />
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Top Skill Keywords Across All 7 Companies */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Top Cross-Company Skill Keywords
              </h3>
              <p className="text-xs text-slate-500">
                Average prominence score across the 7 forging companies
              </p>
            </div>
            <button
              onClick={() => onNavigate({ view: 'skills' })}
              className="text-xs font-semibold text-amber-700 hover:text-amber-800 whitespace-nowrap"
            >
              Full Matrix →
            </button>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topSkillsChart}
                layout="vertical"
                margin={{ top: 4, right: 20, bottom: 4, left: 10 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={155}
                  tick={{ fontSize: 11, fill: '#334155' }}
                />
                <Tooltip
                  formatter={(value: unknown, _name: unknown, props: { payload?: { companies?: number } }) => [
                    `${value}/100 avg (${props?.payload?.companies ?? 0}/7 companies)`,
                    'Prominence',
                  ]}
                  contentStyle={{
                    borderRadius: '10px',
                    borderColor: '#e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="avgScore" radius={[0, 6, 6, 0]} barSize={18}>
                  {topSkillsChart.map((entry, idx) => (
                    <Cell key={`cell-${idx}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recruitment Platform Coverage */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Platform Hiring Coverage (7 Companies)
              </h3>
              <p className="text-xs text-slate-500">
                Distribution of active vs. direct/occasional vs. minimal channels
              </p>
            </div>
            <button
              onClick={() => onNavigate({ view: 'comparison' })}
              className="text-xs font-semibold text-amber-700 hover:text-amber-800 whitespace-nowrap"
            >
              Audit Table →
            </button>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={platformReachData} margin={{ top: 10, right: 16, bottom: 4, left: -12 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="platform" tick={{ fontSize: 12, fill: '#334155' }} />
                <YAxis allowDecimals={false} domain={[0, 7]} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    borderColor: '#e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Active" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} barSize={32} />
                <Bar dataKey="Direct / Occasional" stackId="a" fill="#f59e0b" barSize={32} />
                <Bar
                  dataKey="Minimal / Reviews"
                  stackId="a"
                  fill="#cbd5e1"
                  radius={[6, 6, 0, 0]}
                  barSize={32}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" /> Active Listings
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" /> Direct HR / Occasional
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-slate-300" /> Minimal / Reviews Only
            </span>
          </div>
        </div>
      </section>

      {/* Dedicated 7-Company Priority Cards */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900">
              All Seven Companies — Priority Sections (1–7)
            </h3>
            <p className="text-xs text-slate-500">
              Each company owns an isolated data store with its portals, job descriptions, skill map, and cross-platform JD comparison.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredCompanies.map((c) => {
            const top3Skills = [...c.skillMappings]
              .sort((a, b) => b.frequencyScore - a.frequencyScore)
              .slice(0, 3)
              .map((m) => SKILL_MAP[m.skillId]?.name ?? m.skillId);

            const avgCompleteness = Math.round(
              c.platforms.reduce((sum, p) => sum + STATUS_META[p.status].score, 0) /
                c.platforms.length
            );

            return (
              <div
                key={c.id}
                className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition-all hover:border-amber-300 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <PriorityBadge priority={c.priority} size="md" />
                    <div className="min-w-0">
                      <h4 className="font-display text-base font-bold text-slate-900 group-hover:text-amber-700 transition-colors">
                        {c.shortName}
                      </h4>
                      <div className="text-[11px] font-medium text-slate-500">{c.tier}</div>
                    </div>
                  </div>
                  <a
                    href={c.officialWebsite}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:bg-slate-50 hover:text-slate-700"
                    title="Open official portal"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>

                {c.formerName && (
                  <div className="mt-2.5 text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-600">Legacy name:</span> {c.formerName}
                  </div>
                )}

                <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                  {c.portalSummary}
                </p>

                {/* Platform coverage mini grid */}
                <div className="mt-4 grid grid-cols-3 gap-1.5">
                  {c.platforms.map((p) => (
                    <div
                      key={p.platform}
                      className="flex flex-col rounded-lg border border-slate-100 bg-slate-50 px-2 py-1.5"
                    >
                      <span className="text-[10px] font-semibold text-slate-500">
                        {PLATFORM_META[p.platform].shortLabel}
                      </span>
                      <div className="mt-0.5">
                        <StatusBadge status={p.status} compact />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Top Skills */}
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {top3Skills.map((sk) => (
                    <span
                      key={sk}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700"
                    >
                      {sk}
                    </span>
                  ))}
                </div>

                {/* Footer Action */}
                <div className="mt-auto pt-4 flex items-center justify-between border-t border-slate-100 text-xs">
                  <div className="flex items-center gap-3 text-slate-500">
                    <span className="tabular-nums font-medium">
                      <strong className="text-slate-800">{c.jobOpenings.length}</strong> JDs
                    </span>
                    <span className="tabular-nums font-medium">
                      <strong className="text-slate-800">{c.skillMappings.length}</strong> skills
                    </span>
                    <span className="tabular-nums font-medium">
                      <strong className="text-emerald-700">{avgCompleteness}%</strong> reach
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() =>
                        onNavigate({ view: 'company', companyId: c.id, tab: 'jobs' })
                      }
                      className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-amber-700"
                    >
                      <Table2 className="h-3.5 w-3.5" />
                      Table
                    </button>
                    <button
                      onClick={() =>
                        onNavigate({ view: 'company', companyId: c.id, tab: 'portals' })
                      }
                      className="inline-flex items-center gap-1 font-bold text-amber-700 hover:text-amber-800"
                    >
                      Open
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Quick Heatmap Preview */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              At-a-Glance Recruitment Platform Matrix
            </h3>
            <p className="text-xs text-slate-500">
              Click any company name to open its dedicated dashboard section
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 font-medium">
            <CheckCircle2 className="h-3.5 w-3.5" /> All 7 portals researched & cross-checked
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-4">Priority / Company</th>
                {PLATFORM_ORDER.map((pk) => (
                  <th key={pk} className="px-2 py-2.5 text-center">
                    {PLATFORM_META[pk].shortLabel}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {companies.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-2.5 pr-4">
                    <button
                      onClick={() =>
                        onNavigate({ view: 'company', companyId: c.id, tab: 'portals' })
                      }
                      className="flex items-center gap-2.5 text-left font-semibold text-slate-900 hover:text-amber-700"
                    >
                      <PriorityBadge priority={c.priority} />
                      <span>{c.shortName}</span>
                    </button>
                  </td>
                  {PLATFORM_ORDER.map((pk) => {
                    const p = c.platforms.find((x) => x.platform === pk);
                    return (
                      <td key={pk} className="px-2 py-2.5 text-center">
                        {p ? <StatusBadge status={p.status} compact /> : '—'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

interface KpiCardProps {
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: string;
  sub: string;
}

const KpiCard: React.FC<KpiCardProps> = ({ icon, iconBg, label, value, sub }) => (
  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
    <div className="flex items-start justify-between">
      <div>
        <div className="text-xs font-medium text-slate-500">{label}</div>
        <div className="mt-1 font-display text-2xl font-extrabold tabular-nums text-slate-900">
          {value}
        </div>
      </div>
      <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${iconBg}`}>
        {icon}
      </div>
    </div>
    <div className="mt-2.5 text-[11px] text-slate-500">{sub}</div>
  </div>
);
