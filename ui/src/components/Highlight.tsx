// 把搜索词在文字里标出来（不区分大小写）。
export function Highlight({ text, terms }: { text: string; terms: string[] }) {
  const ts = terms.filter(Boolean).sort((a, b) => b.length - a.length);
  if (!ts.length || !text) return <>{text}</>;
  const lower = text.toLocaleLowerCase();
  const out: React.ReactNode[] = [];
  let i = 0, k = 0;
  while (i < text.length) {
    let hit = -1, len = 0;
    for (const t of ts) { const j = lower.indexOf(t, i); if (j >= 0 && (hit < 0 || j < hit)) { hit = j; len = t.length; } }
    if (hit < 0) { out.push(text.slice(i)); break; }
    if (hit > i) out.push(text.slice(i, hit));
    out.push(<mark key={k++}>{text.slice(hit, hit + len)}</mark>);
    i = hit + len;
  }
  return <>{out}</>;
}
