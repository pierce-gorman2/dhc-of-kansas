# Mystery shop scoreboard

A private page at **dhcofkansas.com/shops** where managers see how each store did on its mystery shops. There are two shared passwords: **admin** (add, score, publish, edit, delete) and **team** (view only). The password decides which view opens.

## Adding a shop

1. Log in with the admin password and tap **Add a shop**.
2. Check the visit date and tap the store. It is now a draft that only you can see, and it saves by itself.
3. Paste the Vimeo link. Private links work too.
4. Add photos from your phone. They are shrunk, and location data is removed.
5. Answer the questions while you watch. The score updates as you go.
6. Type one win and one fix, then tap **Publish**.
7. Tap **Copy message** and paste it in the group text.

To change a published shop, open it and tap **Edit this shop**, then **Save changes**. **Unpublish** hides it from managers.

## Settings (admin only)

- **Stores:** add, rename, hide, or delete. A store with shops can be hidden but not deleted, so its history stays safe.
- **Score colors:** choose where green and yellow start.
- **Questions:** edit, reorder, add, or remove. Every shop keeps its own copy of the questions, so past scores never change.
- **Backup:** download everything.

## Changing a password

Do this on the computer that has the website folder. In Terminal, inside that folder, run one of these:

```bash
node shops/set-password.js admin
```

```bash
node shops/set-password.js team
```

Type the new password twice. You will see a dot for each character. It must be at least 8 characters. Longer is safer, and a few random words is easy to remember. The admin and team passwords must be different.

Then make it take effect: in Cloudflare, open **Workers & Pages > dhc-of-kansas > Deployments**, find the newest production deployment, and choose **Retry deployment**. When it finishes, everyone who used the old password is logged out.

If Terminal says you are not logged in to Cloudflare, run this first and approve it in your browser:

```bash
npx wrangler login
```

There is no "forgot password" link. If you forget one, just set a new one.

## Setting up Vimeo videos

Do this for each video. Vimeo moves its menus around, so names may differ a little.

**1. Limit playback to our website**

1. Open the video's settings page on Vimeo and click **Share**, then **Embed**.
2. Under "Where can this be embedded?" choose **Specific domains**.
3. Type `dhcofkansas.com` and click **+**.
4. While testing on a preview link, add that address too (it ends in `.dhc-of-kansas.pages.dev`).

**2. Hide the video from Vimeo**

Vimeo now calls this **Embed only** (it used to be "Hide from Vimeo"). It means the video plays on our site but has no page on vimeo.com.

1. In your Vimeo library, open the video and click **Share**.
2. In the dropdown under **Privacy**, choose **Embed only**.

**Which plan?** When checked in December 2026, Vimeo listed Embed only on its **Core** plan: $40 a month, or $24.50 a month paid yearly. The cheaper Creator plan did not list it. Vimeo's own pages disagree on whether the domain limit needs Core, so look for both options in your account before you pay. If a paid plan ends, Vimeo turns Embed only videos private and they stop playing here.

**If a video does not play:** check that `dhcofkansas.com` is on its allowed list, and that you pasted the whole link, including any letters after the number.

## What it costs

| Part | Free allowance | What you will likely use |
| --- | --- | --- |
| Cloudflare Pages (runs the pages) | 100,000 requests a day | A few hundred |
| Cloudflare D1 (scores) | 500 MB | Under 10 MB for years |
| Cloudflare R2 (photos) | 10 GB | About 3 MB a shop, so roughly 3,000 shops |
| Vimeo | Depends on your plan | See above |

- **Expected Cloudflare cost: $0.**
- Cloudflare may ask for a payment card to turn on R2. You are only charged above 10 GB, at about 2 cents per extra GB each month (1.5 cents until March 15, 2027).
- If the free daily requests ran out, these pages would stop until the next day. You would not be billed.

## Backups

**Settings > Backup** has two downloads:

- **Spreadsheet:** one row for each answer. Opens in Excel or Google Sheets.
- **Full backup:** everything typed in, plus stores, questions, and colors, in a file a developer can use to restore it.

Photos and videos are not in the backup. Photos stay in Cloudflare and videos stay on Vimeo, so keep your originals. Once a month is a good habit. Cloudflare can also rewind the database up to 7 days on the free plan.

## Privacy

- The server checks the login for every page, photo, and data request. Photo links do not work for logged-out people.
- The team login never receives drafts.
- These pages tell search engines to stay out.
- Ten wrong passwords in a row from one connection blocks it for 15 minutes.
- Passwords are never saved in the code. Cloudflare holds only a scrambled version.
- There is no place for the shopper's name. Please don't type it in a comment, win, or fix.
- Vimeo controls its own videos. The Vimeo steps above are what stop a video from being shared elsewhere.

## For a developer

Plain JavaScript with nothing to install or build. Cloudflare Pages Function (`functions/shops/[[path]].js`), a D1 database (`SHOPS_DB`), and an R2 bucket (`SHOPS_PHOTOS`), set in `wrangler.toml`. Preview branches use separate test storage.

Run the tests (Node 24 or newer):

```bash
node --test shops/tests/*.test.js
```

First-time setup, after `npx wrangler login`:

1. Create storage: `npx wrangler d1 create mystery-shops` and `npx wrangler r2 bucket create mystery-shops`, then the same with `-preview` on the end of each name. Put the two database IDs in `wrangler.toml`.
2. Create the tables: `npx wrangler d1 execute mystery-shops --remote --env production --file shops/schema.sql`, and the same for `mystery-shops-preview` with `--env preview`.
3. Set both passwords as shown above.
