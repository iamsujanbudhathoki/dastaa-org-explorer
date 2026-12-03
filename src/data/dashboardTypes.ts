import { DashboardType } from '../types/hierarchy';

export interface DashboardTypeOption {
  id: DashboardType;
  name: string;
  description: string;
  image: string;
}

export const DASHBOARD_TYPES: DashboardTypeOption[] = [
  {
    id: 'default',
    name: 'Default Dashboard',
    description: 'Current workspace & project view',
    image: '/images/dashboards/default.svg',
  },
  {
    id: 'overall_summary',
    name: 'Overall Summary Dashboard',
    description: 'Includes Dashboard Builder menu item',
    image: '/images/dashboards/overall-summary.svg',
  },
  {
    id: 'donor',
    name: 'Donor Dashboard',
    description: 'View reports uploaded by Super Admin',
    image: '/images/dashboards/donor.svg',
  },
  {
    id: 'analytics_only',
    name: 'Analytics Only Dashboard',
    description: 'Can only see the summary of the overall things',
    image: '/images/dashboards/analytics-only.svg',
  },
];
