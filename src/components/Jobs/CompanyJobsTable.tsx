import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Briefcase,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  GraduationCap,
  Layers,
  MapPin,
  Radio,
  RotateCcw,
  Rows3,
  Trash2,
} from 'lucide-react';
import { PLATFORM_META, PLATFORM_ORDER } from '../../data/platformComparison';
import { SKILL_CATEGORY_META, SKILL_MAP } from '../../data/skillTaxonomy';
import { CompanyDataStore, JobOpening, PlatformKey, SkillCategory } from '../../data/types';
import { PlatformPill, SkillPill } from '../Common/Badges';

interface CompanyJobsTableProps {
  company: CompanyDataStore;
  jobs: JobOpening[];
  onDeleteJob: (jobId: string) => void;
}

type SortKey = 'title' | 'department' | 'location' | 'minExp' | 'platforms' | 'skills';

const MAX_EXP_SCALE = 24;

export const CompanyJobsTable: React.FC<CompanyJobsTableProps> = ({
  company,
  jobs,
  onDeleteJob,
}) => {
  const [platformFilter, setPlatformFilter] = useState<'ALL' | PlatformKey>('ALL');
  const [skillCatFilter, setSkillCatFilter] = useState<'ALL' | SkillCategory>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('minExp');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [compact, setCompact] = useState(false);
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const displayJobs = useMemo(() => {
    const filtered = jobs.filter((job) => {
      if (platformFilter !== 'ALL' && !job.platformsFound.includes(platformFilter)) return false;
      if (skillCatFilter !== 'ALL') {
        const match = job.mappedSkillIds.some((id) => SKILL_MAP[id]?.category === skillCatFilter);
        if (!match) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'title':
          cmp = a.title.localeCompare(b.title);
          break;
        case 'department':
          cmp = a.department.localeCompare(b.department);
          break;
        case 'location':
          cmp = a.location.localeCompare(b.location);
          break;
        case 'minExp':
          cmp = a.minExpYears - b.minExpYears || a.maxExpYears - b.maxExpYears;
          break;
        case 'platforms':
          cmp = a.platformsFound.length - b.platformsFound.length;
          break;
        case 'skills':
          cmp = a.mappedSkillIds.length - b.mappedSkillIds.length;
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return filtered;
  }, [jobs, platformFilter, skillCatFilter, sortKey, sortDir]);

  const stats = useMemo(() => {
    const uniqueSkills = new Set(displayJobs.flatMap((j) => j.mappedSkillIds)).size;
    const uniquePlatforms = new Set(displayJobs.flatMap((j) => j.platformsFound)).size;
    const avgMin = displayJobs.length
      ? (displayJobs.reduce((s, j) => s + j.minExpYears, 0) / displayJobs.length).toFixed(1)
      : '0';
    const avgMax = displayJobs.length
      ? (displayJobs.reduce((s, j) => s + j.maxExpYears, 0) / displayJobs.length).toFixed(1)
      : '0';
    return {
      roles: displayJobs.length,
      uniqueSkills,
      uniquePlatforms,
      avgExp: `${avgMin} – ${avgMax} yrs`,
    };
  }, [displayJobs]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'skills' || key === 'platforms' ? 'desc' : 'asc');
    }
  };

  const handleCopyRow = (job: JobOpening) => {
    const skillsText = job.mappedSkillIds
      .map((id) => {
        const sk = SKILL_MAP[id];
        return sk ? `${sk.name} [${sk.taxonomySource}:${sk.taxonomyCode}]` : id;
      })
      .join('; ');
    const text = [
      `Company: #${company.priority} ${company.name}`,
      `Role: ${job.title} (${job.department})`,
      `Location: ${job.location}`,
      `Experience: ${job.experienceRange}`,
      `Qualifications: ${job.qualifications.join(' | ')}`,
      `Platforms: ${job.platformsFound.map((p) => PLATFORM_META[p].shortLabel).join(', ')}`,
      `Mapped Skills: ${skillsText}`,
      `Keywords: ${job.rawKeywords.join(', ')}`,
      `Google CTS Category: ${job.googleCtsCategory}`,
    ].join('\n');
    navigator.clipboard.writeText(text);
    setCopiedId(job.id);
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

  const hasLocalFilter = platformFilter !== 'ALL' || skillCatFilter !== 'ALL';

  return (
    <div className="space-y-4">
      {/* Live Mini Stats + Quick Table Filters */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <Briefcase className="h-3.5 w-3.5 text-amber-600" /> Roles Listed
          </div>
          <div className="mt-1 font-display text-lg font-extrabold tabular-nums text-slate-900">
            {stats.roles}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <Layers className="h-3.5 w-3.5 text-emerald-600" /> Mapped Skills
          </div>
          <div className="mt-1 font-display text-lg font-extrabold tabular-nums text-slate-900">
            {stats.uniqueSkills}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <Clock className="h-3.5 w-3.5 text-blue-600" /> Avg Experience
          </div>
          <div className="mt-1 font-display text-base font-extrabold tabular-nums text-slate-900">
            {stats.avgExp}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Active Channels
          </div>
          <div className="mt-1 font-display text-lg font-extrabold tabular-nums text-slate-900">
            {stats.uniquePlatforms} / 6
          </div>
        </div>
      </div>

      {/* Table Sub-Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as 'ALL' | PlatformKey)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-amber-500 focus:outline-none"
          >
            <option value="ALL">All Platforms</option>
            {PLATFORM_ORDER.map((pk) => (
              <option key={pk} value={pk}>
                {PLATFORM_META[pk].shortLabel}
              </option>
            ))}
          </select>
          <select
            value={skillCatFilter}
            onChange={(e) => setSkillCatFilter(e.target.value as 'ALL' | SkillCategory)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-amber-500 focus:outline-none"
          >
            <option value="ALL">All Skill Categories</option>
            {(Object.keys(SKILL_CATEGORY_META) as SkillCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {SKILL_CATEGORY_META[cat].label}
              </option>
            ))}
          </select>
          {hasLocalFilter && (
            <button
              type="button"
              onClick={() => {
                setPlatformFilter('ALL');
                setSkillCatFilter('ALL');
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setCompact((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
            compact
              ? 'border-amber-300 bg-amber-50 text-amber-900'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Rows3 className="h-3.5 w-3.5" />
          {compact ? 'Compact' : 'Comfortable'}
        </button>
      </div>

      {/* Individual Company Jobs & Skills Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {displayJobs.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No roles for {company.shortName} match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-3 pl-4 pr-1 w-8" />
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
                {displayJobs.map((job) => {
                  const isExpanded = expandedJobId === job.id;
                  const leftPct = Math.min(100, (job.minExpYears / MAX_EXP_SCALE) * 100);
                  const widthPct = Math.max(
                    8,
                    Math.min(100 - leftPct, ((job.maxExpYears - job.minExpYears || 1) / MAX_EXP_SCALE) * 100)
                  );
                  const maxPreview = compact ? 2 : 3;
                  const visibleSkills = job.mappedSkillIds.slice(0, maxPreview);
                  const extraCount = Math.max(0, job.mappedSkillIds.length - maxPreview);
                  const padY = compact ? 'py-2.5' : 'py-3.5';

                  return (
                    <React.Fragment key={job.id}>
                      <tr
                        onClick={() => setExpandedJobId(isExpanded ? null : job.id)}
                        className={`cursor-pointer transition-colors align-top ${
                          isExpanded ? 'bg-amber-50/70' : 'bg-white hover:bg-slate-50/90'
                        }`}
                      >
                        <td className={`${padY} pl-4 pr-1 w-8 text-slate-400`}>
                          <div className="mt-1 flex h-5 w-5 items-center justify-center rounded-md hover:bg-slate-200/70">
                            {isExpanded ? (
                              <ChevronDown className="h-3.5 w-3.5 text-amber-700" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5" />
                            )}
                          </div>
                        </td>

                        <td className={`${padY} px-3 min-w-[230px] max-w-[280px]`}>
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

                        <td className={`${padY} px-3 min-w-[155px]`}>
                          <div className="flex items-start gap-1.5 text-slate-700">
                            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span className="leading-snug">{job.location}</span>
                          </div>
                        </td>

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

                        <td className={`${padY} px-3 min-w-[180px] max-w-[230px]`}>
                          <div className="flex items-start gap-1.5 text-slate-700">
                            <GraduationCap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span className="leading-snug text-[11px]">
                              {job.qualifications.join(' · ')}
                            </span>
                          </div>
                        </td>

                        <td className={`${padY} px-3 min-w-[130px]`}>
                          <div className="flex flex-wrap gap-1">
                            {job.platformsFound.map((pk) => (
                              <PlatformPill key={pk} platform={pk} />
                            ))}
                          </div>
                        </td>

                        <td className={`${padY} px-3 pr-4 min-w-[260px]`}>
                          <div className="flex flex-wrap gap-1">
                            {visibleSkills.map((sid) => (
                              <SkillPill key={sid} skillId={sid} />
                            ))}
                            {extraCount > 0 && (
                              <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                                +{extraCount} more
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-gradient-to-r from-amber-50/50 via-slate-50 to-white">
                          <td colSpan={7} className="px-6 py-5 border-t border-amber-200/70">
                            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                              <div className="lg:col-span-6 space-y-3.5">
                                <div>
                                  <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                    Role Summary
                                  </div>
                                  <p className="text-xs leading-relaxed text-slate-700">
                                    {job.summary}
                                  </p>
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
                                    <span className="font-semibold text-slate-800">Terminology Note:</span>{' '}
                                    <span className="text-slate-600 italic">{job.terminologyNotes}</span>
                                  </div>
                                  <div>
                                    <span className="font-semibold text-slate-800">Primary Channel:</span>{' '}
                                    <span className="text-slate-700">{PLATFORM_META[job.primarySource].label}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="lg:col-span-6 space-y-3.5">
                                <div>
                                  <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                    All Mapped Skills & Taxonomy Codes ({job.mappedSkillIds.length})
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {job.mappedSkillIds.map((sid) => (
                                      <SkillPill key={sid} skillId={sid} showCode />
                                    ))}
                                  </div>
                                </div>
                                <div>
                                  <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                    Raw JD Keywords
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
                                      handleCopyRow(job);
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
                                  {(job.isUserAdded || job.isLiveSynced) && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onDeleteJob(job.id);
                                      }}
                                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      Delete Role
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-2.5 text-[11px] text-slate-600">
          <span>
            Showing <strong className="text-slate-900 tabular-nums">{displayJobs.length}</strong> of{' '}
            <strong className="text-slate-900 tabular-nums">{jobs.length}</strong> jobs for{' '}
            <strong>{company.shortName}</strong>
          </span>
          <span className="text-slate-500">
            Click any row to expand full JD details & taxonomy codes
          </span>
        </div>
      </div>
    </div>
  );
};
