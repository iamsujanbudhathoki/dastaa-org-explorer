import { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Empty,
  Form,
  Input,
  Modal,
  Select,
  Tag,
  Tooltip,
  message,
} from 'antd';
import { FolderKanban, GitBranch, Lock, Plus, Trash2 } from 'lucide-react';
import {
  getDescendants,
  getVisibleProjects,
  getWorkspaceBreadcrumb,
  isEffectivelyActive,
  resolveWorkspaceAccess,
} from '../engine/hierarchyEngine';
import { ROLE_ORDER, SimulatorState, User } from '../types/hierarchy';

interface ProjectsTabProps {
  state: SimulatorState;
  currentUser: User;
  activeWsId: number | null;
  onCreateProject: (name: string, thematicArea: string) => void;
  onDeleteProject: (projectId: number) => void;
}

export default function ProjectsTab({
  state,
  currentUser,
  activeWsId,
  onCreateProject,
  onDeleteProject,
}: ProjectsTabProps) {
  const [scopeFilter, setScopeFilter] = useState<'this_only' | 'all_sub_branches' | number>(
    'all_sub_branches',
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form] = Form.useForm();

  const descendants = useMemo(
    () => (activeWsId ? getDescendants(state.workspaces, activeWsId) : []),
    [state.workspaces, activeWsId],
  );
  const hasSubBranches = descendants.length > 0;

  const effectiveScope = hasSubBranches ? scopeFilter : 'this_only';

  const visibleProjects = useMemo(
    () => getVisibleProjects(state, currentUser.id, activeWsId, effectiveScope),
    [state, currentUser.id, activeWsId, effectiveScope],
  );

  const activeWsAccess = activeWsId
    ? resolveWorkspaceAccess(state, currentUser.id, activeWsId)
    : null;
  const activeState = activeWsId
    ? isEffectivelyActive(state.workspaces, activeWsId)
    : { active: false, inactiveAncestor: null };

  const canCreate =
    Boolean(activeWsId) &&
    activeState.active &&
    Boolean(activeWsAccess?.role) &&
    ROLE_ORDER[activeWsAccess!.role!] <= ROLE_ORDER.EDITOR;

  const isProjectOnlyUser =
    state.workspaceUsers.filter((wu) => wu.userId === currentUser.id).length === 0;

  const handleCreate = async () => {
    const values = await form.validateFields();
    onCreateProject(values.name, values.thematicArea);
    form.resetFields();
    setIsModalOpen(false);
    message.success(`Created project "${values.name}" in active workspace.`);
  };

  return (
    <div className="space-y-4">
      {isProjectOnlyUser && (
        <Alert
          type="info"
          showIcon
          message="External Project Collaborator"
          description="You only have access to projects explicitly shared with you. Organization branches, users, and other projects are hidden."
        />
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <FolderKanban className="h-4 w-4 text-teal-700" />
            <span>Projects ({visibleProjects.length})</span>
          </div>

          {hasSubBranches && !isProjectOnlyUser && (
            <Select
              value={scopeFilter}
              onChange={(val) => setScopeFilter(val)}
              className="min-w-[230px]"
              options={[
                { value: 'all_sub_branches', label: 'All Sub-Branches (Roll-Up)' },
                { value: 'this_only', label: 'This Workspace Only' },
                ...descendants.map((d) => ({
                  value: d.id,
                  label: `Branch: ${d.name}`,
                })),
              ]}
            />
          )}
        </div>

        <Tooltip
          title={
            isProjectOnlyUser
              ? 'Project-only users cannot create workspace projects'
              : !activeState.active
                ? 'Workspace is effectively inactive (read-only)'
                : !canCreate
                  ? 'Viewers cannot create projects'
                  : 'Create a new project in the active workspace'
          }
        >
          <Button
            type="primary"
            icon={<Plus className="h-4 w-4" />}
            disabled={!canCreate}
            onClick={() => setIsModalOpen(true)}
            className="!flex !items-center !gap-1.5"
          >
            New Project
          </Button>
        </Tooltip>
      </div>

      {/* Project Grid */}
      {visibleProjects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white py-12">
          <Empty description="No projects visible for the selected scope." />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleProjects.map((project) => {
            const ownerWs = state.workspaces.find((w) => w.id === project.workspaceId);
            const isRolledUp = activeWsId !== null && project.workspaceId !== activeWsId;
            const pathLabel = ownerWs
              ? getWorkspaceBreadcrumb(state.workspaces, ownerWs.id)
                  .slice(1)
                  .map((w) => w.name)
                  .join(' / ') || ownerWs.name
              : 'Unknown';

            // Check write permission specifically on the project's owning workspace (Section 7.4)
            const projectWsAccess = resolveWorkspaceAccess(
              state,
              currentUser.id,
              project.workspaceId,
            );
            const projectWsActive = isEffectivelyActive(
              state.workspaces,
              project.workspaceId,
            ).active;
            const canDelete =
              projectWsActive &&
              projectWsAccess.role !== null &&
              ROLE_ORDER[projectWsAccess.role] <= ROLE_ORDER.MANAGER;

            return (
              <Card
                key={project.id}
                size="small"
                className="!rounded-xl !border-slate-200 hover:!border-teal-400 transition-colors shadow-xs"
                title={
                  <div className="flex items-start justify-between gap-2 py-1">
                    <span className="font-semibold text-slate-800 leading-snug whitespace-normal">
                      {project.name}
                    </span>
                    <Tag
                      color={
                        project.status === 'Active'
                          ? 'green'
                          : project.status === 'Planning'
                            ? 'blue'
                            : 'default'
                      }
                      className="!m-0 shrink-0"
                    >
                      {project.status}
                    </Tag>
                  </div>
                }
                actions={[
                  <span key="area" className="text-xs text-slate-500">
                    {project.thematicArea}
                  </span>,
                  <Tooltip
                    key="delete"
                    title={
                      canDelete
                        ? 'Delete project'
                        : 'Read-only: requires Manager/Owner on active owning branch'
                    }
                  >
                    <Button
                      type="text"
                      size="small"
                      danger
                      disabled={!canDelete}
                      icon={canDelete ? <Trash2 className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                      onClick={() => onDeleteProject(project.id)}
                    >
                      Delete
                    </Button>
                  </Tooltip>,
                ]}
              >
                <div className="space-y-1.5 text-xs text-slate-600 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Branch</span>
                    <Tag
                      color={isRolledUp ? 'geekblue' : 'teal'}
                      icon={<GitBranch className="mr-1 inline h-3 w-3" />}
                      className="!m-0 truncate max-w-[180px]"
                    >
                      {pathLabel}
                    </Tag>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Created</span>
                    <span>{project.createdAt}</span>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        title="Create Project in Active Workspace"
        open={isModalOpen}
        onOk={handleCreate}
        onCancel={() => setIsModalOpen(false)}
        okText="Create Project"
      >
        <Form form={form} layout="vertical" className="mt-3">
          <Form.Item
            name="name"
            label="Project Name"
            rules={[{ required: true, message: 'Enter project name' }]}
          >
            <Input placeholder="e.g., Ward 1 Dengue Preparedness" />
          </Form.Item>
          <Form.Item
            name="thematicArea"
            label="Thematic Area"
            initialValue="Public Health"
            rules={[{ required: true }]}
          >
            <Select
              options={[
                { value: 'Public Health', label: 'Public Health' },
                { value: 'Disaster Risk', label: 'Disaster Risk' },
                { value: 'WASH', label: 'WASH' },
                { value: 'Education Safety', label: 'Education Safety' },
                { value: 'Infrastructure', label: 'Infrastructure' },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
