// 米の世界 · 安装包更新接口（App 内一键更新安装包用）
//
// GET  → 最新安装包的版本信息 + 1 小时有效的下载地址。安装包放在私有存储桶 mi-world-apk 里，不能直接列目录。
// POST → GitHub 打包流程上传新安装包。不用任何口令：只认 GitHub 签发的 OIDC 身份证明，
//        而且必须来自 Milkooooo/mi-world-app 仓库（按仓库 ID 认，改名也不怕）的 main 分支。
//
// 只读写存储桶 mi-world-apk，不碰数据库里的任何创作资料。
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";

const BUCKET = "mi-world-apk";
const REPO_ID = "1505624280"; // Milkooooo/mi-world-app
const REF = "refs/heads/main";
const ISSUER = "https://token.actions.githubusercontent.com";
const AUDIENCE = "mi-world-apk";
const KEEP = 3; // 存储桶里保留最近几个安装包
const MAX_BYTES = 100 * 1024 * 1024;
const LINK_TTL = 3600;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });

const jwks = createRemoteJWKSet(new URL(ISSUER + "/.well-known/jwks"));
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

type Latest = { version: string; code: number; size: number; sha256: string; notes: string; file: string; published_at: string };

async function readLatest(): Promise<Latest | null> {
  const { data, error } = await sb.storage.from(BUCKET).download("latest.json");
  if (error || !data) return null;
  try { return JSON.parse(await data.text()); } catch { return null; }
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

async function handleGet() {
  const latest = await readLatest();
  if (!latest) return json(404, { error: "云端还没有安装包" });
  const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(latest.file, LINK_TTL);
  if (error || !data?.signedUrl) throw new Error("生成下载地址失败：" + (error?.message || "未知原因"));
  const { file: _file, ...pub } = latest;
  return json(200, { ...pub, url: data.signedUrl, url_expires_in: LINK_TTL });
}

async function handlePost(req: Request) {
  // 先把请求体读完再回话：请求体还在传的时候就回 401，连接会卡死（实测 200KB 以上必卡）
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > MAX_BYTES) return json(413, { error: "安装包太大" });
  const buf = new Uint8Array(await req.arrayBuffer());

  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  let claims: Record<string, unknown>;
  try {
    ({ payload: claims } = await jwtVerify(token, jwks, { issuer: ISSUER, audience: AUDIENCE }));
  } catch (e) {
    return json(401, { error: "身份证明无效：" + (e as Error).message });
  }
  if (String(claims.repository_id) !== REPO_ID || claims.ref !== REF) {
    return json(403, { error: "只接受 mi-world-app 仓库 main 分支打出来的安装包" });
  }

  const q = new URL(req.url).searchParams;
  const version = (q.get("version") || "").trim();
  const code = Number(q.get("code"));
  const sha = (q.get("sha256") || "").toLowerCase();
  const notes = (q.get("notes") || "").slice(0, 500);
  if (!/^[\w.+-]{1,60}$/.test(version) || !Number.isSafeInteger(code) || code <= 0 || !/^[0-9a-f]{64}$/.test(sha)) {
    return json(400, { error: "参数不对（version / code / sha256）" });
  }

  if (buf.length < 1000 || buf.length > MAX_BYTES) return json(400, { error: "安装包大小不对：" + buf.length });
  if (!(buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 3 && buf[3] === 4)) return json(400, { error: "上传的不是安装包" });
  const digest = hex(await crypto.subtle.digest("SHA-256", buf));
  if (digest !== sha) return json(400, { error: "校验值对不上，上传可能不完整" });

  const latest = await readLatest();
  if (latest && Number(latest.code) > code) return json(409, { error: "云端已有更新的安装包 " + latest.version });

  const file = `apk/mi-world-${version.replace(/[^\w.-]/g, "_")}.apk`;
  const up = await sb.storage.from(BUCKET).upload(file, buf, {
    contentType: "application/vnd.android.package-archive",
    upsert: true,
  });
  if (up.error) throw new Error("存安装包失败：" + up.error.message);

  const meta: Latest = { version, code, size: buf.length, sha256: sha, notes, file, published_at: new Date().toISOString() };
  const m = await sb.storage.from(BUCKET).upload("latest.json", new Blob([JSON.stringify(meta)], { type: "application/json" }), {
    contentType: "application/json",
    cacheControl: "0",
    upsert: true,
  });
  if (m.error) throw new Error("更新版本信息失败：" + m.error.message);

  // 只留最近几个安装包
  const { data: list } = await sb.storage.from(BUCKET).list("apk", { limit: 100, sortBy: { column: "created_at", order: "desc" } });
  const old = (list || []).map((f) => "apk/" + f.name).filter((p) => p !== file).slice(KEEP - 1);
  if (old.length) await sb.storage.from(BUCKET).remove(old);

  return json(200, { ok: true, ...meta, removed: old });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    if (req.method === "GET") return await handleGet();
    if (req.method === "POST") return await handlePost(req);
    await req.arrayBuffer().catch(() => {});
    return json(405, { error: "不支持的请求方式" });
  } catch (e) {
    return json(500, { error: String((e as Error)?.message || e) });
  }
});
