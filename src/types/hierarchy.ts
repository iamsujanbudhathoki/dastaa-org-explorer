export type RoleLevel = 'OWNER' | 'MANAGER' | 'EDITOR' | 'VIEWER';

export type ProjectRoleLevel = 'PROJECT_MANAGER' | 'PROJECT_EDITOR' | 'PROJECT_VIEWER';

export type ModuleKey = 'CORE' | 'DATA' | 'MAP' | 'ASSESSMENT' | 'WEATHER' | 'RISK_COMM';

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
}

export interface ResolvedAccess {
  allowed: boolean;
  role: RoleLevel | null;
  sourceWorkspaceId: number | null;
  sourceWorkspaceName: string | null;
  viaSubtree: boolean;
  reason: string;
}
