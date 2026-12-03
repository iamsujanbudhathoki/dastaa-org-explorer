import {
  ModuleKey,
  Project,
  ResolvedAccess,
  ROLE_ORDER,
  RoleLevel,
  SimulatorState,
  Workspace,
  WorkspaceUser,
} from '../types/hierarchy';

export function getWorkspaceById(workspaces: Workspace[], id: number | null): Workspace | undefined {
  if (id === null) return undefined;
  return workspaces.find((w) => w.id === id);
}

export function getAncestorIds(ws: Workspace): number[] {
  return ws.path
    .split('.')
    .map(Number)
    .filter((id) => id !== ws.id);
}

export function getAncestors(workspaces: Workspace[], wsId: number): Workspace[] {
  const ws = getWorkspaceById(workspaces, wsId);
  if (!ws) return [];
  const ids = getAncestorIds(ws);
  return ids
    .map((id) => getWorkspaceById(workspaces, id))
    .filter((w): w is Workspace => Boolean(w));
}

export function getRootWorkspace(workspaces: Workspace[], wsId: number): Workspace | undefined {
  const ws = getWorkspaceById(workspaces, wsId);
  if (!ws) return undefined;
  const rootId = Number(ws.path.split('.')[0]);
  return getWorkspaceById(workspaces, rootId);
}

export function getSubtreeIds(workspaces: Workspace[], wsId: number): number[] {
  const ws = getWorkspaceById(workspaces, wsId);
  if (!ws) return [];
  return workspaces
    .filter((w) => w.id === ws.id || w.path.startsWith(`${ws.path}.`))
    .map((w) => w.id);
}

export function getDescendants(workspaces: Workspace[], wsId: number): Workspace[] {
  const ws = getWorkspaceById(workspaces, wsId);
  if (!ws) return [];
  return workspaces.filter((w) => w.path.startsWith(`${ws.path}.`));
}

/**
 * Section 11.12: Effective active state checks self AND all ancestors in path,
 * without overwriting child's independent isActive flag.
 */
export function isEffectivelyActive(workspaces: Workspace[], wsId: number): {
  active: boolean;
  inactiveAncestor: Workspace | null;
} {
  const ws = getWorkspaceById(workspaces, wsId);
  if (!ws) return { active: false, inactiveAncestor: null };
  if (!ws.isActive) return { active: false, inactiveAncestor: null };

  const ancestors = getAncestors(workspaces, wsId);
  const inactiveAncestor = ancestors.find((a) => !a.isActive) ?? null;
  return {
    active: inactiveAncestor === null,
    inactiveAncestor,
  };
}

/**
 * Section 6.1.4: Effective maxDepth respects ancestor restrictions.
 */
export function getEffectiveMaxDepth(workspaces: Workspace[], wsId: number): number | null {
  const ws = getWorkspaceById(workspaces, wsId);
  if (!ws) return null;
  const chain = [...getAncestors(workspaces, wsId), ws];
  const limits = chain.map((w) => w.maxDepth).filter((d): d is number => d !== null);
  if (limits.length === 0) return null;
  return Math.min(...limits);
}

/**
 * Section 11.11: Root-level module licensing overrides child settings.
 */
export function isModuleEffectivelyEnabled(
  workspaces: Workspace[],
  wsId: number,
  moduleKey: ModuleKey,
): { enabled: boolean; lockedByRoot: boolean } {
  const ws = getWorkspaceById(workspaces, wsId);
  const root = getRootWorkspace(workspaces, wsId);
  if (!ws || !root) return { enabled: false, lockedByRoot: false };

  if (ws.id !== root.id && !root.modules[moduleKey]) {
    return { enabled: false, lockedByRoot: true };
  }
  return { enabled: ws.modules[moduleKey], lockedByRoot: false };
}

/**
 * Section 9.2 Step 3 & 4: Deterministic membership resolution.
 * Evaluates both direct WorkspaceUser and ancestor WorkspaceUser (includeSubtree=True)
 * and picks the highest privilege (lowest ROLE_ORDER) so a child Viewer never
 * accidentally downgrades an ancestor Manager.
 */
export function resolveWorkspaceAccess(
  state: SimulatorState,
  userId: number,
  targetWsId: number,
): ResolvedAccess {
  const targetWs = getWorkspaceById(state.workspaces, targetWsId);
  if (!targetWs) {
    return {
      allowed: false,
      role: null,
      sourceWorkspaceId: null,
      sourceWorkspaceName: null,
      viaSubtree: false,
      reason: 'Workspace not found',
    };
  }

  const candidates: Array<{
    role: RoleLevel;
    sourceWs: Workspace;
    viaSubtree: boolean;
  }> = [];

  // Direct membership on target workspace
  const direct = state.workspaceUsers.find(
    (wu) => wu.userId === userId && wu.workspaceId === targetWsId,
  );
  if (direct) {
    candidates.push({ role: direct.role, sourceWs: targetWs, viaSubtree: false });
  }

  // Ancestor memberships with includeSubtree = true
  const ancestors = getAncestors(state.workspaces, targetWsId).sort((a, b) => b.depth - a.depth);
  for (const anc of ancestors) {
    const wu = state.workspaceUsers.find(
      (m) => m.userId === userId && m.workspaceId === anc.id && m.includeSubtree,
    );
    if (wu) {
      candidates.push({ role: wu.role, sourceWs: anc, viaSubtree: true });
    }
  }

  if (candidates.length > 0) {
    // Pick highest privilege (lowest ROLE_ORDER); on tie, prefer direct/deepest
    candidates.sort((a, b) => {
      const orderDiff = ROLE_ORDER[a.role] - ROLE_ORDER[b.role];
      if (orderDiff !== 0) return orderDiff;
      return b.sourceWs.depth - a.sourceWs.depth;
    });
    const best = candidates[0];
    return {
      allowed: true,
      role: best.role,
      sourceWorkspaceId: best.sourceWs.id,
      sourceWorkspaceName: best.sourceWs.name,
      viaSubtree: best.viaSubtree,
      reason: best.viaSubtree
        ? `Inherited ${best.role} from ancestor ${best.sourceWs.name} (include_subtree=True)`
        : `Direct ${best.role} membership on ${best.sourceWs.name}`,
    };
  }

  return {
    allowed: false,
    role: null,
    sourceWorkspaceId: null,
    sourceWorkspaceName: null,
    viaSubtree: false,
    reason: 'No direct or subtree membership for this workspace',
  };
}

/**
 * Returns all workspaces the user can navigate to in the Navbar Switcher.
 */
export function getAccessibleWorkspaces(state: SimulatorState, userId: number): Workspace[] {
  return state.workspaces.filter((ws) => resolveWorkspaceAccess(state, userId, ws.id).allowed);
}

/**
 * Section 10.1: Three-Gate Authorization Model for User Management.
 */
export function canManageWorkspaceUser(
  state: SimulatorState,
  actorId: number,
  targetWsId: number,
  targetRole: RoleLevel,
  existingMembership?: WorkspaceUser,
): { allowed: boolean; reason: string } {
  const { active } = isEffectivelyActive(state.workspaces, targetWsId);
  if (!active) {
    return { allowed: false, reason: 'Target workspace is effectively inactive (read-only).' };
  }

  const actorAccess = resolveWorkspaceAccess(state, actorId, targetWsId);
  if (!actorAccess.allowed || !actorAccess.role) {
    return { allowed: false, reason: 'Target workspace is outside your authorized branches.' };
  }

  // Gate 1: Capability
  if (actorAccess.role === 'EDITOR' || actorAccess.role === 'VIEWER') {
    return {
      allowed: false,
      reason: `${actorAccess.role} role cannot manage workspace users.`,
    };
  }

  // Gate 3: Role Hierarchy & Attenuation
  if (actorAccess.role === 'OWNER') {
    return { allowed: true, reason: 'Authorized as Owner.' };
  }

  // Actor is MANAGER
  if (targetRole === 'OWNER') {
    return { allowed: false, reason: 'Managers cannot assign the Owner role.' };
  }

  const isActorsOwnAssignedWs = actorAccess.sourceWorkspaceId === targetWsId;

  if (isActorsOwnAssignedWs && targetRole === 'MANAGER') {
    return {
      allowed: false,
      reason: 'Managers cannot invite a peer Manager to their own workspace.',
    };
  }

  if (existingMembership && isActorsOwnAssignedWs && existingMembership.role === 'MANAGER') {
    return {
      allowed: false,
      reason: 'Managers cannot edit or remove a peer Manager at the same level.',
    };
  }

  if (existingMembership && existingMembership.role === 'OWNER') {
    return {
      allowed: false,
      reason: 'Managers cannot modify an Owner.',
    };
  }

  return {
    allowed: true,
    reason: isActorsOwnAssignedWs
      ? 'Authorized: Manager managing Editor/Viewer in own workspace.'
      : 'Authorized: Manager delegating into subordinate child workspace.',
  };
}

/**
 * Section 11.1.4: Validate whether a child branch can be created under parentWsId.
 */
export function canCreateBranch(
  state: SimulatorState,
  actorId: number,
  parentWsId: number,
): { allowed: boolean; reason: string } {
  const parent = getWorkspaceById(state.workspaces, parentWsId);
  if (!parent) return { allowed: false, reason: 'Parent workspace not found.' };

  const { active } = isEffectivelyActive(state.workspaces, parentWsId);
  if (!active) return { allowed: false, reason: 'Workspace (or ancestor) is inactive.' };

  const access = resolveWorkspaceAccess(state, actorId, parentWsId);
  if (!access.allowed || !access.role || ROLE_ORDER[access.role] > ROLE_ORDER.MANAGER) {
    return { allowed: false, reason: 'Only Owner or Manager can create child branches.' };
  }

  if (!parent.allowSubBranches) {
    return { allowed: false, reason: 'allow_sub_branches is disabled on this branch.' };
  }

  const maxDepth = getEffectiveMaxDepth(state.workspaces, parentWsId);
  if (maxDepth !== null && parent.depth >= maxDepth) {
    return {
      allowed: false,
      reason: `Maximum hierarchy depth (${maxDepth}) reached at depth ${parent.depth}.`,
    };
  }

  return { allowed: true, reason: 'Branch creation permitted.' };
}

/**
 * Section 11.1.5 & 11.1.6: Validate branch re-parenting.
 */
export function validateReparent(
  workspaces: Workspace[],
  branchId: number,
  newParentId: number,
): { valid: boolean; reason: string } {
  const branch = getWorkspaceById(workspaces, branchId);
  const newParent = getWorkspaceById(workspaces, newParentId);
  if (!branch || !newParent) return { valid: false, reason: 'Workspace not found.' };
  if (branch.parentId === null) return { valid: false, reason: 'Cannot re-parent a Root Workspace.' };
  if (branch.id === newParent.id) return { valid: false, reason: 'Circular: Cannot set workspace as its own parent.' };

  const descendants = getDescendants(workspaces, branch.id);
  if (descendants.some((d) => d.id === newParent.id)) {
    return { valid: false, reason: 'Circular: Cannot move a branch under its own descendant.' };
  }

  if (branch.parentId === newParent.id) {
    return { valid: false, reason: 'Branch is already under this parent.' };
  }

  const siblingCollision = workspaces.some(
    (w) => w.parentId === newParent.id && w.name.toLowerCase() === branch.name.toLowerCase(),
  );
  if (siblingCollision) {
    return {
      valid: false,
      reason: `Duplicate name: "${newParent.name}" already has a child named "${branch.name}".`,
    };
  }

  if (!newParent.allowSubBranches) {
    return { valid: false, reason: `"${newParent.name}" has allow_sub_branches=False.` };
  }

  const maxSubtreeOffset = descendants.reduce(
    (max, d) => Math.max(max, d.depth - branch.depth),
    0,
  );
  const newBranchDepth = newParent.depth + 1;
  const maxDepth = getEffectiveMaxDepth(workspaces, newParent.id);
  if (maxDepth !== null && newBranchDepth + maxSubtreeOffset > maxDepth) {
    return {
      valid: false,
      reason: `Depth violation: Moving this subtree would reach depth ${newBranchDepth + maxSubtreeOffset}, exceeding max_depth=${maxDepth}.`,
    };
  }

  return { valid: true, reason: 'Re-parenting is valid.' };
}

/**
 * Section 11.4: Parent Project Roll-Up + Project-Only External Collaborators.
 */
export function getVisibleProjects(
  state: SimulatorState,
  userId: number,
  activeWsId: number | null,
  scope: 'this_only' | 'all_sub_branches' | number,
): Project[] {
  // Project-only user (Scenario 8): no workspace memberships -> return only ProjectUser projects
  const userWsMemberships = state.workspaceUsers.filter((wu) => wu.userId === userId);
  if (userWsMemberships.length === 0 || activeWsId === null) {
    const projectIds = new Set(
      state.projectUsers.filter((pu) => pu.userId === userId).map((pu) => pu.projectId),
    );
    return state.projects.filter((p) => projectIds.has(p.id));
  }

  const access = resolveWorkspaceAccess(state, userId, activeWsId);
  if (!access.allowed) return [];

  let targetIds: number[] = [];
  if (scope === 'this_only') {
    targetIds = [activeWsId];
  } else if (scope === 'all_sub_branches') {
    targetIds = getSubtreeIds(state.workspaces, activeWsId);
  } else {
    targetIds = [scope];
  }

  const visible = state.projects.filter((p) => targetIds.includes(p.workspaceId));

  // If the resolving WorkspaceUser has explicit assignedProjectIds, restrict to those projects
  const sourceMembership = access.sourceWorkspaceId
    ? state.workspaceUsers.find(
        (wu) => wu.userId === userId && wu.workspaceId === access.sourceWorkspaceId,
      )
    : undefined;
  if (
    sourceMembership?.assignedProjectIds &&
    sourceMembership.assignedProjectIds.length > 0
  ) {
    const allowedSet = new Set(sourceMembership.assignedProjectIds);
    return visible.filter((p) => allowedSet.has(p.id));
  }

  return visible;
}

export function getWorkspaceBreadcrumb(workspaces: Workspace[], wsId: number): Workspace[] {
  const ws = getWorkspaceById(workspaces, wsId);
  if (!ws) return [];
  return ws.path
    .split('.')
    .map(Number)
    .map((id) => getWorkspaceById(workspaces, id))
    .filter((w): w is Workspace => Boolean(w));
}

export function getWorkspaceDisplayLabel(workspaces: Workspace[], wsId: number): string {
  const trail = getWorkspaceBreadcrumb(workspaces, wsId);
  if (trail.length <= 1) return trail[0]?.name ?? 'Unknown';
  const parent = trail[trail.length - 2];
  const current = trail[trail.length - 1];
  return `${parent.name} › ${current.name}`;
}
