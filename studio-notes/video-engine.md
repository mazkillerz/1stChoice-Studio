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
    poster(id,t,short)          -> canvas · thumbs(id,n,h) -> [canvas]
    player(vid)                 -> {el, play(), pause(), set(vid), seek(t), sound(on), destroy()}   el = <video>, width/height set
    originalBlob(id,{onProgress}) (from the device, else the team) · proxyBlob(id) · cloudBlob(id) (what goes up)
    exportVideo({W,H,dur,fps?,sources:[{key,vid}],draw(ctx,t,get),audio:[{key,vid,start}],pcm?,preview?,onProgress,signal}) -> {blob,W,H,dur,fps,codec,audio,bitrate,ms}
        get(key) -> null | {w,h,draw(ctx,sx,sy,sw,sh,dx,dy,dw,dh)}   the source's frame at t, upright
    on('proxy',id=>…) · here(id) · toTeam(ids,{C,brand,author,library,onProgress,signal})   uploads what a design uses, each once; call before the design's row is saved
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
- `assets/video-layers.js` = `StudioVideoLayers` (Konva; Create and the Board share it): `init(BD,{…})`, `addFile(file,{slot})`, `isVid(n)`, `playPage(on)`, `hasVideo(frame)`, `pageLength(frame)`, `planFrame(frame)` → the `exportVideo` options. Still layers are flattened to pictures once per run, so an export draws only pictures + video frames.
- `assets/video-controls.js` = `StudioVideoControls.mount(host,{vid,player,onChange(vid,{live}),onReplace})`: trim scrubber, sound, loop. The same panel in Create, the Board, the story tools.
- Clean up: pieces of a half-sent upload are left where they are; nothing under `<brand>/videos/` is ever removed.
