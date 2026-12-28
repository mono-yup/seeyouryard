// Hourly: for each client link Jose marked sent (sent/<id>, set by "Copy client link" in the studio), alert him once when
//  - nothing was picked 2 hours after it was sent (design_no_pick_2h: GHL texts the client, Jose gets "call them"), or
//  - the link hasn't been opened 24 hours after it was sent (design_not_opened_24h), or
//  - it was opened but no favorite was picked 24 hours after the first open (design_no_pick_24h).
// Each alert is sent once (alerts/<id>). Links sent more than 7 days ago are skipped.
// Runs only on the published production deploy (Netlify scheduled function).
import { store, getJson, setJson } from "../lib/studio-store.mjs";
import { ranges } from "../lib/studio-prompts.mjs";
import { sendAlert, firstName } from "../lib/studio-alerts.mjs";

const H = 36e5;

export default async () => {
  const origin = String(process.env.URL || "https://seeyouryardreno.com").replace(/\/$/, "");
  const now = Date.now();
  const { blobs } = await store().list({ prefix: "sent/" });
  let sentCount = 0;
  for (const b of blobs) {
    const id = b.key.slice(5);
    const sent = await getJson(b.key);
    if (!sent || now - Date.parse(sent.at) > 7 * 24 * H) continue;
    const done = (await getJson(`alerts/${id}`)) || {};
    if (done.twoHour && done.notOpened && done.noPick) continue;
    const [meta, views, favorite] = await Promise.all([getJson(`meta/${id}`), getJson(`views/${id}`), getJson(`choice/${id}`)]);
    if (!meta || meta.sample || meta.kind === "job") continue; // landscaper pages have their own open alerts
    const job = { ...meta, favorite, ranges: meta.plan ? ranges(meta.plan.tiers, meta.tierFrom) : null };
    const first = firstName(job);
    let event = null, key = null, msg = "";
    if (!favorite && !done.twoHour && now - Date.parse(sent.at) >= 2 * H && now - Date.parse(sent.at) < 24 * H) {
      event = "design_no_pick_2h"; key = "twoHour";
      msg = `${first} hasn't picked a design 2 hours after you sent it (${views ? `opened ${views.count}x` : "not opened yet"}). Call them${meta.phone ? `: ${meta.phone}` : ""}.`;
    } else if (!views && !done.notOpened && now - Date.parse(sent.at) >= 24 * H) {
      event = "design_not_opened_24h"; key = "notOpened";
      msg = `${first} hasn't opened their yard designs in 24 hours. Send a quick follow-up text.`;
    } else if (views && !favorite && !done.noPick && now - Date.parse(views.first) >= 24 * H) {
      event = "design_no_pick_24h"; key = "noPick";
      msg = `${first} opened their yard designs ${views.count > 1 ? `${views.count} times ` : ""}but hasn't picked one in 24 hours. Give them a call.`;
    }
    if (!event) continue;
    if (await sendAlert(origin, job, event, msg)) {
      await setJson(`alerts/${id}`, { ...done, [key]: new Date().toISOString() });
      sentCount++;
    }
  }
  console.log(`studio-nudges: checked ${blobs.length} sent links, sent ${sentCount} alerts`);
};

export const config = { schedule: "@hourly" };
