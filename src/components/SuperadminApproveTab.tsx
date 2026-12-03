import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Form,
  Input,
  Modal,
  Table,
  Tag,
  message,
} from 'antd';
import {
  CheckCircle2,
  ClipboardList,
  CloudSun,
  Database,
  LayoutDashboard,
  Lock,
  Map,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react';
import {
  DashboardModuleKey,
  SimulatorState,
  WorkspaceApprovalRequest,
} from '../types/hierarchy';

export const DASHBOARD_MODULES: {
  key: DashboardModuleKey;
  label: string;
  description: string;
  isDefault?: boolean;
  icon: React.ReactNode;
}[] = [
  {
    key: 'DATA_CATALOGUE',
    label: 'Data Catalogue',
    description: 'Default module visible to every user',
    isDefault: true,
    icon: <Database className="h-4 w-4 text-teal-700" />,
  },
  {
    key: 'ASSESSMENT',
    label: 'Assessments',
    description: 'Multi-criteria risk & vulnerability assessments',
    icon: <ClipboardList className="h-4 w-4 text-sky-700" />,
  },
  {
    key: 'SCORECARD',
    label: 'Scorecards',
    description: 'Resilience scorecards & studio templates',
    icon: <Sparkles className="h-4 w-4 text-amber-600" />,
  },
  {
    key: 'DASHBOARD',
    label: 'Dashboard',
    description: 'Custom analytics dashboards & builder',
    icon: <LayoutDashboard className="h-4 w-4 text-indigo-700" />,
  },
  {
    key: 'MAPS',
    label: 'Explore Maps',
    description: 'GIS layers, spatial overlays & story maps',
    icon: <Map className="h-4 w-4 text-emerald-700" />,
  },
  {
    key: 'COMMUNICATION',
    label: 'Communication',
    description: 'Risk alerts & stakeholder messaging',
    icon: <MessageSquare className="h-4 w-4 text-purple-700" />,
  },
  {
    key: 'WEATHER',
    label: 'Weather',
    description: 'Forecasting & hydromet station monitoring',
    icon: <CloudSun className="h-4 w-4 text-cyan-700" />,
  },
  {
    key: 'USERS',
    label: 'Users',
    description: 'Project & workspace member management',
    icon: <Users className="h-4 w-4 text-slate-700" />,
  },
];

interface SuperadminApproveTabProps {
  state: SimulatorState;
  onReviewRequest: (
    requestId: number,
    decision: 'approved' | 'rejected',
    approvedModules: DashboardModuleKey[],
    reviewerNote?: string,
  ) => void;
}

const STATUS_TAG: Record<WorkspaceApprovalRequest['status'], { color: string; label: string }> = {
  pending: { color: 'gold', label: 'Pending Review' },
  approved: { color: 'teal', label: 'Approved' },
  rejected: { color: 'red', label: 'Rejected' },
};

export default function SuperadminApproveTab({
  state,
  onReviewRequest,
}: SuperadminApproveTabProps) {
  const [activeRequest, setActiveRequest] = useState<WorkspaceApprovalRequest | null>(null);
  const [selectedModules, setSelectedModules] = useState<DashboardModuleKey[]>(['DATA_CATALOGUE']);
  const [form] = Form.useForm();

  const openApproveModal = (req: WorkspaceApprovalRequest) => {
    const withDefault = Array.from(
      new Set<DashboardModuleKey>(['DATA_CATALOGUE', ...req.approvedModules]),
    );
    setSelectedModules(withDefault);
    form.setFieldsValue({ reviewerNote: req.reviewerNote ?? '' });
    setActiveRequest(req);
  };

  const toggleModule = (key: DashboardModuleKey) => {
    if (key === 'DATA_CATALOGUE') return; // Default module is always enabled
    setSelectedModules((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleDecision = (decision: 'approved' | 'rejected') => {
    if (!activeRequest) return;
    const note = form.getFieldValue('reviewerNote') as string | undefined;
    const finalModules: DashboardModuleKey[] = Array.from(
      new Set<DashboardModuleKey>(['DATA_CATALOGUE', ...selectedModules]),
    );
    onReviewRequest(activeRequest.id, decision, finalModules, note);
    message.success(
      decision === 'approved'
        ? `Approved "${activeRequest.workspaceName}" with ${finalModules.length} module(s).`
        : `Rejected "${activeRequest.workspaceName}".`,
    );
    setActiveRequest(null);
    form.resetFields();
  };

  const pendingCount = state.approvalRequests.filter((r) => r.status === 'pending').length;

  return (
    <div className="space-y-4">
      <Card
        size="small"
        className="!rounded-xl !border-slate-200 shadow-xs"
        title={
          <div className="flex flex-wrap items-center justify-between gap-2 py-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-teal-700" />
              <span className="font-semibold text-slate-800">
                Superadmin Workspace Approvals
              </span>
              {pendingCount > 0 && (
                <Tag color="gold" className="!m-0">
                  {pendingCount} Pending
                </Tag>
              )}
            </div>
            <span className="text-xs font-normal text-slate-500">
              Assign dashboard modules on approval (Data Catalogue is always included)
            </span>
          </div>
        }
      >
        <Table<WorkspaceApprovalRequest>
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={state.approvalRequests}
          columns={[
            {
              title: 'Workspace / Organization',
              key: 'workspace',
              render: (_, rec) => (
                <div>
                  <div className="text-xs font-semibold text-slate-800">
                    {rec.workspaceName}
                  </div>
                  <div className="text-[11px] text-slate-500">{rec.organizationName}</div>
                </div>
              ),
            },
            {
              title: 'Requested By',
              key: 'requester',
              render: (_, rec) => (
                <div>
                  <div className="text-xs font-medium text-slate-700">
                    {rec.requestedByName}
                  </div>
                  <div className="text-[11px] text-slate-400">{rec.requestedByEmail}</div>
                </div>
              ),
            },
            {
              title: 'Assigned Modules',
              key: 'modules',
              render: (_, rec) => (
                <div className="flex max-w-[320px] flex-wrap gap-1">
                  {rec.approvedModules.map((key) => {
                    const mod = DASHBOARD_MODULES.find((m) => m.key === key);
                    return (
                      <Tag
                        key={key}
                        color={key === 'DATA_CATALOGUE' ? 'teal' : 'default'}
                        className="!m-0 !text-[11px]"
                      >
                        {mod?.label ?? key}
                      </Tag>
                    );
                  })}
                </div>
              ),
            },
            {
              title: 'Status',
              dataIndex: 'status',
              key: 'status',
              render: (st: WorkspaceApprovalRequest['status']) => (
                <Tag color={STATUS_TAG[st].color} className="!m-0">
                  {STATUS_TAG[st].label}
                </Tag>
              ),
            },
            {
              title: 'Action',
              key: 'action',
              align: 'right',
              render: (_, rec) => (
                <Button
                  size="small"
                  type={rec.status === 'pending' ? 'primary' : 'default'}
                  onClick={() => openApproveModal(rec)}
                >
                  {rec.status === 'pending' ? 'Review & Approve' : 'Edit Modules'}
                </Button>
              ),
            },
          ]}
        />
      </Card>

      {/* Superadmin Approve Form Modal */}
      <Modal
        title={
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-teal-700" />
            <span>Approve Workspace &amp; Assign Modules</span>
          </div>
        }
        open={Boolean(activeRequest)}
        onCancel={() => setActiveRequest(null)}
        width={680}
        footer={
          <div className="flex items-center justify-between pt-2">
            <Button
              danger
              icon={<XCircle className="h-3.5 w-3.5" />}
              onClick={() => handleDecision('rejected')}
              className="!inline-flex !items-center !gap-1.5"
            >
              Reject
            </Button>
            <div className="flex items-center gap-2">
              <Button onClick={() => setActiveRequest(null)}>Cancel</Button>
              <Button
                type="primary"
                icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                onClick={() => handleDecision('approved')}
                className="!inline-flex !items-center !gap-1.5 !bg-[#167d5b] hover:!bg-[#12664a]"
              >
                Approve &amp; Grant Modules
              </Button>
            </div>
          </div>
        }
      >
        {activeRequest && (
          <div className="mt-3 space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
              <div>
                <span className="text-slate-400">Workspace</span>
                <div className="font-semibold text-slate-800">
                  {activeRequest.workspaceName}
                </div>
              </div>
              <div>
                <span className="text-slate-400">Requested By</span>
                <div className="font-semibold text-slate-800">
                  {activeRequest.requestedByName} ({activeRequest.requestedByEmail})
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-slate-800">
                    Dashboard Modules to Grant ({selectedModules.length} / {DASHBOARD_MODULES.length})
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Select which modules users in this workspace can access on the dashboard.
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="small"
                    type="link"
                    className="!px-1 !text-xs"
                    onClick={() =>
                      setSelectedModules(DASHBOARD_MODULES.map((m) => m.key))
                    }
                  >
                    Select All
                  </Button>
                  <Button
                    size="small"
                    type="link"
                    className="!px-1 !text-xs !text-slate-500"
                    onClick={() => setSelectedModules(['DATA_CATALOGUE'])}
                  >
                    Default Only
                  </Button>
                </div>
              </div>

              <Alert
                type="info"
                showIcon
                className="!py-1.5 !text-xs"
                message="Data Catalogue is the default module and is automatically enabled for every user."
              />

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {DASHBOARD_MODULES.map((mod) => {
                  const checked = selectedModules.includes(mod.key);
                  const isLockedDefault = Boolean(mod.isDefault);
                  return (
                    <button
                      key={mod.key}
                      type="button"
                      disabled={isLockedDefault}
                      onClick={() => toggleModule(mod.key)}
                      className={`flex items-start gap-3 rounded-lg border p-3 text-left transition-all ${
                        checked
                          ? 'border-teal-700 bg-teal-50/50 ring-1 ring-teal-700/30'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                      } ${isLockedDefault ? 'cursor-default' : 'cursor-pointer'}`}
                    >
                      <Checkbox checked={checked} disabled={isLockedDefault} className="mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                            {mod.icon}
                            {mod.label}
                          </span>
                          {isLockedDefault && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-semibold text-teal-800">
                              <Lock className="h-2.5 w-2.5" />
                              Default
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {mod.description}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <Form form={form} layout="vertical">
              <Form.Item
                name="reviewerNote"
                label={<span className="text-xs font-medium text-slate-700">Reviewer Note (Optional)</span>}
                className="!mb-0"
              >
                <Input.TextArea
                  rows={2}
                  placeholder="Add approval notes or module licensing remarks..."
                />
              </Form.Item>
            </Form>
          </div>
        )}
      </Modal>
    </div>
  );
}
