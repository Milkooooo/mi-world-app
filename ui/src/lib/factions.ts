// 自动认阵营：从人物的身份描述（role_label）里找出“好几个人都有”的词，把人分成几团。
// 不写死任何名字：谁的档案都能用。比如一批人写着“某某学院·一年级”、另一批写着“港口巡逻队队长”，就会分成“某某学院”和“港口巡逻队”。
export type Labeled = { id: string; name: string; text: string };
export type Faction = { label: string; ids: string[] };

const SEP = /[\s／/·・｜|；;，,、。:：!！?？（）()【】[\]《》<>“”"'‘’—\-+＋×&…]+/u;
// 不能拿来当开头 / 结尾的字：切出来会是半个词（“座某某战士”“某某的”）
const BAD_HEAD = /^[的之与和及或在是了座者位员级号第前后本该其]/u;
const BAD_TAIL = /[的之与和及或在是了第前]$/u;
// 太笼统，分了等于没分
const VAGUE = new Set(['人物', '角色', '成员', '主角', '配角', '元素', '世界', '关系', '主线', '支线', '正式', '登场', '负责人', '负责', '相关', '其他', '未知', '普通', '同伴', '伙伴', '重要', '核心', '人员', '时期', '当前', '早期', '目前', '曾经', '后来']);

const MIN = 3; // 至少三个人才算一个阵营
const MAX_FACTIONS = 7;

const unitsOf = (seg: string) => seg.match(/[A-Za-z0-9.]+|[^A-Za-z0-9.]/gu) || [];
const unitLen = (u: string) => (/^[A-Za-z0-9.]/.test(u) ? Math.min(3, u.length) : 1);

/** 一段描述里所有可能的词 → 出现在第几段（越靠前越像“他是哪边的”） */
function grams(text: string): Map<string, number> {
  const out = new Map<string, number>();
  text.split(SEP).filter(Boolean).forEach((seg, si) => {
    const us = unitsOf(seg);
    for (let i = 0; i < us.length; i++) {
      let len = 0, s = '';
      for (let j = i; j < us.length; j++) {
        len += unitLen(us[j]); s += us[j];
        if (len > 9) break;
        if (len < 2 || (i > 0 && us[i] === '国') || BAD_HEAD.test(s) || BAD_TAIL.test(s) || VAGUE.has(s) || /^[\d.]+$/.test(s)) continue;
        if (!out.has(s)) out.set(s, si);
      }
    }
  });
  return out;
}
const gramLen = (g: string) => unitsOf(g).reduce((n, u) => n + unitLen(u), 0);

export function findFactions(people: Labeled[]): Faction[] {
  // 描述里提到的别人的名字不算（“某某的哥哥”不代表和某某一个阵营）
  const names = [...new Set(people.map((p) => p.name).filter((n) => n.length >= 2))].sort((a, b) => b.length - a.length);
  const bags = people.map((p) => {
    let t = p.text || '';
    for (const n of names) if (t.includes(n)) t = t.split(n).join('；');
    return { id: p.id, grams: grams(t) };
  });
  const free = new Set(bags.map((_, i) => i));
  const found: { label: string; members: number[] }[] = [];

  while (found.length < MAX_FACTIONS) {
    const stat = new Map<string, { w: number; n: number }>();
    for (const i of free) for (const [g, si] of bags[i].grams) {
      const s = stat.get(g) || { w: 0, n: 0 };
      s.w += si === 0 ? 1 : 0.45; s.n++;
      stat.set(g, s);
    }
    let best = '', score = 0;
    for (const [g, s] of stat) {
      if (s.n < MIN) continue;
      const L = gramLen(g);
      const v = (s.w - 1) * Math.min(L, 6) ** 2 + L * 0.01;
      if (v > score) { score = v; best = g; }
    }
    if (!best || score < 5) break;
    const members = [...free].filter((i) => bags[i].grams.has(best));
    members.forEach((i) => free.delete(i));
    found.push({ label: best, members });
  }

  // 剩下的人：和哪个阵营的描述最像就归过去（“某某学院旁听生”“前代某某”），都不像就留作散星
  const share = found.map((f) => {
    const c = new Map<string, number>();
    for (const i of f.members) for (const g of bags[i].grams.keys()) c.set(g, (c.get(g) || 0) + 1);
    return c;
  });
  const tails = found.map((f) => Array.from(f.label, (_, i) => f.label.slice(i)).slice(1)); // 阵营名的各种词尾
  const joined: [number, number][] = [];
  for (const i of free) {
    let to = -1, best = 0;
    share.forEach((c, fi) => {
      for (const g of bags[i].grams.keys()) {
        // 只有词尾一样不算（“北山巡逻队”和“港口巡逻队”是两拨人）；开头一样可以（“港口巡逻队”和“港口的老医生”）
        if (tails[fi].some((t) => g.startsWith(t)) || found[fi].label.lastIndexOf(g) > 0) continue;
        const frac = (c.get(g) || 0) / found[fi].members.length;
        const L = unitsOf(g).reduce((n, u) => n + Math.min(2, unitLen(u)), 0); // 单独一个英文词不够有说服力
        if (!frac || (L < 3 && frac < 0.6)) continue;
        const v = L * Math.sqrt(frac);
        if (v > best) { best = v; to = fi; }
      }
    });
    if (to >= 0) joined.push([i, to]);
  }
  for (const [i, to] of joined) found[to].members.push(i);
  return found.map((f) => ({ label: f.label, ids: f.members.map((i) => bags[i].id) }));
}

/** 身份描述里去掉阵营名，剩下最能区分这个人的一小段（“某某学院·三年级” → “三年级”） */
export function roleDetail(text: string, faction?: string): string {
  const segs = String(text || '').split(/[；;，,、。｜|／/·・（(]/u).map((s) => s.trim()).filter(Boolean);
  for (const s of segs) {
    const rest = (faction ? s.split(faction).join('') : s).replace(/^[的之与和\s·・／/]+|[的之与和\s·・／/]+$/gu, '');
    if (rest.length >= 2) return rest.length > 9 ? rest.slice(0, 8) + '…' : rest;
  }
  return '';
}
