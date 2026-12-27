import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Code2,
  Download,
  ExternalLink,
  GitCompareArrows,
  Globe,
  Layers,
  LayoutGrid,
  Mail,
  MapPin,
  Phone,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Table2,
  Trash2,
  Briefcase,
  Award,
  BookOpen,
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
import { PLATFORM_META, PLATFORM_ORDER } from '../../data/platformComparison';
import { CANONICAL_SKILLS, SKILL_CATEGORY_META, SKILL_MAP } from '../../data/skillTaxonomy';
import {
  CompanyDataStore,
  CompanyTab,
  GoogleApiConfig,
  JobOpening,
  PlatformKey,
} from '../../data/types';
import {
  addJobToCompanyStore,
  deleteJobFromCompanyStore,
  hasCustomEdits,
  resetCompanyStore,
} from '../../services/companyStore';
import {
  exportCompanyJobsCsv,
  triggerFileDownload,
} from '../../services/googleApi';
import {
  getActiveProviderLabel,
  syncCompanyLiveOpenings,
} from '../../services/liveOpenings';
import { PlatformPill, PriorityBadge, SkillPill, StatusBadge } from '../Common/Badges';
import { CompanyJobsTable } from '../Jobs/CompanyJobsTable';

interface CompanyDetailPageProps {
  company: CompanyDataStore;
  activeTab: CompanyTab;
  onTabChange: (tab: CompanyTab) => void;
  onCompanyUpdated: (updated: CompanyDataStore) => void;
  apiConfig: GoogleApiConfig;
  globalQuery: string;
  onOpenSettings: () => void;
}

const DEPARTMENTS: JobOpening['department'][] = [
  'Production',
  'Quality & Metallurgy',
  'Maintenance',
  'Design / R&D',
  'Supply Chain',
  'Sales & Marketing',
  'HR & Admin',
  'Finance & Costing',
  'Operations',
];

export const CompanyDetailPage: React.FC<CompanyDetailPageProps> = ({
  company,
  activeTab,
  onTabChange,
  onCompanyUpdated,
  apiConfig,
  globalQuery,
  onOpenSettings,
}) => {
  const [deptFilter, setDeptFilter] = useState<string>('ALL');
  const [jobSearch, setJobSearch] = useState('');
  const [jobViewMode, setJobViewMode] = useState<'table' | 'cards'>('table');
  const [showAddJob, setShowAddJob] = useState(false);

  // Add-job form state
  const [newTitle, setNewTitle] = useState('');
  const [newDept, setNewDept] = useState<JobOpening['department']>('Production');
  const [newLocation, setNewLocation] = useState(company.plantLocations[0] ?? 'Pune, Maharashtra');
  const [newExp, setNewExp] = useState('3 – 7 years');
  const [newQual, setNewQual] = useState('B.E./B.Tech in Mechanical / Production');
  const [newSummary, setNewSummary] = useState('');
  const [newKeywords, setNewKeywords] = useState('');
  const [newPlatforms, setNewPlatforms] = useState<PlatformKey[]>(['naukri']);
  const [newSkills, setNewSkills] = useState<string[]>([]);

  // Live Openings sync state (single button in the main company header block)
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveFeedback, setLiveFeedback] = useState<{
    tone: 'success' | 'info' | 'warn' | 'error';
    message: string;
    needsApiKey?: boolean;
  } | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);
  const activeProviderLabel = getActiveProviderLabel(apiConfig);

  const customEdited = hasCustomEdits(company.id);

  const filteredJobs = useMemo(() => {
    const q = (jobSearch || globalQuery).trim().toLowerCase();
    return company.jobOpenings.filter((j) => {
      const matchDept = deptFilter === 'ALL' || j.department === deptFilter;
      const matchQ =
        !q ||
        j.title.toLowerCase().includes(q) ||
        j.summary.toLowerCase().includes(q) ||
        j.rawKeywords.some((k) => k.toLowerCase().includes(q)) ||
        j.mappedSkillIds.some((id) => SKILL_MAP[id]?.name.toLowerCase().includes(q));
      return matchDept && matchQ;
    });
  }, [company.jobOpenings, deptFilter, jobSearch, globalQuery]);

  const skillChartData = useMemo(() => {
    return [...company.skillMappings]
      .sort((a, b) => b.frequencyScore - a.frequencyScore)
      .slice(0, 12)
      .map((m) => {
        const sk = SKILL_MAP[m.skillId];
        return {
          name: sk ? sk.name.replace(' Operations', '').replace(' (AutoCAD, NX, SolidWorks)', '') : m.skillId,
          score: m.frequencyScore,
          color: sk ? SKILL_CATEGORY_META[sk.category].color : '#475569',
          taxonomy: sk ? `${sk.taxonomySource}: ${sk.taxonomyCode}` : '',
        };
      });
  }, [company.skillMappings]);

  const completenessData = useMemo(
    () =>
      company.platformJdComparisons.map((p) => ({
        platform: PLATFORM_META[p.platform].shortLabel,
        score: p.completenessScore,
        fill: PLATFORM_META[p.platform].color,
      })),
    [company.platformJdComparisons]
  );

  const handleCreateJob = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const nums = newExp.match(/\d+/g) ?? ['2', '6'];
    const minY = parseInt(nums[0], 10) || 2;
    const maxY = parseInt(nums[1] ?? String(minY + 3), 10) || minY + 3;

    const updated = addJobToCompanyStore(company.id, {
      title: newTitle.trim(),
      department: newDept,
      location: newLocation.trim() || company.headquarters,
      experienceRange: newExp.trim() || `${minY} – ${maxY} years`,
      minExpYears: minY,
      maxExpYears: maxY,
      qualifications: [newQual.trim() || 'Diploma / B.E. Mechanical'],
      platformsFound: newPlatforms.length ? newPlatforms : ['naukri'],
      primarySource: newPlatforms[0] ?? 'naukri',
      summary: newSummary.trim() || 'Manually added role stored inside this company’s isolated data store.',
      responsibilities: ['Added via ForgeTalent Hub per-company workspace.'],
      mappedSkillIds: newSkills,
      rawKeywords: newKeywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean),
      terminologyNotes: 'Custom entry stored in localStorage for ' + company.shortName,
      postingDateLabel: 'Added ' + new Date().toLocaleDateString(),
      employmentType: 'Full-Time',
      googleCtsCategory: `Manufacturing & Warehouse / ${newDept}`,
    });
    onCompanyUpdated(updated);
    setShowAddJob(false);
    setNewTitle('');
    setNewSummary('');
    setNewKeywords('');
    setNewSkills([]);
  };

  const handleDeleteJob = (jobId: string) => {
    const updated = deleteJobFromCompanyStore(company.id, jobId);
    onCompanyUpdated(updated);
  };

  const handleReset = () => {
    const fresh = resetCompanyStore(company.id);
    onCompanyUpdated(fresh);
  };

  const handleCheckLiveOpenings = async () => {
    setLiveLoading(true);
    setLiveFeedback(null);
    try {
      const res = await syncCompanyLiveOpenings(company, apiConfig);
      onCompanyUpdated(res.updatedCompany);
      if (res.error) {
        setLiveFeedback({
          tone: res.needsApiKey ? 'warn' : 'error',
          message: res.error,
          needsApiKey: res.needsApiKey,
        });
      } else if (res.newJobsCount > 0) {
        setLiveFeedback({
          tone: 'success',
          message: `Added +${res.newJobsCount} new live opening${
            res.newJobsCount === 1 ? '' : 's'
          } via ${res.providerLabel ?? 'Live API'} (matched ${res.matchedCount} of ${
            res.scannedCount
          } results). Stored in DB and updated both tables.`,
        });
      } else {
        setLiveFeedback({
          tone: 'info',
          message: `Checked ${res.scannedCount} live result${
            res.scannedCount === 1 ? '' : 's'
          } via ${res.providerLabel ?? 'Live API'} — no new openings beyond your stored data.`,
        });
      }
    } finally {
      setLiveLoading(false);
    }
  };

  const togglePlatform = (pk: PlatformKey) => {
    setNewPlatforms((prev) =>
      prev.includes(pk) ? prev.filter((x) => x !== pk) : [...prev, pk]
    );
  };

  const toggleSkill = (sid: string) => {
    setNewSkills((prev) =>
      prev.includes(sid) ? prev.filter((x) => x !== sid) : [...prev, sid]
    );
  };

  const tabs: { id: CompanyTab; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'portals', label: 'Portal Coverage', icon: <Globe className="h-4 w-4" />, count: company.platforms.length },
    { id: 'jobs', label: 'Jobs & JDs', icon: <Briefcase className="h-4 w-4" />, count: company.jobOpenings.length },
    { id: 'skills', label: 'Skill Mapping', icon: <Layers className="h-4 w-4" />, count: company.skillMappings.length },
    { id: 'diff', label: 'Cross-Platform JD Diff', icon: <GitCompareArrows className="h-4 w-4" /> },
    { id: 'store', label: 'Data Store & Export', icon: <Code2 className="h-4 w-4" /> },
  ];

  return (
    <div className="space-y-6">
      {/* Company Header Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <PriorityBadge priority={company.priority} size="md" />
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                {company.tier}
              </span>
              {company.group && (
                <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 border border-amber-200">
                  {company.group}
                </span>
              )}
              {customEdited && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                  Customized Store
                </span>
              )}
            </div>

            <div>
              <h2 className="font-display text-2xl font-extrabold text-slate-900">
                {company.name}
              </h2>
              {company.formerName && (
                <p className="mt-0.5 text-xs text-slate-500">
                  Formerly known as: <span className="font-semibold text-slate-700">{company.formerName}</span>
                </p>
              )}
            </div>

            <p className="text-sm leading-relaxed text-slate-600">{company.capacitySummary}</p>

            <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {company.headquarters}
              </span>
              {company.hrEmail && (
                <a
                  href={`mailto:${company.hrEmail}`}
                  className="inline-flex items-center gap-1.5 font-medium text-amber-700 hover:underline"
                >
                  <Mail className="h-3.5 w-3.5" />
                  {company.hrEmail}
                </a>
              )}
              {company.hrPhone && (
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  {company.hrPhone}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCheckLiveOpenings}
              disabled={liveLoading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-500 disabled:opacity-60 transition-colors"
              title={
                activeProviderLabel
                  ? `Fetch live openings for ${company.shortName} via ${activeProviderLabel} and auto-save new roles`
                  : 'Configure a free job search API to fetch live openings'
              }
            >
              {liveLoading ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Radio className="h-3.5 w-3.5" />
              )}
              {liveLoading ? 'Checking Live...' : 'Live Openings'}
            </button>
            <button
              type="button"
              onClick={() => {
                onTabChange('jobs');
                setJobViewMode('table');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
            >
              <Table2 className="h-3.5 w-3.5" />
              Jobs & Skills Table
            </button>
            <a
              href={company.careersPageUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
            >
              Official Portal
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              onClick={() => {
                const csv = exportCompanyJobsCsv(company);
                triggerFileDownload(`${company.slug}_jobs_skills.csv`, csv, 'text/csv;charset=utf-8;');
              }}
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              title="Optional: Download CSV for Excel / Google Sheets"
              aria-label="Export CSV"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Live Openings Status & Feedback Banner (inside main first block) */}
        {(liveFeedback || company.lastLiveSyncAt) && (
          <div className="mt-4 space-y-2">
            {liveFeedback && (
              <div
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                  liveFeedback.tone === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : liveFeedback.tone === 'warn'
                    ? 'border-amber-300 bg-amber-50 text-amber-950'
                    : liveFeedback.tone === 'error'
                    ? 'border-red-200 bg-red-50 text-red-800'
                    : 'border-sky-200 bg-sky-50 text-sky-900'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {liveFeedback.tone === 'success' ? (
                    <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span className="leading-snug">{liveFeedback.message}</span>
                </div>
                {liveFeedback.needsApiKey && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800"
                  >
                    Configure Free API →
                  </button>
                )}
              </div>
            )}
            {company.lastLiveSyncAt && (
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                <Radio className="h-3 w-3 text-emerald-600" />
                <span>
                  Last live check:{' '}
                  <strong className="text-slate-700">
                    {new Date(company.lastLiveSyncAt).toLocaleString()}
                  </strong>
                  {activeProviderLabel ? ` · Provider: ${activeProviderLabel}` : ''}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Certifications & Specialties Strip */}
        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 md:grid-cols-2">
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <Award className="h-3.5 w-3.5 text-emerald-600" /> Certifications & Standards
            </div>
            <div className="flex flex-wrap gap-1.5">
              {company.certifications.map((cert) => (
                <span
                  key={cert}
                  className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800"
                >
                  {cert}
                </span>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Core Sectors Served
            </div>
            <div className="flex flex-wrap gap-1.5">
              {company.sectorsServed.map((sec) => (
                <span
                  key={sec}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                >
                  {sec}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Sub-Tabs Navigation */}
      <div className="flex overflow-x-auto gap-1.5 border-b border-slate-200 pb-px">
        {tabs.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => onTabChange(t.id)}
              className={`inline-flex items-center gap-2 whitespace-nowrap rounded-t-xl border-b-2 px-4 py-2.5 text-xs font-semibold transition-all ${
                active
                  ? 'border-amber-500 bg-amber-50/60 text-amber-900'
                  : 'border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.count !== undefined && (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                    active ? 'bg-amber-200/80 text-amber-950' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: PORTAL COVERAGE */}
      {activeTab === 'portals' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs leading-relaxed text-amber-950">
            <strong>HR Channel Note:</strong> {company.hrContactNote}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {company.platforms.map((p) => (
              <div
                key={p.platform}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: PLATFORM_META[p.platform].color }}
                    />
                    <div>
                      <h4 className="font-display text-sm font-bold text-slate-900">
                        {p.label}
                      </h4>
                      <div className="text-[11px] text-slate-500">
                        Activity: <span className="font-medium text-slate-700">{p.estimatedActivity}</span>
                        {p.rating ? ` · ★ ${p.rating.toFixed(1)}` : ''}
                      </div>
                    </div>
                  </div>
                  <StatusBadge status={p.status} />
                </div>

                <p className="mt-3 text-xs leading-relaxed text-slate-700">
                  <span className="font-semibold text-slate-900">Posting Style:</span> {p.postingStyle}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{p.notes}</p>

                <div className="mt-3 rounded-lg bg-slate-50 px-2.5 py-1.5 font-mono text-[10px] text-slate-600 border border-slate-100">
                  Query: {p.searchQuery}
                </div>

                <div className="mt-auto pt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100">
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-amber-700"
                  >
                    Visit Platform
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <span className="text-[10px] text-slate-400">
                    Verified {p.lastVerified}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: JOBS & JDs */}
      {activeTab === 'jobs' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative min-w-[200px] flex-1 max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={jobSearch}
                  onChange={(e) => setJobSearch(e.target.value)}
                  placeholder="Search titles, skills, keywords..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs focus:border-amber-500 focus:bg-white focus:outline-none"
                />
              </div>
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 focus:border-amber-500 focus:outline-none"
              >
                <option value="ALL">All Departments</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                <button
                  type="button"
                  onClick={() => setJobViewMode('table')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all ${
                    jobViewMode === 'table'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Table2 className="h-3.5 w-3.5" />
                  Table
                </button>
                <button
                  type="button"
                  onClick={() => setJobViewMode('cards')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all ${
                    jobViewMode === 'cards'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Cards
                </button>
              </div>
              <button
                onClick={() => setShowAddJob((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Job to Store
              </button>
            </div>
          </div>

          {showAddJob && (
            <form
              onSubmit={handleCreateJob}
              className="rounded-2xl border border-amber-300 bg-amber-50/40 p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h4 className="font-display text-sm font-bold text-slate-900">
                  Add New Job Opening to {company.shortName}’s Isolated Store
                </h4>
                <button
                  type="button"
                  onClick={() => setShowAddJob(false)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                <input
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Job Title *"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-amber-500 focus:outline-none"
                />
                <select
                  value={newDept}
                  onChange={(e) => setNewDept(e.target.value as JobOpening['department'])}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <input
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  placeholder="Location"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                <input
                  value={newExp}
                  onChange={(e) => setNewExp(e.target.value)}
                  placeholder="Experience (e.g., 3 – 7 years)"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                <input
                  value={newQual}
                  onChange={(e) => setNewQual(e.target.value)}
                  placeholder="Qualifications"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                <input
                  value={newKeywords}
                  onChange={(e) => setNewKeywords(e.target.value)}
                  placeholder="Keywords (comma-separated)"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              <textarea
                value={newSummary}
                onChange={(e) => setNewSummary(e.target.value)}
                rows={2}
                placeholder="Role summary & JD notes..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <div>
                <div className="mb-1.5 text-[11px] font-semibold text-slate-700">Platforms Found On:</div>
                <div className="flex flex-wrap gap-1.5">
                  {PLATFORM_ORDER.map((pk) => {
                    const active = newPlatforms.includes(pk);
                    return (
                      <button
                        type="button"
                        key={pk}
                        onClick={() => togglePlatform(pk)}
                        className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
                          active
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-300 bg-white text-slate-600'
                        }`}
                      >
                        {PLATFORM_META[pk].shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <div className="mb-1.5 text-[11px] font-semibold text-slate-700">Map Canonical Skills:</div>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  {CANONICAL_SKILLS.map((sk) => {
                    const active = newSkills.includes(sk.id);
                    return (
                      <button
                        type="button"
                        key={sk.id}
                        onClick={() => toggleSkill(sk.id)}
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-medium ${
                          active
                            ? 'border-amber-600 bg-amber-500 text-slate-950 font-semibold'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                        }`}
                      >
                        {sk.name}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                >
                  Save Job to {company.shortName}
                </button>
              </div>
            </form>
          )}

          {/* Jobs Table (default) or Detailed Cards */}
          {jobViewMode === 'table' ? (
            <CompanyJobsTable
              company={company}
              jobs={filteredJobs}
              onDeleteJob={handleDeleteJob}
            />
          ) : (
            <div className="space-y-3">
              {filteredJobs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                  No job descriptions match your current filter.
                </div>
              ) : (
                filteredJobs.map((j) => (
                <article
                  key={j.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-display text-base font-bold text-slate-900">
                          {j.title}
                        </h4>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                          {j.department}
                        </span>
                        <span className="rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          {j.experienceRange}
                        </span>
                        {j.isLiveSynced && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            <Radio className="h-2.5 w-2.5" /> Live
                          </span>
                        )}
                        {j.isUserAdded && (
                          <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                            User Added
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        <span>{j.location}</span>
                        <span>·</span>
                        <span>{j.employmentType}</span>
                        <span>·</span>
                        <span className="font-mono text-[10px] text-slate-600">
                          CTS: {j.googleCtsCategory}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {j.platformsFound.map((pk) => (
                        <PlatformPill key={pk} platform={pk} />
                      ))}
                      {j.externalUrl && (
                        <a
                          href={j.externalUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="ml-1 inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-800 hover:bg-emerald-100"
                        >
                          Open <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {(j.isUserAdded || j.isLiveSynced) && (
                        <button
                          onClick={() => handleDeleteJob(j.id)}
                          className="ml-1 rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          title="Delete added/synced job"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-700">{j.summary}</p>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        Key Responsibilities
                      </div>
                      <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                        {j.responsibilities.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 border border-slate-100 space-y-2">
                      <div>
                        <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          Qualifications
                        </div>
                        <div className="text-xs font-medium text-slate-800">
                          {j.qualifications.join(' · ')}
                        </div>
                      </div>
                      <div>
                        <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          Raw Extracted Keywords
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {j.rawKeywords.map((kw) => (
                            <span
                              key={kw}
                              className="rounded bg-white border border-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-700"
                            >
                              {kw}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
                      Mapped Skills:
                    </span>
                    {j.mappedSkillIds.map((sid) => (
                      <SkillPill key={sid} skillId={sid} />
                    ))}
                  </div>

                  <div className="text-[11px] italic text-slate-500 border-t border-slate-100 pt-2">
                    Terminology note: {j.terminologyNotes}
                  </div>
                </article>
              ))
            )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SKILL MAPPING */}
      {activeTab === 'skills' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <h3 className="font-display text-base font-bold text-slate-900">
              Top Mapped Skills for {company.shortName}
            </h3>
            <p className="mb-4 text-xs text-slate-500">
              Frequency prominence score (1–100) across researched JDs & official capabilities
            </p>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={skillChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 24, bottom: 4, left: 10 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={170}
                    tick={{ fontSize: 11, fill: '#334155' }}
                  />
                  <Tooltip
                    formatter={(val: unknown, _n: unknown, props: { payload?: { taxonomy?: string } }) => [
                      `${val}/100 (${props?.payload?.taxonomy ?? ''})`,
                      'Prominence',
                    ]}
                    contentStyle={{ borderRadius: '10px', borderColor: '#e2e8f0', fontSize: '12px' }}
                  />
                  <Bar dataKey="score" radius={[0, 6, 6, 0]} barSize={18}>
                    {skillChartData.map((d, i) => (
                      <Cell key={i} fill={d.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
            <div className="border-b border-slate-200 px-5 py-4">
              <h3 className="font-display text-base font-bold text-slate-900">
                Canonical Skill → Taxonomy Mapping Table
              </h3>
              <p className="text-xs text-slate-500">
                Linked directly to O*NET, ESCO, ASDC India, and Google Cloud Talent Solution categories
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Canonical Skill</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Taxonomy Code</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Prominence</th>
                    <th className="px-4 py-3">Role Contexts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[...company.skillMappings]
                    .sort((a, b) => b.frequencyScore - a.frequencyScore)
                    .map((m) => {
                      const sk = SKILL_MAP[m.skillId];
                      if (!sk) return null;
                      const cat = SKILL_CATEGORY_META[sk.category];
                      return (
                        <tr key={m.skillId} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-semibold text-slate-900">{sk.name}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-md border px-2 py-0.5 text-[10px] font-medium ${cat.bgClass} ${cat.textClass} ${cat.borderClass}`}
                            >
                              {cat.shortLabel}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                            {sk.taxonomySource}: {sk.taxonomyCode}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                m.priorityLevel === 'Core'
                                  ? 'bg-amber-100 text-amber-900'
                                  : m.priorityLevel === 'Emerging'
                                  ? 'bg-violet-100 text-violet-800'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {m.priorityLevel}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="h-2 w-20 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${m.frequencyScore}%`,
                                    backgroundColor: cat.color,
                                  }}
                                />
                              </div>
                              <span className="font-mono text-[11px] tabular-nums text-slate-700">
                                {m.frequencyScore}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-[11px] text-slate-600">
                            {m.roleContexts.join(', ')}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: CROSS-PLATFORM JD DIFF */}
      {activeTab === 'diff' && (
        <div className="space-y-6">
          {/* Similarities vs Differences */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5">
              <h3 className="font-display text-sm font-bold text-emerald-950 mb-2.5">
                Similarities Across Platforms
              </h3>
              <ul className="space-y-2 text-xs leading-relaxed text-emerald-900 list-disc pl-4">
                {company.crossPlatformSimilarities.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-5">
              <h3 className="font-display text-sm font-bold text-amber-950 mb-2.5">
                Key Differences Across Platforms
              </h3>
              <ul className="space-y-2 text-xs leading-relaxed text-amber-950 list-disc pl-4">
                {company.crossPlatformDifferences.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* JD Completeness Chart */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <h3 className="font-display text-base font-bold text-slate-900">
              JD Technical Completeness Score by Platform
            </h3>
            <p className="mb-3 text-xs text-slate-500">
              How detailed and keyword-rich job descriptions are on each channel for {company.shortName}
            </p>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={completenessData} margin={{ top: 10, right: 16, bottom: 4, left: -12 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="platform" tick={{ fontSize: 12, fill: '#334155' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    formatter={(val: unknown) => [`${val}/100`, 'JD Completeness']}
                    contentStyle={{ borderRadius: '10px', borderColor: '#e2e8f0', fontSize: '12px' }}
                  />
                  <Bar dataKey="score" radius={[6, 6, 0, 0]} barSize={36}>
                    {completenessData.map((d, i) => (
                      <Cell key={i} fill={d.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Detailed Comparison Table */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Platform</th>
                    <th className="px-4 py-3">Tone & Format</th>
                    <th className="px-4 py-3">Keyword Emphasis</th>
                    <th className="px-4 py-3">Qualifications</th>
                    <th className="px-4 py-3">Experience Framing</th>
                    <th className="px-4 py-3">Unique / Missing Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 align-top">
                  {company.platformJdComparisons.map((row) => (
                    <tr key={row.platform} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <PlatformPill platform={row.platform} />
                        <div className="mt-1 font-mono text-[10px] text-slate-500">
                          {row.completenessScore}/100
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{row.toneAndFormat}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {row.keywordEmphasis.map((kw) => (
                            <span
                              key={kw}
                              className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700"
                            >
                              {kw}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{row.qualificationFraming}</td>
                      <td className="px-4 py-3 text-slate-600">{row.experienceFraming}</td>
                      <td className="px-4 py-3 text-slate-600">{row.missingOrUniqueDetails}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Company-Specific Terminology Glossary */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="mb-3 flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-amber-600" />
              <h3 className="font-display text-base font-bold text-slate-900">
                Distinct Terminology Used by {company.shortName}
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {company.companyTerminology.map((t) => (
                <div
                  key={t.term}
                  className="rounded-xl border border-slate-100 bg-slate-50 p-3.5"
                >
                  <div className="font-mono text-xs font-bold text-slate-900">{t.term}</div>
                  <div className="mt-1 text-xs leading-relaxed text-slate-600">{t.meaning}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: DATA STORE & EXPORT */}
      {activeTab === 'store' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Isolated Company Data Store
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Source file:{' '}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-800">
                    src/data/companies/0{company.priority}-{company.slug}.ts
                  </code>{' '}
                  · Persistent DB:{' '}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-800">
                    data/forge-live-db.json
                  </code>{' '}
                  · Browser key:{' '}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-800">
                    forge_company_store_v1_{company.id}
                  </code>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(JSON.stringify(company, null, 2));
                    setCopiedJson(true);
                    setTimeout(() => setCopiedJson(false), 1800);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {copiedJson ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Code2 className="h-3.5 w-3.5" />}
                  {copiedJson ? 'Copied!' : 'Copy JSON'}
                </button>
                <button
                  onClick={() =>
                    triggerFileDownload(
                      `${company.slug}_store.json`,
                      JSON.stringify(company, null, 2),
                      'application/json'
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download JSON
                </button>
                {customEdited && (
                  <button
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Defaults
                  </button>
                )}
              </div>
            </div>

            <pre className="mt-4 max-h-[480px] overflow-auto rounded-xl bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-emerald-300">
              {JSON.stringify(company, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
