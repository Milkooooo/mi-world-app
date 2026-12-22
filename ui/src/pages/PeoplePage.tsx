import { useState } from 'react';
import { useMi } from '../store';
import { useRoute } from '../route';
import { LookAround } from '../scene/Overview';
import { PeopleGrid, ProjectSelect } from '../views/lists';

export function PeoplePage() {
  const route = useRoute();
  const setParams = useMi((s) => s.setParams);
  const pid = route.params?.project || 'all';
  const [q, setQ] = useState('');
  return (
    <>
      <div className="head"><div><div className="eyebrow">CHARACTERS</div><h1>人物</h1></div><LookAround kind="people" pid={pid} /></div>
      <div className="filters">
        <ProjectSelect value={pid} onChange={(v) => setParams({ project: v })} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜名字、别名、身份" aria-label="筛选人物" />
      </div>
      <PeopleGrid projectId={pid} q={q} />
    </>
  );
}
