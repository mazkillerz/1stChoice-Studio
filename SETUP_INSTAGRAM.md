# Connect Instagram to Studio's Goals

When this is done, Goals fills in by itself every day: how many posts, stories and reels went out, and reach, likes,
saves, comments and followers, with this month next to last month. Until then, Goals works as today with numbers you type.

It is free (Meta's Instagram API costs nothing). It takes about 20 minutes, once.
Meta renames buttons often: if a name below is a little different on your screen, pick the closest one.

---

## Before you start (check once)

1. **@1stchoice.om is a Professional account** (Business or Creator).
   Instagram app → your profile → ☰ → *Settings and activity* → *Account type and tools*.
2. **It is linked to the 1st Choice Facebook Page.**
   Facebook → the Page → *Settings* → *Linked accounts* → Instagram should show @1stchoice.om.
   (Or Meta Business Suite → *Settings* → *Instagram accounts*.)
3. **You are an admin of that Facebook Page** (full control).

## Part A: Meta developer account

4. Open **developers.facebook.com** on a computer, log in with your own Facebook account, tap **Get started** and follow
   the steps (confirm your phone number and email).

   **If Meta makes you wait ("security check", "try again later"):** that is normal for a new developer account.
   - Wait the time it shows (often 24 to 72 hours). Trying again and again can make the wait longer.
   - Meanwhile: switch on two-factor login in Facebook (*Settings* → *Accounts Center* → *Password and security*),
     make sure your phone number is confirmed, and answer any "Was this you?" message in the Facebook app.
   - Then come back on the same computer and the same internet and try once.

## Part B: Make the app

5. developers.facebook.com → **My Apps** → **Create app**.
   - Name: `Studio Insights` (any name is fine). Contact email: yours.
   - Use case: pick **Other**, then app type **Business**.
     (If Meta shows the newer menu instead, choose the use case that mentions *Instagram* and *Facebook Login*,
     not the one that says *Instagram Login*.)
   - Business portfolio: choose 1st Choice's if asked, or "I don't want to connect a business portfolio yet".
6. In the new app's dashboard, add the product **Instagram** → **API setup with Facebook login**
   (older dashboards call it **Instagram Graph API**). Also add **Facebook Login for Business** if it asks.
7. **You are already the app's admin**, so you can use it with your own account right away.
   Leave the app in **Development** mode. No App Review is needed for your own account.
   (Partners who will never press Connect don't need to be added.)
8. App dashboard → **App settings** → **Basic**: you will see the **App ID** and the **App secret** (tap *Show*).
   Keep this page open: Claude needs both in Part D. Never post the App secret in a chat or a group.

## Part C: Make the token and paste it in Studio

9. Open **developers.facebook.com/tools/explorer** (Graph API Explorer).
   - **Meta App**: pick `Studio Insights`.
   - **User or Page**: *Get User Access Token*.
   - **Permissions**: add all of these:
     `instagram_basic`, `instagram_manage_insights`, `pages_show_list`, `pages_read_engagement`,
     and `business_management` (needed when the Page belongs to a Business portfolio; it doesn't hurt otherwise).
10. Tap **Generate Access Token**. A Facebook window opens: choose **the 1st Choice Page** and **@1stchoice.om**,
    and allow everything it asks.
11. Copy the long token from the **Access Token** box (tap the copy icon).
12. In Studio: **Plan → Goals** (you must have *I'm the owner* switched on in Settings) → card **Get these from Instagram**
    → **Connect** → paste the token → **Connect**.
    It takes up to a minute: Studio swaps it for a long-lasting one, finds @1stchoice.om and reads the last 3 months.
    The token is kept only on Studio's server, never on the phone.

That's it. Goals shows **From Instagram · updated …** at the top, and a **Sync now** button.

## Part D: What Claude does with you once (before step 12)

Claude sets these up in Supabase with you (you only need to give the App ID and App secret from step 8):
- Supabase → **Edge Functions** → **Secrets**: `META_APP_ID`, `META_APP_SECRET`, and `CRON_SECRET` (a random password
  Claude makes; it lets the daily schedule call the function).
- Deploys the function `instagram-sync` and switches on the daily schedule
  (everything every morning, stories four times a day, because stories disappear after 24 hours).

## Good to know

- **Numbers you type still win:** if you type a number in Goals, it stays until the next Instagram update.
- **About every 60 to 90 days** Meta may ask for a fresh login. Goals tells you (only the owner sees it):
  "The Instagram connection ends in N days" → **Connect again** → repeat steps 9 to 12.
  (Studio already renews the token by itself; this only happens when Meta wants you to log in again.)
- **If Connect says something is missing**, it names it in plain words, e.g. a permission not ticked in step 9,
  or the Page not chosen in step 10. Make a new token with that fixed and paste it again.
- **Story numbers** (reach, replies, taps forward and exits) are read every 6 hours, because Instagram deletes them after 24 hours.
  Stories posted before the connection have no numbers, only the count.
