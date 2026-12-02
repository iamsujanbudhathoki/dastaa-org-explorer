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
  getDescendants,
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
  onAddWorkspaceUser: (
    userId: number,
    workspaceId: number,
    role: RoleLevel,
    includeSubtree: boolean,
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
  onAddWorkspaceUser,
  onRemoveWorkspaceUser,
  onChangeProjectUserRole,
}: UsersTabProps) {
  const [inviteOpen, setInviteOpen] = useState(false);
  const [form] = Form.useForm();
  const selectedRole = Form.useWatch('role', form) as RoleLevel | undefined;
  const selectedIncludeSubtree = Form.useWatch('includeSubtree', form) as boolean | undefined;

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

  const managerAllowedHere = useMemo(() => {
    if (!activeWsId) return false;
    return canManageWorkspaceUser(state, currentUser.id, activeWsId, 'MANAGER').allowed;
  }, [state, currentUser.id, activeWsId]);

  const ownerAllowedHere = useMemo(() => {
    if (!activeWsId) return false;
    return canManageWorkspaceUser(state, currentUser.id, activeWsId, 'OWNER').allowed;
  }, [state, currentUser.id, activeWsId]);

  const handleInviteSubmit = async () => {
    if (!activeWsId) return;
    const values = await form.validateFields();
    const check = canManageWorkspaceUser(state, currentUser.id, activeWsId, values.role);
    if (!check.allowed) {
      message.error(check.reason);
      return;
    }
    const defaultSubtree = values.role === 'OWNER' || values.role === 'MANAGER';
    onAddWorkspaceUser(
      values.userId,
      activeWsId,
      values.role,
      values.includeSubtree ?? defaultSubtree,
    );
    form.resetFields();
    setInviteOpen(false);
    message.success(`Invited member to ${activeWs?.name}`);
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
                    role: 'EDITOR',
                    includeSubtree: false,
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
              render: (role: RoleLevel, record: WorkspaceUser) => (
                <div className="flex items-center gap-1.5">
                  <Tag color={ROLE_TAG_COLOR[role]} className="!m-0">
                    {role}
                  </Tag>
                  {!record.includeSubtree && childBranchCount > 0 && (
                    <span className="text-[11px] text-slate-400">This workspace only</span>
                  )}
                </div>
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

      {/* Invite Member Modal (Strictly for current workspace) */}
      <Modal
        title={`Invite Member to ${activeWs?.name ?? 'Workspace'}`}
        open={inviteOpen}
        onOk={handleInviteSubmit}
        onCancel={() => setInviteOpen(false)}
        okText="Send Invite"
      >
        <Form form={form} layout="vertical" className="mt-3">
          <Form.Item
            name="userId"
            label="User"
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

          <Form.Item name="role" label="Role" rules={[{ required: true }]}>
            <Select
              onChange={(role: RoleLevel) => {
                form.setFieldValue('includeSubtree', role === 'OWNER' || role === 'MANAGER');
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

          {childBranchCount > 0 && (
            <>
              <Form.Item
                name="includeSubtree"
                label="Also grant access to sub-branches"
                valuePropName="checked"
              >
                <Switch checkedChildren="Yes" unCheckedChildren="No" />
              </Form.Item>

              {selectedIncludeSubtree &&
                (selectedRole === 'EDITOR' || selectedRole === 'VIEWER') && (
                  <Alert
                    type="warning"
                    showIcon
                    message={`This ${selectedRole.toLowerCase()} will also have access to ${childBranchCount} sub-branch(es).`}
                  />
                )}
            </>
          )}
        </Form>
      </Modal>
    </div>
  );
}
