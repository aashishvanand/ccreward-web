#!/usr/bin/env node
// Tells IndexNow search engines (Bing, Yandex, Seznam, Naver; Bing also feeds ChatGPT search,
// Copilot and DuckDuckGo) which ccreward.app URLs changed, so they recrawl in hours, not weeks.
// Google does not use IndexNow; it reads sitemap.xml.
//
//   node scripts/indexnow.mjs                    # URLs whose sitemap <lastmod> is in the last 7 days
//   node scripts/indexnow.mjs --since 2026-12-01 # URLs changed on or after a date
//   node scripts/indexnow.mjs --all              # every URL in the sitemap
//   node scripts/indexnow.mjs --dry-run          # list what would be sent
//
// Runs after `npm run deploy:prod`, reading the sitemap that build wrote. Re-sending a URL
// that did not change is harmless, so the 7-day window covers deploys a few days apart.
// Never fails the deploy: errors are reported and the script exits 0.
//
// The key is public by design: search engines verify it at https://ccreward.app/<key>.txt.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HOST = 'ccreward.app';
const KEY = '5c58246b6696999e436feb8709675b54';
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const BATCH = 10000; // protocol limit per request
const DEFAULT_DAYS = 7;
const TIMEOUT_MS = 20000; // per request, so a slow endpoint can't hold up the deploy

// Always sent: their metadata comes from page source as well as data, and the sitemap
// dates for /in and /sg only follow the card data
const ALWAYS = ['/', '/in', '/sg', '/tools', '/llms.txt'];

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITEMAP = path.join(__dirname, '../public/sitemap.xml');

function parseArgs(argv) {
    const opts = { all: false, dryRun: false, since: null };
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === '--all') opts.all = true;
        else if (argv[i] === '--dry-run') opts.dryRun = true;
        else if (argv[i] === '--since') opts.since = argv[++i];
    }
    if (!opts.since) {
        opts.since = new Date(Date.now() - DEFAULT_DAYS * 864e5).toISOString().slice(0, 10);
    }
    return opts;
}

async function main() {
    const opts = parseArgs(process.argv.slice(2));
    const xml = fs.readFileSync(SITEMAP, 'utf8');
    const entries = [...xml.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)]
        .map(([, loc, lastmod]) => ({ loc, lastmod }));

    const urls = [...new Set([
        ...ALWAYS.map((p) => `https://${HOST}${p}`),
        ...entries.filter(({ lastmod }) => opts.all || lastmod >= opts.since).map(({ loc }) => loc),
    ])];

    console.log(`IndexNow: ${urls.length} URL(s) ${opts.all ? '(all)' : `changed since ${opts.since}`}`);
    if (opts.dryRun) {
        urls.forEach((u) => console.log(`  ${u}`));
        return;
    }

    for (let i = 0; i < urls.length; i += BATCH) {
        const urlList = urls.slice(i, i + BATCH);
        try {
            const res = await fetch(ENDPOINT, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json; charset=utf-8' },
                body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList }),
                signal: AbortSignal.timeout(TIMEOUT_MS),
            });
            // 200 = accepted, 202 = accepted and key verification pending
            if (res.ok) console.log(`✅ IndexNow accepted ${urlList.length} URL(s) (HTTP ${res.status})`);
            else console.warn(`⚠️  IndexNow HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
        } catch (err) {
            console.warn(`⚠️  IndexNow request failed: ${err.message}`);
        }
    }
}

// Never fail the deploy, whatever goes wrong (missing sitemap, network, ...)
main().catch((err) => {
    console.warn(`⚠️  IndexNow skipped: ${err.message}`);
    process.exit(0);
});
