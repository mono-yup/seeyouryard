// Alerts to Jose about a client's design link, sent to the GHL Inbound Webhook in GHL_FAVORITE_WEBHOOK.
// Every alert has `event` and a ready-to-read `message`, so one GHL workflow can just text Jose the message.
// Events: design_favorite, design_comment (homeowner picks / stars / notes), design_opened (every open, with
// open_count; reloads within 10 minutes and Jose's own signed-in browser don't count), design_no_pick_2h, design_not_opened_24h, design_no_pick_24h
// (studio-nudges.mjs), landscaper_opened (a landscaper opened the sample link /sample/?l=<company>: `landscaper`, `open_count`; also their own job page /your-job/), landscaper_interested (they tapped "Do this for my next bid"). `phone` is the client's mobile from the studio (+1XXXXXXXXXX), blank if not entered.
import { LABEL } from "./studio-prompts.mjs";

export const money = (n) => "$" + Math.round(n).toLocaleString("en-US");
export const firstName = (job) => (job.client || "").split(" ")[0] || "Your client";

export async function sendAlert(origin, job, event, message, extra = {}) {
  const hook = String(process.env.GHL_FAVORITE_WEBHOOK || "").trim();
  if (!/^https:\/\//.test(hook)) return false;
  const fav = job.favorite;
  const r = fav && job.ranges ? job.ranges[fav.tier] : null;
  try {
    const res = await fetch(hook, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        event,
        message,
        client: job.client,
        first_name: firstName(job),
        phone: job.phone || "",
        favorite: fav ? LABEL[fav.tier] : "",
        stars: fav ? fav.stars || 0 : 0,
        comment: fav ? fav.comment || "" : "",
        range_low: r ? r[0] : null,
        range_high: r ? r[1] : null,
        range_text: r ? `${money(r[0])}–${money(r[1])}` : "",
        design_title: (job.plan && job.plan.title) || "",
        design_link: `${origin}/design/?id=${job.id}`,
        studio_link: `${origin}/studio/#job=${job.id}`,
        at: new Date().toISOString(),
        ...extra,
      }),
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch (e) {
    console.log("studio alert failed", event, e && e.message);
    return false;
  }
}
