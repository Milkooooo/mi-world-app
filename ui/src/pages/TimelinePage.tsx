import type { World } from '../data/types';
import { rowsOf } from '../lib/lookup';
import { useMi } from '../store';
import { useRoute } from '../route';
import { LookAround } from '../scene/Overview';
import { ProjectSelect } from '../views/lists';
import { TimelineLanes } from '../views/timeline';

export function WorldSelect({ projectId, value, onChange }: { projectId: string; value: string; onChange: (v: string) => void }) {
  const a = useMi((s) => s.archive);
  const worlds = rowsOf<World>(a, 'worlds').filter((w) => projectId === 'all' || w.project_id === projectId);
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="世界线">
      <option value="all">全部世界线</option>
      {worlds.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
    </select>
  );
}

export function TimelinePage() {
  const route = useRoute();
  const setParams = useMi((s) => s.setParams);
  const pid = route.params?.project || 'all';
  const wid = route.params?.world || 'all';
  return (
    <>
      <div className="head"><div><div className="eyebrow">TIMELINE</div><h1>时间线</h1></div><LookAround kind="timeline" pid={pid} /></div>
      <div className="filters">
        <ProjectSelect value={pid} onChange={(v) => setParams({ project: v, world: 'all' })} />
        <WorldSelect projectId={pid} value={wid} onChange={(v) => setParams({ world: v })} />
      </div>
      <TimelineLanes key={wid} projectId={pid} worldId={wid} onWorld={(v) => setParams({ world: v })} />
    </>
  );
}
