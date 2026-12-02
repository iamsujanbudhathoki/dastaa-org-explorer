import { useMemo, useState } from 'react';
import {
  Alert,
  Avatar,
  Button,
  Card,
  Form,
  Modal,
  Select,
  Switch,
  Table,
  Tag,
  Tooltip,
  message,
} from 'antd';
import { ShieldAlert, ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react';
import {
  canManageWorkspaceUser,
  getAccessibleWorkspaces,
  getDescendants,
  getSubtreeIds,
  getWorkspaceDisplayLabel,
  isEffectivelyActive,
  resolveWorkspaceAccess,
} from '../engine/hierarchyEngine';
import {
  ProjectRoleLevel,
  RoleLevel,
  SimulatorState,
  User,
  WorkspaceUser,
} from '../types/hierarchy';

interface UsersTabProps {
  state: SimulatorState;
  currentUser: User;
  activeWsId: number | null;
  onAddWorkspaceUser: (userId: number, workspaceId: number, role: RoleLevel, includeSubtree: boolean) => void;
  onRemoveWorkspaceUser: (membershipId: number) => void;
  onChangeProjectUserRole: (projectUserId: number, newRole: ProjectRoleLevel) => void;
}

const ROLE_TAG_COLOR: Record<RoleLevel, string> = {
  OWNER: 'teal',
  MANAGER: 'blue',
  EDITOR: 'purple',
  VIEWER: 'default',
};

export default function UsersTab({
  state,
  currentUser,
  activeWsId,
  onAddWorkspaceUser,
  onRemoveWorkspaceUser,
  onChangeProjectUserRole,
}: UsersTabProps) {
  const [branchFilter, setBranchFilter] = useState<'all_subtree' | 'this_only' | number>(
    'all_subtree',
  );
  const [inviteOpen, setInviteOpen] = useState(false);
  const [form] = Form.useForm();
  const selectedTargetWsId = Form.useWatch('workspaceId', form) ?? activeWsId;
  const selectedRole = Form.useWatch('role', form) as RoleLevel | undefined;
  const selectedIncludeSubtree = Form.useWatch('includeSubtree', form) as boolean | undefined;

  const targetChildCount = useMemo(
    () => (selectedTargetWsId ? getDescendants(state.workspaces, selectedTargetWsId).length : 0),
    [state.workspaces, selectedTargetWsId],
  );

  const isProjectOnlyUser =
    state.workspaceUsers.filter((wu) => wu.userId === currentUser.id).length === 0;

  const subtreeIds = useMemo(
    () => (activeWsId ? getSubtreeIds(state.workspaces, activeWsId) : []),
    [state.workspaces, activeWsId],
  );

  const subtreeWorkspaces = useMemo(
    () => state.workspaces.filter((w) => subtreeIds.includes(w.id)),
    [state.workspaces, subtreeIds],
  );

  const filteredMemberships = useMemo(() => {
    if (!activeWsId || isProjectOnlyUser) return [];
    let targetIds: number[] = [];
    if (branchFilter === 'this_only') targetIds = [activeWsId];
    else if (branchFilter === 'all_subtree') targetIds = subtreeIds;
    else targetIds = [branchFilter];

    return state.workspaceUsers.filter((wu) => targetIds.includes(wu.workspaceId));
  }, [state.workspaceUsers, activeWsId, branchFilter, subtreeIds, isProjectOnlyUser]);

  const activeAccess = activeWsId
    ? resolveWorkspaceAccess(state, currentUser.id, activeWsId)
    : null;
  const activeState = activeWsId
    ? isEffectivelyActive(state.workspaces, activeWsId)
    : { active: false, inactiveAncestor: null };

  const canInviteAnywhere =
    Boolean(activeWsId) &&
    activeState.active &&
    (activeAccess?.role === 'OWNER' || activeAccess?.role === 'MANAGER');

  // Target workspaces the actor can invite into (own or authorized descendants)
  const invitableWorkspaces = useMemo(() => {
    if (!activeWsId) return [];
    return getAccessibleWorkspaces(state, currentUser.id).filter((w) =>
      subtreeIds.includes(w.id),
    );
  }, [state, currentUser.id, activeWsId, subtreeIds]);

  const managerAllowedOnTarget = useMemo(() => {
    if (!selectedTargetWsId) return false;
    return canManageWorkspaceUser(state, currentUser.id, selectedTargetWsId, 'MANAGER').allowed;
  }, [state, currentUser.id, selectedTargetWsId]);

  const ownerAllowedOnTarget = useMemo(() => {
    if (!selectedTargetWsId) return false;
    return canManageWorkspaceUser(state, currentUser.id, selectedTargetWsId, 'OWNER').allowed;
  }, [state, currentUser.id, selectedTargetWsId]);

  const handleInviteSubmit = async () => {
    const values = await form.validateFields();
    const check = canManageWorkspaceUser(
      state,
      currentUser.id,
      values.workspaceId,
      values.role,
    );
    if (!check.allowed) {
      message.error(check.reason);
      return;
    }
    onAddWorkspaceUser(
      values.userId,
      values.workspaceId,
      values.role,
      values.includeSubtree ?? true,
    );
    form.resetFields();
    setInviteOpen(false);
    message.success('Workspace membership assigned!');
  };

  if (isProjectOnlyUser) {
    return (
      <Alert
        type="warning"
        showIcon
        message="Workspace Users Restricted"
        description="External Project-Only collaborators cannot view or manage workspace users."
      />
    );
  }

  return (
    <div className="space-y-6">
      <Card
        size="small"
        className="!rounded-xl !border-slate-200 shadow-xs"
        title={
          <div className="flex flex-wrap items-center justify-between gap-3 py-1">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-teal-700" />
              <span className="font-semibold text-slate-800">
                Workspace Memberships ({filteredMemberships.length})
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {subtreeWorkspaces.length > 1 && (
                <Select
                  size="small"
                  value={branchFilter}
                  onChange={setBranchFilter}
                  className="min-w-[200px]"
                  options={[
                    { value: 'all_subtree', label: 'All Subtree Branches' },
                    { value: 'this_only', label: 'This Workspace Only' },
                    ...subtreeWorkspaces.map((w) => ({
                      value: w.id,
                      label: `Branch: ${w.name}`,
                    })),
                  ]}
                />
              )}
              <Tooltip
                title={
                  !activeState.active
                    ? 'Workspace is effectively inactive'
                    : !canInviteAnywhere
                      ? 'Only Owners and Managers can invite users'
                      : 'Invite / assign user to a branch'
                }
              >
                <Button
                  type="primary"
                  size="small"
                  icon={<UserPlus className="h-3.5 w-3.5" />}
                  disabled={!canInviteAnywhere}
                  onClick={() => {
                    form.setFieldsValue({
                      workspaceId: activeWsId,
                      role: 'EDITOR',
                      includeSubtree: false,
                    });
                    setInviteOpen(true);
                  }}
                  className="!flex !items-center !gap-1.5"
                >
                  Assign / Invite User
                </Button>
              </Tooltip>
            </div>
          </div>
        }
      >
        <Table<WorkspaceUser>
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={filteredMemberships}
          columns={[
            {
              title: 'User',
              key: 'user',
              render: (_, record) => {
                const u = state.users.find((x) => x.id === record.userId);
                if (!u) return null;
                return (
                  <div className="flex items-center gap-2.5">
                    <Avatar size={28} style={{ backgroundColor: u.avatarColor }}>
                      {u.name[0]}
                    </Avatar>
                    <div>
                      <div className="text-xs font-semibold text-slate-800">{u.name}</div>
                      <div className="text-[11px] text-slate-400">{u.email}</div>
                    </div>
                  </div>
                );
              },
            },
            {
              title: 'Assigned Branch',
              key: 'workspace',
              render: (_, record) => (
                <span className="text-xs font-medium text-slate-700">
                  {getWorkspaceDisplayLabel(state.workspaces, record.workspaceId)}
                </span>
              ),
            },
            {
              title: 'Role',
              dataIndex: 'role',
              key: 'role',
              render: (role: RoleLevel) => (
                <Tag color={ROLE_TAG_COLOR[role]} className="!m-0">
                  {role}
                </Tag>
              ),
            },
            {
              title: 'Access Scope',
              dataIndex: 'includeSubtree',
              key: 'includeSubtree',
              render: (inc: boolean) => (
                <span className="text-xs text-slate-600">
                  {inc ? 'Includes sub-branches' : 'This branch only'}
                </span>
              ),
            },
            {
              title: 'Actions',
              key: 'action',
              align: 'right',
              render: (_, record) => {
                const check = canManageWorkspaceUser(
                  state,
                  currentUser.id,
                  record.workspaceId,
                  record.role,
                  record,
                );
                return (
                  <Tooltip title={check.reason}>
                    <Button
                      size="small"
                      type="text"
                      danger
                      disabled={!check.allowed}
                      icon={
                        check.allowed ? (
                          <Trash2 className="h-3.5 w-3.5" />
                        ) : (
                          <ShieldAlert className="h-3.5 w-3.5" />
                        )
                      }
                      onClick={() => onRemoveWorkspaceUser(record.id)}
                    >
                      Remove
                    </Button>
                  </Tooltip>
                );
              },
            },
          ]}
        />
      </Card>

      {/* Project-Level Collaborators (Section 11.3.3) */}
      <Card
        size="small"
        className="!rounded-xl !border-slate-200 shadow-xs"
        title={
          <div className="flex items-center gap-2 py-1">
            <ShieldCheck className="h-4 w-4 text-teal-700" />
            <span className="font-semibold text-slate-800">
              Project-Level Collaborators (Independent of WorkspaceUser)
            </span>
          </div>
        }
      >
        <Table
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={state.projectUsers}
          columns={[
            {
              title: 'Collaborator',
              key: 'user',
              render: (_, r) => {
                const u = state.users.find((x) => x.id === r.userId);
                return <span className="text-xs font-medium">{u?.name}</span>;
              },
            },
            {
              title: 'Project',
              key: 'project',
              render: (_, r) => {
                const p = state.projects.find((x) => x.id === r.projectId);
                return <span className="text-xs text-slate-600">{p?.name}</span>;
              },
            },
            {
              title: 'Project Role',
              key: 'role',
              render: (_, r) => (
                <Select
                  size="small"
                  value={r.role}
                  className="w-[180px]"
                  onChange={(val) => onChangeProjectUserRole(r.id, val)}
                  options={[
                    {
                      value: 'PROJECT_MANAGER',
                      label: 'Project Manager',
                      disabled: activeAccess?.role !== 'OWNER',
                    },
                    { value: 'PROJECT_EDITOR', label: 'Project Editor' },
                    { value: 'PROJECT_VIEWER', label: 'Project Viewer' },
                  ]}
                />
              ),
            },
          ]}
        />
      </Card>

      {/* Invite User Modal */}
      <Modal
        title="Assign / Invite User to Workspace Branch"
        open={inviteOpen}
        onOk={handleInviteSubmit}
        onCancel={() => setInviteOpen(false)}
        okText="Assign Membership"
      >
        <Form form={form} layout="vertical" className="mt-3">
          <Form.Item
            name="userId"
            label="Select User"
            rules={[{ required: true, message: 'Select a user' }]}
          >
            <Select
              placeholder="Choose user"
              options={state.users.map((u) => ({
                value: u.id,
                label: `${u.name} (${u.email})`,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="workspaceId"
            label="Target Workspace Branch"
            rules={[{ required: true }]}
          >
            <Select
              options={invitableWorkspaces.map((w) => ({
                value: w.id,
                label: `${w.name} (depth ${w.depth})`,
              }))}
            />
          </Form.Item>

          <Form.Item name="role" label="Role" rules={[{ required: true }]}>
            <Select
              onChange={(role: RoleLevel) => {
                form.setFieldValue('includeSubtree', role === 'OWNER' || role === 'MANAGER');
              }}
              options={[
                {
                  value: 'OWNER',
                  label: 'Owner (Root/Owner only)',
                  disabled: !ownerAllowedOnTarget,
                },
                {
                  value: 'MANAGER',
                  label: managerAllowedOnTarget
                    ? 'Manager (Allowed on child branch)'
                    : 'Manager (Blocked: Peer Manager Protection)',
                  disabled: !managerAllowedOnTarget,
                },
                { value: 'EDITOR', label: 'Editor' },
                { value: 'VIEWER', label: 'Viewer' },
              ]}
            />
          </Form.Item>

          <Form.Item
            name="includeSubtree"
            label="Extend Access to Sub-Branches"
            valuePropName="checked"
            extra="Defaults to OFF for Editor/Viewer to prevent accidental org-wide exposure."
          >
            <Switch checkedChildren="True" unCheckedChildren="False" />
          </Form.Item>

          {selectedIncludeSubtree &&
            (selectedRole === 'EDITOR' || selectedRole === 'VIEWER') &&
            targetChildCount > 0 && (
              <Alert
                type="warning"
                showIcon
                message={`Subtree Scope Warning: This ${selectedRole} will also gain access to all ${targetChildCount} sub-branch(es) underneath.`}
              />
            )}
        </Form>
      </Modal>
    </div>
  );
}
