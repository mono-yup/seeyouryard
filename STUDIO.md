# Design Studio (/studio/)

Private phone page for making a client's free design: one yard photo in, Good / Better / Best pictures out,
each with an estimated price range. Retry any picture with special instructions; every version is kept.
Send the client one link (/design/?id=...) with all three designs and the ranges ("estimates, not quotes").

## Setup (Netlify > Site configuration > Environment variables)
- `STUDIO_PASSCODE`: any passcode you pick. The page asks for it once per phone.
- `GEMINI_API_KEY`: same Google key the Sparks Digital site uses (pictures).
- `ANTHROPIC_API_KEY`: already set (plan and prices).
Set each one for **Production and Deploy Previews**, and redeploy after adding or changing any of them
(Netlify only gives new values to new builds). GEMINI_API_KEY is a Google AI Studio key (aistudio.google.com/apikey),
not the Anthropic key.

## How it works
- `netlify/functions/studio.mjs` (`/api/studio`): passcode-protected job list, create, versions; public client view by unguessable id.
- `netlify/functions/studio-work-background.mjs`: background function (up to 15 min). Claude writes the plan
  (same prompt and model as /api/quote), then Gemini draws Good from the photo, Better from Good, Best from Better
  (same rules as proposal-builder/make_previews.py, in `netlify/lib/studio-prompts.mjs`).
- Jobs, photos and pictures are stored in Netlify Blobs (store "studio").
