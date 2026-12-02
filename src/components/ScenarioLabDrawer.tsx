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
    title: 'Single-Workspace Organization (No Hierarchy)',
    desc: 'Nisha runs a standalone NGO workspace. Everything stays simple and flat — no hierarchy clutter.',
    userId: 108,
    wsId: 99,
    tab: 'projects',
  },
  {
    id: '02',
    title: 'Department Isolation & Parent Roll-Up',
    desc: 'Sita (Health Dept Manager) sees Health, Ward 1, and Health Posts — Education & Infrastructure stay completely hidden.',
    userId: 102,
    wsId: 2,
    tab: 'projects',
  },
  {
    id: '03',
    title: 'Safe Delegation (Peer Manager Protection)',
    desc: 'Sita can appoint Managers in Ward 1 below her, but cannot edit or remove peer Managers at her own level.',
    userId: 102,
    wsId: 2,
    tab: 'users',
  },
  {
    id: '04',
    title: 'Parent Depth & Branch Controls',
    desc: 'Education Department is locked from creating sub-branches even though the municipal depth limit allows more levels.',
    userId: 101,
    wsId: 3,
    tab: 'hierarchy',
  },
  {
    id: '05',
    title: 'External Partner (Single-Project Access)',
    desc: 'Bibek (External NGO) only sees his 1 assigned project — no access to departments, users, or org structure.',
    userId: 107,
    wsId: null,
    tab: 'projects',
  },
  {
    id: '06',
    title: 'Branch-Only Access (No Sub-Branch Cascade)',
    desc: 'Maya manages Health Department only; Wards below remain restricted because sub-branch inheritance is OFF.',
    userId: 106,
    wsId: 2,
    tab: 'projects',
  },
  {
    id: '07',
    title: 'Multi-Role Access (Child Role Preserved)',
    desc: 'Kiran is a Viewer at Municipality but Manager at Health Dept — his Health Dept Manager authority is never downgraded.',
    userId: 103,
    wsId: 2,
    tab: 'users',
  },
  {
    id: '08',
    title: 'Organization-Wide Module Licensing',
    desc: 'Risk Communication is disabled at the Municipality level, so child departments cannot turn it on independently.',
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
