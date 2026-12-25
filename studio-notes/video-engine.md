# Video: the shared contract
One engine, `assets/video-engine.js` = `StudioVideo` (`await Studio.lazy('video-engine',{global:'StudioVideo'})`). Nothing else encodes, decodes or stores video.

## Quality rule (never lower it)
- The original file is kept as it is and is the only source of an export. It is encoded once: at the final export.
- The proxy (540 short side) is for the screen only. Never export from it, except the small "play in Saved" preview.
- 1080×1920 / 1080×1350 / 1080×1080, the source's frame rate (≤ 60), H.264 High, 28 Mbps at 30 fps and 36 at 60 (20 / 30 when it's longer than 30 s), AAC ≥ 192 kbps. Never upscale the file's own pixels on purpose; downscale in high quality steps.
- One untouched sound goes through without re-encoding.

## Ids and layers
- Video id: `v` + 12+ letters/digits (`/^v[a-z0-9]{12,}$/`). Same file (fingerprint) = same id, so it's kept and uploaded once.
- Konva layer (Create, Board): class Image, `kind:'image'`, `imgId:'vid:'+id`, and `vid:{id,name,w,h,dur,fps,audio,in,out,loop,mute,vol}`: `in`/`out` seconds in the file, `vol` 0..1, `loop` default true, `audio` = the file has sound.
- Tool-page photo: `p.vid` = the same object.
- Design length = the longest trimmed video (max 60 s). Shorter ones loop, or hold their last frame when `loop` is false.

## Engine API
    LIMITS {dur:60, short:1080}
    support()                      {encode:'webcodecs'|'ffmpeg'|'none', aac:'native'|'wasm'}
    isVideo(file)
    add(file,{onProgress})      -> meta {id,name,w,h,dur,fps,audio,bytes}   keeps the original here, makes the proxy in the background
    meta(id) · layer(meta)      -> the default `vid` object
    screenUrl(id)               -> object URL for the editor (proxy if ready, else the original; fetched from the team when not here)
    poster(id,t,short)          -> canvas · thumbs(id,n,h,each?(i,canvas)) -> [canvas]
    player(vid)                 -> {el, play(), pause(), set(vid), seek(t), sound(on), destroy()}   el = <video>, width/height set
    originalBlob(id,{onProgress}) (from the device, else the team) · proxyBlob(id) · cloudBlob(id) (what goes up)
    exportVideo({W,H,dur,fps?,sources:[{key,vid}],draw(ctx,t,get),audio:[{key,vid,start}],pcm?,preview?,onProgress,signal}) -> {blob,W,H,dur,fps,codec,audio,bitrate,ms}
        get(key) -> null | {w,h,draw(ctx,sx,sy,sw,sh,dx,dy,dw,dh)}   the source's frame at t, upright
    on('proxy',id=>…) · here(id) · near(id) (the file or its small copy) · toTeam(ids,{C,brand,author,library,onProgress,signal})   uploads what a design uses, each once; call before the design's row is saved
    useCloud(C)
    assets/video-jobs.js (`Studio.lazy('video-jobs',{css:true,global:'StudioVideoJobs'})`): StudioVideoJobs.start({name,run(onProgress,signal)->{blob}|[files],fileName,onDone})   the floating progress pill: never blocks, Cancel, asks before leaving, Save at the end
    add() throws {code:'long',dur}: ask "Use the first 60 seconds?" and call add(file,{cut:true}); other errors have plain words in e.message.

## Cloud API (`assets/cloud.js`)
    C.videoSave({id,brand,meta,blob,proxy,poster,library,onProgress})   parts first, checked, then the row; does nothing when it's already up
        library: true or {name,tags,author} · also takes author, signal · meta.reduced = made smaller than the file · onProgress({pct,sent,total}) · errors have plain words and a code: 'novideo' (no migration), 'full', 'net'/'slow'/'busy'/'signin' (try again: e.later), 'video'
    C.videoGet(id) -> row|null · C.videoList(brand,{library:true}) · C.videoLibrary(id,on,{name,tags,author}) · C.videoArchive(id) / C.videoRestore(id)
    C.videoProxyUrl(id) -> signed URL · C.videoProxy(id) -> Blob · C.videoOriginal(id,{onProgress,signal}) -> Blob (parts joined)
    C.storageUse() -> {bytes,videoBytes,videos,limit}   limit from CFG.storageLimit (1 GB)
Files: `<brand>/videos/<id>/orig-<key>-00.part … , proxy.mp4, poster.jpg` (`key` = a print of the bytes, in the row as `part_key`: two different copies are never joined). Row in `videos` (id text primary key). Nothing deletes a video. `videoList(brand,{archived:true})` = the ones put away.
Recipe of a design with video: `recipe.video={path,dur,w,h}` = the small finished preview (`<brand>/<design id>/play-<stamp>.mp4`), `designs()` selects it as `d.video`.
Saving one: `saveDesign({…,play:{blob,dur,w,h}})`. No `play` = the preview already in `recipe.video` stays (put it back in the recipe you send); a preview over 25 MB or that fails to send is left out and the design still saves.

## Pieces built on it (reuse, never a second version)
- `assets/video-layers.js` (+ .css) = `StudioVideoLayers` (Konva; Create and the Board share it):
  `init(BD,{busy,toast,still,host,fillSlot(slot,imgId,vid)})` · `prep(node)` (from the host's `prepPic`, sets the drawing) · `picture(id)` (what `BD.IMGS` keeps for `vid:<id>`: `{el,w,h,vid:true,meta}`, w × h = the original's; null = not to be found) ·
  `addFile(file,{slot|replace|frame})` · `addId(id,{…})` (a team video) · `isVid(n)` · `vids(frame)` · `hasVideo(frame)` · `pageLength(frame)` · `used(doc)` → ids · `handle(node)` (the player for the controls) · `playPage(on)` / `setSound(on)` / `rest(on)` · `ready(frame?)` (cover pictures) ·
  `planFrame(frame,{W})` → the `exportVideo` options + `free()` · `snapshot(frame,{W,preview})` → `{dur,W,H,run({onProgress,signal}),free()}` (the page as it is now; edits after it don't matter) · `playClip(frame,{onProgress})` → `saveDesign`'s `play`.
  Still layers are flattened to pictures once per run, so an export draws only pictures + video frames; it is pixel-identical to Konva's own drawing.
  Players are kept per layer id (undo rebuilds the nodes and picks them up again) and only the page on screen plays. `n._vsrc={el,w,h}` = draw this picture instead (tests).
  Host side, three hooks (see tools/create-core.js): `getImg('vid:…')` → `(await BD.videos()).picture(id)`; `prepPic(n)` → `StudioVideoLayers.prep(n)` when `n.getAttr('vid')`; skip `im.vid` in the photo sharpening. It listens to `doc`, `page`, `history`, `changed` and needs `BD.activeFrame / main / IMGS / rebuild / toObj / applyCrop / applyFx / collectImgs / util`.
  The Board has many frames on one canvas, so its host (`lab/board-video.js`, loaded by `BD.videos()`) also gives `which · heard · ctl · wait · idle · draw · place · ghost · under` (see the head of video-layers.js). Without them it works as in Create.
- `lab/board-video.js` = `BD.video` (Board only): the four biggest videos on the screen play; a new video frame redraws only the piece of the canvas under it; `addFiles · addId · replace · open` (panel / phone sheet) · `moment(x)` the original's frame of now for PNG/PDF/SVG · `save(frames,{name,pic})` MP4s and pictures through the pill · `toTeam · play` · `show` (Present).
  `BD.rendering` = covers (thumbnails, Saved, the render page), else the moment you see. `.board` files carry a video up to 25 MB (100 MB together); a bigger one stays with the team by id. Live board: `pics['vid:<id>']='video'` once the file is with the team; the file is never in the document.
- `assets/photo-shapes.js` = `StudioShapes` (`LIST`, `path(mask,w,h)`, `clip(ctx,mask,radius,w,h)`, `icon`): attr `mask` on a photo, video or spot = an id (circle, heart, star, arch, blob) or its own outline as path data in a 100×100 box (`M…`, a template's drawn frame). Rounded / Square stay `cornerRadius`.
- Spots: `CR.el.slot(w,h,{media:'video',mask,r})`; every spot takes a photo or a video, `media:'video'` shows a play mark and "Add video".
- `Studio.renderer` (Create, `?render=1`): `kind(pg)` → 'image'|'video' · `video(pg,{onProgress,signal})` → the `exportVideo` result · `page(pg)` stays the picture (a video's cover frame, never black).
- `assets/video-controls.js` = `StudioVideoControls.mount(host,{vid,player,onChange(vid,{live}),onReplace})` → `{set(vid),destroy()}`: trim scrubber, sound, loop. `player` = `{el, hold(), seek(t), free(), hear()}` or the engine's own player. Load it with `{css:true}`. The same panel in Create, the Board, the story tools.
- Clean up: pieces of a half-sent upload are left where they are; nothing under `<brand>/videos/` is ever removed.
