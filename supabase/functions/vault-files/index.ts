// vault-files: signs Cloudflare R2 URLs for Vault members.
//   { action: "upload", items: [{ kind: "audio" | "cover", contentType }] } -> { items: [{ key, url }] }
//   { action: "read", keys: [...] }                                          -> { urls: { key: url } }
//   { action: "delete", songId }                                             -> { ok: true }
// The bucket stays private; every URL expires.
import { createClient } from "npm:@supabase/supabase-js@2";
import { AwsClient } from "npm:aws4fetch@1";

const env = (name: string) => {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing secret ${name}`);
  return value;
};

const r2 = new AwsClient({
  accessKeyId: env("R2_ACCESS_KEY_ID"),
  secretAccessKey: env("R2_SECRET_ACCESS_KEY"),
  service: "s3",
  region: "auto",
});
const bucketUrl = `https://${env("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com/${env("R2_BUCKET")}`;

const AUDIO_TYPES: Record<string, string> = {
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/m4a": "m4a",
  "audio/aac": "aac",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/flac": "flac",
};
const COVER_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const KEY_PATTERN = /^(audio|covers)\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.[a-z0-9]{2,5}$/;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function presign(key: string, method: "GET" | "PUT" | "DELETE", seconds: number) {
  const url = new URL(`${bucketUrl}/${key}`);
  url.searchParams.set("X-Amz-Expires", String(seconds));
  const signed = await r2.sign(new Request(url, { method }), { aws: { signQuery: true } });
  return signed.url;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  // Act as the caller, so database row-level security applies.
  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: auth } = await db.auth.getUser();
  const user = auth?.user;
  if (!user) return json({ error: "Sign in first" }, 401);
  const { data: profile } = await db.from("profiles").select("id, is_admin").eq("id", user.id).maybeSingle();
  if (!profile) return json({ error: "Not a Vault member" }, 403);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Bad JSON" }, 400);
  }

  try {
    if (body.action === "upload") {
      const items = Array.isArray(body.items) ? body.items : [];
      if (items.length < 1 || items.length > 2) return json({ error: "1 or 2 files per call" }, 400);
      const out = [];
      for (const item of items) {
        const types = item?.kind === "audio" ? AUDIO_TYPES : item?.kind === "cover" ? COVER_TYPES : null;
        const ext = types?.[item?.contentType];
        if (!ext) return json({ error: `File type not allowed: ${item?.contentType}` }, 400);
        const folder = item.kind === "audio" ? "audio" : "covers";
        const key = `${folder}/${user.id}/${crypto.randomUUID()}.${ext}`;
        out.push({ key, url: await presign(key, "PUT", 3600) });
      }
      return json({ items: out });
    }

    if (body.action === "read") {
      const keys: unknown[] = Array.isArray(body.keys) ? body.keys : [];
      if (keys.length > 300) return json({ error: "Too many keys" }, 400);
      const urls: Record<string, string> = {};
      for (const key of keys) {
        if (typeof key !== "string" || !KEY_PATTERN.test(key)) return json({ error: "Bad key" }, 400);
        urls[key] = await presign(key, "GET", 3600);
      }
      return json({ urls });
    }

    if (body.action === "delete") {
      const { data: song } = await db
        .from("songs")
        .select("id, uploaded_by, audio_key, cover_key")
        .eq("id", body.songId)
        .maybeSingle();
      if (!song) return json({ error: "Song not found" }, 404);
      if (song.uploaded_by !== user.id && !profile.is_admin) return json({ error: "Not your song" }, 403);
      const { error } = await db.from("songs").delete().eq("id", song.id);
      if (error) return json({ error: error.message }, 400);
      for (const key of [song.audio_key, song.cover_key]) {
        if (key && KEY_PATTERN.test(key)) await fetch(await presign(key, "DELETE", 300), { method: "DELETE" });
      }
      return json({ ok: true });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (err) {
    console.error(err);
    return json({ error: "Storage error" }, 500);
  }
});
