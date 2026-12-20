// Studio: Instagram numbers for Goals (Big System Round, Part 3).
// Supabase Edge Function (Deno). Meta's Instagram API with Facebook Login (Graph API), free.
//
// Actions (POST JSON {action, brand?, token?, what?}):
//   status   -> {connected, username, last_sync_at, token_days, last_error, ready}   (never the token)
//   connect  -> owner pastes a user token: exchange for a long-lived one, find the Page + its Instagram account,
//               store the token in private.ig_tokens, fill public.ig_account, run a first sync (last 3 months)
//   sync     -> refresh the token if needed, then fetch account numbers, posts/reels/carousels, stories and their
//               insights; upsert ig_media + ig_daily; write month totals into kpi_months.engagement (src 'instagram')
//   refresh  -> refresh the long-lived token when it is older than ~50 days or ends within 10 days
//
// Auth: a signed-in team member (Supabase JWT + public.am_i_team_member()), or the daily cron with header
// x-cron-secret = CRON_SECRET (sync/refresh only, every connected brand).
// Secrets (Supabase -> Edge Functions -> Secrets): META_APP_ID, META_APP_SECRET, CRON_SECRET,
// optional ALLOWED_ORIGINS (comma list). SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY are built in.
// Deploy with verify_jwt = false: this function checks the JWT itself, and the cron call has no JWT.

import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

const GRAPH = "https://graph.facebook.com/v22.0";
const TZ = "Asia/Muscat"; // days and months are counted in the team's time zone
const DAY = 86400000;

const env = (k: string) => (Deno.env.get(k) || "").trim();
const ORIGINS = (env("ALLOWED_ORIGINS") || "https://mazkillerz.github.io").split(",").map((s) => s.trim()).filter(Boolean);

// ---------- small helpers ----------
type Json = Record<string, unknown>;
type Row = Record<string, unknown>;

function cors(req: Request): Record<string, string> {
  const o = req.headers.get("origin") || "";
  const ok = ORIGINS.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
  return {
    "Access-Control-Allow-Origin": ok ? o : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
function reply(req: Request, body: Json, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
}

/** a plain-words error the app can show as it is */
class Plain extends Error {
  kind: string;
  status: number;
  constructor(msg: string, kind = "error", status = 400) {
    super(msg);
    this.kind = kind;
    this.status = status;
  }
}

const dayOf = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ }); // YYYY-MM-DD in Oman
const monthOf = (d: Date) => dayOf(d).slice(0, 7);
const pad = (n: number) => (n < 10 ? "0" : "") + n;
function shiftMonth(k: string, n: number): string {
  const d = new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1 + n, 1));
  return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1);
}
const monthStart = (k: string) => new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, 1) - 4 * 3600000); // 00:00 Oman
const secs = (d: Date) => Math.floor(d.getTime() / 1000);
const num = (v: unknown): number | null => (typeof v === "number" && isFinite(v) ? Math.round(v) : null);

// ---------- Graph API ----------
class GraphError extends Error {
  code: number;
  sub: number;
  constructor(msg: string, code: number, sub: number) {
    super(msg);
    this.code = code;
    this.sub = sub;
  }
}
const isToken = (e: unknown) => e instanceof GraphError && [190, 102, 463, 467].includes(e.code);
const isRate = (e: unknown) => e instanceof GraphError && [4, 17, 32, 613, 80001, 80002, 80006].includes(e.code);
const isPerm = (e: unknown) => e instanceof GraphError && (e.code === 10 || (e.code >= 200 && e.code < 300));

function plainOf(e: unknown): Plain {
  if (e instanceof Plain) return e;
  if (isToken(e)) return new Plain("The Instagram connection has ended. The owner connects Instagram again in Goals with a new token.", "token");
  if (isRate(e)) return new Plain("Instagram is busy right now. Studio tries again later by itself.", "rate", 429);
  if (isPerm(e)) return new Plain("Instagram did not give permission for this. Make a new token with all the permissions in SETUP_INSTAGRAM.md, then connect again.", "permission");
  if (e instanceof GraphError) return new Plain("Instagram did not answer as expected. Studio tries again later.", "graph", 502);
  return new Plain("Could not reach Instagram. Studio tries again later.", "network", 502);
}

async function graph(path: string, params: Record<string, string | number>, token?: string): Promise<Json> {
  const u = new URL(path.startsWith("http") ? path : GRAPH + path);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, String(v));
  if (token) u.searchParams.set("access_token", token);
  let last: unknown = null;
  for (let tries = 0; tries < 3; tries++) {
    try {
      const r = await fetch(u, { signal: AbortSignal.timeout(20000) });
      const j = (await r.json().catch(() => ({}))) as Json;
      const err = j.error as Json | undefined;
      if (!r.ok || err) {
        const ge = new GraphError(String(err?.message || "HTTP " + r.status), Number(err?.code || 0), Number(err?.error_subcode || 0));
        // 1 and 2 are Meta's "try again" errors; 5xx too
        if ((ge.code === 1 || ge.code === 2 || r.status >= 500) && tries < 2) {
          last = ge;
          await new Promise((res) => setTimeout(res, 800 * (tries + 1)));
          continue;
        }
        throw ge;
      }
      return j;
    } catch (e) {
      if (e instanceof GraphError) throw e;
      last = e; // network / timeout
      if (tries < 2) await new Promise((res) => setTimeout(res, 800 * (tries + 1)));
    }
  }
  throw last;
}

/** every page of a list endpoint, stopping when `stop(item)` says so or the time runs out */
async function pages(path: string, params: Record<string, string | number>, token: string, stop: (x: Json) => boolean, until: number): Promise<Json[]> {
  const out: Json[] = [];
  let j = await graph(path, params, token);
  for (let guard = 0; guard < 40; guard++) {
    const data = (j.data as Json[]) || [];
    let done = false;
    for (const x of data) {
      if (stop(x)) { done = true; break; }
      out.push(x);
    }
    const next = (j.paging as Json | undefined)?.next as string | undefined;
    if (done || !next || Date.now() > until) break;
    j = await graph(next, {});
  }
  return out;
}

/** one media's insights: all metrics in one call; if Instagram refuses one (deprecated / not for this type), ask one by one */
async function insights(id: string, metrics: string[], token: string): Promise<Record<string, number>> {
  const read = (j: Json) => {
    const o: Record<string, number> = {};
    for (const m of (j.data as Json[]) || []) {
      const vals = m.values as Json[] | undefined, tv = m.total_value as Json | undefined;
      const v = num(vals && vals[0] ? vals[0].value : tv ? tv.value : null);
      if (v != null) o[String(m.name)] = v;
    }
    return o;
  };
  try {
    return read(await graph("/" + id + "/insights", { metric: metrics.join(",") }, token));
  } catch (e) {
    if (isToken(e) || isRate(e)) throw e;
    const o: Record<string, number> = {};
    for (const m of metrics) {
      try { Object.assign(o, read(await graph("/" + id + "/insights", { metric: m }, token))); }
      catch (e2) { if (isToken(e2) || isRate(e2)) throw e2; /* not supported for this media: skip it */ }
    }
    return o;
  }
}

// ---------- Supabase ----------
const admin = (): SupabaseClient =>
  createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });

async function isMember(req: Request): Promise<boolean> {
  const auth = req.headers.get("authorization") || "";
  const jwt = auth.replace(/^Bearer\s+/i, "");
  if (!jwt) return false;
  const c = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: "Bearer " + jwt } },
  });
  const { data: u, error: ue } = await c.auth.getUser(jwt);
  if (ue || !u?.user) return false;
  const { data, error } = await c.rpc("am_i_team_member");
  return !error && data === true;
}

type Tokens = { brand: string; access_token: string; page_token: string | null; expires_at: string | null; data_expires_at: string | null; refreshed_at: string };
type Account = { brand: string; ig_user_id: string | null; page_id: string | null; username: string | null; last_sync_at: string | null; last_full_sync_at: string | null; last_error: string | null; token_expires_at: string | null; connected_at: string | null };

async function getTokens(db: SupabaseClient, brand: string): Promise<Tokens | null> {
  // the private schema is not served by the API: read through a service-role-only function (migration 20261220080000)
  const { data, error } = await db.rpc("ig_token_get", { p_brand: brand });
  if (error) throw new Plain("Instagram is not set up in the database yet. The migration has to be applied first.", "setup", 500);
  return ((data as Tokens[] | null) || [])[0] || null;
}
async function getAccount(db: SupabaseClient, brand: string): Promise<Account | null> {
  const { data, error } = await db.from("ig_account").select("*").eq("brand", brand).maybeSingle();
  if (error) throw new Plain("Instagram is not set up in the database yet. The migration has to be applied first.", "setup", 500);
  return data as Account | null;
}
async function setAccount(db: SupabaseClient, brand: string, patch: Row) {
  await db.from("ig_account").upsert({ brand, ...patch, updated_at: new Date().toISOString() }, { onConflict: "brand" });
}

function appKeys() {
  const id = env("META_APP_ID"), secret = env("META_APP_SECRET");
  if (!id || !secret) throw new Plain("The Instagram app keys are not in Supabase yet (META_APP_ID and META_APP_SECRET). See SETUP_INSTAGRAM.md, step 8.", "setup", 500);
  return { id, secret };
}

/** when a token stops working: its own end, and Meta's data-access end (about 90 days after the last login) */
async function tokenDates(token: string): Promise<{ expires: string | null; data: string | null }> {
  const { id, secret } = appKeys();
  try {
    const j = await graph("/debug_token", { input_token: token, access_token: id + "|" + secret });
    const d = (j.data || {}) as Json;
    const t = (s: unknown) => (typeof s === "number" && s > 0 ? new Date(s * 1000).toISOString() : null);
    return { expires: t(d.expires_at), data: t(d.data_access_expires_at) };
  } catch (_) {
    return { expires: null, data: null };
  }
}

async function longLived(token: string): Promise<{ token: string; expiresAt: string | null }> {
  const { id, secret } = appKeys();
  const j = await graph("/oauth/access_token", { grant_type: "fb_exchange_token", client_id: id, client_secret: secret, fb_exchange_token: token });
  const t = String(j.access_token || "");
  if (!t) throw new Plain("Meta did not give a long-lived token. Make a new token and try again.", "token");
  const exp = num(j.expires_in);
  return { token: t, expiresAt: exp ? new Date(Date.now() + exp * 1000).toISOString() : null };
}

/** the Facebook Page that has an Instagram professional account, and the Page's own token */
async function findPage(userToken: string): Promise<{ pageId: string; pageToken: string | null; igId: string; username: string | null }> {
  const j = await graph("/me/accounts", { fields: "id,name,access_token,instagram_business_account{id,username}", limit: 100 }, userToken);
  const list = (j.data as Json[]) || [];
  const hit = list.find((p) => p.instagram_business_account);
  if (!hit) {
    throw new Plain(
      list.length
        ? "None of your Facebook Pages has an Instagram professional account linked. Link Instagram to the Page (Meta Business Suite → Settings → Linked accounts), then connect again."
        : "This token sees no Facebook Page. When you make the token, tick your Page and the permissions pages_show_list and pages_read_engagement (and business_management if the Page is in a Business portfolio).",
      "page",
    );
  }
  const ig = hit.instagram_business_account as Json;
  return { pageId: String(hit.id), pageToken: (hit.access_token as string) || null, igId: String(ig.id), username: (ig.username as string) || null };
}

function whenEnds(t: { page_token: string | null; expires_at: string | null; data_expires_at: string | null }): string | null {
  // a Page token made from a long-lived user token has no end of its own; Meta's data-access date still applies
  const cands = [t.page_token ? null : t.expires_at, t.data_expires_at].filter(Boolean) as string[];
  if (!cands.length) return t.expires_at;
  return cands.sort()[0];
}

// ---------- actions ----------
async function status(db: SupabaseClient, brand: string): Promise<Json> {
  const ready = !!(env("META_APP_ID") && env("META_APP_SECRET"));
  const a = await getAccount(db, brand);
  const t = await getTokens(db, brand);
  const connected = !!(a && a.ig_user_id && t);
  const ends = a?.token_expires_at ? Date.parse(a.token_expires_at) : NaN;
  return {
    ok: true,
    ready,
    connected,
    username: a?.username || null,
    connected_at: a?.connected_at || null,
    last_sync_at: a?.last_sync_at || null,
    last_full_sync_at: a?.last_full_sync_at || null,
    token_days: isFinite(ends) ? Math.floor((ends - Date.now()) / DAY) : null,
    last_error: a?.last_error || null,
  };
}

async function connect(db: SupabaseClient, brand: string, pasted: string): Promise<Json> {
  const raw = String(pasted || "").trim().replace(/^Bearer\s+/i, "");
  if (!/^[A-Za-z0-9|_\-.]{20,}$/.test(raw)) throw new Plain("That does not look like a token. Copy the whole token from Graph API Explorer and paste it again.", "input");
  appKeys();
  let ll: { token: string; expiresAt: string | null };
  try { ll = await longLived(raw); }
  catch (e) {
    if (e instanceof Plain) throw e;
    if (isToken(e) || (e instanceof GraphError && e.code === 100)) throw new Plain("This token did not work (it may have ended). Make a new one in Graph API Explorer and paste it again.", "token");
    throw plainOf(e);
  }
  const page = await findPage(ll.token).catch((e) => { throw plainOf(e); });
  const d = await tokenDates(ll.token);
  const row = { brand, access_token: ll.token, page_token: page.pageToken, expires_at: d.expires || ll.expiresAt, data_expires_at: d.data, refreshed_at: new Date().toISOString() };
  const { error } = await db.rpc("ig_token_put", { p_row: row });
  if (error) throw new Plain("Could not keep the token safe in the database. The migration has to be applied first.", "setup", 500);
  await setAccount(db, brand, { ig_user_id: page.igId, page_id: page.pageId, username: page.username, connected_at: new Date().toISOString(), last_error: null, token_expires_at: whenEnds(row) });
  let first: Json = {};
  try { first = await sync(db, brand, "all", 3); } catch (e) { first = { ok: false, message: plainOf(e).message }; }
  return { ...(await status(db, brand)), first };
}

async function refresh(db: SupabaseClient, brand: string, force = false): Promise<Tokens> {
  const t = await getTokens(db, brand);
  if (!t) throw new Plain("Instagram is not connected yet. The owner connects it in Goals.", "notconnected", 409);
  const age = Date.now() - Date.parse(t.refreshed_at || "1970-01-01");
  const left = t.expires_at ? Date.parse(t.expires_at) - Date.now() : Infinity;
  const dleft = t.data_expires_at ? Date.parse(t.data_expires_at) - Date.now() : Infinity;
  if (!force && age < 50 * DAY && left > 10 * DAY && dleft > 10 * DAY) return t;
  try {
    const ll = await longLived(t.access_token);
    let pageToken = t.page_token;
    try { pageToken = (await findPage(ll.token)).pageToken || pageToken; } catch (_) { /* keep the old Page token */ }
    const d = await tokenDates(ll.token);
    const row = { brand, access_token: ll.token, page_token: pageToken, expires_at: d.expires || ll.expiresAt, data_expires_at: d.data || t.data_expires_at, refreshed_at: new Date().toISOString() };
    const { error: pe } = await db.rpc("ig_token_put", { p_row: row });
    if (pe) throw new Plain("Could not keep the new token in the database.", "setup", 500);
    await setAccount(db, brand, { token_expires_at: whenEnds(row) });
    return row as Tokens;
  } catch (e) {
    // the Page token may still work: carry on with it, but say it once in last_error when the user token is the only way in
    if (!t.page_token) throw plainOf(e);
    return t;
  }
}

const FEED = ["reach", "likes", "comments", "saved", "shares", "views", "total_interactions"];
const REEL = ["reach", "likes", "comments", "saved", "shares", "views", "total_interactions", "ig_reels_avg_watch_time"];
const STORY = ["reach", "replies", "shares", "views", "total_interactions"];
const MEDIA_FIELDS = "id,caption,media_type,media_product_type,timestamp,permalink,thumbnail_url,media_url,like_count,comments_count";

function kindOf(m: Json): "post" | "reel" | "story" | "carousel" {
  if (m.media_product_type === "STORY") return "story";
  if (m.media_product_type === "REELS") return "reel";
  if (m.media_type === "CAROUSEL_ALBUM") return "carousel";
  return "post";
}

async function sync(db: SupabaseClient, brand: string, what: "all" | "stories" = "all", months = 2): Promise<Json> {
  const until = Date.now() + 100000; // stay well inside the function's time limit; the next run picks up the rest
  const acc = await getAccount(db, brand);
  if (!acc || !acc.ig_user_id) throw new Plain("Instagram is not connected yet. The owner connects it in Goals.", "notconnected", 409);
  let tok: Tokens;
  try { tok = await refresh(db, brand); }
  catch (e) { const p = plainOf(e); await setAccount(db, brand, { last_error: p.message }); throw p; }
  const token = tok.page_token || tok.access_token, ig = acc.ig_user_id;
  const now = new Date(), today = dayOf(now), cur = monthOf(now);
  const first = !acc.last_full_sync_at;
  const span = Math.max(1, first ? Math.max(months, 3) : months);
  const since = monthStart(shiftMonth(cur, -(span - 1)));
  const notes: string[] = [];
  const media: Row[] = [];
  const daily: Record<string, Row> = {};

  try {
    if (what === "all") {
      // followers today (the account's count); reach per day; profile views per day
      try {
        const p = await graph("/" + ig, { fields: "followers_count,media_count,username" }, token);
        daily[today] = { brand, day: today, followers: num(p.followers_count) };
        if (p.username && p.username !== acc.username) await setAccount(db, brand, { username: p.username });
      } catch (e) { if (isToken(e) || isRate(e)) throw e; notes.push("followers"); }

      const back = first ? 28 : 3; // Instagram keeps account numbers per day for about 2 years; the first run fills 4 weeks
      try {
        const j = await graph("/" + ig + "/insights", { metric: "reach", period: "day", since: secs(new Date(now.getTime() - back * DAY)), until: secs(now) }, token);
        for (const m of (j.data as Json[]) || []) {
          for (const v of (m.values as Json[]) || []) {
            const day = dayOf(new Date(Date.parse(String(v.end_time)) - DAY / 2)); // end_time is the end of the day
            daily[day] = { ...(daily[day] || { brand, day }), reach: num(v.value) };
          }
        }
      } catch (e) { if (isToken(e) || isRate(e)) throw e; notes.push("daily reach"); }
      for (let i = 1; i <= 2 && Date.now() < until; i++) {
        const end = new Date(now.getTime() - (i - 1) * DAY), start = new Date(end.getTime() - DAY), day = dayOf(start);
        try {
          const j = await graph("/" + ig + "/insights", { metric: "profile_views", period: "day", metric_type: "total_value", since: secs(start), until: secs(end) }, token);
          const m = ((j.data as Json[]) || [])[0];
          const v = m ? num((m.total_value as Json | undefined)?.value) : null;
          if (v != null) daily[day] = { ...(daily[day] || { brand, day }), profile_views: v };
        } catch (e) { if (isToken(e) || isRate(e)) throw e; }
      }

      // posts, reels and carousels from the window; numbers for anything from the last 5 weeks or never read before
      const list = await pages("/" + ig + "/media", { fields: MEDIA_FIELDS, limit: 50 }, token, (x) => Date.parse(String(x.timestamp)) < since.getTime(), until);
      const known = new Map<string, Row>();
      for (let i = 0; i < list.length; i += 200) {
        const ids = list.slice(i, i + 200).map((x) => String(x.id));
        const { data } = await db.from("ig_media").select("id,fetched_at,reach").in("id", ids);
        (data || []).forEach((r: Row) => known.set(String(r.id), r));
      }
      for (const m of list) {
        if (Date.now() > until) { notes.push("time"); break; }
        const kind = kindOf(m), at = Date.parse(String(m.timestamp)), old = known.get(String(m.id));
        const fresh = now.getTime() - at < 35 * DAY || !old || old.reach == null;
        let ins: Record<string, number> = {};
        if (fresh) {
          try { ins = await insights(String(m.id), kind === "reel" ? REEL : FEED, token); }
          catch (e) { if (isToken(e) || isRate(e)) throw e; }
        }
        media.push({
          id: String(m.id), brand, kind, posted_at: new Date(at).toISOString(), caption: (m.caption as string) || null, permalink: (m.permalink as string) || null,
          thumb_url: (m.thumbnail_url as string) || (m.media_type === "VIDEO" ? null : (m.media_url as string)) || null,
          likes: num(m.like_count) ?? ins.likes ?? null, comments: num(m.comments_count) ?? ins.comments ?? null,
          ...(fresh ? { reach: ins.reach ?? null, saves: ins.saved ?? null, shares: ins.shares ?? null, views: ins.views ?? null, plays: ins.plays ?? null, raw: ins } : {}),
        });
      }
    }

    // stories: only the last 24 hours are listed, so this also runs every few hours
    try {
      const st = await pages("/" + ig + "/stories", { fields: "id,caption,media_type,media_product_type,timestamp,permalink,thumbnail_url,media_url" }, token, () => false, until);
      for (const s of st) {
        if (Date.now() > until) { notes.push("time"); break; }
        let ins: Record<string, number> = {};
        const nav: Record<string, number> = {};
        try { ins = await insights(String(s.id), STORY, token); } catch (e) { if (isToken(e) || isRate(e)) throw e; }
        try {
          const j = await graph("/" + s.id + "/insights", { metric: "navigation", breakdown: "story_navigation_action_type" }, token);
          const m = ((j.data as Json[]) || [])[0];
          const res = (((m?.total_value as Json | undefined)?.breakdowns as Json[] | undefined)?.[0]?.results as Json[] | undefined) || [];
          for (const r of res) nav[String(((r.dimension_values as string[]) || [])[0])] = num(r.value) ?? 0;
        } catch (e) { if (isToken(e) || isRate(e)) throw e; }
        media.push({
          id: String(s.id), brand, kind: "story", posted_at: new Date(Date.parse(String(s.timestamp))).toISOString(), caption: (s.caption as string) || null,
          permalink: (s.permalink as string) || null, thumb_url: (s.thumbnail_url as string) || (s.media_url as string) || null,
          reach: ins.reach ?? null, shares: ins.shares ?? null, views: ins.views ?? null, replies: ins.replies ?? null,
          exits: nav.tap_exit ?? null, taps_forward: nav.tap_forward ?? null, raw: { ...ins, navigation: nav },
        });
      }
    } catch (e) { if (isToken(e) || isRate(e)) throw e; notes.push("stories"); }
  } catch (e) {
    const p = plainOf(e);
    await saveAll(db, media, Object.values(daily)); // keep what arrived before the stop
    await setAccount(db, brand, { last_error: p.message, last_sync_at: new Date().toISOString() });
    throw p;
  }

  await saveAll(db, media, Object.values(daily));
  let monthsDone: string[] = [];
  if (what === "all") monthsDone = await monthTotals(db, brand, token, ig, acc.last_full_sync_at, span, cur);
  const at = new Date().toISOString();
  await setAccount(db, brand, { last_sync_at: at, ...(what === "all" ? { last_full_sync_at: at } : {}), last_error: null });
  return { ok: true, media: media.length, months: monthsDone, skipped: [...new Set(notes)] };
}

/** upsert without wiping a number we could not read this time: merge with the stored row first */
async function saveAll(db: SupabaseClient, media: Row[], daily: Row[]) {
  const cols = ["reach", "likes", "comments", "saves", "shares", "views", "plays", "replies", "exits", "taps_forward", "caption", "permalink", "thumb_url"];
  for (let i = 0; i < media.length; i += 200) {
    const part = media.slice(i, i + 200);
    const { data } = await db.from("ig_media").select("*").in("id", part.map((m) => m.id));
    const old = new Map<string, Row>((data || []).map((r: Row) => [String(r.id), r]));
    const rows = part.map((m) => {
      const o = old.get(String(m.id)) || {};
      const r: Row = { ...o, ...m, fetched_at: new Date().toISOString() };
      for (const c of cols) if (r[c] == null && o[c] != null) r[c] = o[c];
      if (!m.raw && o.raw) r.raw = o.raw;
      if (!r.raw) r.raw = {};
      return r;
    });
    const { error } = await db.from("ig_media").upsert(rows, { onConflict: "id" });
    if (error) throw new Plain("Could not save the Instagram numbers. The migration has to be applied first.", "setup", 500);
  }
  if (daily.length) {
    const brand = daily[0].brand, days = daily.map((d) => d.day);
    const { data } = await db.from("ig_daily").select("*").eq("brand", brand).in("day", days);
    const old = new Map<string, Row>((data || []).map((r: Row) => [String(r.day), r]));
    const rows = daily.map((d) => {
      const o = old.get(String(d.day)) || {};
      return { brand: d.brand, day: d.day, followers: d.followers ?? o.followers ?? null, reach: d.reach ?? o.reach ?? null, profile_views: d.profile_views ?? o.profile_views ?? null, fetched_at: new Date().toISOString() };
    });
    await db.from("ig_daily").upsert(rows, { onConflict: "brand,day" });
  }
}

/** month totals into kpi_months.engagement with src 'instagram'.
 *  A number typed by hand after the last full import is kept (the hand wins until the next import), like Goals always did. */
async function monthTotals(db: SupabaseClient, brand: string, token: string, ig: string, lastFull: string | null, span: number, cur: string): Promise<string[]> {
  const day = +dayOf(new Date()).slice(8, 10);
  const keys = Array.from({ length: Math.max(span, day <= 7 ? 2 : 1) }, (_, i) => shiftMonth(cur, -i)); // the first week also closes last month
  const done: string[] = [];
  for (const k of keys) {
    const from = monthStart(k), to = monthStart(shiftMonth(k, 1));
    const { data: med } = await db.from("ig_media").select("kind,likes,comments,saves,shares").eq("brand", brand).gte("posted_at", from.toISOString()).lt("posted_at", to.toISOString());
    const { data: days } = await db.from("ig_daily").select("day,followers,reach").eq("brand", brand).gte("day", k + "-01").lt("day", shiftMonth(k, 1) + "-01").order("day");
    const feed = (med || []).filter((m: Row) => m.kind !== "story");
    const sum = (c: string) => (feed.some((m: Row) => m[c] != null) ? feed.reduce((a: number, m: Row) => a + (Number(m[c]) || 0), 0) : null);
    const fl = (days || []).filter((d: Row) => d.followers != null);
    let reach: number | null = null;
    try { // unique accounts reached in the month (Instagram allows ranges up to 30 days; a 31-day month falls back below)
      const end = new Date(Math.min(to.getTime(), Date.now()));
      const j = await graph("/" + ig + "/insights", { metric: "reach", period: "day", metric_type: "total_value", since: secs(from), until: secs(end) }, token);
      const m = ((j.data as Json[]) || [])[0];
      reach = m ? num((m.total_value as Json | undefined)?.value) : null;
    } catch (e) { if (isToken(e)) throw plainOf(e); }
    // fallback: the sum of daily reach, only when every day of the month (so far) is there, never a half month
    const rd = (days || []).filter((d: Row) => d.reach != null);
    const want = k === cur ? Math.max(1, +dayOf(new Date()).slice(8, 10) - 1) : new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7), 0)).getUTCDate();
    if (reach == null && rd.length >= want) reach = rd.reduce((a: number, d: Row) => a + (Number(d.reach) || 0), 0);
    const vals: Record<string, number | null> = {
      reach, likes: sum("likes"), comments: sum("comments"), saves: sum("saves"), shares: sum("shares"),
      followers: fl.length ? Number(fl[fl.length - 1].followers) : null,
    };
    const { data: row } = await db.from("kpi_months").select("id,engagement").eq("brand", brand).eq("month", k).maybeSingle();
    const eng: Record<string, Json> = { ...((row?.engagement as Record<string, Json>) || {}) };
    const at = new Date().toISOString(), lastT = lastFull ? Date.parse(lastFull) : 0;
    let changed = false;
    for (const [key, v] of Object.entries(vals)) {
      if (v == null) continue;
      const e = eng[key];
      if (e && e.src === "manual" && Date.parse(String(e.at || 0)) > lastT) continue; // typed by hand since the last import: keep it
      if (e && e.src === "instagram" && Number(e.v) === v) continue;
      eng[key] = { v, src: "instagram", at };
      changed = true;
    }
    if (!changed) continue;
    if (row) await db.from("kpi_months").update({ engagement: eng, updated_at: at }).eq("id", row.id);
    else await db.from("kpi_months").insert({ brand, month: k, targets: {}, engagement: eng, note: "", author: "Instagram" });
    done.push(k);
  }
  return done;
}

// ---------- entry ----------
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return reply(req, { ok: false, message: "Use POST." }, 405);
  let body: Json = {};
  try { body = (await req.json()) as Json; } catch (_) { /* empty body */ }
  const action = String(body.action || "status");
  const db = admin();
  try {
    const cronSecret = env("CRON_SECRET"), sent = req.headers.get("x-cron-secret") || "";
    if (sent) {
      if (!cronSecret || sent !== cronSecret) return reply(req, { ok: false, message: "Not allowed." }, 401);
      if (action !== "sync" && action !== "refresh") return reply(req, { ok: false, message: "Not allowed." }, 403);
      const { data } = await db.from("ig_account").select("brand").not("ig_user_id", "is", null);
      const out: Json = {};
      for (const r of (data || []) as Row[]) {
        const b = String(r.brand);
        try { out[b] = action === "refresh" ? (await refresh(db, b), { ok: true }) : await sync(db, b, body.what === "stories" ? "stories" : "all"); }
        catch (e) { out[b] = { ok: false, message: plainOf(e).message }; }
      }
      return reply(req, { ok: true, brands: out });
    }
    if (!(await isMember(req))) return reply(req, { ok: false, message: "Sign in to your team first." }, 401);
    const brand = String(body.brand || "").trim();
    if (!/^[a-z0-9_-]{1,40}$/i.test(brand)) return reply(req, { ok: false, message: "Missing brand." }, 400);
    if (action === "status") return reply(req, await status(db, brand));
    if (action === "connect") return reply(req, await connect(db, brand, String(body.token || "")));
    if (action === "sync") return reply(req, { ...(await sync(db, brand, body.what === "stories" ? "stories" : "all", 2)), status: await status(db, brand) });
    if (action === "refresh") { await refresh(db, brand, true); return reply(req, await status(db, brand)); }
    return reply(req, { ok: false, message: "Unknown action." }, 400);
  } catch (e) {
    const p = plainOf(e);
    if (!(e instanceof Plain) && !(e instanceof GraphError)) console.error("instagram-sync", e);
    // plain words only, always 200: the app reads {ok:false, message} instead of a generic error
    return reply(req, { ok: false, kind: p.kind, message: p.message });
  }
});
