# ForgeTalent Hub — 7-Company Job Portal & Skills Intelligence Dashboard

An interactive web application consolidating job portal research, job description analysis, cross-platform comparisons, and standardized skill mapping across **7 Indian forging & automotive engineering companies** (in priority order):

1. **Bharat Forge Limited** (`src/data/companies/01-bharat-forge.ts`)
2. **CIE Automotive India Limited** (`src/data/companies/02-cie-automotive.ts`)
3. **Kalyani Technoforge Limited (KTFL)** (`src/data/companies/03-kalyani-technoforge.ts`)
4. **Western Heat & Forge Pvt. Ltd. (WHF)** (`src/data/companies/04-western-heat-forge.ts`)
5. **S. B. Forgetech Pvt. Ltd.** (`src/data/companies/05-sb-forgetech.ts`)
6. **Krishanveer Forge Limited** (`src/data/companies/06-krishanveer-forge.ts`)
7. **SSM Forge Pvt. Ltd.** (`src/data/companies/07-ssm-forge.ts`)

## Key Features

- **7 Dedicated Company Sections (Priority 1–7)**: Each company has its own isolated data store file and browser `localStorage` namespace (`forge_company_store_v1_<companyId>`), allowing you to view, add, export, and reset company-specific job openings and skill maps independently.
- **6 Recruitment Channels Audited**: Official Career Portals, LinkedIn, Naukri.com, Indeed India, Glassdoor, and Foundit (Monster India).
- **Cross-Platform JD Comparison**: Compares posting tone, keyword emphasis, qualification framing, experience brackets, completeness scores, similarities, differences, and distinct company terminology.
- **Skills & Keywords Matrix**: Interactive Company × Skill prominence heatmap mapped to canonical standards:
  - **O*NET** (U.S. Dept. of Labor)
  - **ESCO** (European Commission)
  - **ASDC India / NSDC** (Automotive Skills Development Council)
  - **Google Cloud Talent Solution (CTS)** aligned occupation categories
- **Google API Integrations**:
  - **Google Gemini API** — Live JD Analyzer (extracts skills, qualifications, experience, standards, and terminology; saves straight to any company store). Includes a smart offline Local NLP fallback so the app works immediately without an API key.
  - **Google Custom Search JSON API** — Optional live indexing verification across LinkedIn, Naukri, Indeed, Glassdoor, Foundit, and Official sites inside each Company → Portal Coverage tab.
  - **Google Sheets CSV Sync** — One-click master CSV export (all 7 companies) and per-company CSV/JSON exports.
  - **Google Fonts** — `Plus Jakarta Sans`, `Inter`, and `JetBrains Mono`.

## Running Locally

```bash
npm install
npm run dev
```

To create a production build:

```bash
npm run build
```

> **Note (Windows PowerShell):** If `npm` is blocked by execution policy, use `npm.cmd install` and `npm.cmd run dev`.
