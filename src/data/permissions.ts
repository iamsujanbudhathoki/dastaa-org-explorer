import { RoleLevel } from '../types/hierarchy';

export interface GranularPermissionOption {
  code: string;
  label: string;
  group: string;
}

export const GRANULAR_PERMISSIONS: GranularPermissionOption[] = [
  { code: 'projects:view', label: 'View Projects', group: 'Projects' },
  { code: 'projects:create', label: 'Create Projects', group: 'Projects' },
  { code: 'projects:edit', label: 'Edit Projects', group: 'Projects' },
  { code: 'projects:delete', label: 'Delete Projects', group: 'Projects' },
  { code: 'data:view', label: 'View Data Catalogue', group: 'Data' },
  { code: 'data:upload', label: 'Upload Datasets', group: 'Data' },
  { code: 'assessment:view', label: 'View Assessments', group: 'Assessment' },
  { code: 'assessment:create', label: 'Create Assessments', group: 'Assessment' },
  { code: 'scorecard:view', label: 'View Scorecards', group: 'Scorecard' },
  { code: 'scorecard:edit', label: 'Edit Scorecards', group: 'Scorecard' },
  { code: 'maps:view', label: 'View GIS Maps', group: 'Maps' },
  { code: 'users:invite', label: 'Invite Members', group: 'Users' },
];

export function getDefaultPermissionsForRole(role: RoleLevel): string[] {
  if (role === 'OWNER' || role === 'MANAGER') {
    return GRANULAR_PERMISSIONS.map((p) => p.code);
  }
  if (role === 'EDITOR') {
    return [
      'projects:view',
      'projects:create',
      'projects:edit',
      'data:view',
      'data:upload',
      'assessment:view',
      'assessment:create',
      'scorecard:view',
      'scorecard:edit',
      'maps:view',
    ];
  }
  return [
    'projects:view',
    'data:view',
    'assessment:view',
    'scorecard:view',
    'maps:view',
  ];
}
