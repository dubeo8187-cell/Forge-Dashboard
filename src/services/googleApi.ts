import { CANONICAL_SKILLS, SKILL_MAP } from '../data/skillTaxonomy';
import { AnalyzedJdResult, CompanyDataStore, GoogleApiConfig, JobOpening } from '../data/types';

const CONFIG_KEY = 'forge_google_api_config_v1';

export const DEFAULT_GOOGLE_API_CONFIG: GoogleApiConfig = {
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
  customSearchApiKey: '',
  customSearchCx: '',
  liveProvider: 'auto',
  jsearchApiKey: '',
  adzunaAppId: '',
  adzunaAppKey: '',
  joobleApiKey: '',
  joobleHost: 'https://jooble.org',
  serpapiKey: '',
  autoSyncOnRefresh: true,
  syncCooldownMinutes: 30,
  autoSyncIntervalMinutes: 0,
};

export function loadGoogleApiConfig(): GoogleApiConfig {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return DEFAULT_GOOGLE_API_CONFIG;
    const parsed = JSON.parse(raw) as Partial<GoogleApiConfig>;
    return {
      ...DEFAULT_GOOGLE_API_CONFIG,
      ...parsed,
    };
  } catch {
    return DEFAULT_GOOGLE_API_CONFIG;
  }
}

export function saveGoogleApiConfig(cfg: GoogleApiConfig): void {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
}

/**
 * Local intelligent NLP fallback extractor so the Analyzer works immediately
 * with zero setup or when a Gemini API key is not configured.
 */
export function analyzeJdLocally(rawText: string, jobTitleHint = ''): AnalyzedJdResult {
  const lower = rawText.toLowerCase();

  // Match canonical skills by alias & name
  const matchedIds = new Set<string>();
  const technicalSkills: string[] = [];
  const softSkills: string[] = [];
  const toolsAndSoftware: string[] = [];
  const certificationsAndStandards: string[] = [];

  for (const sk of CANONICAL_SKILLS) {
    const hits =
      lower.includes(sk.name.toLowerCase()) ||
      sk.aliases.some((alias) => {
        if (alias.length <= 3) {
          return new RegExp(`\\b${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(rawText);
        }
        return lower.includes(alias.toLowerCase());
      });

    if (hits) {
      matchedIds.add(sk.id);
      if (sk.category === 'soft_leadership') {
        softSkills.push(sk.name);
      } else if (sk.category === 'software_erp_cad') {
        toolsAndSoftware.push(sk.name);
      } else if (sk.category === 'quality_standards') {
        certificationsAndStandards.push(sk.name);
      } else {
        technicalSkills.push(sk.name);
      }
    }
  }

  // Extract explicit certification regex hits
  const certRegex = /\b(IATF\s*16949|ISO\s*9001|ISO\s*14001|ISO\s*45001|ISO\/IEC\s*17025|AS9100|CQI-9|IBR|ANSI\s*B16\.11|ASME|API|Six Sigma|NDT\s*Level\s*(?:I|II|III)|VDA\s*6\.3)\b/gi;
  const certMatches = rawText.match(certRegex) ?? [];
  for (const c of certMatches) {
    const norm = c.toUpperCase().replace(/\s+/g, ' ');
    if (!certificationsAndStandards.some((x) => x.toUpperCase().includes(norm))) {
      certificationsAndStandards.push(norm);
    }
  }

  // Extract experience range
  const expMatch = rawText.match(/(\d+)\s*(?:to|-|–)\s*(\d+)\s*(?:\+)?\s*(?:yrs?|years?)/i);
  const singleExpMatch = !expMatch ? rawText.match(/(\d+)\s*\+?\s*(?:yrs?|years?)/i) : null;
  let minExp = 2;
  let maxExp = 6;
  let expRange = 'Not specified (est. 2 – 6 years)';
  if (expMatch) {
    minExp = parseInt(expMatch[1], 10);
    maxExp = parseInt(expMatch[2], 10);
    expRange = `${minExp} – ${maxExp} years`;
  } else if (singleExpMatch) {
    minExp = parseInt(singleExpMatch[1], 10);
    maxExp = minExp + 4;
    expRange = `${minExp}+ years`;
  } else if (/fresher|get\b|graduate engineer trainee|0 year/i.test(rawText)) {
    minExp = 0;
    maxExp = 1;
    expRange = '0 – 1 year (Fresher / GET)';
  }

  // Extract qualifications
  const qualifications: string[] = [];
  if (/b\.?e\.?|b\.?tech/i.test(rawText)) qualifications.push('B.E. / B.Tech (Engineering)');
  if (/m\.?e\.?|m\.?tech/i.test(rawText)) qualifications.push('M.E. / M.Tech');
  if (/diploma|dme/i.test(rawText)) qualifications.push('Diploma (DME / Mechanical / Electrical)');
  if (/\biti\b|fitter|machinist|turner|copa/i.test(rawText)) qualifications.push('ITI Trade Certification');
  if (/mba|pgdm/i.test(rawText)) qualifications.push('MBA / PGDM');
  if (/metallurg/i.test(rawText) && !qualifications.some((q) => q.includes('Metallurg'))) {
    qualifications.push('Metallurgical Engineering / Material Science');
  }
  if (/icwa|cma|b\.?com|m\.?com/i.test(rawText)) qualifications.push('B.Com / M.Com / ICWA / CMA');
  if (qualifications.length === 0) qualifications.push('Diploma or B.E./B.Tech in Mechanical / Production');

  // Guess department
  let department: JobOpening['department'] = 'Production';
  if (/metallurg|quality|qa|qc|inspection|iatf|ndt/i.test(lower)) department = 'Quality & Metallurgy';
  else if (/maintenance|fitter|electrician|breakdown|mttr/i.test(lower)) department = 'Maintenance';
  else if (/r&d|cae|design|differential|cad|fea/i.test(lower)) department = 'Design / R&D';
  else if (/warehouse|dispatch|ppc|supply chain|inventory/i.test(lower)) department = 'Supply Chain';
  else if (/sales|marketing|export|b2b/i.test(lower)) department = 'Sales & Marketing';
  else if (/payroll|hr\b|industrial relations|labor law/i.test(lower)) department = 'HR & Admin';
  else if (/costing|budget|finance/i.test(lower)) department = 'Finance & Costing';

  // Detect distinct terminology
  const termGlossary: { regex: RegExp; term: string; note: string }[] = [
    { regex: /\bhmdc|\bhmc\b/i, term: 'HMC / VMC / VTL', note: 'Specific CNC machine architecture acronyms typical of Naukri Tier-1 JDs.' },
    { regex: /\bhpdc\b/i, term: 'HPDC', note: 'High-Pressure Die Casting — EV/lightweighting indicator.' },
    { regex: /\bcqi-9\b/i, term: 'CQI-9', note: 'Automotive AIAG heat-treatment system assessment standard.' },
    { regex: /\bapqp\b|\bppap\b/i, term: 'APQP / PPAP', note: 'Automotive OEM new-product launch quality documentation suite.' },
    { regex: /\bpoka-?yoke\b/i, term: 'Poka-Yoke', note: 'Shop-floor error-proofing methodology common in CIE & Tier-1 JDs.' },
    { regex: /\b7qc\b|\b8d\b|\bfishbone\b/i, term: '7QC / 8D / Fishbone', note: 'Structured root-cause analysis & defect-closure frameworks.' },
    { regex: /\bjominy\b|\bspectro\b/i, term: 'Jominy / Spectro', note: 'Metallurgical steel chemistry & hardenability lab testing terms.' },
    { regex: /\bib[r]\b|b16\.11/i, term: 'IBR / ANSI B16.11', note: 'Boiler & Oil/Gas flange compliance standards (non-automotive forging).' },
    { regex: /\bget\b|graduate engineer trainee/i, term: 'GET', note: 'Structured fresher campus recruitment pathway.' },
    { regex: /\btpm\b/i, term: 'TPM', note: 'Total Productive Maintenance — hallmark Kalyani Technoforge term.' },
  ];

  const distinctTerminology = termGlossary
    .filter((t) => t.regex.test(rawText))
    .map((t) => ({ term: t.term, note: t.note }));

  const firstLine = rawText.split('\n').map((l) => l.trim()).find((l) => l.length > 3 && l.length < 80);
  const jobTitle = jobTitleHint.trim() || firstLine || `${department} Role (Analyzed JD)`;

  const isDenseTech = technicalSkills.length + certificationsAndStandards.length >= 4;
  const platformToneAssessment = isDenseTech
    ? 'High technical keyword density — closely resembles a Naukri.com or specialized plant engineering JD with explicit tools, standards, and machine terminology.'
    : 'Broader strategic/generalist tone — closely resembles a LinkedIn corporate post or Official Career Portal overview rather than a shop-floor checklist.';

  const ctsCategoryMap: Record<JobOpening['department'], string> = {
    Production: 'Manufacturing & Warehouse / Production Operations',
    'Quality & Metallurgy': 'Science & Engineering / Quality & Metallurgy',
    Maintenance: 'Installation, Maintenance & Repair / Plant Maintenance',
    'Design / R&D': 'Science & Engineering / Design & CAE',
    'Supply Chain': 'Transportation & Logistics / Planning & Warehouse',
    'Sales & Marketing': 'Sales & Retail / B2B Technical Sales',
    'HR & Admin': 'Human Resources / Plant HR & Operations',
    'Finance & Costing': 'Accounting & Finance / Cost Accounting',
    Operations: 'Management / Plant Operations',
  };

  return {
    jobTitle,
    department,
    experienceRange: expRange,
    minExpYears: minExp,
    maxExpYears: maxExp,
    qualifications,
    technicalSkills: technicalSkills.length ? technicalSkills : ['Forging / Manufacturing Fundamentals'],
    softSkills: softSkills.length ? softSkills : ['Cross-Functional Coordination', 'Diagnostic Problem Solving'],
    toolsAndSoftware,
    certificationsAndStandards,
    distinctTerminology,
    matchedCanonicalSkillIds: Array.from(matchedIds),
    platformToneAssessment,
    googleCtsCategory: ctsCategoryMap[department],
    analysisMode: 'local-nlp',
    recommendations: [
      'Cross-map extracted skills against O*NET (51-4022.00) & ASDC India NOS codes before storing.',
      'Add a Google Gemini API key in Settings for deeper semantic extraction of niche terminology.',
      matchedIds.size < 3
        ? 'Tip: Paste a fuller job description including responsibilities & machine types for richer skill mapping.'
        : 'Strong skill coverage detected — ready to save directly to one of the 7 company data stores.',
    ],
  };
}

/**
 * Live Google Gemini API JD analysis returning structured JSON mapped to the app's canonical taxonomy.
 */
export async function analyzeJdWithGemini(
  rawText: string,
  config: GoogleApiConfig,
  jobTitleHint = ''
): Promise<AnalyzedJdResult> {
  if (!config.geminiApiKey.trim()) {
    throw new Error('Gemini API key is not configured. Add it in Google API Settings or use Local NLP mode.');
  }

  const canonicalList = CANONICAL_SKILLS.map((s) => `${s.id}: ${s.name} (${s.taxonomySource} ${s.taxonomyCode})`).join('\n');

  const prompt = `You are a manufacturing & forging industry HR intelligence analyst.
Analyze the following job description for an Indian forging/automotive engineering company.
Map matching skills strictly to the canonical skill IDs provided below when applicable.

CANONICAL SKILL CATALOG:
${canonicalList}

JOB TITLE HINT: ${jobTitleHint || '(infer from JD)'}

JOB DESCRIPTION:
"""
${rawText}
"""

Respond ONLY with valid JSON matching this exact schema (no markdown fences):
{
  "jobTitle": string,
  "department": "Production" | "Quality & Metallurgy" | "Maintenance" | "Design / R&D" | "Supply Chain" | "Sales & Marketing" | "HR & Admin" | "Finance & Costing" | "Operations",
  "experienceRange": string,
  "minExpYears": number,
  "maxExpYears": number,
  "qualifications": string[],
  "technicalSkills": string[],
  "softSkills": string[],
  "toolsAndSoftware": string[],
  "certificationsAndStandards": string[],
  "distinctTerminology": [{"term": string, "note": string}],
  "matchedCanonicalSkillIds": string[],
  "platformToneAssessment": string,
  "googleCtsCategory": string,
  "recommendations": string[]
}`;

  const model = config.geminiModel || 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.geminiApiKey.trim())}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errText.slice(0, 220)}`);
  }

  const data = await response.json();
  const rawJson = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawJson) {
    throw new Error('Gemini API returned an empty response.');
  }

  const cleaned = rawJson.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  const parsed = JSON.parse(cleaned) as Omit<AnalyzedJdResult, 'analysisMode'>;

  // Keep only valid canonical IDs
  const validIds = (parsed.matchedCanonicalSkillIds ?? []).filter((id) => Boolean(SKILL_MAP[id]));

  return {
    ...parsed,
    matchedCanonicalSkillIds: validIds,
    analysisMode: 'gemini-live',
  };
}

export interface CustomSearchHit {
  title: string;
  link: string;
  snippet: string;
  displayLink: string;
}

/**
 * Optional Google Custom Search JSON API lookup to verify live indexed postings
 * across Naukri, LinkedIn, Indeed, Glassdoor, Foundit, and Official websites.
 */
export async function runGoogleCustomSearch(
  query: string,
  config: GoogleApiConfig
): Promise<{ totalResults: string; items: CustomSearchHit[] }> {
  if (!config.customSearchApiKey.trim() || !config.customSearchCx.trim()) {
    throw new Error('Google Custom Search API Key and Search Engine ID (CX) are required.');
  }

  const url = `https://www.googleapis.com/customsearch/v1?key=${encodeURIComponent(
    config.customSearchApiKey.trim()
  )}&cx=${encodeURIComponent(config.customSearchCx.trim())}&q=${encodeURIComponent(query)}&num=5`;

  const response = await fetch(url);
  if (!response.ok) {
    const txt = await response.text();
    throw new Error(`Custom Search API error (${response.status}): ${txt.slice(0, 180)}`);
  }

  const data = await response.json();
  return {
    totalResults: data?.searchInformation?.formattedTotalResults ?? '0',
    items: (data?.items ?? []).map((it: Record<string, string>) => ({
      title: it.title,
      link: it.link,
      snippet: it.snippet,
      displayLink: it.displayLink,
    })),
  };
}

/** CSV escaping helper for Google Sheets import */
function csvCell(value: unknown): string {
  const s = String(value ?? '').replace(/"/g, '""');
  return `"${s}"`;
}

export function exportCompanyJobsCsv(company: CompanyDataStore): string {
  const headers = [
    'Priority',
    'Company',
    'Job ID',
    'Job Title',
    'Department',
    'Location',
    'Experience',
    'Qualifications',
    'Platforms Found',
    'Mapped Skills (Canonical + Taxonomy)',
    'Raw Keywords',
    'Google CTS Category',
  ];
  const rows = company.jobOpenings.map((j) => [
    company.priority,
    company.shortName,
    j.id,
    j.title,
    j.department,
    j.location,
    j.experienceRange,
    j.qualifications.join('; '),
    j.platformsFound.join(', '),
    j.mappedSkillIds
      .map((id) => {
        const sk = SKILL_MAP[id];
        return sk ? `${sk.name} [${sk.taxonomySource}:${sk.taxonomyCode}]` : id;
      })
      .join('; '),
    j.rawKeywords.join(', '),
    j.googleCtsCategory,
  ]);
  return [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
}

export function exportAllCompaniesCsv(companies: CompanyDataStore[]): string {
  const headers = [
    'Priority',
    'Company',
    'Former / Group Name',
    'Tier',
    'Official Portal',
    'HR Email',
    'Naukri Status',
    'LinkedIn Status',
    'Indeed Status',
    'Glassdoor Status',
    'Foundit Status',
    'Job Count',
    'Top Skills',
  ];
  const rows = companies.map((c) => {
    const getStatus = (p: string) => c.platforms.find((x) => x.platform === p)?.status ?? 'minimal';
    const topSkills = [...c.skillMappings]
      .sort((a, b) => b.frequencyScore - a.frequencyScore)
      .slice(0, 6)
      .map((m) => SKILL_MAP[m.skillId]?.name ?? m.skillId)
      .join('; ');
    return [
      c.priority,
      c.name,
      [c.formerName, c.group].filter(Boolean).join(' | '),
      c.tier,
      c.officialWebsite,
      c.hrEmail ?? 'Portal Form',
      getStatus('naukri'),
      getStatus('linkedin'),
      getStatus('indeed'),
      getStatus('glassdoor'),
      getStatus('foundit'),
      c.jobOpenings.length,
      topSkills,
    ];
  });
  return [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
