import { useMemo, useState } from 'react';
import { Alert, Button, Result, Tabs, message } from 'antd';
import { FolderKanban, GitBranch, Layers, ShieldCheck, Users } from 'lucide-react';
import HierarchySettingsTab from './components/HierarchySettingsTab';
import NavbarSwitcher from './components/NavbarSwitcher';
import OrgTreePanel from './components/OrgTreePanel';
import ProjectsTab from './components/ProjectsTab';
import ResourcesTab from './components/ResourcesTab';
import ScenarioLabDrawer from './components/ScenarioLabDrawer';
import SuperadminApproveTab from './components/SuperadminApproveTab';
import UsersTab from './components/UsersTab';
import { INITIAL_SIMULATOR_STATE } from './data/seedData';
import {
  getAccessibleWorkspaces,
  getDescendants,
  getSubtreeIds,
  getVisibleProjects,
  isEffectivelyActive,
  resolveWorkspaceAccess,
} from './engine/hierarchyEngine';
import {
  DashboardModuleKey,
  DashboardType,
  ModuleKey,
  ProjectRoleLevel,
  RoleLevel,
  SimulatorState,
} from './types/hierarchy';

export default function App() {
  const [state, setState] = useState<SimulatorState>(INITIAL_SIMULATOR_STATE);
  const [currentUserId, setCurrentUserId] = useState<number>(101);
  const [activeWsId, setActiveWsId] = useState<number | null>(1);
  const [activeTab, setActiveTab] = useState<string>('projects');
  const [labOpen, setLabOpen] = useState(false);

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === currentUserId) ?? state.users[0],
    [state.users, currentUserId],
  );

  const appendLog = (
    prev: SimulatorState,
    action: string,
    target: string,
    details: string,
    status: 'allowed' | 'blocked' = 'allowed',
  ) => ({
    ...prev,
    auditLogs: [
      ...prev.auditLogs,
      {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toTimeString().slice(0, 8),
        actorName: currentUser.name,
        action,
        target,
        details,
        status,
      },
    ],
  });

  const handleSelectUser = (userId: number) => {
    setCurrentUserId(userId);
    const accessible = getAccessibleWorkspaces(state, userId);
    if (accessible.length === 0) {
      setActiveWsId(null);
      setActiveTab('projects');
    } else if (!activeWsId || !accessible.some((w) => w.id === activeWsId)) {
      setActiveWsId(accessible[0].id);
    }
  };

  const activeWs = useMemo(
    () => state.workspaces.find((w) => w.id === activeWsId) ?? null,
    [state.workspaces, activeWsId],
  );

  const activeAccess = useMemo(
    () => (activeWsId ? resolveWorkspaceAccess(state, currentUserId, activeWsId) : null),
    [state, currentUserId, activeWsId],
  );

  const activeState = useMemo(
    () =>
      activeWsId
        ? isEffectivelyActive(state.workspaces, activeWsId)
        : { active: true, inactiveAncestor: null },
    [state.workspaces, activeWsId],
  );

  const isBlockedBranch = Boolean(activeWsId && activeAccess && !activeAccess.allowed);

  const summaryStats = useMemo(() => {
    if (!activeWsId) {
      const assignedCount = getVisibleProjects(state, currentUserId, null, 'this_only').length;
      return { subBranches: 0, projects: assignedCount, members: 0, isStandalone: true };
    }
    const descendants = getDescendants(state.workspaces, activeWsId);
    const subtreeIds = getSubtreeIds(state.workspaces, activeWsId);
    const projectsCount = getVisibleProjects(
      state,
      currentUserId,
      activeWsId,
      'all_sub_branches',
    ).length;
    const membersCount = state.workspaceUsers.filter(
      (wu) => wu.workspaceId === activeWsId,
    ).length;
    const isStandalone = activeWs?.parentId === null && descendants.length === 0;
    return {
      subBranches: descendants.length,
      projects: projectsCount,
      members: membersCount,
      isStandalone,
    };
  }, [state, currentUserId, activeWsId, activeWs]);

  // Mutations
  const handleCreateProject = (name: string, thematicArea: string) => {
    if (!activeWsId) return;
    setState((prev) => {
      const nextId = Math.max(...prev.projects.map((p) => p.id), 500) + 1;
      const updated = {
        ...prev,
        projects: [
          ...prev.projects,
          {
            id: nextId,
            name,
            workspaceId: activeWsId,
            thematicArea,
            status: 'Active' as const,
            createdAt: new Date().toISOString().slice(0, 10),
          },
        ],
      };
      return appendLog(updated, 'CREATE_PROJECT', name, `Created in workspace #${activeWsId}`);
    });
  };

  const handleDeleteProject = (projectId: number) => {
    setState((prev) => {
      const proj = prev.projects.find((p) => p.id === projectId);
      const updated = {
        ...prev,
        projects: prev.projects.filter((p) => p.id !== projectId),
      };
      return appendLog(updated, 'DELETE_PROJECT', proj?.name ?? String(projectId), 'Removed project');
    });
    message.success('Project deleted.');
  };

  const handleAddWorkspaceUser = (
    userId: number,
    workspaceId: number,
    role: RoleLevel,
    includeSubtree: boolean,
    dashboardType?: DashboardType,
  ) => {
    setState((prev) => {
      const existing = prev.workspaceUsers.find(
        (wu) => wu.userId === userId && wu.workspaceId === workspaceId,
      );
      const nextList = existing
        ? prev.workspaceUsers.map((wu) =>
            wu.id === existing.id
              ? { ...wu, role, includeSubtree, dashboardType }
              : wu,
          )
        : [
            ...prev.workspaceUsers,
            {
              id: Math.max(...prev.workspaceUsers.map((x) => x.id), 0) + 1,
              userId,
              workspaceId,
              role,
              includeSubtree,
              dashboardType,
            },
          ];
      const u = prev.users.find((x) => x.id === userId);
      const ws = prev.workspaces.find((w) => w.id === workspaceId);
      return appendLog(
        { ...prev, workspaceUsers: nextList },
        'ASSIGN_WORKSPACE_USER',
        `${u?.name} @ ${ws?.name}`,
        `Role=${role}, include_subtree=${includeSubtree}${dashboardType ? `, dashboard=${dashboardType}` : ''}`,
      );
    });
  };

  const handleInviteWorkspaceEmails = (
    emails: string[],
    workspaceId: number,
    role: RoleLevel,
    includeSubtree: boolean,
    dashboardType: DashboardType,
    permissions?: string[],
    assignedProjectIds?: number[],
  ) => {
    setState((prev) => {
      let nextUsers = [...prev.users];
      let nextWorkspaceUsers = [...prev.workspaceUsers];
      let nextUserId = Math.max(...nextUsers.map((u) => u.id), 100) + 1;
      let nextMembershipId =
        Math.max(...nextWorkspaceUsers.map((wu) => wu.id), 0) + 1;
      const palette = ['#0f766e', '#0369a1', '#7c3aed', '#b45309', '#be123c'];

      const normalizedEmails = Array.from(
        new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean)),
      );

      normalizedEmails.forEach((email) => {
        let user = nextUsers.find((u) => u.email.toLowerCase() === email);
        if (!user) {
          const localPart = email.split('@')[0] || 'Invited User';
          const displayName = localPart
            .replace(/[._-]+/g, ' ')
            .replace(/\b\w/g, (c) => c.toUpperCase());
          user = {
            id: nextUserId++,
            name: displayName,
            email,
            title: 'Invited Member',
            avatarColor: palette[user ? 0 : nextUsers.length % palette.length],
          };
          nextUsers = [...nextUsers, user];
        }

        const existing = nextWorkspaceUsers.find(
          (wu) => wu.userId === user!.id && wu.workspaceId === workspaceId,
        );
        if (existing) {
          nextWorkspaceUsers = nextWorkspaceUsers.map((wu) =>
            wu.id === existing.id
              ? {
                  ...wu,
                  role,
                  includeSubtree,
                  dashboardType,
                  permissions,
                  assignedProjectIds,
                }
              : wu,
          );
        } else {
          nextWorkspaceUsers = [
            ...nextWorkspaceUsers,
            {
              id: nextMembershipId++,
              userId: user.id,
              workspaceId,
              role,
              includeSubtree,
              dashboardType,
              permissions,
              assignedProjectIds,
            },
          ];
        }
      });

      const ws = prev.workspaces.find((w) => w.id === workspaceId);
      return appendLog(
        {
          ...prev,
          users: nextUsers,
          workspaceUsers: nextWorkspaceUsers,
        },
        'INVITE_WORKSPACE_USERS',
        `${normalizedEmails.join(', ')} @ ${ws?.name}`,
        `Role=${role}, dashboard=${dashboardType}, perms=${permissions?.length ?? 0}, projects=${assignedProjectIds?.length ? assignedProjectIds.join(',') : 'all'}`,
      );
    });
  };

  const handleRemoveWorkspaceUser = (membershipId: number) => {
    setState((prev) => {
      const target = prev.workspaceUsers.find((wu) => wu.id === membershipId);
      const u = prev.users.find((x) => x.id === target?.userId);
      const ws = prev.workspaces.find((w) => w.id === target?.workspaceId);
      const updated = {
        ...prev,
        workspaceUsers: prev.workspaceUsers.filter((wu) => wu.id !== membershipId),
      };
      return appendLog(
        updated,
        'REMOVE_WORKSPACE_USER',
        `${u?.name} @ ${ws?.name}`,
        'Revoked membership (independent child/project memberships preserved)',
      );
    });
    message.success('Membership removed.');
  };

  const handleChangeProjectUserRole = (projectUserId: number, newRole: ProjectRoleLevel) => {
    if (newRole === 'PROJECT_MANAGER' && activeAccess?.role !== 'OWNER') {
      message.error('Project Managers cannot promote collaborators to Project Manager.');
      return;
    }
    setState((prev) => ({
      ...prev,
      projectUsers: prev.projectUsers.map((pu) =>
        pu.id === projectUserId ? { ...pu, role: newRole } : pu,
      ),
    }));
    message.success(`Updated project role to ${newRole}`);
  };

  const handleCreateBranch = (
    parentId: number,
    name: string,
    initialManagerUserId?: number,
  ) => {
    setState((prev) => {
      const parent = prev.workspaces.find((w) => w.id === parentId)!;
      if (
        prev.workspaces.some(
          (w) => w.parentId === parentId && w.name.toLowerCase() === name.toLowerCase(),
        )
      ) {
        message.error(`A branch named "${name}" already exists under ${parent.name}.`);
        return appendLog(prev, 'CREATE_BRANCH', name, 'Duplicate sibling name blocked', 'blocked');
      }
      const nextId = Math.max(...prev.workspaces.map((w) => w.id), 100) + 1;
      const newWs = {
        id: nextId,
        name,
        parentId,
        path: `${parent.path}.${nextId}`,
        depth: parent.depth + 1,
        maxDepth: null,
        allowSubBranches: true,
        levelLabels: [],
        isActive: true,
        modules: { ...parent.modules },
      };

      const nextWorkspaceUsers = [...prev.workspaceUsers];
      let managerNote = '';
      if (initialManagerUserId) {
        const mgr = prev.users.find((u) => u.id === initialManagerUserId);
        nextWorkspaceUsers.push({
          id: Math.max(...nextWorkspaceUsers.map((x) => x.id), 0) + 1,
          userId: initialManagerUserId,
          workspaceId: nextId,
          role: 'MANAGER',
          includeSubtree: true,
        });
        managerNote = mgr ? ` + appointed ${mgr.name} as Branch Manager` : '';
      }

      return appendLog(
        {
          ...prev,
          workspaces: [...prev.workspaces, newWs],
          workspaceUsers: nextWorkspaceUsers,
        },
        'CREATE_BRANCH',
        name,
        `Created under ${parent.name} (path=${newWs.path}, depth=${newWs.depth})${managerNote}`,
      );
    });
  };

  const handleUpdateGovernance = (
    wsId: number,
    patch: { maxDepth?: number | null; allowSubBranches?: boolean },
  ) => {
    setState((prev) => {
      const ws = prev.workspaces.find((w) => w.id === wsId);
      const updated = {
        ...prev,
        workspaces: prev.workspaces.map((w) => (w.id === wsId ? { ...w, ...patch } : w)),
      };
      return appendLog(
        updated,
        'UPDATE_HIERARCHY_SETTINGS',
        ws?.name ?? String(wsId),
        JSON.stringify(patch),
      );
    });
  };

  const handleToggleActive = (wsId: number) => {
    setState((prev) => {
      const ws = prev.workspaces.find((w) => w.id === wsId)!;
      const nextActive = !ws.isActive;
      const updated = {
        ...prev,
        workspaces: prev.workspaces.map((w) =>
          w.id === wsId ? { ...w, isActive: nextActive } : w,
        ),
      };
      return appendLog(
        updated,
        nextActive ? 'REACTIVATE_WORKSPACE' : 'DEACTIVATE_WORKSPACE',
        ws.name,
        nextActive
          ? 'Reactivated; child independent states preserved'
          : 'Deactivated; descendants enter read-only state',
      );
    });
  };

  const handleToggleModule = (wsId: number, moduleKey: ModuleKey) => {
    setState((prev) => ({
      ...prev,
      workspaces: prev.workspaces.map((w) =>
        w.id === wsId
          ? { ...w, modules: { ...w.modules, [moduleKey]: !w.modules[moduleKey] } }
          : w,
      ),
    }));
  };

  const handleReparent = (branchId: number, newParentId: number) => {
    setState((prev) => {
      const branch = prev.workspaces.find((w) => w.id === branchId)!;
      const newParent = prev.workspaces.find((w) => w.id === newParentId)!;
      const oldPrefix = `${branch.path}.`;
      const newBranchPath = `${newParent.path}.${branch.id}`;
      const depthDelta = newParent.depth + 1 - branch.depth;

      const updatedWorkspaces = prev.workspaces.map((w) => {
        if (w.id === branch.id) {
          return {
            ...w,
            parentId: newParent.id,
            path: newBranchPath,
            depth: newParent.depth + 1,
          };
        }
        if (w.path.startsWith(oldPrefix)) {
          return {
            ...w,
            path: newBranchPath + w.path.slice(branch.path.length),
            depth: w.depth + depthDelta,
          };
        }
        return w;
      });

      return appendLog(
        { ...prev, workspaces: updatedWorkspaces },
        'REPARENT_BRANCH',
        branch.name,
        `Moved under ${newParent.name} (new path=${newBranchPath})`,
      );
    });
  };

  const handleReviewApprovalRequest = (
    requestId: number,
    decision: 'approved' | 'rejected',
    approvedModules: DashboardModuleKey[],
    reviewerNote?: string,
  ) => {
    setState((prev) => {
      const req = prev.approvalRequests.find((r) => r.id === requestId);
      const nextRequests = prev.approvalRequests.map((r) =>
        r.id === requestId
          ? { ...r, status: decision, approvedModules, reviewerNote }
          : r,
      );
      return appendLog(
        { ...prev, approvalRequests: nextRequests },
        decision === 'approved'
          ? 'SUPERADMIN_APPROVE_WORKSPACE'
          : 'SUPERADMIN_REJECT_WORKSPACE',
        req?.workspaceName ?? String(requestId),
        `Modules=${approvedModules.join(', ')}${reviewerNote ? ` | Note: ${reviewerNote}` : ''}`,
      );
    });
  };

  const handleTransferOwnership = (newOwnerUserId: number) => {
    if (!activeWsId) return;
    setState((prev) => {
      const ws = prev.workspaces.find((w) => w.id === activeWsId)!;
      const newOwner = prev.users.find((u) => u.id === newOwnerUserId)!;
      const existing = prev.workspaceUsers.find(
        (wu) => wu.userId === newOwnerUserId && wu.workspaceId === activeWsId,
      );
      let nextWu = prev.workspaceUsers.map((wu) =>
        wu.userId === currentUserId && wu.workspaceId === activeWsId && wu.role === 'OWNER'
          ? { ...wu, role: 'MANAGER' as const }
          : wu,
      );
      if (existing) {
        nextWu = nextWu.map((wu) =>
          wu.id === existing.id ? { ...wu, role: 'OWNER' as const, includeSubtree: true } : wu,
        );
      } else {
        nextWu.push({
          id: Math.max(...nextWu.map((x) => x.id), 0) + 1,
          userId: newOwnerUserId,
          workspaceId: activeWsId,
          role: 'OWNER',
          includeSubtree: true,
        });
      }
      return appendLog(
        { ...prev, workspaceUsers: nextWu },
        'TRANSFER_ROOT_OWNERSHIP',
        ws.name,
        `Transferred root ownership to ${newOwner.name}`,
      );
    });
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <NavbarSwitcher
        state={state}
        currentUser={currentUser}
        activeWsId={activeWsId}
        onSelectUser={handleSelectUser}
        onSelectWorkspace={(wsId) => {
          setActiveWsId(wsId);
        }}
        onOpenLab={() => setLabOpen(true)}
        onReset={() => {
          setState(INITIAL_SIMULATOR_STATE);
          setCurrentUserId(101);
          setActiveWsId(1);
          message.info('Simulator reset to initial seed data.');
        }}
      />

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
        {/* 2-Column Layout: Clean Org Map (Left) + Active Workspace View (Right) */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          <div className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-16">
            <OrgTreePanel
              state={state}
              currentUser={currentUser}
              activeWsId={activeWsId}
              onSelectWorkspace={setActiveWsId}
            />
          </div>

          <div className="lg:col-span-8 xl:col-span-9 space-y-4">
            {/* Deactivated Workspace Banner */}
            {activeWsId && !activeState.active && (
              <Alert
                type="error"
                showIcon
                className="!rounded-xl"
                message={
                  activeState.inactiveAncestor
                    ? `Read-Only: "${activeState.inactiveAncestor.name}" is Deactivated`
                    : 'Read-Only: Workspace is Deactivated'
                }
              />
            )}

            {/* Clean Workspace Header */}
            {!isBlockedBranch && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-5 py-4 shadow-xs">
                <div className="flex items-center gap-3">
                  <h1 className="m-0 text-base font-bold text-slate-900">
                    {activeWs ? activeWs.name : 'Assigned Projects'}
                  </h1>
                  {activeAccess?.role && (
                    <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800 capitalize">
                      {activeAccess.role.toLowerCase()}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-500">
                  <span>
                    <strong className="text-slate-800">{summaryStats.subBranches}</strong> branches
                  </span>
                  <span className="text-slate-300">•</span>
                  <span>
                    <strong className="text-teal-700">{summaryStats.projects}</strong> projects
                  </span>
                  <span className="text-slate-300">•</span>
                  <span>
                    <strong className="text-slate-800">{summaryStats.members}</strong> members
                  </span>
                </div>
              </div>
            )}

            {/* If the user clicked a LOCKED branch, show clear 403 explanation */}
            {isBlockedBranch ? (
              <div className="rounded-xl border border-rose-200 bg-white p-6 shadow-xs">
                <Result
                  status="403"
                  title={`Access Denied to "${activeWs?.name}"`}
                  subTitle={
                    <div className="space-y-1 text-slate-600">
                      <p>
                        <strong>{currentUser.name}</strong> does not have direct or inherited
                        subtree access to <strong>{activeWs?.name}</strong>.
                      </p>
                      <p className="text-xs text-slate-400">
                        Reason: {activeAccess?.reason}
                      </p>
                    </div>
                  }
                  extra={
                    <Button
                      type="primary"
                      onClick={() => {
                        const first = getAccessibleWorkspaces(state, currentUserId)[0];
                        setActiveWsId(first ? first.id : null);
                      }}
                    >
                      Go Back to My Authorized Workspace
                    </Button>
                  }
                />
              </div>
            ) : (
              <Tabs
                activeKey={activeTab}
                onChange={setActiveTab}
                items={[
                  {
                    key: 'projects',
                    label: (
                      <span className="flex items-center gap-1.5">
                        <FolderKanban className="h-4 w-4" />
                        Projects & Roll-Up
                      </span>
                    ),
                    children: (
                      <ProjectsTab
                        state={state}
                        currentUser={currentUser}
                        activeWsId={activeWsId}
                        onCreateProject={handleCreateProject}
                        onDeleteProject={handleDeleteProject}
                      />
                    ),
                  },
                  {
                    key: 'resources',
                    label: (
                      <span className="flex items-center gap-1.5">
                        <Layers className="h-4 w-4" />
                        Maps &amp; Data
                      </span>
                    ),
                    children: <ResourcesTab state={state} activeWs={activeWs} />,
                  },
                  {
                    key: 'users',
                    label: (
                      <span className="flex items-center gap-1.5">
                        <Users className="h-4 w-4" />
                        Members
                      </span>
                    ),
                    children: (
                      <UsersTab
                        state={state}
                        currentUser={currentUser}
                        activeWsId={activeWsId}
                        onAddWorkspaceUser={handleAddWorkspaceUser}
                        onInviteWorkspaceEmails={handleInviteWorkspaceEmails}
                        onRemoveWorkspaceUser={handleRemoveWorkspaceUser}
                        onChangeProjectUserRole={handleChangeProjectUserRole}
                      />
                    ),
                  },
                  {
                    key: 'hierarchy',
                    label: (
                      <span className="flex items-center gap-1.5">
                        <GitBranch className="h-4 w-4" />
                        {summaryStats.isStandalone ? 'Workspace Settings' : 'Branches'}
                      </span>
                    ),
                    children: (
                      <HierarchySettingsTab
                        state={state}
                        currentUser={currentUser}
                        activeWsId={activeWsId}
                        onSelectWorkspace={setActiveWsId}
                        onCreateBranch={handleCreateBranch}
                        onUpdateGovernance={handleUpdateGovernance}
                        onToggleActive={handleToggleActive}
                        onToggleModule={handleToggleModule}
                        onReparent={handleReparent}
                        onTransferOwnership={handleTransferOwnership}
                      />
                    ),
                  },
                  {
                    key: 'superadmin-approvals',
                    label: (
                      <span className="flex items-center gap-1.5">
                        <ShieldCheck className="h-4 w-4" />
                        Superadmin Approvals
                      </span>
                    ),
                    children: (
                      <SuperadminApproveTab
                        state={state}
                        onReviewRequest={handleReviewApprovalRequest}
                      />
                    ),
                  },
                ]}
              />
            )}
          </div>
        </div>
      </main>

      <ScenarioLabDrawer
        open={labOpen}
        onClose={() => setLabOpen(false)}
        state={state}
        onRunScenario={(userId, wsId, tab, title) => {
          setCurrentUserId(userId);
          setActiveWsId(wsId);
          setActiveTab(tab);
          message.info(`Loaded ${title}`);
        }}
      />
    </div>
  );
}
