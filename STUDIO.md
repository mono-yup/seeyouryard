# Design Studio (/studio/)

Private phone page for making a client's free design: one yard photo in, Good / Better / Best pictures out,
each with an estimated price range. Retry any picture with special instructions; every version is kept.
Send the client one link (/design/?id=...) with all three designs and **no prices**. The client taps their favorite to ask for its price, and can star it (1-5) and leave a note on it;
the pick shows on the client in the studio (with a Copy price text button that writes the estimated range, "estimate, not a quote") and pings GHL.

## Setup (Netlify > Site configuration > Environment variables)
- `STUDIO_PASSCODE`: any passcode you pick. The page asks for it once per phone.
- `GEMINI_API_KEY`: same Google key the Sparks Digital site uses (pictures).
- `ANTHROPIC_API_KEY`: already set (plan and prices).
- `GHL_FAVORITE_WEBHOOK` (optional): the URL from a GHL workflow with the **Inbound Webhook** trigger. Each time a client
  taps a favorite, the site posts: `client`, `first_name`, `event` (design_favorite for a new pick, design_comment when they star it or
  leave a note), `favorite` (Good/Better/Best), `changed_from`, `stars` (0-5), `comment`, `range_text`
  (e.g. $15,300–$20,700), `range_low`, `range_high`, `design_title`, `design_link`, `studio_link`, `at`. In the workflow,
  add Send Internal Notification (SMS or email to you) using those fields. Without it, picks still save and show in the studio.
  The same webhook also gets link alerts, each with a ready-to-read `message`: `design_opened` (first open of the client
  link), `design_reopened` (back after 12+ quiet hours), `design_not_opened_24h` and `design_no_pick_24h`. The 24-hour
  ones start when you tap **Copy client link** (that marks the link sent) and come from the hourly scheduled function
  `studio-nudges` (production deploy only), once each per client. "Preview it" in the studio adds `&me=1`, so your own
  opens don't count. One workflow is enough: Inbound Webhook trigger, then Internal Notification with the `message` field.
Set each one for **Production and Deploy Previews**, and redeploy after adding or changing any of them
(Netlify only gives new values to new builds). GEMINI_API_KEY is a Google AI Studio key (aistudio.google.com/apikey),
not the Anthropic key.

## How it works
- `netlify/functions/studio.mjs` (`/api/studio`): passcode-protected job list, create, versions; public client view by unguessable id.
- `netlify/functions/studio-work-background.mjs`: background function (up to 15 min). Claude LOOKS AT THE PHOTO and
  writes the plan (`netlify/lib/studio-plan.mjs`): a scene note (where the lawn, door and existing materials are),
  per option its items with this yard's look and place, whether it adds to the option before it or replaces it
  (`tierFrom`), and picture instructions. Jose's notes ("Good = DG, Better = rock...") are followed as directions.
  Then Gemini draws each option from the photo or from the option it builds on (`netlify/lib/studio-prompts.mjs`).
  Price ranges add up only for add-on options; an alternative is priced on its own.
- Jobs, photos and pictures are stored in Netlify Blobs (store "studio").

## Landscaper handoff (/handoff/?t=...)

On a client with finished pictures, the "Landscaper handoff" card makes a private link for the landscaper: the three designs, the homeowner's pick (with what they looked at first), their 1-5 stars and comment, each option's line items with estimated ranges, Jose's internal notes, and an optional "price they could offer" per option. The link uses its own 32-character token (handoff/<token> in Blobs), never the job id, so the landscaper can't open /design/ and change the homeowner's pick. Client last name and mobile only show if "Show client contact" is ticked. "New link" makes a fresh token and the old link stops working at once. Landscaper opens are counted (handoffviews/<id>) and shown on the card; Jose's Preview link adds &me=1 and isn't counted. No alerts are sent for landscaper opens.

## Report links (/reports/)

Private links for reports sent to landscapers, with the Studio passcode. Upload the finished .html on /reports/ and you get `/r/<company>-<random>`. This repo is public, so never commit a report here; pages and visits live in the Netlify Blobs store "reports". For each visit you see when, device, time on the page, seconds per section and any calculator numbers and button taps. The "Book a call" and "Learn more" links are set once on /reports/; a report marks them with `href="#book"` and `href="#learn"`. Opens send the same `landscaper_opened` alert as the sample links (`sample` is "report"), at most one per 10 quiet minutes. A browser signed in to the Studio, or `?me=1`, isn't counted. Code: `netlify/functions/reports.mjs`.

## Learning from ratings (1-10)

Under each picture in a client's page, tap 1-10 (1 = wrong, 10 = ready to send) and optionally say what's right or wrong, then Save.

- The rating, the note and the prompt that drew the picture are saved in Blobs at `ratings/<id>/<tier>-<v>`.
- Saving starts `studio-learn-background`, which shows Claude the ratings (plus the best and worst pictures) and rewrites the lessons in `learn/lessons` (older versions in `learn/history/`).
- Every new picture prompt includes those lessons (`lessonsText` in `netlify/lib/studio-prompts.mjs`). The plan list and Jose's retry notes still win over a lesson.
- The home screen shows "What the Studio has learned". A Claude session can read them with action `lessons` and hand-edit them with action `setLessons`.

### Standing picture rules and option order
- `FIT_RULES` (every picture) and `LAWN_EDGE_RULES` (when the lawn is removed) in `studio-prompts.mjs` come from Jose's ratings of the 2026-12-07 lawn replacement test: remove old lawn edging; rock gets a natural irregular edge; DG flows into existing DG with no border; rock and stone colors come from the house; porch decorations stay.
- `tierFrom` on `import`/`replan` picks which picture an option is drawn from. Default is a chain (Good from photo, Better from Good, Best from Better). When Better is a different material, not an add-on, send `tierFrom: { better: "photo", best: "good" }`.

## Landscaper Studio (/landscape/)

The same page and code as `/studio/`, for landscaper outreach (a rewrite in `netlify.toml`; the page switches on its path). Jobs have `meta.kind = "job"` and never mix with homeowner clients: separate list, ratings (`job-ratings/`) and lessons (`learn/job-lessons`).

- In: the photo of a finished job from the landscaper's website or Facebook, the company name, the city, and optional directions. Pictures made elsewhere can be added (when creating the job, or later with "Use my own picture"); whatever is missing gets drawn.
- Ideas first: Claude reads the photo (what is there, signs of how people live there, gaps), brainstorms from Jose's list of upgrades clients say yes to, and keeps 3 or 4 with a plain homeowner reason (`meta.ideas`). Nothing is drawn until Jose picks one, edits it, or writes his own on the "Upgrade ideas" card (`chooseIdea`, saved as `meta.ideas.chosen`). He can switch later: only the upgrade is redrawn. Skipped when he adds his own upgrade picture.
- The three slots: `good` = a simpler version for a smaller budget, `better` = their own photo (never redrawn), `best` = an upgrade. Both versions are drawn from their photo, so they don't depend on each other.
- Out: `/your-job/?id=...`, Sparks Digital branded, with the pictures and a bid assessment: what they built, how the simpler version could win the job on a smaller budget, what to offer a client with more to spend, what to say, and a side-by-side table. Rules and prompts are in `netlify/lib/studio-job.mjs`.
- No prices, and it never states what a job cost, earned, or whether it was won or lost, because we don't know.
- The assessment is written from the pictures, so it is rewritten when one changes. Changes Jose types keep applying until "Rewrite from scratch".
- Alerts on `GHL_FAVORITE_WEBHOOK`: `landscaper_opened` (each open, not reloads within 10 minutes) and `landscaper_interested` ("Do this for my next bid", and their note).
