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

**The fix (one rule, in one place):** an upload never sends a Blob as it is. The save service (`prepare` in
`assets/cloud.js`) first reads the bytes into the page's own memory (`arrayBuffer()`, then `FileReader`, then a blob link;
if none works, the picture is drawn again from the editor), checks them (not empty, the length the Blob says, a real
JPEG/PNG/WebP/audio file by its first bytes, a type the bucket takes; too big means made smaller), and sends a **fresh
in-memory copy** (`new Blob([bytes])`), which Safari uploads in full. If the cloud still answers "No content provided", the
same bytes are sent once more as raw bytes (an `ArrayBuffer`, no multipart), and every later file on that page goes that
way. The outbox ("Not sent yet") now keeps those checked bytes, never a Blob.

_(Amended after the rebuild: the first plan was raw bytes for every upload. The fresh in-memory copy is the way supabase-js
and Safari already work everywhere else, so it is the main path; raw bytes are the second try.)_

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
| A1 | iOS canvas size/memory limit | iOS limits one canvas to 16.7 MP and all canvases to a memory budget; over it a canvas gets no 2D context, draws blank, or `toBlob` gives nothing | The saved picture stays 2× (2160×3840 = 8.3 MP for a story, under the limit; the owner's quality rule) and steps 2× → 1.5× → 1× only when a size fails; Create never tries a size over 16.7 MP; no context, no file, or a file under 1 kB counts as failed; every export canvas is freed right after use | "Drawing at full size…", "Making the PNG…". Stepped down: "This phone was low on memory, so it is a little smaller (1620×2880). Close other tabs for full size." No size works: "Your phone could not make the image. Close other apps or tabs and try again." (the design stays in the editor) |
| A2 | `toBlob` null or 0 bytes | Safari out of picture memory, or a canvas it gave up on (it can also never call back) | `canvasBlob` (one helper for tool pages, Create, Ideas and covers): toBlob with a 20 s limit → nothing or an empty file → made again with `toDataURL` (only up to the size of a 1× story, 2.1 MP: a bigger canvas steps down a size instead, because `toDataURL` needs several times the memory and could close the page on a phone that is already short) → still nothing → "could not make it" and the next smaller size. Before any upload `prepare` checks the bytes again | Same as A1; never an empty upload |
| A3 | Tainted canvas | A picture from another site drawn without CORS: the browser then refuses to read the canvas | Confirmed it can't happen today: everything drawn into a saved picture is a site file (same origin) or a Blob Studio downloaded itself (`download()`); signed links are only used for list thumbnails, never drawn into a save. If it ever did, `canvasBlob` answers "could not make it" at once (no crash, no wait) | "Your phone could not make the image. Close other apps or tabs and try again."; logged as `failed` in the save log |
| A4 | Fonts/images not loaded | Export before a font or a photo decode finished | Tool pages wait for the HD pictures (`hdWait`, with a time limit) and the real fonts (`saveFonts`). Create waits for the HD brand pictures (`hdReady`) and now also, 4 s at most, for photos still decoding and fonts still loading (`settle`, shared with the cover) | Nothing extra: the right font, never a blank photo. HD pictures missing: "The HD pictures did not arrive on this phone. Check the connection, then tap Save again." |
| A5 | HEIC/HEIF | Safari opens HEIC itself, other browsers do not; the bucket refuses `image/heic` | Tool pages and Ideas open HEIC with the HEIC reader and keep a JPEG; the save service reads the real type from the bytes, so a HEIC never goes up: it is drawn again as a JPEG from the editor | Can't be redrawn: "This photo type can’t be saved here. Save it as a JPG and try again." (nothing sent) |
| A6 | iOS user gesture | `navigator.share` must start from a tap | The picture is shared straight after it is made; if Safari refuses, the sheet shows the picture with a Save to Photos button (a fresh tap). The team save never needs a tap: it starts while the share sheet is open | "Ready! Tap “Save to Photos” to put it in your photos." |
| A7 | Huge designs, older iPhones | Big photos and canvases held at once | Photos over 12 MP are made smaller once when added; export canvases are freed right after use; the bytes of a save are read and checked one file at a time; progress per file | "Sending photo 2 of 3 · 40%…" |
| B8 | Empty body / wrong type / wrong path | **The iPhone bug above** | Every file goes `prepare` → `putFile`: bytes read into memory (three ways, then a redraw), checked (not empty, the length the Blob says, a real file signature, the type taken from the bytes, allowed by the bucket), sent as a fresh in-memory copy; "No content provided" from the cloud → sent once more as raw bytes. Paths stay `<brand>/<id>/<kind>-<n>-<random>.<ext>`. Size, type and how it was read go in the save log | Never "No content provided". A photo that can't be read or redrawn: "A photo in this design could not be read on this phone. Add it again, then save." (nothing sent, the design stays in the editor) |
| B9 | File too big | Bucket limit 25 MB | Over the limit (25 MB less a margin): a photo is made again as a JPEG at the same size, then in 85% steps until it fits; a see-through PNG stays PNG and gets smaller in 85% steps | Nothing extra (saved a little smaller), or "This picture is too big to save. Use a smaller photo." |
| B10 | Network drop / timeout | Weak signal; Safari pauses uploads when the app goes to the background | Each file and the design row: up to 3 tries (1 s, then 3 s apart) on a dropped connection, a stall (no bytes moving) or a busy server; then the save is kept on the phone (outbox, the checked bytes) and sent by itself when back online, when the app comes back to the front, or from Home's Send now | Retrying: "The connection dropped. Trying again (2 of 3)…"; then "Saved on this phone. It goes to the team by itself when you’re back online." |
| B11 | Upload ok, DB write fails (or the other way) | Two separate requests | Fixed order: every file → **check they arrived** (listed in storage with the right size; one missing or short is sent again once) → the design row (3 tries, the sign-in renewed once) → collections. A clear "no" before the row was sent removes the new files; once the row was sent (answer lost), the files stay and the outbox finishes the same save (same id) | Never a design without its picture. A file still missing: "The picture did not arrive in full. Try again." with Try again |
| B12 | Overwrite on update / stale cache | Same file name re-used | Every save writes new file names (random part); the row points at them; the replaced row and its files stay in Versions; the tidy step only removes files older than 10 minutes that no row or kept version uses (a save running on another phone right now is never tidied away) | Everyone sees the new picture |
| C13 | Session expired / Safari wiped storage | Safari deletes a site's storage after 7 days without a visit; a sign-in can also run out mid-save | Before a team save the sign-in is checked (the sign-in box opens if needed). If it runs out during the save (401, "JWT expired"), it is renewed once by itself; if that fails, the save is kept on the phone, the sign-in box opens, and after signing in the **same save finishes by itself**. "Not now" keeps it waiting and Home shows a Sign in button. Studio asks the browser to keep its storage (`navigator.storage.persist`) | "Your team sign-in ran out on this phone. Sign in to finish saving." → "Saved to the team". After Not now: "Saved on this phone. Sign in to the team again and it finishes saving."; Home: "The team sign-in ran out on this phone. Sign in and it goes to the team." |
| C14 | RLS blocks insert/update | (not a cause, checked) | Every table and the bucket allow every team member everything; the shared login can create and update every design. A 401/403 or RLS refusal reads as a sign-in problem (renewed once, then the sign-in box); a login that is not a team member is told at sign-in | "This login is not on the team list." at sign-in; never a raw "row-level security" message |
| C15 | Home-screen app vs Safari | iOS gives the home-screen app its own storage and sign-in | Studio detects the Home Screen app (`display-mode: standalone` / `navigator.standalone`); the sign-in box says which one you are in; every save log entry records it | App: "Studio on your Home Screen keeps its own sign-in, apart from the browser. Sign in here once and it stays signed in." Safari on iPhone: "You stay signed in in Safari on this iPhone. Studio on your Home Screen signs in on its own, once." |
| D16 | Double tap / two fast saves | | One save per design at a time (`designLock`): a second tap, or the outbox sending the same design, waits for the first; the Save buttons are busy while saving | One save, one design |
| D17 | Re-save makes a duplicate | | Update always writes to the design's id; a new design gets its id before the first try, so retries and the outbox fill the same row; only "Save as a copy" makes a new one | "Saved to the team as “name”" |
| D18 | Leaving mid-save | Back gesture, app closed, phone locked | Write-ahead outbox (the checked bytes, so an iPhone can send it) + heartbeat: the next page that opens finishes it, once | Home: "1 design not sent yet" with Send now; it goes by itself, then "“name” is now saved to the team." |
| D19 | Two people edit the same design | | Opening a design keeps a fingerprint of its saved recipe (`recipeSig`; `updated_at` can't be used, the database changes it on every write). Before an Update the save reads it again; if someone else saved since, it asks. Saves sent later from the outbox are not asked again (last save wins, the replaced one stays in Versions) | "Someone else saved it": "“name” was saved by X 5 min ago, after you opened it. Update anyway replaces their version (theirs stays in Versions). Save as a copy keeps both." Update anyway / Save as a copy / Cancel |
| D20 | No collection / deleted collection | | A team save needs a collection (the sheet asks, the service checks); a collection deleted meanwhile is made again by name | "Pick a collection first, then save." |
| D21 | Phone storage full | Quota | Quota errors are caught; the cache of picture links is cleared once; Studio never removes drafts itself; with a signal the save still goes straight to the team | "This phone is out of room for Studio. Remove old drafts in Continue editing so saves can wait here safely." With no signal as well: "Not saved to the team: no connection. Check it and try again." (the design stays in the editor) |
| E | Feedback | | One list of plain words for every save (`words` in cloud.js, `saveText`/`keptWords` in studio.js); technical text only in the save log. States: Saving… with progress ("Sending photo 1 of 2 · 40%…", "Checking it arrived…"), Saved ✓ ("Saved to the team as “name”"), kept ("Saved on this phone. It goes to the team by itself when you’re back online."), Couldn’t save + the reason + **Try again** (48 px). The design always stays in the editor and in drafts | as above |

**One shared save service.** Every file that goes to the team goes through one path in `assets/cloud.js`: `prepare`
(read and check the bytes) → `putFile` (fresh in-memory copy, retries, sign-in renewal, raw bytes as the second try). A
design adds `confirmFiles` (check every file arrived) before its row is written. Every design save goes through
`teamSend` in `assets/studio.js` (sign-in, one save per design, conflict check, outbox with the bytes, plain words, save
log): tool pages, Create, Video and the outbox all call it; `saveDesign` is called nowhere else. Team assets, ideas, voice
notes and Redraw cover use the same `prepare` → `putFile` path (on a failure they say so in plain words with Try again;
they are not kept in the outbox). **Settings → Check team saving** now also sends a photo kept in the phone's database, the
way a real save does, and shows the **save log**: device, browser or Home Screen app, picture size, each file's size and
type, the result, and the technical error.

---

## 5. Results (17 Dec 2026)

**How it was checked.** There is no real iPhone in this setup, so each phone is emulated in Playwright (Chromium),
as the brief allows:
- **iPhone Safari**: the iOS 18.1 Safari user agent, touch, 390×844.
- **iPhone Home Screen app**: the same, plus `display-mode: standalone` and `navigator.standalone`.
- **Android Chrome**: Pixel 8, Android 14, Chrome 131.

The cloud is a stand-in (`tests/_supa.mjs`) that runs the real `cloud.js` and supabase-js against a fake Supabase. It
answers like the real one where it matters:
- an empty multipart body, or an empty file part, gets 400 **"No content provided"** (the exact answer in the logs);
- the bucket's types and 25 MB limit, and `x-upsert`;
- folder listings with sizes;
- on demand: a sign-in that ran out (JWT expired), a busy server (500), a file that "arrived" but is missing or cut
  short, and lost answers.

**The iPhone bug is copied in the emulation** (`IOS_EMPTY_UPLOADS`). Any Blob that came out of IndexedDB, and any copy
or slice of it, goes out with an empty body, as in the Supabase logs. A second mode also makes its bytes unreadable
("WebKitBlobResource error 1", the other known Safari failure).

**Proof that the copy is faithful (check 0).** The **3.45.0 code** (taken from git), on the emulated iPhone:
Create → Save to the team ends in **"Upload: No content provided"**, nothing is saved, and the photo upload reaches the
cloud with **0 bytes → 400**. That is the partner's exact message and the exact requests in the logs.

### The partner's case, now (`tests/save-rebuild.mjs` section 1, emulated iPhone Safari)

| Step | Result |
|---|---|
| Create a story, add a photo, **Save to the team** | ✅ "Saved to the team"; the photo and the cover arrived in full (60 690 + 22 851 bytes); nothing was sent empty |
| Open it again from Saved, add a second photo, change something, **Update** | ✅ "Saved to the team"; **still one design with the same id**; both photos; every file arrived in full (148 056 and 31 456 bytes, all 200 OK); nothing sent empty |
| The design it replaced | ✅ kept in Versions |
| Save log | ✅ `iPhone iOS 18.1 · Safari 18.1 · browser tab`, `update`, `updated`, each file with its size |
| Two quick taps on **Only save to the team** | ✅ one save (one version kept) |
| The same Update through the cloud level (a photo read back from the phone's storage, then `saveDesign` with the opened version's fingerprint) | ✅ same design, new content, every file in full |

### Every case

| # | Checked by | Result |
|---|---|---|
| A1 | `save-rebuild` 3c: the phone refuses the 2× canvas (as iOS does when it is out of picture memory), then refuses every size; `waiting-tag`: low memory on a phone and a computer | ✅ made at 1.5× (1620×2880) with the "a little smaller" words; with no size possible: "Your phone could not make the image. Close other apps or tabs and try again.", logged as failed, the design still in the editor |
| A2 | `save-rebuild` 3c: `toBlob` gives nothing, then an empty file | ✅ made again with `toDataURL`: a real PNG. A 2× canvas steps down a size instead (`waiting-tag`) |
| A3 | `save-rebuild` 3c: a picture from another origin drawn on a canvas; code review of every picture drawn into a save | ✅ the canvas is tainted (SecurityError) and `canvasBlob` answers "could not make it" at once, no crash, no wait. No save draws a picture from another site |
| A4 | `font-ready` (slow fonts, unreachable fonts); `save-ios` 17 (HD cut-outs held back); the Create suites | ✅ the PNG is byte for byte the one made with the fonts in; the HD wait stops in bounded time with words |
| A5 | `save-rebuild` 3: a HEIC file, with and without the editor to draw it from | ✅ drawn again as a JPEG and saved; with nothing to draw from: "…Save it as a JPG and try again.", nothing sent |
| A6 | `batch-saved`, `simplify` (Save to Photos); `save-ios` 9 (the team save runs while the share sheet is open) | ✅ |
| A7 | `save-rebuild` 2 (picture log: 2160×3840 at 2×); `save-ios` 2 (progress: photo, cover, design) | ✅ |
| B8 | `save-rebuild` 0–3: the partner's Update through the API; a 0-byte photo; unreadable bytes; a GIF; every multipart upload arriving empty | ✅ arrives in full; redrawn from the editor; plain words when it can't be; stopped before sending; sent again as raw bytes (then raw bytes for the rest of the visit) |
| B9 | `save-rebuild` 3: a photo over the limit (limit set to 150 kB for the test) | ✅ made smaller until it fits (503 319 → 127 553 bytes), saved |
| B10 | `save-ios` 3–5, 8, 10–12, 14, 15 (stalls, cut connections, no signal, back online); `save-rebuild` 3 (the row busy) | ✅ tried again (3 at most), then "Saved on this phone…", sent by itself when back online |
| B11 | `save-rebuild` 3: the cloud says yes but the file isn't there; a file cut short; a file never there; the row refused once; the row refused 3 times | ✅ found before the row is written and sent again; never there: plain words, no design, nothing left behind; the row is tried again, or kept and sent later as one design with every file |
| B12 | `save-rebuild` 1 (an Update writes new files; Versions keep the old ones); `saved-versions-*`, `resave` | ✅ |
| C13 | `save-rebuild` 3 (the sign-in ran out mid-upload: renewed, the save finishes) and 4 (it can't be renewed: sign-in box → Not now → Home shows Sign in → signed in → sent; signing in from the box finishes the same save) | ✅ |
| C14 | The project's policies (section 2): every team member may read and write everything; nothing to change | ✅ not a cause |
| C15 | `save-rebuild` 2 (Home Screen app: Continue editing → Save; the sign-in note); `savecheck` (the log says Home Screen app or browser tab) | ✅ |
| D16 | `save-rebuild` 1 and 4 (two quick taps on Update: Create and a tool page) | ✅ one save |
| D17 | `save-rebuild` 1 (Update keeps the id); `save-ios` 11, 12 (Save again updates the same design) | ✅ |
| D18 | `save-ios` 16 (left mid-save: kept with a heartbeat; Home finishes it once, never twice) | ✅ |
| D19 | `save-rebuild` 4 (someone else saved it: Cancel, Save as a copy, Update anyway) | ✅ |
| D20 | `create` (a team template without a collection asks for one); `collections-save`, `saveflow` | ✅ |
| D21 | `save-rebuild` 4 (no signal and the phone out of room) | ✅ words for both; the design stays in the editor |
| E | `save-rebuild` 4 (plain words + Try again, 48 px or more; Try again saves it); `savecheck` (Check team saving, the save log, Copy report) | ✅ |

**What the checks caught, and was fixed before shipping**
- `waiting-tag`: the new `toDataURL` second try also ran on the full-size 2× canvas, so a phone short of memory no longer
  stepped down a size (and `toDataURL` needs even more memory). It now only runs up to the size of a 1× story.
- `create`: the new double-tap guard also swallowed a tap on **Save as a team template** while the picture was still
  finishing. Create's team buttons now only wait for a team save in progress.
- `ideas-thread`: the new plain words for Ideas hid a message that is already plain ("This switches on once the owner
  updates the database."). Plain messages are kept.
- `cloud-api`: a save on a database from before the `author` column stopped (3.45.1 no longer ignores a failed read of
  the version it replaces). It now reads again without that column. The live database has it, so this was never seen there.
- The low-memory message said "Your story is full quality" next to "it is a little smaller". It now says only the second.

**The whole app.** `node tests/run.mjs --changed` runs every suite for the files this rebuild changed (186 suites).
In the last full run 185 passed and `cloud-api` failed; that one is fixed (above) and green. `selmove` and `home7-saved`
(and `taste` in a later run) were red once while 4 suites ran at the same time, and green alone: load flakes, not saving.
After the last changes, every suite that runs the real `cloud.js` (`save-rebuild` 50, `save-ios` 54, `savecheck` 65,
`cloud-api` 23, `same-name`, `resave`, `hub-offline`, `idea-make`, `cal-make`, `cloud-urlcache`, `planned`) and the
tool-page save suites (`smoke`, `taste`, `full-phone-a/b`, `full-desktop`, `saveflow`, `quicksave`, `batch`,
`batch-saved`, `draft-pictures`, `team-retry`, `font-ready`, `waiting-tag`, `simplify`, `create`) ran again: all green.

**Not checked here.**
- A real iPhone against the live Supabase: this sandbox can't reach the project. The first thing to try is
  **Settings → Check team saving** on the partner's iPhone, in Safari and in the Home Screen app. It now has a step
  "Sending a photo kept on this iPhone": the partner's exact case, end to end, in a few seconds.
- The raw-bytes second try has only run against the stand-in. It uses supabase-js's own request shape for raw bodies;
  the main path (a fresh in-memory copy) is the one every Android phone and computer already uses every day.
