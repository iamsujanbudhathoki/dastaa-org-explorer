export type RoleLevel = 'OWNER' | 'MANAGER' | 'EDITOR' | 'VIEWER';

export type ProjectRoleLevel = 'PROJECT_MANAGER' | 'PROJECT_EDITOR' | 'PROJECT_VIEWER';

export type DashboardType = 'default' | 'overall_summary' | 'donor' | 'analytics_only';

export type ModuleKey = 'CORE' | 'DATA' | 'MAP' | 'ASSESSMENT' | 'WEATHER' | 'RISK_COMM';

export type DashboardModuleKey =
  | 'DATA_CATALOGUE'
  | 'ASSESSMENT'
  | 'SCORECARD'
  | 'DASHBOARD'
  | 'MAPS'
  | 'COMMUNICATION'
  | 'WEATHER'
  | 'USERS';

export interface WorkspaceApprovalRequest {
  id: number;
  workspaceName: string;
  organizationName: string;
  requestedByName: string;
  requestedByEmail: string;
  requestedAt: string;
  status: 'pending' | 'approved' | 'rejected';
  approvedModules: DashboardModuleKey[];
  reviewerNote?: string;
}

export const ROLE_ORDER: Record<RoleLevel, number> = {
  OWNER: 0,
  MANAGER: 1,
  EDITOR: 2,
  VIEWER: 3,
};

export interface Workspace {
  id: number;
  name: string;
  parentId: number | null;
  path: string;
  depth: number;
  maxDepth: number | null;
  allowSubBranches: boolean;
  levelLabels: string[];
  isActive: boolean;
  modules: Record<ModuleKey, boolean>;
}

export interface User {
  id: number;
  name: string;
  email: string;
  title: string;
  avatarColor: string;
}

export interface WorkspaceUser {
  id: number;
  userId: number;
  workspaceId: number;
  role: RoleLevel;
  includeSubtree: boolean;
  dashboardType?: DashboardType;
  permissions?: string[];
  assignedProjectIds?: number[];
}

export interface Project {
  id: number;
  name: string;
  workspaceId: number;
  thematicArea: string;
  status: 'Active' | 'Planning' | 'Completed';
  createdAt: string;
}

export interface ProjectUser {
  id: number;
  userId: number;
  projectId: number;
  role: ProjectRoleLevel;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  action: string;
  target: string;
  details: string;
  status: 'allowed' | 'blocked';
}

export interface SimulatorState {
  workspaces: Workspace[];
  users: User[];
  workspaceUsers: WorkspaceUser[];
  projects: Project[];
  projectUsers: ProjectUser[];
  auditLogs: AuditLogEntry[];
  approvalRequests: WorkspaceApprovalRequest[];
}

export interface ResolvedAccess {
  allowed: boolean;
  role: RoleLevel | null;
  sourceWorkspaceId: number | null;
  sourceWorkspaceName: string | null;
  viaSubtree: boolean;
  reason: string;
}
