#!/usr/bin/env node
/**
 * One-time: connect the admin dashboard's "Ad revenue" panel (GET /admin/ads) to AdSense.
 *
 * The AdSense Management API does not accept service accounts, so the API reads reports as the AdSense account owner
 * through an OAuth refresh token (read-only scope). This script runs the consent flow on this machine and stores the
 * three values in Secret Manager. It never prints the token.
 *
 * Before running (Google Cloud console, project projectx-staging-a7k2):
 *   1. APIs & Services → Library → enable "AdSense Management API".
 *   2. APIs & Services → Credentials → Create credentials → OAuth client ID → Application type "Desktop app".
 *      (If asked, set up the consent screen as "External", add the AdSense owner's Google account as a test user.)
 *
 * Run from PowerShell in the repo root (gcloud must work in that shell):
 *   $env:ADSENSE_OAUTH_CLIENT_ID = "<client id>"; $env:ADSENSE_OAUTH_CLIENT_SECRET = "<client secret>"
 *   node infra/gcp/adsense-oauth.mjs
 * Open the printed link, sign in as the Google account that owns AdSense publisher pub-2970121715798701, and allow
 * read-only access. Then attach the secrets to the API service with the command printed at the end.
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";

const PROJECT = "projectx-staging-a7k2";
const SCOPE = "https://www.googleapis.com/auth/adsense.readonly";
const clientId = (process.env.ADSENSE_OAUTH_CLIENT_ID ?? "").trim();
const clientSecret = (process.env.ADSENSE_OAUTH_CLIENT_SECRET ?? "").trim();
if (!clientId || !clientSecret) {
  console.error("Set ADSENSE_OAUTH_CLIENT_ID and ADSENSE_OAUTH_CLIENT_SECRET first (Desktop app OAuth client). See the header of this file.");
  process.exit(1);
}

const state = randomBytes(16).toString("hex");

function gcloud(args, input) {
  const r = spawnSync("gcloud", [...args, `--project=${PROJECT}`], { input, shell: true, encoding: "utf8" });
  return { ok: r.status === 0, err: (r.stderr ?? "").trim() };
}

function storeSecret(name, value) {
  const exists = gcloud(["secrets", "describe", name, "--format=value(name)"]).ok;
  const r = exists
    ? gcloud(["secrets", "versions", "add", name, "--data-file=-"], value)
    : gcloud(["secrets", "create", name, "--replication-policy=automatic", "--data-file=-"], value);
  if (!r.ok) throw new Error(`Could not store ${name}: ${r.err}`);
  console.log(`  stored ${name}${exists ? " (new version)" : ""}`);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  if (url.pathname !== "/callback") return void res.writeHead(404).end();
  const code = url.searchParams.get("code");
  if (url.searchParams.get("state") !== state || !code) {
    res.writeHead(400, { "Content-Type": "text/plain" }).end("Consent was not completed. Close this tab and run the script again.");
    return finish(1, url.searchParams.get("error") ?? "missing code or state mismatch");
  }
  try {
    const { port } = server.address();
    const r = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: `http://127.0.0.1:${port}/callback`, grant_type: "authorization_code" }),
    });
    const tok = await r.json();
    if (!r.ok || !tok.refresh_token) throw new Error(tok.error_description || tok.error || "no refresh token returned");
    // Check the token can read the account before storing it.
    const check = await fetch("https://adsense.googleapis.com/v2/accounts", { headers: { Authorization: `Bearer ${tok.access_token}` } });
    const accounts = check.ok ? ((await check.json()).accounts ?? []).map((a) => a.name) : [];
    if (!accounts.includes("accounts/pub-2970121715798701")) {
      throw new Error(`This Google account cannot read AdSense pub-2970121715798701 (it sees: ${accounts.join(", ") || "no AdSense accounts"}). Sign in as the AdSense owner.`);
    }
    res.writeHead(200, { "Content-Type": "text/plain" }).end("AdSense connected. You can close this tab and go back to the terminal.");
    console.log("Consent received; AdSense account readable. Storing secrets in Secret Manager:");
    storeSecret("adsense-oauth-client-id", clientId);
    storeSecret("adsense-oauth-client-secret", clientSecret);
    storeSecret("adsense-oauth-refresh-token", tok.refresh_token);
    console.log(`
Done. Attach them to the API (creates a new revision, same image):
  gcloud run services update projectx-api --region=asia-south1 --project=${PROJECT} --update-secrets=ADSENSE_OAUTH_CLIENT_ID=adsense-oauth-client-id:latest,ADSENSE_OAUTH_CLIENT_SECRET=adsense-oauth-client-secret:latest,ADSENSE_OAUTH_REFRESH_TOKEN=adsense-oauth-refresh-token:latest
The API's service account needs Secret Manager Secret Accessor on these secrets (it already has it if granted project-wide).`);
    finish(0);
  } catch (e) {
    res.writeHead(500, { "Content-Type": "text/plain" }).end("Something went wrong; see the terminal.");
    finish(1, e instanceof Error ? e.message : String(e));
  }
});

function finish(code, why) {
  if (why) console.error(`Failed: ${why}`);
  server.close();
  process.exitCode = code;
}

server.listen(0, "127.0.0.1", () => {
  const { port } = server.address();
  const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  auth.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `http://127.0.0.1:${port}/callback`,
    response_type: "code",
    scope: SCOPE,
    access_type: "offline",
    prompt: "consent",
    state,
  }).toString();
  console.log(`Open this link, sign in as the AdSense owner and allow read-only access:\n\n${auth}\n\nWaiting for the browser…`);
});
