import { useMi } from '../store';
import { useRoute } from '../route';
import { LookAround } from '../scene/Overview';
import { ProjectSelect, WorldGroups } from '../views/lists';

export function WorldsPage() {
  const route = useRoute();
  const setParams = useMi((s) => s.setParams);
  const pid = route.params?.project || 'all';
  return (
    <>
      <div className="head"><div><div className="eyebrow">WORLDLINES</div><h1>世界</h1></div><LookAround kind="worlds" pid={pid} /></div>
      <div className="filters"><ProjectSelect value={pid} onChange={(v) => setParams({ project: v })} /></div>
      <WorldGroups projectId={pid} />
    </>
  );
}
