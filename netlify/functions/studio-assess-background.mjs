// Writes a client's yard assessment (lib/studio-assess.mjs) in the background (Claude can take a minute or two).
// POST /.netlify/functions/studio-assess-background  { pass, id, request?, fresh? }
// request = Jose's change to the current assessment (from the Studio), e.g. "use shade plants for the north side".
// Called by the Studio's "Write assessment" button, and by /api/studio when a client opens /design/ and their
// assessment is missing or was written for an older plan (that's how existing clients get one).
// Needs in Netlify: ANTHROPIC_API_KEY, STUDIO_PASSCODE.
import { authOk, validId } from "../lib/studio-store.mjs";
import { writeAssessment } from "../lib/studio-assess.mjs";

export default async (req) => {
  let body;
  try { body = await req.json(); } catch { return; }
  if (!authOk(body.pass) || !validId(body.id)) return;
  await writeAssessment(body.id, typeof body.request === "string" ? body.request : "", Boolean(body.fresh));
};
