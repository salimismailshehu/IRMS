export interface PageTipEntry {
  /** Route prefix matcher (longest match wins) */
  match: string;
  title: string;
  plainSummary: string;
  whyItMatters: string;
  tips: string[];
  /** Optional quick link label inside the drawer */
  relatedTermIds?: string[];
}

export interface GlossaryTerm {
  id: string;
  term: string;
  fullName?: string;
  plainMeaning: string;
  example: string;
}

export const GLOSSARY_TERMS: GlossaryTerm[] = [
  {
    id: 'hs-code',
    term: 'HS Code',
    fullName: 'Harmonized System Code',
    plainMeaning:
      'An international barcode-style number customs agencies use to identify every traded product. Leading zeros matter, so IRMS stores them as text.',
    example: '8703332000 identifies used diesel passenger vehicles above 2,500cc.',
  },
  {
    id: 'ipi',
    term: 'IPI',
    fullName: 'Import Priority Index (0–100)',
    plainMeaning:
      'Ranks how urgently an imported product deserves attention based on import spending (45%), shipment frequency (35%), and weight (20%).',
    example:
      'A high IPI means Nigeria spends heavily on the item—it does NOT automatically mean a local substitute exists.',
  },
  {
    id: 'ispi',
    term: 'ISPI',
    fullName: 'Import Substitution Potential Index (0–100)',
    plainMeaning:
      'Measures whether replacing an imported product locally is actually realistic, scoring 10 factors like raw materials, factory capacity, tech readiness, and cost.',
    example:
      'Incompatible pairings (like cocoa husks for diesel vehicles) are blocked and receive N/A instead of a misleading score.',
  },
  {
    id: 'compatibility',
    term: 'Compatibility Status',
    fullName: 'Technical Fit Check',
    plainMeaning:
      'Checks whether a Nigerian raw material or local product can genuinely replace an imported item before scoring or counting savings.',
    example:
      'Verified Compatible = proven fit; Conditionally Compatible = needs specs/trials; Indirect = early feedstock only; Incompatible = unrelated.',
  },
  {
    id: 'dva',
    term: 'DVA / Local Content',
    fullName: 'Domestic Value Added (%)',
    plainMeaning:
      'The share of a finished product’s value actually created in Nigeria (local raw materials, locally made parts, and local assembly), excluding imported kits.',
    example:
      'Assembling an imported car kit creates some assembly value, but not 100% Nigerian content.',
  },
  {
    id: 'fx-savings',
    term: 'FX Savings',
    fullName: 'Foreign Exchange Savings (USD)',
    plainMeaning:
      'The estimated or verified amount of US dollars Nigeria keeps at home when domestic production replaces imports. Component-level savings are capped at that component’s real value.',
    example:
      'Verified savings reflect audited programme results; estimated savings are targets.',
  },
  {
    id: 'trl',
    term: 'TRL 1–9',
    fullName: 'Technology Readiness Level',
    plainMeaning:
      'A 1-to-9 ladder showing how mature a research idea is—from early lab concept (TRL 1–3), to pilot testing (TRL 4–6), to ready for full factory production (TRL 7–9).',
    example:
      'A project at TRL 8 is ready to scale with industrial partners; TRL 3 still needs lab validation.',
  },
  {
    id: 'hhi',
    term: 'HHI',
    fullName: 'Herfindahl-Hirschman Index',
    plainMeaning:
      'Measures concentration risk on a 0–10,000 scale. Higher scores mean Nigeria relies heavily on just a few products or supplier countries.',
    example:
      'Under 1,500 = well diversified; 1,500–2,500 = moderately concentrated; above 2,500 = high dependency risk.',
  },
  {
    id: 'capacity-util',
    term: 'Capacity Utilisation',
    fullName: 'Actual Output ÷ Installed Capacity',
    plainMeaning:
      'Shows how busy local factories are compared to what they could produce if fully running.',
    example:
      'If a plant can make 10,000 tonnes/year but only makes 4,500, its utilisation is 45%—meaning 5,500 tonnes of idle capacity is ready to tap.',
  },
  {
    id: 'supply-gap',
    term: 'Supply Gap',
    fullName: 'Domestic Demand − Domestic Supply',
    plainMeaning:
      'How much more of a product Nigeria needs each year beyond what local factories currently supply.',
    example:
      'That gap is usually filled by imports—making it a clear target for local investment.',
  },
  {
    id: 'cif-fob',
    term: 'CIF / FOB',
    fullName: 'Customs Trade Values',
    plainMeaning:
      'FOB is the cost of goods at the exporting port. CIF adds international shipping and insurance to arrive in Nigeria.',
    example: 'CIF is higher than FOB because it includes freight and insurance.',
  },
];

export const PAGE_TIPS: PageTipEntry[] = [
  {
    match: '/dashboard',
    title: 'Executive Dashboard',
    plainSummary:
      'Your national snapshot combining Nigeria’s import spending, local production trends, sector dependency, and the raw-materials map.',
    whyItMatters:
      'Lets leadership spot the biggest import bills and ready-to-scale local opportunities in one screen.',
    tips: [
      'Use the top filter bar (Year, Sector, State) to update every chart and KPI card at the same time.',
      'Click any KPI card or chart bar to jump straight to the underlying records.',
      'Hover or tap any small info (i) icon next to a number for a plain-English explanation.',
    ],
    relatedTermIds: ['ipi', 'fx-savings', 'dva'],
  },
  {
    match: '/overview/performance',
    title: 'National Performance',
    plainSummary:
      'Tracks overall progress across Nigeria’s active import-reduction programmes compared against multi-year goals.',
    whyItMatters: 'Shows at a glance whether policy initiatives are on track, ahead, or falling behind.',
    tips: [
      'Compare actual substitution rates against target rates to spot programmes needing attention.',
      'Follow delayed items into the Projects module to inspect bottlenecks.',
    ],
    relatedTermIds: ['fx-savings', 'supply-gap'],
  },
  {
    match: '/overview/alerts',
    title: 'Alerts & Notifications',
    plainSummary:
      'Highlights urgent items—delayed projects, new opportunities, target achievements, and submitted records.',
    whyItMatters: 'Ensures leadership focuses immediately on exceptions instead of digging through every table.',
    tips: [
      'Mark reviewed alerts as read to keep your active queue clear.',
      'Click an alert’s action link to inspect the product or programme behind it.',
    ],
  },
  {
    match: '/trade/ipi',
    title: 'Import Priority Index (IPI)',
    plainSummary:
      'Ranks all 150 monitored products by how much Nigeria spends (Value), how often shipments arrive (Frequency), and total weight (Quantity).',
    whyItMatters: 'Helps prioritise research budgets toward the biggest foreign-currency drains first.',
    tips: [
      'Drag the weight sliders to test different policy priorities—weights must add up to 100%.',
      'Click “Reset” anytime to return to the default 45% / 35% / 20% weighting.',
      'Remember: a high IPI score never guarantees a valid local substitute exists.',
    ],
    relatedTermIds: ['ipi', 'hs-code', 'ispi'],
  },
  {
    match: '/trade/compare',
    title: 'Product Comparison',
    plainSummary:
      'Places up to four imported products side by side across spending, trends, priority scores, and local alternatives.',
    whyItMatters: 'Makes trade-offs clear when deciding which product line should receive priority investment.',
    tips: [
      'Toggle between Imports (₦B), Domestic (₦B), Quantity, and Events to compare fairly.',
      'Remove or swap products anytime to build a tailored briefing view.',
    ],
    relatedTermIds: ['hs-code', 'ipi'],
  },
  {
    match: '/trade/dependency',
    title: 'Import Dependency Analysis',
    plainSummary:
      'Shows which sectors and origin countries Nigeria depends on most heavily, using concentration (HHI) metrics.',
    whyItMatters: 'Flags supply-chain vulnerability when a sector relies on just one or two supplier countries.',
    tips: [
      'Look for sectors with high HHI scores and wide domestic supply gaps.',
      'Click any HS code row to open its full 360° product profile.',
    ],
    relatedTermIds: ['hhi', 'supply-gap'],
  },
  {
    match: '/trade',
    title: 'Trade Intelligence',
    plainSummary:
      'Detailed breakdown of Nigeria’s imports by value, frequency, quantity, historical trends, and individual customs records.',
    whyItMatters: 'Provides the auditable evidence base—including the 6 exact supplied 2023–2025 HS baseline totals.',
    tips: [
      'Aggregate totals and individual declaration transactions are kept separate to prevent double counting.',
      'Use the table toolbar to search, toggle columns, and export to Excel or PDF.',
      'Click any HS Code to open the full product intelligence profile.',
    ],
    relatedTermIds: ['hs-code', 'cif-fob', 'ipi'],
  },
  {
    match: '/products/',
    title: '360° Product Profile',
    plainSummary:
      'Everything IRMS knows about one imported product in 17 tabs: trade history, local substitutes, factories, research, feasibility, and impact.',
    whyItMatters: 'Replaces scattered files with a single verified dossier for every product decision.',
    tips: [
      'Open the “Local Alternatives” tab to see which Nigerian options pass or fail compatibility checks.',
      'Click “Why?” on any proposed substitute to inspect standards, grade specs, and evidence.',
      'Approve, Reject, or Request Info directly inline—changes log to the data-quality audit live.',
    ],
    relatedTermIds: ['compatibility', 'dva', 'hs-code'],
  },
  {
    match: '/products',
    title: 'Product Directory & HS Classification',
    plainSummary:
      'Browse all monitored products grouped by customs HS code hierarchy (2, 4, 6, 8, and 10 digits), sector, or category.',
    whyItMatters: 'Keeps product classification standardised across trade, research, and manufacturing teams.',
    tips: [
      'Click any row to open its full 360° Product Profile.',
      'Expand parent HS groups to inspect related sub-products together.',
    ],
    relatedTermIds: ['hs-code'],
  },
  {
    match: '/raw-materials/value-chain',
    title: 'Value Chain Explorer',
    plainSummary:
      'Interactive map showing each step from raw Nigerian resource to intermediate processing to finished industrial product.',
    whyItMatters: 'Pinpoints the exact missing factory step (like refining or melting) blocking domestic production.',
    tips: [
      'Click any node box to inspect cost, capacity, conversion efficiency, and bottlenecks.',
      'Green = existing local capability; Amber = partial; Red = missing step; Blue = imported input.',
    ],
    relatedTermIds: ['supply-gap', 'compatibility'],
  },
  {
    match: '/raw-materials/map',
    title: 'Resource Distribution Map',
    plainSummary:
      'Shows where Nigeria’s agricultural, mineral, and industrial feedstocks are located across all 36 states and the FCT.',
    whyItMatters: 'Helps match proposed factories with nearby reliable raw-material deposits.',
    tips: [
      'Hover over a state for a quick summary, or click it to inspect local deposits and industries.',
      'Switch map layers using the toggle buttons above the map.',
    ],
  },
  {
    match: '/raw-materials',
    title: 'Raw Materials Intelligence',
    plainSummary:
      'Directory of local agricultural, metallic, non-metallic, forest, petrochemical, and recyclable materials.',
    whyItMatters: 'Connects abundant Nigerian resources to real industrial demand—while flagging unverified claims.',
    tips: [
      'Treat “Unverified” alternatives as candidates requiring lab or pilot testing.',
      'Check reserve grade and seasonality before estimating commercial supply.',
    ],
    relatedTermIds: ['compatibility'],
  },
  {
    match: '/industrial',
    title: 'Industrial Intelligence',
    plainSummary:
      'Tracks domestic manufacturers, installed vs actual production capacity, raw-material usage, and supply gaps.',
    whyItMatters: 'Identifies underused Nigerian factories that can expand output faster than building from scratch.',
    tips: [
      'Compare Installed Capacity against Actual Production to spot idle plant capacity.',
      'Sort by Local Raw Material Utilisation to find leaders and high import-dependent plants.',
    ],
    relatedTermIds: ['capacity-util', 'supply-gap'],
  },
  {
    match: '/research',
    title: 'Research & Technology',
    plainSummary:
      'Connects R&D studies, institutions, local machinery fabricators, and Technology Readiness Levels (TRL 1–9).',
    whyItMatters: 'Prevents duplicating finished research and moves promising lab results into factories faster.',
    tips: [
      'Filter for TRL 7–9 to find solutions closest to commercial factory rollout.',
      'Use TRL 1–4 filters to spot where extra pilot-plant funding is still required.',
    ],
    relatedTermIds: ['trl'],
  },
  {
    match: '/substitution/review',
    title: 'Technical Review Queue',
    plainSummary:
      'Workflow desk where experts review, request evidence for, approve, or reject proposed product–material pairings.',
    whyItMatters: 'Keeps unqualified or incompatible pairings out of official substitution scores and targets.',
    tips: [
      'Click any relationship on the left to inspect its checklist and evidence dossier.',
      'Trying to approve an incompatible pairing is automatically blocked by the guardrail.',
      'Enter a brief note when rejecting or requesting info so the audit trail stays clear.',
    ],
    relatedTermIds: ['compatibility', 'ispi'],
  },
  {
    match: '/substitution/ispi',
    title: 'Substitution Potential Index (ISPI)',
    plainSummary:
      'Scores technically eligible opportunities across 10 weighted criteria including local feedstocks, capacity, cost, and infrastructure.',
    whyItMatters: 'Shows which ideas are genuinely practical to build in Nigeria right now.',
    tips: [
      'Only compatible relationships receive a numeric ISPI score—others show N/A.',
      'Read strengths, weaknesses, and data completeness before approving a programme.',
    ],
    relatedTermIds: ['ispi', 'compatibility'],
  },
  {
    match: '/substitution',
    title: 'Import Substitution Engine',
    plainSummary:
      'Manages candidate opportunities, feasibility scoring, weighting rules, and readiness for programme approval.',
    whyItMatters: 'Turns raw trade and research data into ranked, defensible investment candidates.',
    tips: [
      'Verify that critical evidence is complete before converting an opportunity into a programme.',
    ],
    relatedTermIds: ['ispi', 'compatibility'],
  },
  {
    match: '/programmes',
    title: 'Programme Management',
    plainSummary:
      'Tracks active substitution programmes, baselines, multi-year targets, participating manufacturers, and approvals.',
    whyItMatters: 'Turns strategy into accountable commitments with named partners and clear targets.',
    tips: [
      'Review baselines alongside targets to see realistic progress milestones.',
    ],
    relatedTermIds: ['fx-savings'],
  },
  {
    match: '/projects',
    title: 'Projects & Interventions',
    plainSummary:
      'Operational tracking for intervention projects, Kanban tasks, timelines, milestones, budgets, and risk watchlists.',
    whyItMatters: 'Surfaces delays early so leadership can unblock funding or regulatory hurdles.',
    tips: [
      'In Task Management, changing a task status automatically updates parent project progress.',
    ],
  },
  {
    match: '/monitoring',
    title: 'Monitoring & Evaluation',
    plainSummary:
      'Compares target vs actual substitution outcomes, verification evidence, and audited programme results.',
    whyItMatters: 'Separates promises from verified results using documented evidence.',
    tips: [
      'Always distinguish between Estimated targets and Verified outcomes.',
    ],
    relatedTermIds: ['fx-savings'],
  },
  {
    match: '/impact',
    title: 'Economic Impact & Scenario Simulator',
    plainSummary:
      'Measures foreign exchange savings, made-in-Nigeria Domestic Value Added (DVA %), jobs, and investment requirements.',
    whyItMatters: 'Prevents double-counting savings and lets leaders test “what-if” policy goals before committing.',
    tips: [
      'Component-level FX savings are capped at that component’s real value—not the whole finished product.',
      'Open the Scenario Simulator to test different substitution goals and see instant impact.',
    ],
    relatedTermIds: ['fx-savings', 'dva'],
  },
  {
    match: '/data/quality',
    title: 'Data Quality Audit',
    plainSummary:
      'Automated health check scanning all products, relationships, and scores for missing proof, duplicates, or blocked errors.',
    whyItMatters: 'Makes data gaps transparent so leadership knows exactly how reliable each recommendation is.',
    tips: [
      'Click “Audit All Relationships” after approving, rejecting, or uploading new records.',
      'Use severity filters to tackle Critical issues before Minor ones.',
    ],
    relatedTermIds: ['compatibility'],
  },
  {
    match: '/data',
    title: 'Data Management & Upload',
    plainSummary:
      'Upload Excel/CSV datasets, submit manufacturer returns, validate entries, and inspect source history.',
    whyItMatters: 'Keeps IRMS current with automated post-upload compatibility and quality checks.',
    tips: [
      'One-click spreadsheet uploads automatically classify HS codes and flag audit warnings.',
      'Review any post-upload warnings directly inside the Data Quality Audit page.',
    ],
    relatedTermIds: ['hs-code'],
  },
  {
    match: '/reports/board-pack',
    title: 'Executive Board Pack',
    plainSummary:
      'Auto-compiles baselines, priorities, data-quality checks, local content scores, and sign-off pages into a printable A4 PDF.',
    whyItMatters: 'Prepares a meeting-ready executive dossier in seconds without manual slide formatting.',
    tips: [
      'Toggle any of the 8 sections on or off using the checkboxes to customise the briefing.',
      'Edit the opening remarks live before printing or exporting the PDF.',
      'Section 07 automatically pulls the latest Data Quality Audit and Local Content scores.',
    ],
    relatedTermIds: ['dva', 'fx-savings'],
  },
  {
    match: '/reports',
    title: 'Reports & Policy Briefs',
    plainSummary:
      'Executive summaries, statistical reports, sectoral briefs, and the custom report builder.',
    whyItMatters: 'Delivers consistent, reproducible briefings for Council, ministries, and partners.',
    tips: [
      'Use the Executive Board Pack for the most complete meeting-ready multi-page PDF.',
    ],
  },
  {
    match: '/admin',
    title: 'Administration & Demo Settings',
    plainSummary:
      'Manage users, roles, system configuration, audit logs, and reset demonstration data.',
    whyItMatters: 'Maintains governance accountability and lets presenters reset the demo cleanly between meetings.',
    tips: [
      'Use “Reset Demo Data” anytime you want to restore the original starting dataset.',
    ],
  },
  {
    match: '/',
    title: 'IRMS Overview',
    plainSummary:
      'Welcome to the Import Reduction Management System for RMRDC Nigeria—linking imports, local raw materials, factories, research, and FX savings.',
    whyItMatters:
      'Brings the full import-substitution lifecycle into one evidence-based platform.',
    tips: [
      'Click “Start Demo Tour” for a guided 8-stop plain-English walkthrough.',
      'Scroll to the supplied baseline table to inspect the 6 exact 2023–2025 HS records.',
    ],
    relatedTermIds: ['hs-code', 'ipi', 'ispi'],
  },
];

export const QUICK_PLATFORM_TIPS = [
  {
    title: 'Click any HS code anywhere',
    desc: 'Every 10-digit HS code opens the full 360° product profile with history, substitutes, factories, research, and impact.',
  },
  {
    title: 'Read “Live vs Demo” labels clearly',
    desc: 'The 6 supplied 2023–2025 records keep their exact original totals; all other entries are deterministic demo records for evaluation.',
  },
  {
    title: 'Watch for compatibility guardrails',
    desc: 'IRMS blocks unrelated pairings (like cocoa husks for vehicles) from receiving misleading substitution scores or savings.',
  },
  {
    title: 'Use the Role Switcher & Dark Mode',
    desc: 'Switch roles in the sidebar footer to preview executive perspectives, or toggle light/dark mode in the top bar.',
  },
  {
    title: 'Export ready-to-print Board Packs',
    desc: 'Visit Reports → Board Pack to customise sections, edit briefing remarks, and export an A4 multi-page PDF.',
  },
  {
    title: 'Reset anytime between demos',
    desc: 'Use the Reset Demo button in the sidebar footer if you edit records during a presentation and want a clean slate.',
  },
];

export function getPageTipForPath(pathname: string): PageTipEntry {
  const sorted = [...PAGE_TIPS].sort((a, b) => b.match.length - a.match.length);
  return sorted.find((entry) => pathname === entry.match || pathname.startsWith(entry.match)) ?? PAGE_TIPS[PAGE_TIPS.length - 1];
}
