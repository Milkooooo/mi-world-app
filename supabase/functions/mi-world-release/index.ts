// 米の世界 · 界面版本接口（外壳热更新用）
//
// GET                     → 正式渠道（stable）当前启用的界面包。不带参数时和以前完全一样。
// GET ?channel=beta       → 测试渠道当前启用的界面包；测试渠道没有启用版本时退回正式版（fallback: true）。
// GET ...&meta=1          → 只要版本信息，不带界面包本体（外壳用来看看有没有测试版）。
// POST ?version=&notes=   → GitHub 构建流程上传测试版界面包（请求体 = gzip 过的 {version, html, css, js}）。
//                           只认 GitHub 签发的 OIDC 身份证明，而且必须来自 mi-world-app 仓库（按仓库 ID）的 main 分支。
//                           只能写测试渠道；正式渠道永远不会被这里改动。
//
// 只读写 app_releases 这张界面版本表，不碰任何创作资料。
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";
import { encodeBase64 } from "jsr:@std/encoding@1/base64";

const REPO_ID = "1505624280"; // Milkooooo/mi-world-app
const REF = "refs/heads/main";
const ISSUER = "https://token.actions.githubusercontent.com";
const AUDIENCE = "mi-world-release";
const MAX_GZ = 3 * 1024 * 1024;
const MAX_RAW = 12 * 1024 * 1024;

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

async function activeRow(channel: "stable" | "beta", meta: boolean) {
  const cols = meta ? "version,updated_at,notes,channel" : "version,bundle_b64,updated_at,notes,channel";
  const { data, error } = await sb.from("app_releases").select(cols).eq("active", true).eq("channel", channel)
    .order("updated_at", { ascending: false }).limit(1);
  if (error) throw new Error("读取版本仓失败：" + error.message);
  return (data && data[0]) as Record<string, unknown> | undefined;
}

async function handleGet(req: Request) {
  const q = new URL(req.url).searchParams;
  const wantBeta = q.get("channel") === "beta";
  const meta = q.get("meta") === "1";
  if (wantBeta) {
    const beta = await activeRow("beta", meta);
    if (beta) return json(200, beta);
  }
  const stable = await activeRow("stable", meta);
  if (!stable) throw new Error("没有启用中的云端界面版本");
  return json(200, wantBeta ? { ...stable, fallback: true } : stable);
}

async function gunzip(buf: Uint8Array): Promise<string> {
  const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"));
  const reader = stream.getReader();
  const parts: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > MAX_RAW) throw new Error("解压后太大");
    parts.push(value);
  }
  return new TextDecoder().decode(new Uint8Array(await new Blob(parts).arrayBuffer()));
}

async function handlePost(req: Request) {
  // 先把请求体读完再回话：请求体还在传的时候就回错误，连接会卡住
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > MAX_GZ) return json(413, { error: "界面包太大" });
  const buf = new Uint8Array(await req.arrayBuffer());

  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  let claims: Record<string, unknown>;
  try {
    ({ payload: claims } = await jwtVerify(token, jwks, { issuer: ISSUER, audience: AUDIENCE }));
  } catch (e) {
    return json(401, { error: "身份证明无效：" + (e as Error).message });
  }
  if (String(claims.repository_id) !== REPO_ID || claims.ref !== REF) {
    return json(403, { error: "只接受 mi-world-app 仓库 main 分支构建的界面包" });
  }

  const q = new URL(req.url).searchParams;
  const version = (q.get("version") || "").trim();
  const notes = (q.get("notes") || "").slice(0, 500);
  if (!/^\d[\w.+-]{0,59}$/.test(version)) return json(400, { error: "版本号格式不对" });
  if (buf.length < 500 || buf.length > MAX_GZ || buf[0] !== 0x1f || buf[1] !== 0x8b) return json(400, { error: "请求体不是 gzip 界面包" });

  let b: Record<string, unknown>;
  try {
    b = JSON.parse(await gunzip(buf));
  } catch (e) {
    return json(400, { error: "界面包解不开：" + (e as Error).message });
  }
  // 和外壳 validBundle 同样的检查：外壳不认的包不放上去
  const ok = b && b.version === version && typeof b.html === "string" && b.html.length > 100 &&
    typeof b.css === "string" && b.css.length > 100 && typeof b.js === "string" && b.js.length > 1000;
  if (!ok) return json(400, { error: "界面包不完整，或版本号和包里的不一致" });

  const { data: same, error: e1 } = await sb.from("app_releases").select("id,channel").eq("version", version).limit(1);
  if (e1) throw new Error(e1.message);
  if (same?.[0] && same[0].channel !== "beta") return json(409, { error: "这个版本号已经用在正式版上了，换个版本号" });

  // 先停掉别的测试版，再启用这一个（每个渠道最多一个启用版本）
  const { error: e2 } = await sb.from("app_releases").update({ active: false, updated_at: new Date().toISOString() })
    .eq("channel", "beta").eq("active", true).neq("version", version);
  if (e2) throw new Error(e2.message);

  const row = { version, bundle_b64: encodeBase64(buf), notes, active: true, channel: "beta", updated_at: new Date().toISOString() };
  const { error: e3 } = same?.[0]
    ? await sb.from("app_releases").update(row).eq("id", same[0].id)
    : await sb.from("app_releases").insert(row);
  if (e3) throw new Error(e3.message);

  return json(200, { ok: true, channel: "beta", version, bytes: buf.length });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    if (req.method === "GET") return await handleGet(req);
    if (req.method === "POST") return await handlePost(req);
    return json(405, { error: "不支持的请求" });
  } catch (e) {
    return json(500, { error: String((e as Error)?.message || e) });
  }
});
