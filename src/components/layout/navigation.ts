import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard,
  TrendingUp,
  Package,
  Mountain,
  Factory,
  FlaskConical,
  Target,
  Briefcase,
  FolderKanban,
  Activity,
  DollarSign,
  Database,
  FileBarChart2,
  ShieldCheck,
} from 'lucide-react';

export interface NavItem {
  label: string;
  path: string;
}

export interface NavGroup {
  id: string;
  label: string;
  icon: LucideIcon;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'overview',
    label: 'HOME',
    icon: LayoutDashboard,
    items: [
      { label: 'Overview Dashboard', path: '/dashboard' },
      { label: 'Overall Progress', path: '/overview/performance' },
      { label: 'Alerts & Updates', path: '/overview/alerts' },
    ],
  },
  {
    id: 'trade',
    label: 'IMPORTS & TRADE',
    icon: TrendingUp,
    items: [
      { label: 'Imports Summary', path: '/trade/overview' },
      { label: 'All Import Records', path: '/trade/records' },
      { label: 'Shipment Frequency', path: '/trade/frequency' },
      { label: 'Import Spending', path: '/trade/value' },
      { label: 'Import Volumes', path: '/trade/quantity' },
      { label: 'Trends Over Time', path: '/trade/trends' },
      { label: 'Priority Ranking (IPI)', path: '/trade/ipi' },
      { label: 'Import Reliance', path: '/trade/dependency' },
      { label: 'Compare Products', path: '/trade/compare' },
    ],
  },
  {
    id: 'products',
    label: 'PRODUCTS',
    icon: Package,
    items: [
      { label: 'All Products', path: '/products' },
      { label: 'Customs Codes (HS)', path: '/products/hs-classification' },
      { label: 'Sectors & Subsectors', path: '/products/sectors' },
      { label: 'Product Categories', path: '/products/categories' },
      { label: 'Product Profile', path: '/products/prd-001' },
    ],
  },
  {
    id: 'raw-materials',
    label: 'LOCAL RAW MATERIALS',
    icon: Mountain,
    items: [
      { label: 'Materials Directory', path: '/raw-materials' },
      { label: 'Nigeria Resource Map', path: '/raw-materials/map' },
      { label: 'Local Alternatives', path: '/raw-materials/alternatives' },
      { label: 'Local Suppliers', path: '/raw-materials/suppliers' },
      { label: 'Supply Chain Map', path: '/raw-materials/value-chain' },
    ],
  },
  {
    id: 'industrial',
    label: 'LOCAL FACTORIES',
    icon: Factory,
    items: [
      { label: 'Manufacturers List', path: '/industrial/manufacturers' },
      { label: 'Factory Capacity', path: '/industrial/capacity' },
      { label: 'Local Production', path: '/industrial/domestic' },
      { label: 'Local Material Usage', path: '/industrial/utilisation' },
      { label: 'Production Shortfalls', path: '/industrial/gaps' },
    ],
  },
  {
    id: 'research',
    label: 'RESEARCH & TECH',
    icon: FlaskConical,
    items: [
      { label: 'Research Projects', path: '/research' },
      { label: 'Lab to Market', path: '/research/commercialisation' },
      { label: 'Technologies', path: '/research/technologies' },
      { label: 'Machines & Equipment', path: '/research/machinery' },
      { label: 'Readiness Ladder (TRL)', path: '/research/trl' },
    ],
  },
  {
    id: 'substitution',
    label: 'LOCAL ALTERNATIVES',
    icon: Target,
    items: [
      { label: 'Replacement Ideas', path: '/substitution/opportunities' },
      { label: 'Expert Review Queue', path: '/substitution/review' },
      { label: 'Feasibility Score (ISPI)', path: '/substitution/ispi' },
      { label: 'Feasibility Checks', path: '/substitution/feasibility' },
      { label: 'Top Priorities', path: '/substitution/priority' },
      { label: 'Scoring Settings', path: '/substitution/config' },
    ],
  },
  {
    id: 'programmes',
    label: 'PROGRAMMES',
    icon: Briefcase,
    items: [
      { label: 'Active Programmes', path: '/programmes' },
      { label: 'Starting Baselines', path: '/programmes/baselines' },
      { label: 'Targets & Goals', path: '/programmes/targets' },
      { label: 'Partner Factories', path: '/programmes/manufacturers' },
      { label: 'Approvals', path: '/programmes/approvals' },
    ],
  },
  {
    id: 'projects',
    label: 'PROJECTS & ACTIONS',
    icon: FolderKanban,
    items: [
      { label: 'All Projects', path: '/projects' },
      { label: 'Task Board', path: '/projects/tasks' },
      { label: 'Timeline', path: '/projects/timeline' },
      { label: 'Milestones', path: '/projects/milestones' },
      { label: 'Budget & Spending', path: '/projects/budget' },
      { label: 'Risks & Issues', path: '/projects/risks' },
    ],
  },
  {
    id: 'monitoring',
    label: 'PROGRESS TRACKING',
    icon: Activity,
    items: [
      { label: 'Progress Overview', path: '/monitoring' },
      { label: 'Substitution Progress', path: '/monitoring/tracking' },
      { label: 'Goal vs Actual', path: '/monitoring/targets' },
      { label: 'Proof & Checks', path: '/monitoring/verification' },
      { label: 'Results & Impact', path: '/monitoring/outcomes' },
    ],
  },
  {
    id: 'impact',
    label: 'MONEY & JOBS',
    icon: DollarSign,
    items: [
      { label: 'Currency Savings (FX)', path: '/impact/fx' },
      { label: 'Made-in-Nigeria Value', path: '/impact/value-addition' },
      { label: 'Jobs Created', path: '/impact/employment' },
      { label: 'Investment Needed', path: '/impact/investment' },
      { label: 'What-If Simulator', path: '/impact/simulator' },
    ],
  },
  {
    id: 'data',
    label: 'DATA & UPLOADS',
    icon: Database,
    items: [
      { label: 'Upload Spreadsheets', path: '/data/upload' },
      { label: 'Entry Forms', path: '/data/forms' },
      { label: 'Factory Submissions', path: '/data/returns' },
      { label: 'Data Checks', path: '/data/validation' },
      { label: 'Data Health Check', path: '/data/quality' },
      { label: 'Pending Approvals', path: '/data/approvals' },
      { label: 'Data Sources', path: '/data/sources' },
      { label: 'Upload Log', path: '/data/history' },
    ],
  },
  {
    id: 'reports',
    label: 'REPORTS',
    icon: FileBarChart2,
    items: [
      { label: 'Summary Reports', path: '/reports' },
      { label: 'Meeting Report (PDF)', path: '/reports/board-pack' },
      { label: 'Data Reports', path: '/reports/statistical' },
      { label: 'Programme Reports', path: '/reports/programme' },
      { label: 'Sector Reports', path: '/reports/sectoral' },
      { label: 'Policy Briefs', path: '/reports/briefs' },
      { label: 'Build Custom Report', path: '/reports/builder' },
    ],
  },
  {
    id: 'admin',
    label: 'SETTINGS',
    icon: ShieldCheck,
    items: [
      { label: 'Users', path: '/admin/users' },
      { label: 'Roles & Access', path: '/admin/roles' },
      { label: 'System Settings', path: '/admin/config' },
      { label: 'Activity Log', path: '/admin/audit-logs' },
      { label: 'Demo Settings', path: '/admin/demo' },
    ],
  },
];

export function findBreadcrumb(pathname: string): { group: string; item: string } {
  if (pathname.startsWith('/products/prd-')) {
    return { group: 'PRODUCTS', item: 'Product Profile' };
  }
  for (const g of NAV_GROUPS) {
    for (const it of g.items) {
      if (it.path === pathname) return { group: g.label, item: it.label };
    }
  }
  return { group: 'HOME', item: 'Overview Dashboard' };
}
