import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CROSS_PLATFORM_INSIGHTS,
  PLATFORM_META,
  PLATFORM_ORDER,
  STATUS_META,
} from '../../data/platformComparison';
import { ActiveRoute, CompanyDataStore } from '../../data/types';
import { PriorityBadge, StatusBadge } from '../Common/Badges';

interface PlatformComparisonPageProps {
  companies: CompanyDataStore[];
  onNavigate: (next: ActiveRoute) => void;
}

export const PlatformComparisonPage: React.FC<PlatformComparisonPageProps> = ({
  companies,
  onNavigate,
}) => {
  const avgCompletenessByPlatform = useMemo(() => {
    return PLATFORM_ORDER.map((pk) => {
      const scores = companies
        .map((c) => c.platformJdComparisons.find((x) => x.platform === pk)?.completenessScore ?? 0);
      const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
      const activeCount = companies.filter(
        (c) => c.platforms.find((p) => p.platform === pk)?.status === 'active'
      ).length;
      return {
        platform: PLATFORM_META[pk].shortLabel,
        avgCompleteness: avg,
        activeCount,
      };
    });
  }, [companies]);

  return (
    <div className="space-y-6">
      {/* Headline Synthesis Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {CROSS_PLATFORM_INSIGHTS.headlineFindings.map((f, i) => (
          <div
            key={i}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
          >
            <div className="flex items-center gap-2 mb-1.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-900 font-mono text-xs font-bold text-amber-400">
                0{i + 1}
              </span>
              <h3 className="font-display text-sm font-bold text-slate-900">{f.title}</h3>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">{f.detail}</p>
          </div>
        ))}
      </section>

      {/* Full 7 x 6 Interactive Audit Matrix */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-display text-base font-bold text-slate-900">
            7 Companies × 6 Platforms — Master Recruitment Audit Matrix
          </h2>
          <p className="text-xs text-slate-500">
            Click any cell to jump straight to that company’s Cross-Platform JD Diff tab
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Priority / Company</th>
                {PLATFORM_ORDER.map((pk) => (
                  <th key={pk} className="px-3 py-3 text-center">
                    {PLATFORM_META[pk].shortLabel}
                  </th>
                ))}
                <th className="px-4 py-3 text-center">Reach Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {companies.map((c) => {
                const reach = Math.round(
                  c.platforms.reduce((s, p) => s + STATUS_META[p.status].score, 0) /
                    c.platforms.length
                );
                return (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <button
                        onClick={() =>
                          onNavigate({ view: 'company', companyId: c.id, tab: 'diff' })
                        }
                        className="flex items-center gap-2.5 text-left hover:text-amber-700"
                      >
                        <PriorityBadge priority={c.priority} />
                        <div>
                          <div className="font-semibold text-slate-900">{c.shortName}</div>
                          <div className="text-[10px] text-slate-500">{c.tier}</div>
                        </div>
                      </button>
                    </td>
                    {PLATFORM_ORDER.map((pk) => {
                      const p = c.platforms.find((x) => x.platform === pk);
                      const comp = c.platformJdComparisons.find((x) => x.platform === pk);
                      return (
                        <td
                          key={pk}
                          className="px-3 py-3 text-center cursor-pointer hover:bg-amber-50/60"
                          onClick={() =>
                            onNavigate({ view: 'company', companyId: c.id, tab: 'diff' })
                          }
                        >
                          {p ? (
                            <div className="flex flex-col items-center gap-1">
                              <StatusBadge status={p.status} compact />
                              {comp && (
                                <span className="font-mono text-[10px] text-slate-400">
                                  JD: {comp.completenessScore}%
                                </span>
                              )}
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                      );
                    })}
                    <td className="px-4 py-3 text-center">
                      <span className="inline-flex rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-slate-800">
                        {reach}%
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Platform Characteristics Comparison Chart */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="font-display text-base font-bold text-slate-900">
            JD Content Themes by Platform
          </h3>
          <p className="mb-4 text-xs text-slate-500">
            How technical depth, strategic framing, blue-collar visibility & salary insights differ across platforms
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={CROSS_PLATFORM_INSIGHTS.platformVsKeywordThemes}
                margin={{ top: 10, right: 12, bottom: 4, left: -12 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="platform" tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip contentStyle={{ borderRadius: '10px', borderColor: '#e2e8f0', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="technicalDepth" name="Technical Depth" fill="#2563eb" radius={[4, 4, 0, 0]} />
                <Bar dataKey="businessStrategy" name="Business / Corp" fill="#0f172a" radius={[4, 4, 0, 0]} />
                <Bar dataKey="blueCollarVisibility" name="Shop-Floor / ITI" fill="#d97706" radius={[4, 4, 0, 0]} />
                <Bar dataKey="salaryCultureData" name="Salary & Culture" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="font-display text-base font-bold text-slate-900">
            Average JD Completeness Across All 7 Companies
          </h3>
          <p className="mb-4 text-xs text-slate-500">
            Naukri delivers the most detailed specifications across the forging sector
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={avgCompletenessByPlatform}
                margin={{ top: 10, right: 12, bottom: 4, left: -12 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="platform" tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  formatter={(v: unknown) => [`${v}/100 avg`, 'JD Completeness']}
                  contentStyle={{ borderRadius: '10px', borderColor: '#e2e8f0', fontSize: '12px' }}
                />
                <Bar dataKey="avgCompleteness" name="Avg JD Completeness" fill="#d97706" radius={[6, 6, 0, 0]} barSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Platform Profile Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {PLATFORM_ORDER.map((pk) => {
          const meta = PLATFORM_META[pk];
          return (
            <div
              key={pk}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="h-3.5 w-3.5 rounded-full"
                  style={{ backgroundColor: meta.color }}
                />
                <h3 className="font-display text-sm font-bold text-slate-900">{meta.label}</h3>
              </div>
              <p className="text-xs leading-relaxed text-slate-600">{meta.description}</p>
              <div className="text-[11px] rounded-lg bg-slate-50 p-2.5 border border-slate-100 space-y-1">
                <div>
                  <strong className="text-slate-800">Audience:</strong> {meta.typicalAudience}
                </div>
                <div>
                  <strong className="text-slate-800">JD Depth:</strong> {meta.jdDepth}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 mb-1">
                  Strengths
                </div>
                <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                  {meta.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
              <div className="mt-auto pt-2 border-t border-slate-100">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-rose-700 mb-1">
                  Limitations
                </div>
                <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                  {meta.limitations.map((l, i) => (
                    <li key={i}>{l}</li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
};
