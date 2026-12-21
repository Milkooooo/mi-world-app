// 大号假档案：数量接近一份真实在用的档案（上百个人物、几千条记载），内容全是随机拼出来的假字。
// 给测速脚本（ui-perf.mjs）和星图、搜索的大数据截图用；不含任何真实资料。
const POOL = '星海旅人灯塔旧信雾港茶馆夜色潮汐回声守望远方晨光微雨长街钟楼书页墨痕月影风铃纸鹤归途约定秘密誓言碎片微光边境王城学院剑与花火焰冰霜雷鸣元素契约命运时间裂缝记忆梦境镜面人偶面具舞会列车站台信号频道档案编号旧照片钥匙抽屉阁楼花园温室河岸渡口灯火集市旅店酒馆琴声画布颜料信封邮戳';
const PUNCT = '，。；、！？';

export function bigFixture(seed = 7) {
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const pick = (xs) => xs[Math.floor(rnd() * xs.length)];
  const words = (n) => { let out = ''; for (let i = 0; i < n; i++) { out += POOL[int(0, POOL.length - 1)]; if (i && i % int(7, 16) === 0) out += pick(PUNCT); } return out + '。'; };
  const name = () => pick('林沈顾陆苏叶江白温许宋程秦韩唐萧'.split('')) + POOL[int(0, POOL.length - 1)] + (rnd() < 0.6 ? POOL[int(0, POOL.length - 1)] : '');
  const id = (p, i) => `${p}${String(i).padStart(4, '0')}`;
  const owner = '00000000-0000-4000-8000-000000000001';

  const projects = Array.from({ length: 15 }, (_, i) => ({ id: id('p', i), code: 'PRJ' + i, name: '测试项目 ' + (i + 1) + ' · ' + words(4).slice(0, 4), short_name: i % 3 ? null : '项目' + (i + 1), description: words(int(30, 80)), project_status: 'active', current_checkpoint: null, owner_id: owner }));
  const KINDS = ['正史', '正史', '番外', '独立IF', '平行世界', 'AU', '旧稿', '前传'];
  const worlds = [];
  projects.forEach((p, pi) => { const n = pi < 3 ? 8 : int(2, 4); for (let j = 0; j < n; j++) worlds.push({ id: id('w', worlds.length), project_id: p.id, code: 'W' + worlds.length, name: '世界线 ' + words(5).slice(0, 5), world_kind: j === 0 ? '正史' : pick(KINDS), parent_world_id: j > 0 && rnd() < 0.6 ? worlds[worlds.length - j].id : null, canon_level: j === 0 ? '最高' : '独立分支', description: words(int(20, 120)), status: 'active' }); });
  const wOf = (pid) => worlds.filter((w) => w.project_id === pid);
  const characters = Array.from({ length: 172 }, (_, i) => {
    const p = projects[i < 120 ? i % 3 : int(3, 14)];
    return { id: id('c', i), project_id: p.id, canonical_name: name() + (i > 40 ? i : ''), display_name: null, aliases: rnd() < 0.3 ? [name()] : [], role_label: rnd() < 0.5 ? words(3).slice(0, 3) : null, status: null, base_profile: words(int(80, 300)), personality_core: words(int(20, 60)), hard_rules: rnd() < 0.3 ? words(40) : null,
      profile_facets: rnd() < 0.4 ? { media_card: { original_fields: { identity: words(40), position: words(30), engine: words(80), skills: words(60), appearance: words(60), relation: words(50) } } } : { 爱好: words(10), 小档案: { 口头禅: words(6) } } };
  });
  const cOf = (pid) => characters.filter((c) => c.project_id === pid);
  const timeline_events = Array.from({ length: 388 }, (_, i) => { const p = projects[i < 300 ? i % 3 : int(3, 14)]; const w = pick(wOf(p.id)); return { id: id('e', i), project_id: p.id, world_id: rnd() < 0.97 ? w.id : null, chapter_id: null, title: '节点 ' + i + ' · ' + words(6).slice(0, 6), story_order: rnd() < 0.92 ? i : null, summary: words(int(40, 200)), event_type: pick(['剧情事件', '日常', '转折', '战斗']), objective_time_label: rnd() < 0.3 ? '第' + int(1, 9) + '年' : null, location_name: rnd() < 0.3 ? words(3).slice(0, 3) : null }; });
  const chapters = Array.from({ length: 328 }, (_, i) => { const e = timeline_events[i % timeline_events.length]; return { id: id('ch', i), project_id: e.project_id, world_id: e.world_id, title: '第' + (i + 1) + '章 ' + words(5).slice(0, 5), chapter_type: '正文', story_order: i, summary: words(int(60, 300)), ending_hook: rnd() < 0.4 ? words(30) : null }; });
  const relationships = Array.from({ length: 84 }, (_, i) => { const p = projects[i < 60 ? i % 3 : int(3, 14)]; const cs = cOf(p.id); const a = pick(cs), b = pick(cs); return { id: id('r', i), project_id: p.id, world_id: pick(wOf(p.id)).id, name: titleOf(a) + '×' + titleOf(b), relation_kind: pick(['cp', '亲情', '宿敌', '同盟', '师徒']), current_stage: words(int(6, 20)), core_dynamic: words(int(40, 160)), member_names: [titleOf(a), titleOf(b)], _m: [a.id, b.id] }; });
  function titleOf(c) { return c.display_name || c.canonical_name; }
  const relationship_members = relationships.flatMap((r, i) => r._m.map((cid, j) => ({ id: id('rm', i * 2 + j), relationship_id: r.id, character_id: cid })));
  relationships.forEach((r) => delete r._m);
  const relationship_stage_history = Array.from({ length: 300 }, (_, i) => { const r = relationships[i % 84]; return { id: id('rs', i), relationship_id: r.id, event_id: pick(timeline_events).id, stage_name: words(4).slice(0, 4), stage_detail: words(int(30, 120)), emotional_change: words(20), story_order: i, active: i >= 216 }; });
  const character_world_presence = characters.flatMap((c, i) => wOf(c.project_id).slice(0, int(1, 3)).map((w, j) => ({ id: id('pr', i * 3 + j), character_id: c.id, world_id: w.id, identity_in_world: words(6), current_state: words(int(20, 80)), knowledge_state: words(20), active: true })));
  const character_state_history = Array.from({ length: 520 }, (_, i) => { const c = characters[i % 172]; return { id: id('sh', i), character_id: c.id, world_id: pick(wOf(c.project_id)).id, event_id: pick(timeline_events).id, state_kind: pick(['心境', '身份', '伤势', '立场']), state_before: words(20), state_after: words(20), why_changed: words(40), active_from_order: i }; });
  const event_characters = []; const seen = new Set();
  for (let i = 0; i < 1200; i++) { const e = pick(timeline_events); const c = pick(cOf(e.project_id)); const k = e.id + c.id; if (seen.has(k)) continue; seen.add(k); event_characters.push({ event_id: e.id, character_id: c.id, role_in_event: pick(['主视角', '旁观', '对手', '同伴']) }); }
  const event_relationships = []; const seen2 = new Set();
  for (let i = 0; i < 300; i++) { const r = pick(relationships); const e = pick(timeline_events.filter((x) => x.project_id === r.project_id)); const k = e.id + r.id; if (seen2.has(k)) continue; seen2.add(k); event_relationships.push({ event_id: e.id, relationship_id: r.id, effect_note: words(10) }); }
  const scoped = (n, prefix, extra) => Array.from({ length: n }, (_, i) => { const p = projects[i % 15]; const w = rnd() < 0.7 ? pick(wOf(p.id)) : null; return { id: id(prefix, i), project_id: p.id, world_id: w?.id ?? null, ...extra(i, p, w) }; });
  const sources = scoped(194, 's', (i) => ({ title: '原始资料 ' + i + ' · ' + words(6).slice(0, 6), source_type: pick(['聊天记录', '文档', '截图转写']), source_date: '2026-0' + int(1, 9) + '-1' + int(0, 9), note: words(20) }));
  const memories = scoped(3256, 'm', (i, p) => ({ title: '记载 ' + i + ' · ' + words(5).slice(0, 5), character_id: rnd() < 0.4 ? pick(cOf(p.id) .length ? cOf(p.id) : characters).id : null, source_id: pick(sources).id, memory_type: pick(['冷知识', '细节', '设定', '旧档']), summary: words(int(60, 500)), keywords: [words(2).slice(0, 2), words(2).slice(0, 2)] }));
  const plot_threads = scoped(152, 'th', (i) => ({ title: '伏笔 ' + i + ' · ' + words(5).slice(0, 5), thread_status: pick(['未回收', '推进中', '已回收']), detail: words(int(40, 200)), next_step: words(20) }));
  const writing_rules = scoped(76, 'wr', (i) => ({ title: '规则 ' + i, rule_scope: pick(['总体', '人物', '文风']), rule_text: words(int(30, 160)), priority: int(1, 5) }));
  const lore_entities = scoped(169, 'lo', (i) => ({ name: '设定 ' + i + ' · ' + words(4).slice(0, 4), entity_type: pick(['能力', '势力', '地点', '机制']), description: words(int(40, 240)) }));
  const quotes = scoped(40, 'q', (i) => ({ speaker_name: name(), quote_text: '「' + words(int(10, 40)) + '」', quote_kind: pick(['名台词', '回扣']), why_it_matters: words(20), title: null }));
  const setting_overrides = scoped(157, 'so', (i) => ({ target_label: '覆盖 ' + i + ' · ' + words(4).slice(0, 4), old_setting: words(40), new_setting: words(50), reason: words(20), effective_from: '第' + int(1, 50) + '章起' }));
  const patch_notes = scoped(268, 'pn', (i) => ({ patch_title: '补丁 ' + i + ' · ' + words(4).slice(0, 4), patch_detail: words(int(40, 200)), chapter_id: pick(chapters).id }));
  const search_terms = Array.from({ length: 120 }, (_, i) => ({ id: id('t', i), project_id: i < 60 ? projects[i % 15].id : null, term: words(2).slice(0, 2) + (i > 60 ? i : ''), synonyms: rnd() < 0.3 ? [words(2).slice(0, 2)] : [], points_to_type: 'characters', points_to_label: i < 30 ? titleOf(characters[i]) : null, priority: int(0, 9) }));
  const backfill_tasks = scoped(52, 'b', (i) => ({ title: '待补 ' + i, what_to_extract: words(30), why_needed: words(20), backfill_status: i % 4 === 0 ? '已完成' : '待补' }));
  const archive_checks = scoped(40, 'ac', (i) => ({ title: '核查 ' + i, status: pick(['通过', '待核对']), note: words(30) }));
  const migration_checkpoints = Array.from({ length: 10 }, (_, i) => ({ id: id('mc', i), title: '检查点 ' + i, updated_at: '2026-12-0' + (i % 9 + 1) + 'T00:00:00Z' }));
  const source_chunks = Array.from({ length: 3000 }, (_, i) => ({ id: id('sc', i), source_id: sources[i % 194].id, chunk_order: Math.floor(i / 194), chunk_kind: 'text', heading_path: '第' + (i % 30) + '段', source_locator: '第' + i + '块', raw_text: words(int(100, 400)), created_at: '2026-12-01T00:00:00Z' }));
  const source_chunk_links = Array.from({ length: 1000 }, (_, i) => ({ id: id('sl', i), source_chunk_id: source_chunks[i * 3].id, target_type: 'memories', target_id: memories[i * 3].id }));
  const world_links = Array.from({ length: 30 }, (_, i) => { const w = worlds[(i * 2) % worlds.length]; const o = wOf(w.project_id).find((x) => x.id !== w.id) || worlds[0]; return { id: id('wl', i), from_world_id: w.id, to_world_id: o.id, relation_label: '平行分支', relation_note: words(10) }; });
  const TABLES = ['characters', 'timeline_events', 'relationships', 'memories', 'lore_entities', 'plot_threads'];
  const change_log = Array.from({ length: 9465 }, (_, i) => ({ id: id('cl', i), revision: 9465 - i, table_name: TABLES[i % TABLES.length], row_id: 'x' + i, action_label: pick(['新增', '修改', '归档']), summary: words(int(10, 60)), created_at: new Date(Date.UTC(2026, 11, 21) - i * 3600e3).toISOString() }));
  const v_pending_user_edits = Array.from({ length: 6 }, (_, i) => {
    const c = characters[i];
    const before = { base_profile: c.base_profile, personality_core: c.personality_core };
    const after = { base_profile: c.base_profile.slice(0, 40) + '（这里改了一句）' + c.base_profile.slice(60), personality_core: c.personality_core };
    return { change_set_id: 'cs' + i, change_item_id: 'ci' + i, created_at: `2026-12-1${i}T08:00:00Z`, summary: '修改 ' + titleOf(c) + ' 的基础资料', action_label: '修改', change_set_status: '待核对', reason: null, target_table: 'characters', target_id: c.id, payload: { before, patch: { base_profile: after.base_profile }, user_note: i % 2 ? words(20) : null, impact_checklist: ['人物档案', '相关章节'] } };
  });
  const v_character_reference_index = characters.slice(0, 60).map((c, i) => ({ id: id('img', i), character_id: c.id, project_id: c.project_id, world_id: null, title: '参考图 ' + i, angle: '正脸', is_primary: true, storage_path: 'u/' + c.id + '/img.png' }));
  const ui_sort_preferences = [];
  return { projects, worlds, timeline_events, chapters, characters, character_world_presence, character_state_history, relationships, relationship_members, relationship_stage_history, event_characters, event_relationships, plot_threads, writing_rules, lore_entities, quotes, setting_overrides, patch_notes, search_terms, backfill_tasks, archive_checks, migration_checkpoints, sources, memories, source_chunks, source_chunk_links, world_links, change_log, v_pending_user_edits, v_character_reference_index, ui_sort_preferences };
}
