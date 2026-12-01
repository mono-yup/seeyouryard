# See Your Yard Reno landing page: setup

Sparks's own homeowner page. A Reno/Sparks homeowner answers 4 taps (area, what they want, budget, timing), uploads a yard photo, gets a free design by text within one business day, gets a short call, and (if they want a price) is introduced to one landscaper, who pays Sparks a commission on the closed job: 10% of the first $5,000 plus 5% above it.

Built from the pattern in `landing-pages/yard-preview/` (Flores's See Your Yard page): static HTML, GoHighLevel form embed, /thanks/ page fires the conversion. Nothing in that folder or elsewhere was changed. Not deployed.

**Deployed from GitHub repo `mono-yup/seeyouryard`** (repo root = this folder) to its own Netlify site on seeyouryardreno.com, never from sparksdigitalco.com.

## 1. Placeholders and guesses (search the folder for these)

| What | Where | Note |
| --- | --- | --- |
| Domain | Netlify | **seeyouryardreno.com** (Jose, 2026-11-30). Netlify site + GitHub repo made by Jose; Claude pushes once the repo is shared. All page links are relative, so no code change needed |
| Brand name **"See Your Yard Reno"** | every page, GHL form consent text | Chosen by Jose 2026-11-30 to match the domain |
| GHL form **Free Yard Design** `9HLCT9Ln4fXzH7gkHbMZ` | `index.html` | Built 2026-11-30 in the Sparks Digital sub-account (copied from Yard Preview). Done 2026-11-30: consent text says See Your Yard Reno, On Submit redirects to `https://seeyouryardreno.com/thanks/`, footer links go to /privacy/ and /terms/ on that domain |
| `G-PLACEHOLDER` (commented out) | `index.html`, `thanks/index.html` | Optional GA4 ID. Google Ads is set: `AW-18605053974`, conversion `AW-18605053974/0VNpCJjG0MIdEJawyqdF` fires on /thanks/ |
| Meta Pixel | not added | Add a pixel for this site (not See Your Yard's) only if you run Meta too |
| `EMAIL_PLACEHOLDER` | privacy, terms | Contact email |
| Legal name | consent text, privacy, terms | "Sparks Digital Co LLC" per the IRS CP575 (done 2026-11-30) |
| "one business day" | index, thanks | Keep only if you will hit it every time |
| "90 days" photo retention | privacy | Keep only if someone deletes on schedule |
| "Installers have openings now" | index, winter section | No discount is promised. Only add one if the landscaper agrees to it in writing |
| "licensed in Nevada, insured, good reviews" | FAQ | Only true if you actually check each landscaper |
| Hero video | `assets/` (copied from See Your Yard) | A real home with a generated "after": get the homeowner's OK before running ads |
| Privacy and Terms | `privacy/`, `terms/` | DRAFTS adapted for lead sharing. Have a person review them |

## 2. GoHighLevel form (build a new one in the Sparks Digital sub-account)

The form, contacts, texting number and workflows all live in the **Sparks Digital Co sub-account** (decided by Jose 2026-11-30), not a landscaper's. That matches the consent text, which names Sparks.

Fields, in this order:
1. Photo upload (required): "Photo of the area"
2. First name (required)
3. Mobile number (required)
4. Hidden or single-line custom fields with these keys: `yard_area`, `yard_wants`, `yard_budget`, `yard_timeline`
5. Consent checkbox (required, unchecked), label exactly the first consent paragraph on `index.html`
6. Redirect after submit: `https://seeyouryardreno.com/thanks/`

The page passes the 4 answers to the form as URL parameters named after those keys. **Test this**: GoHighLevel prefills fields from URL parameters only when the parameter name matches the field's key; I couldn't test it from here. If it doesn't fill, change the names in `KEYS` near the bottom of `index.html` to the field keys GoHighLevel shows.

## 3. Lead rules (internal, not on the page)

- Everyone gets a design. Only **$5,000+ and "this spring" or "later this year"** go on to a call and a landscaper. "Under $5,000", "not sure", or "just ideas" get the design plus a follow-up email later.
- One landscaper per lead, only after the homeowner says yes to an introduction on the call. Commission is owed on the closed job (10% of the first $5,000 + 5% above); track it through Jobber.
- Tag in GHL: `design-requested`, then `qualified` or `nurture`, then `introduced` (put the landscaper's name on the opportunity).

## 4. Consent: what can and can't be shared

- The text-message consent is to **Sparks only**. Carriers (CTIA / A2P 10DLC rules) don't allow consent to be passed to another company, and lead-sharing campaigns get rejected. Register this as Sparks's own campaign: design delivery + follow-up.
- The landscaper gets name, number, photo, design and answers, and **calls** the homeowner. They text only after the homeowner agrees to texts from them.
- The FAQ and Terms say landscapers pay Sparks a share of jobs they win. Keep that: it's the honest answer to "what's the catch?"

## 5. Google Ads (first campaign)

- Search only, Reno + Sparks + 10-mile radius. Keyword themes: "landscape design Reno", "rock landscaping Reno", "decomposed granite install Reno", "retaining wall Reno", "backyard design ideas Reno". Negatives: jobs, salary, DIY, Home Depot, Lowe's, free rock.
- Conversion: the `/thanks/` page load (after the GHL redirect).
- Budget for the test: see the plan doc (about $1,000 over 4 weeks).

## 6. Facebook posting workflow (after the Google Ads test starts)

Goal: post finished before/afters to the Sparks (or See Your Yard Reno) Facebook page, to see which designs get attention before paying for Meta ads. Sketch only; nothing is built in GHL yet.

**Consent first.** The Privacy Policy promises we never post a photo without written permission, and a house is recognizable even without the address. So posting needs its own yes:

1. Design is sent (existing step). Tag `design-sent`.
2. Wait 1 day. Text: "Glad you like it! Could we share your before/after on our Facebook page? No name or address, just the yard. Reply YES to OK it." (add this sample message to the A2P campaign)
3. If reply contains YES: tag `share-ok`, save the reply time (that is the written permission). Anything else: stop.
4. Internal task: crop out house numbers, plates and faces; add the "AI concept, not finished work" label (`make_before_after.py` already does).
5. Post through GHL Social Planner to the Facebook page, with copy by yard type (rock, DG, retaining wall) and the landing page link with `utm_source=facebook&utm_medium=organic`. Check whether your GHL plan has a workflow action for Social Planner; if not, queue posts by hand from the tagged contacts.
6. Track: likes/comments/clicks per post and form submits from `utm_source=facebook`. The 3 best posts become the first Meta ad creative (then use `utm_medium=paid_social`, which the page already flags for the Pixel).

## 7. Before running ads

- [ ] Placeholders above replaced; Privacy and Terms reviewed
- [ ] GHL form built and prefill tested; workflow: confirmation text, internal alert, task due in 1 business day
- [ ] A2P campaign approved for Sparks
- [ ] Gemini key on a paid plan (see `landing-pages/yard-preview/SETUP.md` section 5)
- [ ] Real-phone test on iPhone and Android (HEIC photo upload too)
- [ ] At least one landscaper signed up to take leads at $150

## Landscaper side: /pros/, /builder/ and /api/quote (added 2026-12-01)

- `/pros/` is the landscaper page. One goal: fill out the form to get a free builder link (first 5 clients free). Link it from the Sparks Digital Facebook page.
- VSL: Jose records a screen video of the builder. Save it as `pros/assets/vsl.mp4` and swap the hero `<img>` for the `<video>` tag noted in the HTML comment.
- `/pros/thanks/` is shown after the Begin now form and links to `/builder/`.
- Begin now signups go to GoHighLevel through the "Landscaper Builder Signup" form, tagged `landscaper-lead` and kept apart from homeowners. Build steps are in GHL-BUILD.md, section 8. Put its form ID in `pros/index.html` (`data-form-id`).
- `/api/quote` is `netlify/functions/quote.mjs`. It needs **ANTHROPIC_API_KEY** in Netlify > Site configuration > Environment variables (never in a file). The builder uses Claude Opus 5.5 and allows 40 per IP per day; 400 calls per day in total. Counters live in Netlify Blobs (`quote-limits`).
- Also set a monthly spend limit on the key in the Claude Console.
- After deploy, test: open /pros/ and submit the form (it should land on /pros/thanks/ and show up in Netlify > Forms). Then open /builder/ and build a job. If the builder says "quick rules built these", the function isn't answering: check Netlify > Functions > quote > logs.
