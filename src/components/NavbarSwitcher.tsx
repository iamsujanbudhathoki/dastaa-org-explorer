import { useMemo, useState } from 'react';
import { Avatar, Badge, Breadcrumb, Button, Popover, Select, Tag, Tooltip } from 'antd';
import {
  Building2,
  ChevronDown,
  ChevronRight,
  FlaskConical,
  FolderTree,
  GitBranch,
  Lock,
  RotateCcw,
  UserCheck,
} from 'lucide-react';
import {
  getAccessibleWorkspaces,
  getWorkspaceBreadcrumb,
  isEffectivelyActive,
  resolveWorkspaceAccess,
} from '../engine/hierarchyEngine';
import { SimulatorState, User, Workspace } from '../types/hierarchy';

interface NavbarSwitcherProps {
  state: SimulatorState;
  currentUser: User;
  activeWsId: number | null;
  onSelectUser: (userId: number) => void;
  onSelectWorkspace: (wsId: number) => void;
  onOpenLab: () => void;
  onReset: () => void;
}

const ROLE_COLOR: Record<string, string> = {
  OWNER: 'teal',
  MANAGER: 'blue',
  EDITOR: 'purple',
  VIEWER: 'default',
};

export default function NavbarSwitcher({
  state,
  currentUser,
  activeWsId,
  onSelectUser,
  onSelectWorkspace,
  onOpenLab,
  onReset,
}: NavbarSwitcherProps) {
  const [open, setOpen] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set([1, 2, 3, 10]));

  const accessibleWorkspaces = useMemo(
    () => getAccessibleWorkspaces(state, currentUser.id),
    [state, currentUser.id],
  );
  const accessibleIds = useMemo(
    () => new Set(accessibleWorkspaces.map((w) => w.id)),
    [accessibleWorkspaces],
  );

  // Detect if user has any hierarchical workspace (standalone users see flat UI per PRD 7.1)
  const isHierarchicalUser = useMemo(
    () =>
      accessibleWorkspaces.some(
        (ws) =>
          ws.parentId !== null ||
          accessibleWorkspaces.some((other) => other.parentId === ws.id),
      ),
    [accessibleWorkspaces],
  );

  const activeWs = state.workspaces.find((w) => w.id === activeWsId) ?? null;
  const activeAccess = activeWsId
    ? resolveWorkspaceAccess(state, currentUser.id, activeWsId)
    : null;

  const breadcrumbItems = useMemo(() => {
    if (!activeWsId) return [];
    return getWorkspaceBreadcrumb(state.workspaces, activeWsId);
  }, [state.workspaces, activeWsId]);

  const toggleExpand = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Build tree roots among accessible workspaces (nodes whose parent is null OR whose parent is NOT accessible)
  const treeRoots = useMemo(
    () =>
      accessibleWorkspaces.filter(
        (ws) => ws.parentId === null || !accessibleIds.has(ws.parentId),
      ),
    [accessibleWorkspaces, accessibleIds],
  );

  const renderTreeNode = (ws: Workspace, visualDepth: number) => {
    const children = accessibleWorkspaces.filter((c) => c.parentId === ws.id);
    const hasChildren = children.length > 0;
    const isExpanded = expandedIds.has(ws.id);
    const isSelected = ws.id === activeWsId;
    const access = resolveWorkspaceAccess(state, currentUser.id, ws.id);
    const { active } = isEffectivelyActive(state.workspaces, ws.id);

    return (
      <div key={ws.id}>
        <div
          onClick={() => {
            onSelectWorkspace(ws.id);
            setOpen(false);
          }}
          style={{ paddingLeft: `${10 + visualDepth * 18}px` }}
          className={`group flex cursor-pointer items-center justify-between rounded-md px-2.5 py-2 text-sm transition-colors ${
            isSelected
              ? 'bg-teal-50 text-teal-900 font-semibold border-l-3 border-teal-600'
              : 'hover:bg-slate-100 text-slate-700'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            {isHierarchicalUser && (
              <span
                onClick={(e) => (hasChildren ? toggleExpand(ws.id, e) : undefined)}
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded ${
                  hasChildren ? 'hover:bg-slate-200 text-slate-500' : 'text-transparent'
                }`}
              >
                {hasChildren ? (
                  isExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )
                ) : (
                  <GitBranch className="h-3 w-3 text-slate-300" />
                )}
              </span>
            )}
            <Building2 className="h-4 w-4 shrink-0 text-teal-600" />
            <span className="truncate">{ws.name}</span>
          </div>

          <div className="ml-3 flex shrink-0 items-center gap-1">
            {!active && (
              <Tag color="red" className="!m-0 !text-[10px] !leading-4">
                Inactive
              </Tag>
            )}
            {access.role && (
              <Tag color={ROLE_COLOR[access.role]} className="!m-0 !text-[10px] !leading-4">
                {access.role}
              </Tag>
            )}
          </div>
        </div>
        {hasChildren && isExpanded && (
          <div>{children.map((child) => renderTreeNode(child, visualDepth + 1))}</div>
        )}
      </div>
    );
  };

  const switcherContent = (
    <div className="w-[360px] max-h-[420px] overflow-y-auto">
      <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2 px-1">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {isHierarchicalUser ? 'Workspace Hierarchy' : 'Your Workspaces'}
        </span>
        <Tag color={isHierarchicalUser ? 'cyan' : 'default'} className="!m-0 text-[11px]">
          {isHierarchicalUser ? 'Tree Mode' : 'Standalone Mode'}
        </Tag>
      </div>
      {accessibleWorkspaces.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-500">
          <Lock className="mx-auto mb-2 h-5 w-5 text-slate-400" />
          Project-only collaborator — no workspace membership.
        </div>
      ) : (
        <div className="space-y-0.5">{treeRoots.map((root) => renderTreeNode(root, 0))}</div>
      )}
    </div>
  );

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        {/* Left: Brand + Workspace Switcher + Breadcrumb */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white shadow-sm">
              <FolderTree className="h-4 w-4" />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-tight text-slate-900">DASTAA</div>
              <div className="text-[10px] font-medium text-slate-400">Organization &amp; Access Explorer</div>
            </div>
          </div>

          <div className="h-6 w-px bg-slate-200 hidden sm:block" />

          {/* Workspace Switcher */}
          <Popover
            content={switcherContent}
            trigger="click"
            open={open}
            onOpenChange={setOpen}
            placement="bottomLeft"
          >
            <Button className="!flex !items-center !gap-2 !h-9 !px-3 !border-slate-300">
              <Building2 className="h-4 w-4 text-teal-700" />
              <span className="max-w-[180px] truncate font-medium text-slate-800">
                {activeWs ? activeWs.name : 'Project-Only Scope'}
              </span>
              {activeAccess?.role && (
                <Tag color={ROLE_COLOR[activeAccess.role]} className="!m-0 !text-[10px]">
                  {activeAccess.role}
                </Tag>
              )}
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </Button>
          </Popover>

          {/* Breadcrumb (only shown when hierarchical) */}
          {isHierarchicalUser && breadcrumbItems.length > 1 && (
            <div className="hidden lg:block">
              <Breadcrumb
                items={breadcrumbItems.map((b, idx) => {
                  const canNav = accessibleIds.has(b.id) && b.id !== activeWsId;
                  return {
                    title: (
                      <span
                        onClick={() => canNav && onSelectWorkspace(b.id)}
                        className={`text-xs ${
                          idx === breadcrumbItems.length - 1
                            ? 'font-semibold text-teal-700'
                            : canNav
                              ? 'cursor-pointer text-slate-500 hover:text-teal-700'
                              : 'text-slate-400'
                        }`}
                      >
                        {b.name}
                      </span>
                    ),
                  };
                })}
              />
            </div>
          )}
        </div>

        {/* Right: Persona Impersonator + Scenario Lab + Reset */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
            <UserCheck className="h-4 w-4 text-teal-700 shrink-0" />
            <span className="text-xs font-medium text-slate-500 hidden md:inline">Acting as:</span>
            <Select
              size="small"
              variant="borderless"
              value={currentUser.id}
              onChange={onSelectUser}
              popupMatchSelectWidth={320}
              className="min-w-[175px] font-medium"
              options={state.users.map((u) => ({
                value: u.id,
                label: (
                  <div className="flex items-center gap-2">
                    <Avatar
                      size={18}
                      style={{ backgroundColor: u.avatarColor, fontSize: 10 }}
                    >
                      {u.name[0]}
                    </Avatar>
                    <span className="truncate text-xs font-medium">{u.name}</span>
                  </div>
                ),
              }))}
              optionRender={(opt) => {
                const u = state.users.find((x) => x.id === opt.value)!;
                return (
                  <div className="flex items-center gap-2.5 py-0.5">
                    <Avatar size={24} style={{ backgroundColor: u.avatarColor, fontSize: 11 }}>
                      {u.name[0]}
                    </Avatar>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-800">{u.name}</div>
                      <div className="text-[11px] text-slate-500 truncate">{u.title}</div>
                    </div>
                  </div>
                );
              }}
            />
          </div>

          <Badge count={state.auditLogs.length} size="small" overflowCount={99}>
            <Button
              type="primary"
              ghost
              icon={<FlaskConical className="h-4 w-4" />}
              onClick={onOpenLab}
              className="!flex !items-center !gap-1.5"
            >
              <span className="hidden sm:inline">Examples &amp; Log</span>
            </Button>
          </Badge>

          <Tooltip title="Reset demo data">
            <Button
              icon={<RotateCcw className="h-4 w-4" />}
              onClick={onReset}
              aria-label="Reset simulator"
            />
          </Tooltip>
        </div>
      </div>
    </header>
  );
}
