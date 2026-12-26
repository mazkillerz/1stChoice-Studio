# Studio changelog

The full record of Studio: every version and every change, newest first. The What's New page (`whats-new.html`) reads this file together with `releases.md`, which groups the versions into releases. Never remove a version, a card, a note or a picture. Keep the format exact:

- `## <version> · <date>` starts a version (newest first). A plain line under it says what the version is about; the page shows it at the end of the pop-up of each of its changes. (`milestone: <title>` still marks 1.0.0, 2.0.0 and 3.0.0.)
- `### <title>` starts a card in that version.
- Directly under the title, an optional type line: `type: feature` (a new tool or ability), `type: fix` (something was wrong, hard or broken and now is not) or `type: improve` (something that already worked now works or looks better; `type: design` means the same and is still accepted). A card without a type line counts as New. The page groups a release into **New** (feature), **Improved** (improve, design) and **Fixed** (fix), and uses the same three for the filter chips.
- `short: <10 words or fewer>`: the one line people see for this change, in plain words for the team. Leave it out when the title already is that line. Never over 12 words: `check_releases.py`, `release.py` and `tests/releases.mjs` refuse it.
- The lines after that are the card's note (plain text, one paragraph). The title, the note and the pictures open in a pop-up when someone taps the line.
- `![before](assets/whatsnew/<file>)` and `![after](assets/whatsnew/<file>)` add screenshots (either or both, paths from the site root).
- `[flag:<id>] <label>` puts a switch for a preview in the pop-up. Any other line that starts with `[try:` is ignored.
- Anything above the first `##` (this intro) is not shown.

`whats-new.html#v-2.3.0` opens the release that holds that version and marks its lines. A version no release claims shows under its month's **Small updates** by itself.

## 3.79.0 · 26 Dec 2026
A brand guideline you can send or print.

### Export PDF
type: feature
short: Export PDF: a print-ready brand guideline from the Brand kit
Tap Export PDF in the Brand kit. You get an A4 book with a cover, contents and a part for each topic, always made from the newest Brand kit. It works on phones and computers.
![after](assets/whatsnew/3.79.0-pdf-after.jpg)

## 3.78.0 · 26 Dec 2026
The whole brand on one page, and we can all edit it.

### The new Brand kit
type: feature
short: Brand kit: logo, colours, fonts, cat, cans, voice and series
Open Settings → Brand → Brand kit. Each topic has its rules, do's and don'ts, and real examples from Saved. Tap a colour or a line to copy it.
![before](assets/whatsnew/3.78.0-kit-before.jpg)
![after](assets/whatsnew/3.78.0-kit-after.jpg)

### Edit the Brand kit yourselves
type: feature
short: Edit any part of the Brand kit, for the whole team
Tap Edit on a section to change words, colours, pictures or their order. Every earlier version is kept, and one tap brings it back.
![after](assets/whatsnew/3.78.0-edit-after.jpg)

### Label colours in every colour picker
type: feature
short: Passion and Classic label colours in every colour picker
Passion #FEA603 and Classic #998B78. Colours you add in the Brand kit join the pickers too.

### No more "order now"
type: improve
short: Tools and templates point to sale points, not "order now"
New designs start with the map or the nearest sale point. Designs you saved before stay as they are.

### Template pictures show the newest label
type: improve
short: Template previews show the newest can label
The cans in the designs were already right; now the small previews match them.

## 3.77.0 · 26 Dec 2026
One card for each round, and a message ready for WhatsApp.

### What's New shows rounds, not versions
type: improve
short: What's New is now one short card for each round
Every big round is one card with New, Improved and Fixed, one line per change. Older rounds are a simple list by month. Tap a line for the full note and pictures. Nothing was removed, and old links still work.
![before](assets/whatsnew/3.77.0-releases-before.jpg)
![after](assets/whatsnew/3.77.0-releases-after.jpg)

### Copy for team
type: feature
short: Copy for team: a ready WhatsApp message on every card
Tap Copy for team and paste it in WhatsApp: the highlights, and two or three things to try.

### Pictures that went missing in a saved design
type: fix
short: A saved story got its missing window picture back
The story "Morning cold brew" had lost its window scene, because the picture was renamed in Assets. Designs now find renamed pictures, in Create and on the Board.

## 3.76.0 · 26 Dec 2026
Five new photo stories with your cans.

### Photo stories
type: feature
short: Five ready photo stories with your cans
Five ready stories in Templates, under Photo scenes: this or that, ice cold Passion, good morning, late night, and the cat in the ice. Change the words, then save.
![after](assets/whatsnew/3.76.0-scenes-after.jpg)

### The scenes on their own
type: feature
short: The same five scenes without words, in Assets
The five pictures without words are in Assets, under Story scenes.

## 3.75.0 · 26 Dec 2026
Got Talent vouchers.

### Got Talent: vouchers and rules
type: feature
short: Six Got Talent templates: vouchers, rules and two stories
Six new templates: the 1st and 2nd place vouchers, a voucher to fill in, the voucher rules, and two stories. They're on the Got Talent series page and in Templates. Change the @username and the discount, then save.
![after](assets/whatsnew/3.75.0-vouchers-after.jpg)

### New Got Talent pictures
type: feature
short: New Got Talent pictures: cat, tickets and a star rosette
The cat with a voucher, two ticket shapes and a star rosette are in Assets, under Got Talent.

## 3.74.2 · 26 Dec 2026
Series kits save again.

### Series: the asset kit saves
type: fix
short: A series' asset kit saves again
Save kit showed an error and kept nothing. It saves now, and so do the caption style and adding a picture to a series. If something can't be saved, Studio says so in plain words.

## 3.74.1 · 26 Dec 2026
Saving many pages at once works again.

### Save all: big sets go to your downloads
type: fix
short: Saving many pages goes to downloads in one tap
On Android, saving more than 10 pages at once, or a video over 50 MB, kept asking you to tap Save again. Now one tap puts everything in your downloads, at full quality. If Chrome asks to download several files, tap Allow.

## 3.74.0 · 25 Dec 2026
Videos on the Board.

### Videos on the Board
type: feature
short: Add videos to the Board
Add a video with the upload button, drop it on the board, or pick a clip from Team assets. Move, crop, turn and group it, and put words over it.

### Export frames as MP4
type: feature
short: Export Board frames as MP4 videos
Export makes a full-quality MP4 of every frame with a video. The other frames stay pictures.

## 3.73.0 · 25 Dec 2026
Videos in the story tools.

### A video where a photo goes
type: feature
short: Use a video where a photo goes, in eight tools
Photo story, Restock, Collage, Offer, Carousel, Two-photo split, New place and Cinematic bars take a video in their photo boxes. Tap Add a photo or video and pick one. Trim it and set the sound in Photo, then save it as an MP4. In a Carousel only the slides with a video become videos.
![after](assets/whatsnew/3.73.0-tools-after.jpg)

## 3.72.0 · 25 Dec 2026
Videos in your posts and stories.

### Put a video in any post or story
type: feature
In Create, tap Photo and pick a video, just like a photo. Move it, crop it, turn it, round its corners or give it a shape. Words, stickers and frames go over it or under it. Tap Video to trim it, change the sound or turn off the loop. Clips can be up to 60 seconds.
![after](assets/whatsnew/3.72.0-video-after.jpg)

### Got Talent: Winner video
type: feature
short: Got Talent winner video templates: a post and a story
Two new templates, a post and a story. Open one, tap the frame, pick the winner's video, done. Your own team templates keep their video spots too.

### Save video, at full quality
type: feature
short: Designs with a video save as full-quality MP4
A design with a video saves as an MP4, made from your original file. Keep working while the little counter runs, and keep Studio open. When it's ready, tap Save.
![after](assets/whatsnew/3.72.0-pill-after.jpg)

### Videos play in Saved
type: feature
A design with a video has a small play badge. Tap the badge to watch it. The calendar, Post now and Save pictures work with videos too.

### Clips in Team assets
type: feature
short: Keep video clips in Team assets
Add a video to Team assets once and use it in any design.

### Video editor: better quality
type: improve
short: Video editor keeps each clip's speed and loudness
Your clips keep their own speed (30 or 60 frames) and their own loudness. A project you save to the team opens on another phone with its clips.

### Team storage in Settings
type: feature
short: See how full the team's storage is, in Settings
See how full the team's storage is. Studio tells you on Home when it gets close to full. Your videos are never deleted.

### Tap through a frame
type: fix
short: Tapping inside a frame picks the photo behind it
Tapping inside a drawn frame now picks the photo or video behind it, not the frame.

## 3.71.0 · 24 Dec 2026
Pull down to close.

### Sheets close with a pull
type: feature
short: Pull a sheet down to close it
Menus, Settings and the other sheets that open from the bottom have a small handle on a phone. Pull the top part down to close, like in the tools. If it's still saving, it stays.
![before](assets/whatsnew/3.71.0-sheet-before.jpg)
![after](assets/whatsnew/3.71.0-sheet-after.jpg)

## 3.70.0 · 24 Dec 2026
One kind of page.

### Back and the title on one line
type: improve
short: Back and the page title share one line
What's New and the Board list open like Saved and Templates, with more room for what's in them.
![before](assets/whatsnew/3.70.0-header-before.jpg)
![after](assets/whatsnew/3.70.0-header-after.jpg)

### Empty pages help
type: improve
short: Empty pages tell you what goes there
No unfinished work or no boards yet? The page says what goes there.

### Ideas: all four stages fit
type: fix
short: Ideas: all four stages fit on a phone
Posted was cut off on a phone.

## 3.69.0 · 24 Dec 2026
The Board looks like the rest of Studio.

### Same blue, same buttons
type: improve
short: The Board has the same blue and buttons as Studio
The Board had its own blue and square buttons. Every tool is where it was.
![before](assets/whatsnew/3.69.0-board-before.jpg)
![after](assets/whatsnew/3.69.0-board-after.jpg)

## 3.68.0 · 24 Dec 2026
Calmer editors.

### Room for the tool's name
type: improve
short: Tool names no longer get cut on a phone
On a phone, Snap shows once you pick a layer. Until then it had nothing to do, and it cut long names.
![before](assets/whatsnew/3.68.0-editor-before.jpg)
![after](assets/whatsnew/3.68.0-editor-after.jpg)

### Layers scroll as one list
type: fix
The list was cut in the middle of the sheet. In Create, the blank sizes say 9:16, 4:5 and 1:1.

## 3.67.0 · 24 Dec 2026
Search in Templates.

### Find a template by its words
type: feature
Tap the magnifier in Templates and type a name, a folder or a tag, in Arabic or English. Back or Cancel shows everything again.
![before](assets/whatsnew/3.67.0-search-before.jpg)
![after](assets/whatsnew/3.67.0-search-after.jpg)

## 3.66.0 · 24 Dec 2026
The calendar starts at today.

### Today first
type: improve
short: The calendar starts at today
On a phone, the days before today wait behind one row, Earlier this week. It says so if a planned post never went out. Tap it for the full week, and it stays that way on your phone.
![before](assets/whatsnew/3.66.0-week-before.jpg)
![after](assets/whatsnew/3.66.0-week-after.jpg)

### Times read the same everywhere
type: fix
9 am and 8:30 pm, like on Home. Morning times had no am.

## 3.65.0 · 24 Dec 2026
Shorter menus.

### A design's menu fits the screen
type: improve
Versions and Redraw cover moved behind More, so Delete no longer hides below the screen.
![before](assets/whatsnew/3.65.0-menu-before.jpg)
![after](assets/whatsnew/3.65.0-menu-after.jpg)

### Calendar and Ideas in search
type: improve
short: Find Calendar and Ideas in the search shortcuts
Tap the search on Home: both are in the shortcuts now.

## 3.64.0 · 24 Dec 2026
The same bar on a computer.

### Home, Templates and Saved, one click away
type: feature
short: The bottom bar is on computers too
A small bar at the bottom of the screen, like on the phone. It was missing on computers.
![before](assets/whatsnew/3.64.0-dock-before.jpg)
![after](assets/whatsnew/3.64.0-dock-after.jpg)

## 3.63.0 · 24 Dec 2026
Arabic names line up.

### Arabic cards, tidy
type: fix
short: Cards with Arabic names line up
On an Arabic card the … button sits on the left, so the name and the time start at the same edge. Saved, Home and Ideas.
![before](assets/whatsnew/3.63.0-cards-before.jpg)
![after](assets/whatsnew/3.63.0-cards-after.jpg)

## 3.62.0 · 24 Dec 2026
Home reads right, in Arabic too.

### Today's post, clear at a glance
type: fix
short: Today's post on Home is clear at a glance
The title has its own line, with the time and how many more under it. An Arabic title used to scramble the count and get cut.
![before](assets/whatsnew/3.62.0-today-before.jpg)
![after](assets/whatsnew/3.62.0-today-after.jpg)

### Everything starts at the same edge
type: improve
short: Icons and headings on Home line up
The tool icons line up with their heading. The hold tip leaves after five visits, and Experimental is in Settings, About.

## 3.61.1 · 22 Dec 2026
Less to read, on every screen.

### A calmer Board
type: improve
short: The Board shows less text
Panels, dialogs and menus say less. Longer explanations sit behind a small ? next to a section's name.

### Shorter words everywhere
type: improve
short: Shorter words on every screen
Home, Settings, Series, the Save sheets and the tools too. Nothing was taken away.

### Series pictures on big photos
type: fix
short: Big photos no longer come out empty in a series
A photo too big for the phone can't come out empty in a series any more.

## 3.61.0 · 22 Dec 2026
Home, Templates and Saved are calmer.

### A simple icon for every tool
type: improve
Its own icon and soft colour, the same on Home, in All tools, in the + menu and in search. Series is on Home now, next to your tools.

### Templates, simpler
type: improve
short: Templates is simpler: folders, recent ones, then templates
The title, one row of folders, your recent ones, then the templates.

### One Filter button for tags
type: feature
short: One Filter button for all tags
In Saved, Templates and Create. Months first, then A to Z, old ones under Past. Search finds templates by tag too.

### No line under the header
type: fix
short: Page headers blend in, and no folder is hidden
Headers blend into the page on Saved, Templates and What's New, and no folder hides under the Sort button on a phone.

## 3.60.0 · 22 Dec 2026
Boards are for the whole team now.

### Share with team
type: feature
short: One switch shares a board with the team
One switch at the top of every board. On, it's in the team's boards and in Saved, and it saves by itself. Off, your copy stays and the team's copy is put away, never deleted.

### Two people, one board
type: feature
short: Two people can work on one board
Someone is already working on it? They turn on Share with team, you open it from the board list. When you both change it, both changes stay.

### Work on a board together (preview)
type: feature
short: See your teammates' changes live on a board (preview)
See each other's changes, names and pointers as they happen. Off until you switch it on, on every device that joins.
[flag:live] Work on a board together

### Boards show who saved them
type: fix
Boards saved to the team had no name on them.

## 3.59.0 · 22 Dec 2026
Find unfinished work, keep series together, and pull a photo apart into layers.

### See all your unfinished work
type: feature
short: See all your unfinished work in one place
Home, Continue editing, See all. Boards are there too. Mine and Team show whose it is; a teammate's opens on their own device until they save it.

### Series when you save
type: feature
short: Choose a series when you save
Every Save sheet, the Board's too, has an optional Series next to the folder.

### Move to
type: feature
short: Move designs and boards to a folder or series
Moves one or many designs and boards to a folder or a series. Undo puts them back.

### Series pages are full
type: improve
short: Series pages show their past designs and posts
Got Talent and من الآخر show their past designs and posts. Add puts many saved designs in a series at once.

### Image to layers (try it)
type: feature
short: Split a photo into layers (try it)
On the Board, open a photo's … menu; in Create, More. Tap things to cut them out, and turn words into text boxes. The photo is only hidden, and one Undo brings it back. The first use downloads about 23 MB for things, 8 MB for words.

## 3.58.1 · 22 Dec 2026
The Board: smooth for hours, crop that cuts the right side, and nothing gets lost.

### The Board stays smooth
type: fix
short: The Board stays smooth, with no more freezing
The freeze after every change is gone. It came from pictures the Board made while saving and never let go of.

### Nothing disappears
type: fix
short: Things no longer disappear from Board frames
Things you move into a frame stay visible, and boards that already lost something are repaired when you open them. Tap a layer and the Board goes to it.

### Crop cuts the side you pull
type: fix
The other sides and the picture stay where they are. Double-tap a photo to see the whole picture around the part you keep. Zooming the board never changes a crop.

### Print and export without a frame
type: feature
short: Print and export the Board without a frame
Pick the selection, the whole board or a frame. Print is in the board menu (Ctrl+P on a computer).

### No more empty pictures
type: fix
short: Very big pictures no longer come out empty
A picture too big for the phone is made a little smaller by itself instead of coming out empty.

### New font: Baloo Bhaijaan 2
type: feature
Arabic and English, in every font list: the tools, Create, Board and Video.

## 3.58.0 · 20 Dec 2026
Search finds everything in Studio.

### Search finds everything
type: improve
short: Search finds everything in Studio
Search now looks through designs, templates, series, ideas, voice notes, calendar posts, assets, every setting, tools and actions. It reads names, folders, tags, series, captions and the words written on designs: «من الآخر» finds every design with those words on it.

### Forgiving and grouped
type: improve
short: Search forgives typos and groups the results
Small typos still find it ("restok" finds Restock). Results come in groups (Designs, Templates, Series, Ideas and plan, Assets, Settings, Tools), a few each with Show all, and a row found by something other than its name says why. Saved's own search uses the same matching.

## 3.57.0 · 20 Dec 2026
Content series have their own page.

### Series
type: feature
short: Every content series has its own page
Each series (like «من الآخر؟» and «بين الرفوف») has its own page: its templates, its own asset kit, every past episode in order with date and caption (so a topic never repeats), what is coming on the calendar and in ideas, and an optional caption style. Find Series at the top of Templates.

### Make the next episode
type: feature
short: Make the next episode from the series page
Make an episode opens the series template with only the series' assets (Show all assets pulls from anywhere, + adds one to the series). The Save sheet already has the folder, the series tag and the caption. A new series takes four short steps: name, cover, asset sections, template.

## 3.56.0 · 20 Dec 2026
One Remove background, everywhere.

### One Remove background
type: improve
short: One Remove background screen everywhere
Photos in every tool, Create, the Board and Team assets now use the same Remove background screen. Auto picks the best mode, hold Before to compare, and Touch up fixes any edge by hand (restore or erase). Tap Edit cut-out to change it later.

### Cleaner hair and busy backgrounds
type: improve
short: Cleaner cut-outs on hair and busy backgrounds
Hair and soft edges on busy backgrounds come out cleaner, on your phone, for free.

## 3.55.0 · 20 Dec 2026
Templates match Saved.

### Templates in the same folders
type: improve
short: Templates use the same folders as Saved
Templates now use the same folders as Saved, with tags under them (Highlights, Reels, Got Talent…); past seasons fold into Past. No more double chips.

### One Recent row
type: feature
short: Recent and favourite templates share one row
Your most used templates and your favourites wait in one Recent row at the top. Tapping a template opens it straight in the editor.

## 3.54.0 · 20 Dec 2026
Tools are small tiles, so Home is shorter.

### Tools as tiles
type: improve
short: Tools are small tiles you can swipe
Your tools are now small tiles in one row: swipe sideways, the ones you use most come first, All tools is last. Press and hold a tile to start from a photo. Home is much shorter, so today's plan stays on top.

## 3.53.0 · 20 Dec 2026
The Board leaves the lab.

### Board is ready
type: feature
short: The Board is ready for everyone, no passcode
The Board, the free canvas, is out of Experimental: find it in All tools (no passcode). Add from Studio puts any saved design, template or asset on the board, and every piece stays editable: text stays text, photos stay photos. Save puts the board in Saved with a folder and tags, and it opens back in the Board.

### Smoother on phones
type: improve
short: The Board is smoother on phones
Bigger corner handles, press and hold to add to a selection, double tap to edit text or crop a photo, and Remove background on any picture.

## 3.52.0 · 20 Dec 2026
Goals is ready for real Instagram numbers.

### Goals reads Instagram
type: feature
short: Goals can fill in your Instagram numbers by itself
Once Instagram is connected, Goals fills in posts, stories, reels, reach, likes, saves, comments and followers by itself every day (stories several times a day, before their numbers expire). Each number shows this month against last month and a small six-month trend. Until it is connected, you type numbers as before.

### Connect Instagram (owner)
type: feature
short: The owner can connect Instagram in Goals
The owner sees a Connect Instagram card in Goals: paste the token once and Studio keeps it safe and renews it by itself. The steps for the Meta app are in SETUP_INSTAGRAM.md.

## 3.51.0 · 20 Dec 2026
Settings in four simple groups.

### Settings: Brand, Team, App, About
type: improve
short: Settings in four rows: Brand, Team, App, About
Settings is now four rows, one tap each: Brand (brand kit, team assets, brand check, phrasebook), Team (account, who's using Studio, owner, check team saving), App (look, buzz, reminders, install, storage) and About (What's new, welcome tour, send feedback, version).

### Previews are done
type: improve
short: Team workflow and Remove background are for everyone now
Team workflow (reviews, captions, phrasebook) and Remove background are now part of Studio for everyone. Import a Claude Design board and Moving stories were never used and are put away. The Previews row hides until there is something new to try.

### Light or dark, and the buzz
type: feature
short: Pick light or dark, and turn the buzz off
Settings → App → Look picks Auto, Light or Dark on this phone, and you can switch the little buzz on taps off.

## 3.50.0 · 20 Dec 2026
Saved is tidier: six folders, and tags for the rest.

### Saved in six folders
type: improve
short: Saved has six simple folders, with tags
Every design now sits in one folder: Stories, Posts, Restock, Occasions, Collabs or Games. The month, the cat style and anything else are tags under the folders (tap one to filter). Months that have ended fold into Past. The old groups are all still there as tags; nothing was lost.

### Save: one folder, tags if you like
type: improve
short: The right folder is already picked when you save
When you save to the team, the folder is already picked for you (Restock for Restock, Posts for posts, Stories for stories), so one tap saves. Tags are optional; Studio suggests this month and the tags you used last. The same picker is in every tool, Create, Video and the Board.

## 3.49.0 · 18 Dec 2026
A new Games section in Templates.

### Games in Templates
type: feature
short: A Games section in Templates, with the first game
A new Games chip in Templates holds story games to play with followers. The first one is «كمل الجملة»: a poll asking if they want to play, the intro, six sentences, an end story, a reply story for their answers with a meme, and two story templates for anything else. Every word is editable, and the cat writing with a big pencil is a new pose in Add asset.

## 3.48.0 · 18 Dec 2026
New can cut-outs from a better photo.

### New can cut-outs
type: improve
short: New can cut-outs from a better photo
Every can cut-out (Classic, Passion, both cans, with and without shadow) now comes from the new photo: a cleaner label, real water drops and a proper base. The file names and sizes are the same, so every template and saved design shows the new cans on its own.

## 3.47.0 · 18 Dec 2026
Two new «من الآخر؟» carousels.

### «من الآخر؟» Mocha and the coffee ban
type: feature
short: Two «من الآخر؟» carousels: mocha and the coffee ban
Two five-slide carousels: how mocha got its name from the Yemeni port of Mokha, and how coffee was banned in 1511 for less than a year. Both end on our cans painted in watercolor, and every word is editable. Find them in Saved → Posts and December.

## 3.46.0 · 17 Dec 2026
A new «من الآخر؟» carousel.

### «من الآخر؟ القهوة فاكهة»
type: feature
short: A «من الآخر؟» carousel: coffee is a fruit
Five slides on how the coffee bean is a seed inside a red fruit, ending on our cans painted in watercolor. Every word is editable. Find it in Saved → Posts and December; the scenes are in Add asset → «من الآخر · AI scenes».

## 3.45.1 · 17 Dec 2026
Saving now works on iPhone, and every save is safer.

### Saving now works on iPhone
type: fix
On iPhone, updating a saved design or saving one with a photo could stop with "Upload: No content provided", and nothing reached the team. Studio now reads every picture before it sends it, sends a fresh copy, and checks that it arrived in full before the design is saved. It works in Safari and in Studio on the Home Screen.

### A save that can't finish waits on your phone
type: fix
If the connection drops, Studio tries again by itself. If there is no connection, the team storage is busy or your team sign-in ran out, the design is saved on your phone and goes to the team by itself later. If the sign-in ran out, Studio asks for the team password once and then finishes the same save. Problems are now said in plain words, with a Try again button, and your design always stays open.

### Two people, one design
type: improve
short: Studio asks before you replace a teammate's work
If someone else saved a design after you opened it, Studio asks before you replace their work: Save as a copy, or Update anyway. The older version stays in Versions.

### Save log
type: improve
short: A Save log and a better saving test in Settings
Settings → Check team saving now also tests a photo kept on your phone, and has a Save log with your last 30 saves: phone, browser, picture size and what happened. Copy report includes it, so you can send it to the owner.

## 3.45.0 · 17 Dec 2026
24 new cat poses to build stories with.

### Cat poses
type: feature
short: 24 new cat poses for your stories
The hoodie cat in 24 poses, all cut out with a clear background: big crops for the bottom of a story, full body, feelings, seasons, and the cats from both Classic labels. Find them in Add asset, under the Cat groups.

## 3.44.0 · 16 Dec 2026
A fun "emergency box" story.

### Emergency box story
type: feature
short: An emergency box story for Sunday morning
«الأحد الصبح؟» with the Classic can in an emergency box and «خذلك كولد برو» underneath. It comes in two versions, one with an Arabic sign and one with an English sign, and the text is editable. Find it in Saved → Stories.

## 3.43.1 · 15 Dec 2026
New photos for the last two slides of the new label carousel.

### New label carousel, last two slides
type: improve
short: New photos on the label carousel's last two slides
The close-up now shows both labels, and the last slide has both cans on a podium. Both photos fill the whole slide, with the text on top.

## 3.43.0 · 15 Dec 2026
A launch carousel for the new label.

### New label carousel
type: feature
short: A launch carousel for the new label
«شكل جديد... ونفس الطعم» is a 4-slide carousel: the cans under a cloth, the reveal, a close-up of the label and a last slide with the map. Every word is editable. Find it in Saved → Posts and December; the photos are in Add asset → New label (Dec 2026).

## 3.42.1 · 15 Dec 2026
Owner-approved wording on two December stories.

### Story wording
type: fix
short: New approved words on two December stories
The morning story now says «يسرسح... ويصحصحك» and the Jumaa story says «خذلك كولد برو مع السح».

## 3.42.0 · 15 Dec 2026
Five new December stories with hand-drawn AI scenes.

### Five December stories
type: feature
short: Five new December stories with watercolor scenes
Morning cold brew, a goat teaser for «من الآخر؟», Jumaa Mubarakah in the majlis, Passion or Classic, and where to find us. Each one is an AI watercolor scene with the real cans and text you can edit. They are in Saved → Stories and December, and the scenes are in Add asset → Stories · AI scenes (Dec).

## 3.41.3 · 14 Dec 2026
The new-label cans are back to their original tall shape.

### Original can shape is back
type: improve
short: The new-label cans are tall again
The new-label cans use their first, taller shape again, as the owner preferred it over the short versions.

## 3.41.2 · 14 Dec 2026
The new-label cans now have the real can's short, wide shape.

### Cans in their real shape
type: improve
short: The new-label cans were made shorter and wider
**Cans · new label (Dec 2026)** were too tall. They are now short and wide like the real can, with the label filling most of the can, and the designs that use them were adjusted to match.

## 3.41.1 · 14 Dec 2026
The «من الآخر؟» badge is sharp now, and the goat story has cleaner pictures.

### Cleaner «من الآخر؟» carousels
type: improve
short: A sharper «من الآخر؟» badge and a cleaner goat carousel
The series badge is the full-quality logo, the goat carousel has a new cover (a goat with a coffee cherry) and redrawn night and sharing scenes with the same boy in every slide, and both covers have a bigger picture with a black «اسحب» pill.

## 3.41.0 · 14 Dec 2026
Deleted something by mistake? Undo brings it back.

### Undo after deleting a planned post
type: improve
Delete a post from the calendar and the note at the bottom now has **Undo** for 5 seconds. It puts the very same post back: its day, time, words, caption and designs, and a design or idea that was linked to it still finds it.

### Undo after removing team assets
type: improve
The same in Team assets: after **Remove** (one picture or several picked with Select), tap **Undo** and they are back in the library, in their folders, with their pictures.

## 3.40.0 · 14 Dec 2026
Simplify: a shorter Highlight Style sheet.

### Highlight Style is shorter
type: improve
short: Highlight covers: a shorter Style sheet
Highlight covers' **Style** sheet put **Line weight**, **Background colour** and **Icon and word colour** under **More settings**: most covers keep the look's own colours and the regular line. The sheet is 753 px tall instead of 924 px on a phone. Once opened, More settings stays open on this phone, and covers that already use your own colours keep them.
![before](assets/whatsnew/3.40.0-highlight-before.jpg)
![after](assets/whatsnew/3.40.0-highlight-after.jpg)

## 3.39.0 · 14 Dec 2026
Shapes can have a soft shadow too.

### Soft shadow on shapes
type: feature
Circles, squares, stars and the other shapes now have the same **Soft shadow** switch as cut-out pictures: tap the shape, then **Colour**, and tick **Soft shadow** under the outline. It lifts a shape off a photo or a busy background. Lines stay as they are.
![after](assets/whatsnew/3.39.0-shadow-after.jpg)

## 3.38.0 · 14 Dec 2026
The video timeline works with a keyboard and a screen reader.

### Video timeline by keyboard
type: improve
short: The video timeline works with the keyboard
On a computer the **playhead** is now one stop in the Tab order: the arrow keys move it, Shift + arrow jumps a second, Home and End go to the start and end, and a screen reader reads the time. The clips and texts on the timeline are one more stop: the arrow keys go from one to the next (up and down to the row above or below), Home/End to the first and last, and Enter selects it. Before, Tab went through every block one by one and the playhead could not be reached.

## 3.37.0 · 14 Dec 2026
Put several team pictures into a design in one go.

### Add several team assets at once
type: feature
In a design, open **Team assets**, tap **Select**, tick up to six pictures and tap **Add 3** (it counts what you ticked). They go in side by side across the middle of the design, all the same height, and one **Undo** takes them all out again. Before, each picture needed its own trip to the library.
![after](assets/whatsnew/3.37.0-many-after.jpg)

## 3.36.0 · 14 Dec 2026
The sticker look comes to Create.

### Sticker look in Create
type: feature
short: Sticker outline and shadow for cut-outs in Create
Cut-out pictures (a can with a see-through background, a team asset) can now get an **outline** in any colour and a **soft shadow** in Create, like on the tool pages. Tap the picture, then **Sticker** in the bar under it, and pick the colour and the width. The saved picture shows the same. Photos with no see-through parts don't show the button.
![after](assets/whatsnew/3.36.0-sticker-after.jpg)

## 3.35.0 · 14 Dec 2026
Simplify: Carousel's Style sheet is a fifth shorter.

### Carousel: the all-slides extras fold away
type: improve
short: Carousel: rarely used options fold away
![before](assets/whatsnew/3.35.0-carousel-before.jpg)
![after](assets/whatsnew/3.35.0-carousel-after.jpg)
Carousel's Style sheet was the longest of all the tools (981 px on a phone). **Logo on every slide**, **Slide counter**, **Counter place** and **Swipe arrow** are set once and rarely touched, so they now sit under **More settings** at the end of the sheet, which names them; it is now 795 px. Everything works and saves exactly as before, and once you open More settings it stays open on this phone.

## 3.34.0 · 14 Dec 2026
Undo in more places, and an Undo you can actually tap inside a sheet.

### Undo after archiving an idea or a reply
type: improve
**Move to the archive** on an idea, or on a reply in its thread, now shows **Undo** for 5 seconds; it brings it straight back, the same as Restore in the Archive.

### Undo after Take out
type: improve
short: Undo after taking designs out of a collection
In Saved, **Take out** (designs picked with Select while a collection is open) now has **Undo**: they go back into that collection and keep their other collections.

### Undo and messages on top of an open sheet
type: fix
short: Undo messages show on top of open sheets
A message shown while a sheet was open (an idea, a menu) sat behind the sheet, so its **Undo** could not be tapped. Messages now appear on top of the open sheet.

## 3.33.0 · 14 Dec 2026
Templates show what you need now first.

### Templates: this season first
type: improve
![before](assets/whatsnew/3.33.0-season-before.jpg)
![after](assets/whatsnew/3.33.0-season-after.jpg)
Templates opened with National Day long after the 18th. Now an occasion moves to the end (after Reels, before Team) once its dates have passed, and comes back to the front when its season starts again. Packs you use all year, like Got Talent, stay at the front. Nothing is taken away: every chip and template is still there.

## 3.32.0 · 14 Dec 2026
Board files keep their team pictures.

### Board files carry team pictures
type: fix
short: Board files keep their team pictures
A board saved as a file (**Save board file**) left out the pictures from Team assets, so on another computer, or when signed out, those layers were blank. Now the file carries a copy of each team picture. When you open it, Board still loads the picture from Team assets first and uses the copy only when it can't (signed out, offline), so a picture edited later in the library still shows its new version.

## 3.30.0 · 11 Dec 2026
Four coffee carousels are ready to edit, and the cans with the new label are in.

### Four coffee carousels
type: feature
short: Four hand-drawn coffee carousels, ready to edit
Under Posts and December · hoodie cat you now have four carousels made in the drawn style: **Cold brew vs iced coffee** (5 slides), **Coffee words** (6), **Ways to drink it** (5) and **From the tree to your can** (6). Every word is its own text you can retype, and the drawings, blobs, cat and cans can be moved or swapped. The dashed path runs on from one slide to the next, so keep the slides in order.

### Cans with the new label
type: feature
short: Cans with the new label are in Assets
Layers → Asset → **Cans · new label (Dec 2026)** has the Classic and Passion Fruit cans with the new label, with and without a soft shadow. The four coffee carousels already use them.

## 3.29.0 · 10 Dec 2026
Crop and turn a picture before its background is removed.

### Crop and rotate before cutting
type: feature
short: Crop and rotate a picture before cutting it out
![before](assets/whatsnew/3.29.0-crop-before.jpg)
![after](assets/whatsnew/3.29.0-crop-after.jpg)
In the Background step of Team assets, tap **Crop** at the top. Drag across the picture to draw a frame around the part you want, or drag its corners and edges; **Rotate** turns a sideways picture and **Reset** brings the whole picture back. **Done** (or your phone's Back) cuts out only what is inside the frame, so a logo in a screenshot or on a table comes out without the bits around it, and Logo or Photo is suggested again for the part you kept. The original kept for **Edit picture** is the cropped part at full size, so a small logo in a big photo keeps every pixel. Inside areas you tapped and your Touch up strokes move and turn with the picture. **Edit picture** has **Crop** too, and ✕ leaves the picture as it was.

### No shadow switch on a plain logo
type: fix
short: Plain logos no longer show a shadow switch
A big flat logo on white could show a **Keep the soft shadow** switch it did not need, because the soft edge around the logo was counted as a shadow. Now only a real shadow brings the switch.

## 3.28.0 · 10 Dec 2026
Pick several team assets at once, and see when a picture is already in the library.

### Select several team assets
type: feature
![before](assets/whatsnew/3.28.0-select-before.jpg)
![after](assets/whatsnew/3.28.0-select-after.jpg)
In Team assets, tap **Select** next to the folders, then tap the pictures you want. **Folder** moves them all into one folder (or takes them out of their folders), and **Remove** takes them out of the library in one go; designs that already use them keep them. **Select all** picks every picture on show, so open a folder or search first to pick just those. ✕ or your phone's Back stops selecting. The sort button is now an icon while folders are shown, so the folders and **Select** fit one row on a phone.

### Already in the library?
type: feature
short: Studio tells you when a picture is already there
![before](assets/whatsnew/3.28.0-dup-before.jpg)
![after](assets/whatsnew/3.28.0-dup-after.jpg)
When you add a picture that looks the same as one already in Team assets (the same logo sent twice, or saved again under another name), the Details step now says so and shows the one you have. From a design, **Use that one** puts the saved one in your design instead; from Settings, **Show it** opens it in the library; when you add several pictures at once, **Skip this one** moves on to the next. The same logo in another colour is not flagged, and **Add** still adds it if you want both.

## 3.27.0 · 10 Dec 2026
One-colour team logos can take any colour on your design.

### One-colour logos take any colour
type: feature
![before](assets/whatsnew/3.27.0-recolour-before.jpg)
![after](assets/whatsnew/3.27.0-recolour-after.jpg)
A team asset that is all one colour (a partner's black logo, a white icon) now gets a **Colour** row, like the brand logo. Tap it on your design, then **Colour**, and pick any colour: a black logo turns white for a dark photo in one tap, with smooth edges. **A** gives it back its own colour. The colour is saved with the design, comes out the same in the 2160×3840 picture, works with the sticker **Outline**, and **Paste style** passes it on. Pictures with more than one colour (two-colour logos, photo cut-outs) keep their own colours, so they only show the Outline.

## 3.26.0 · 10 Dec 2026
Cut-outs can look like stickers: an outline in any colour and a soft shadow.

### Sticker look for cut-outs
type: feature
short: Sticker look for cut-outs: an outline and a shadow
![before](assets/whatsnew/3.26.0-sticker-before.jpg)
![after](assets/whatsnew/3.26.0-sticker-after.jpg)
Tap a cut-out on your design (a team asset, a can or a picture logo), then **Colour**. Pick an **Outline** colour and it gets a sticker edge that follows its shape, holes and thin parts included. **Outline width** makes the edge thinner or thicker, and **Soft shadow** lifts the cut-out off the photo. Both are saved with the design, look the same in the saved 2160×3840 picture, and come along with **Copy style** → **Paste style**. Pick **None** to take the outline off again; a cut-out you never touch looks exactly as before.

## 3.25.0 · 10 Dec 2026
Adding a team asset fits one screen and takes a tap less from a design.

### The Background step fits one screen
type: improve
short: Adding an asset: the Background step fits one screen
![before](assets/whatsnew/3.25.0-bgstep-before.jpg)
![after](assets/whatsnew/3.25.0-bgstep-after.jpg)
**Pick the background** and **Touch up** now sit side by side, so the Background step fits a phone screen with no scrolling. Their icons line up with the text above them, and the colours you picked keep **Reset** right next to them.

### Added from a design, placed in it
type: improve
short: A new asset goes straight into your design
Adding a new team asset from a design (Asset → Team → **Add or browse** → **Add**) now puts it straight into your design once it is added: 5 taps instead of 6, because the extra **Use it now** screen is gone. Adding several pictures at once still ends on that screen, so you can go back to the library and choose.

## 3.24.0 · 10 Dec 2026
Send a picture to Team assets from your gallery or a chat, or drop it in on a computer.

### Share a picture to Team assets
type: feature
![before](assets/whatsnew/3.24.0-share-before.jpg)
![after](assets/whatsnew/3.24.0-share-after.jpg)
Got a partner's logo in a chat? On Android, with Studio installed, share the picture to **Studio** and pick **Team assets** under the photo tools. The background remover opens on it straight away, so it takes one choice instead of saving the picture, opening Team assets and finding it again. If you close it without adding, the picture waits on Home as **Your photo is in** until you use it. Several pictures at once are added one after another.

### Drop pictures on Team assets
type: feature
short: Drag pictures onto Team assets on a computer
On a computer, drag pictures from a folder onto Team assets to add them, the same as **Add** or paste. A dashed frame shows where to let go, and a dropped file never opens in the browser by mistake.

### Names that mean something
type: improve
short: New assets ask for a real name, not IMG_2041
A picture straight from the camera or a chat (IMG_2041, IMG-20261210-WA0003, Screenshot 2026-12-10) no longer gets that as its name: **Details** starts empty and asks for one, so the team can find it by searching. A name you type is kept if you go Back to the background step.

## 3.23.0 · 10 Dec 2026
Change a team asset's cut-out any time, from its original picture.

### Edit a team asset's picture later
type: feature
![after](assets/whatsnew/3.23.0-editpic-after.jpg)
Tap **⋯** on an asset in Team assets, then **Edit picture**. The remover opens on the original picture with everything as you left it: Logo or Photo, Strength, the inside areas you cleared and your Touch up strokes. Change what you need and tap **Save**. New designs get the new cut-out, and designs made before keep the picture they had, so nothing changes in a story you already posted. Assets added before this update open on the cut-out itself, because their original was not kept then.

### Touch up keeps your settings
type: fix
short: Touch up no longer resets your cut-out settings
A tap in **Touch up** on a phone, or any stroke on a computer, could quietly reset the remover behind it: back on the picture, Logo or Photo was no longer chosen, and Strength and the inside areas you tapped were back to the start. Now the brush only paints, and everything else stays as you set it.

## 3.22.0 · 10 Dec 2026
Cleaner edges on every cut-out, and Strength works on photos too.

### Cleaner edges, no white rim
type: improve
short: Cut-outs have clean edges, with no white rim
![before](assets/whatsnew/3.22.0-edges-before.jpg)
![after](assets/whatsnew/3.22.0-edges-after.jpg)
A cut-out could keep a thin light rim or white specks along its edge, most visible on a dark design. The remover now cleans the edge itself: it reads the background right next to each edge, takes away what still belongs to it and keeps the colour of your picture. This works in **Logo** and **Photo**, with no new button.

### Strength works for photos too
type: improve
short: The Strength slider works for photos too
![after](assets/whatsnew/3.22.0-photostrength-after.jpg)
**Photo** now has the same **Strength** slider as Logo: more strength trims the edge closer to your product or person, less keeps a little more around it. Moving it, or tapping an inside area, now takes about a second instead of a few, because the outline found the first time is kept while you adjust. Strength starts in the middle again whenever you switch between Logo and Photo.

## 3.21.0 · 10 Dec 2026
Fix any cut-out by hand with a brush.

### Touch up the cut-out with your finger
type: feature
![after](assets/whatsnew/3.21.0-touchup-after.jpg)
When the remover leaves a bit of background or takes a bit too much, tap **Touch up** under the picture while adding a team asset. **Erase** paints away what should go, **Restore** paints the original back. Pinch to zoom in on small parts, hold the eye to see the original, and Undo or Redo any stroke. Your edits stay when you change Strength or switch between Logo and Photo, and **Undo all** takes them away.

## 3.20.0 · 10 Dec 2026
The background remover keeps the inside of your picture.

### The remover keeps the inside
type: fix
short: Remove background keeps the white parts inside a picture
![before](assets/whatsnew/3.20.0-keepinside-before.jpg)
![after](assets/whatsnew/3.20.0-keepinside-after.jpg)
Adding a team asset with a white background now removes only the background around the picture. White and light parts inside it (a white cup, a label, the middle of a logo) stay exactly as they were, even when the outline has a tiny gap. Light grey parts no longer turn see-through or dark either. Before, **Clear inside areas** was on and took the inside away too.

### Tap to clear one inside area
type: improve
short: Tap to clear one area inside a cut-out
![after](assets/whatsnew/3.20.0-tapclear-after.jpg)
Want the middle of an O or a cup's handle gone? Tap it on the picture, and tap again to keep it. **Clear all** does every one at once. This replaces the Clear inside areas switch, so there is one switch less and keeping a white inside takes no tap at all. **Photo** works the same way: the whole subject stays solid, and a tap clears a gap, say between an arm and the body.

### A soft shadow is your choice
type: improve
short: Keep or drop a product's soft shadow
A product's soft shadow stays see-through, so it looks natural on any background. When a picture has one, **Keep the soft shadow** appears under the picture: switch it off to take the shadow away.

## 3.19.1 · 9 Dec 2026
A full check of Studio, and two small fixes.

### Unfinished stories open even with a lost photo
type: fix
If your phone had cleared one photo of an unfinished story, the whole story used to stay shut: **Continue** did nothing. Now it opens with everything else in place, and you can add the photo again.

### Occasion pack dates after midnight
type: fix
short: Occasion packs show the right date after midnight
Between midnight and 4 a.m., the Brand kit could read the date as yesterday's and call a pack's season over a day early. It now uses your phone's own date.

## 3.19.0 · 8 Dec 2026
50 improvements in one go: the round is done.

### 50 updates, every corner of Studio
type: improve
short: 50 small updates across all of Studio
Since 2.70.0, Studio had 50 updates in a row, each one checked before it reached you. A few to try if you missed them:
- **Plan:** week and month at a glance, gaps with one-tap Plan, Make the design from a planned post, ideas ↔ calendar links both ways.
- **Create:** text effects, align and spread layers, rename and move layers, page colours and fonts on every page, handles that fit small boxes.
- **Saved and search:** sections by date, move designs between collections, find a design by the words inside it or a day.
- **Tools:** Photo → Light → Auto, new Collage grids, Highlight's Filled covers, Carousel's swipe arrow, a Video cover picture.
- **Everyone:** works offline, calmer with Reduce motion, bigger small text, and the Brand kit shows the occasion packs.

## 3.18.0 · 8 Dec 2026
Occasion packs: see them in the Brand kit, and a checker for new ones.

### Occasion packs in the Brand kit
type: feature
![after](assets/whatsnew/3.18.0-packs-after.jpg)
**Settings → Brand kit** now ends with **Occasion packs**: National Day, Got Talent, GTA VI, the November and December cats. Each one says when it's in season ("In season now", "Every year, 1 Nov – 30 Nov" or "Always on") and what's inside. **Templates** opens the Templates page right on that pack.

### Getting a new pack ready
type: improve
short: A quick check for new occasion packs
When a new occasion (Ramadan, Eid, Winter camp) gets its own pack, one quick check now lists anything that would break, in plain words: a missing picture, a day that doesn't exist, a name another pack already uses, a template that wouldn't show under its chip. It also lists Arabic wording that still needs your OK. Every pack Studio has today passes.

## 3.17.0 · 8 Dec 2026
Behind the scenes: faster checks before each update.

### Faster safety checks
type: improve
short: Faster safety checks before each update
Nothing changes on your screen. Before each update reaches you, Studio runs its automatic checks; they now finish sooner. The two slowest checks are split in halves that run side by side, the slowest ones start first (the checker remembers how long each took last time), and a check that only stumbled because the computer was busy gets one quiet second try, alone. It's always named in the report, so real problems still stop an update.

## 3.16.0 · 8 Dec 2026
Easier on the eyes: reduce motion, zoom and small text checked everywhere.

### Calmer with "Reduce motion"
type: fix
short: Reduce motion now calms pop-ups too
If your phone has **Reduce motion** on, Studio already stopped its slides and pops, but the dimmed background behind a pop-up still faded in (Board showed it). Now nothing moves there either. A new check opens every main screen with Reduce motion on and makes sure nothing slides, spins or loops.

### Bigger small text
type: improve
short: The smallest text is bigger
The smallest labels were 10px: the slide numbers under Carousel's filmstrip, the times on Video's timeline, Create's size lines (1080×1920) and the little tags on cards. They're now at least 11px, so they're easier to read. Every main screen is also checked at 320px wide (a phone with zoom turned up) so nothing runs off the side.

## 3.15.0 · 8 Dec 2026
Create and Video: tidier sheets and handles.

### Handles that fit the box
type: improve
short: Create: text handles no longer overlap
![after](assets/whatsnew/3.15.0-handles-after.jpg)
In **Create**, a short line of words used to show three handles stacked at each side, all overlapping. Now a small box shows just its four corners; the side handles come back when the box is big enough on screen to keep them apart (make the words bigger or zoom in). The **Words** sheet also stops saying "Words" twice when there's only one text.

### Video: clearer Text and Sound sheets
type: improve
In **Video**, the group names in the sheets (like the reel's name above its words, or **Mix**) are now a smaller grey line, so they don't look like one more field to fill in.

## 3.14.0 · 8 Dec 2026
Calendar: open the idea a post came from.

### From the calendar back to the idea
type: improve
short: Open the idea from its calendar post
A post you planned from an idea now has **Open the idea** in its **⋯** menu on the Calendar. One tap takes you to the Ideas tab with that idea open, so its notes, links and pictures are right there while you make the post. (Ideas already showed their day on the calendar; now the link goes both ways.)

## 3.13.0 · 8 Dec 2026
Carousel: a swipe arrow.

### Swipe arrow
type: feature
short: Carousel: an optional swipe arrow on your slides
![after](assets/whatsnew/3.13.0-swipe-after.jpg)
In **Carousel → Style**, turn on **Swipe arrow on every slide but the last**. A small › sits on the right edge of each slide, so people know there's more and keep swiping. It's left off the last slide on its own, works on photo and plain slides, and goes well with Panorama slides that run across the swipe.

## 3.12.0 · 8 Dec 2026
Create: rename and reorder in Layers.

### Rename and move layers
type: feature
short: Rename and move layers in Create
![before](assets/whatsnew/3.12.0-layers-before.jpg)
![after](assets/whatsnew/3.12.0-layers-after.jpg)
In Create's **Layers** sheet, the layer you've chosen now shows its name in a box: type a new one and press Enter (clear it to get the automatic name back). Two arrows next to it move it forward or backward, so you can put words over a photo without opening Align. Names are kept with the design, and one undo takes back a move.

## 3.11.0 · 8 Dec 2026
Saved search: see why a design matched, and search by month.

### Search shows the words it found
type: improve
![before](assets/whatsnew/3.11.0-find-before.jpg)
![after](assets/whatsnew/3.11.0-find-after.jpg)
Searching in **Saved** already looked inside each design's words. Now, when a design is found that way (not by its name), the words appear under its name with the match marked, so you can see why it came up. Arabic reads right to left.

### Search by month
type: feature
short: Search Saved by month
Saved search understands more time words: **last week**, **this month**, **last month**, and month names such as **October** or **Oct** (the last 12 months). A design whose name has the word is still found by its name.

## 3.10.0 · 8 Dec 2026
Saved: tidier cards.

### No more "…" under a design's name
type: improve
short: Saved cards no longer cut the line under names
![before](assets/whatsnew/3.10.0-meta-before.jpg)
![after](assets/whatsnew/3.10.0-meta-after.jpg)
On a phone, Saved shows three designs a row, so the line under each name ("1 h ago · Restocks") was cut off as "1 h ago · …". Now a card shows the collection only where there is room for it (a tablet or a wide window), and just the time on a phone. Inside a collection, cards no longer repeat its name: they show another collection the design is in, if any.

## 3.9.0 · 8 Dec 2026
Reviews: go straight to the next design, and say what to change.

### Review the next design straight away
type: improve
When the owner reviews from **N waiting for your review**, tapping **Approve** or **Ask for changes** now opens the next design that is waiting, instead of going back to the list. The top of each one says how many are left after it ("2 more waiting after this one", "The last one waiting"). When none is left, the list shows that you are all caught up.

### Ask for changes says what to change
type: improve
**Ask for changes** now goes with a note. Whatever is typed in the note box is posted with it (on the spot you tapped, if you chose one), so the person who sent it knows what to do. If there is no note yet, Studio asks you to write one first.

## 3.8.0 · 8 Dec 2026
Highlight covers: a Filled look and ten more icons.

### Filled covers
type: feature
short: Highlight covers: a new Filled look
![before](assets/whatsnew/3.8.0-hl-before.jpg)
![after](assets/whatsnew/3.8.0-hl-after.jpg)
Highlight covers have a new choice under **Style → Behind the icon**: **Filled**. It draws a solid circle in the icon colour and the icon in the background colour on top, a bold look that stands out on a profile. It works for icons, words and the small word under an icon, and the colour pickers still change both.

### Ten more icons
type: feature
short: Ten more icons for highlight covers
New icons for Highlight covers: Ice, Cup, Drinks, Beans, Fresh, FAQ, Info, Orders, Night and Home. They sit at the end of the icon list (tap **More icons**). Covers you already made keep their icons.

## 3.7.0 · 8 Dec 2026
Board: search your layers.

### Search layers
type: feature
short: Search your layers on the Board
![before](assets/whatsnew/3.7.0-laysearch-before.jpg)
![after](assets/whatsnew/3.7.0-laysearch-after.jpg)
Board's **Layers** list now has a search field (an idea from Penpot). Type a layer's name, any words of a text layer, or a kind such as "text", "photo" or "rectangle": every match shows in one list, even inside groups, with the frame it sits in. Tap a result (or press Enter) to select it; Escape brings the full list back. Arabic words match too, with or without marks such as the shadda.

## 3.6.0 · 8 Dec 2026
Video: save a cover picture with your video.

### Cover picture for Instagram
type: feature
short: Save a cover picture with your video
When your video is ready, a new **Save cover picture** button saves the frame under the playhead as a picture, at full Studio quality (2160×3840 PNG). Instagram asks for a cover when you post a reel; pick "Add from camera roll" and choose it. The button shows which moment it takes (for example "frame at 0:03"); move the playhead before saving to choose another one.

## 3.5.0 · 8 Dec 2026
Plan: less to read when there's nothing there yet.

### A calmer empty Plan page
type: improve
short: The Plan page is calmer when it's empty
![before](assets/whatsnew/3.5.0-plan-before.jpg)
![after](assets/whatsnew/3.5.0-plan-after.jpg)
Two places on Plan said the same thing twice. In **Calendar**, a week with nothing planned no longer shows a row of day chips over the days (each day's own **+** does the same); it now just says "Tap + on a day to plan a post". In **Goals**, "Your numbers" shows one short line until you add numbers, instead of four empty tiles with dashes.

## 3.4.0 · 8 Dec 2026
Saved: move designs between collections in one go.

### Move to another collection
type: feature
short: Move designs from one collection to another
![before](assets/whatsnew/3.4.0-move-before.jpg)
![after](assets/whatsnew/3.4.0-move-after.jpg)
In Saved, open a collection, tap **Select**, tick some designs and tap **Collection**: a new **Move** switch takes them out of the collection you're in while it adds them to the new one, so there is no second step with Take out. The collection you're in is no longer offered as a choice, and when there is only one other collection it is picked for you. Studio remembers the Move switch on your phone.

### A tidier select bar
type: improve
short: The icons in the select bar line up
The icons in the select bar now sit on one line, even when **Save pictures** takes two lines on a small phone.

## 3.3.0 · 8 Dec 2026
Create: text effects for words.

### Shadow, Outline and Glow for text
type: feature
![before](assets/whatsnew/3.3.0-textfx-before.jpg)
![after](assets/whatsnew/3.3.0-textfx-after.jpg)
In Create, select some words and open **Font**: a new **Effect** row offers None, Shadow, Outline and Glow. Shadow adds a soft drop shadow, Outline draws a clean edge in the colour that stands out from the words, and Glow adds a soft light in the words' own colour. Each one is sized from the text, so it grows when the text grows and follows a new colour. Effects are kept in the design, undo in one step, and go with a saved text style.

## 3.2.0 · 8 Dec 2026
Collage: clean rounded corners with no gap.

### One rounded card when the gap is 0
type: improve
short: Collage: clean rounded corners when there's no gap
![before](assets/whatsnew/3.2.0-corners-before.jpg)
![after](assets/whatsnew/3.2.0-corners-after.jpg)
In Collage's grids, setting **Gap** to 0 with a **Corner radius** used to round every photo, so little notches of background showed where four photos meet. Now, with no gap, only the four outer corners are rounded, and the grid looks like one rounded card. With a gap, every photo keeps its own rounded corners as before. Borders follow the same rule.

## 3.1.0 · 8 Dec 2026
Photo story: a new Circle style.

### Circle
type: feature
short: Photo story: a new Circle style
![after](assets/whatsnew/3.1.0-circle-after.jpg)
Photo story has a ninth style: **Circle**. Your photo sits in a big round window with a soft ring around it, the headline goes above, and the small line and the logo are centred below. It works on any ground colour, and you can drag the photo inside the circle to choose what shows. It's in the Style sheet and in Templates (Photo story · white).

## 3.0.0 · 8 Dec 2026
milestone: Studio 3.0
Thirty sessions in one go: faster saving, a tidier Create, offline that holds up, and a shorter What's New.

### A What's New you can scroll
type: improve
short: What's New is shorter, with old versions folded
![before](assets/whatsnew/3.0.0-older-before.jpg)
![after](assets/whatsnew/3.0.0-older-after.jpg)
What's New had grown to almost 200 versions, all in one very long list. Now it shows the 12 newest, then one **Show older versions** button for the rest, so the page is about a tenth as long. A link to an old version still opens it, and the New / Improved / Fixed filters still work.

### Checked from end to end
type: improve
short: Every screen checked again for Studio 3.0
For 3.0, every test in Studio ran again (all the tools, Create, Board, Video, the calendar, Saved and the hub, in light and dark), along with the colour-contrast scan and the finger-size scan. The notes Studio's helper keeps about how things are built were brought up to date too.

## 2.99.0 · 8 Dec 2026
What's New: every card shows its pictures again; Settings says when there's news.

### Pictures back on six update cards
type: fix
short: Pictures are back on six update cards
![before](assets/whatsnew/2.99.0-cards-before.jpg)
![after](assets/whatsnew/2.99.0-cards-after.jpg)
Six recent cards (2.93.0 to 2.98.0) showed the picture file names as text instead of the before and after pictures. They show the pictures now. The page also understands that way of writing a picture, so the mistake can't come back, and two cards that used an unknown type now count as Improved.

### Settings says New
type: improve
short: Settings shows a New tag when there's news
In Settings, **What's new** now has a small **New** tag until you open the latest update, like the dot on the home screen.

## 2.98.0 · 8 Dec 2026
Calendar: the month at a glance, with its biggest gap.

### See the gaps in your month
type: improve
![before](assets/whatsnew/2.98.0-month-before.jpg)
![after](assets/whatsnew/2.98.0-month-after.jpg)
The Week view already showed how many posts are planned and which days are free. Now **Month** does too, in one quiet line above the grid: posts planned (and how many are ready), how many free days are left, and the **longest gap**, for example "Fri 18 – Thu 31, 14 days". Tap it to plan a post on the first day of that gap.
If no two free days come in a row, it shows the next free day instead. When every day has a post, it says so. Past months show nothing.

## 2.97.0 · 8 Dec 2026
Create: line things up with the page, and set the same gap.

### Line up with the page, and the same gap
type: improve
short: Create: line up with the page, with equal gaps
![before](assets/whatsnew/2.97.0-align-before.jpg)
![after](assets/whatsnew/2.97.0-align-after.jpg)
With several things picked in Create, **Align** now asks what to line them up with: **Each other** (as before) or **The page**. With The page, Centre puts every one in the middle of the page, and Left or Bottom puts them on that edge. Your choice stays on this phone.
**Spread out** with The page works with just two things and leaves the same space at the edges as between them. **Same gap** is a new slider: it starts at the gap they have now, and moving it puts exactly that space between each one, across or down, whichever way they run. Good for lists, price lines and stacked words. One undo puts everything back.

## 2.96.0 · 8 Dec 2026
Restock: several shops in fewer taps.

### Save, then the next photo by itself
type: improve
short: Restock: save, and the next photo opens by itself
![before](assets/whatsnew/2.96.0-shops-before.jpg)
![after](assets/whatsnew/2.96.0-shops-after.jpg)
When you pick several photos for Restock (one story per shop), each shop used to take three taps: Save, Save to my phone, then Next photo. Now the Save sheet has **Then open photo 2 of 3** under the Save button, and it's on. One save puts the picture in your Photos and opens the next photo with the same words and look, so each shop is just Save, then Save.
The story you just saved stays in Continue editing if you want to change it later. Turn the box off and it stays off on this phone: you get the Next photo button back. Phone + Team works the same way, and it only moves on once the team save is done.

## 2.95.0 · 8 Dec 2026
Tools: "More settings" keeps rarely used options out of the way.

### More settings
type: improve
short: Collage: rarely used options sit behind More settings
![before](assets/whatsnew/2.95.0-more-before.jpg)
![after](assets/whatsnew/2.95.0-more-after.jpg)
Collage's Layout sheet had 14 rows. The ones people rarely change (Border, Border colour, Corner radius, Outer margin and Edge space) now sit at the end under **More settings**, with their names listed so you know what's there. Open it once and it stays open on this phone. The settings work exactly as before, and designs that use them look the same.
Any tool can now put options there. Other tools were checked: folding one or two rows saves no space, so they stay as they are.

## 2.94.0 · 8 Dec 2026
Brand kit: easier to find things and to try fonts.

### A shorter brand kit with tools that help
type: improve
short: A shorter brand kit with quick links
![before](assets/whatsnew/2.94.0-brandkit-before.jpg)
![after](assets/whatsnew/2.94.0-brandkit-after.jpg)
Settings → Brand kit (or search "brand kit") was very long. Now:
- **Chips at the top** (Logo, Colours, Fonts, Words, Assets, Looks) jump straight to each part.
- **Colours** show an **Aa** in the text colour that reads best on them, and say "White text" or "Dark text" (or "big only" when even the best choice is weak). Tap a colour to copy its code, as before.
- **Try your words:** type a line under Fonts and every font shows it.
- **Approved words** show 4 lines per group with **Show all**. Search still looks through every line and says how many match.
- **Assets** fold to one row per group (name, three small pictures, how many); the first two stay open.
The page is about a quarter of its old length.

## 2.93.0 · 8 Dec 2026
Offline: tools and drafts work with no signal, and updates don't download everything again.

### Works with no connection
type: improve
short: Tools open with no connection
- **Tools open offline with their example photos.** Home now quietly saves the brand's sample photos on your phone once, so Offer, Collage, Restock and the others open with their picture even with no signal.
- **Your drafts open offline** from Continue editing, as before, and keep everything you typed.
- **Video editor offline** starts a blank video (with a short note) instead of an error: the brand reels need a connection, your own clips and photos don't.

### Updates are lighter
type: improve
short: Updates download much less
![after](assets/whatsnew/2.93.0-update-after.jpg)
Before, every Studio update also threw away the pictures saved on your phone (tool pictures, sample photos, fonts, the cut-out tool's 15 MB model), so they all downloaded again. Now an update replaces only the code; pictures stay. When a new version arrives while Home is open, a note says **Studio has been updated** with a **Reload** button. Tool pages never interrupt you: they pick up the new version next time you open them. Toast buttons such as Undo and Reload are now a full 44 px tap.

## 2.92.0 · 8 Dec 2026
Speed: less to download.

### Pictures you've already seen load from your phone
type: improve
short: Pictures you've already seen open from your phone
Every saved picture (covers, team pictures, calendar pictures) is opened with a private link that lasts an hour. Studio used to ask for a new link on every page, and a new link meant your phone downloaded the same picture again. Now each link is kept on your phone for its life, so going back to the Calendar, Team pictures, Create's design list or older designs shows pictures from your phone at once. Home's first 80 designs already did this; now everything does. Sign out clears the links.

### A lighter Home page
type: improve
The small Studio mark at the top of Home was a 76 KB picture shown at 34 px. It is now a 3 KB copy that looks the same.

## 2.91.0 · 8 Dec 2026
Accessibility: better with a keyboard and a screen reader.

### Keyboard and screen reader fixes
type: fix
short: Works better with a keyboard and a screen reader
An automatic accessibility check (axe) went over the hub and the tool pages, and a keyboard pass checked each focus stop. Fixed:
- **Create:** a sheet opened from the bar now moves focus to its title, and Escape or Done gives it back to the button you came from (the tool pages already did this). The design name box shows a clear focus colour. The page has a proper title for screen readers, and its sheet header no longer counts as a second page header.
- **Search:** the search box is announced as a search with suggestions, and the result sections use the right heading level.
- **Home:** the Ideas and Goals buttons were hidden from screen readers after loading; now they are read out.
- **Templates and Saved** are marked as the main part of the page, so "skip to main" works there.
- **Template cards** are read by their own words (title, then the line under it), the same words you see.
- **Video editor** has a page title for screen readers.
Nothing looks different, except the focus colour on Create's name box.

## 2.90.0 · 8 Dec 2026
Create: a much shorter Add sheet.

### Add is a quarter of the length
type: improve
short: Create: a much shorter Add sheet
![before](assets/whatsnew/2.90.0-add-before.jpg)
![after](assets/whatsnew/2.90.0-add-after.jpg)
In Create, the Add sheet used to be one very long scroll (about 40 screens on a phone). Now:
- **Recent** at the top repeats the last 8 things you added, so a second can, sticker or shape is one tap.
- **Brand picture groups** fold to one row each (name, three small pictures, how many). Logo and Cans stay open; tap any other group to open it.
- **Long sections** (Elements, Shapes, Icons, Drawn, Emoji, Phone emoji) show their first rows and a **Show all** button.
The sheet is now about a quarter of its old length.

## 2.89.0 · 8 Dec 2026
Goals: see if you're on track.

### Goals tell you if you're on track
type: improve
![after](assets/whatsnew/2.89.0-pace-after.jpg)
This month's goal cards now say how you're doing. **On track · 10 to go** means you have posted enough for the days so far; **Behind · 11 to go in 24 days** means you need to catch up. A goal you've reached, a kind with no goal and past months show no line.

## 2.88.0 · 8 Dec 2026
Ideas: from Planned to the calendar in one tap.

### Pick a day right after Planned
type: improve
short: Pick a day right after planning an idea
When you tap **Move to Planned** on an idea that isn't on the calendar yet, the note at the bottom now has a **Pick a day** button. It opens Add to calendar with the idea's title, type and notes filled in, and once you save, the idea shows its day. Ideas already on the calendar, and other moves, just say where they went.

## 2.87.0 · 8 Dec 2026
Offer: outline tiles.

### Offer tiles can be outlines
type: new
Offer's Style sheet has a new choice, **Tiles: Solid or Outline**. Outline draws each offer tile as a ring in the style's colour with the words inside, a lighter look that lets the background show. It works on White, Cream, Black and Full photo. Solid stays the default, so saved offers look the same.
![after](assets/whatsnew/2.87.0-outline-after.jpg)

## 2.86.0 · 8 Dec 2026
Saving: see which design is going to the team.

### Clearer sending from the waiting bar
type: improve
short: See which waiting design is being sent
When designs saved without a connection are sent from Home's “not sent yet” bar, it now says which one is going and how far it is: “Sending 2 of 3: “Offer” · photo 1 of 2…”, then the cover, then saving. Before, it only showed the step, so with several waiting you could not tell which one it was on.

## 2.85.0 · 8 Dec 2026
Simplify: the design menu puts the everyday actions first.

### Rename and Duplicate come first
type: improve
short: Rename and Duplicate come first in a design's menu
In a saved design's menu (the ⋯ on its card), the rows are now in the order people use them: Rename, Duplicate, Select more, then Team and Versions, with Redraw cover (a repair you rarely need) just above Delete. Settings was checked too: its rows are already grouped and short, so it stays as it is.
![before](assets/whatsnew/2.85.0-menu-before.jpg)
![after](assets/whatsnew/2.85.0-menu-after.jpg)

## 2.84.0 · 8 Dec 2026
Home: make today's post in one tap.

### Make today's post from Home
type: improve
When today's planned post has no design yet, the Calendar card on Home now has a **Make** button (where **Post** shows once it has one). It opens the same “Make the design” choices as the calendar, and the design you save goes on that post. The card itself still opens the calendar.
![before](assets/whatsnew/2.84.0-make-before.jpg)
![after](assets/whatsnew/2.84.0-make-after.jpg)

## 2.83.0 · 8 Dec 2026
Templates: a shorter first view.

### Templates opens with a taste of each kind
type: improve
short: Templates shows four of each kind first
The Templates page used to list all 116 templates one after another, a very long scroll. Now **All** shows the first four of each kind, with a **See all 29 National Day** button under them that opens just that kind. Back brings you to the same place in All. Small kinds (five or fewer) still show everything, and Favourites and Recently used stay on top.
![before](assets/whatsnew/2.83.0-peek-before.jpg)
![after](assets/whatsnew/2.83.0-peek-after.jpg)

## 2.82.0 · 8 Dec 2026
Board: flex stacks can wrap and fill the width.

### Wrap and Fill width in Board stacks
type: new
short: Board stacks can wrap and fill the width
In Board (Experimental, with the Flex layout preview on), a row stack that doesn't fit its contents has a new switch, **Wrap onto more lines**: things that don't fit go to the next line, and each line keeps the stack's spread and gap. Good for a row of flavour chips or prices. A column stack has **Texts and boxes fill the width**: texts and rectangles stretch to the stack's width, so a menu's lines and bars all line up. Undo, save and copies keep both.

## 2.81.0 · 8 Dec 2026
Video: see the length while you trim.

### A length label while you trim
type: improve
short: Video: see the length while you trim
In the video editor, dragging the edge of a clip, a text or a sound now shows a small label over it with its new length, like “2.6 s”, and the length inside the clip changes with it. Moving a text or a sound shows where it will start. You no longer have to let go to see how long a photo stays on screen.
![after](assets/whatsnew/2.81.0-trimlabel-after.jpg)

## 2.80.0 · 8 Dec 2026
Simplify: a full check of Studio after ten updates.

### Checked from top to bottom
type: fix
short: Every screen checked in light and dark
Every screen was checked again in light and dark: text contrast, Arabic reading right to left, buttons big enough to tap on a phone, and every test of every tool. All clear. One small fix: the line at the bottom of Home now reads “Studio 2.80.0 · What’s new” with the space back before the dot.

## 2.79.0 · 8 Dec 2026
Search: recent designs, and what to do when nothing is found.

### Search starts with your recent designs
type: improve
Tap the search field and, under the shortcuts, you now see the last four designs the team opened or changed, with their pictures. One tap opens the design. When a search finds nothing, it now offers what to do instead: save the words as a new idea (they are typed in for you), start a new design in Create, or browse the templates.
![before](assets/whatsnew/2.79.0-search-before.jpg)
![after](assets/whatsnew/2.79.0-search-after.jpg)

## 2.78.0 · 8 Dec 2026
Saved: sections by time.

### Saved is grouped by time
type: improve
When Saved is sorted by Recent (or Oldest) and holds designs from different weeks or months, small headings now split it: This week, Earlier this month, then each month. A long list is easier to scan for “that offer from October”. A to Z, a short list or a list from one week shows no headings, so nothing changes there.
![after](assets/whatsnew/2.78.0-sections-after.jpg)

## 2.77.0 · 8 Dec 2026
Highlight covers: their names on the profile preview.

### Name your highlights in the profile preview
type: improve
Highlight covers → the profile preview (the grid button next to the covers) now has a name under each circle, as on Instagram. Tap a name and type it (up to 16 letters, Arabic too) to see how the whole row reads before you post. The names are kept with the design but never drawn on the covers.
![after](assets/whatsnew/2.77.0-hlnames-after.jpg)

## 2.76.0 · 8 Dec 2026
Auto light for dim shop photos.

### Auto light: one tap for a dim photo
type: feature
short: Auto light: one tap fixes a dim photo
Photo → Light now has an Auto button. It looks at your photo and sets the light for it: a dim photo from inside a shop comes up, a burnt one comes down, and a photo that is already fine stays as it is. Your look (Warm, Cool…) stays; only the Light slider moves, so you can still nudge it, and Undo puts it back.
![after](assets/whatsnew/2.76.0-autolight-after.jpg)

## 2.75.0 · 8 Dec 2026
Simplify: a bigger preview while you change a colour.

### Layer colours fold to one row
type: improve
Tap a word, button or shape → Colour now shows Auto, five colours and ⋯ on one row, like the Style sheets since 2.50.0; ⋯ opens the rest, your recent colours, the colour wheel and #hex. A colour you picked further down always stays in view, and the row stays open while you type a #hex. The panel is one row shorter, so the design above it is about 55 px taller on a phone. Taps for the first five colours are the same.
![before](assets/whatsnew/2.75.0-inspcol-before.jpg)
![after](assets/whatsnew/2.75.0-inspcol-after.jpg)

## 2.74.0 · 8 Dec 2026
Create: Instagram's story frame over your story.

### Story frame in Create
type: feature
short: Create: see Instagram's story frame over your story
Like the tool pages since 2.49.0, Create can now lay Instagram’s top bar (progress, name) and reply bar over a story page, so you see what they will cover before you post. Switch it on in Page → Show Instagram’s story frame, or in the design menu (⌄) → Story frame. It is only on your screen, never in the saved picture, and the setting is shared with the tool pages’ frame button.
![after](assets/whatsnew/2.74.0-crframe-after.jpg)

## 2.73.0 · 8 Dec 2026
The Calendar week at a glance.

### See the week at a glance, and plan the free days
type: improve
short: See your week at a glance in the calendar
Calendar → Week now starts with one quiet line: how many posts are planned this week and how many are ready, then the days from today on with nothing planned yet. Tap one of those days to plan a post on it. Past weeks show nothing extra; a week with a post every day says so.
![after](assets/whatsnew/2.73.0-week-after.jpg)

## 2.72.0 · 8 Dec 2026
Create: change a colour or a font on every page at once.

### Page colours and fonts: on all pages
type: improve
short: Change a colour or font on every page
In Create, Page → a colour or a font now has “On all N pages” when other pages use it too. Switch it on and the change reaches every page at once (handy for a carousel or a set of covers); switch it off again and the other pages go back. It starts off, so nothing changes on other pages unless you ask.

## 2.71.0 · 8 Dec 2026
Make the design straight from a new planned post.

### Make the design from a post you are planning
type: improve
short: Make the design while you plan a post
Planning a new post on the Calendar, “Make the design” now shows as soon as you pick Post, Story or Reel. Tap it and the post is saved (day, time and caption) and the makers for that format open; save the design to the team and it lands on that post. Before, you had to save the post, open it again and then tap Make the design.

## 2.70.0 · 8 Dec 2026
Simplify: shorter Style sheets, the words place and short choices on one row.

### Words place and short choices sit on one row
type: improve
short: Shorter Style sheets: short choices share a row
The words place pad and the rows with two or three short choices (Headline size, Slide counter, Counter place, Behind the icon, Line weight) now sit on one row with their name, like the sliders since 2.55.0. The name also says where the words are (“Bottom · right”). Style sheets are shorter on a phone: Photo story 821 → 728 px, Carousel 1036 → 915, Highlight 951 → 896, Restock 692 → 664. Taps are the same; every square stays at least 44 px.
![before](assets/whatsnew/2.70.0-oneline-before.jpg)
![after](assets/whatsnew/2.70.0-oneline-after.jpg)

## 2.69.0 · 6 Dec 2026
The end of the save round: every step of a team save ends.

### Saving never waits forever for the HD cans
type: fix
short: Saving no longer waits forever for the HD cans
On slow data an iPhone could sit on “Getting the HD pictures…” for minutes. Save now counts them (“1 of 2…”) and, if they still have not arrived after a minute, stops and says so; tap Save again when the connection is better. It never saves a lower-quality picture instead.

## 2.68.0 · 6 Dec 2026
Saved shows designs not sent yet.

### Saved shows what has not reached the team
type: improve
A design that is still waiting on this phone now also shows at the top of Saved, with its picture and a “Not sent yet” badge, so nobody thinks it is lost. Tap it to send it now or remove it; it moves into the normal list by itself once the team has it.
![after](assets/whatsnew/2.68.0-notsent-after.jpg)

## 2.67.0 · 6 Dec 2026
Check team saving: a test and a report, from Settings.

### Check team saving, from Settings
type: feature
short: Check team saving from Settings
Settings → Help and more → Check team saving tries each step a team save needs on this phone: the connection, the sign-in, the team list, reading the team's designs and sending a tiny test picture (removed again), and lists any design still waiting to be sent. If something is wrong, tap Copy report and send it to the owner: it holds the steps, the phone and the last team saves, so a problem on one iPhone can be found without guessing.
![after](assets/whatsnew/2.67.0-savecheck-after.jpg)

## 2.66.0 · 6 Dec 2026
Leave mid-save: Studio finishes it for you.

### Leaving in the middle of a save is safe
type: fix
Every team save is now kept on the phone before it is sent. If you leave the page while it is still sending (to Instagram, the lock screen, another tool), the next Studio page you open finishes it by itself, and a save that is still running in another tab is never sent twice.

## 2.65.0 · 6 Dec 2026
Create and the Video editor: the same safe team saving.

### Create and the Video editor save like the tools
type: fix
short: Create and Video save as safely as the tools
Everything the tools learned in this update now works in Create and the Video editor too: a save with no signal waits on the phone and goes to the team by itself, a second try fills the same design instead of making a copy, and Create starts its team save side by side with the share sheet. Create's Save sheet shows “Sending the photo · 40%…” while it works.

## 2.64.0 · 6 Dec 2026
See what has not reached the team yet, and send it.

### Not sent yet? Home tells you
type: feature
short: Home shows designs not sent to the team yet
When a design is waiting on this phone to go to the team, Home shows “1 design not sent yet” at the top, with Send now. Tap the words to see each one: its name, tool and when it was saved, and if the team turned one down, why. From there you can send them all, or remove one from this phone (it asks first, and its draft stays in Continue editing). The bar goes away by itself once everything is in the team.
![after](assets/whatsnew/2.64.0-waiting-after.jpg)

## 2.63.0 · 6 Dec 2026
No signal? The design waits on your phone and goes to the team by itself.

### No signal? Your design waits on the phone
type: feature
When a team save cannot reach the team (no signal, far too slow), the design is kept on this phone with its photos, and the Save sheet says so: “No connection right now. It is kept on this phone and goes to the team by itself when the connection is back.” It is sent when the signal comes back, when you open Studio again, or when you come back to the app, and a note says when it is in. Saving the same design again later never makes a copy.

## 2.62.0 · 6 Dec 2026
A cut-off save tries again by itself, and never makes a copy.

### Saving picks itself up after another app
type: fix
short: A cut-off save picks itself up again
If the phone goes to another app or the lock screen while saving to the team, and the connection is cut off, Studio now tries once more by itself when you come back (“The connection was cut off. Trying again…”). A new design gets its place in the team before the first try, so a second try, or tapping Save again, fills the same design. It never makes a copy.

## 2.61.0 · 6 Dec 2026
The team save starts while the share sheet is still open.

### The team save starts while the share sheet is open
type: improve
short: The team save starts while you share
With Phone + Team, the design now starts going to the team as soon as the picture is made, side by side with the share sheet. It used to wait until the sheet closed, so on an iPhone it often had not started yet when you went on to Instagram. Now it is usually done before you close the sheet. Taps are the same: Save, choose Phone + Team, Save.

## 2.60.0 · 6 Dec 2026
Team saves on iPhone: no more endless spinner.

### Team saves no longer hang on iPhone
type: fix
Saving to the team on an iPhone could spin on “Saving to the team…” and never finish. Three causes are fixed, for every tool, Create and the Video editor. (1) The sign-in waited forever for a lock shared by all Studio tabs; Safari freezes tabs in the background, and a frozen tab could hold that lock for good. Now Studio waits a few seconds, then goes on. (2) A photo upload that stops moving (Safari pauses it when the share sheet or another app takes over, or the signal drops) is now stopped after 25 seconds without progress and sent again by itself, instead of waiting forever. (3) Studio's settings and its cloud code load side by side; if the cloud code arrived first, every save failed for the whole visit. It now reads the settings when it needs them.

### See how far a team save got
type: improve
While it saves to the team, the Save sheet now says what it is doing: “Sending the photo · 45%…”, “Sending the cover…”, then “Saved to the team”. Same in Create and the Video editor. If the phone cannot make the picture (out of memory), it says so in words instead of waiting.
## 2.59.0 · 6 Dec 2026
Got Talent: November's winners carousel and two stories to warm people up, ready in Saved.

### November's Got Talent winners
type: feature
short: November's Got Talent winners, in one carousel
In Saved → Posts: "Got Talent · November winners", all 7 slides in one design: cover, the five winners with their place (المركز الأول to الخامس) under the frame and their @username, and "your photo could be next". Winner 1 posted a video, so their slide uses a landscape frame and holds a still from it; post the video file for that slide. In Saved → Stories: "results coming" and "think you won?" (with room for a poll sticker). Add asset → Got Talent also has the landscape frame for wide videos and photos.

## 2.58.0 · 30 Nov 2026
10 November stories inside detailed hand-drawn scenes, the empty scenes to build your own, and polished explainer drawings.

### 10 stories with hand-drawn scenes
type: feature
short: Ten stories inside hand-drawn scenes
In Saved → November · Omani cat, named by their scene: Living room, Majlis, Kitchen, Office, Front door, Bedroom, Picnic, Desert camp, Corniche and Shop. The Omani cat inside detailed hand-drawn scenes (pen lines that taper and overshoot, coloured-pencil shading, paper texture), all at one size, with the can at a believable size next to him and the National Day logo. Every text, the cat, the can and the scene are separate layers, so you can retype, move or swap any of them.

### Hand-drawn scenes and doodles
type: feature
short: Ten empty scenes and doodles to build with
Add asset → Hand-drawn scenes has all ten empty scenes to build your own stories on. Add asset → Hand-drawn doodles has a moon, sun, thermometer, map pin, five stars and a heart.

### Explainer drawings polished
type: fix
short: Cold brew explainer drawings polished
In Add asset → Cold brew explainer. Step 1: the coffee bag is tipped toward the jar and the grounds pour only from its open mouth; the water jug keeps its water level when tilted and has ice cubes inside. Step 3: the felt filters have a soft felt look (no lines) and drip into a coffee server. Step 4: that server pours a smooth stream into an open can, with no stray drops. Cans in every drawing now look like our can (lid, coffee showing above and below the label), the fridge lost its black blob, the 8 am lecture card has an alarm clock instead of the pencil, and the spot-the-difference kitchen is roomier.

## 2.57.0 · 29 Nov 2026
See your highlight covers the way your profile shows them.

### Highlight covers on your profile
type: feature
short: See your highlight covers on your profile
In Highlight covers, the See all button (the squares next to the covers) now opens On your profile: your covers as the round highlights under a profile header, each cropped to the circle Instagram shows. You see the whole set at once, the way followers will. Tap a circle to open that cover.
![before](assets/whatsnew/2.57.0-profile-before.jpg)
![after](assets/whatsnew/2.57.0-profile-after.jpg)

### All slides shows properly again
type: fix
short: Carousel: See all shows full slides again
In Carousel (and every tool with several pages), See all opened a pop-up with no title and slides cut off at the edge, because it borrowed the look of Home's See all link. It now has its title and note, and the slides stay inside it.
![before](assets/whatsnew/2.57.0-slides-before.jpg)
![after](assets/whatsnew/2.57.0-slides-after.jpg)

## 2.56.0 · 29 Nov 2026
Plan a post, then make its design straight from the calendar.

### Make the design from a planned post
type: feature
A planned post with no design now has Make the design, in its ⋯ menu and in its edit sheet. It offers the makers that fit the post: Restock story, Photo story or New story for a story; New post, Carousel or a template for a post; the Video editor for a reel. Save the design to the team and it goes straight onto that post, keeping its day, time and caption. It works like Make the design on an idea, and an unfinished draft remembers the post too.

## 2.55.0 · 29 Nov 2026
Simplify: sliders on one row, guides on one button.

### Sliders take one row
type: improve
Gap, Border, Corner radius, Edge space and Shade now sit on one line each: the name and its value on the left, the slider on the right. Collage's Style sheet is 953px tall instead of 1063 (four sliders), Photo story's 821 instead of 849. The sliders are just as wide and easy to drag.
![before](assets/whatsnew/2.55.0-sliders-before.jpg)
![after](assets/whatsnew/2.55.0-sliders-after.jpg)

### One button for how Instagram shows it
type: improve
short: One button shows how Instagram will show it
The phone button in the top bar (Story frame since 2.49.0) now does the same job in every tool: in Highlight covers it switches the circle Instagram crops to (on as before), in Carousel the feed-grid guide. Both were a tick box at the bottom of the Style sheet; those rows are gone, so the sheets are a row shorter. The guides still never show in the saved picture.
![before](assets/whatsnew/2.55.0-guide-before.jpg)
![after](assets/whatsnew/2.55.0-guide-after.jpg)

## 2.54.0 · 29 Nov 2026
Swap a font everywhere on a page at once.

### Page fonts in Create
type: feature
short: Create: swap a font everywhere on the page
Under Colours on this page, Create's Page sheet now lists Fonts on this page: each font the words use, written in that font, with how many texts use it. Tap one and pick another font: every text in it changes together and keeps its weight and box, in one step that Undo takes back. Good for trying a different headline font across a whole page.
![after](assets/whatsnew/2.54.0-pagefonts-after.jpg)

## 2.53.0 · 29 Nov 2026
Search finds older designs by the words inside them.

### Older designs are found by their words
type: improve
Since 2.16.0, searching Saved (and the search at the top of Home) finds a design by the words in it, but only for designs saved after that update. Now older designs are found too: the first time you open Saved, your phone reads their words in the background and keeps them, so the next visits are instant. Nothing in your saved designs changes.

## 2.52.0 · 29 Nov 2026
Change a colour everywhere on a page at once.

### Page colours in Create
type: feature
short: Create: change a colour everywhere on the page
In Create, tap the empty canvas, then Page: a new row, Colours on this page, shows every colour the page uses (background, shapes, outlines, words), most used first. Tap one and pick a new colour: every part that had it changes together, in one step that Undo takes back. Handy for turning a White design into the Cream look, or trying another accent, without selecting each piece. Photos, emoji and textures are left alone.
![after](assets/whatsnew/2.52.0-pagecolours-after.jpg)

## 2.51.0 · 29 Nov 2026
Weekly posts in one tap.

### Copy a post to next week
type: feature
In Calendar, a post's ⋯ menu has Copy to next week: the same design, caption, time and format land seven days later, ready for a weekly post such as a restock. A post that was already posted comes back as Ready. Changed your mind? Undo in the note at the bottom removes the copy.

## 2.50.0 · 29 Nov 2026
Simplify: shorter Style and Words sheets in every tool.

### Colours fold to one row
type: improve
short: Style sheets: colours fold to one row
Every colour choice in a Style sheet now shows one row: Auto, the first five brand colours and a ⋯ button that opens the rest, your recent colours and #hex. The colour you picked always stays in view, even when it is one of the folded ones. Highlight's Style sheet is 1017px tall instead of 1125 (two colour lists), Restock's 692 instead of 800, Photo story's 849 instead of 903.
![before](assets/whatsnew/2.50.0-colours-before.jpg)
![after](assets/whatsnew/2.50.0-colours-after.jpg)

### Five phrases first
type: improve
short: Words sheets show the first five phrases
Headline and small-line choices in the Words sheet show the first five phrases, then More… and Write my own: two rows instead of three. A phrase you chose from further down stays in view. Offer's Words sheet is 855px tall instead of 959, Restock's 598 instead of 650, Carousel's 387 instead of 543.
![before](assets/whatsnew/2.50.0-words-before.jpg)
![after](assets/whatsnew/2.50.0-words-after.jpg)

## 2.49.0 · 29 Nov 2026
See what Instagram covers before you save a story.

### Story frame
type: feature
short: See what Instagram covers on your story
Story tools (Restock, Photo story, Collage and the other 1080×1920 tools) have a new phone button in the top bar, next to Snap. Tap it to lay Instagram's top bar (the progress lines, your name, ✕) and the Send message bar over the preview: anything under the shaded parts will be hidden on the phone. It stays on until you tap it again, and it is never part of the saved picture.
![before](assets/whatsnew/2.49.0-frame-before.jpg)
![after](assets/whatsnew/2.49.0-frame-after.jpg)

## 2.48.0 · 29 Nov 2026
An unfinished design remembers the idea it was made for.

### Drafts remember their idea
type: improve
short: Drafts remember the idea they came from
A story, Create design or video you started from an idea with Make the design now remembers that idea in its draft. Close the tab, come back later through Continue editing (it says For “the idea's title” under the card), and the first save to the team still links the design to the idea and moves it to In progress. Before, the link was lost once the tab was closed.

## 2.47.0 · 29 Nov 2026
Product covers: every brand picture, sorted under its own heading.

### Product pictures in groups
type: improve
short: Highlight covers: product pictures in groups
In Highlight covers → Style → Product, the pictures now sit under the brand kit's own headings: Cans (HD cut-outs) first, then the can icons, the type, and each pack (winter camp cat, National Day, Got Talent, November and December cats, GTA VI, the cold brew explainer). Folded, the list shows only the cans; More pictures opens the rest, each group under its name, so a cat or a crayon drawing is easy to find without scrolling through 200 pictures.
![before](assets/whatsnew/2.47.0-products-before.jpg)
![after](assets/whatsnew/2.47.0-products-after.jpg)

## 2.46.0 · 29 Nov 2026
Move posts between days on your phone, with Undo.

### Move a post to another day on your phone
type: feature
In Calendar → Week, press and hold a post, then slide it to another day and let go. The list scrolls by itself when you hold it near the top or bottom, and a drop in the gap between days goes to the nearest day. A quick swipe still scrolls and a tap still opens the post, as before. On a computer you drag as before.
![before](assets/whatsnew/2.46.0-calmove-before.jpg)
![after](assets/whatsnew/2.46.0-calmove-after.jpg)

### Undo after moving or swapping
type: improve
Moving a post to another day, or swapping two posts in the Feed, now shows Undo in the note at the bottom: one tap puts them back.

### Dragging on a computer looks right again
type: fix
short: Dragging in the calendar looks right on a computer
Dragging a post over a day in the Calendar, or an idea over a column on the Ideas board, covered the page with a grey box instead of outlining the day or column. The outline is back.

## 2.45.0 · 29 Nov 2026
Simplify: shorter Style sheets, with the long lists folded away.

### Long lists of choices fold away
type: improve
Highlight covers and Collage showed every choice at once, so their Style sheets went on and on. Now each long list shows its first rows with More icons, More pictures, More emoji or More layouts under them. Highlight's Style sheet is 1125px tall instead of 1357, Collage's 1117 instead of 1247, and a Product cover no longer lists all 213 brand pictures (over 7000px): the cans come first and the rest are behind More pictures (they load only when shown). If the one you chose is further down, the whole list opens by itself.
![before](assets/whatsnew/2.45.0-fold-before.jpg)
![after](assets/whatsnew/2.45.0-fold-after.jpg)

### Two checks fixed after the GTA VI posts
type: fix
short: Two GTA VI headlines fit inside the page
The Most wanted and Mission passed headlines now sit fully inside the page with their outline and shadow, so moving and resizing them behaves like every other text. Nothing changes in how they look.

## 2.44.0 · 29 Nov 2026
Plan your profile by moving posts in the Feed.

### Move planned posts in the Feed
type: feature
short: Move planned posts in the Feed view
In Calendar → Feed (the profile preview), press and hold a planned post, then drag it onto another planned post: the two swap their days and times, and the grid shows the new order at once. On a computer just drag. Posted tiles stay where they are, and a quick swipe still scrolls. A one-line hint above the grid says how, once there are two planned posts.
![before](assets/whatsnew/2.44.0-feed-before.jpg)
![after](assets/whatsnew/2.44.0-feed-after.jpg)

## 2.43.0 · 29 Nov 2026
Turn an idea into a design in one tap.

### Make the design from an idea
type: feature
Open an idea and tap Make the design: Studio offers the makers that fit it (a story idea: Restock story, Photo story or a new story; a post: a new post, a carousel or a template; a reel: the Video editor), or Link a saved design. Save it to the team and the design is linked to the idea by itself, and the idea moves to In progress. The Edit form's old "Make a design" link opens the same choices.
![before](assets/whatsnew/2.43.0-make-before.jpg)
![after](assets/whatsnew/2.43.0-make-after.jpg)

## 2.42.0 · 28 Nov 2026
Explainer drawings fixed, and three more hand-drawn designs.

### Better explainer drawings
type: fix
short: Better drawings for the cold brew explainer
The fridge is redrawn with a closed freezer, an open fridge with shelves and a real door with door shelves, and the clock is gone from the door: an hourglass now stands beside the fridge. Step 1 now shows a coffee bag and a water pitcher pouring into the jar, and step 4 shows a carafe filling the can. The carousel and the step-by-step story use the new drawings. The arrows on "how your can reaches you" are bigger.

### More hand-drawn designs
type: feature
short: Three more hand-drawn designs in Saved
In Saved → December · hoodie cat: when do you drink it (morning, 8 am lecture, work, weekend), Classic or Passion fruit, and a spot-the-5-differences carousel with its answer slide, each with a story. Add asset → Cold brew explainer has the new drawings (sunrise, books, laptop, beach, hourglass, the kitchen scenes).

## 2.41.0 · 28 Nov 2026
The cold brew explainer, redrawn, plus three new hand-drawn explainers.

### Hand-drawn explainer drawings, version 2
type: feature
short: New crayon drawings for the cold brew explainer
Add asset → Cold brew explainer has new crayon drawings: coffee and cold water going into the jar, the fridge with the jar, cans and a clock, two felt filters, a can filled to the top, a shop, chat bubbles, a calendar page, a delivery van, a big snowflake, plus a crayon highlight, underline, circle and four more arrows. The carousel has one hand-drawn path that runs across all six slides, so swiping feels like one long drawing.

### New ready designs
type: feature
short: Explainer designs redrawn, plus six new ones
In Saved → December · hoodie cat: the "What is cold brew?" carousel, the comparison post and its stories are redone with the new drawings, and there are 6 new designs: what "cold brew" means (COLD = بارد, BREW = تخمير), what's in your can (callouts around the can) and how your can reaches you (sale points, or a direct order in 4 days, pickup or delivery). Older explainer drawings are hidden from Add asset but still work in old designs.

## 2.40.0 · 28 Nov 2026
Hand-drawn cold brew explainer, Got Talent reminders and a true-or-false quiz.

### Hand-drawn cold brew drawings
type: feature
short: Hand-drawn pictures of how cold brew is made
Add asset → December · hoodie cat has a new "Cold brew explainer" group: crayon drawings of the jar of coffee and cold water, the fridge with a clock, the felt filter, a can filled to the top, a cold brew jar and a hot coffee with ice, plus two crayon arrows.

### New ready designs
type: feature
short: A cold brew carousel, a quiz and Got Talent reminders
In Saved: "December · hoodie cat" adds the 6-slide "What is cold brew?" carousel, a cold brew or iced coffee post and 3 stories. "November · Omani cat" adds the true-or-false quiz (carousel and story) and 5 Got Talent reminders (who will be first, your photo could be next, how it works, results soon).

## 2.39.0 · 26 Nov 2026
24 new ready designs: the end of November with the Omani cat, and December with the hoodie cat back.

### December hoodie cat and crayon elements
type: feature
short: 14 hoodie cat poses and crayon pieces
Add asset has a new "December · hoodie cat" group: 14 poses of the hoodie cat drawn from the can label (hood up and hood down), plus crayon beans, a bean, ice, passion fruit, seeds, leaves, sparkles and six soft blobs.

### 24 ready designs, 8 posts and 16 stories
type: feature
short: 24 ready designs: 8 posts and 16 stories
In Saved: "November · Omani cat" has 6 new designs (tired at work in the office, which one are you, rate it, happy weekend, not tried it yet) and the new "December · hoodie cat" collection has 18 (good morning, weekend, getting warm, 8 am lecture, Passion fruit, Classic, this or that, ask us, rate it, nearest sale point). Every word, cat and can is its own layer.

## 2.38.0 · 22 Nov 2026
The Good morning cat reel is in Studio, ready to edit, with the Omani logo.

### Good morning cat reel template
type: feature
short: The Good morning cat reel, ready to edit
The Good morning (صباح الخير) cat reel now opens in the Video editor as a ready project: the reel, the Omani 1st Choice logo on the end card, and its music and sounds on two separate tracks. Move or resize the logo, swap it, turn the music down or mute it and keep the sounds, add your own words or sound, and save the MP4. Find it in Templates under Reels.

### Templates keep their loudness
type: improve
short: Video templates keep their own loudness
A ready-made template can now carry its own loudness, so a video you save from it sounds as loud as the original reel instead of being pushed louder.

## 2.37.0 · 20 Nov 2026
Put your logo on a video and move it anywhere, and the National Day reel is ready to edit.

### Logos on your videos
type: feature
short: Put your logo on a video
In the Video editor, tap Add, then Logo, and pick one of the brand logos. It lands bottom left, above where Instagram shows the caption, and stays to the end of the video. Drag it anywhere on the picture, or tap Place for the usual corners and the centre. Make it bigger or smaller with Size, swap it for another logo, turn its soft shadow on or off (it helps on bright shots), and choose how it appears and goes. Its bar on the timeline works like the text one, so you can trim it. The logo is in the MP4 you save.

### National Day reel template
type: feature
short: The National Day reel, ready to edit
The National Day reel (getting ready) now opens in the Video editor ready to edit, with the logo bottom left. Move the logo anywhere, change its size, add your own words or sound, and save the MP4. Find it in Templates under Reels.

## 2.36.1 · 18 Nov 2026
The GTA VI posts after the team's notes, now with the National Day logo.

### GTA VI collage: a mission, not a title
type: improve
short: The GTA VI collage starts with a mission notice
The customer-mission collage now opens with a game-style mission notice top-left (NEW MISSION / GET THE COLD BREW, both editable), GTA VI bottom-left and the logo bottom-right, so nothing covers the middle. The cat at home wears a long dishdasha that covers his legs, and the drive is one drawn scene: a red saloon coming toward us on the coast road, with the cat inside in the driver's seat, both paws on the wheel, behind the windshield.

### National Day logo on the GTA VI posts
type: improve
All four GTA VI templates now carry the National Day logo (the red and green 1ST with white Choice) bottom-right, with the same ink shadow as the GTA VI words. Tap it in Create to move or resize it like any layer.

## 2.36.0 · 18 Nov 2026
GTA VI posts in Templates, with every word editable.

### GTA VI templates
type: feature
short: Four GTA VI posts in Templates
A new GTA VI chip in Templates with four posts: the customer-mission collage (home, map, drive, shop, fridge, pay, then Mission passed), Most wanted, Item collected and Mission passed. Each opens in Create with the drawn scene as one layer and every word as its own text layer in Anton, outline and shadow included, so you can retype MISSION PASSED, RESPECT + or the notice box. The stars, the white logo and the drawn Classic and Passion cans are in Add asset under GTA VI.

### Anton in the Font menu
type: improve
short: The Anton font is in the Font menu
Anton, the tall bold headline face the GTA VI posts use, is now in the brand fonts, works offline and saves sharp.

## 2.35.1 · 17 Nov 2026
Two small fixes after the overnight round.

### Back never skips a page
type: fix
In one case (leaving a design while a save was finishing) Back could jump one page too far. It now steps back exactly one page.

### One Add button in an empty Team assets library
type: fix
short: An empty Team assets page shows one Add button
An empty library showed two Add buttons; now there is one, in the middle of the page.

## 2.35.0 · 17 Nov 2026
Simplify: a calmer Ideas tab, readable Saved cards, one editor, and fewer buttons that do the same job.

### A calmer Ideas tab
type: improve
One row under Calendar / Ideas / Goals: the four stages and a small search icon. The type (Reel, Post, Story, Giveaway) is a tag on each card instead of a row of filters, and search opens a clean field that also finds ideas by type (try "reel"). The separate New button is gone: the + button opens New idea on the Ideas tab and plans a post on the Calendar tab.

### One editor, the same panels everywhere
type: improve
short: Create's panels match every other tool
Templates open in Create, and Create's Add and Layers panels now open like the ones on every tool page: they sit on the bottom bar with the design still visible above them, with the same header, grey Done and swipe down. Elements, assets, shapes, stickers and emoji use the same tiles and group names as the tool pages. The Done button is 48px everywhere.

### Saved cards are easier to read
type: improve
The ⋯ button sits under the picture next to the name instead of covering the design, and names show on two lines instead of being cut. The same goes for Team assets, Create's template names, the calendar picker, Continue editing and the Video lists.

### Campaigns are archived
type: improve
short: Campaigns moved to the archive
Nobody used Campaigns (shared words for a group of designs), so the button, Select → Campaign and the design menu row are gone. Collections already group designs. No saved design or calendar item changed.

### A calmer What's new page
type: improve
The Jump to row is gone. One row of filters (All, New, Improved, Fixed) stays at the top, version summaries show in full on two lines, and Back returns to the page you came from.

### Everything lines up
type: improve
short: Everything lines up on a phone
A pass over every screen on a phone: Saved's sort button moved into the collection row (one row less), Templates' Back arrow starts at the same edge as the title and cards, Home's Ideas and Goals tiles match the Calendar row, the month arrows on the Plan page sit at the edges, and corners and text sizes follow one scale everywhere.
![before](assets/whatsnew/r6-align-saved-before.jpg)
![after](assets/whatsnew/r6-align-saved-after.jpg)

### Home keeps its current look
type: improve
The New Home preview is archived and its switch is gone from Settings → Previews; the Home you use stays the main one. The Ideas tile now says something, like Goals does: "2 new" when teammates added ideas you have not opened, otherwise "4 ideas".

## 2.34.0 · 17 Nov 2026
Back always takes you back to where you were, and voice notes play properly.

### Back goes back to where you were
type: improve
The top-left Back button and the phone's back gesture now return to the same screen, Templates category, Saved collection and scroll place. Before, a design opened from a collection (like November · Omani cat) brought you back to Home.

### Collections have their own Back step
type: improve
short: Back works step by step in Templates and Saved
Opening a category in Templates or a collection in Saved is one step: Back shows the full list where you left it, and Back again goes Home.

### The Back button says "Back"
type: improve
short: The back button always says Back
On every tool, Create, Video, Board, the Lab and What's new. It goes to Home only when there is nowhere to go back to (a link opened fresh).

### Voice notes play properly
type: fix
The waveform stays on screen while a note plays and fills as it goes, the time runs (0:07 / 0:32), tap or drag the wave to jump, and 5-second back and forward buttons sit next to Play. The same player is used for an idea's own note, every reply and the preview before you send.

## 2.33.0 · 17 Nov 2026
Nothing you edit is lost: saved designs and templates keep your changes too.

### Nothing is lost when you leave a design
type: fix
Edits to an opened saved design or template are kept on this phone as you work, like new stories always were. Open it again, or tap it in Continue editing, and your changes are back, still updating the same design (no copy).

### Your unsaved changes are back
type: feature
short: Your unsaved changes come back
One small bar says your edits were put back, with "Saved version" to see the saved look instead. Your edits stay in Continue editing until you remove them.

### Continue editing shows saved designs too
type: improve
A saved design with changes shows under its own name with "Unsaved changes · 5 min ago"; Create stories show the name you gave them. Create also brings you back to the page you were on.

## 2.32.3 · 16 Nov 2026
Template covers are back.

### Team template covers show again
type: fix
Templates your team saved (like the 49 November · Omani cat ones) showed grey boxes on the Templates page. Their cover pictures now load again.

## 2.32.2 · 16 Nov 2026
14 more November templates with the Omani cat.

### Even more November templates
type: feature
short: Seven more November scenes, as stories and posts
Seven more paper-cut scenes, each as a story and a post, in Templates under November · Omani cat: really world class, enjoy, guess what, not to be missed, not in the mood, refreshing and welcome.

## 2.32.1 · 16 Nov 2026
14 more November templates with the Omani cat.

### More November templates
type: feature
short: Seven new November scenes, as stories and posts
Seven new paper-cut scenes, each as a story and a post, in Templates under November · Omani cat: get yourself one, new batch in, not bitter, tag your friends, be patient, nobody told you and thank you.

## 2.32.0 · 16 Nov 2026
Team templates live in Templates only, and November gets its own chip there.

### Templates stay in Templates
type: improve
short: Saved holds only designs, Templates holds templates
Saved now holds only designs. A team template shows in Templates, not in Saved; it reaches Saved only when you open it, change it and save it as your own design. Search still finds templates.

### November · Omani cat chip
type: feature
short: November · Omani cat has its own section
A collection made only of templates becomes its own chip in Templates, next to Team. The 21 November designs sit under **November · Omani cat**.

## 2.31.1 · 16 Nov 2026
Add asset shows only the cat for November, now with 18 poses.

### Only the cat in Add asset
type: fix
short: Add asset shows only the cat for November
The November · Omani cat group in Add asset showed every background and scene, which you never add on their own. Now it holds only the cat: 11 Omani cat poses, 7 paper-standee cats from the everyday scenes and a soft shadow. The backgrounds still open inside the November templates.

## 2.31.0 · 16 Nov 2026
New: 21 ready-made November designs with the Omani cat, as team templates.

### November · Omani cat templates
type: feature
short: 21 November templates with the Omani cat
The National Day stories and posts and the new everyday look (the cat made inside paper scenes) are now team templates, in their own collection, **November · Omani cat**. Open one from Templates (Team) or Saved: every layer can be changed, the background, the cat, the shadow, the logo and every line of text. The pictures also sit in Add asset under November · Omani cat, so the scenes and the six cat poses can go on any design.

## 2.30.0 · 15 Nov 2026
Simplify: one button for one job, and every screen checked again.

### One button for one job
type: improve
short: No more double buttons for the same thing
Two screens showed the same action twice. Goals with no goals yet showed both **Edit** at the top and **Set goals** in the page: now only Set goals shows until there are goals, then Edit takes over. An empty Ideas board showed **New** at the top and **New idea** in the middle: now the note simply points to New. Every screen of this round was checked again in light and dark, on a small phone and a computer, with Arabic text.

## 2.29.0 · 15 Nov 2026
Polish: the new Home's Today shows what's coming up.

### Coming up, when today is free
type: improve
short: Home shows what's coming up when today is free
In the new Home preview, a day with nothing planned no longer shows a big empty Today card: it says "Nothing planned for today. Coming up:" and lists the next two posts with their day, time and kind; tap one to open the calendar. A time under an Arabic title now reads correctly ("6 pm", not "pm 6").
![after](assets/whatsnew/2.29.0-comingup-after.jpg)

## 2.28.0 · 15 Nov 2026
Listen to voice notes your way.

### Listen your way
type: feature
short: Voice notes: jump anywhere, and change the speed
Voice notes in Ideas got a proper player: tap anywhere on the wave to jump there (or drag along it), and the speed button switches between 1×, 1.5× and 2× (your phone remembers it for every note). Only one note plays at a time and shows how far you are (0:07 / 0:42). When someone recorded a few notes in a row, the next one plays by itself. A note that can't load says so, with Retry.

## 2.27.0 · 15 Nov 2026
Home opens faster.

### Home opens faster
type: improve
Studio now loads only what Home needs first: the brand's extras load side by side instead of one after another, the team connection starts straight away, and Templates and the welcome tour load the first time you open them. On a slow phone connection your tools and today's calendar row now appear about three quarters of a second sooner (from about 3.8 s to 3.1 s in our test on a slow 3G-like network), with fewer files before Home is ready.

## 2.26.0 · 15 Nov 2026
Home's Today stays up to date.

### Today stays fresh
type: improve
short: Home stays up to date when you come back
Come back to Studio after a while (from another app, after the phone slept, or Back from a tool) and Home's calendar row, or the Calendar, Ideas or Goals tab you were on, quietly checks for news (at most once a minute). A post a teammate just planned for today shows up without you pulling or reloading, and nothing else on the screen moves.

## 2.25.0 · 15 Nov 2026
Simplify: the round's leftovers cleared and every screen checked.

### Tidier under the hood
type: improve
short: Old unused code tidied away
A Simplify pass over this round: the code and styles of the old floating Calendar · Ideas · Goals strip and of the temporary tab headers are gone, the Plan page has one header (Back and the three tabs), and every screen was checked again in light and dark, on a small phone and on a computer, with Arabic names. Nothing changes in how you use Studio; it is just less to load and less that can go wrong.

## 2.24.0 · 15 Nov 2026
Search finds your ideas and planned posts.

### Search finds ideas and planned posts
type: feature
Studio's search at the top of Home now also lists your ideas (by their title, notes, link, who added them, or words in the replies, Arabic too) and the posts on your calendar (by title, caption or hashtags, with their day and time), under "Ideas and planned posts". Tap an idea to open it, or a post to open the calendar on that week with the day lit up.

## 2.23.0 · 15 Nov 2026
Ideas open on the conversation, and show what's new.

### Ideas open on the conversation
type: improve
Tap an idea and you see the idea itself and its discussion straight away, with the reply bar waiting at the bottom; the stage is one tap on its chips. Editing the idea is one **Edit** button away (Save or Cancel takes you back).
![before](assets/whatsnew/2.23.0-ideasheet-before.jpg)
![after](assets/whatsnew/2.23.0-ideasheet-after.jpg)

### See what's new in Ideas
type: feature
An idea with replies you haven't read yet shows a small "2 new" tag, and the Ideas tab shows how many ideas have something new for you. It counts from the last time you opened each idea on this phone.

## 2.22.0 · 15 Nov 2026
Calendar, Ideas and Goals open instantly, even with no signal.

### Plan pages open at once
type: improve
short: Calendar, Ideas and Goals open at once
Calendar, Ideas and Goals now keep their last data on your phone. The second time you open them (or when the connection is gone) they appear at once with what you saw last, then quietly refresh in the background and only change what is new. With no signal a small line says when they were last updated ("Updated 5 min ago") instead of an error. Signing out clears it from the phone.

## 2.21.0 · 15 Nov 2026
A calmer Home, and a new Home to try.

### Your tools are always a list
type: improve
The big tools grid is gone (huge cards, only two on screen, the camera button over the picture), together with its list/grid switch: your tools are always the compact list. Home's Ideas and Goals are two equal tiles; the "+ Idea" tile is gone because the + button already adds an idea.

### Try the new Home
type: feature
short: A new Home to try (preview)
A new Home to try, off until you switch it on: a slim header with a small greeting, search first, then **Today**, a card with Calendar, Ideas and Goals as swipeable tabs (today's posts with a Post button, the newest ideas, this month's goals), then your tools as a compact list. Everything appears at once with soft placeholders. Tell us if it should become the Home for everyone.
[flag:home2] Try the new Home
![before](assets/whatsnew/2.21.0-home-before.jpg)
![after](assets/whatsnew/2.21.0-home-after.jpg)

## 2.20.1 · 15 Nov 2026
Clearer voice notes.

### Voice notes sound clearer
type: fix
Voice notes are now recorded at high quality for speech: one clear channel at 48 kHz, with noise reduction and automatic level on, and echo cancelling off (nothing plays while you record, so it only dulled the voice). Android records Opus at 96 kbit/s and iPhone AAC at 128 kbit/s, instead of the old heavily compressed 24 kbit/s. A minute is about 0.7–1 MB. While you record, a small level meter shows the phone is hearing you.

## 2.20.0 · 15 Nov 2026
Ideas: no inbox, a discussion on every idea, and nothing gets lost.

### Talk an idea through
type: feature
short: Reply to ideas with text or voice notes
Open an idea and the team can reply under it, by text or with a voice note, and each reply shows who said it and when. An idea can now hold as many voice notes as you like (the old "Replace voice note" is gone: a new one is simply a reply). Cards show how many replies an idea has.
![before](assets/whatsnew/2.20.0-ideas-before.jpg)
![after](assets/whatsnew/2.20.0-ideas-after.jpg)

### No more inbox
type: improve
short: New ideas go straight on the board
A new idea goes straight onto the board in the Idea stage, so capturing one still takes a few seconds and there is nothing to sort later. An idea nobody has opened yet carries a small dot; it goes once a teammate opens it. Ideas that were waiting in the inbox are on the board now.

### Voice notes are safe
type: fix
short: Voice notes and ideas can't be lost by accident
Nothing in Ideas is deleted by accident any more. Removing a voice note, a reply or a whole idea asks first ("Move to archive" or "Keep it"), and it goes to **Archive** at the end of the board, where **Restore** brings it back. The recordings themselves are never removed.

## 2.19.1 · 15 Nov 2026
What's new opens in one tap.

### What's new, one tap deep
type: fix
The What's new page lost its nested sections (opening an older version took four or five taps). The newest version is fully open, and every older version is one row that opens in a single tap and shows everything at once: every change with its note and its before and after pictures. A **Jump to** bar at the top goes straight to the latest versions, and **All versions** opens a sheet with every version grouped 2.x, 1.x, 0.x. The New, Improved and Fixed filters still work, and the filter chips no longer get cut off on a phone.
![before](assets/whatsnew/2.19.1-whatsnew-before.jpg)
![after](assets/whatsnew/2.19.1-whatsnew-after.jpg)

## 2.19.0 · 15 Nov 2026
The calendar switches Week, Month and Feed instantly.

### A faster, smoother calendar
type: improve
Week, Month and Feed now switch at once, with a highlight that slides along the Week · Month · Feed control and a quick, clean fade (never two views on top of each other). Moving to the next or previous week or month no longer waits for the internet: the calendar keeps two months back and four months ahead ready, refreshes quietly in the background and only redraws when something changed. The week title fits again on a phone. In the calendar a sideways swipe now switches tabs; use the arrows for the next week.
![after](assets/whatsnew/2.19.0-calendar-after.jpg)

## 2.18.0 · 15 Nov 2026
Calendar, Ideas and Goals are one page now, with swipeable tabs at the top.

### Swipe between Calendar, Ideas and Goals
type: improve
The floating Calendar · Ideas · Goals bar that sat on top of the bottom bar is gone. The three now share one page with tabs at the top, like a profile's tabs: tap a tab or swipe left and right, and a line under the tab follows your finger. All three stay ready in the background, so switching is instant and the old page's text never shows on top of the new one. Back still takes you Home in one step.
![before](assets/whatsnew/2.18.0-plantabs-before.jpg)
![after](assets/whatsnew/2.18.0-plantabs-after.jpg)

## 2.17.0 · 15 Nov 2026
The brand kit, in one place: logo, colours, fonts and approved words.

### Brand kit page
type: feature
short: A Brand kit page: logo, colours, fonts and words
Settings › Brand and team › **Brand kit** (or search “brand kit”) shows everything the brand uses: the logo on light and dark, every colour with its name and hex (tap one to copy it), the fonts, the approved words with a search box (tap a line to copy it), the brand pictures and the looks. It is a page to look things up; changes to the brand kit are still made by the owner. A first step toward editing the kit inside Studio.
![after](assets/whatsnew/2.17.0-brandpage-after.jpg)

## 2.16.0 · 15 Nov 2026
Saved search finds the words inside your designs, not only their names.

### Find a design by what it says
type: feature
short: Search finds the words inside your designs
Type a word that is written on a design, like “متوفر” or “Passion”, in Saved's search (or Studio's search at the top of Home) and the designs that say it show up, even when their name is something else. Arabic matches with or without harakat and alef forms. Designs saved before this update are found this way after their next save; until then they are found by name, collection and who saved them, as before.

## 2.15.0 · 15 Nov 2026
A Simplify release: Settings in four short groups, every row with its own icon.

### Settings in four short groups
type: improve
Settings had grown to one long list. It is now four short groups: you (account, name, owner), **Brand and team** (Brand check, Team assets), **On this phone** (how your tools look, reminders, install) and **Help and more** (welcome tour, What's new, previews, experimental). Nothing moved out of Settings and every switch works as before. I'm the owner and Previews also got their own icons, so no two rows look alike.
![before](assets/whatsnew/2.15.0-settings-before.jpg)
![after](assets/whatsnew/2.15.0-settings-after.jpg)

## 2.14.0 · 15 Nov 2026
The team's logos and cut-outs are in Board too.

### Team assets in Board
type: feature
Board's Assets › Brand now starts with **Team assets**: the same shared library as in the tools and Create. Tap a logo or cut-out and it lands in the middle of your frame at a sensible size. It stays linked to the team file, so undo, copies and reopening the board all keep it.
![after](assets/whatsnew/2.14.0-board-assets-after.jpg)

## 2.13.0 · 15 Nov 2026
Saving several stories in a row to the team no longer stops to ask about the name.

### Several stories in a row, no name question
type: fix
short: Save several stories without the name question
When you save a second or third story to the team on the same day and keep the automatic name (like “Restock – 15 Nov”), Studio no longer asks whether to update the first one. Each new story quietly takes the next number: “Restock – 15 Nov · 2”, “· 3”. A name you typed yourself still asks, so nothing is overwritten by mistake. Taps per extra story: 4 → 3.

## 2.12.0 · 15 Nov 2026
The background remover takes a hint: tap the background colour and the cut-out redraws at once.

### Pick the background colour
type: improve
short: Remove background: tap the colour you want gone
When the remover gets a photo of a printed logo wrong (a shadow, a gradient, a coloured frame), tap **Pick the background** in Team assets, then tap the background on the picture. The cut-out redraws at once. Pick up to 3 colours (tap × to drop one), tap inside a letter like O to clear it, and **Reset** goes back to automatic. Without a pick, the remover works exactly as before.
![before](assets/whatsnew/2.12.0-remover-pick-before.jpg)
![after](assets/whatsnew/2.12.0-remover-pick-after.jpg)

## 2.11.0 · 15 Nov 2026
Studio can remind you about today's planned posts.

### Reminders for planned posts
type: feature
Turn on **Remind me about planned posts** in Settings and Studio's app icon shows how many posts are planned for today. While Studio is open it also tells you 15 minutes before each planned time, with a **Post** button that opens Post now; if your phone allows notifications you get one there too. It is off until you turn it on, and set per phone. Studio has no server, so it cannot remind you while it is closed.
![before](assets/whatsnew/2.11.0-reminders-before.jpg)
![after](assets/whatsnew/2.11.0-reminders-after.jpg)

## 2.10.0 · 15 Nov 2026
A Simplify release: shorter Style sheets, one Sign in, faster checks, and every screen tested.

### Background finishes in one row
type: improve
short: All background finishes in one row
The 14 backgrounds now sit in one sideways row under Background (Plain first, then Gradients, Patterns and Textures, each after a small label), so the Style sheet is about 230px shorter in Restock, Photo story, Collage and Carousel. The one you picked is already in view when the sheet opens.
![before](assets/whatsnew/2.10.0-backgrounds-before.jpg)
![after](assets/whatsnew/2.10.0-backgrounds-after.jpg)

### One Sign in on Home
type: improve
Signed out, Home showed two blue Sign in buttons (top right and in Saved designs). The one in Saved designs is now a quiet text button, so there is one clear place to sign in. In Settings, Who's using Studio has its own icon instead of sharing Sign in's.

### Faster checks behind the scenes
type: improve
The six slowest test suites now run in parts, so the full check of every screen before a release finishes sooner. Nothing changes in the app.

## 2.9.0 · 15 Nov 2026
See your Instagram grid before you post: the Calendar has a Feed view.

### See your Instagram grid before you post
type: feature
The Calendar has a new **Feed** choice next to Week and Month. It shows your planned and posted posts and reels as a 3-column grid, newest first, just like your profile, so you can check how the next posts sit next to each other. Planned ones carry their date; tap any tile to edit it. Stories are left out. Studio remembers the choice on your phone.
![before](assets/whatsnew/2.9.0-feed-before.jpg)
![after](assets/whatsnew/2.9.0-feed-after.jpg)

## 2.8.0 · 15 Nov 2026
A planned post goes out in three taps: Post, Share picture, Mark as posted.

### Post it now
type: feature
short: Post today's design from Home in three taps
On Home, tap **Post** on today's planned item, then **Share picture**: the caption is copied for you and the full-quality picture (the same one Save makes) opens in your phone's share sheet, ready for Instagram. Once it's up, tap **Mark as posted**. The same Post now sheet is the first row of any calendar item's ⋯ menu. On a computer the picture downloads instead (a design with several pages comes as one ZIP). Taps: about 10 → 3.
![before](assets/whatsnew/2.8.0-post-now-before.jpg)
![after](assets/whatsnew/2.8.0-post-now-after.jpg)

## 2.7.0 · 14 Nov 2026
Highlight covers and Carousel remember your layout too, and the offers over your design are one slim line.

### Same layout in Highlight covers and Carousel
type: feature
Made your covers smaller, moved the icon, picked Ring or a colour for every cover? The next set you start from photos asks **Same layout as last time?** Tap **Use it** and that layout goes onto every cover or slide, while each one keeps its own word and icon. Undo takes it away again in one step.
![after](assets/whatsnew/2.7.0-pagedlayout-after.jpg)

### Slimmer offers over your design
type: improve
short: Slimmer notes over your design
"Unfinished story here" and "Photos still waiting" are now the same slim line as Same layout: **Continue** plus ×, about half as tall, so they no longer hide the top of your design. × on an unfinished story is Start fresh (the story still waits in Continue editing); × on waiting photos clears them, just like the ✕ on Home. Taps are the same as before.
![before](assets/whatsnew/2.7.0-offers-before.jpg)
![after](assets/whatsnew/2.7.0-offers-after.jpg)

## 2.6.0 · 14 Nov 2026
Today's restock can start with yesterday's layout, in one tap.

### Same layout as last time
type: feature
short: Start with the same layout as last time
Moved the headline, added a sticker or a logo, or gave the photo a look? Studio now remembers the layout of the last picture you saved in each tool. The next time you start a story from a photo, a slim line at the top asks **Same layout as last time?** Tap **Use it** and everything comes back around today's photo; Undo takes it away again, × hides it. It only shows when there is something to bring back, and never on a saved design or a draft. Works in Restock, Photo story and the other one-page tools.
![after](assets/whatsnew/2.6.0-lastlayout-after.jpg)

## 2.5.3 · 13 Nov 2026

### No more surprise duplicates in Saved
type: fix
If a save would make a second design with the same name as one already in Saved, Studio now asks first: update the saved one, keep both, or cancel. "Save as a copy" gives the copy its own name, like “Jumaa (copy)”, so you can always tell them apart.

## 2.5.2 · 13 Nov 2026
The new look is now Studio's look for everyone, Studio always opens its newest version, and switching pages is calm.

### The new look for everyone
type: design
The softly moving light, the date on Home, the springy taps and the smoother cards are now simply how Studio looks, with no switch to turn on. Lists rise in once when Studio opens and stay still after that.

### Always the newest version
type: fix
short: Studio always opens its newest version
Right after an update, a phone could keep showing the old Studio for up to 10 minutes from its own memory. Studio now checks for a newer version every time it opens (a quick check: files download only when they really changed), so fixes reach you straight away.

### Calendar, Ideas and Goals: no movement at all
type: fix
short: Calendar, Ideas and Goals switch without moving the page
Switching between the three tabs no longer fades or moves the page: the content changes in place and only the highlight slides to the tab you tap. Coming back to a tab you already opened shows it exactly as it was, with no redraw.

### Calendar, Ideas and Goals tabs under your thumb
type: improve
The Calendar · Ideas · Goals switch now sits at the bottom, right above the bar, so you can change pages with one thumb.
![after](assets/whatsnew/2.5.2-bar-after.jpg)

### One bottom bar, a calmer highlight
type: design
The bottom bar now runs from edge to edge with the + built into its right end, so there is no gap beside it. Moving between Home, Templates and Saved, the highlight stretches toward the tab you tap and settles there, and never bounces outside the bar.

### Back asks before you lose anything, in every tool
type: fix
short: Back asks before you lose a story
Back (the phone's gesture or the arrow) now asks before leaving a story you have not saved, in Photo story, Restock and every other tool, and in Create: **Save it now**, **Leave, keep the draft** (it waits in Continue editing) or **Discard it**. A saved design you changed still asks Update or Discard, now in the Video editor too.

## 2.5.1 · 13 Nov 2026
Smoother Home and Plan pages, a proper Back on saved designs, and a Save sheet that slides up.

### No more flicker
type: fix
short: Home and the calendar no longer flicker
The Calendar row on Home no longer flashes, and Calendar, Ideas and Goals stay still when you come back to them: they only change what is new instead of redrawing the whole page.

### Ideas, Goals and + Idea fit in one row
type: improve
The three buttons under the Calendar row on Home now share the width evenly, with the count on a small second line, so nothing hides off the edge and there is no sideways scrolling.

### Calendar, Ideas and Goals stay in place
type: improve
The tab bar and the page no longer move or resize when you switch: only the highlight slides to the tab you tap and the content softly changes. The top bar is hidden on all three, so the page never jumps and the top no longer looks cut off.

### Back asks to update your saved design
type: fix
On a saved design you changed, the phone's Back button now asks **Update “name”**, **Discard changes** or **Keep editing**, the same as the back arrow, instead of the browser's "Leave site?".

### Save sheet slides up
type: improve
short: Create's Save sheet slides up smoothly again
In Create, the Save sheet slides up smoothly again, even for designs with many pages (the page pictures now draw after it is open), and a tap outside it closes it.

## 2.5.0 · 12 Nov 2026
Saving again updates your design instead of making a copy, Home opens in one smooth piece, and the Calendar, Ideas and Goals tabs glide.

### Saving again updates the same design
type: fix
Save a design to the team, change it, tap Save again: the same design is updated, whether you stayed on the page, went back or reopened it from Saved. Before, a design without your own photos was quietly stored as a template, so every save after that made a new copy. Want a separate one? Tap **Save as a copy** under the Save button. Every update still keeps the one before in Versions.

### Home opens in one piece
type: improve
Home no longer builds itself bit by bit. The Calendar row, Ideas and Goals, your tools and Saved designs each have a soft placeholder from the first moment, then fill in where they are, so nothing jumps down. The calendar, ideas and goals now load together with your saved designs, and the last numbers show straight away from your phone.
![after](assets/whatsnew/2.5.0-home-after.jpg)

### Calendar, Ideas and Goals glide
type: improve
Switching between Calendar, Ideas and Goals now feels like one place: the highlight slides to the tab you tap and the page slides in from its side. Phones set to reduce motion switch without movement.

### Moving stories in two taps
type: improve
short: Moving stories are ready in two taps (preview)
In Create, ⋯ → **Moving story** now plans how every piece arrives the moment it opens, so you can tap **Save video** straight away. Change any piece if you like. Still a preview: turn it on in Settings → Previews.
[flag:motion] Moving stories

### Try the new look
type: design
short: A preview of the new look
A softly moving light behind Home and the Plan pages, sections that rise in when they open, springy taps and today's date on Home. It is a preview, off until you switch it on.
![after](assets/whatsnew/2.5.0-look-after.jpg)

### Live stock is gone
type: fix
short: Live stock is removed from Restock
The Live stock preview in Restock was not needed, so it is removed from the app (kept in the archive). Restock works exactly as before.

## 2.4.2 · 12 Nov 2026

### 1st Choice Got Talent templates
type: feature
short: Got Talent templates: launch and results carousels
A new Got Talent group in Templates for the monthly best-follower-photos line: the launch carousel (3 slides) and the monthly results carousel (7 slides) each open as one design, plus 3 stories. Every piece is its own layer, so you can move, swap or edit anything, and the winner photo is a normal photo you replace.

## 2.4.1 · 12 Nov 2026

### Ideas and Goals for everyone
type: feature
The Ideas board and monthly Goals are now part of Studio for the whole team, with no switch to turn on. Find them under the Calendar row on Home (Ideas, Goals, + Idea), in the + menu (New idea), in search, and as tabs next to the Calendar.

### Save always asks first
type: fix
Tapping Save never saves straight away any more, not even right after you start from a photo. The Save sheet opens first, on **My phone**, so you always choose: tap **Save to my phone**, or pick **Phone + Team** and a collection. With Phone + Team the sheet now has a little more room and scrolls so your collections and the Save button are both in view, and the button stays in its place instead of following you as you scroll. "Save picture" from a design's menu opens the same sheet.
![before](assets/whatsnew/2.4.1-team-before.jpg)
![after](assets/whatsnew/2.4.1-team-after.jpg)

## 2.4.0 · 12 Nov 2026
Plan your month in one place. Add any design to the calendar in a few taps, see what you are saving properly, and plan with the new Ideas board and monthly Goals.

### Add to calendar from anywhere
type: feature
short: Add any design to the calendar
After you save, the Save sheet now offers **Add to calendar**, and every saved design has a **Calendar** button in its menu. One small sheet: pick the day (this week is right there, More for any other date), a time if you want one, Post, Story or Reel (already chosen from the design's size) and a caption if you have it. Tap **Add to Thursday** and it is on the calendar, linked to the design. Reels can now be planned too.

### A home for every idea
type: feature
short: Save any idea: text, link, picture or voice note
Catch an idea in seconds from the + button or Home: type it, paste a link, add a screenshot or record a voice note (up to 2 minutes, saved small, the whole team can play it). New ideas land in the **Inbox**; one tap on Reel, Post, Story or Giveaway sorts it onto the **Board** (Idea, Planned, In progress, Posted). Each card can link to a design and to a calendar day, so an idea goes from voice note to design to scheduled post. On a computer, drag cards between columns.

### Goals for every month
type: feature
short: Set goals for every month
Set how many posts, stories, reels and giveaways you want this month. Anything marked as posted in the calendar counts by itself ("12 of 15"). Type in your reach, likes, saves and followers, and see at a glance whether you are growing: every number shows the change against last month, and a small chart shows the last 6 months. Ideas, Goals and Calendar sit side by side with tabs on top.

### See what you are saving
type: fix
short: The Save sheet shows your design big
With **Phone + Team** chosen, the Save sheet used to squeeze your design into a thin sliver at the top. The preview now always stays big, the sheet scrolls inside, and the Save button is pinned where your thumb is. The green tick after saving is a proper circle again (on a small preview it was stretched into a tall pill).
![before](assets/whatsnew/2.4.0-save-before.jpg)
![after](assets/whatsnew/2.4.0-save-after.jpg)

### Posts count as posts
type: fix
short: Posts made in Create count as posts
Posts made in Create (1080×1350) were counted as stories: "Post – 8 Nov" showed under Stories and Posts said 0. Every saved design now knows its real size, including the ones already saved, so the calendar shows the right Post or Story icon and picks the right format for you. The Pick a design screen is simpler too: just your collections on top, no second row of filters.
![before](assets/whatsnew/2.4.0-pick-before.jpg)
![after](assets/whatsnew/2.4.0-pick-after.jpg)

### The best of the new look, in the main design
type: design
short: The best of the new look, for everyone
The preview "New Studio look" is retired, and its best parts joined the main design you know: a design's ⋯ menu opens with a big picture and four big buttons (Open, Save picture, Calendar, Collection); Saved cards show their collection; Saved opens instantly with the last list while it refreshes; and Home's Calendar row shows the time of today's post. Your bottom bar, sizes and the calendar at the top of Home stay as they are.
![before](assets/whatsnew/2.4.0-menu-before.jpg)
![after](assets/whatsnew/2.4.0-menu-after.jpg)

## 2.3.1 · 12 Nov 2026

### Planned posts arrive ready in Saved
type: feature
Posts and stories planned for you now show up in Saved with their cover, already on the calendar. Open one, change anything, and save as usual.

## 2.3.0 · 11 Nov 2026
Save asks where your story goes, Back goes one step back everywhere, and the team can add its own assets. A new look for the bottom bar, Saved and Home is waiting as a preview.

### Choose where Save goes
type: feature
short: Choose My phone or Phone + Team when you save
Save no longer sends anything to the team by itself. The Save sheet starts with one choice: **My phone** or **Phone + Team**. My phone is always the start, so a quick save is still two taps and stays yours. For the team you pick a collection first (it is required now), and the big button tells you exactly where the story will go, like Save to “Restocks”. Until you pick one it reads Pick a collection and nothing is saved. Create and Video work the same way.
![before](assets/whatsnew/2.3.0-save-before.jpg)
![after](assets/whatsnew/2.3.0-save-after.jpg)

### Back and Done go one step back
type: fix
In a story, opening Layers and then Asset, Sticker, Text or Element used to end badly: the phone's Back jumped straight to Home, and Done closed everything. Now every panel, menu and pop-up is one step: Back or Done returns to the panel you came from, then to your story. The same rule holds on Home, Saved, the calendar, Create, Video and Board.

### Team assets: add your own
type: feature
short: Add your own pictures to Team assets
Anyone on the team can add a picture to the asset library, a partner's logo for a collab story for example, and everyone gets it. In a story open Layers, Asset, then **Add or browse** under Team. Give it a name, a folder and tags; search and sort the library later. You can also open it from Settings or by searching "Team assets".
![before](assets/whatsnew/2.3.0-assets-before.jpg)
![after](assets/whatsnew/2.3.0-assets-after.jpg)

### Remove background, made for logos
type: feature
When you add an asset, Studio can cut it out on your phone, free and without sending the picture anywhere. **Logo** is new and made for logos on a plain ground: clean edges, thin lines kept, the insides of letters cleared, and no white fringe on a dark story. **Photo** cuts out a can or a person with a sharper outline than before. Keep leaves the picture as it is.
![after](assets/whatsnew/2.3.0-cutout-after.jpg)

### More backgrounds
type: feature
short: Eight new backgrounds
Eight new backgrounds in Style: Sweep, Spot and Mesh (soft gradients), Grid, Waves and Rings (patterns), Paper and Linen (textures), next to the ones you had. A new Strength choice makes any of them Soft, Medium or Strong. They follow your background colour, and stories you already saved look exactly as before.
![after](assets/whatsnew/2.3.0-grounds-after.jpg)

### Calendar: every saved design in the picker
type: fix
short: Calendar: pick from all your saved designs
Picking a design for a planned post now opens on All, so every saved design is there, not only the ones shaped like the plan. Stories and Posts are one tap away, each with its count.

### Preview: the new Studio look
type: design
short: A preview of the new Studio look
A bigger change is ready for you to try, and it is off until you switch it on. **The bar** becomes Home, Saved, +, Plan and Templates, with the + in the middle and the calendar one tap away. **Saved** gets a search box that is always open, your collections as covers, two big columns with full names, and a sheet with Open, Save picture, Duplicate and Collection up front. **Home** opens on Jump back in: your drafts and newest designs first. Nothing is removed; switch it off any time.
Retired in 2.4.0: its best parts joined the main design.
![before](assets/whatsnew/2.3.0-saved-before.jpg)
![after](assets/whatsnew/2.3.0-saved-after.jpg)

## 2.2.1 · 10 Nov 2026

### Saving to a collection always works
type: fix
A story saved to the team sometimes didn't land in the collection you picked: if you left the page right after the picture was saved, the team save was cut off before the story was put in its collection. Now the collection goes in first, Studio checks it worked (and tries again), and if you tap Home or another link while it's still saving, it waits a moment and then goes. A new collection name you typed is kept even if you didn't tap Add.

### Picking a collection when you save
type: design
short: Clearer collections when you save
In the Save sheet every collection is in view (no hidden side-scroll), the picked ones have a tick, and a line under them says where the story goes. "New collection" is clearer, and if the list can't load you get Try again. After saving, the message names the collection too.

## 2.2.0 · 8 Nov 2026

### The calendar is part of Studio
type: feature
The content calendar is no longer a preview: everyone has it, and it is the first thing on Home. Tap it to plan a post or story, see what's posting today, and copy captions when you post. Reviews, captions on designs, campaigns and the phrasebook stay in Settings → Previews → Team workflow for now.

## 2.1.2 · 8 Nov 2026

### Saved: collections in one easy row
type: fix
The collections on the Saved page no longer stack down the screen: Campaigns and Recent sit on one line, and every collection is on the line under it, in one full-width row you swipe sideways.

### Calendar: open the linked design
type: fix
Tap a design's picture on a calendar item (or Open design in the item) to open that design itself, so anyone on the team can see exactly what will be posted. The bottom of the plan sheet no longer sits under the phone's gesture bar, and Draft, Ready and Posted read cleanly.

## 2.1.1 · 8 Nov 2026

### Saved and calendar fixes
type: fix
Designs you made from a template and saved without a photo of your own now show in the calendar's Pick a design (they were left out). On the Saved page, the collections are no longer squeezed into a tiny strip next to Campaigns: Campaigns has its own line and the collections wrap onto more lines, so every one is one tap away.

## 2.1.0 · 8 Nov 2026

### Calendar: plan a post or story in a few taps
type: feature
short: Plan a post or story in a few taps
In the calendar (Settings → Previews → Team workflow), tap + on a day: choose Post or Story, pick the design, tap a time (9 am, 12 pm, 7 pm or 9 pm, or Other), write or paste the caption, Save. The caption box is right to left for Arabic, counts characters (2,200 for a post) and fills itself from the design's saved caption; hashtags are picked up from the text. Each item shows Post or Story, its time, Draft, Ready or Posted, the design and the first lines of the caption with Copy caption, for when you post. Tap an item to change anything, including the day and time; ⋯ has Mark as posted, Move to tomorrow and Delete. The title field, the hashtag editor and the long-press menu are gone.
![after](assets/whatsnew/2.1.0-calendar-after.jpg)

### Calendar fixes
type: fix
short: Calendar shows all your designs, not only the newest
Link designs showed only the newest few designs (in practice the Restock stories): the designs sat in a small box that scrolled inside the sheet. Picking a design now opens a full screen with every saved design, a search box (Arabic or English) and a chip for each collection, plus Stories and Posts. The Calendar row on Home was drawn unstyled (a big grey block) until the calendar had been opened once; it is a normal row now.

## 2.0.0 · 8 Nov 2026
milestone: Studio for the whole team
Three releases in one round: saved designs you can trust (Update, versions, covers), a brand check in every Save, resize, occasion packs, one shared look, and a full team workflow to try in Settings → Previews.

### Remove background, on your phone
type: feature
short: Remove a photo's background on your phone (preview)
Settings → Previews → Remove background adds a button to the Photo sheet and to photo layers in Create: it cuts a can or a person out of the photo right on your phone (nothing is uploaded), and Undo brings the photo back. The first time it downloads about 15 MB; after that it works offline.

### Live stock in Restock
type: feature
short: Live stock in Restock (preview, later removed)
Settings → Previews → Live stock in Restock adds Pick a sale point: choose a place and the flavours it has in stock are picked for you, from the 1st Choice locations site (refreshed once a day). It starts working as soon as that site allows Studio to read it.

### Shorter menus
type: design
short: Shorter design menus and Settings
A saved design's menu no longer scrolls: with Team workflow on, Caption, Send for review, Comments and Campaign sit behind one Team row. Settings is grouped: you first (account, your name, owner), then the app.
![after](assets/whatsnew/2.0.0-menu-after.jpg)

### Small fixes
type: fix
short: Small fixes in the calendar and board import
A calendar item saved quickly could lose who made it; it keeps the name now. Claude Design boards with drawings made in the page (SVG) import those drawings as pictures too.

## 1.55.0 · 8 Nov 2026

### Brand check in Save
type: feature
short: Save tells you when something is off-brand
When a design has something off-brand, the Save sheet shows one quiet line for it: a word we don't use (with a one-tap swap to the approved word), 25+ next to Passion fruit, White and Cream on one design, words under Instagram's covered top or bottom, text too small for a phone, text hard to read on its background, a can that isn't the HD cut-out, or an Arabic line that isn't approved yet. Fix or Ignore; it never stops a save, and a clean design sees nothing new. Turn it off in Settings → Brand check.
![after](assets/whatsnew/1.55.0-brandcheck-after.jpg)

### Resize to another size
type: feature
short: Create: copy a page to another size
In Create, Page → Resize to… makes a copy of the page as a story, post, square or highlight cover, laid out again for that size: headline, product, button, logo and backgrounds move into the new safe area. The original page stays as it was.
![after](assets/whatsnew/1.55.0-resize-after.jpg)

### National Day is an occasion pack
type: feature
short: National Day templates and pieces come as a pack
Occasions now come as packs: National Day's templates, pieces and crayon text live together, and while it is in season (all of November) Home shows a small card that opens its templates. Saved designs open exactly as before. The next occasion (Ramadan, Eid, Winter camp) is "drop the files in and list them".
![after](assets/whatsnew/1.55.0-pack-after.jpg)

### One look everywhere
type: design
short: One shared style for pills, stickers and logos
Pills, panels, stickers, number circles, the logo block and the Instagram handle are now drawn by one shared piece each, in every tool and Create template, from the brand kit's sizes and corners. Nothing looks different today; a change in the brand kit now changes them all at once.

### Previews to try: Team workflow
type: feature
short: Team calendar, captions and reviews to try (preview)
Settings → Previews → Team workflow switches on, on this phone: a content calendar (week list on the phone, month view, drag to move on a computer, posting day on Home), Send for review with an owner's review queue on Home and comments pinned to a spot on the picture, an Approved collection, captions and hashtags saved with each design (Copy after Save), campaign sets (shared words for several designs, Save all as full-quality pictures, plan them on the calendar), and the Phrasebook, where the team suggests lines and the owner approves them for every word picker.
![after](assets/whatsnew/1.55.0-team-after.jpg)

### Previews to try: Claude Design import and Moving stories
type: feature
short: Claude Design import and moving stories to try (preview)
Settings → Previews → Import a Claude Design board opens an exported board (.html or .zip) in Create with every piece as its own layer. Moving stories saves a Create story as a 5–8 second video with entrance effects for each layer (pop, slide, fade, crayon wipe, peek-in) and an optional approved sound.

## 1.54.0 · 8 Nov 2026

### Update your saved design, or save it as new
type: fix
short: Update a saved design, or save it as new
Opening a saved design and tapping Save now updates that design: the button says Update “name”, with Save as new right under it. Before, the team switch was off for an opened design, so Save made only a picture and the team copy never changed. A double tap on a slow connection, or a tap while the design was still opening, no longer makes a copy. Team templates start as a new design, with Update the template as the other choice. Create works the same way.
![after](assets/whatsnew/1.54.0-update-after.jpg)

### Versions of every team design
type: feature
short: Older versions of team designs are kept
Each update keeps the one before (up to 20). In Saved, open a design's menu → Versions to see each version's picture, who saved it and when, and Restore any of them. Restoring keeps the current one too, so nothing is lost.
![after](assets/whatsnew/1.54.0-versions-after.jpg)

### Covers that show the design
type: fix
short: Saved covers always show the design
A saved design's cover waits for its photos and fonts before it is drawn, so it is never black or empty. A cover that failed before is redrawn by itself the next time the design is opened, and Redraw cover is in the design's menu.

### Who's using Studio?
type: feature
short: See who made each change
Studio asks once for your name on this phone (change it any time in Settings), and every team save carries it, so versions show who made each change. Settings also has I'm the owner, for owner-only buttons coming next.

### Opens fast on a weak signal
type: fix
Studio's own fonts and the brand fonts now come with Studio instead of from Google, so a slow Google server can no longer hold a page blank, and the right fonts show even the first time you open Studio offline. More fonts in the font menu still come from Google.

### Previews
type: feature
short: New features can be tried first in Settings
New features that wait for the owner's OK now live in Settings → Previews, off until you switch them on (on this phone only).

## 1.53.0 · 8 Nov 2026

### National Day templates: every piece is its own layer
type: feature
short: National Day templates: move every piece on its own
The 29 National Day and new label templates are rebuilt so the cat, flag, fireworks, sweep, logo, stickers and photos are separate layers you can move, resize, delete or copy. Photos can be replaced with your own, buttons and panels are shapes with editable colours, the dark photo shades can be turned up or down, and the tilted stickers keep editable words. The look is unchanged.

### Crayon text
type: feature
short: Text can be filled with crayon
Text can now be filled with crayon: the red and green crayon words in the National Day templates stay crayon and stay editable, and the Words colour sheet has Crayon red and Crayon green for any text.

## 1.52.1 · 7 Nov 2026

### The profile look, also as a story
type: fix
short: The National Day profile look, also as a story
The National Day set now also has the winking profile picture, and the profile look as a story (eyes open and winking) with room in the middle for your words or stickers.

## 1.52.0 · 7 Nov 2026

### National Day and new label reveal
type: feature
short: 26 National Day and new label templates
National Day and new label reveal: 26 ready templates in Create, a National Day filter in Templates, and the Omani cat, crayon flag and fireworks in Add asset.

## 1.51.0 · 7 Nov 2026

### New reel template: New label reveal
type: feature
short: A New label reveal reel to edit
New label reveal is a 16.6 s reel in Video editor and Templates (Reels): the cat drops in, the printer makes the new label, the scribbles are rubbed off the can, then the two flavours and the end card. Every line is editable (ten text lines, with the last word of the reveal and the part after the slash in the crayon red), and it has its own sound mix with the music.

## 1.50.0 · 7 Nov 2026

### A round of fixes, checked on every screen
type: fix
short: Every screen checked after a round of fixes
Versions 1.43 to 1.49 were all fixes: the right font in every saved picture, saving to the team without a signal, Board and the video editor on a phone, small phones, offline messages, long words in Create and in every tool, and photos waiting in a row. This version checked every screen again in light and dark, on a phone and a computer, and tidied how Studio tests itself, so the next changes stay just as safe.

## 1.49.0 · 7 Nov 2026

### Words stay inside your story
type: fix
A headline or small line you type on two or three lines (Enter) no longer pushes the flavours, small line or button past the bottom of the story, off the design, or on top of the logo, in Restock, Photo story, Offer and Carousel. The photo makes room instead. A long button now shrinks to fit instead of running off both sides, and words on several lines are centred on a Highlight cover. Designs that already looked right are drawn exactly as before.
![before](assets/whatsnew/1.49.0-lines-before.jpg)
![after](assets/whatsnew/1.49.0-lines-after.jpg)

### Small fixes
type: fix
short: Small fixes in Offer, Collage and Carousel
Offer: with a small line and a button (or three tiles and dates) the button sat below the line Instagram covers; the photo now gives up a little room so everything shows. Collage: "Big + small" with a wide photo first and a tall one second no longer puts the small photo above the top of the story. Carousel: words on several lines no longer sit on the slide dots.
![before](assets/whatsnew/1.49.0-offer-before.jpg)
![after](assets/whatsnew/1.49.0-offer-after.jpg)

## 1.48.0 · 7 Nov 2026

### Photos still waiting join your new story
type: design
Started a new Restock or Photo story while photos from before were still waiting? They now come right after the new one: "Photo 1 of 3 is in · And 2 photos from before", and Next photo brings them in. No trip back to Home to find them.
![before](assets/whatsnew/1.48.0-carry-before.jpg)
![after](assets/whatsnew/1.48.0-carry-after.jpg)

### Small fixes
type: fix
short: Small fixes for shared photos and unfinished stories
A shared photo stays on Home as "Your photo is in" if you close the pick-a-tool sheet. Continue on a tool's "unfinished story" note opens the story with your photo, not an empty one. Home shows your latest unfinished stories and waiting photos when you come back with Back. A photo you start from is kept in Continue editing even if you leave straight away.

## 1.47.0 · 7 Nov 2026

### Long words stay on the page
type: fix
In Create, words you type now keep their place: a centred headline grows from its middle, and when it gets wider than the page it wraps onto a second line instead of running off the edge. Chat bubbles stay on their side of the screen too. Shorter words go back to one line by themselves. Fixing a long headline is 3 taps instead of about 7.
![before](assets/whatsnew/1.47.0-words-fit-before.jpg)
![after](assets/whatsnew/1.47.0-words-fit-after.jpg)

### Create: small fixes
type: fix
short: Small fixes in Create
On a small phone all five sizes fit in the start sheet (Highlight was cut off at the edge). Team templates that cannot load now say so with Try again, instead of "Looking…" for ever. Bigger targets for the Add sheet's section chips, Layers' Hide and Lock and the colour swatches, and no empty gap in the Save sheet.
![before](assets/whatsnew/1.47.0-small-fixes-before.jpg)
![after](assets/whatsnew/1.47.0-small-fixes-after.jpg)

## 1.46.0 · 7 Nov 2026

### No signal? Studio says so
type: fix
With no internet, Home and Saved now say "You're offline" with Try again, and load again by themselves when the signal is back. Before, they could say "Not on the team yet", or stay blank. On a slow connection you see "Still loading…" instead of an empty space, and error messages are plain words, not code. In a tool, turning on Save to the team with no signal no longer asks you to sign in again.
![before](assets/whatsnew/1.46.0-offline-before.jpg)
![after](assets/whatsnew/1.46.0-offline-after.jpg)

### Small fixes
type: fix
short: Small fixes in All tools and Saved
All tools: drag a pinned tool to the top or bottom of the sheet and the list scrolls with it. Saved: the ⋯ on a chosen collection no longer hides under the row's fade. Deleting a collection with no signal now says why it did not work. Home no longer moves sideways on small phones while you are signed out.

## 1.45.0 · 7 Nov 2026

### Save sheet keeps your design in view on small phones
type: fix
short: The Save sheet keeps your design in view
On smaller phones (like an iPhone SE) the Save sheet pushed the preview up under the top bar. The sheet now always leaves room for your design above it, and Carousel and Highlight tuck the slide strip away while you save.
![before](assets/whatsnew/1.45.0-savesheet-before.jpg)
![after](assets/whatsnew/1.45.0-savesheet-after.jpg)

### One Add photo on a computer
type: design
short: One Add photo button on a computer
On a computer the photo tools showed two ways to add a photo at once: the tile in the Photo card and a blue button under the preview. Now the Photo card's tile is the one place, so Save is the only blue button. Phones keep the button under the preview.
![before](assets/whatsnew/1.45.0-addphoto-before.jpg)
![after](assets/whatsnew/1.45.0-addphoto-after.jpg)

### A shorter More tab
type: design
short: A shorter More tab for text
In a text's More tab, Copy style, Save this style and the Paste buttons now sit two to a row on one line, and your saved text styles are one row you swipe sideways (the last one peeks in at the edge). On a small phone the design above it is about a third bigger while More is open.
![before](assets/whatsnew/1.45.0-more-before.jpg)
![after](assets/whatsnew/1.45.0-more-after.jpg)

### Tidied up
type: design
short: Unused styles cleared away
Studio's style sheet is 22 rules lighter: leftovers from earlier changes that no screen used any more. Nothing looks different; a new check keeps unused styles from piling up again.

## 1.44.0 · 7 Nov 2026

### Video editor: no more blank white preview
type: fix
On some phones the video preview could turn blank white. The editor kept a full-size copy of the picture for every size it had shown, and the phone ran out of memory for pictures. Now it keeps only what it needs. If a phone still runs short, the preview steps down to a smaller size, and if even that fails it says so with a Retry button.
![before](assets/whatsnew/1.44.0-blank-before.jpg)
![after](assets/whatsnew/1.44.0-blank-after.jpg)

### Video editor: pull the Mix sheet up for more room
type: design
short: Video: pull the Mix sheet up for more room
On a phone, drag the top edge of the Mix sheet (or any sheet) up to see more sounds at once, and down again for a bigger preview. Studio remembers the height you like. Also: screen recordings now get their real length when you add them, and the ?debug=1 panel no longer covers the buttons.
![before](assets/whatsnew/1.44.0-mix-before.jpg)
![after](assets/whatsnew/1.44.0-mix-after.jpg)

### Board fits your fingers
type: fix
short: Board buttons are big enough to tap
On a phone, every button in Board is now big enough to tap: the top bar, the tool dock, Layers, the Design panel, menus and the quick bar. Shapes and Icons are 4 a row (they were small at 5), emoji 5 a row. To make room for bigger tools on a narrow phone, Frame moved from the dock into More tools (first in the list). In Layers, Lock and Hide show on the layer you chose, so a tap at the end of another row can no longer hide or lock it by mistake. On a computer Board looks the same.
![before](assets/whatsnew/1.44.0-board-touch-before.jpg)
![after](assets/whatsnew/1.44.0-board-touch-after.jpg)

### Use a text style on all text in Board
type: feature
short: Board: one text style on all text
In Assets › Text, tap ⋯ next to a text style, then Use on all text: every text in the frame you're on takes that look at once. One Undo brings the old looks back. It was one text at a time.
![before](assets/whatsnew/1.44.0-board-allstyle-before.jpg)
![after](assets/whatsnew/1.44.0-board-allstyle-after.jpg)

### Small fixes in Board
type: fix
Export no longer shows 2× twice (2× (sharp) is the 2× size). On a phone, a tap on the empty canvas lets go of what you chose, the quick bar no longer sits on top of the Layers panel, and menus leave out keyboard keys. The Weight box shows the whole name (Regular, Semibold, Extra bold), and Board's own text uses Studio's lighter weights.
![before](assets/whatsnew/1.44.0-board-export-before.jpg)
![after](assets/whatsnew/1.44.0-board-export-after.jpg)

## 1.43.0 · 7 Nov 2026

### Saved pictures always use the right font
type: fix
On a slow connection, a story saved straight after opening could come out with the headline in the phone's own font instead of the brand font. Save now waits until the brand fonts are really in before it draws the picture (never more than a few seconds, so it still saves offline), and the saved picture always matches what you see. Save pictures from Saved waits the same way.

### Saving to the team without a connection
type: fix
short: A clear message when a team save has no connection
If the connection drops while saving to the team, Studio now says “Not saved to the team: no connection” instead of “Failed to fetch”. Your picture is still saved, Save to the team stays on, and one tap on Add to the team tries again without saving the picture twice.
![before](assets/whatsnew/1.43.0-team-retry-before.jpg)
![after](assets/whatsnew/1.43.0-team-retry-after.jpg)

## 1.42.0 · 6 Nov 2026

### Five new feed layouts
type: feature
Magazine cover, Close-up, One of many, Podium and Coffee type, each as a post and a story in Create's templates (ten new templates). Add asset now also has the stamp, the 1ST mark and the coffee-filled lettering.

## 1.41.0 · 6 Nov 2026

### The can icon is in Add asset
type: feature
short: A one-colour can icon in Add asset
A flat, one-colour icon of our can (the real can's dark coffee and white label, with "1ST" on it) for posts and stories: inline like an emoji, as bullets, a corner stamp, a pattern or a counter. Add asset › Can icon (2D) has Solid and Outline (pick any colour, white on photos too), Classic and Passion, and Passion for dark grounds. The SVG and 2048 px PNG files are in the brand kit.

## 1.40.0 · 4 Nov 2026

### Carousel: change a slide without scrolling
type: design
Style now opens on This slide: the slide type, Two photos and Words place are at the top, and the settings for all slides (White, Cream or Black, counter, background) follow below. Changing one slide's type was a long scroll down; now it is right there.
![before](assets/whatsnew/1.40.0-carousel-style-before.jpg)
![after](assets/whatsnew/1.40.0-carousel-style-after.jpg)

### Collage: a shorter Layout sheet
type: design
Border colour now shows only once you give the photos a border, right under the Border slider as you drag it. With no border it did nothing, so the sheet is one colour palette shorter.
![before](assets/whatsnew/1.40.0-collage-border-before.jpg)
![after](assets/whatsnew/1.40.0-collage-border-after.jpg)

### Highlight covers: pick each cover's icon first
type: design
Style now opens on This cover: the cover type and the icon, emoji or product for the cover you are on are at the top; White, Cream or Black and the colours for all covers follow below. Giving every cover its own icon no longer needs a scroll down each time.
![before](assets/whatsnew/1.40.0-highlight-style-before.jpg)
![after](assets/whatsnew/1.40.0-highlight-style-after.jpg)

## 1.39.0 · 4 Nov 2026

### Swipe to pick several designs
type: feature
short: Swipe to pick several designs in Saved
On Saved, tap Select, then swipe sideways across your designs: every design you pass is ticked, and going down a row ticks the whole run, like in Photos. Swipe back to untick. Up and down still scrolls, so the page never runs away. No need to tap Select first: press and hold a design, then drag. On a computer, drag with the mouse. Ticking a row of three is two taps instead of four.
![before](assets/whatsnew/1.39.0-swipe-before.jpg)
![after](assets/whatsnew/1.39.0-swipe-after.jpg)

### The search shows its key
type: design
short: Press / to search Home on a computer
On a computer, the search on Home now shows a small / at its end: press / anywhere on Home to start searching. It hides while you type, and never shows on a phone.
![before](assets/whatsnew/1.39.0-key-before.jpg)
![after](assets/whatsnew/1.39.0-key-after.jpg)

## 1.38.0 · 4 Nov 2026

### Make the can bigger on a highlight cover
type: feature
On a Product highlight cover you can now set the can's Size (60 to 130 %) and its Position (Higher, Middle or Lower) right under Cover type, for each cover on its own. Covers you made before look exactly the same.
![before](assets/whatsnew/1.38.0-product-before.jpg)
![after](assets/whatsnew/1.38.0-product-after.jpg)

### Emoji highlight covers in Create
type: feature
Templates → Highlights has two new round covers with one big emoji: a pin for places and a cart for orders. Tap one to open it in Create, ready to save, or swap the emoji for another.

## 1.37.0 · 4 Nov 2026

### Save pictures saves Create designs too
type: feature
short: Save pictures works with Create designs too
Continue editing → Save pictures now saves your unfinished Create designs as well, every page at full quality (the same picture as opening it and tapping Save). Before, they were skipped. Your designs stay in Continue editing, and afterwards you can remove the saved ones in one step. Saved → Save pictures works for Create designs too.
![before](assets/whatsnew/1.37.0-createpics-before.jpg)
![after](assets/whatsnew/1.37.0-createpics-after.jpg)

### Team templates in Recently used
type: feature
In Create's templates, Recently used now shows the team templates you used too, in the order you used them, next to the brand ones.
![before](assets/whatsnew/1.37.0-recent-before.jpg)
![after](assets/whatsnew/1.37.0-recent-after.jpg)

## 1.36.0 · 4 Nov 2026

### Stickers and sharp emoji in Board
type: feature
Board has the same stickers as the tool pages and Create: open Assets › Stickers for arrows, sparkles, a seal, a tick and more, or Assets › Emoji for 24 emoji that look the same on every phone and stay sharp in the saved picture. Tap one to add it, then pick its colour in the quick bar or the Design panel (an emoji goes back to its own colours with No colour). The keyboard emoji are still there, below. Old boards open as before.
![before](assets/whatsnew/1.36.0-board-stickers-before.jpg)
![after](assets/whatsnew/1.36.0-board-stickers-after.jpg)

### Paste works for words in Board
type: fix
Copying words (or a sticker) in Board and pasting them stopped halfway, so nothing showed up. Paste now works for everything you copy.

### Text styles in Board, shared with your tools
type: feature
Save as style in Board now keeps the look with the text styles of the tool pages and Create, so a look you save in one shows up in the other. Your styles are chips in the Design panel: one tap puts a look on your text (it was two), and Save as style no longer asks for a name (rename it in Assets › Text with ⋯). Styles a board saved before stay with that board.
![before](assets/whatsnew/1.36.0-board-textstyles-before.jpg)
![after](assets/whatsnew/1.36.0-board-textstyles-after.jpg)

## 1.35.0 · 4 Nov 2026

### More room for your story while you style words
type: design
short: More room for your story while styling words
Tap words, then More: Save this style now sits next to Copy style on one row, and the empty Text styles space is gone until you save a style. More is one row shorter, so the preview of your story is bigger while it is open. Nothing moved out of reach: same buttons, same taps.
![before](assets/whatsnew/1.35.0-more-before.jpg)
![after](assets/whatsnew/1.35.0-more-after.jpg)

### A calmer Home with one tool
type: design
With one tool on your home (a new phone starts with Restock), the list or grid switch next to Your tools is hidden: one tool looks the same either way. Pin a second tool and the switch comes back. You can still change it any time in Settings → Your tools, or by searching "grid".
![before](assets/whatsnew/1.35.0-home-before.jpg)
![after](assets/whatsnew/1.35.0-home-after.jpg)

## 1.34.0 · 4 Nov 2026

### Star the team's templates in Create
type: feature
In Create's template picker, the team's own templates now have a star like the brand's templates. Star the ones you use most and they come first in Team templates the next time you open it, on this device, the same favourites as the Templates page. Using a team template puts it in Recently used on the Templates page.
![before](assets/whatsnew/1.34.0-teamstar-before.jpg)
![after](assets/whatsnew/1.34.0-teamstar-after.jpg)

### Templates from search count as Recently used
type: fix
Open a template from the Studio search and it now shows under Recently used on the Templates page (a Create template in Create's picker too), the same as opening it from Templates. Before, a template opened from search was not remembered.

### One word for Skip
type: design
short: Skip says the same thing everywhere
With several photos in a row, the note on your story says Skip and the Save sheet said "Skip to the next photo (2 of 3)". Both now say the same thing: the Save sheet reads "Skip to photo 2 of 3", and the note's Skip tells a screen reader which photo comes next. They do the same thing: go to the next photo without saving this one (it waits in Continue editing). After Save, the button still says Next photo.
![before](assets/whatsnew/1.34.0-skip-before.jpg)
![after](assets/whatsnew/1.34.0-skip-after.jpg)

## 1.33.0 · 30 Oct 2026

### Flip a photo
type: feature
A selfie or a photo taken the other way round? Photo → Flip mirrors the photo in its box, left to right. Tap again to put it back. It works with every photo look, stays with the photo when you Swap two or Shuffle, and the saved picture is flipped too. Designs saved before are unchanged. Two taps (Photo, Flip).
![before](assets/whatsnew/1.33.0-flip-before.jpg)
![after](assets/whatsnew/1.33.0-flip-after.jpg)

### Tool pages open a little lighter
type: fix
The 24 emoji stickers are now fetched only when you need them: when you open Layers or Sticker, or open a design that has one. Every tool page loads less at the start, and a saved picture always waits for its emoji, so none goes missing.

## 1.32.0 · 30 Oct 2026

### Clear Continue editing after saving
type: feature
After Save pictures in Continue editing, the Saved! message now offers "Remove these 3 from Continue editing". Tap it, then Remove, and the stories you just saved leave the list (their photos too); Keep them leaves everything as it was. It never happens by itself, and a story that was skipped (like a Create design) is never removed. Before: tap ✕ and Remove on every story; now: 2 taps for all of them.
![before](assets/whatsnew/1.32.0-continue-before.jpg)
![after](assets/whatsnew/1.32.0-continue-after.jpg)

### Find what you made today
type: feature
short: Search Saved for today, yesterday or this week
Search in Saved now understands days: type "today", "yesterday" or "this week" (the last 7 days) and only the designs from then stay on the page. Mix it with a word, like "restock today". Names still count: "Today's offer" is found by its name too.
![before](assets/whatsnew/1.32.0-find-before.jpg)
![after](assets/whatsnew/1.32.0-find-after.jpg)

### New place and Cinematic bars from a photo
type: design
In All tools, New place and Cinematic bars now have the camera button, like Offer: tap it, pick a photo and the tool opens with your photo in. 3 taps to a saved story instead of 4.
![before](assets/whatsnew/1.32.0-alltools-before.jpg)
![after](assets/whatsnew/1.32.0-alltools-after.jpg)

## 1.31.0 · 30 Oct 2026

### Stickers and emoji in Create
type: feature
Create → Add has two new groups after Icons: Stickers (the same arrows, sparkles, starburst, heart, seal, scribbles, speech bubble and tick as the tool pages) and Emoji (the 24 colourful emoji of the Highlight covers). Tap one and it lands in the middle of your page, sharp at any size. Recolour a sticker under Colour; an emoji takes one colour too, and Original brings its own colours back. Your phone's emoji are still there under Phone emoji, now one button each (they used to be squeezed into one big button).
![before](assets/whatsnew/1.31.0-add-emoji-before.jpg)
![after](assets/whatsnew/1.31.0-add-emoji-after.jpg)

### Swap: an emoji on your highlight cover
type: feature
short: Swap the icon on a highlight cover for an emoji
Tap the icon on a highlight cover (or any sticker or emoji) and the edit bar has Swap. Pick an emoji or a sticker and it takes the old one's place, size and turn. The sheet stays open so you can try a few, then Done. A highlight cover with an emoji: Templates → Highlight → tap the icon → Swap → one tap.
![before](assets/whatsnew/1.31.0-highlight-before.jpg)
![after](assets/whatsnew/1.31.0-highlight-after.jpg)

### Text styles in Create
type: feature
short: Your saved text styles are in Create too
The Font sheet now ends with Text styles: the same saved looks as the tool pages' text panel (on this phone, up to 8). Tap one to put its colour, font, pill and spacing on the selected words; Save this style adds the look you made; ⋯ uses a style on every text on the page or removes it. A style saved in Create shows up in Restock, Offer and the other tools, and the other way round.
![before](assets/whatsnew/1.31.0-font-before.jpg)
![after](assets/whatsnew/1.31.0-font-after.jpg)

### One tap adds one thing
type: fix
short: One tap adds one thing in Create
In Create, opening Add (or another sheet) several times and then tapping an element could add it several times on top of each other. Now one tap always adds one.

## 1.30.0 · 30 Oct 2026

### New place: the frame is really see-through
type: fix
Save the frame only (New place → Save) now gives just the frame: the place where your photo goes is see-through, ready to lay over a video or another photo. Before, it saved the photo in it too, the same as the story. The window is exactly where it is in your story. The normal Save is unchanged.
![before](assets/whatsnew/1.30.0-frame-before.jpg)
![after](assets/whatsnew/1.30.0-frame-after.jpg)

### Every tool says what it does in one line
type: design
On a phone, every tool's description in All tools was cut off with "…" (11 of 11). They are shorter now and fit on one line, even on a small phone; search still finds a tool by the old words (try "flavours" or "mosaic"). All tools also has one short line on top instead of two, and its Done is the quiet grey button like everywhere else.
![before](assets/whatsnew/1.30.0-tools-before.jpg)
![after](assets/whatsnew/1.30.0-tools-after.jpg)

### Neater menus, and / to search on a computer
type: design
A saved design's menu (⋯) had icons of four sizes, so the words did not start in one line. Now every icon is the same size and every label lines up. Settings → Done is grey like the other sheets. On a computer, press / to search: on Home it goes to the search box, on Saved it opens the Saved search (finding a design: 2 clicks → 1).
![before](assets/whatsnew/1.30.0-menu-before.jpg)
![after](assets/whatsnew/1.30.0-menu-after.jpg)

## 1.29.0 · 30 Oct 2026

### Backgrounds in Cinematic, New place, Offer and Collage
type: feature
The Background finishes (Plain, Fade, Glow, Dots, Lines, Grain) are now in four more tools: Cinematic bars, New place, Offer and the gaps of a Collage. Style → Background, under the colour. They only show where there is a background to finish (not on Offer's Full photo). New place keeps the photo window clean. Plain is the default, so every design you made before looks exactly the same. Before: a flat colour; now: 1 tap for a finish.
![before](assets/whatsnew/1.29.0-backgrounds-before.jpg)
![after](assets/whatsnew/1.29.0-backgrounds-after.jpg)

### Templates that start with a finish
type: feature
short: Two templates that start with a nice background
Templates has two new starts: Cans with a glow (Restock, no photo needed) and Offer with dots. One tap opens the tool with the finish already on; change it in Style → Background.
![before](assets/whatsnew/1.29.0-templates-before.jpg)
![after](assets/whatsnew/1.29.0-templates-after.jpg)

## 1.28.0 · 30 Oct 2026

### Emoji stickers
type: feature
short: 24 emoji stickers in every tool
Layers → Sticker now has an Emoji group under the drawn stickers: the same 24 colourful emoji as the Highlight covers (pin, chat, star, heart, coffee cup, ice, gift, tag, delivery truck, cart, clock, calendar, sparkles and more). Tap one and it lands on your story in full colour, sharp at any size. Move, size, turn and flip it like any sticker; pick a colour in the layer bar for a one-colour emoji, or Original to get its colours back. Before: one-colour drawn stickers only; now: 2 taps to a colourful emoji.
![before](assets/whatsnew/1.28.0-emoji-before.jpg)
![after](assets/whatsnew/1.28.0-emoji-after.jpg)

### No more option left alone on a row
type: design
A row of five choices (like Cover type in Highlight covers: Icon, Word, Photo, Product, Emoji) used to show four buttons and one lonely button under them. Now it is three on top and two wider ones under them, filling the row. Nothing moved order and every button is bigger or the same size.
![before](assets/whatsnew/1.28.0-rows-before.jpg)
![after](assets/whatsnew/1.28.0-rows-after.jpg)

## 1.27.1 · 30 Oct 2026

### The winter cat in your pictures
type: feature
short: Winter camp cat pictures
Pictures has a new group, Cat · winter camp: the cat from the winter reel (wink with a can, holding a can, calm, cold with the hood up, deadpan stare), the desert camp, the campfire, the moon, a cloud and a star, all in the can-label style. The approved «حتى في البرد...» post is in Saved, built from these pieces, so every word and picture in it can be changed.

## 1.27.0 · 30 Oct 2026

### Search your saved designs
type: feature
Saved has a magnifier next to Select. Tap it and type part of a name, a tool (Restock, Offer…) or a collection, in English or Arabic, and only the designs that match stay on the page. It works inside the collection you picked and keeps your sort. Cancel, or leaving the page, shows everything again. Before: scroll and look at every picture; now: 1 tap and a word.
![before](assets/whatsnew/1.27.0-search-before.jpg)
![after](assets/whatsnew/1.27.0-search-after.jpg)

### Sound rows take half the room
type: design
short: Video: sound rows take half the room
In the Video editor's Mix and Sound sheets each sound is now one line: mute, the name with its time and level under it, the volume slider and play. A row is 57 px instead of 101 px, so you see twice as many sounds without scrolling. Nothing moved out of reach: every button is still the same size.
![before](assets/whatsnew/1.27.0-sound-before.jpg)
![after](assets/whatsnew/1.27.0-sound-after.jpg)

## 1.26.0 · 30 Oct 2026

### Reels in Templates
type: feature
Home → Templates has a new **Reels** chip with our coded reels, starting with Winter cat. Tap one and it opens in the Video editor as a new video, ready for your words, your clips and your sound. Star it to keep it in your favourites. Every new coded reel we make can be added the same way (the steps are written down in the project), so this list will grow.
![after](assets/whatsnew/1.26.0-reels-templates-after.jpg)

### Undo, and your video is kept as you go
type: feature
short: Video editor: undo, and your work is kept
The Video editor now has Undo and Redo at the top, for everything: trims, splits, words, the mix. A drag counts as one step, and typing counts as one step per pause. Your video is also kept on this phone while you work: leave and come back, and it is in Continue editing on Home, or tap Continue on the note at the top of the editor. Your clips, photos and sounds stay on the phone too.

### Smoother on phones, and you know how long saving takes
type: fix
short: Smoother video on phones, with the time left
The preview plays more smoothly on phones: it draws a little lighter while playing and never falls behind the sound, then goes back to full sharpness when you pause. The Save sheet now tells you about how long the video takes on this phone, and while it saves you see the time left. Reels with heavy 3D get a clear note that they take longer, so you know to keep Studio open.

## 1.25.0 · 30 Oct 2026

### Video editor: your own clips, words and music
type: feature
The Video editor now has a timeline, like CapCut. Tap **Add** for your own clips and photos (or another reel template), **Text** for words anywhere on the video, and **Sound** for your own music and sound effects. Slide the timeline under the blue line to move through the video. Tap a clip to trim it with the handles at its ends, split it at the blue line, move it earlier or later (or hold and drag it), or delete it (with Undo). Words get a font, size, colour, a box behind them and an animation in and out (fade, pop, slide or type); drag them on the preview to place them. Music and sounds get their own volume, fade in and out, and trimming. Your clips, photos and sounds stay on this phone; Save edits to the team keeps your edits, and Save video makes the MP4 with everything in it, levelled for Instagram. Start a new video from the menu next to the name.
![after](assets/whatsnew/1.25.0-video-timeline-after.jpg)

## 1.24.0 · 30 Oct 2026

### New: Video editor
type: feature
short: A new Video editor for our reels
Our coded reels now open in Studio as templates you can edit. Find **Video editor** in All tools (or search "video"); it opens the Winter cat reel. Tap Play or drag along the timeline to watch any moment; the coloured blocks are the reel's scenes. In **Text**, change the headline in Arabic or English and the preview jumps to the end card so you see it at once, in the reel's own fonts. If the words are too long for their spot, they get smaller to fit and a note tells you. The corner button shows Instagram's safe zones, so nothing important hides under the caption or the buttons. **Save** makes a sharp MP4 (1080×1920) frame by frame, so it never stutters, with a progress bar; on a phone it opens the share sheet so you can save it to Photos. "Save edits to the team" keeps your words and your mix in Saved (no video files are uploaded).
![after](assets/whatsnew/1.24.0-video-editor-after.jpg)

### Your reel's sound, your way
type: feature
short: Set the volume of your reel's music and sounds
The **Sound** tab is a mixer: a volume slider, a mute button and a ▶ to listen for the music and for every sound effect, each at its exact moment in the reel (the dots on the timeline). The music dips by itself under the big sounds, like the hood slap and the can landing; switch that off if you like. "Reset to original mix" brings back the reel exactly as it was made. When you save, the sound is levelled for Instagram so it is never too quiet or harsh. Mute the music for a sound-effects-only version.
![after](assets/whatsnew/1.24.0-video-sound-after.jpg)

## 1.23.0 · 30 Oct 2026

### Save every unfinished story at once
type: feature
Made a few stories and left them in Continue editing? Tap **Save pictures** at the top of Continue editing and Studio saves the picture of every one of them at full quality, exactly as if you opened each and tapped Save. On a phone they open in one share sheet (choose Save Images); on a computer they come as one ZIP. You see "Saving 2 of 3…" with Cancel. A story that still needs its photo is skipped and named, and your unfinished stories stay in the list so you can still change them. Three stories: 1 tap plus the share sheet, instead of opening and saving each one (6 taps or more).
![before](assets/whatsnew/1.23.0-draft-pictures-before.jpg)
![after](assets/whatsnew/1.23.0-draft-pictures-after.jpg)

### "Phone" only on a phone
type: fix
short: Messages say computer when you're on a computer
On a computer some messages still talked about "this phone": the drafts warnings, removing an unfinished story, the Settings footer, the team sign-in note and the line at the bottom of Home. They now say "this device" on a computer and "this phone" on a phone. Clearing waiting photos on a computer now says your photo files are not touched, instead of pointing at a phone's photos.

## 1.22.0 · 29 Oct 2026

### Backgrounds for Carousel
type: feature
short: Background finishes for Carousel
The Background finishes from Restock and Photo story are now in Carousel too: open Style and pick Plain, Fade, Glow, Dots, Lines or Grain under Background colour. It is a setting for all slides, so every slide of the post gets the same finish and the set looks like one piece. It shows on slides with a coloured ground (Words only, Big number, Photo + words, the End slide…) and is made from the colour you chose, so it works on White, Cream, Black or your own colour. Plain is the look you had before and stays the default: every carousel you already made opens exactly the same.
![before](assets/whatsnew/1.22.0-carousel-bg-before.jpg)
![after](assets/whatsnew/1.22.0-carousel-bg-after.jpg)

### Waiting photos: one tap to go on
type: fix
When photos are still waiting for Restock or Photo story, their row says "2 waiting". Tapping that row used to open the tool with a Continue banner, one more tap. Now the row goes straight on with the next photo, the same as the "photos still waiting" row on Home: one tap instead of two. And when it opens the story you were on, the "You have an unfinished story here" banner no longer sits on top of it.

## 1.21.0 · 29 Oct 2026

### Backgrounds for Restock and Photo story
type: feature
short: Background finishes for Restock and Photo story
Restock and Photo story now have a Background choice in Style, under the background colour: Plain, Fade, Glow, Dots, Lines or Grain. Each one is a quiet finish made from the colour you picked, so it works on white, cream, a dark colour or any other, and the words stay easy to read. Plain is the look you had before, and it stays the default: every story you already made, and every new one, looks exactly the same until you pick something. Restock has it on every style except Full photo; Photo story on Caption, Poster and Arch. Restock from a photo is still two taps.
![before](assets/whatsnew/1.21.0-backgrounds-before.jpg)
![after](assets/whatsnew/1.21.0-backgrounds-after.jpg)

### Undo keeps your layer chosen
type: fix
When a layer was chosen and you tapped Undo or Redo, the layer bar stayed open but nothing was chosen any more, so its buttons did nothing until you tapped the layer again. Now the layer stays chosen and the bar keeps working. If Undo takes that layer away (say, text you just added), the bar closes.

## 1.20.0 · 29 Oct 2026

### Ready for a second brand
type: fix
short: Studio can work for a second brand
Studio is built so another brand can use it with its own logo, fonts, colours and words. A check with a made-up brand found a few places that still picked 1st Choice's: Offer and Restock chose their first headline and button by looking for 1st Choice's Arabic words (another brand could not choose its own), and the little pictures on the Style buttons had 1st Choice's cream and gold built in. They now come from the brand kit. Nothing changes for 1st Choice: same words, same colours, same designs. A new test runs Studio with the made-up brand and fails if any 1st Choice name, colour or font shows up.

## 1.19.0 · 29 Oct 2026

### Text styles
type: feature
short: Save a text look and use it again
Made a headline look you like? Keep it. Tap a text, open **More** and tap **Save this style**: it goes into a short **Text styles** list on this phone (named Style 1, Style 2…; tap its **⋯** to rename it, Arabic names too). Next time, tap a text and tap the style: colour, font, line options, shadow, background pill and opacity all go on at once, size and place stay. The list is there in every story and every tool, up to 8 styles; until you save one, only the Save button shows. The style's **⋯** menu also has **Use on all text** and **Remove**. Undo brings the old look back.
![before](assets/whatsnew/1.19.0-textstyles-before.jpg)
![after](assets/whatsnew/1.19.0-textstyles-after.jpg)

### Paste on all text
type: feature
short: Paste one look on all your words
After **Copy style**, a new **Paste on all text** button under Paste style puts that look on every line of words in the story in one tap, instead of one text at a time: 2 taps instead of 3 more for every text (buttons and tags keep theirs). One tap of undo brings all of them back.

## 1.18.0 · 29 Oct 2026

### Save the pictures of several designs at once
type: feature
In **Saved**, tap **Select**, tick the designs you want and tap **Save pictures** in the bar at the bottom. Studio makes every picture at full quality, exactly as if you opened each design and tapped Save (2160×3840 for stories, 2160×2700 for posts, every slide of a carousel), and shows **Saving 2 of 5…** with **Cancel**. On a phone they all open in one share sheet; on a computer they come as one ZIP. Each file is named after its design (**Shelf-day.png**, **Four-slides-01.png**…). Templates are skipped, since they have no picture of their own. Up to 20 designs at a time.
![before](assets/whatsnew/1.18.0-savepics-before.jpg)
![after](assets/whatsnew/1.18.0-savepics-after.jpg)

## 1.17.0 · 29 Oct 2026

### Board: stacks that tidy themselves (preview)
type: feature
New in Board, as a preview you switch on: **flex layout**, an idea from Penpot. A frame or a group can stack what's inside it in a **column** or a **row**, with a gap, padding and alignment. Make a menu or a price list, then type a longer name: the lines below move down by themselves instead of overlapping. Pick a few things and tap **Stack** to put them in a stack that grows with its words (give it a box colour and round corners for a label or a pill). Drag something inside a stack to change the order. Rows can run right to left for Arabic. Stacks are saved with the board, undo like everything else and export at full quality. Boards made before look exactly the same. To try it: open Board, tap the Design panel with nothing selected, and turn on **Previews → Flex layout** (or open `lab/board.html?flex=1`). It stays on, on that device only.
![before](assets/whatsnew/1.17.0-flex-before.jpg)
![after](assets/whatsnew/1.17.0-flex-after.jpg)

## 1.16.0 · 29 Oct 2026

### Favourite templates, and the ones you used last
type: feature
Tap the star next to a template's name and it moves to a **Favourites** section at the top of **Templates**. Under it, **Recently used** shows the last templates you opened in one small row, so the template you use every day is one tap from the Templates tab, with no scrolling or picking a category. A category (Restock, Posts…) lists its favourites first too. Create's template picker has the same stars and a Recently used row (favourites come first the next time it opens). Both are kept on this phone; nothing shows until you star or open something, and tapping the star again takes it out.
![before](assets/whatsnew/1.16.0-favourites-before.jpg)
![after](assets/whatsnew/1.16.0-favourites-after.jpg)

### The New label no longer covers the headline
type: fix
On post previews in Templates, the **New** label sat on top of the headline. It now sits on the line under the title, next to what the template is (for example "Post · ready in one tap"), and the previews are whole again.
![before](assets/whatsnew/1.16.0-badge-before.jpg)
![after](assets/whatsnew/1.16.0-badge-after.jpg)

### Create templates say what they are
type: design
Every Create template in Templates said "Post · Create" or "Story · Create". Now each line says what you get: "Post · ready in one tap", "Story · three facts", "Square · a game", "Story · with your photo"… The line can wrap once instead of being cut off.

## 1.15.0 · 29 Oct 2026

### Save on a computer without losing half the screen
type: design
On a computer the Save card used to stick to the bottom of the screen and cover about half of the steps while you edited Style or Words. Now it waits at the end of the steps, and a slim bar at the bottom carries the same Save button until you get there. One click still saves (it brings the card up so you see the tick), and more than twice as much of the steps stays in view.
![before](assets/whatsnew/1.15.0-savecard-before.jpg)
![after](assets/whatsnew/1.15.0-savecard-after.jpg)

### One blue button in the Save sheet
type: design
On a phone the Save sheet showed three blue buttons (Done, Save and the bar's Save). Done is now a quiet grey button in every sheet, in the same place and size, so the blue one is always the thing that saves.
![before](assets/whatsnew/1.15.0-savesheet-before.jpg)
![after](assets/whatsnew/1.15.0-savesheet-after.jpg)

### Buttons instead of underlined links
type: design
short: Clear buttons instead of underlined links
Reset photo, More options, Only save to the team and the other small actions were underlined like web links. They are now blue text buttons that light up when you press them, like See all and More tools. Same words, same place.
![before](assets/whatsnew/1.15.0-buttons-before.jpg)
![after](assets/whatsnew/1.15.0-buttons-after.jpg)

### Offer from a photo
type: feature
short: Start an Offer from a photo
Offer now has a camera in All tools, like Carousel and Highlight covers: tap it, pick the product photo, and it lands in the offer ready to save. 3 taps instead of 4 (All tools, camera, Save). Pin Offer and the camera is on your Home too.
![before](assets/whatsnew/1.15.0-offer-before.jpg)
![after](assets/whatsnew/1.15.0-offer-after.jpg)

### Shorter notes
type: design
short: Shorter notes in the Photo and Save sheets
The Photo sheet's note is one short sentence now, and "Keep the photos" in the Save sheet's More options has its explanation on the line under it instead of squeezed beside it.
![before](assets/whatsnew/1.15.0-labels-before.jpg)
![after](assets/whatsnew/1.15.0-labels-after.jpg)

## 1.14.0 · 29 Oct 2026

### Flip
type: feature
short: Flip a sticker, shape or picture
Need the arrow to point the other way? Tap a sticker, shape or picture, open **Move** and tap **Flip**: it turns into its mirror image, left to right, without going upside down (Rotate used to turn a curved arrow on its head). Tap **Flip** again to put it back. It's kept in the saved design, Undo takes it back, and the full-size save comes out flipped too. Words never flip: the button doesn't show for text, buttons, the logo or the cans (a mirrored can would show its label backwards).
![before](assets/whatsnew/1.14.0-flip-before.jpg)
![after](assets/whatsnew/1.14.0-flip-after.jpg)

### Emoji highlight covers
type: feature
Highlight covers have a new cover type: **Emoji**. Open **Style**, tap **Emoji** and pick one of 24 (a pin, a chat bubble, a star, a heart, coffee, ice, a gift, a price tag, a truck, a cart, a clock, a calendar, sparkles, a bolt, the sun, the moon, a yummy face, a thumbs up, a crown, a camera, a note, fire, a box and a question mark). It sits big in the middle of the circle on your cover's background, with the same Circle / Ring / Nothing behind it as the rest of the set. Each new cover starts with a different one. Emoji are drawn, not typed, so they're sharp in the save and look the same on every phone. In **Colour** you can turn one into a single brand colour; it moves, sizes and flips like any layer.
![before](assets/whatsnew/1.14.0-emoji-before.jpg)
![after](assets/whatsnew/1.14.0-emoji-after.jpg)

## 1.13.0 · 29 Oct 2026

### "2 waiting" on your tools
type: design
short: Your tools show how many photos are waiting
Picked several shop photos for Restock or Photo story and left before the last one? The tool's row in **Your tools** and in **All tools** now carries a small "2 waiting" tag, so you can see at a glance which tool still has photos lined up. It is a quiet tint, not another button; it goes as soon as the photos are done or cleared with ✕.
![before](assets/whatsnew/1.13.0-waiting-before.jpg)
![after](assets/whatsnew/1.13.0-waiting-after.jpg)

### A story you leave at once is kept
type: fix
Studio keeps every unfinished story in **Continue editing**, but it waited a moment (0.8 s) before writing it. Leaving the page, or tapping **Skip** to the next photo, inside that moment could lose the story or its last change. Now leaving, hiding the app or skipping writes it straight away.

### The right word on a computer
type: fix
short: Low-memory message says computer on a computer
When a computer runs short of memory while saving, Studio steps the picture down a little and tells you. It used to say "This phone was low on memory" on a computer too; it now says "device" there (a phone still says "phone").

## 1.12.0 · 28 Oct 2026

### Stickers
type: feature
short: 14 stickers for every tool
Point at the can, circle the price, add a little sparkle. In any tool, open **Layers** and tap **Sticker**: a sheet of 14 stickers (arrows, sparkles, a starburst, a star, a heart, a seal, a scribble circle and underline, a wavy line, a speech bubble, shine lines and a tick). Tap one and it lands on your story as a normal layer: drag it, pinch to size it, turn it, give it any brand colour or your own, make it see-through, duplicate it or undo. Stickers are drawn, not pictures, so they stay sharp in the full-size save, and they come back when you open a saved design. Adding one is 3 taps (Layers, Sticker, the sticker). They have no words in them, so they fit any brand.
![before](assets/whatsnew/1.12.0-stickers-before.jpg)
![after](assets/whatsnew/1.12.0-stickers-after.jpg)

### No more empty card on a computer
type: fix
On a computer the tool page always showed an empty **Add an element** card in the left column, even before you tapped Element. It now shows only while you're picking an element, like Add an asset and the new sticker sheet.

## 1.11.0 · 28 Oct 2026

### Posts in one tap
type: feature
short: Three ready feed posts in Templates
Need a feed post today? Open **Templates → Posts** (or search "post") and tap **Ice cold post**, **Did you know post** or **Your choice post**. Each opens as a finished 1080×1350 post with the brand's approved words and the HD cans, so **Save → Save image** gives you the picture (2160×2700, like every post). Every word and can can still be changed. Before, these three were only stories, and a post meant starting from a blank page in Create: now it's 3 taps from Templates to a saved post (the post, Save, Save image).
![before](assets/whatsnew/1.11.0-posts-before.jpg)
![after](assets/whatsnew/1.11.0-posts-after.jpg)

### Find templates by their Arabic words
type: fix
Searching for a word on a template, like يسرسح or اختيارك, found nothing: search only knew the template names in English. Now Create templates are found by their Arabic words too (with or without harakat), and tapping one opens Create with that template already built and ready to save. If Create is already open on a design, it opens the template picker on that template instead, so nothing you made is replaced.
![before](assets/whatsnew/1.11.0-search-before.jpg)
![after](assets/whatsnew/1.11.0-search-after.jpg)

## 1.10.0 · 28 Oct 2026

### Carousel and covers from photos, right from All tools
type: design
Tools that start from photos now have the same camera button in All tools that they have on your home. Carousel and Highlight covers start from your photos in 3 taps (All tools, camera, Save) instead of 4: before, you opened the tool, tapped Add your photos and picked them there. Tools on your home keep their camera there, so their rows in All tools stay the same.
![before](assets/whatsnew/1.10.0-alltools-before.jpg)
![after](assets/whatsnew/1.10.0-alltools-after.jpg)

### A shorter note for several photos
type: design
With several shop photos in a row, the note over your story ran to three lines next to Skip. It's two now: "Photo 1 of 3 is in" and "Tap Save for the next one", so it covers less of the design.
![before](assets/whatsnew/1.10.0-note-before.jpg)
![after](assets/whatsnew/1.10.0-note-after.jpg)

### Arabic numbers in search
type: fix
short: Search understands Arabic numbers
Searching with Arabic numbers (٢٨ أكتوبر) found nothing, because search dropped them with the harakat. Now ٢٨ and 28 find the same designs, and Create's template search matches Arabic exactly like the search on the home page.

### Save all on a computer says ZIP
type: fix
On a computer the Save card for a carousel said "All 4 slides go to your Photos", but there they come as one ZIP in your downloads. It now says so: "All 4 slides download at full quality in one ZIP, numbered in order." Phones still say Photos.

## 1.9.0 · 28 Oct 2026

### Save every slide in one go
type: feature
A carousel or a set of highlight covers now says how much it saves: **Save all 6 slides** (with the team switch on, the line under Save says "All 6 slides go to your Photos"). One tap makes every slide at full quality and the counter shows **Saving 3 of 6**; changed your mind? Tap **Cancel** and nothing is saved, not even to the team. On a phone all of them open in one share sheet; on a computer they come as one ZIP (browsers used to stop after the first few downloads). Every file is named after your design and numbered in order: **My-carousel-01.png**, **-02.png**… **Save this slide only** is still one tap, in the same place.
![before](assets/whatsnew/1.9.0-saveall-before.jpg)
![after](assets/whatsnew/1.9.0-saveall-after.jpg)

## 1.8.0 · 28 Oct 2026

### Your photos keep waiting
type: feature
short: Photos you picked keep waiting for you
Picked three shop photos for **Restock** and the phone reloaded after the share sheet, or you went back to Home in between? The photos still waiting used to be gone, and you had to pick them again. Now they stay on your phone. Home shows **2 photos still waiting**: tap it and the next one comes in, ready to save in one tap. Opening Restock again offers them too, with **Continue** (back to the story you were on if you hadn't saved it yet) or **Clear**. A reload right after saving brings the same offer; a reload before saving brings you back to that photo. They're cleared by themselves once the last one is in, or with ✕. **Photo story** works the same.
![before](assets/whatsnew/1.8.0-home-before.jpg)
![after](assets/whatsnew/1.8.0-home-after.jpg)

### Skip a photo straight from the note
type: design
With several photos, the "Photo 1 of 3 is in" note now has a small **Skip**: one tap brings in the next photo without saving this one (it stays in Continue editing). Before, skipping meant editing something first so the Save sheet would open, then **Skip to the next photo**: 3 taps or more, now 1. Saving each photo is still one tap, and Skip is a quiet word, not another big button.
![before](assets/whatsnew/1.8.0-note-before.jpg)
![after](assets/whatsnew/1.8.0-note-after.jpg)

## 1.7.0 · 28 Oct 2026

### Copy style, paste style
type: feature
short: Copy one text's style to another
Made one line look just right and want the others to match? Tap it, open **More**, tap **Copy style**. Then tap another line and **More → Paste style**: it takes the same colour, font, alignment, line height, shadow, background pill and opacity, and keeps its own size and place. It works on buttons and shapes too (shapes also take the outline and corners), and the copied style stays on your phone, so you can paste it in your next story or another tool. Matching a line's colour, font and alignment by hand took 6 taps (Colour, a swatch, Font, the font list, a font, Align); now it's 2 (More, Paste style). Undo brings the old look back. **Paste style** only shows once you've copied something.
![before](assets/whatsnew/1.7.0-style-before.jpg)
![after](assets/whatsnew/1.7.0-style-after.jpg)

### Templates you can see in search
type: design
short: Search shows a picture of each template
Searching "post" listed the Create templates with the same grey icon, so you had to open each one to see it. Now every template in search shows its real picture, in its own shape: posts 4:5, highlight covers round, stories tall, all lined up on one edge.
![before](assets/whatsnew/1.7.0-search-before.jpg)
![after](assets/whatsnew/1.7.0-search-after.jpg)

## 1.6.0 · 28 Oct 2026

### Several shops in a row
type: feature
short: Make stories for several shops in a row
Visited three shops? Tap **+**, then **Restock**, and pick all three photos at once. The first photo goes in, ready to save in one tap. After saving, tap **Next photo (2 of 3)**: the next photo comes in with the same words and look, and one more tap saves it. Each one is its own story and goes to the team on its own. Three restock stories took 11 taps (back to Home, +, Restock and Save for each one after the first), now they take 7. Picking one photo works just like before. **Photo story** does the same, and so does sharing several photos to Studio from your gallery.
![before](assets/whatsnew/1.6.0-plus-before.jpg)
![after](assets/whatsnew/1.6.0-queue-after.jpg)

### Names that fit on Saved
type: design
short: Design names fit on Saved cards
Saved cards cut names with a date short: "Restock – 24 …". The line under the name already says when it was made, so an automatic name now shows just **Restock**, and the full name is still in the design's menu and in search. A name you typed is never changed. Designs older than a week now say **18 Oct** instead of the phone's 10/18/2026.
![before](assets/whatsnew/1.6.0-cards-before.jpg)
![after](assets/whatsnew/1.6.0-cards-after.jpg)

## 1.5.0 · 26 Oct 2026

### Put your tools in order with one drag
type: feature
All tools showed your pinned tools twice: once in "Order on your home" and again in their group. Now each tool is there once. Your pinned tools sit at the top under **On your home**, in the order Home shows them. Press the dots at the end of a row and drag it up or down, and Home follows. Moving the third tool to the top took two arrow taps, now it takes one drag. The other tools stay below in their groups. The last tool no longer hides behind the phone's gesture bar.
![before](assets/whatsnew/1.5.0-alltools-before.jpg)
![after](assets/whatsnew/1.5.0-alltools-after.jpg)

### A shorter + menu
type: design
The + menu now has only what you start most: **Restock**, **Photo story** and **Collage**, then **New design**. Templates has its own tab at the bottom, so it left the menu. Carousel and Highlight covers are one tap away under **More tools**, which opens All tools. Restock from a photo is still 2 taps, and **Last time** still marks the tool you used last.
![before](assets/whatsnew/1.5.0-plus-before.jpg)
![after](assets/whatsnew/1.5.0-plus-after.jpg)

### A calmer Saved page
type: design
Saved had two rows of chips. Now it has one: **All**, then your collections, with **Sort** at the end. Every design gets the same neat picture, so posts fill their card like stories, with no grey gap. The **Template** badge moved to the bottom corner and no longer sits under **⋯**. Long names, in Arabic, English or both, stay on one tidy line. The "New design" card is gone because the + button does the same job.
![before](assets/whatsnew/1.5.0-saved-before.jpg)
![after](assets/whatsnew/1.5.0-saved-after.jpg)

### Sort in Studio's own style
type: fix
short: Sorting opens in Studio's own style
**Sort** opens a small sheet now, not the phone's own list: **Recent**, **Oldest** or **Name A to Z**, with a tick on your choice. The blue ring that stayed on the button after you picked is gone.
![after](assets/whatsnew/1.5.0-sort-after.jpg)

## 1.4.0 · 25 Oct 2026

### Your can on a highlight cover
type: feature
Highlight covers have a fourth cover type: **Product**. Open **Style**, tap **Product** next to Icon, Word and Photo, then pick the can you want: Classic, Passion fruit, both, with or without a shadow. It is the real HD can picture, sitting inside the circle Instagram shows. The Shape (circle, ring, nothing) still works behind it.
![before](assets/whatsnew/1.4.0-product-before.jpg)
![after](assets/whatsnew/1.4.0-product-after.jpg)

### Search the templates in Create
type: feature
Create's template list has a search box at the top now. Type a name ("ice") or a word from the design in Arabic ("ثلج") and only the templates that match stay; **✕** brings them all back. Opening a template from the hub search while you already have a design in Create now opens the list right on that template.
![before](assets/whatsnew/1.4.0-search-before.jpg)
![after](assets/whatsnew/1.4.0-search-after.jpg)

### Tidier tick boxes
type: design
Tick boxes in the sheets now line up exactly with the heading above them (they sat 4 px to the right). Studio's automatic design checks now cover Carousel, Highlight covers and Create too.

## 1.3.0 · 25 Oct 2026

### See a saved design big
type: feature
Looking for last week's restock story? Press and hold a saved design (or tap **⋯**), then tap its **picture**: it opens big, full screen. **Swipe** left or right to flip through the designs next to it (on a computer: the arrows or ← →). **Open** edits the one you see; **More** shows its menu. Nothing moved: the menu has the same buttons as before.
![after](assets/whatsnew/1.3.0-peek-after.jpg)

### Your shared photo waits for you
type: fix
Shared a photo from the gallery to Studio and closed the "pick what to make" sheet by mistake? Before: the photo was gone and you had to share it again. Now Home shows **Your photo is in** at the top: tap **Pick** to choose the tool, or **✕** to forget it.
![after](assets/whatsnew/1.3.0-shared-after.jpg)

## 1.2.0 · 25 Oct 2026

### A new logo for Studio
type: design
short: A new dragon logo for Studio
Studio has its own logo now: the little dragon. It is the app icon on your home screen (after you install Studio again, or when your phone refreshes it), the tab icon in the browser, and it sits next to your brand's logo at the top of Home. Your brand's logo and your designs did not change.
![before](assets/whatsnew/1.2.0-icon-before.jpg)
![after](assets/whatsnew/1.2.0-icon-after.jpg)

### Put your tools in your order
type: feature
short: Put your tools in your own order
Home shows your pinned tools in the order you pinned them now, not a fixed order. Want Photo story first? Open **All tools**: once two or more tools are pinned, **Order on your home** sits at the top, and the arrow moves a tool one place up. The camera buttons follow.
![after](assets/whatsnew/1.2.0-order-after.jpg)

## 1.1.0 · 25 Oct 2026

### Carousel and covers from your photos
type: feature
**+** now starts a **Carousel** or **Highlight covers** from your photos too. Pick up to 10 photos for a carousel (or 12 for covers) and it opens with **one slide or cover per photo**, as many as you picked, ready to save. Before: open the tool, delete or add slides, then add the photos slide by slide. Now: **+**, Carousel, pick the photos, **Save**. Sharing photos from the gallery (Android) offers both as well. Their rows in All tools get the camera button.
![before](assets/whatsnew/1.1.0-photos-before.jpg)
![after](assets/whatsnew/1.1.0-photos-after.jpg)

### Collage: drop a photo on its border
type: fix
short: Collage: swap photos by dropping on a border
With a border on, dragging a photo onto another one only swapped them when you let go on the picture itself; on its border nothing happened. Now the border counts as part of the photo, so a drop anywhere on the frame swaps them.

## 1.0.0 · 25 Oct 2026
milestone: Studio 1.0
Studio is complete: a welcome for new phones, a real **Templates** library, a faster Restock, new looks for Photo story and Collage, and finer editing for every tool. Thank you to the team for every idea and every fix request that got us here.

### A welcome for new phones
type: feature
The first time Studio opens on a new phone, three short swipes show the main tools, how to pin and search, and how Save works. Tap **Skip** any time; it never shows again on that phone. Want to see it again, or show a new teammate? Tap the new **gear** at the top of Home, then **Welcome tour**. The gear is Studio's **Settings**: your account, how your tools look, the welcome, What's new and Experimental, in one short list.
![after](assets/whatsnew/1.0.0-welcome-after.jpg)

### Templates, all in one place
type: feature
A new **Templates** tab sits in the bottom bar between Home and Saved (it is also in **+** and in search). It holds every ready-made start with a real preview, sorted into **Restock**, **Stories**, **Posts**, **Highlights** and your **Team**'s own templates. Tap one and it opens ready to go: a Restock template opens Restock with its style and words already set, so all that is left is your photo (or nothing at all, for the Cans ones). 18 of the 57 are new, including Restock post, Both flavours, This or that, Good morning and two new highlight covers.
![before](assets/whatsnew/1.0.0-templates-before.jpg)
![after](assets/whatsnew/1.0.0-templates-after.jpg)

### Restock: two taps, no photo needed
type: feature
Restock has a new **Cans** style that uses the HD can pictures instead of a photo: pick which flavours are back and tap **Save**. Restock remembers your last style and flavours, so the next restock is **two taps from Home: Restock, then Save** (before: the camera button, pick a photo, Save). Two new layouts for your own photos, **Split** and **Big words**, and new options: **Photo shape** (rounded, circle, arch or square), **Headline size** and **Button colour**.
![before](assets/whatsnew/1.0.0-restock-before.jpg)
![after](assets/whatsnew/1.0.0-restock-after.jpg)

### Photo story: four new looks
type: feature
**Whole photo** shows a wide or square photo whole, on a soft blur of itself. **Caption** puts your words on a clean band under the photo, **Poster** sets a big headline over a tall photo card, and **Arch** frames the photo in an arch on cream. Every style now has **Headline size**, **Words colour** and **Show the logo**, and the photo styles have a **Shade** slider for how dark the fade behind the words is.
![before](assets/whatsnew/1.0.0-story-before.jpg)
![after](assets/whatsnew/1.0.0-story-after.jpg)

### Collage: more grids, borders and easy swaps
type: feature
More grid layouts for every number of photos, 2 to 9. A **Border** around each photo with its own colour, gaps up to 80 px, and **Edge space** when Outer margin is on. Changing the order is easy now: in the Photo sheet tap **Swap two**, then the two photos, or tap **Shuffle** for a new mix (Undo goes back).
![before](assets/whatsnew/1.0.0-collage-before.jpg)
![after](assets/whatsnew/1.0.0-collage-after.jpg)

### Finer editing in every tool
type: feature
short: Photo looks, light and a Move tab in tools
Every photo now has a **Photo look** (Bright, Warm, Cool, Vivid, B&W or Soft) and a **Light** slider, right in the Photo sheet, and they are saved with your design. Tap a word or the logo and the bar has a new **Move** tab: arrows nudge it a little at a time (hold to keep going), **Centre** and **Middle** line it up, and Rotate lives there too. All six tabs now fit on small phones; **More** used to hide under the ✓.
![before](assets/whatsnew/1.0.0-edit-before.jpg)
![after](assets/whatsnew/1.0.0-edit-after.jpg)

### A tidier + menu
type: design
"Start from a photo" now starts exactly where the icons under it start, with the same padding all round the menu, and **Restock**, **Photo story** and **Collage** each have their own icon instead of three cameras. **Templates** is in the menu too, just above New design.
![before](assets/whatsnew/1.0.0-plus-before.jpg)
![after](assets/whatsnew/1.0.0-plus-after.jpg)

### Flavour buttons work again
type: fix
In Restock, tapping **Classic** or **Passion fruit** under Words → Flavours back in stock did nothing: a hidden error stopped it. Now each tap ticks or unticks the flavour, the pills on the story follow, and in the new Cans style the cans follow too.

### Polish everywhere
type: fix
short: Every screen polished in light and dark
Every screen was checked in light and dark mode and with Arabic names. Notes are one short line now (for example after Start fresh: "Your other story is kept on Home"), low down and out of your design's way, instead of a tall bubble over it. What's New shows **bold** words properly. The group headings in All tools and the Back arrow on the Saved page now line up with the rows under them, small links and sliders are easier to hit, and a note never covers **Add your photo**. And Studio now checks itself for the things you asked us to fix before (alignment, contrast, notes in the way, too many taps, Arabic direction, small phones), so they are caught before you see them.
![before](assets/whatsnew/1.0.0-polish-before.jpg)
![after](assets/whatsnew/1.0.0-polish-after.jpg)

## 0.9.0 · 25 Oct 2026

### Share photos straight into Studio
type: feature
On Android, once Studio is installed on your home screen, it now shows up when you tap **Share** in your gallery or camera app. Pick one photo or several, tap Share, then Studio: it opens with your photos in and asks what to make: **Restock**, **Photo story** or **Collage** (Collage uses all of them, the others the first one). Tap one and the story opens with your photo already in, ready to Save. No more opening Studio first and hunting for the photo again. Not installed yet? Studio's home page offers an **Install** button, or search for "Install". iPhones don't let websites appear in the Share list, so on an iPhone keep using the camera button or +.
![after](assets/whatsnew/0.9.0-share-after.jpg)

### + remembers what you made last
type: design
The + menu now puts a small **Last time** tag on the photo tool you used last on this phone, so a repeat restock is easy to spot. The order of the menu never changes, so your thumb still finds Restock in the same place.
![before](assets/whatsnew/0.9.0-last-before.jpg)
![after](assets/whatsnew/0.9.0-last-after.jpg)

## 0.8.0 · 25 Oct 2026

### Select several designs at once
type: feature
Tidying the Saved page used to mean one design at a time. Now tap **Select** at the top right, tick as many designs as you like (or **Select all**), and use the bar at the bottom: **Collection** puts them all in a collection (pick one or type a new name; their other collections stay), **Delete** removes them all after one question that says how many, and while you look at a collection **Take out** removes them from it. Tap ✕ or Back to stop. You can also press and hold a design and pick **Select more** to start with that one ticked.
![before](assets/whatsnew/0.8.0-select-before.jpg)
![after](assets/whatsnew/0.8.0-select-after.jpg)

### More designs in view on a computer
type: design
On a wide screen the Saved page now shows 7 designs a row instead of 6, so you see more at a glance. Phones are unchanged.

## 0.7.1 · 25 Oct 2026

### A calmer, cleaner look
type: design
short: A calmer, cleaner look with a new font
Studio has a new font for its buttons and labels, IBM Plex Sans Arabic, made for Arabic and English side by side. Titles are lighter, there are fewer bold weights, and every page uses the same spacing, so the header, chips and cards line up the same way everywhere. Design cards sit in a soft frame with the name and time together underneath. In dark mode the page, the cards and the pop-ups are different shades of dark instead of one flat black. Your designs still use the brand fonts: only Studio itself changed.
![before](assets/whatsnew/0.7.1-look-before.jpg)
![after](assets/whatsnew/0.7.1-look-after.jpg)

### Collections you can read, with a ⋯ menu
type: fix
short: Collections are easy to read, with a ⋯ menu
Picking a collection on the Saved page turned its chip blank in light mode and dark on dark in dark mode, and cut its shadow off in a hard line. The chosen collection is now clearly filled and readable in both, shadow and all. Rename collection and Delete collection moved from two underlined links into a small ⋯ menu on the chosen chip, so they only show when you need them. Delete still asks first.
![before](assets/whatsnew/0.7.1-collection-before.jpg)
![after](assets/whatsnew/0.7.1-collection-after.jpg)

### Arabic names, the right way round
type: fix
short: Arabic names read the right way round
A name that mixes Arabic and English now reads from the right everywhere. On a design card the name can take two lines and its time lines up under it on the same side, and the top of a design's menu follows the same direction. In search, a result with an Arabic name is right to left all the way across: picture, words and arrow. In the search box the magnifying glass stays at the start and the clear ✕ at the end, so they never sit on top of each other.
![before](assets/whatsnew/0.7.1-arabic-before.jpg)
![after](assets/whatsnew/0.7.1-arabic-after.jpg)

### “Your photo is in” gets out of the way
type: fix
short: The "photo is in" note gets out of the way
After you start from a photo, the note over your design stayed there and had a second Save button on it. Now it is a small note that fades after about 3 seconds; swipe it down or tap the photo to hide it sooner. Save in the bottom bar is the one Save, and it pulses softly while the note shows. Restock is still two taps: the camera button on the home page, then Save, which saves the full-quality picture and adds it to the team straight away. Change something first and Save opens the Save sheet as usual.
![before](assets/whatsnew/0.7.1-photo-before.jpg)
![after](assets/whatsnew/0.7.1-photo-after.jpg)

### A Snap button that says what it does
type: fix
The round icon at the top of the editor was Snap to guides, but nothing said so. It now shows a magnet and the word Snap, and it is tinted when it is on. When Snap is on, whatever you drag jumps onto the guide lines (the centre, the edges and the other layers).
![before](assets/whatsnew/0.7.1-snap-before.jpg)
![after](assets/whatsnew/0.7.1-snap-after.jpg)

### Matching icons in the bottom bar
type: design
The home icon looked taller than the Saved icon. Both now come from one icon set, with the same size and the same rounded lines, and the tab you are on is filled in. The bar keeps its shape.
![before](assets/whatsnew/0.7.1-bar-before.jpg)
![after](assets/whatsnew/0.7.1-bar-after.jpg)

### Friendlier when there is not much yet
type: design
short: Friendlier empty pages
An empty Saved page now says what to do and has a Make a design button. When there are only a few designs, a New design card fills the gap (it opens the + menu) and a tip shows how to copy, rename or file a design, so the page never looks bare.
![before](assets/whatsnew/0.7.1-empty-before.jpg)
![after](assets/whatsnew/0.7.1-empty-after.jpg)

## 0.7.0 · 25 Oct 2026

### Save to the team, all set up
type: feature
short: Save to the team from one small sheet
Tap Save and a small sheet opens, ready to go: the name is filled in, the collection is the one you used last time, and Save to the team is on. One more tap on Save & add to team puts the full-quality picture in your Photos and the design in Saved for the whole team. Change the name or the collection first if you like. That is two taps, collection included; before it was three, or five with a collection. Looks good · Save after starting from a photo is still one tap, and now adds it to the team too. A design you opened from Saved is only updated in the team when you switch it on, so nobody overwrites one by accident.
![before](assets/whatsnew/0.7.0-save-before.jpg)
![after](assets/whatsnew/0.7.0-save-after.jpg)

### Saved designs, easy to find
type: feature
The home page now has a Saved designs row with the team's latest designs and See all. See all, or Saved in the bottom bar, opens the new Saved page: a clean grid of pictures with quick filters for Stories, Posts, Highlights, Create and Templates, and your collections. Tap a design to open it. Press and hold one (or tap the ⋯ on its picture) to Duplicate, Rename, change Collections or Delete. Delete still asks first.
![before](assets/whatsnew/0.7.0-saved-before.jpg)
![after](assets/whatsnew/0.7.0-saved-after.jpg)

### A + button for something new
type: feature
The big Start from a photo buttons at the top of the home page made way for a round + button in the bottom corner, right where your thumb is. Tap it for Restock, Photo story or Collage from a photo, or New design for a blank design or a template. Restock from a photo is still one tap: Restock, Photo story and Collage have a camera button at the end of their row on the home page.
![before](assets/whatsnew/0.7.0-plus-before.jpg)
![after](assets/whatsnew/0.7.0-plus-after.jpg)

### The fresh look, for everyone
type: design
The fresh look is now Studio's look on every phone, and its switch is gone. It also got more polish: a soft wash of colour at the top of the home page, buttons with a little light on top, sheets that slide all the way up and land softly, chips that pop when you pick them, the preview that settles in when a tool opens, and a small greeting above the home title.
![before](assets/whatsnew/0.7.0-look-before.jpg)
![after](assets/whatsnew/0.7.0-look-after.jpg)

### Pop-ups keep the page still
type: fix
Scrolling inside All tools, a saved design's menu or any other pop-up used to scroll the page behind it too. Now the page behind stays where it was until you close the pop-up.

### The bottom bar, lined up
type: fix
The highlight in the bottom bar now takes the exact size of the tab you are on, so the icon and its label sit right in its middle. The bar has two tabs now, Home and Saved, with the + button beside it.
![before](assets/whatsnew/0.7.0-bar-before.jpg)
![after](assets/whatsnew/0.7.0-bar-after.jpg)

### A clearer What's New
type: design
This page opens with the newest version as one big card. Older versions sit in groups you open with a tap (0.1 to 0.5, then 0.6 to 0.10), and the chips at the top show only new features, fixes or design changes.
![before](assets/whatsnew/0.7.0-whatsnew-before.jpg)
![after](assets/whatsnew/0.7.0-whatsnew-after.jpg)

## 0.6.0 · 24 Oct 2026

### Search everything, right at the top
type: feature
short: Search everything from the top of Home
The search box moved from the bottom of Saved to the top of the home page, so it is the first thing you see. It now finds everything in Studio: tools, templates, saved designs and collections, unfinished stories, and settings like Install Studio or Sign in. Arabic names work with or without harakat. Before you type, it shows your last searches and shortcuts such as Restock from a photo. On a phone it opens full screen and the Back button closes it.
![before](assets/whatsnew/0.6.0-search-before.jpg)
![after](assets/whatsnew/0.6.0-search-after.jpg)

### Your tools, pinned
type: feature
short: Pin the tools you use on Home
The home page now shows only the tools you pin. Tap All tools to see every tool, and tap the star to pin or unpin one. Pins are saved on this phone, not with the team login, so everyone can set up their own home. A new phone starts with Restock. A phone that already used Studio keeps Restock, Photo story and Collage, so their Start from a photo buttons are still one tap. Restock stays one tap from the top of the home page.
![before](assets/whatsnew/0.6.0-pins-before.jpg)
![after](assets/whatsnew/0.6.0-pins-after.jpg)

### Try the fresh look (preview)
type: design
A livelier Studio, for you to try before it becomes the default. Taps press in and spring back, pages fade into each other, and cards lift off the page on soft shadows. One bold blue marks the main button on every screen. When you save, a big tick pops over your story, and phones that support it give a short buzz. It started as a preview you switched on yourself; since 0.7.0 it is the look for everyone.
![before](assets/whatsnew/0.6.0-fresh-before.jpg)
![after](assets/whatsnew/0.6.0-fresh-after.jpg)

### A clearer “Saved!” tick
type: fix
short: The tick after saving is easy to see
The tick in the green circle after you save was grey and hard to see. It is white now.
![before](assets/whatsnew/0.6.0-tick-before.jpg)
![after](assets/whatsnew/0.6.0-tick-after.jpg)

## 0.5.0 · 24 Oct 2026

### Save in one tap
type: feature
short: Save in one tap from the bottom bar
On a phone, Save in the bottom bar now makes the full-quality picture straight away, like it already did on a computer. Before, it opened a sheet and you tapped Save a second time. That is one tap instead of two for every story. The sheet then shows your picture and the Also save to the team switch: turn it on and tap Add to the team, and it goes to Saved without making a second picture.
![before](assets/whatsnew/0.5.0-save-before.jpg)
![after](assets/whatsnew/0.5.0-save-after.jpg)

### Tools in groups, most used first
type: design
short: Tools in groups, with the most used first
The home page lists tools under three small headings: Stories, Posts and covers, and Make anything. Restock, the job the team does most, moved from seventh to first, followed by Photo story and Collage. Create moved to the end because it is the free-design tool. The tools view now has two choices (list and grid) instead of three; if you had picked the small grid, you now see the grid. The line under the title is shorter too.
![before](assets/whatsnew/0.5.0-hub-before.jpg)
![after](assets/whatsnew/0.5.0-hub-after.jpg)

## 0.4.0 · 24 Oct 2026

### Combine shapes in Board
type: feature
Two new Board tools borrowed from Penpot, the open-source design app. Pick two or more shapes and tap Combine in the bar above them: Union joins them, Subtract cuts the top shape out, Intersect keeps only the overlap, Exclude removes it. The shapes stay editable (double-tap to move one), the bottom shape gives the colour, and Release gives them back.
![after](assets/whatsnew/0.4.0-combine-after.jpg)

### Components in Board
type: feature
short: Reusable pieces in Board
Make a badge, price tag or logo lock-up once, then Add a copy wherever you need it. Change the main one and every copy updates. Words you type into a copy stay that copy's own, so one badge can say different things on each slide. Detach a copy to change it freely. Find it in the Design panel, the right-click menu and More › Components.
![after](assets/whatsnew/0.4.0-components-after.jpg)

## 0.3.0 · 24 Oct 2026

### Save in one tap after Quick start
type: feature
After you start a Restock, Photo story or Collage from a photo on the home page, a bar under the story says "Your photo is in." Tap Looks good · Save and the picture saves straight away, or Change words to edit first. That is one tap instead of two (Save, then Save again). The bar goes away as soon as you start editing.
![before](assets/whatsnew/0.3.0-quicksave-before.jpg)
![after](assets/whatsnew/0.3.0-quicksave-after.jpg)

### Bigger Text place pad
type: fix
short: A bigger pad for placing words
The 9-spot pad that sets where the words sit on a Photo story is bigger on phones, so each spot is a full finger wide.
![before](assets/whatsnew/0.3.0-place-before.jpg)
![after](assets/whatsnew/0.3.0-place-after.jpg)

## 0.2.0 · 24 Oct 2026

### Highlight covers
type: feature
short: A new Highlight covers tool
A new tool for the round covers on your Instagram highlights. Make a whole set at once: each cover is an icon (24 to pick from), a word or a photo, and they all share one look so they match. Tap + to add a cover; Save gives you one picture per cover. The dashed circle shows what Instagram will crop to.
![after](assets/whatsnew/0.2.0-highlight-after.jpg)

### Bigger Done buttons
type: fix
The Done button on the Photo, Words, Style and Layers sheets is bigger and easier to hit with a thumb, and so is the colour code box.
![before](assets/whatsnew/0.2.0-taps-before.jpg)
![after](assets/whatsnew/0.2.0-taps-after.jpg)

## 0.1.0 · 24 Oct 2026

### Quick start from a photo
type: feature
Tap Restock, Photo story or Collage at the top of the home page, take or pick a photo, and the tool opens with your photo already in. One step fewer for every restock story.
![before](assets/whatsnew/0.1.0-quick-before.jpg)
![after](assets/whatsnew/0.1.0-quick-after.jpg)

### What's New
type: feature
short: What's New: a page for every update
This page. Every Studio update gets a card here, and a dot on the home page tells you when there is something new.
![after](assets/whatsnew/0.1.0-whatsnew-after.jpg)

### Easier to tap
type: fix
short: Small buttons are easier to tap
The small buttons on the home page and in Create (view switch, Experimental, back, page +, Done) are now finger-sized.
![before](assets/whatsnew/0.1.0-taps-before.jpg)
![after](assets/whatsnew/0.1.0-taps-after.jpg)
