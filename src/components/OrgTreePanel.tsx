import { useState } from 'react';
import { Segmented, Tooltip } from 'antd';
import {
  Building2,
  Eye,
  GitBranch,
  Lock,
  PowerOff,
  ShieldCheck,
} from 'lucide-react';
import {
  getRootWorkspace,
  isEffectivelyActive,
  resolveWorkspaceAccess,
} from '../engine/hierarchyEngine';
import { SimulatorState, User, Workspace } from '../types/hierarchy';

interface OrgTreePanelProps {
  state: SimulatorState;
  currentUser: User;
  activeWsId: number | null;
  onSelectWorkspace: (wsId: number) => void;
}

export default function OrgTreePanel({
  state,
  currentUser,
  activeWsId,
  onSelectWorkspace,
}: OrgTreePanelProps) {
  // 'xray' shows locked/isolated branches so the user can SEE isolation in action;
  // 'real' hides unauthorized branches just like the real DASTAA UI.
  const [viewMode, setViewMode] = useState<'xray' | 'real'>('xray');

  const roots = state.workspaces.filter((w) => w.parentId === null);

  const renderNode = (ws: Workspace, depth: number) => {
    const children = state.workspaces.filter((w) => w.parentId === ws.id);
    const access = resolveWorkspaceAccess(state, currentUser.id, ws.id);
    const { active } = isEffectivelyActive(state.workspaces, ws.id);
    const root = getRootWorkspace(state.workspaces, ws.id);
    const levelLabel = root?.levelLabels?.[ws.depth];
    const isSelected = ws.id === activeWsId;

    // In "Real UI" mode, hide nodes the user cannot access (unless an ancestor/descendant is needed)
    const hasAccessibleDescendant = state.workspaces.some(
      (other) =>
        other.path.startsWith(`${ws.path}.`) &&
        resolveWorkspaceAccess(state, currentUser.id, other.id).allowed,
    );
    if (viewMode === 'real' && !access.allowed && !hasAccessibleDescendant) {
      return null;
    }

    return (
      <div key={ws.id} className="select-none">
        <Tooltip
          placement="right"
          title={
            access.allowed
              ? `${access.reason}${levelLabel ? ` • Level: ${levelLabel}` : ''}`
              : `Blocked (403): ${access.reason}`
          }
        >
          <div
            onClick={() => onSelectWorkspace(ws.id)}
            style={{ marginLeft: `${depth * 14}px` }}
            className={`mb-1 flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-all ${
              isSelected
                ? 'border-teal-600 bg-teal-50/90 shadow-xs'
                : access.allowed
                  ? 'border-transparent bg-white hover:border-slate-200 hover:bg-slate-50'
                  : 'border-transparent bg-slate-50/60 text-slate-400 hover:bg-rose-50/40'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2">
              {!active ? (
                <PowerOff className="h-3.5 w-3.5 shrink-0 text-rose-500" />
              ) : access.allowed ? (
                depth === 0 ? (
                  <Building2 className="h-3.5 w-3.5 shrink-0 text-teal-700" />
                ) : (
                  <GitBranch className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                )
              ) : (
                <Lock className="h-3.5 w-3.5 shrink-0 text-slate-300" />
              )}

              <span
                className={`truncate font-medium ${
                  isSelected
                    ? 'text-teal-950 font-semibold'
                    : access.allowed
                      ? 'text-slate-700'
                      : 'text-slate-400'
                }`}
              >
                {ws.name}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {!active && (
                <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-rose-600">
                  Inactive
                </span>
              )}
              {access.allowed && access.role && (
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-medium capitalize ${
                    isSelected
                      ? 'bg-teal-100 text-teal-800'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {access.role.toLowerCase()}
                </span>
              )}
            </div>
          </div>
        </Tooltip>

        {children.length > 0 && (
          <div className="border-l border-slate-200 ml-2.5 pl-1">
            {children.map((c) => renderNode(c, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="m-0 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Workspaces
        </h2>
        <Segmented
          size="small"
          value={viewMode}
          onChange={(v) => setViewMode(v as 'xray' | 'real')}
          options={[
            {
              value: 'xray',
              label: (
                <Tooltip title="Show all branches including locked ones">
                  <span className="flex items-center gap-1 text-[11px]">
                    <ShieldCheck className="h-3 w-3" /> All
                  </span>
                </Tooltip>
              ),
            },
            {
              value: 'real',
              label: (
                <Tooltip title="Hide unauthorized branches (Production view)">
                  <span className="flex items-center gap-1 text-[11px]">
                    <Eye className="h-3 w-3" /> Allowed
                  </span>
                </Tooltip>
              ),
            },
          ]}
        />
      </div>

      <div className="space-y-1">{roots.map((r) => renderNode(r, 0))}</div>
    </aside>
  );
}
