import { Button, Drawer, List, Tag } from 'antd';
import { CheckCircle2, Play, ShieldAlert, Terminal } from 'lucide-react';
import { SimulatorState } from '../types/hierarchy';

interface ScenarioLabDrawerProps {
  open: boolean;
  onClose: () => void;
  state: SimulatorState;
  onRunScenario: (userId: number, wsId: number | null, tab: string, note: string) => void;
}

const PRESET_SCENARIOS = [
  {
    id: '01',
    title: 'Single-Workspace Organization',
    desc: 'Nisha runs a standalone NGO workspace with a simple flat dropdown.',
    userId: 108,
    wsId: 99,
    tab: 'projects',
  },
  {
    id: '02',
    title: 'Department Isolation & Roll-Up',
    desc: 'Sita sees Health, Ward 1, and Health Posts. Education and Infrastructure stay hidden.',
    userId: 102,
    wsId: 2,
    tab: 'projects',
  },
  {
    id: '03',
    title: 'Peer Manager Protection',
    desc: 'Sita can appoint Managers in Ward 1 below her, but cannot modify peer Managers at her level.',
    userId: 102,
    wsId: 2,
    tab: 'users',
  },
  {
    id: '04',
    title: 'Branch Creation Controls',
    desc: 'Education Department has sub-branch creation turned off by the parent organization.',
    userId: 101,
    wsId: 3,
    tab: 'hierarchy',
  },
  {
    id: '05',
    title: 'External Partner (Project-Only)',
    desc: 'Bibek sees only his 1 assigned project with no access to branches or workspace users.',
    userId: 107,
    wsId: null,
    tab: 'projects',
  },
  {
    id: '06',
    title: 'Branch-Only Access',
    desc: 'Maya manages Health Department only. Wards below remain restricted.',
    userId: 106,
    wsId: 2,
    tab: 'projects',
  },
  {
    id: '07',
    title: 'Multi-Role Precedence',
    desc: 'Kiran is Viewer at Municipality and Manager at Health Dept. His Manager access is preserved.',
    userId: 103,
    wsId: 2,
    tab: 'users',
  },
  {
    id: '08',
    title: 'Root Module Licensing',
    desc: 'Risk Communication is disabled at Municipality, so child departments cannot enable it.',
    userId: 101,
    wsId: 2,
    tab: 'hierarchy',
  },
];

export default function ScenarioLabDrawer({
  open,
  onClose,
  state,
  onRunScenario,
}: ScenarioLabDrawerProps) {
  return (
    <Drawer
      title={
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-teal-700" />
          <span>Guided Examples &amp; Audit Log</span>
        </div>
      }
      placement="right"
      width={460}
      open={open}
      onClose={onClose}
    >
      <div className="space-y-6">
        <div>
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            One-Click Acceptance Scenarios
          </div>
          <div className="space-y-2">
            {PRESET_SCENARIOS.map((sc) => (
              <div
                key={sc.id}
                className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 hover:border-teal-400 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <Tag color="teal" className="!m-0 !text-[10px]">
                      {sc.id}
                    </Tag>
                    <span className="text-xs font-semibold text-slate-800">{sc.title}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed m-0">{sc.desc}</p>
                </div>
                <Button
                  size="small"
                  type="primary"
                  ghost
                  icon={<Play className="h-3 w-3" />}
                  onClick={() => {
                    onRunScenario(sc.userId, sc.wsId, sc.tab, sc.title);
                    onClose();
                  }}
                >
                  Run
                </Button>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Live Audit Log ({state.auditLogs.length})
          </div>
          <List
            size="small"
            dataSource={[...state.auditLogs].reverse()}
            renderItem={(log) => (
              <List.Item className="!px-0">
                <div className="w-full space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-700">
                      {log.status === 'allowed' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
                      )}
                      <span>{log.action}</span>
                    </div>
                    <span className="text-[11px] text-slate-400">{log.timestamp}</span>
                  </div>
                  <div className="text-[11px] text-slate-600">
                    <strong>{log.actorName}</strong> → {log.target}: {log.details}
                  </div>
                </div>
              </List.Item>
            )}
          />
        </div>
      </div>
    </Drawer>
  );
}
