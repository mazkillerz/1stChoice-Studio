# Save audit (17 Dec 2026)

Owner's brief: saving is the most important thing in Studio and it is unreliable. A partner on iPhone (Safari and the
home-screen app) cannot save to the team; **Update** on a saved design shows **"Upload: No content provided"**.
This file is the diagnosis (written before any code changed), then every failure case with its cause, fix and what the
user sees, then how each one was checked.

---

## 1. Root cause of the iPhone bug (proved from Supabase's own logs)

Supabase's storage log for the last 24 hours has **every** upload from the iPhone, and every one failed the same way:

| Time (UTC) | Request | Content-Type | **Content-Length** | Answer |
|---|---|---|---|---|
| 16 Dec 15:53 | `POST …/<new design>/photo-0-….png` | `multipart/form-data; boundary=----WebKitFormBoundary…` | **0** | 400 No content provided |
| 16 Dec 16:14 | `POST …/<new design>/photo-0-….png` | multipart/form-data | **0** | 400 No content provided |
| 17 Dec 12:42 | `POST …/805568c9…/photo-0-….jpg` (Update of a saved Create design) | multipart/form-data | **0** | 400 No content provided |
| 17 Dec 12:50, 12:53, 13:26 ×3 | same design, same photo, tried again | multipart/form-data | **0** | 400 No content provided |

Device: `iPhone OS 18_7 … Version/26.6.2 Mobile Safari` (iOS 26), client `supabase-js-web/2.45.4`.
Every Android/computer upload in the same window was fine. There is **no** iPhone upload that arrived with a body.

**What happened, step by step**

1. In **Create**, every photo you add (camera roll, or a team asset) is kept on the phone in Studio's on-device database
   (IndexedDB, key `bimg:<id>`). When you save, Create read the photo back from there (`blobOf()` in `tools/create.js`)
   and handed that Blob to the upload.
2. `cloud.js upload()` passed the Blob to supabase-js, which wraps any Blob in a `FormData` (multipart) body.
3. **Safari cannot attach a Blob that comes out of IndexedDB to an upload.** It can *show* the photo (the page reads it
   fine), but when it builds the multipart request it sends **no bytes at all**: `Content-Length: 0`.
   (WebKit stores IndexedDB Blobs as files; the network side that writes the upload body cannot open them.)
4. Supabase receives an empty multipart body, finds no file in it, and answers **400 "No content provided"**.
5. `fail(error,'Upload')` turned that into the text **"Upload: No content provided"**, and the Save sheet printed it as is.

The size check before the upload did not catch it: a Blob read back from IndexedDB still *reports* its full size
(`blob.size > 0`), the bytes are just never sent.

**Why "for a long time", and why only him**
- Android Chrome and computers upload IndexedDB Blobs fine, so the owner never saw it.
- On iPhone the same broken path is used by: every **Create** save with a photo (always), a **tool design reopened from
  a draft** (Continue editing keeps its photos in IndexedDB), and **every save kept in "Not sent yet"** (the outbox keeps
  the whole save in IndexedDB since 2.62/2.66, so a kept save could never be delivered from an iPhone, it failed again on
  every try).
- Tool pages (Restock etc.) with a photo picked in the same visit send the picker's File, which Safari can upload,
  so those sometimes worked. That is why saving looked "random" instead of simply broken.
- **Settings → Check team saving** said everything works, because its test picture is made in memory and never goes
  through IndexedDB.

**The fix (one rule, in one place):** an upload never sends a Blob as it is. The save service first reads the bytes into
memory itself (`await blob.arrayBuffer()`; if that fails, the picture is drawn again from the editor), checks them
(not empty, same length as the Blob says, a real JPEG/PNG/WebP/audio file by its first bytes, an allowed type), and
sends **raw bytes** (an `ArrayBuffer`, no multipart `FormData`). The outbox now stores bytes too, not Blobs.

---

## 2. Every save path (before the rebuild)

| Save | Picture/file made by | Typical size | Upload | Database writes, in order |
|---|---|---|---|---|
| **New design** (tool pages: New place, Photo story, Cinematic, Collage, Split, Restock, Offer, Carousel, Highlight) | photos: the original picked File (JPEG/PNG/WebP), or `canvas.toBlob` JPEG 0.95 (HEIC, cut-outs = PNG); cover: 360 px `toBlob` JPEG 0.85 | photo 0.3–5 MB (≤12 MP), cover 15–40 kB | `teamSend` → outbox write-ahead (IndexedDB) → `cloud.saveDesign` → supabase-js `upload()` (Blob → multipart FormData, XHR) | photos → cover → `designs` upsert → `design_collections` upsert/delete → collection cover → tidy old files |
| **Update** existing design | same; unchanged photos are not re-sent (`{path}`) | same | same, `x-upsert` | photos → cover → read old row → `design_versions` insert (keep old) → `designs` upsert → collections → prune versions (20) → tidy |
| **Save as copy** | same as new, new id | same | same | same as new |
| **Save to phone only** | `renderPage`/`exportFrame`: `canvas.toBlob` PNG at 2× (2160×3840 story), then 1.5×, 1× if the phone runs out of memory | 3–15 MB PNG | none: share sheet (phone) or download (computer) | none |
| **Save to team with a collection** | as new/update | | | collections required in the sheet; `setDesignCollections` upserts by name (a deleted collection is made again) |
| **Templates** (tool "Keep the photos" off, Create "Save as a team template") | cover only, photos become spots | cover 15–40 kB | as above | as new/update, `kind='template'` |
| **Restock / Photo story / Collage** | tool pages (above); Collage sends up to 9 photos | | | |
| **Create** (any template or blank) | photos: **read back from IndexedDB `bimg:`** (or JPEG 0.95 re-encode); cover 360 px JPEG | | same as tool pages | same |
| **Video editor** | cover only (360×640 JPEG); clips stay on the phone, the recipe is saved | cover 20 kB | same | same; MP4 goes to the phone via share/download |
| **Team assets** (add, edit picture) | `canvas.toBlob` PNG (≤2048 px), preview PNG 256 px, original JPEG/PNG, settings PNG | 0.2–3 MB | `cloud.saveTeamAsset` → `upload()` ×4 | files → `team_assets` insert/update; on failure the new files are removed |
| **Ideas: picture** | `createImageBitmap` → JPEG 0.82 ≤1600 px; **falls back to the original file** (HEIC on Android is then refused by the bucket) | 0.1–0.5 MB | `cloud.saveIdea` → `upload()` | file → `ideas` upsert → old file removed |
| **Voice notes** (idea and reply) | `MediaRecorder` (WebM/Opus, or MP4/AAC on older Safari) | 20–500 kB | `upload()` | file → `ideas`/`idea_notes` row |
| **Redraw cover** / quiet cover heal | 360 px JPEG | 20 kB | `cloud.setThumb` → `upload()` | file → `designs.thumb_path` → old cover removed |
| **Outbox** ("Not sent yet") | the whole save, **as Blobs in IndexedDB** | | `outboxFlush` → `saveDesign` with Blobs read back from IndexedDB | same as the save it holds |

Server side (checked in the project): bucket `studio` is private, 25 MB per file, types allowed: `image/png, image/jpeg,
image/webp, audio/mp4, audio/mpeg, audio/webm, audio/aac, audio/ogg`. Row-level security: every table and the bucket
allow select/insert/update/delete to any signed-in **team member** (the shared team login is one), so RLS is **not** a
cause. One leftover policy `tmp claude nov26 thumbs` (INSERT, `with check false`) is *permissive*, so it changes nothing;
left as is. Data check: 0 designs with a missing cover or photo, 0 versions with a missing cover; 4 old orphan files
(Oct 29, Nov 13, ~0.8 MB) from half-finished saves, left in place. The service worker never touches Supabase requests or
uploads (only GETs of the site), so it is not involved.

---

## 3. Other weaknesses found (all fixed or handled in the rebuild)

1. **Raw errors** reach the screen: `"Upload: No content provided"`, `"Save design: …"`, `"mime type image/heic is not
   supported"`, `"The object exceeded the maximum allowed size"` (Create shows `err.message`, tool pages pass our own
   messages through `teamErr` unchanged; team assets/ideas say "check your connection" for everything).
2. **No retry with backoff**: an upload is tried twice at most; a dropped DB write is not retried.
3. **No check that the upload arrived** before the row is written (the row could point at a file that never landed).
4. **A failed row write is never cleaned up** once it was sent (`rowSent` is set before the request, so even a clear
   "no" from the server leaves the new files).
5. **The tidy step can remove another phone's fresh files** if two people save the same design at the same moment
   (it deletes everything in the folder that its own row does not use).
6. **No warning when a teammate updated the design** since you opened it: last save silently wins.
7. **Double tap**: Create's "Only save to the team" has no busy check (the second tap queues a second save).
8. **`canvas.toBlob` null / blank**: only a 20 s cap; no `toDataURL` fallback; a canvas that iOS silently blanked
   (memory) is not detected for covers and re-encodes.
9. **Not signed in** (Safari clears a site's storage after 7 days without a visit; the home-screen app has its own
   separate sign-in): the save stops with "sign in first" and is not kept to finish after sign-in.
10. **Storage full**: drafts warn, but the outbox and the bytes of a save fail quietly.
11. **Files over 25 MB** (big PNG photos, cut-outs) are refused by the bucket with a raw error.
12. **HEIC** in Ideas on Android goes up as HEIC and is refused.
13. **Check team saving** tests a picture made in memory, so it cannot see the IndexedDB problem.
14. The save log (`studio:savelog`) has no device, size or type, so failures could not be told apart.

---

## 4. Every failure case: cause, fix, what the user sees

Status and how it was checked are in section 5.

| # | Case | Cause | Fix | What the user sees |
|---|---|---|---|---|
| A1 | iOS canvas size/memory limit | iOS limits one canvas to 16.7 MP and all canvases to a memory budget; over it a canvas is blank or `toBlob` gives null | Phone export stays 2× (2160×3840 = 8.3 MP, under the limit; owner's quality rule) and steps 2× → 1.5× → 1× (1080×1920) when a size fails; a size over 16.7 MP is never tried; a blank canvas (all sampled pixels empty) counts as a failure | "Making the full-size picture…", then the picture; if it had to step down: "a little smaller (…×…)" |
| A2 | `toBlob` null or 0 bytes | Safari out of memory, or a canvas it gave up on | `canvasBlob`: toBlob (20 s cap) → if null/empty/not a real file: `toDataURL` → bytes → check again → then the next smaller size | Same as A1; never an empty upload |
| A3 | Tainted canvas | A cross-origin picture drawn without CORS | Every picture Studio draws is same-origin (site files) or a Blob it downloaded itself (team photos, team assets go through `download()`); video frames use `crossOrigin='anonymous'`. The export catches a `SecurityError` and says so instead of failing silently | "This picture could not be read. Add it again." |
| A4 | Fonts/images not loaded | Export before `document.fonts` or a photo decode finished | Tool pages: `hdWait` + `saveFonts` + decode (existing); Create: the save now waits for fonts and every photo decode (4 s cap each) before drawing | No change visible: the right font, never a blank photo |
| A5 | HEIC/HEIF | Safari reads HEIC itself, other browsers do not; the bucket refuses `image/heic` | Photos are decoded with the HEIC reader when the browser cannot; an upload is always JPEG/PNG/WebP (re-drawn when needed); Ideas uses the same reader | If even the reader fails: "This photo type can't be opened here. Save it as a JPG and try again." |
| A6 | iOS needs a tap for some steps | `navigator.share` must start from a tap | Share is tried right after the picture is made; if Safari refuses, the sheet shows the picture and "Tap to save to Photos" (a fresh tap). The team upload never needs a tap and starts while the share sheet is open | "Ready! Tap the picture to save it." |
| A7 | Huge designs, older iPhones | Big photos and canvases held at once | Photos over 12 MP are shrunk once on add; preview copies; every export canvas is freed right after use; bytes are read one file at a time; progress per photo | "Sending photo 2 of 3 · 40%…" |
| B8 | Empty body / wrong type / wrong path | **The iPhone bug above** | Raw bytes, checked first: not empty, length = Blob size, real file signature, type corrected from the bytes, type allowed by the bucket; path is always `<brand>/<id>/<kind>-<n>-<random>.<ext>` with the matching extension; path, size and type go in the save log | Never "No content provided"; if a photo really can't be read: "This photo could not be read on this phone. Add it again and save." |
| B9 | File too big | Bucket limit 25 MB | Over 24 MB: photos are re-encoded as JPEG 0.92, then smaller, until they fit; a see-through picture is shrunk as PNG | "Saved" (quietly smaller), or "This photo is too big to save to the team even after shrinking it." |
| B10 | Network drop / timeout | Weak signal, Safari parking uploads | Each upload: up to 3 tries with backoff (1 s, 3 s, 7 s) while bytes stalled or the network failed; then the save is kept on the phone (outbox, bytes) and sent by itself when back online / back in the app | "Saved on this phone. It goes to the team by itself when you're back online." |
| B11 | Upload ok, DB write fails (or the other way) | Two separate requests | Fixed order: upload all files → **confirm** each one is in storage with the right size → write the row (2 tries) → collections. A clear "no" from the server removes the new files; a lost answer keeps them and the outbox finishes the same save (same id, upsert) | Never a design without its picture |
| B12 | Overwrite on update / stale cache | Same file name re-used | Every save writes new file names (random part), the row points at them, the old row is kept in Versions with its files (that is the archive); covers have new addresses so nobody sees a cached old one. Tidy now only removes files older than 10 minutes that no row or version uses | Everyone sees the new picture |
| C13 | Session expired / Safari wiped storage | Safari deletes a site's storage after 7 days without a visit | Before a team save: session read + refreshed; if signed out the design is kept (outbox + draft), the sign-in opens, and the save **finishes by itself** after signing in; the app asks Safari to keep its storage (`navigator.storage.persist`) | "Sign in to finish saving. Your design is safe on this phone." then "Saved to the team" |
| C14 | RLS blocks insert/update | — | Checked: all tables + bucket allow every team member everything; the shared login can create and update all designs. Kept: a 401/403 now reads as plain words | "This login can't save to the team. Ask the owner to check the team list." |
| C15 | Home-screen app vs Safari | iOS gives the home-screen app its own storage and sign-in | The sign-in box says which one you are in and that the other keeps its own sign-in; the save log records it | "You're using the Home Screen app. It keeps its own sign-in, separate from Safari: sign in once here." |
| D16 | Double tap / two fast saves | | One save at a time **per design**: a second tap while it runs joins the running save (no second request); buttons are busy while saving | The button shows it is working; one save |
| D17 | Re-save makes a duplicate | | Update always targets the design id; a new design gets its id before the first try (retries fill the same row); only "Save as copy" makes a new one | "Updated" |
| D18 | Leaving mid-save | Back gesture, app closed, phone locked | Write-ahead outbox (now bytes, so iPhone can send it) + heartbeat: the next page that opens finishes it, once | Home: "1 design not sent yet · Send now"; it goes by itself |
| D19 | Two people edit the same design | | Before an update the save compares the design's `updated_at` with the one you opened; if a teammate saved since, it asks: Update anyway (their version stays in Versions) / Save as a copy / Cancel | "Someone updated this design after you opened it." with the three choices |
| D20 | No collection / deleted collection | | A team save needs a collection (sheet + service); a collection deleted meanwhile is made again by name | "Pick a collection first." |
| D21 | Phone storage full | Quota | Quota errors are caught; the cache of picture links is cleared and the write tried again; then a clear warning (drafts are never removed by Studio itself) | "This phone is out of room. Remove old drafts in Continue editing." |
| E | Feedback | | One message list for every save (`saveError` → plain words, technical text only in the log); states: Saving… (progress), Saved ✓, Saved on this phone (will upload), Couldn't save + reason + **Try again**; the design always stays in the editor and in drafts | as above |

**One shared save service.** Every file that goes to the team now goes through one path in `assets/cloud.js`
(`prepare` → `upload` with checks, retries, confirmation) and every design save through `teamSend` in
`assets/studio.js` (session, per-design lock, conflict check, outbox with bytes, plain words, save log). Tool pages,
Create, Video, team assets, ideas, voice notes, Redraw cover and the outbox all use it. **Settings → Check team saving**
now also sends a picture the way a real save does (through the phone's database) and shows the **save log**: device,
browser or home-screen app, each file's size and type, result, and the exact error.

---

## 5. Results (filled in after the rebuild)

_To be completed in the verification step._
