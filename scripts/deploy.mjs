// THE ONE WAY THIS PROJECT DEPLOYS (11/12/2026): the local smoke test, the Pages deploy, then the live website door is
// asked as a crawler would (stored never: a crawler's event is answered "ignored" before the database), on the new
// deployment and on the production address. A deploy that breaks the tracker's door fails here, loudly, at once,
// instead of the website's events going nowhere until somebody notices. Run: npm run deploy
import { execSync } from "node:child_process";

const PROD = "https://marketing-dashboard-1d0.pages.dev";
const run = (cmd) => execSync(cmd, { stdio: ["ignore", "pipe", "inherit"] }).toString();

run("node ./scripts/smoke-test.mjs");
const out = run("npx wrangler pages deploy public --project-name marketing-dashboard --branch main");
process.stdout.write(out);
const fresh = /https:\/\/[0-9a-f]{8}\.marketing-dashboard-1d0\.pages\.dev/.exec(out)?.[0];

async function door(base) {
  for (let i = 0; i < 6; i++) {
    try {
      const r = await fetch(`${base}/api/website/event`, {
        method: "POST",
        headers: { Origin: "https://fensterglazing.com", "User-Agent": "Googlebot/2.1 (deploy check)", "content-type": "application/json" },
        body: JSON.stringify({ event: "page_view", journey_id: "FG2-DEPLOYCHECK" }),
      });
      const body = await r.json().catch(() => null);
      if (r.ok && body?.ignored === "automated") return true;
      console.error(`${base}: ${r.status} ${JSON.stringify(body)}`);
    } catch (e) {
      console.error(`${base}: ${e.message}`);
    }
    await new Promise((s) => setTimeout(s, 5000));
  }
  return false;
}

const bad = [];
for (const base of [fresh, PROD].filter(Boolean)) if (!(await door(base))) bad.push(base);
if (bad.length) {
  console.error(`DEPLOY CHECK FAILED: the website event door does not answer on ${bad.join(", ")}.`);
  console.error("Roll back now: Cloudflare dashboard -> Pages -> marketing-dashboard -> Deployments -> the one before -> Rollback.");
  process.exit(1);
}
console.log("deploy check: the website event door answers on the new deployment and on production");
