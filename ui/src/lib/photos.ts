// 参考图的存取：认格式、做缩略图、传原图、登记说明。
// 一张图从选中到存好，用的都是同一个编号和路径：断在哪一步，再点一次就从哪一步接着来，不会重复存。
import { ApiError, removeObject, rest, uploadObject } from '../data/api';
import type { Row } from '../data/types';
import { uuid } from './editing';

export const BUCKET = 'character-references';
export const ANGLES = ['正脸', '侧脸', '背面', '全身', '服饰', '细节', '表情', '其他'];
export const MAX_FILES = 20;
const MAX_BYTES = 20 * 1024 * 1024;
const PREVIEW_CHARS = 240_000; // 云端缩略图最长收这么多字

export type Photo = Row & { id: string; character_id: string; world_id: string | null; title: string | null; note: string | null; angle: string | null; is_primary: boolean | null; storage_path: string; original_filename?: string | null };
export type PhotoInfo = { title: string; note: string; angle: string; world_id: string | null; is_primary: boolean };
export const photoTitle = (r: Photo) => r.title || r.original_filename || '参考图';
/** 缩略图：键是 账号/图片编号 */
export const previews = new Map<string, string>();

export type Job = {
  id: string; file: File; name: string; mime: string; ext: string; preview: string;
  /** 开始传过（断在半路时，云端可能收到了、也可能没有） */
  started: boolean;
  /** 原图已经在云端了 */
  uploaded: boolean;
  /** 说明也登记好了：这张彻底存好了 */
  saved: Photo | null;
};

/** 按文件开头几个字节认格式：有些手机相册给的后缀和类型是错的 */
export async function sniff(file: Blob): Promise<{ mime: string; ext: string } | 'heic' | null> {
  const b = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const text = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (b[0] === 0x89 && text(1, 4) === 'PNG') return { mime: 'image/png', ext: 'png' };
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return { mime: 'image/webp', ext: 'webp' };
  if (text(0, 4) === 'GIF8') return { mime: 'image/gif', ext: 'gif' };
  if (text(4, 8) === 'ftyp' && /^(hei|hev|mif|msf)/.test(text(8, 12))) return 'heic';
  return null;
}

/** 缩到长边 640，存成 JPEG（透明处垫白），一档一档降画质直到够小 */
async function makePreview(file: Blob): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, 640 / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(img.naturalWidth * k));
    cv.height = Math.max(1, Math.round(img.naturalHeight * k));
    const g = cv.getContext('2d')!;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, cv.width, cv.height);
    g.drawImage(img, 0, 0, cv.width, cv.height);
    for (const q of [0.8, 0.65, 0.5, 0.35]) { const s = cv.toDataURL('image/jpeg', q); if (s.length <= PREVIEW_CHARS) return s; }
    return '';
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 选中一张图后先过一遍：太大、格式不对、打不开的，当场说清楚 */
export async function prepare(file: File): Promise<Job> {
  if (!file.size) throw new Error('这个文件是空的');
  if (file.size > MAX_BYTES) throw new Error('超过 20 MB，太大了');
  const kind = await sniff(file);
  if (kind === 'heic') throw new Error('苹果的 HEIC 格式存不了，先转成 JPG');
  if (!kind) throw new Error('只收 JPG、PNG、WebP、GIF');
  const preview = await makePreview(file).catch(() => { throw new Error('这张图打不开，可能坏了'); });
  return { id: uuid(), file, name: file.name || '参考图.' + kind.ext, mime: kind.mime, ext: kind.ext, preview, started: false, uploaded: false, saved: null };
}

const pathOf = (owner: string, characterId: string, job: Job) => `${owner}/${characterId}/${job.id}.${job.ext}`;
const find = async (id: string) => (await rest<Photo[]>('character_reference_images?select=*&id=eq.' + encodeURIComponent(id)))?.[0] || null;

export async function push(owner: string, characterId: string, job: Job, info: PhotoInfo, onProgress: (p: number) => void, signal?: AbortSignal): Promise<Photo> {
  if (job.saved) return job.saved;
  const path = pathOf(owner, characterId, job);
  if (!job.uploaded) { job.started = true; await uploadObject(BUCKET, path, job.file, job.mime, onProgress, signal); job.uploaded = true; }
  onProgress(1);
  const row = { ...info, id: job.id, owner_id: owner, character_id: characterId, storage_path: path, original_filename: job.name, mime_type: job.mime, size_bytes: job.file.size };
  // 编号已经登记过就跳过（上次其实存上了，只是没收到回信）
  const made = await rest<Photo[]>('character_reference_images?on_conflict=id', { method: 'POST', headers: { Prefer: 'return=representation,resolution=ignore-duplicates' }, body: JSON.stringify(row) });
  job.saved = made?.[0] || (await find(job.id));
  if (!job.saved) throw new ApiError('云端没有登记上这张图');
  if (job.preview) {
    previews.set(owner + '/' + job.id, job.preview);
    // 缩略图没存上不影响原图：列表会直接用原图显示
    const thumb = () => rest('character_reference_previews?on_conflict=image_id', { method: 'POST', headers: { Prefer: 'return=minimal,resolution=ignore-duplicates' }, body: JSON.stringify({ image_id: job.id, preview_data_uri: job.preview }) });
    await thumb().catch(thumb).catch(() => null);
  }
  return job.saved;
}

/** 传了一半不要了：确认云端真的没登记这张图，才把传上去的原图删掉，免得留下没人认领的文件 */
export async function discard(owner: string, characterId: string, job: Job): Promise<void> {
  if (!job.started || job.saved) return;
  if (await find(job.id)) return;
  await removeObject(BUCKET, pathOf(owner, characterId, job));
}

export async function patchPhoto(id: string, patch: Partial<PhotoInfo> & { archived?: boolean }): Promise<Photo> {
  const out = await rest<Photo[]>('character_reference_images?id=eq.' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify(patch) });
  if (!out?.[0]) throw new ApiError('云端找不到这张图了');
  return out[0];
}

/** 出错时给人看的话 */
export const plain = (e: unknown) => { const m = (e as Error)?.message || ''; return /failed to fetch|network|load failed/i.test(m) ? '网络断了' : m || '没成功'; };
