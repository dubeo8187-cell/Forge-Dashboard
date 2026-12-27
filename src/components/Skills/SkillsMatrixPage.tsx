import React, { useMemo, useState } from 'react';
import {
  CANONICAL_SKILLS,
  SKILL_CATEGORY_META,
} from '../../data/skillTaxonomy';
import { ActiveRoute, CompanyDataStore, SkillCategory, TaxonomySource } from '../../data/types';

interface SkillsMatrixPageProps {
  companies: CompanyDataStore[];
  onNavigate: (next: ActiveRoute) => void;
  globalQuery: string;
}

const TAXONOMY_SOURCES: TaxonomySource[] = ['O*NET', 'ESCO', 'ASDC India', 'Google CTS', 'Industry Std'];

export const SkillsMatrixPage: React.FC<SkillsMatrixPageProps> = ({
  companies,
  onNavigate,
  globalQuery,
}) => {
  const [catFilter, setCatFilter] = useState<'ALL' | SkillCategory>('ALL');
  const [taxFilter, setTaxFilter] = useState<'ALL' | TaxonomySource>('ALL');
  const [localSearch, setLocalSearch] = useState('');

  const filteredSkills = useMemo(() => {
    const q = (localSearch || globalQuery).trim().toLowerCase();
    return CANONICAL_SKILLS.filter((sk) => {
      const okCat = catFilter === 'ALL' || sk.category === catFilter;
      const okTax = taxFilter === 'ALL' || sk.taxonomySource === taxFilter;
      const okQ =
        !q ||
        sk.name.toLowerCase().includes(q) ||
        sk.taxonomyCode.toLowerCase().includes(q) ||
        sk.aliases.some((a) => a.toLowerCase().includes(q));
      return okCat && okTax && okQ;
    }).sort((a, b) => {
      const countA = companies.filter((c) => c.skillMappings.some((m) => m.skillId === a.id)).length;
      const countB = companies.filter((c) => c.skillMappings.some((m) => m.skillId === b.id)).length;
      return countB - countA;
    });
  }, [catFilter, taxFilter, localSearch, globalQuery, companies]);

  // Keyword frequency across rawKeywords in all JDs
  const topRawKeywords = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of companies) {
      for (const j of c.jobOpenings) {
        for (const kw of j.rawKeywords) {
          counts[kw] = (counts[kw] ?? 0) + 1;
        }
      }
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 32);
  }, [companies]);

  const cellColor = (score: number | undefined) => {
    if (!score) return 'bg-slate-50 text-slate-300';
    if (score >= 85) return 'bg-amber-500 text-slate-950 font-bold';
    if (score >= 75) return 'bg-amber-300 text-amber-950 font-semibold';
    if (score >= 60) return 'bg-amber-100 text-amber-900 font-medium';
    return 'bg-slate-100 text-slate-700';
  };

  return (
    <div className="space-y-6">
      {/* Keyword Tag Cloud */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="mb-3">
          <h2 className="font-display text-base font-bold text-slate-900">
            Frequently Used Raw JD Keywords Across All 7 Companies
          </h2>
          <p className="text-xs text-slate-500">
            Extracted from official portals, Naukri, LinkedIn, and Indeed job descriptions
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {topRawKeywords.map(([kw, count]) => (
            <button
              key={kw}
              onClick={() => setLocalSearch(kw)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                count >= 3
                  ? 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span>{kw}</span>
              <span className="rounded bg-white/80 px-1 py-0.5 font-mono text-[10px] text-slate-500">
                ×{count}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Filters */}
      <section className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
        <input
          type="text"
          value={localSearch}
          onChange={(e) => setLocalSearch(e.target.value)}
          placeholder="Search skills, aliases, or O*NET/ASDC codes..."
          className="min-w-[220px] flex-1 max-w-xs rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs focus:border-amber-500 focus:bg-white focus:outline-none"
        />
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value as 'ALL' | SkillCategory)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700"
        >
          <option value="ALL">All Skill Categories</option>
          {(Object.keys(SKILL_CATEGORY_META) as SkillCategory[]).map((cat) => (
            <option key={cat} value={cat}>
              {SKILL_CATEGORY_META[cat].label}
            </option>
          ))}
        </select>
        <select
          value={taxFilter}
          onChange={(e) => setTaxFilter(e.target.value as 'ALL' | TaxonomySource)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700"
        >
          <option value="ALL">All Taxonomy Sources</option>
          {TAXONOMY_SOURCES.map((ts) => (
            <option key={ts} value={ts}>
              {ts}
            </option>
          ))}
        </select>
        {(localSearch || catFilter !== 'ALL' || taxFilter !== 'ALL') && (
          <button
            onClick={() => {
              setLocalSearch('');
              setCatFilter('ALL');
              setTaxFilter('ALL');
            }}
            className="text-xs font-semibold text-amber-700 hover:underline"
          >
            Clear Filters
          </button>
        )}
      </section>

      {/* Interactive Heatmap Matrix */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Company × Skill Prominence Matrix ({filteredSkills.length} skills)
            </h3>
            <p className="text-xs text-slate-500">
              Score 1–100 reflects emphasis in each company’s job postings & core processes
            </p>
          </div>
          <div className="flex items-center gap-2 text-[10px] font-medium text-slate-500">
            <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded bg-slate-50 border border-slate-200" /> None</span>
            <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded bg-amber-100" /> 60–74</span>
            <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded bg-amber-300" /> 75–84</span>
            <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded bg-amber-500" /> 85+ Core</span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 min-w-[230px]">
                  Canonical Skill & Taxonomy
                </th>
                {companies.map((c) => (
                  <th key={c.id} className="px-2 py-3 text-center whitespace-nowrap">
                    <button
                      onClick={() =>
                        onNavigate({ view: 'company', companyId: c.id, tab: 'skills' })
                      }
                      className="hover:text-amber-700"
                    >
                      <div className="font-mono text-[10px] text-slate-400">#{c.priority}</div>
                      <div className="font-semibold text-slate-700">
                        {c.shortName.split(' ')[0]}
                      </div>
                    </button>
                  </th>
                ))}
                <th className="px-3 py-3 text-center">Overlap</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSkills.map((sk) => {
                const cat = SKILL_CATEGORY_META[sk.category];
                const overlap = companies.filter((c) =>
                  c.skillMappings.some((m) => m.skillId === sk.id)
                ).length;
                return (
                  <tr key={sk.id} className="hover:bg-slate-50/60">
                    <td className="sticky left-0 z-10 bg-white px-4 py-2.5 border-r border-slate-100">
                      <div className="font-semibold text-slate-900">{sk.name}</div>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[9px] font-medium ${cat.bgClass} ${cat.textClass} ${cat.borderClass}`}
                        >
                          {cat.shortLabel}
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">
                          {sk.taxonomySource}: {sk.taxonomyCode}
                        </span>
                      </div>
                    </td>
                    {companies.map((c) => {
                      const m = c.skillMappings.find((x) => x.skillId === sk.id);
                      return (
                        <td key={c.id} className="p-1.5 text-center">
                          <div
                            className={`mx-auto flex h-8 w-12 items-center justify-center rounded-md font-mono text-[11px] tabular-nums ${cellColor(
                              m?.frequencyScore
                            )}`}
                            title={
                              m
                                ? `${c.shortName}: ${m.frequencyScore}/100 (${m.priorityLevel}) — ${m.roleContexts.join(', ')}`
                                : `${c.shortName}: Not strongly mapped`
                            }
                          >
                            {m ? m.frequencyScore : '—'}
                          </div>
                        </td>
                      );
                    })}
                    <td className="px-3 py-2.5 text-center font-mono text-[11px] font-semibold text-slate-700">
                      {overlap}/7
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
