import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  Layers,
  LayoutList,
  MapPin,
  Radio,
  RotateCcw,
  Rows3,
  Search,
  Table2,
  Briefcase,
  Building2,
  Clock,
  GraduationCap,
} from 'lucide-react';
import { PLATFORM_META, PLATFORM_ORDER } from '../../data/platformComparison';
import { SKILL_CATEGORY_META, SKILL_MAP } from '../../data/skillTaxonomy';
import {
  ActiveRoute,
  CompanyDataStore,
  JobOpening,
  PlatformKey,
  SkillCategory,
} from '../../data/types';
import { PlatformPill, PriorityBadge, SkillPill } from '../Common/Badges';

interface MasterJobsTablePageProps {
  companies: CompanyDataStore[];
  onNavigate: (next: ActiveRoute) => void;
  globalQuery: string;
}

interface FlatJobRow {
  company: CompanyDataStore;
  job: JobOpening;
}

type SortKey = 'priority' | 'title' | 'minExp' | 'skills' | 'platforms' | 'location';
type ExpBand = 'ALL' | 'fresher' | 'early' | 'mid' | 'senior';

const MAX_EXP_SCALE = 24;

export const MasterJobsTablePage: React.FC<MasterJobsTablePageProps> = ({
  companies,
  onNavigate,
  globalQuery,
}) => {
  const [localSearch, setLocalSearch] = useState('');
  const [companyFilter, setCompanyFilter] = useState<string>('ALL');
  const [deptFilter, setDeptFilter] = useState<string>('ALL');
  const [platformFilter, setPlatformFilter] = useState<'ALL' | PlatformKey>('ALL');
  const [expFilter, setExpFilter] = useState<ExpBand>('ALL');
  const [skillCatFilter, setSkillCatFilter] = useState<'ALL' | SkillCategory>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('priority');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [groupByCompany, setGroupByCompany] = useState(false);
  const [compact, setCompact] = useState(false);
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const allRows: FlatJobRow[] = useMemo(
    () =>
      companies.flatMap((company) =>
        company.jobOpenings.map((job) => ({ company, job }))
      ),
    [companies]
  );

  const departments = useMemo(() => {
    const set = new Set<string>();
    for (const r of allRows) set.add(r.job.department);
    return Array.from(set).sort();
  }, [allRows]);

  const filteredRows = useMemo(() => {
    const q = (localSearch || globalQuery).trim().toLowerCase();
    const list = allRows.filter(({ company, job }) => {
      if (companyFilter !== 'ALL' && company.id !== companyFilter) return false;
      if (deptFilter !== 'ALL' && job.department !== deptFilter) return false;
      if (platformFilter !== 'ALL' && !job.platformsFound.includes(platformFilter)) return false;

      if (expFilter === 'fresher' && job.minExpYears > 1) return false;
      if (expFilter === 'early' && !(job.minExpYears <= 5 && job.maxExpYears >= 2)) return false;
      if (expFilter === 'mid' && !(job.minExpYears <= 10 && job.maxExpYears >= 5)) return false;
      if (expFilter === 'senior' && job.maxExpYears < 10) return false;

      if (skillCatFilter !== 'ALL') {
        const hasCat = job.mappedSkillIds.some(
          (id) => SKILL_MAP[id]?.category === skillCatFilter
        );
        if (!hasCat) return false;
      }

      if (q) {
        const hay = [
          company.name,
          company.shortName,
          company.formerName ?? '',
          job.title,
          job.department,
          job.location,
          job.experienceRange,
          job.summary,
          job.googleCtsCategory,
          ...job.qualifications,
          ...job.rawKeywords,
          ...job.mappedSkillIds.map((id) => {
            const sk = SKILL_MAP[id];
            return sk ? `${sk.name} ${sk.taxonomySource} ${sk.taxonomyCode}` : id;
          }),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'priority':
          cmp = a.company.priority - b.company.priority || a.job.title.localeCompare(b.job.title);
          break;
        case 'title':
          cmp = a.job.title.localeCompare(b.job.title);
          break;
        case 'minExp':
          cmp = a.job.minExpYears - b.job.minExpYears || a.job.maxExpYears - b.job.maxExpYears;
          break;
        case 'skills':
          cmp = a.job.mappedSkillIds.length - b.job.mappedSkillIds.length;
          break;
        case 'platforms':
          cmp = a.job.platformsFound.length - b.job.platformsFound.length;
          break;
        case 'location':
          cmp = a.job.location.localeCompare(b.job.location);
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [
    allRows,
    localSearch,
    globalQuery,
    companyFilter,
    deptFilter,
    platformFilter,
    expFilter,
    skillCatFilter,
    sortKey,
    sortDir,
  ]);

  const summary = useMemo(() => {
    const companyIds = new Set(filteredRows.map((r) => r.company.id));
    const skillIds = new Set(filteredRows.flatMap((r) => r.job.mappedSkillIds));
    const avgMin = filteredRows.length
      ? (filteredRows.reduce((s, r) => s + r.job.minExpYears, 0) / filteredRows.length).toFixed(1)
      : '0';
    const avgMax = filteredRows.length
      ? (filteredRows.reduce((s, r) => s + r.job.maxExpYears, 0) / filteredRows.length).toFixed(1)
      : '0';
    return {
      jobs: filteredRows.length,
      companies: companyIds.size,
      skills: skillIds.size,
      avgExp: `${avgMin} – ${avgMax} yrs`,
    };
  }, [filteredRows]);

  const groupedRows = useMemo(() => {
    const map = new Map<string, { company: CompanyDataStore; rows: FlatJobRow[] }>();
    for (const r of filteredRows) {
      if (!map.has(r.company.id)) {
        map.set(r.company.id, { company: r.company, rows: [] });
      }
      map.get(r.company.id)!.rows.push(r);
    }
    return Array.from(map.values()).sort((a, b) => a.company.priority - b.company.priority);
  }, [filteredRows]);

  const hasFilters =
    Boolean(localSearch) ||
    companyFilter !== 'ALL' ||
    deptFilter !== 'ALL' ||
    platformFilter !== 'ALL' ||
    expFilter !== 'ALL' ||
    skillCatFilter !== 'ALL';

  const resetFilters = () => {
    setLocalSearch('');
    setCompanyFilter('ALL');
    setDeptFilter('ALL');
    setPlatformFilter('ALL');
    setExpFilter('ALL');
    setSkillCatFilter('ALL');
    setSortKey('priority');
    setSortDir('asc');
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'skills' || key === 'platforms' ? 'desc' : 'asc');
    }
  };

  const handleCopyRow = (row: FlatJobRow) => {
    const skillsText = row.job.mappedSkillIds
      .map((id) => {
        const sk = SKILL_MAP[id];
        return sk ? `${sk.name} [${sk.taxonomySource}:${sk.taxonomyCode}]` : id;
      })
      .join('; ');
    const text = [
      `Company: #${row.company.priority} ${row.company.name}`,
      `Role: ${row.job.title} (${row.job.department})`,
      `Location: ${row.job.location}`,
      `Experience: ${row.job.experienceRange}`,
      `Qualifications: ${row.job.qualifications.join(' | ')}`,
      `Platforms: ${row.job.platformsFound.map((p) => PLATFORM_META[p].shortLabel).join(', ')}`,
      `Mapped Skills: ${skillsText}`,
      `Keywords: ${row.job.rawKeywords.join(', ')}`,
      `Google CTS Category: ${row.job.googleCtsCategory}`,
    ].join('\n');
    navigator.clipboard.writeText(text);
    setCopiedId(row.job.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const SortIcon = ({ col }: { col: SortKey }) => {
    if (sortKey !== col) return <ArrowUpDown className="h-3 w-3 text-slate-400" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-amber-600" />
    ) : (
      <ArrowDown className="h-3 w-3 text-amber-600" />
    );
  };

  const renderJobRows = (rows: FlatJobRow[], hideCompanyCol = false) =>
    rows.map((row) => {
      const { company, job } = row;
      const isExpanded = expandedJobId === job.id;
      const leftPct = Math.min(100, (job.minExpYears / MAX_EXP_SCALE) * 100);
      const widthPct = Math.max(
        8,
        Math.min(100 - leftPct, ((job.maxExpYears - job.minExpYears || 1) / MAX_EXP_SCALE) * 100)
      );
      const maxSkillsPreview = compact ? 2 : 3;
      const visibleSkills = job.mappedSkillIds.slice(0, maxSkillsPreview);
      const extraSkillsCount = Math.max(0, job.mappedSkillIds.length - maxSkillsPreview);
      const padY = compact ? 'py-2.5' : 'py-3.5';

      return (
        <React.Fragment key={job.id}>
          <tr
            onClick={() => setExpandedJobId(isExpanded ? null : job.id)}
            className={`cursor-pointer transition-colors align-top ${
              isExpanded
                ? 'bg-amber-50/70'
                : 'bg-white hover:bg-slate-50/90'
            }`}
          >
            {/* Expand chevron */}
            <td className={`${padY} pl-4 pr-1 w-8 text-slate-400`}>
              <div className="mt-1 flex h-5 w-5 items-center justify-center rounded-md hover:bg-slate-200/70">
                {isExpanded ? (
                  <ChevronDown className="h-3.5 w-3.5 text-amber-700" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </div>
            </td>

            {/* Company */}
            {!hideCompanyCol && (
              <td className={`${padY} px-3 min-w-[170px]`}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onNavigate({ view: 'company', companyId: company.id, tab: 'jobs' });
                  }}
                  className="group flex items-start gap-2 text-left"
                >
                  <PriorityBadge priority={company.priority} />
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 group-hover:text-amber-700 transition-colors leading-snug">
                      {company.shortName}
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-500 truncate max-w-[140px]">
                      {company.tier}
                    </div>
                  </div>
                </button>
              </td>
            )}

            {/* Available Job Role */}
            <td className={`${padY} px-3 min-w-[230px] max-w-[290px]`}>
              <div className="font-semibold text-slate-900 leading-snug">{job.title}</div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                  {job.department}
                </span>
                {job.employmentType === 'Trainee / GET' && (
                  <span className="rounded-md border border-violet-200 bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                    GET / Trainee
                  </span>
                )}
                {job.isLiveSynced && (
                  <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    <Radio className="h-2.5 w-2.5" /> Live
                  </span>
                )}
                {job.isUserAdded && (
                  <span className="rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                    Added
                  </span>
                )}
                {job.salaryText && (
                  <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                    {job.salaryText}
                  </span>
                )}
              </div>
            </td>

            {/* Location */}
            <td className={`${padY} px-3 min-w-[155px]`}>
              <div className="flex items-start gap-1.5 text-slate-700">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="leading-snug">{job.location}</span>
              </div>
            </td>

            {/* Experience + visual range bar */}
            <td className={`${padY} px-3 min-w-[130px]`}>
              <div className="font-mono text-[11px] font-bold tabular-nums text-slate-900">
                {job.experienceRange}
              </div>
              <div
                className="relative mt-1.5 h-1.5 w-24 rounded-full bg-slate-100 overflow-hidden"
                title={`Scale: 0–${MAX_EXP_SCALE} years`}
              >
                <div
                  className="absolute top-0 h-full rounded-full bg-gradient-to-r from-amber-400 to-amber-600"
                  style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                />
              </div>
              <div className="mt-0.5 flex justify-between w-24 font-mono text-[9px] text-slate-400">
                <span>0y</span>
                <span>12y</span>
                <span>24y</span>
              </div>
            </td>

            {/* Qualification */}
            <td className={`${padY} px-3 min-w-[180px] max-w-[230px]`}>
              <div className="flex items-start gap-1.5 text-slate-700">
                <GraduationCap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="leading-snug text-[11px]">
                  {job.qualifications.join(' · ')}
                </span>
              </div>
            </td>

            {/* Platforms */}
            <td className={`${padY} px-3 min-w-[135px]`}>
              <div className="flex flex-wrap gap-1">
                {job.platformsFound.map((pk) => (
                  <PlatformPill key={pk} platform={pk} />
                ))}
              </div>
            </td>

            {/* Mapped Skills Required */}
            <td className={`${padY} px-3 pr-4 min-w-[260px]`}>
              <div className="flex flex-wrap gap-1">
                {visibleSkills.map((sid) => (
                  <SkillPill key={sid} skillId={sid} />
                ))}
                {extraSkillsCount > 0 && (
                  <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                    +{extraSkillsCount} more
                  </span>
                )}
              </div>
            </td>
          </tr>

          {/* Expanded inline detail panel */}
          {isExpanded && (
            <tr className="bg-gradient-to-r from-amber-50/50 via-slate-50 to-white">
              <td colSpan={hideCompanyCol ? 7 : 8} className="px-6 py-5 border-t border-amber-200/70">
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  {/* Left: Summary, Responsibilities, CTS */}
                  <div className="lg:col-span-6 space-y-4">
                    <div>
                      <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Role Summary
                      </div>
                      <p className="text-xs leading-relaxed text-slate-700">{job.summary}</p>
                    </div>
                    <div>
                      <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Key Responsibilities
                      </div>
                      <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                        {job.responsibilities.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-[11px] space-y-1">
                      <div>
                        <span className="font-semibold text-slate-800">Google CTS Occupation:</span>{' '}
                        <span className="font-mono text-slate-600">{job.googleCtsCategory}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-slate-800">Terminology Insight:</span>{' '}
                        <span className="text-slate-600 italic">{job.terminologyNotes}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-slate-800">Primary Channel:</span>{' '}
                        <span className="text-slate-700">{PLATFORM_META[job.primarySource].label}</span>
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span className="text-slate-500">{job.postingDateLabel}</span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Full Skill Mapping with Taxonomy Codes + Raw Keywords + Actions */}
                  <div className="lg:col-span-6 space-y-4">
                    <div>
                      <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Complete Mapped Skills Required ({job.mappedSkillIds.length} canonical skills)
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {job.mappedSkillIds.map((sid) => (
                          <SkillPill key={sid} skillId={sid} showCode />
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Raw JD Keywords Extracted
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {job.rawKeywords.map((kw) => (
                          <span
                            key={kw}
                            className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] text-slate-700"
                          >
                            {kw}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/80">
                      {job.externalUrl && (
                        <a
                          href={job.externalUrl}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                        >
                          View Live Posting
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopyRow(row);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {copiedId === job.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-slate-500" />
                        )}
                        {copiedId === job.id ? 'Copied Row' : 'Copy Details'}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onNavigate({ view: 'company', companyId: company.id, tab: 'jobs' });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        Open {company.shortName} Section
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </td>
            </tr>
          )}
        </React.Fragment>
      );
    });

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <section className="rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-steel-900 p-6 text-white shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
              <Table2 className="h-3.5 w-3.5" />
              <span>Interactive Master Database · No Excel Needed</span>
            </div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight">
              All Available Jobs, Locations, Experience & Skill Mappings
            </h2>
            <p className="text-xs sm:text-sm text-slate-300">
              Unified live table combining all 7 companies’ isolated data stores. Filter by company,
              experience band, department, recruitment platform, or skill category — and click any
              row to expand full JDs, responsibilities, and `O*NET / ESCO / ASDC` skill codes.
            </p>
          </div>

          {/* Live Summary Mini KPIs */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 shrink-0">
            <MiniStat icon={<Briefcase className="h-3.5 w-3.5 text-amber-300" />} label="Jobs Shown" value={`${summary.jobs}`} />
            <MiniStat icon={<Building2 className="h-3.5 w-3.5 text-sky-300" />} label="Companies" value={`${summary.companies} / 7`} />
            <MiniStat icon={<Layers className="h-3.5 w-3.5 text-emerald-300" />} label="Unique Skills" value={`${summary.skills}`} />
            <MiniStat icon={<Clock className="h-3.5 w-3.5 text-violet-300" />} label="Avg Exp." value={summary.avgExp} />
          </div>
        </div>
      </section>

      {/* Filter & View Controls Toolbar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search */}
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search jobs, companies, locations, qualifications, skills, codes..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          {/* View Mode Toggle: Flat vs Grouped */}
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setGroupByCompany(false)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-all ${
                !groupByCompany
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              Flat Table
            </button>
            <button
              type="button"
              onClick={() => setGroupByCompany(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-all ${
                groupByCompany
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" />
              Group by Company
            </button>
          </div>

          {/* Density Toggle */}
          <button
            type="button"
            onClick={() => setCompact((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[11px] font-semibold transition-colors ${
              compact
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
            title="Toggle compact / comfortable row spacing"
          >
            <Rows3 className="h-3.5 w-3.5" />
            {compact ? 'Compact' : 'Comfortable'}
          </button>
        </div>

        {/* Multi-Facet Dropdowns */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={companyFilter}
            onChange={(e) => setCompanyFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-amber-500 focus:outline-none"
          >
            <option value="ALL">All 7 Companies</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                #{c.priority} · {c.shortName} ({c.jobOpenings.length})
              </option>
            ))}
          </select>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-amber-500 focus:outline-none"
          >
            <option value="ALL">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as 'ALL' | PlatformKey)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-amber-500 focus:outline-none"
          >
            <option value="ALL">All Platforms</option>
            {PLATFORM_ORDER.map((pk) => (
              <option key={pk} value={pk}>
                {PLATFORM_META[pk].shortLabel}
              </option>
            ))}
          </select>

          <select
            value={expFilter}
            onChange={(e) => setExpFilter(e.target.value as ExpBand)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-amber-500 focus:outline-none"
          >
            <option value="ALL">Any Experience</option>
            <option value="fresher">Fresher / GET (0–1 yr)</option>
            <option value="early">Early Career (2–5 yrs)</option>
            <option value="mid">Mid Level (5–10 yrs)</option>
            <option value="senior">Senior / Lead (10+ yrs)</option>
          </select>

          <select
            value={skillCatFilter}
            onChange={(e) => setSkillCatFilter(e.target.value as 'ALL' | SkillCategory)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-amber-500 focus:outline-none"
          >
            <option value="ALL">All Skill Categories</option>
            {(Object.keys(SKILL_CATEGORY_META) as SkillCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {SKILL_CATEGORY_META[cat].label}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="ml-auto inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
            >
              <RotateCcw className="h-3 w-3" />
              Reset Filters
            </button>
          )}
        </div>
      </section>

      {/* Main Interactive Data Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {filteredRows.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <div className="font-display text-base font-bold text-slate-800">
              No matching jobs found
            </div>
            <p className="text-xs text-slate-500">
              Try clearing a filter or broadening your search term.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Filters
            </button>
          </div>
        ) : !groupByCompany ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1160px] text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-3 pl-4 pr-1 w-8" />
                  <th className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('priority')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Company <SortIcon col="priority" />
                    </button>
                  </th>
                  <th className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('title')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Available Job Role <SortIcon col="title" />
                    </button>
                  </th>
                  <th className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('location')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Location <SortIcon col="location" />
                    </button>
                  </th>
                  <th className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('minExp')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Experience <SortIcon col="minExp" />
                    </button>
                  </th>
                  <th className="px-3 py-3">Qualification</th>
                  <th className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('platforms')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Platforms <SortIcon col="platforms" />
                    </button>
                  </th>
                  <th className="px-3 py-3 pr-4">
                    <button
                      type="button"
                      onClick={() => handleSort('skills')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Mapped Skills Required <SortIcon col="skills" />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {renderJobRows(filteredRows, false)}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {groupedRows.map(({ company, rows }) => (
              <div key={company.id}>
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-5 py-3 border-b border-slate-200/80">
                  <div className="flex items-center gap-2.5">
                    <PriorityBadge priority={company.priority} />
                    <span className="font-display text-sm font-bold text-slate-900">
                      {company.name}
                    </span>
                    <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                      {rows.length} {rows.length === 1 ? 'role' : 'roles'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate({ view: 'company', companyId: company.id, tab: 'portals' })
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:text-amber-800"
                  >
                    Company Workspace <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1000px] text-left text-xs">
                    <thead className="border-b border-slate-100 bg-white text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="py-2 pl-4 pr-1 w-8" />
                        <th className="px-3 py-2">Available Job Role</th>
                        <th className="px-3 py-2">Location</th>
                        <th className="px-3 py-2">Experience</th>
                        <th className="px-3 py-2">Qualification</th>
                        <th className="px-3 py-2">Platforms</th>
                        <th className="px-3 py-2 pr-4">Mapped Skills Required</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {renderJobRows(rows, true)}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Table Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 text-[11px] text-slate-600">
          <span>
            Showing <strong className="text-slate-900 tabular-nums">{filteredRows.length}</strong> of{' '}
            <strong className="text-slate-900 tabular-nums">{allRows.length}</strong> total job
            records across <strong className="text-slate-900">{summary.companies}</strong> companies.
          </span>
          <span className="text-slate-500">
            Click any row to inspect full responsibilities, terminology notes & taxonomy codes
          </span>
        </div>
      </section>
    </div>
  );
};

const MiniStat: React.FC<{ icon: React.ReactNode; label: string; value: string }> = ({
  icon,
  label,
  value,
}) => (
  <div className="rounded-xl border border-white/10 bg-white/10 px-3 py-2 backdrop-blur-xs">
    <div className="flex items-center gap-1.5 text-[10px] font-medium text-slate-300">
      {icon}
      <span>{label}</span>
    </div>
    <div className="mt-0.5 font-display text-sm font-bold tabular-nums text-white whitespace-nowrap">
      {value}
    </div>
  </div>
);
