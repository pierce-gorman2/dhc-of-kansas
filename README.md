# DHC of Kansas website

The site at **dhcofkansas.com**. The private mystery shop scoreboard has its own guide in [shops/README.md](shops/README.md).

**What still needs your input:** see [PLACEHOLDERS.md](PLACEHOLDERS.md). It updates itself.

## How changes work

1. Edit a file in `site/data/` (or `site/pages.mjs` for wording).
2. Build the pages. This needs [Node](https://nodejs.org) 24 or newer:

```bash
node build.mjs
```

3. Check everything:

```bash
node --test tests/*.test.mjs shops/tests/*.test.js
```

4. Commit and push everything, including `dist/` and `server/data.mjs`. Cloudflare publishes `dist/`. Pushing to `main` updates the live site; any other branch gets a private preview link.

Never edit files in `dist/` by hand. They are replaced on every build.

| Change | File |
|---|---|
| Stores, hours, phones, order and apply links | `site/data/locations.json` |
| Managers | `site/data/team.json` |
| Employee of the Month | `site/data/eom.json` |
| Partnership types and form questions | `site/data/partner-types.json` |
| Email routing, tracking IDs, response time | `site/data/site.json` |
| Page wording | `site/pages.mjs` |

### Hide the yellow [FILL IN] notes

In `site/data/site.json`, set `"show_placeholders": false`. Anything still missing is then left out of the pages, so you can go live before you have everything.

### Add a store

Copy one entry in `site/data/locations.json` and change it. Give it a new `id`, `slug` and `eom_page`. It then appears on Locations, the forms, Careers, Team, Employee of the Month, the sitemap and the search engine data.

- `status`: `open`, `coming_soon` or `future`. `opening_label` is the words on the badge.
- `partner_enabled`: `false` removes it from the forms.
- When a planned store opens, change `status` to `open` and `opening_label` to `Now Open`. Keep the `id` and `slug` the same so old links and QR codes keep working.

### Update hours

Use 24-hour times. Close at midnight is `"24:00"`.

```json
"hours": [
  { "days": ["Mon", "Tue", "Wed", "Thu"], "opens": "11:00", "closes": "22:00" },
  { "days": ["Fri", "Sat"], "opens": "11:00", "closes": "23:00" }
]
```

(That is an example, not your real hours.)

### Add an Employee of the Month

1. Put the photo in `originals/`.
2. Make web copies. The short name uses lowercase letters, numbers and dashes:

```bash
node tools/photo.mjs "originals/photo.jpg" eom-2026-12-first-last
```

3. Add an entry at the top of `site/data/eom.json` with the `location` id, `month` (like `2026-12`), `name`, `photo` (the short name) and `alt` (one sentence describing the photo). Then build.

Manager and store photos work the same way: put the short name in `photo` or `image`.

### Change who gets the emails

A request goes to the first of these that is filled in:

1. `routing.by_type` in `site.json`, for example `real_estate`
2. The store's `notify_emails` in `locations.json`
3. `routing.default` in `site.json`

Each is a list, like `["a@example.com", "b@example.com"]`. **These files are public while the GitHub repository is public**, so make the repository private before adding addresses you don't want seen.

## Connect the Google Sheet

Until this is done, the live site's forms show an error with your email address instead of taking requests nobody would see. The preview link accepts tests and says no email was sent.

1. In Google Drive, make a new Sheet named **DHC Website Leads**.
2. In the Sheet, open **Extensions > Apps Script**. Delete what is there, paste in all of `google/leads-script.gs`, and save.
3. Choose `setup` in the toolbar and click **Run**. Approve the permissions. The log at the bottom shows your secret.
4. Click **Deploy > New deployment**, choose **Web app**, set "Execute as" to **Me** and "Who has access" to **Anyone**, then **Deploy**. Copy the web app address. The script refuses anything without your secret.
5. In the website folder, run each of these and paste the matching value when asked:

```bash
npx wrangler pages secret put LEADS_WEBHOOK_URL --project-name dhc-of-kansas --env production
```

```bash
npx wrangler pages secret put LEADS_WEBHOOK_SECRET --project-name dhc-of-kansas --env production
```

6. Publish again so the change takes effect, then send yourself a test from the live form.

If you change the script later, use **Deploy > Manage deployments > Edit > New version** so the address stays the same. To email a short "we got it" note to people who write in, set `SEND_CONFIRMATION` to `true` in the script. Google limits how many emails a script can send each day, so check the limit for your account if you get a lot of requests.

**Nothing gets lost:** every request is saved in a Cloudflare database (`dhc-leads`) before it goes to Google. If Google is down, it is retried when the next request comes in. To see any that are waiting:

```bash
npx wrangler d1 execute dhc-leads --remote --env production --command "SELECT id, created_at, subject, last_error FROM leads WHERE sent = 0"
```

### Spam protection

The forms have a hidden trap and a limit of 10 requests an hour per connection. To add Cloudflare Turnstile: create a widget for `dhcofkansas.com` in Cloudflare, put its site key in `turnstile_site_key` in `site.json`, and save its secret with:

```bash
npx wrangler pages secret put TURNSTILE_SECRET --project-name dhc-of-kansas --env production
```

Do both together. With only one, the forms will not work.

## Set up tracking

1. Create a [GA4](https://analytics.google.com) property and web stream. Copy the ID that starts with `G-`.
2. Create a [Google Tag Manager](https://tagmanager.google.com) web container. Copy the ID that starts with `GTM-`.
3. In Tag Manager, open **Admin > Import Container**, choose `google/gtm-container.json`, and import it into a new workspace.
4. Open the variable **GA4 Measurement ID** and replace `G-XXXXXXXXXX` with your ID.
5. Put the GTM ID in `gtm_id` in `site.json`, build and publish. This covers every page, including Road to #1. The private scoreboard is not tracked.
6. Use **Preview** in Tag Manager to click around and watch events arrive, then **Submit**.
7. In GA4, open **Admin > Custom definitions** and add event-scoped dimensions: `location_id`, `inquiry_type`, `cta_location`, `inquiry_id`.
8. In GA4, mark these as key events: `partner_form_submit`, `contact_form_submit`, `order_online_click`, `careers_click`.
9. Add the site to [Google Search Console](https://search.google.com/search-console) and submit `https://dhcofkansas.com/sitemap.xml`.

The import file was built by hand and has not been tested in a Tag Manager account, so do step 6 before you trust the numbers.

### Events

| Event | Means |
|---|---|
| `partner_cta_click` | A Partner button was clicked |
| `location_select` | A store card was opened, or a store chosen in the form |
| `partner_type_select` | A partnership type was chosen |
| `partner_form_start` | Someone began the partner form |
| `partner_form_submit` | The request was saved |
| `partner_form_error` | The form did not go through |
| `contact_form_submit` | The contact form was saved |
| `order_online_click`, `directions_click`, `call_click` | A store page button |
| `careers_click`, `catering_click`, `fundraiser_platform_click`, `outbound_link_click` | As named |

### How a lead gets its source

Each form row uses the tags or website that brought the person in on **this visit**. If they came directly, it uses their **first visit** in the last 90 days.

## Reading your results

**The Google Sheet is your lead list.** Add a filter (**Data > Create a filter**) and use `location_name`, `inquiry_type`, `utm_source` or `status`. Move `status` from New to Contacted, Booked or Declined, and use `follow_up_notes` for yourself. You can reorder columns, but don't rename the headers.

**GA4 shows the bigger picture.** In **Explore**, make a free-form report named **Website Leads**:

| Question | Rows | Values |
|---|---|---|
| Where do visitors come from? | Session default channel group | Sessions |
| How many people finish the form? | Event name, filtered to `partner_form_start` and `partner_form_submit` | Event count |
| Which store gets leads? | `location_id`, filtered to `partner_form_submit` | Event count |
| What do people want? | `inquiry_type`, filtered to `partner_form_submit` | Event count |
| Which pages bring people in? | Landing page | Sessions |
| Careers and order clicks by store | `location_id`, filtered to those events | Event count |

Conversion rate is submits divided by starts. GA4 can take a day or two to show new data. The Sheet is right away.

## Links for flyers and posts

`/partner?location=1516&type=fundraiser` opens the form with the store and type already chosen.

- **Stores:** `1516`, `1519`, `west-wichita`, `lawrence`, `topeka`, `all`
- **Types:** `fundraiser`, `catering`, `sponsorship`, `real_estate`, `creator`, `other`

Add tags so you know what worked. Use lowercase and underscores, and spell each one the same way every time.

| Tag | Answers | Examples |
|---|---|---|
| `utm_source` | Where was it? | `flyer`, `linkedin`, `school_email` |
| `utm_medium` | What kind of thing? | `qr`, `social`, `email` |
| `utm_campaign` | What for? | `fundraiser`, `partner`, `spirit_night` |
| `utm_content` | Which store or version? | `1516`, `1519` |

- Store flyer QR code: `https://dhcofkansas.com/partner?location=1516&type=fundraiser&utm_source=flyer&utm_medium=qr&utm_campaign=fundraiser&utm_content=1516`
- LinkedIn post: `https://dhcofkansas.com/partner?utm_source=linkedin&utm_medium=social&utm_campaign=partner`
- School email: `https://dhcofkansas.com/partner?location=1519&type=fundraiser&utm_source=school_email&utm_medium=email&utm_campaign=spirit_night&utm_content=1519`

## Make www work

`www.dhcofkansas.com` has no DNS record, so it does not load. In Cloudflare:

1. **dhcofkansas.com > DNS > Add record:** type `CNAME`, name `www`, target `dhcofkansas.com`, proxied (orange cloud).
2. **Rules > Redirect Rules:** use the "Redirect from WWW to root" template with a 301, and keep the query string.

## For a developer

Static pages built by `build.mjs` with nothing to install. `functions/api/` are the form endpoints (logic in `server/leads.mjs`), and `functions/shops/` is the scoreboard. Bindings and database IDs are in `wrangler.toml`. `site/static/styles.css` is only used by the scoreboard. `originals/` holds full-size photos and is not published.
