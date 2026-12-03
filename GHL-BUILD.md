# GoHighLevel build: See Your Yard Reno (Sparks Digital sub-account)

Click-by-click steps. Menu names are GoHighLevel's as of late 2026; if a label differs slightly, the same item is nearby. Build everything in the **Sparks Digital Co** sub-account. Leave every workflow in **Draft** until the real-phone test (SETUP.md section 7).

**Status 2026-11-30:** built in Sparks Digital Company: 4 custom fields, form `9HLCT9Ln4fXzH7gkHbMZ`, pipeline Free Design Leads (8 stages), tags design-requested, qualified, nurture, design-sent, share-ok, introduced, and workflows RYD 1, RYD 2, RYD 3, all **Draft** with 0 errors. RYD 1 uses GHL's older Create/Update Opportunity action (works, marked for future deprecation).

## 1. Custom fields (Settings > Custom Fields > Add Field)

Create 4 fields, type **Single Line**, in a folder "Yard Design":

| Name | Key it gets (check it) |
| --- | --- |
| Yard Area | `yard_area` |
| Yard Wants | `yard_wants` |
| Yard Budget | `yard_budget` |
| Yard Timeline | `yard_timeline` |

Added later in the "Additional Info" folder (Single Line, each on the form as a Hidden field with the same Query Key; Yard Likes and Yard Dislikes added 2026-12-03):

| Name | Key | What it holds |
| --- | --- | --- |
| Yard Style | `yard_style` | dream-yard chips (step 2) |
| Yard Notes | `yard_notes` | their own words (step 2) |
| Yard Likes | `yard_likes` | looks they tapped Like on (step 3), e.g. `Modern desert, Cottage flowers` |
| Yard Dislikes | `yard_dislikes` | looks they tapped No on (step 3) |

The 6 looks are Modern desert, Mountain natural, Clean and simple, Cottage flowers, Green and lush, Outdoor living. The Design Studio (/studio/) has the same 6 as tap chips (once = likes, twice = doesn't like), so copy them over when making the design.

If GoHighLevel shows the key as `contact.yard_area`, the part after the dot is what matters.

## 2. Pipeline (Opportunities > Pipelines > Create)

Name: **Free Design Leads**. Stages: Requested, Design sent, Called, Introduced, Quoted, Won (commission due), Lost, Nurture.

This is where commission is tracked: every Won card needs the job total and the landscaper.

## 3. The form (Sites > Forms > Builder > + Add Form > Start from scratch)

Name: **Free Yard Design**. Add, in order:

1. **File Upload**: label "Photo of the area", required, allow JPG/PNG/HEIC if offered, max 1 file.
2. **First Name**: required.
3. **Phone**: label "Mobile number", required.
4. **Yard Area, Yard Wants, Yard Budget, Yard Timeline** (from Custom Fields in the left panel). For each: open the field settings, tick **Hidden**, and under Advanced set **Query Key** to the key (`yard_area` and so on). This is what lets the landing page pass the 4 answers in.
5. **Checkbox / SMS consent**: required, unchecked by default, label exactly:
   > By submitting, you agree to receive text messages and calls from Sparks Digital Co (See Your Yard Reno) at the mobile number you enter, including your design and follow-up about your project. Consent is not a condition of any purchase. Message frequency varies. Message and data rates may apply. Reply STOP to opt out or HELP for help.
6. **Submit button**: text "Send my photo", color #E0B22E, text color #1F2C35.
7. Footer text under the button: links to `<live-site>/privacy/` and `<live-site>/terms/`.

**Form settings (gear icon):** On submit > **Open URL** > `https://<live-site>/thanks/`. Turn off "Allow duplicate" only if you want one request per number.

**Save > Integrate:** copy the form ID (the code after `/widget/form/`). Paste it into `index.html` in place of `FORM_ID_PLACEHOLDER`, or send it to Claude.

**Test the prefill:** open `https://api.leadconnectorhq.com/widget/form/<FORM_ID>?yard_area=Backyard&yard_budget=%245%2C000%20to%20%2415%2C000` and submit a test. The contact should show those values. If not, the Query Keys don't match.

## 4. Workflow A: new request (Automation > Workflows > Create Workflow > Start from scratch)

Name: **RYD 1 - New design request**.

- **Trigger:** Form Submitted, filter Form is "Free Yard Design".
- **Add Tag:** `design-requested`
- **Create/Update Opportunity:** pipeline Free Design Leads, stage Requested, name `{{contact.first_name}} - {{contact.yard_area}}`
- **Send SMS:** "Got your photo, {{contact.first_name}}. We're making your yard design and will text it within one business day. Reply STOP to opt out."
- **Internal Notification (SMS or email to Jose):** "New free design: {{contact.first_name}}, {{contact.yard_budget}}, {{contact.yard_timeline}}. Photo in the contact."
- **Add Task:** "Make and send design", assigned to Jose, due in 1 business day.
- **If/Else:** Branch "Qualified" when Yard Budget is any of `$5,000 to $15,000`, `$15,000 to $40,000`, `Over $40,000` **and** Yard Timeline is not `Just getting ideas`.
  - Qualified: **Add Tag** `qualified`
  - None: **Add Tag** `nurture`

## 5. Workflow B: design sent

You send the design by hand from the conversation (attach the before/after), then add tag `design-sent` to the contact.

Name: **RYD 2 - Design sent**.

- **Trigger:** Contact Tag added, tag `design-sent`.
- **Update Opportunity:** stage Design sent.
- **If/Else:** has tag `qualified`
  - Yes: **Add Task** "Call about the design: what to change, want a price?", due in 1 business day.
  - No: **Update Opportunity** stage Nurture.
- **Wait:** 1 day.
- **Send SMS (share ask):** "Hope you like your design, {{contact.first_name}}! Could we share your before/after on our Facebook page? No name or address, just the yard. Reply YES if that's OK."
- **Wait:** for Contact Reply, timeout 3 days.
- **If/Else:** reply contains `YES` (case-insensitive)
  - Yes: **Add Tag** `share-ok`; **Add Note** "Share permission by text {{right_now.date}}"; **Add Task** "Prep Facebook post: crop house numbers, plates, faces".
  - No: end.

Add the share-ask text to the A2P campaign's sample messages before publishing.

## 6. Workflow C: introduction to a landscaper

Name: **RYD 3 - Introduced**.

- **Trigger:** Contact Tag added, tag `introduced`.
- **Update Opportunity:** stage Introduced, add the landscaper's name to the opportunity.
- **Internal Notification (email to Jose):** name, phone, area, wants, budget, timeline. Jose forwards it to the landscaper with the photo and design (swap in the landscaper's email once there is one). Do not add the landscaper as a texting sender: consent is to Sparks only. They call.
- **Wait:** 7 days, then **Add Task** "Check with landscaper: quoted?".

When the landscaper's quote is approved in Jobber, move the card to Won with the job total. Commission is 10% of the first $5,000 + 5% above.

## 7. Facebook posts

From the `share-ok` contacts, post through **Marketing > Social Planner** to the Facebook page, linking to the landing page with `?utm_source=facebook&utm_medium=organic`. If your plan has a workflow action for Social Planner, it can go at the end of Workflow B's Yes branch; otherwise post by hand.

## 8. Landscaper signups for the Proposal Builder (`/pros/`)

Landscapers who want a free builder link sign up on `seeyouryardreno.com/pros/`. They go in the same sub-account, but are kept apart from homeowners by their own form, tag and pipeline.

**Custom fields:** add **Business Name** (single line; skip it if you use the standard Company Name field) and **Quote Tool** (radio: `Jobber`, `Other software`, `Paper or text`).

**Form:** Sites > Forms > + Add Form > Start from scratch. Name it **Landscaper Builder Signup**. Add these fields, in order:
1. **Full Name**: required.
2. **Business Name** (or Company Name): required.
3. **Phone**: label "Mobile phone", required.
4. **Email**: required.
5. **Quote Tool**: label "How do you quote today?", optional.
6. **Checkbox (SMS consent)**: optional and unchecked. Label: "Text me about my account and setup call from Sparks Digital Co. Consent is not a condition of purchase. Message frequency varies. Message and data rates may apply. Reply STOP to opt out or HELP for help."
7. **Submit button**: "Send me my free link". Use color #FF6831 with white text.

**Form settings (gear):** On submit > **Open URL** > `https://seeyouryardreno.com/pros/thanks/`. The builder link is on that page.

**Save > Integrate:** copy the form ID (the code after `/widget/form/`). Paste it into `pros/index.html` (set: `EtCfayj5i3ewXH6WG6L8`).

**Pipeline:** create **Builder Pros** with these stages: New signup, Setup call booked, Rates loaded, Sending proposals, Bought pack.

**Workflow PRO 1: new landscaper.**
- **Trigger:** Form Submitted, with the filter Form is "Landscaper Builder Signup".
- **Add Tag:** `landscaper-lead`.
- **Create Opportunity:** pipeline Builder Pros, stage New signup, named `{{contact.company_name}} - {{contact.name}}`.
- **Internal Notification** (SMS or email to Jose): "New landscaper: {{contact.name}}, {{contact.company_name}}, {{contact.phone}}. Quotes with {{contact.quote_tool}}. Call within 1 business day."
- **Add Task:** "Setup call: load rates", assigned to Jose, due in 1 business day.
- **Optional, only if the consent box is checked:** Send SMS: "Thanks {{contact.first_name}}, your builder is at seeyouryardreno.com/builder/. Jose will call you to load your rates. Reply STOP to opt out."

Make sure homeowner workflows RYD 1 to 3 only fire for the "Free Yard Design" form, so landscapers never get homeowner texts. Keep PRO 1 in Draft until you've submitted one test from your own phone.
