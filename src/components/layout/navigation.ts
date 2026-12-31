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
    label: 'OVERVIEW',
    icon: LayoutDashboard,
    items: [
      { label: 'Executive Dashboard', path: '/dashboard' },
      { label: 'National Performance', path: '/overview/performance' },
      { label: 'Alerts and Notifications', path: '/overview/alerts' },
    ],
  },
  {
    id: 'trade',
    label: 'TRADE INTELLIGENCE',
    icon: TrendingUp,
    items: [
      { label: 'Import Overview', path: '/trade/overview' },
      { label: 'Import Records', path: '/trade/records' },
      { label: 'Import Frequency Analysis', path: '/trade/frequency' },
      { label: 'Import Value Analysis', path: '/trade/value' },
      { label: 'Import Quantity Analysis', path: '/trade/quantity' },
      { label: 'Import Trends', path: '/trade/trends' },
      { label: 'Import Priority Index', path: '/trade/ipi' },
      { label: 'Import Dependency Analysis', path: '/trade/dependency' },
      { label: 'Product Comparison', path: '/trade/compare' },
    ],
  },
  {
    id: 'products',
    label: 'PRODUCT MANAGEMENT',
    icon: Package,
    items: [
      { label: 'Product Directory', path: '/products' },
      { label: 'HS Code Classification', path: '/products/hs-classification' },
      { label: 'Sectors and Subsectors', path: '/products/sectors' },
      { label: 'Product Categories', path: '/products/categories' },
      { label: 'Product Profiles', path: '/products/prd-001' },
    ],
  },
  {
    id: 'raw-materials',
    label: 'RAW MATERIALS INTELLIGENCE',
    icon: Mountain,
    items: [
      { label: 'Raw Material Directory', path: '/raw-materials' },
      { label: 'Resource Distribution Map', path: '/raw-materials/map' },
      { label: 'Local Alternatives', path: '/raw-materials/alternatives' },
      { label: 'Supplier Directory', path: '/raw-materials/suppliers' },
      { label: 'Value Chain Explorer', path: '/raw-materials/value-chain' },
    ],
  },
  {
    id: 'industrial',
    label: 'INDUSTRIAL INTELLIGENCE',
    icon: Factory,
    items: [
      { label: 'Manufacturer Directory', path: '/industrial/manufacturers' },
      { label: 'Production Capacity', path: '/industrial/capacity' },
      { label: 'Domestic Production', path: '/industrial/domestic' },
      { label: 'Raw Material Utilisation', path: '/industrial/utilisation' },
      { label: 'Industrial Supply Gaps', path: '/industrial/gaps' },
    ],
  },
  {
    id: 'research',
    label: 'RESEARCH AND TECHNOLOGY',
    icon: FlaskConical,
    items: [
      { label: 'Research Directory', path: '/research' },
      { label: 'Research Commercialisation', path: '/research/commercialisation' },
      { label: 'Technology Directory', path: '/research/technologies' },
      { label: 'Machinery and Equipment', path: '/research/machinery' },
      { label: 'Technology Readiness Assessment', path: '/research/trl' },
    ],
  },
  {
    id: 'substitution',
    label: 'IMPORT SUBSTITUTION',
    icon: Target,
    items: [
      { label: 'Opportunity Assessment', path: '/substitution/opportunities' },
      { label: 'Technical Compatibility Review', path: '/substitution/review' },
      { label: 'Substitution Potential Index', path: '/substitution/ispi' },
      { label: 'Feasibility Assessment', path: '/substitution/feasibility' },
      { label: 'Priority Opportunities', path: '/substitution/priority' },
      { label: 'Assessment Configuration', path: '/substitution/config' },
    ],
  },
  {
    id: 'programmes',
    label: 'PROGRAMME MANAGEMENT',
    icon: Briefcase,
    items: [
      { label: 'Substitution Programmes', path: '/programmes' },
      { label: 'Baseline Management', path: '/programmes/baselines' },
      { label: 'Target Setting', path: '/programmes/targets' },
      { label: 'Participating Manufacturers', path: '/programmes/manufacturers' },
      { label: 'Programme Approvals', path: '/programmes/approvals' },
    ],
  },
  {
    id: 'projects',
    label: 'PROJECTS AND INTERVENTIONS',
    icon: FolderKanban,
    items: [
      { label: 'Project Portfolio', path: '/projects' },
      { label: 'Task Management', path: '/projects/tasks' },
      { label: 'Project Timeline', path: '/projects/timeline' },
      { label: 'Milestones', path: '/projects/milestones' },
      { label: 'Budget and Expenditure', path: '/projects/budget' },
      { label: 'Risks and Challenges', path: '/projects/risks' },
    ],
  },
  {
    id: 'monitoring',
    label: 'MONITORING AND EVALUATION',
    icon: Activity,
    items: [
      { label: 'Performance Dashboard', path: '/monitoring' },
      { label: 'Substitution Tracking', path: '/monitoring/tracking' },
      { label: 'Target versus Actual', path: '/monitoring/targets' },
      { label: 'Verification and Evidence', path: '/monitoring/verification' },
      { label: 'Intervention Outcomes', path: '/monitoring/outcomes' },
    ],
  },
  {
    id: 'impact',
    label: 'ECONOMIC IMPACT',
    icon: DollarSign,
    items: [
      { label: 'Foreign Exchange Savings', path: '/impact/fx' },
      { label: 'Domestic Value Addition', path: '/impact/value-addition' },
      { label: 'Employment Generation', path: '/impact/employment' },
      { label: 'Investment Analysis', path: '/impact/investment' },
      { label: 'Scenario Simulator', path: '/impact/simulator' },
    ],
  },
  {
    id: 'data',
    label: 'DATA MANAGEMENT',
    icon: Database,
    items: [
      { label: 'Data Upload', path: '/data/upload' },
      { label: 'Data Collection Forms', path: '/data/forms' },
      { label: 'Manufacturer Returns', path: '/data/returns' },
      { label: 'Data Validation', path: '/data/validation' },
      { label: 'Substitution Data Quality', path: '/data/quality' },
      { label: 'Approval Queue', path: '/data/approvals' },
      { label: 'Data Sources', path: '/data/sources' },
      { label: 'Upload History', path: '/data/history' },
    ],
  },
  {
    id: 'reports',
    label: 'REPORTS',
    icon: FileBarChart2,
    items: [
      { label: 'Executive Reports', path: '/reports' },
      { label: 'Executive Board Pack', path: '/reports/board-pack' },
      { label: 'Statistical Reports', path: '/reports/statistical' },
      { label: 'Programme Reports', path: '/reports/programme' },
      { label: 'Sectoral Reports', path: '/reports/sectoral' },
      { label: 'Policy Briefs', path: '/reports/briefs' },
      { label: 'Custom Report Builder', path: '/reports/builder' },
    ],
  },
  {
    id: 'admin',
    label: 'ADMINISTRATION',
    icon: ShieldCheck,
    items: [
      { label: 'User Management', path: '/admin/users' },
      { label: 'Roles and Permissions', path: '/admin/roles' },
      { label: 'System Configuration', path: '/admin/config' },
      { label: 'Audit Logs', path: '/admin/audit-logs' },
      { label: 'Demo Settings', path: '/admin/demo' },
    ],
  },
];

export function findBreadcrumb(pathname: string): { group: string; item: string } {
  if (pathname.startsWith('/products/prd-')) {
    return { group: 'PRODUCT MANAGEMENT', item: 'Product Profile' };
  }
  for (const g of NAV_GROUPS) {
    for (const it of g.items) {
      if (it.path === pathname) return { group: g.label, item: it.label };
    }
  }
  return { group: 'OVERVIEW', item: 'Executive Dashboard' };
}
