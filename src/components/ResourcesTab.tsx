import { Alert, Card, Tag } from 'antd';
import { Database, FileSpreadsheet, Lock, Map, MessageSquareWarning } from 'lucide-react';
import { isModuleEffectivelyEnabled } from '../engine/hierarchyEngine';
import { SimulatorState, Workspace } from '../types/hierarchy';

interface ResourcesTabProps {
  state: SimulatorState;
  activeWs: Workspace | null;
}

export default function ResourcesTab({ state, activeWs }: ResourcesTabProps) {
  if (!activeWs) {
    return (
      <Alert
        type="info"
        showIcon
        message="Workspace Resources Unavailable"
        description="External project collaborators only have access to their assigned project."
      />
    );
  }

  const mapState = isModuleEffectivelyEnabled(state.workspaces, activeWs.id, 'MAP');
  const dataState = isModuleEffectivelyEnabled(state.workspaces, activeWs.id, 'DATA');
  const assessmentState = isModuleEffectivelyEnabled(state.workspaces, activeWs.id, 'ASSESSMENT');
  const commState = isModuleEffectivelyEnabled(state.workspaces, activeWs.id, 'RISK_COMM');

  const items = [
    {
      key: 'map',
      title: `${activeWs.name} — GIS Hazard Map`,
      category: 'Maps',
      icon: <Map className="h-4 w-4 text-teal-700" />,
      enabled: mapState.enabled,
      lockedByRoot: mapState.lockedByRoot,
      note: 'Isolated to this branch (siblings cannot access)',
    },
    {
      key: 'data',
      title: `${activeWs.name} — Baseline Survey Dataset`,
      category: 'Datasets',
      icon: <Database className="h-4 w-4 text-blue-600" />,
      enabled: dataState.enabled,
      lockedByRoot: dataState.lockedByRoot,
      note: 'Owned by this branch',
    },
    {
      key: 'assessment',
      title: `${activeWs.name} — Risk Assessment Report`,
      category: 'Assessments',
      icon: <FileSpreadsheet className="h-4 w-4 text-purple-600" />,
      enabled: assessmentState.enabled,
      lockedByRoot: assessmentState.lockedByRoot,
      note: 'Scoped to this branch',
    },
    {
      key: 'comm',
      title: `${activeWs.name} — Risk Communication`,
      category: 'Communication',
      icon: <MessageSquareWarning className="h-4 w-4 text-amber-600" />,
      enabled: commState.enabled,
      lockedByRoot: commState.lockedByRoot,
      note: commState.lockedByRoot
        ? 'Disabled at organization root'
        : 'Isolated to this branch',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {items.map((item) => (
        <Card
          key={item.key}
          size="small"
          className={`!rounded-xl shadow-xs ${
            item.enabled
              ? '!border-slate-200 bg-white'
              : '!border-slate-200 bg-slate-50/70 opacity-75'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100">
                {item.enabled ? item.icon : <Lock className="h-4 w-4 text-slate-400" />}
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-800">{item.title}</div>
                <div className="mt-0.5 text-[11px] text-slate-500">{item.note}</div>
              </div>
            </div>
            <Tag color={item.enabled ? 'teal' : 'red'} className="!m-0 shrink-0">
              {item.enabled ? item.category : item.lockedByRoot ? 'Locked by Root' : 'Disabled'}
            </Tag>
          </div>
        </Card>
      ))}
    </div>
  );
}
