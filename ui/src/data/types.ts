// 云端表的行结构（只列界面用到的字段；其余字段原样保留在快照里）。
export type Row = { id?: string; [k: string]: unknown };

export type AppMeta = Row & { current_revision: number | string | null; schema_version?: string | null };
export type Project = Row & { id: string; code: string | null; name: string; short_name: string | null; description: string | null; project_status: string | null; current_checkpoint: string | null };
export type World = Row & { id: string; project_id: string | null; code: string | null; name: string; world_kind: string | null; parent_world_id: string | null; canon_level: string | null; description: string | null; status: string | null };
export type Character = Row & { id: string; project_id: string | null; canonical_name: string; display_name: string | null; aliases: string[] | null; role_label: string | null; status: string | null };
export type TimelineEvent = Row & { id: string; project_id: string | null; world_id: string | null; title: string; story_order: number | string | null; summary: string | null };
export type Relationship = Row & { id: string; project_id: string | null; world_id: string | null; name: string; relation_kind: string | null; current_stage: string | null };
export type BackfillTask = Row & { id: string; backfill_status: string | null };
export type PendingEdit = Row & { change_set_id: string; change_item_id: string; created_at: string; summary: string | null; action_label: string | null; reason: string | null; target_table: string | null; target_id: string | null; payload: unknown };
export type SortPref = Row & { scope_type: string; scope_key: string; item_id: string; position: number };
export type SearchTerm = Row & { id: string; term: string; priority: number | null };

/** 本机档案快照：键名和旧界面完全一致，新旧界面可以互相读对方存的缓存。 */
export type Archive = {
  ownerId: string;
  complete?: boolean;
  syncedAt?: string;
  meta?: AppMeta[];
  projects?: Project[];
  worlds?: World[];
  events?: TimelineEvent[];
  characters?: Character[];
  relations?: Relationship[];
  backfill?: BackfillTask[];
  pendingEdits?: PendingEdit[];
  sortPrefs?: SortPref[];
  terms?: SearchTerm[];
  memories?: Row[];
  sources?: Row[];
  [k: string]: unknown;
};
