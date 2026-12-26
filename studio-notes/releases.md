# Studio releases

The What's New page (`whats-new.html`) reads this file together with `changelog.md`. The changelog is the full record (every version and card); this file groups the versions into **releases**, one per big round of work. Newest first. Dates, months and counts come from the changelog, so never write them here.

One release:

- `## <name>`: short and plain, what the round was about ("December Board update").
- `id: <short-name>`: small letters, numbers and dashes. The link is `whats-new.html#r-<id>`. Never change it later.
- `versions: 3.62.0–3.71.0, 3.74.1`: ranges and single versions from the changelog. A version belongs to one release only.
- `lead: <one short sentence>`: the line under the name, 8 words at most, so it fits one line on a phone.
- `team:` then the WhatsApp message on the next lines, as it will be pasted: a `*bold title*`, 3–4 lines that start with an emoji, an empty line, `Please test:`, and 2–3 lines that start with `- `. About 70 words at most.
- `team-ar:` (optional) the same message in Arabic, only with wording the owner approved. It shows as a second, quiet button.

Small updates: a version no release claims joins **Small updates · <Month Year>** by itself, so nothing can go missing. When a round is finished, its release claims its versions and they leave the small updates. That month's list needs no entry here; add one only to write its message by hand: `## Small updates · December 2026` with `small: 2026-12` and `team:` (no `id`, no `versions`).

The line people see for a change is the card's `short:` line in the changelog (about 10 words, never over 12), or its title when that is already short and plain.

Check the file with `python3 studio-notes/check_releases.py`. New releases go in with `studio-notes/release.py` (it runs the same check).

## Brand kit and PDF guideline
id: brand-kit-pdf
versions: 3.77.0–3.79.0
lead: Our whole brand in one place.
team:
*Studio: our new Brand kit is here*
🎨 Logo, colours, cat, cans and how we talk, on one page
✏️ Tap Edit to change any part, for all of us
📄 Export PDF: a guideline to print or send
📰 What's New is short now

Please test:
- Open Settings → Brand → Brand kit
- Export the PDF on your iPhone
- Change one line in the Brand kit, then bring it back

## Photo stories and Got Talent vouchers
id: got-talent-vouchers
versions: 3.75.0–3.76.0
lead: Ready stories, and prizes to hand out.
team:
*Studio: photo stories and Got Talent vouchers*
📸 Five ready photo stories with our cans
🎟️ Vouchers for 1st and 2nd place, plus one to fill in
📋 The voucher rules, and two stories to go with them
🐱 New cat, ticket and rosette pictures in Assets

Please test:
- Open Templates → Photo scenes and change the words
- Fill in a voucher with a name and a discount
- Save one story on your phone

## Videos everywhere
id: videos-everywhere
versions: 3.72.0–3.74.1
lead: In posts, stories, tools and the Board.
team:
*Studio: videos everywhere*
🎬 Put a video in any post or story, just like a photo
🏆 Got Talent winner video templates, a post and a story
🧩 Videos work in Restock, Collage, Carousel and on the Board too
💾 Saves as a full-quality MP4

Please test:
- Add a video in Create, trim it and save it
- Play a video design from Saved
- Save a video on your iPhone or Android

## A calmer, easier Studio
id: calmer-studio
versions: 3.62.0–3.71.0
lead: Less on screen, easier to find.
team:
*Studio: calmer and easier to use*
🏠 Home shows today's post clearly, in Arabic too
🔎 Search inside Templates by name, folder or tag
📅 The calendar starts at today
👇 Pull a menu down to close it

Please test:
- Find a template with the magnifier in Templates
- Open the calendar and check today's post
- Open a design's menu and pull it down to close

## December Board update
id: december-board
versions: 3.58.1–3.61.1
lead: Share a board with the whole team.
team:
*Studio: December Board update*
🧩 The Board stays smooth, and nothing disappears from it
👥 One switch, Share with team, and we can all open the same board
📂 See all unfinished work in one place
🖨️ Print or export a board without a frame

Please test:
- Share a board, then open it on another phone
- Crop a photo on the Board
- Home → Continue editing → See all

## Folders, series and search
id: folders-series-search
versions: 3.50.0–3.58.0
lead: Everything has a place, and you find it.
team:
*Studio: folders, series and search*
🗂️ Saved has six simple folders, with tags for the rest
🔎 Search finds everything, even with a small typo
📺 Every content series has its own page
✂️ One Remove background screen everywhere

Please test:
- Search for a design by a word written on it
- Open a series and tap Make an episode
- Save a design and check it lands in the right folder

## New label and December designs
id: december-designs
versions: 3.30.0, 3.41.1–3.45.0, 3.46.0–3.49.0
lead: Cans, cat poses, carousels and a game.
team:
*Studio: new label and December designs*
🥫 Cans with the new label, from a better photo
☕ Carousels ready to edit: coffee words, mocha, the coffee ban
🐱 24 new cat poses for your stories
🎮 Story games in Templates

Please test:
- Open a December story, change a word and save it
- Add a cat pose from Assets
- Try the story game under Templates → Games

## Saving works on iPhone
id: iphone-saving
versions: 3.45.1
lead: Your design reaches the team, or waits.
team:
*Studio: saving works on iPhone*
📱 Saving a design with a photo works on iPhone again
⏳ No signal? The save waits on your phone and goes by itself
👥 Studio asks before you replace a teammate's work

Please test:
- Save a design with a photo on iPhone, to the team
- Open it again from Saved and tap Update
- If something fails, send a screenshot of the Save log in Settings

## Undo in more places
id: undo-everywhere
versions: 3.32.0–3.41.0
lead: Removed something? Bring it back.
team:
*Studio: undo in more places*
↩️ Undo after deleting a post, an idea or a team picture
🖼️ Add several team assets to a design at once
✨ Sticker outline and soft shadow in Create
📅 Templates show this season first

Please test:
- Remove a planned post, then tap Undo
- Add two team pictures to one design
- Give a cut-out a sticker outline in Create

## Cut-outs and Team assets
id: team-assets
versions: 3.20.0–3.29.0
lead: Cleaner edges you can fix by hand.
team:
*Studio: better cut-outs and Team assets*
✂️ Cleaner edges, and white parts inside a picture stay
👆 Fix a cut-out with your finger
📤 Share a picture straight to Team assets (Android)
🎨 One-colour logos can take any colour

Please test:
- Add a partner's logo to Team assets
- Fix its edge with Touch up
- Put it on a story and change its colour

## Studio 3.0: faster, and works offline
id: studio-3
versions: 2.80.0, 2.86.0, 2.91.0–2.93.0, 2.99.0–3.0.0, 3.16.0–3.19.1
lead: Lighter, and ready with no signal.
team:
*Studio 3.0: faster, and works offline*
⚡ Pictures you've seen open straight from your phone
📴 The tools open with no signal
📦 Updates download much less
🎉 Occasion packs in the Brand kit

Please test:
- Turn on flight mode and open Restock
- Open an unfinished story from Home
- Look at the occasion packs in Settings → Brand kit

## New options in the tools
id: create-video-tools
versions: 2.70.0, 2.72.0, 2.74.0–2.77.0, 2.81.0–2.82.0, 2.87.0, 2.90.0, 2.95.0–2.97.0, 3.1.0–3.3.0, 3.6.0–3.8.0, 3.12.0–3.13.0, 3.15.0
lead: Text effects, auto light and new styles.
team:
*Studio: new options in the tools*
🔤 Shadow, outline and glow for words in Create
💡 Auto light fixes a dim photo in one tap
⭕ New looks: Circle in Photo story, Filled covers
📸 Restock: save, and the next photo opens by itself

Please test:
- Fix a dark shop photo with Light → Auto
- Add an effect to some words in Create
- Make restock stories for two shops in a row

## Find and start faster
id: home-saved-templates
versions: 2.78.0–2.79.0, 2.83.0–2.85.0, 2.94.0, 3.4.0, 3.10.0–3.11.0
lead: Find it faster, start today's post.
team:
*Studio: find and start faster*
🏠 Make today's post straight from Home
🗓️ Saved is grouped by time, and you can search by month
🔎 Search starts with your recent designs

Please test:
- Search Saved for "last month"
- Tap search on Home and open a recent design
- Rename a design from its ⋯ menu

## A smarter calendar and ideas
id: calendar-ideas
versions: 2.71.0, 2.73.0, 2.88.0–2.89.0, 2.98.0, 3.5.0, 3.9.0, 3.14.0
lead: See the gaps and stay on track.
team:
*Studio: a smarter calendar*
📅 See the free days in your week and month
🎯 Goals tell you if you're on track
💡 Pick a day as soon as an idea is planned
✅ Reviews go straight to the next design

Please test:
- Plan a post on a free day
- Check this month's goals
- Open a planned post and make its design

## Team saving you can trust
id: team-saving
versions: 2.60.0–2.69.0
lead: No more endless spinner.
team:
*Studio: team saving you can trust*
📱 iPhone saves no longer hang
📶 No signal? The design waits on your phone, then goes by itself
👀 Home and Saved show what hasn't reached the team
🩺 Check team saving is in Settings

Please test:
- Save a design to the team on your phone
- Leave Studio in the middle of a save, then come back
- Run Check team saving in Settings

## From plan to design in fewer taps
id: plan-to-design
versions: 2.43.0–2.57.0
lead: One tap from an idea to its design.
team:
*Studio: from plan to design*
💡 Make a design straight from an idea or a planned post
👆 Hold and drag a post to another day
🎨 Change a colour or a font everywhere on a page
📱 See what Instagram covers on your story

Please test:
- Open an idea and tap Make the design
- Move a post to another day, then undo it
- Turn on the story frame before you save

## Hand-drawn stories and explainers
id: hand-drawn
versions: 2.39.0–2.42.0, 2.58.0
lead: Crayon scenes and "What is cold brew?"
team:
*Studio: hand-drawn stories*
🖍️ Ten stories inside hand-drawn scenes
☕ The "What is cold brew?" carousel, ready to edit
🐱 The hoodie cat in 14 poses
🗂️ 24 ready designs for November and December

Please test:
- Open a hand-drawn story and change the words
- Add a crayon piece from Assets
- Read the cold brew carousel and tell us if anything is unclear

## Nothing gets lost
id: nothing-lost
versions: 2.33.0–2.35.1
lead: Your edits stay, and Back works.
team:
*Studio: nothing gets lost*
💾 Leave a design and your changes are still there
⬅️ Back returns to the same place you were
🎙️ Voice notes play properly
🧹 A calmer Ideas tab and clearer Saved cards

Please test:
- Change a saved design, leave, then open it again
- Open a template, then go back
- Play a voice note in Ideas

## November designs, GTA VI and cat reels
id: november-designs
versions: 2.31.0–2.32.3, 2.36.0–2.38.0
lead: Omani cat templates and two reels.
team:
*Studio: November designs*
🇴🇲 Omani cat templates for National Day and every day
🎮 Four GTA VI posts with words you can edit
🎬 The Good morning and National Day reels, ready to edit
🏷️ Put our logo on any video

Please test:
- Change the words on an Omani cat story
- Open a reel in the Video editor
- Add the logo to a video and move it

## Ideas, voice notes and a faster Home
id: ideas-voice-notes
versions: 2.18.0–2.30.0
lead: Talk an idea through as a team.
team:
*Studio: ideas and voice notes*
💬 Reply to an idea with text or a voice note
🎙️ Clearer voice notes, with speed control
👆 Swipe between Calendar, Ideas and Goals
⚡ Home and the calendar open faster

Please test:
- Add an idea and reply with a voice note
- Swipe from Calendar to Ideas
- Search for an idea from Home

## Post now, Feed and the brand kit
id: post-now-feed
versions: 2.6.0–2.17.0
lead: Post in three taps, see your grid.
team:
*Studio: post now, and see your feed*
📲 Post today's design from Home in three taps
🔲 See the Instagram grid before you post
🔁 Start with the same layout as last time
🎨 A Brand kit page with our logo, colours and fonts

Please test:
- Tap Post on today's planned design
- Open Calendar → Feed and check the grid
- Turn on reminders in Settings

## The new look for everyone
id: new-look
versions: 2.5.0–2.5.3
lead: Smoother pages, and no more copies.
team:
*Studio: the new look for everyone*
✨ A softer, smoother look on every page
💾 Saving again updates the same design, no copies
⬅️ Back asks before you lose a story

Please test:
- Change a saved design and save it again
- Go back from an unsaved story
- Switch between Calendar, Ideas and Goals

## Ideas, Goals and a clearer Save
id: ideas-goals-save
versions: 2.3.0–2.4.2
lead: Choose where Save goes, keep every idea.
team:
*Studio: ideas, goals and a clearer Save*
💾 Choose My phone or Phone + Team when you save
📅 Add any design to the calendar
💡 A home for every idea, even a voice note
🤝 Add a partner's logo for the whole team

Please test:
- Save a design with Phone + Team
- Add a saved design to the calendar
- Record a quick idea

## Studio 2.0: for the whole team
id: studio-2
versions: 1.54.0–2.2.1
lead: A calendar, and designs you can trust.
team:
*Studio 2.0: for the whole team*
🔄 Update a saved design, or save it as new
🕘 Older versions of team designs are kept
📅 The content calendar is part of Studio
✅ Save tells you when something is off-brand

Please test:
- Open a team design, change it and tap Update
- Restore an older version of a design
- Plan a story in the calendar

## National Day and the new label
id: national-day
versions: 1.41.0–1.42.0, 1.51.0–1.53.0
lead: Templates, a reel and new layouts.
team:
*Studio: National Day and the new label*
🇴🇲 26 National Day and new label templates
🎬 The New label reveal reel, ready to edit
🖍️ Words filled with crayon
📐 Five new layouts for posts and stories

Please test:
- Move a piece on a National Day template
- Open the New label reveal reel
- Try a new post layout with your photo

## Fixes on every screen
id: fix-round
versions: 1.43.0–1.50.0
lead: The right font, and clear messages.
team:
*Studio: a round of fixes*
🔤 Saved pictures always use the right font
📶 Studio tells you when there's no signal
🎬 The video preview no longer turns white
📝 Long words stay inside your design

Please test:
- Type a long headline in a story and save it
- Play a reel in the Video editor
- Tap around the Board on your phone

## Easier covers, stickers and Board
id: covers-stickers-board
versions: 1.34.0–1.40.0
lead: Shorter menus and more to add.
team:
*Studio: easier covers and stickers*
⭕ Pick each highlight cover's icon first, and size the can
👆 Swipe across Saved to pick several designs
⭐ Star the team's templates
🧩 Stickers and emoji on the Board

Please test:
- Make a highlight cover with a can on it
- Tap Select in Saved and swipe across designs
- Star a team template

## Emoji, backgrounds and quicker finds
id: emoji-backgrounds
versions: 1.23.0, 1.28.0–1.33.0
lead: Stickers, finishes, and a photo flip.
team:
*Studio: emoji and backgrounds*
😀 24 emoji stickers for every tool
🎨 Dots, glow and grain backgrounds in more tools
🪞 Flip a photo left to right
🔎 Search Saved for "today" or "this week"

Please test:
- Add an emoji sticker to a story
- Flip a selfie in Photo story
- Search Saved for "today"

## The Video editor arrives
id: video-editor
versions: 1.24.0–1.27.1
lead: Edit our reels, or your own clips.
team:
*Studio: the Video editor is here*
🎬 Edit our reels, or add your own clips
🎵 Set the volume of the music and every sound
↩️ Undo works, and your video is kept as you go
🔎 Search your saved designs

Please test:
- Trim a clip and add words over it
- Change the music volume
- Save a short video on your phone

## Stickers, text styles and favourites
id: text-styles-favourites
versions: 1.13.0–1.22.0
lead: Keep a look you love and reuse it.
team:
*Studio: text styles and favourites*
🅰️ Save a text look and use it again
⭐ Star your favourite templates
💾 Save the pictures of several designs at once
🎨 New background finishes for stories and carousels

Please test:
- Save a text style and use it on another story
- Star a template
- Select three designs in Saved and save their pictures

## Several shops in a row
id: shops-in-a-row
versions: 1.6.0–1.12.0
lead: Pick all your shop photos once.
team:
*Studio: several shops in a row*
📸 Pick all your shop photos at once
⏭️ Save one story and the next photo comes in
✨ Stickers for every tool
📄 Three ready feed posts in Templates

Please test:
- Pick three shop photos with + → Restock
- Copy one text's style to another
- Save a whole carousel in one go

## Your order, your photos, your covers
id: your-order
versions: 1.1.0–1.5.0
lead: Tools, carousels and covers your way.
team:
*Studio: your order, your photos*
📌 Put your tools in your own order
🖼️ Start a carousel or covers from your photos
🥫 Our can on a highlight cover
👀 See a saved design big

Please test:
- Start a carousel from your own photos
- Put a can on a highlight cover
- Sort Saved by name

## Studio 1.0
id: studio-1
versions: 0.8.0–1.0.0
lead: One Templates page and faster Restock.
team:
*Studio 1.0 is here*
📚 Every ready-made start on one Templates page
🥫 Restock in two taps, no photo needed
🖼️ New looks for Photo story and more Collage grids
📤 Share photos from your gallery to Studio (Android)

Please test:
- Make a restock story with the cans only
- Open Templates and start from one
- Try a new look in Photo story

## The first Studio
id: first-studio
versions: 0.1.0–0.7.1
lead: Start from a photo, find it in Saved.
team:
*Studio: the first version*
📸 Take a photo and start a story from it
💾 Save to your phone and the team together
🔎 Search everything from Home
⭕ Make a whole set of highlight covers

Please test:
- Start a restock story from a photo
- Save it to the team
- Find it again in Saved
