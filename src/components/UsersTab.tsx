import { useMemo, useState } from 'react';
import {
  Alert,
  Avatar,
  Button,
  Card,
  Checkbox,
  Form,
  Modal,
  Select,
  Switch,
  Table,
  Tag,
  Tooltip,
  message,
} from 'antd';
import { Check, ShieldAlert, ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react';
import { DASHBOARD_TYPES } from '../data/dashboardTypes';
import {
  GRANULAR_PERMISSIONS,
  getDefaultPermissionsForRole,
} from '../data/permissions';
import {
  canManageWorkspaceUser,
  getDescendants,
  getSubtreeIds,
  isEffectivelyActive,
  resolveWorkspaceAccess,
} from '../engine/hierarchyEngine';
import {
  DashboardType,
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
  onAddWorkspaceUser: (
    userId: number,
    workspaceId: number,
    role: RoleLevel,
    includeSubtree: boolean,
    dashboardType?: DashboardType,
  ) => void;
  onInviteWorkspaceEmails: (
    emails: string[],
    workspaceId: number,
    role: RoleLevel,
    includeSubtree: boolean,
    dashboardType: DashboardType,
    permissions?: string[],
    assignedProjectIds?: number[],
  ) => void;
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
  onInviteWorkspaceEmails,
  onRemoveWorkspaceUser,
  onChangeProjectUserRole,
}: UsersTabProps) {
  const [inviteOpen, setInviteOpen] = useState(false);
  const [form] = Form.useForm();
  const selectedRole = Form.useWatch('role', form) as RoleLevel | undefined;
  const selectedIncludeSubtree = Form.useWatch('includeSubtree', form) as boolean | undefined;
  const selectedTargetWsId = (Form.useWatch('workspaceId', form) as number | undefined) ?? activeWsId;
  const selectedDashboardType =
    (Form.useWatch('dashboardType', form) as DashboardType | undefined) ?? 'default';

  const activeWs = useMemo(
    () => state.workspaces.find((w) => w.id === activeWsId) ?? null,
    [state.workspaces, activeWsId],
  );

  const childBranchCount = useMemo(
    () => (activeWsId ? getDescendants(state.workspaces, activeWsId).length : 0),
    [state.workspaces, activeWsId],
  );

  const isProjectOnlyUser =
    state.workspaceUsers.filter((wu) => wu.userId === currentUser.id).length === 0;

  // Strictly members of the currently selected workspace
  const directMemberships = useMemo(() => {
    if (!activeWsId || isProjectOnlyUser) return [];
    return state.workspaceUsers.filter((wu) => wu.workspaceId === activeWsId);
  }, [state.workspaceUsers, activeWsId, isProjectOnlyUser]);

  const activeAccess = activeWsId
    ? resolveWorkspaceAccess(state, currentUser.id, activeWsId)
    : null;
  const activeState = activeWsId
    ? isEffectivelyActive(state.workspaces, activeWsId)
    : { active: false, inactiveAncestor: null };

  const canInviteHere =
    Boolean(activeWsId) &&
    activeState.active &&
    (activeAccess?.role === 'OWNER' || activeAccess?.role === 'MANAGER');

  const invitableWorkspaces = useMemo(() => {
    return state.workspaces.filter((ws) => {
      const wsActive = isEffectivelyActive(state.workspaces, ws.id).active;
      if (!wsActive) return false;
      const access = resolveWorkspaceAccess(state, currentUser.id, ws.id);
      return access.role === 'OWNER' || access.role === 'MANAGER';
    });
  }, [state, currentUser.id]);

  const targetChildBranchCount = useMemo(
    () => (selectedTargetWsId ? getDescendants(state.workspaces, selectedTargetWsId).length : 0),
    [state.workspaces, selectedTargetWsId],
  );

  // Only projects within the selected workspace (or its subtree when includeSubtree is on)
  const availableProjectsForTarget = useMemo(() => {
    if (!selectedTargetWsId) return [];
    const allowedWsIds = selectedIncludeSubtree
      ? getSubtreeIds(state.workspaces, selectedTargetWsId)
      : [selectedTargetWsId];
    return state.projects.filter((p) => allowedWsIds.includes(p.workspaceId));
  }, [state.workspaces, state.projects, selectedTargetWsId, selectedIncludeSubtree]);

  const selectedPermissions = (Form.useWatch('permissions', form) as string[] | undefined) ?? [];

  const managerAllowedHere = useMemo(() => {
    if (!selectedTargetWsId) return false;
    return canManageWorkspaceUser(state, currentUser.id, selectedTargetWsId, 'MANAGER').allowed;
  }, [state, currentUser.id, selectedTargetWsId]);

  const ownerAllowedHere = useMemo(() => {
    if (!selectedTargetWsId) return false;
    return canManageWorkspaceUser(state, currentUser.id, selectedTargetWsId, 'OWNER').allowed;
  }, [state, currentUser.id, selectedTargetWsId]);

  const handleInviteSubmit = async () => {
    const values = await form.validateFields();
    const targetWsId = values.workspaceId ?? activeWsId;
    if (!targetWsId) return;
    const check = canManageWorkspaceUser(state, currentUser.id, targetWsId, values.role);
    if (!check.allowed) {
      message.error(check.reason);
      return;
    }
    const defaultSubtree = values.role === 'OWNER' || values.role === 'MANAGER';
    const targetWs = state.workspaces.find((w) => w.id === targetWsId);
    onInviteWorkspaceEmails(
      values.emails,
      targetWsId,
      values.role,
      values.includeSubtree ?? defaultSubtree,
      values.dashboardType ?? 'default',
      values.permissions ?? getDefaultPermissionsForRole(values.role),
      values.assignedProjectIds ?? [],
    );
    form.resetFields();
    setInviteOpen(false);
    message.success(`Sent invitation to ${targetWs?.name ?? 'workspace'}`);
  };

  if (isProjectOnlyUser) {
    return (
      <Alert
        type="warning"
        showIcon
        message="Members Restricted"
        description="External project collaborators cannot view or manage workspace members."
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
                {activeWs?.name} Members ({directMemberships.length})
              </span>
            </div>
            <Tooltip
              title={
                !activeState.active
                  ? 'Workspace is effectively inactive'
                  : !canInviteHere
                    ? 'Only Owners and Managers can invite members'
                    : `Invite a member to ${activeWs?.name}`
              }
            >
              <Button
                type="primary"
                size="small"
                icon={<UserPlus className="h-3.5 w-3.5" />}
                disabled={!canInviteHere}
                onClick={() => {
                  form.setFieldsValue({
                    emails: [],
                    workspaceId: activeWsId ?? invitableWorkspaces[0]?.id,
                    role: 'EDITOR',
                    includeSubtree: false,
                    dashboardType: 'default',
                    permissions: getDefaultPermissionsForRole('EDITOR'),
                    assignedProjectIds: [],
                  });
                  setInviteOpen(true);
                }}
                className="!flex !items-center !gap-1.5"
              >
                Invite Member
              </Button>
            </Tooltip>
          </div>
        }
      >
        <Table<WorkspaceUser>
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={directMemberships}
          columns={[
            {
              title: 'Member',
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
              title: 'Role',
              dataIndex: 'role',
              key: 'role',
              render: (role: RoleLevel, record: WorkspaceUser) => {
                const dash = DASHBOARD_TYPES.find((d) => d.id === record.dashboardType);
                return (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Tag color={ROLE_TAG_COLOR[role]} className="!m-0">
                      {role}
                    </Tag>
                    {dash && (
                      <Tag className="!m-0 !border-slate-200 !bg-slate-50 !text-slate-600">
                        {dash.name}
                      </Tag>
                    )}
                    {record.permissions && record.permissions.length > 0 && (
                      <Tag className="!m-0 !border-slate-200 !bg-slate-50 !text-slate-600">
                        {record.permissions.length} perms
                      </Tag>
                    )}
                    {record.assignedProjectIds && record.assignedProjectIds.length > 0 && (
                      <Tag color="cyan" className="!m-0">
                        {record.assignedProjectIds.length} project(s)
                      </Tag>
                    )}
                    {!record.includeSubtree && childBranchCount > 0 && (
                      <span className="text-[11px] text-slate-400">This workspace only</span>
                    )}
                  </div>
                );
              },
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

      {/* Project-Level Collaborators */}
      <Card
        size="small"
        className="!rounded-xl !border-slate-200 shadow-xs"
        title={
          <div className="flex items-center gap-2 py-1">
            <ShieldCheck className="h-4 w-4 text-teal-700" />
            <span className="font-semibold text-slate-800">
              External Project Collaborators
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

      {/* Invite Users Modal */}
      <Modal
        title={<span className="text-lg font-semibold text-slate-900">Invite Users</span>}
        open={inviteOpen}
        onCancel={() => setInviteOpen(false)}
        footer={null}
        width={640}
      >
        <Form form={form} layout="vertical" className="mt-4">
          <Form.Item
            name="emails"
            label={<span className="font-medium text-slate-800">Email Address</span>}
            rules={[
              { required: true, message: 'Enter at least one email address' },
              {
                validator: (_, value: string[] = []) => {
                  const invalid = value.filter(
                    (e) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim()),
                  );
                  if (invalid.length > 0) {
                    return Promise.reject(
                      new Error(`Invalid email: ${invalid.join(', ')}`),
                    );
                  }
                  return Promise.resolve();
                },
              },
            ]}
          >
            <Select
              mode="tags"
              tokenSeparators={[',', ' ']}
              placeholder="Enter email and press enter to add more ..."
              options={state.users.map((u) => ({
                value: u.email,
                label: `${u.name} (${u.email})`,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="workspaceId"
            label={<span className="font-medium text-slate-800">Invite to Workspace</span>}
            rules={[{ required: true, message: 'Select a workspace' }]}
          >
            <Select
              placeholder="Choose workspace"
              onChange={() => {
                form.setFieldValue('assignedProjectIds', []);
              }}
              options={invitableWorkspaces.map((ws) => ({
                value: ws.id,
                label: `${'— '.repeat(ws.depth)}${ws.name}`,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="role"
            label={<span className="font-medium text-slate-800">Assign Role</span>}
            rules={[{ required: true, message: 'Choose role' }]}
          >
            <Select
              placeholder="Choose role"
              onChange={(role: RoleLevel) => {
                form.setFieldValue('includeSubtree', role === 'OWNER' || role === 'MANAGER');
                form.setFieldValue('permissions', getDefaultPermissionsForRole(role));
              }}
              options={[
                {
                  value: 'OWNER',
                  label: 'Owner',
                  disabled: !ownerAllowedHere,
                },
                {
                  value: 'MANAGER',
                  label: managerAllowedHere
                    ? 'Manager'
                    : 'Manager (Peer Manager protection)',
                  disabled: !managerAllowedHere,
                },
                { value: 'EDITOR', label: 'Editor' },
                { value: 'VIEWER', label: 'Viewer' },
              ]}
            />
          </Form.Item>

          {targetChildBranchCount > 0 && (
            <>
              <Form.Item
                name="includeSubtree"
                label="Also grant access to sub-branches"
                valuePropName="checked"
              >
                <Switch
                  checkedChildren="Yes"
                  unCheckedChildren="No"
                  onChange={() => {
                    form.setFieldValue('assignedProjectIds', []);
                  }}
                />
              </Form.Item>

              {selectedIncludeSubtree &&
                (selectedRole === 'EDITOR' || selectedRole === 'VIEWER') && (
                  <Alert
                    type="warning"
                    showIcon
                    className="mb-4"
                    message={`This ${selectedRole.toLowerCase()} will also have access to ${targetChildBranchCount} sub-branch(es).`}
                  />
                )}
            </>
          )}

          {/* Granular Permissions (Checkboxes) */}
          <Form.Item
            name="permissions"
            label={
              <div className="flex w-full items-center justify-between gap-2">
                <span className="font-medium text-slate-800">
                  Permissions ({selectedPermissions.length}/{GRANULAR_PERMISSIONS.length})
                </span>
                <span className="flex items-center gap-2 text-xs font-normal">
                  <button
                    type="button"
                    className="cursor-pointer text-teal-700 hover:underline"
                    onClick={() =>
                      form.setFieldValue(
                        'permissions',
                        GRANULAR_PERMISSIONS.map((p) => p.code),
                      )
                    }
                  >
                    Select All
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    className="cursor-pointer text-slate-500 hover:underline"
                    onClick={() => form.setFieldValue('permissions', [])}
                  >
                    Clear
                  </button>
                </span>
              </div>
            }
            rules={[
              {
                validator: (_, val: string[] = []) =>
                  val.length > 0
                    ? Promise.resolve()
                    : Promise.reject(new Error('Select at least one permission')),
              },
            ]}
          >
            <Checkbox.Group className="w-full">
              <div className="grid w-full grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-3">
                {GRANULAR_PERMISSIONS.map((perm) => (
                  <Checkbox key={perm.code} value={perm.code} className="!m-0 !text-xs">
                    <span className="text-slate-700">{perm.label}</span>
                  </Checkbox>
                ))}
              </div>
            </Checkbox.Group>
          </Form.Item>

          {/* Assign Specific Projects (Scoped to selected workspace / subtree) */}
          <Form.Item
            name="assignedProjectIds"
            label={<span className="font-medium text-slate-800">Assign Projects</span>}
            extra={
              <span className="text-[11px] text-slate-500">
                Only projects in the selected workspace scope are shown (not all projects are
                visible to child branches). Leave empty to grant all projects in scope.
              </span>
            }
          >
            <Select
              mode="multiple"
              allowClear
              placeholder={
                availableProjectsForTarget.length > 0
                  ? 'All projects in scope (or pick specific projects...)'
                  : 'No projects in this workspace scope'
              }
              disabled={availableProjectsForTarget.length === 0}
              options={availableProjectsForTarget.map((proj) => {
                const ws = state.workspaces.find((w) => w.id === proj.workspaceId);
                return {
                  value: proj.id,
                  label: `${proj.name}${ws ? ` (${ws.name})` : ''}`,
                };
              })}
            />
          </Form.Item>

          <Form.Item
            name="dashboardType"
            label={<span className="font-medium text-slate-800">Dashboard Type</span>}
            rules={[{ required: true, message: 'Select a dashboard type' }]}
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {DASHBOARD_TYPES.map((dt) => {
                const isSelected = selectedDashboardType === dt.id;
                return (
                  <button
                    key={dt.id}
                    type="button"
                    onClick={() => form.setFieldValue('dashboardType', dt.id)}
                    className={`group relative flex cursor-pointer flex-col overflow-hidden rounded-lg border text-left transition-all ${
                      isSelected
                        ? 'border-teal-700 bg-teal-50/50 ring-1 ring-teal-700'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="relative h-24 w-full overflow-hidden border-b border-slate-100 bg-slate-50">
                      <img
                        src={dt.image}
                        alt={dt.name}
                        className="h-full w-full object-cover"
                      />
                      {isSelected && (
                        <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-teal-700 text-white shadow-xs">
                          <Check className="h-3 w-3 stroke-[2.5]" />
                        </span>
                      )}
                    </div>
                    <div className="px-3 py-2">
                      <span
                        className={`block text-xs font-semibold ${
                          isSelected ? 'text-teal-900' : 'text-slate-800'
                        }`}
                      >
                        {dt.name}
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-slate-500">
                        {dt.description}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </Form.Item>

          <div className="mt-5 flex justify-center">
            <Button
              type="primary"
              size="large"
              onClick={handleInviteSubmit}
              className="!h-10 !rounded-md !bg-[#167d5b] !px-6 !font-medium hover:!bg-[#12664a]"
            >
              Send Invitation
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
