import { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Switch,
  Tag,
  Tooltip,
  Tree,
  message,
} from 'antd';
import type { TreeDataNode } from 'antd';
import {
  ArrowRightLeft,
  Crown,
  GitBranch,
  Lock,
  Plus,
  Power,
  Settings2,
} from 'lucide-react';
import {
  canCreateBranch,
  getEffectiveMaxDepth,
  getRootWorkspace,
  getSubtreeIds,
  isEffectivelyActive,
  isModuleEffectivelyEnabled,
  resolveWorkspaceAccess,
  validateReparent,
} from '../engine/hierarchyEngine';
import { ModuleKey, SimulatorState, User, Workspace } from '../types/hierarchy';

interface HierarchySettingsTabProps {
  state: SimulatorState;
  currentUser: User;
  activeWsId: number | null;
  onSelectWorkspace: (wsId: number) => void;
  onCreateBranch: (parentId: number, name: string, initialManagerUserId?: number) => void;
  onUpdateGovernance: (
    wsId: number,
    patch: { maxDepth?: number | null; allowSubBranches?: boolean },
  ) => void;
  onToggleActive: (wsId: number) => void;
  onToggleModule: (wsId: number, moduleKey: ModuleKey) => void;
  onReparent: (branchId: number, newParentId: number) => void;
  onTransferOwnership: (newOwnerUserId: number) => void;
}

const MODULE_LABELS: Record<ModuleKey, string> = {
  CORE: 'Core Platform',
  DATA: 'Data Management',
  MAP: 'GIS Maps',
  ASSESSMENT: 'Assessments',
  WEATHER: 'Weather',
  RISK_COMM: 'Risk Communication',
};

export default function HierarchySettingsTab({
  state,
  currentUser,
  activeWsId,
  onSelectWorkspace,
  onCreateBranch,
  onUpdateGovernance,
  onToggleActive,
  onToggleModule,
  onReparent,
  onTransferOwnership,
}: HierarchySettingsTabProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [reparentOpen, setReparentOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [createForm] = Form.useForm();
  const [reparentTargetId, setReparentTargetId] = useState<number | null>(null);
  const [newOwnerId, setNewOwnerId] = useState<number | null>(null);

  const activeWs = state.workspaces.find((w) => w.id === activeWsId) ?? null;
  const rootWs = activeWsId ? getRootWorkspace(state.workspaces, activeWsId) : undefined;
  const activeAccess = activeWsId
    ? resolveWorkspaceAccess(state, currentUser.id, activeWsId)
    : null;
  const activeState = activeWsId
    ? isEffectivelyActive(state.workspaces, activeWsId)
    : { active: false, inactiveAncestor: null };

  const branchCheck = activeWsId
    ? canCreateBranch(state, currentUser.id, activeWsId)
    : { allowed: false, reason: 'No active workspace' };

  const effectiveMaxDepth = activeWsId
    ? getEffectiveMaxDepth(state.workspaces, activeWsId)
    : null;

  const isOwner = activeAccess?.role === 'OWNER';
  const isRootOwner = isOwner && activeWs?.depth === 0 && activeWs?.parentId === null;

  // Build AntD TreeData for the active workspace subtree
  const treeData: TreeDataNode[] = useMemo(() => {
    if (!activeWs) return [];
    const buildNode = (ws: Workspace): TreeDataNode => {
      const children = state.workspaces.filter((w) => w.parentId === ws.id);
      const { active } = isEffectivelyActive(state.workspaces, ws.id);
      const labelName = rootWs?.levelLabels?.[ws.depth] ?? `Level ${ws.depth}`;
      return {
        key: String(ws.id),
        title: (
          <div className="flex flex-wrap items-center gap-2 py-0.5">
            <span className="font-medium text-slate-800">{ws.name}</span>
            <Tag color="default" className="!m-0 !text-[10px]">
              {labelName} (d={ws.depth})
            </Tag>
            {!ws.allowSubBranches && (
              <Tag color="orange" className="!m-0 !text-[10px]">
                Sub-branches frozen
              </Tag>
            )}
            {!active && (
              <Tag color="red" className="!m-0 !text-[10px]">
                {ws.isActive ? 'Inactive (Ancestor)' : 'Deactivated'}
              </Tag>
            )}
          </div>
        ),
        children: children.map(buildNode),
      };
    };
    return [buildNode(activeWs)];
  }, [activeWs, state.workspaces, rootWs]);

  const subtreeIds = useMemo(
    () => (activeWsId ? getSubtreeIds(state.workspaces, activeWsId) : []),
    [state.workspaces, activeWsId],
  );

  const reparentValidation = useMemo(() => {
    if (!activeWsId || !reparentTargetId) return null;
    return validateReparent(state.workspaces, activeWsId, reparentTargetId);
  }, [state.workspaces, activeWsId, reparentTargetId]);

  if (!activeWs) {
    return (
      <Alert
        type="info"
        showIcon
        message="Hierarchy Settings Unavailable"
        description="Select a workspace to inspect its hierarchy tree and governance settings."
      />
    );
  }

  const handleCreateBranch = async () => {
    const values = await createForm.validateFields();
    onCreateBranch(activeWs.id, values.name, values.initialManagerUserId);
    createForm.resetFields();
    setCreateOpen(false);
    message.success(`Created child branch "${values.name}" under ${activeWs.name}`);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Subtree Explorer */}
      <Card
        size="small"
        className="lg:col-span-7 !rounded-xl !border-slate-200 shadow-xs"
        title={
          <div className="flex items-center justify-between py-1">
            <div className="flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-teal-700" />
              <span className="font-semibold text-slate-800">
                Subtree Explorer (path: {activeWs.path})
              </span>
            </div>
            <Tooltip title={branchCheck.reason}>
              <Button
                type="primary"
                size="small"
                icon={<Plus className="h-3.5 w-3.5" />}
                disabled={!branchCheck.allowed}
                onClick={() => setCreateOpen(true)}
                className="!flex !items-center !gap-1"
              >
                Create Child Branch
              </Button>
            </Tooltip>
          </div>
        }
      >
        {!branchCheck.allowed && (
          <Alert
            type="warning"
            showIcon
            className="!mb-3"
            message="Branch Creation Restricted"
            description={branchCheck.reason}
          />
        )}

        <Tree
          showLine
          defaultExpandAll
          treeData={treeData}
          selectedKeys={[String(activeWs.id)]}
          onSelect={(keys) => {
            if (keys.length > 0) onSelectWorkspace(Number(keys[0]));
          }}
        />
      </Card>

      {/* Right: Governance, Licensing & Lifecycle */}
      <div className="space-y-4 lg:col-span-5">
        <Card
          size="small"
          className="!rounded-xl !border-slate-200 shadow-xs"
          title={
            <div className="flex items-center gap-2 py-1">
              <Settings2 className="h-4 w-4 text-teal-700" />
              <span className="font-semibold text-slate-800">
                Hierarchy Governance & Lifecycle
              </span>
            </div>
          }
        >
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-slate-700">Allow Sub-Branches</div>
                <div className="text-slate-400">Controls direct child creation (REQ-07)</div>
              </div>
              <Switch
                checked={activeWs.allowSubBranches}
                disabled={!isOwner || !activeState.active}
                onChange={(checked) =>
                  onUpdateGovernance(activeWs.id, { allowSubBranches: checked })
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-slate-700">
                  Max Hierarchy Depth {effectiveMaxDepth !== null ? `(Effective: ${effectiveMaxDepth})` : ''}
                </div>
                <div className="text-slate-400">Lowering preserves existing deeper branches</div>
              </div>
              <InputNumber
                size="small"
                min={0}
                max={10}
                placeholder="Unlimited"
                value={activeWs.maxDepth}
                disabled={!isOwner || !activeState.active}
                onChange={(val) => onUpdateGovernance(activeWs.id, { maxDepth: val })}
              />
            </div>

            <div className="border-t border-slate-100 pt-3 flex flex-wrap gap-2">
              <Tooltip
                title={
                  !isOwner
                    ? 'Only Owners can deactivate/reactivate branches'
                    : 'Toggle workspace isActive (cascades read-only to descendants without overwriting their flags)'
                }
              >
                <Button
                  size="small"
                  danger={activeWs.isActive}
                  type={activeWs.isActive ? 'default' : 'primary'}
                  disabled={!isOwner}
                  icon={<Power className="h-3.5 w-3.5" />}
                  onClick={() => onToggleActive(activeWs.id)}
                  className="!flex !items-center !gap-1.5"
                >
                  {activeWs.isActive ? 'Deactivate Branch' : 'Reactivate Branch'}
                </Button>
              </Tooltip>

              {activeWs.parentId !== null && (
                <Button
                  size="small"
                  disabled={!isOwner || !activeState.active}
                  icon={<ArrowRightLeft className="h-3.5 w-3.5" />}
                  onClick={() => {
                    setReparentTargetId(null);
                    setReparentOpen(true);
                  }}
                  className="!flex !items-center !gap-1.5"
                >
                  Re-parent Branch
                </Button>
              )}

              <Tooltip
                title={
                  isRootOwner
                    ? 'Transfer root ownership to another user'
                    : 'Only the Root Owner at the top-level organization can transfer ownership'
                }
              >
                <Button
                  size="small"
                  disabled={!isRootOwner || !activeState.active}
                  icon={<Crown className="h-3.5 w-3.5" />}
                  onClick={() => setTransferOpen(true)}
                  className="!flex !items-center !gap-1.5"
                >
                  Transfer Root Ownership
                </Button>
              </Tooltip>
            </div>
          </div>
        </Card>

        {/* Module Licensing (Section 11.11) */}
        <Card
          size="small"
          className="!rounded-xl !border-slate-200 shadow-xs"
          title={
            <div className="flex items-center gap-2 py-1">
              <Lock className="h-4 w-4 text-teal-700" />
              <span className="font-semibold text-slate-800">
                Module Licensing (Root-Enforced)
              </span>
            </div>
          }
        >
          <div className="space-y-2.5 text-xs">
            {(Object.keys(MODULE_LABELS) as ModuleKey[]).map((key) => {
              const modState = isModuleEffectivelyEnabled(state.workspaces, activeWs.id, key);
              return (
                <div key={key} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-700">{MODULE_LABELS[key]}</span>
                    {modState.lockedByRoot && (
                      <Tag color="red" className="!m-0 !text-[10px]">
                        Disabled by Root
                      </Tag>
                    )}
                  </div>
                  <Switch
                    size="small"
                    checked={modState.enabled}
                    disabled={!isOwner || modState.lockedByRoot || !activeState.active}
                    onChange={() => onToggleModule(activeWs.id, key)}
                  />
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Create Child Modal */}
      <Modal
        title={`Create Child Branch under ${activeWs.name}`}
        open={createOpen}
        onOk={handleCreateBranch}
        onCancel={() => setCreateOpen(false)}
        okText="Create Branch"
      >
        <Form form={createForm} layout="vertical" className="mt-3">
          <Form.Item
            name="name"
            label="Custom Branch Name"
            rules={[{ required: true, message: 'Enter branch name' }]}
          >
            <Input placeholder="e.g., Ward 3" />
          </Form.Item>
          <Form.Item
            name="initialManagerUserId"
            label="Optional Initial Branch Manager"
            extra="Only Manager is assignable here (Viewers/Editors are invited in the Users tab)."
          >
            <Select
              allowClear
              placeholder="Skip or select a Branch Manager"
              options={state.users.map((u) => ({
                value: u.id,
                label: `${u.name} (${u.email})`,
              }))}
            />
          </Form.Item>
          <div className="text-xs text-slate-500">
            New depth will be <strong>{activeWs.depth + 1}</strong> (Level:{' '}
            <strong>
              {rootWs?.levelLabels?.[activeWs.depth + 1] ?? `Level ${activeWs.depth + 1}`}
            </strong>
            ).
          </div>
        </Form>
      </Modal>

      {/* Re-parent Modal */}
      <Modal
        title={`Re-parent "${activeWs.name}"`}
        open={reparentOpen}
        onOk={() => {
          if (reparentTargetId && reparentValidation?.valid) {
            onReparent(activeWs.id, reparentTargetId);
            setReparentOpen(false);
            message.success('Branch re-parented and all descendant paths updated atomically!');
          }
        }}
        okButtonProps={{ disabled: !reparentValidation?.valid }}
        onCancel={() => setReparentOpen(false)}
        okText="Move Branch"
      >
        <div className="space-y-3 mt-3">
          <div className="text-xs text-slate-500">
            Select a new parent workspace. Circular moves, duplicate sibling names, and max-depth
            violations are blocked in real time.
          </div>
          <Select
            className="w-full"
            placeholder="Choose destination parent"
            value={reparentTargetId}
            onChange={setReparentTargetId}
            options={state.workspaces
              .filter((w) => w.id !== activeWs.id)
              .map((w) => ({
                value: w.id,
                label: `${w.name} (depth=${w.depth}${subtreeIds.includes(w.id) ? ' • Descendant' : ''})`,
              }))}
          />
          {reparentValidation && (
            <Alert
              type={reparentValidation.valid ? 'success' : 'error'}
              showIcon
              message={reparentValidation.reason}
            />
          )}
        </div>
      </Modal>

      {/* Root Ownership Transfer Modal */}
      <Modal
        title={`Transfer Root Ownership (${activeWs.name})`}
        open={transferOpen}
        onOk={() => {
          if (newOwnerId) {
            onTransferOwnership(newOwnerId);
            setTransferOpen(false);
            message.success('Root ownership transferred atomically!');
          }
        }}
        okButtonProps={{ disabled: !newOwnerId }}
        onCancel={() => setTransferOpen(false)}
        okText="Confirm Transfer"
      >
        <div className="space-y-3 mt-3">
          <Alert
            type="warning"
            showIcon
            message="Atomic Root Ownership Transfer (Section 11.13)"
            description="Transfers Root Owner privileges while preserving all child branches, paths, and projects."
          />
          <Select
            className="w-full"
            placeholder="Select new Root Owner"
            value={newOwnerId}
            onChange={setNewOwnerId}
            options={state.users
              .filter((u) => u.id !== currentUser.id)
              .map((u) => ({
                value: u.id,
                label: `${u.name} (${u.email})`,
              }))}
          />
        </div>
      </Modal>
    </div>
  );
}
