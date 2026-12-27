import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Save,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { PLATFORM_META, PLATFORM_ORDER } from '../../data/platformComparison';
import { AnalyzedJdResult, CompanyDataStore, GoogleApiConfig, PlatformKey } from '../../data/types';
import { addJobToCompanyStore } from '../../services/companyStore';
import { analyzeJdLocally, analyzeJdWithGemini } from '../../services/googleApi';
import { SkillPill } from '../Common/Badges';

interface GeminiAnalyzerPageProps {
  companies: CompanyDataStore[];
  apiConfig: GoogleApiConfig;
  onCompanyUpdated: (updated: CompanyDataStore) => void;
  onOpenSettings: () => void;
}

const SAMPLE_JDS = [
  {
    label: 'Bharat Forge — Metallurgy QC (Naukri style)',
    title: 'Lead - Metallurgical Quality Control',
    text: `Lead - Metallurgical Quality Control
Experience: 10 - 18 years
Qualification: B.E./B.Tech or M.Tech in Metallurgical Engineering / Material Science.
Responsibilities:
- Lead steel and aluminum metallurgy lab, failure analysis, RCA and CAPA closure.
- Validate heat treatment processes, micro/macro structure testing, spectro analysis, NDT and destructive testing.
- Maintain ISO 9001, IATF 16949 QMS, APQP, PPAP, Control Plans, and handle global OEM audits.
- Coordinate shop-floor quality improvement using 7QC tools.`,
  },
  {
    label: 'Western Heat & Forge — Quality Head',
    title: 'Quality Head - Forging & Cladding',
    text: `Quality Head - Close Die & Open Die Forging
Experience: 12 - 18 yrs | Qualification: BE / DME Mechanical or Metallurgy
Core Skills: Close die hammers & presses, open die forging, heat treatment, weld cladding, Oil & Gas API valve specs.
Implement ISO 9001, IATF 16949, 8D, Fishbone, Poka-Yoke, Kaizen, APQP, PPAP, and improve On-Time Delivery (OTD).`,
  },
  {
    label: 'SSM Forge — QA & SAP QM',
    title: 'QA/QC Engineer (SAP QM & IBR)',
    text: `QA/QC & Metallurgical Engineer - Bhosari MIDC Pune
Exp: 2 to 7 years | Diploma / B.E. Mechanical or Metallurgy.
Handle dimensional inspection using micrometers, Vernier calipers, UTM, hardness testing, and ultrasonic NDT.
Manage SAP QM inspection lots, IBR approved flanges, ANSI B16.11 pipe fittings compliance, and CAPA for customer rejections.`,
  },
];

export const GeminiAnalyzerPage: React.FC<GeminiAnalyzerPageProps> = ({
  companies,
  apiConfig,
  onCompanyUpdated,
  onOpenSettings,
}) => {
  const [titleHint, setTitleHint] = useState('');
  const [rawText, setRawText] = useState(SAMPLE_JDS[0].text);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalyzedJdResult | null>(() =>
    analyzeJdLocally(SAMPLE_JDS[0].text, SAMPLE_JDS[0].title)
  );

  // Save to company store controls
  const [targetCompanyId, setTargetCompanyId] = useState<string>(companies[0]?.id ?? 'bharat-forge');
  const [targetPlatform, setTargetPlatform] = useState<PlatformKey>('naukri');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const hasGemini = Boolean(apiConfig.geminiApiKey.trim());

  const handleAnalyze = async (mode: 'auto' | 'local' | 'gemini') => {
    setError(null);
    setSavedNotice(null);
    if (!rawText.trim()) {
      setError('Paste a job description first.');
      return;
    }

    const useGemini = mode === 'gemini' || (mode === 'auto' && hasGemini);
    if (!useGemini) {
      setResult(analyzeJdLocally(rawText, titleHint));
      return;
    }

    setLoading(true);
    try {
      const res = await analyzeJdWithGemini(rawText, apiConfig, titleHint);
      setResult(res);
    } catch (err) {
      setError(
        `${err instanceof Error ? err.message : 'Gemini call failed.'} Falling back to local NLP analyzer.`
      );
      setResult(analyzeJdLocally(rawText, titleHint));
    } finally {
      setLoading(false);
    }
  };

  const handleSaveToCompany = () => {
    if (!result) return;
    const updated = addJobToCompanyStore(targetCompanyId, {
      title: result.jobTitle,
      department: result.department,
      location: companies.find((c) => c.id === targetCompanyId)?.plantLocations[0] ?? 'Pune, Maharashtra',
      experienceRange: result.experienceRange,
      minExpYears: result.minExpYears,
      maxExpYears: result.maxExpYears,
      qualifications: result.qualifications,
      platformsFound: [targetPlatform],
      primarySource: targetPlatform,
      summary: rawText.trim().slice(0, 260) + (rawText.length > 260 ? '…' : ''),
      responsibilities: result.recommendations,
      mappedSkillIds: result.matchedCanonicalSkillIds,
      rawKeywords: [
        ...result.technicalSkills,
        ...result.certificationsAndStandards,
        ...result.toolsAndSoftware,
      ].slice(0, 12),
      terminologyNotes: result.platformToneAssessment,
      postingDateLabel: `Analyzed (${result.analysisMode === 'gemini-live' ? 'Gemini AI' : 'Local NLP'})`,
      employmentType: result.minExpYears === 0 ? 'Trainee / GET' : 'Full-Time',
      googleCtsCategory: result.googleCtsCategory,
    });
    onCompanyUpdated(updated);
    setSavedNotice(`Saved "${result.jobTitle}" & updated skill map in ${updated.shortName}'s isolated store!`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-500" />
            <h2 className="font-display text-lg font-bold text-slate-900">
              Google Gemini API · Job Description Analyzer & Skill Mapper
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Paste any job description from an official portal, LinkedIn, Naukri, Indeed, Glassdoor, or Foundit.
            Extract structured skills, standards, qualifications, experience & distinct terminology — then save directly into any of the 7 company stores.
          </p>
        </div>
        <button
          onClick={onOpenSettings}
          className={`shrink-0 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
            hasGemini
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
          }`}
        >
          {hasGemini ? `Gemini Live (${apiConfig.geminiModel})` : 'Configure Gemini API Key'}
        </button>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Input Column */}
        <div className="xl:col-span-5 space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
            <div>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Quick-Load Researched Samples
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_JDS.map((s) => (
                  <button
                    key={s.label}
                    onClick={() => {
                      setTitleHint(s.title);
                      setRawText(s.text);
                      setSavedNotice(null);
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-amber-300 hover:bg-amber-50"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Job Title (Optional Hint)
              </label>
              <input
                type="text"
                value={titleHint}
                onChange={(e) => setTitleHint(e.target.value)}
                placeholder="e.g., Lead – Metallurgical Quality Control"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-amber-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Paste Full Job Description
              </label>
              <textarea
                rows={12}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Paste JD text here..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] leading-relaxed focus:border-amber-500 focus:bg-white focus:outline-none"
              />
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => handleAnalyze('auto')}
                disabled={loading}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4 text-amber-400" />
                {loading
                  ? 'Analyzing...'
                  : hasGemini
                  ? 'Analyze with Gemini AI'
                  : 'Analyze (Smart Local NLP)'}
              </button>
              <button
                onClick={() => handleAnalyze('local')}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                title="Force offline rule + taxonomy alias extraction"
              >
                <Wand2 className="h-3.5 w-3.5" />
                Local Only
              </button>
            </div>
          </div>
        </div>

        {/* Output Column */}
        <div className="xl:col-span-7 space-y-4">
          {result ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        result.analysisMode === 'gemini-live'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-sky-100 text-sky-800'
                      }`}
                    >
                      {result.analysisMode === 'gemini-live'
                        ? 'Google Gemini Live'
                        : 'Smart Local Taxonomy Parser'}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700">
                      {result.department}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-lg font-bold text-slate-900">
                    {result.jobTitle}
                  </h3>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                    Google CTS Category: {result.googleCtsCategory}
                  </div>
                </div>
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-right">
                  <div className="text-[10px] font-semibold uppercase text-amber-800">Experience</div>
                  <div className="text-xs font-bold text-amber-950">{result.experienceRange}</div>
                </div>
              </div>

              {/* Qualifications */}
              <div>
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Qualifications
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {result.qualifications.map((q) => (
                    <span
                      key={q}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800"
                    >
                      {q}
                    </span>
                  ))}
                </div>
              </div>

              {/* Extracted Skill Groups */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <TagGroup title="Technical & Domain Skills" items={result.technicalSkills} tone="amber" />
                <TagGroup title="Standards & Certifications" items={result.certificationsAndStandards} tone="emerald" />
                <TagGroup title="Tools, CAD / CAE / ERP" items={result.toolsAndSoftware} tone="sky" />
                <TagGroup title="Soft & Leadership Skills" items={result.softSkills} tone="slate" />
              </div>

              {/* Canonical Mapped IDs */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Matched Canonical Taxonomy Skills ({result.matchedCanonicalSkillIds.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {result.matchedCanonicalSkillIds.length > 0 ? (
                    result.matchedCanonicalSkillIds.map((id) => (
                      <SkillPill key={id} skillId={id} showCode />
                    ))
                  ) : (
                    <span className="text-xs text-slate-500">No direct alias hits — try adding more domain keywords or using Gemini AI mode.</span>
                  )}
                </div>
              </div>

              {/* Platform Tone Assessment */}
              <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 text-xs text-blue-950">
                <strong>Platform Style Assessment:</strong> {result.platformToneAssessment}
              </div>

              {/* Distinct Terminology */}
              {result.distinctTerminology.length > 0 && (
                <div>
                  <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Distinct Industry Terminology Detected
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {result.distinctTerminology.map((t) => (
                      <div
                        key={t.term}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                      >
                        <div className="font-mono font-bold text-slate-900">{t.term}</div>
                        <div className="text-[11px] text-slate-600">{t.note}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Save to One of the 7 Isolated Company Stores */}
              <div className="rounded-xl border border-amber-300 bg-amber-50/50 p-4 space-y-3">
                <div className="text-xs font-bold text-slate-900">
                  Save Analyzed Job & Skill Mappings to Company Store
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    value={targetCompanyId}
                    onChange={(e) => setTargetCompanyId(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
                  >
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        #{c.priority} · {c.shortName}
                      </option>
                    ))}
                  </select>
                  <select
                    value={targetPlatform}
                    onChange={(e) => setTargetPlatform(e.target.value as PlatformKey)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
                  >
                    {PLATFORM_ORDER.map((pk) => (
                      <option key={pk} value={pk}>
                        Source: {PLATFORM_META[pk].shortLabel}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={handleSaveToCompany}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save to Store
                  </button>
                </div>
                {savedNotice && (
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    {savedNotice}
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

const TagGroup: React.FC<{ title: string; items: string[]; tone: 'amber' | 'emerald' | 'sky' | 'slate' }> = ({
  title,
  items,
  tone,
}) => {
  const styles = {
    amber: 'bg-amber-50 text-amber-900 border-amber-200',
    emerald: 'bg-emerald-50 text-emerald-900 border-emerald-200',
    sky: 'bg-sky-50 text-sky-900 border-sky-200',
    slate: 'bg-slate-100 text-slate-800 border-slate-200',
  }[tone];

  return (
    <div>
      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        {title}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {items.length > 0 ? (
          items.map((it) => (
            <span key={it} className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${styles}`}>
              {it}
            </span>
          ))
        ) : (
          <span className="text-[11px] text-slate-400 italic">None explicitly detected</span>
        )}
      </div>
    </div>
  );
};
