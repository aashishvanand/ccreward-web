import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { bankPath, cardPath, categoryPath, collectionPath, transferPartnersPath } from '../src/core/utils/slug.js';
import { getCollections } from '../src/features/card-collections/collections.js';
import { getCardFamily } from '../src/features/card/cardFamily.js';
import { resolveCategories } from '../src/features/top-cards/resolveCategories.js';
import { REGION_SLUGS as REGIONS } from '../src/core/config/regions.js';
import { TOOL_SLUGS } from '../src/features/tools/toolSlugs.js';

const BASE_URL = 'https://ccreward.app';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT_DIR = path.join(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'src/data');
const SITEMAP_PATH = path.join(ROOT_DIR, 'public/sitemap.xml');

// Per-URL content hash + the date that content last changed. Committed to git
// so <lastmod> only moves when a page's content actually changes, not on every
// build (Google ignores lastmod values that are consistently inaccurate).
const LASTMOD_PATH = path.join(__dirname, 'sitemap-lastmod.json');

function readJson(filePath) {
    try {
        if (!fs.existsSync(filePath)) return null;
        return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (e) {
        console.error(`Error reading ${filePath}:`, e);
        return null;
    }
}

const hash = (value) =>
    crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);

// Last commit date (YYYY-MM-DD) touching any of the given source paths
function gitDate(paths) {
    try {
        const out = execFileSync('git', ['log', '-1', '--format=%cs', '--', ...paths], {
            cwd: ROOT_DIR,
            encoding: 'utf8',
        }).trim();
        return out || null;
    } catch {
        return null;
    }
}

function generateSitemap() {
    console.log('Generating sitemap...');

    const today = new Date().toISOString().split('T')[0];
    const previous = readJson(LASTMOD_PATH) || {};
    const next = {};
    const urls = [];

    // Data-driven pages: lastmod moves when the hash of their input data changes
    const addDataUrl = (urlPath, content) => {
        const contentHash = hash(content);
        const prev = previous[urlPath];
        const lastmod = prev && prev.hash === contentHash ? prev.lastmod : today;
        next[urlPath] = { hash: contentHash, lastmod };
        urls.push({ path: urlPath, lastmod });
    };

    // Source-driven pages: lastmod is the last commit touching their source
    const addSourceUrl = (urlPath, sourcePaths) => {
        urls.push({ path: urlPath, lastmod: gitDate(sourcePaths) || today });
    };

    // ===== Static pages =====
    addSourceUrl('/', ['src/app/page.jsx', 'src/app/HomeClient.jsx', 'src/features/landing', 'src/shared/constants/seo.js']);
    addSourceUrl('/faq', ['src/app/faq']);
    for (const region of REGIONS) {
        addSourceUrl(`/${region}/howto`, ['src/app/[region]/howto']);
    }
    addSourceUrl('/privacy', ['src/app/privacy']);
    addSourceUrl('/terms', ['src/app/terms']);
    addSourceUrl('/accessibility', ['src/app/accessibility']);
    addSourceUrl('/security', ['src/app/security', 'src/features/legal/components/SecurityPage.jsx']);
    addSourceUrl('/support', ['src/app/support', 'src/features/support']);
    addSourceUrl('/mcp', ['src/app/mcp', 'src/features/mcp']);
    addSourceUrl('/tools', ['src/app/tools', 'src/features/tools']);
    for (const slug of TOOL_SLUGS) {
        addSourceUrl(`/tools/${slug}`, ['src/app/tools', 'src/features/tools', 'src/shared/constants/seo.js']);
    }

    for (const region of REGIONS) {
        const cardsData = readJson(path.join(DATA_DIR, `cards_${region}.json`));
        if (!cardsData?.issuers) continue;
        const categories = resolveCategories(
            readJson(path.join(DATA_DIR, `cardCategories_${region}.json`)) || {},
            cardsData.issuers
        );

        // Every fact in the summary: shown on card pages
        const summaries = new Map((readJson(path.join(DATA_DIR, `cardSummary_${region}.json`)) || [])
            .map((s) => [`${s.bank}|${s.cardName}`, s]));
        const factsFor = (bank, card) => summaries.get(`${bank}|${card}`) ?? null;
        // Bank and category pages only compare these (COLUMNS in src/features/card/cardComparison.js)
        const comparedFactsFor = (bank, card) => {
            const facts = factsFor(bank, card);
            return facts && {
                joiningFee: facts.joiningFee,
                annualFee: facts.annualFee,
                lounge: facts.lounge,
                foreignTransactionFee: facts.foreignTransactionFee,
            };
        };

        // Card pages compare a card's other versions on those plus the segment (familyComparison).
        // null when no fact is known for any version, since the page then shows no table.
        const familyFactsFor = (bank, card, bankCards) => {
            const facts = getCardFamily(card, bankCards)?.cards.map((c) => {
                const segment = factsFor(bank, c)?.marketSegment;
                return { ...comparedFactsFor(bank, c), segment: segment && segment !== 'NA' ? segment : null };
            });
            const isKnown = (f) => [
                f.joiningFee, f.annualFee, f.lounge?.domestic, f.lounge?.international, f.foreignTransactionFee, f.segment,
            ].some((value) => value != null);
            return facts?.some(isKnown) ? facts : null;
        };

        // Region home lists banks and card counts
        addDataUrl(`/${region}`, Object.entries(cardsData.issuers).map(([bank, { cards }]) => [bank, cards.length]));

        // Top cards: only categories that exist for this region
        // with the top pick of each; "Newly Added" isn't ranked, so the page shows none for it
        addDataUrl(`/${region}/top-cards`, Object.entries(categories).map(([name, { cards }]) => [
            name,
            name === 'Newly Added' ? null : cards[0] ?? null,
        ]));
        for (const [name, category] of Object.entries(categories)) {
            addDataUrl(categoryPath(region, name), {
                cards: category.cards,
                facts: category.cards.map((c) => comparedFactsFor(c.bank, c.cardName)),
            });
        }

        // Cards that share a fact (no annual fee, ...)
        for (const { slug, cards } of getCollections([...summaries.values()])) {
            addDataUrl(collectionPath(region, slug), cards.map((c) => ({
                bank: c.bank, cardName: c.cardName, facts: comparedFactsFor(c.bank, c.cardName),
            })));
        }

        // Airline and hotel programs each bank's points reach
        addDataUrl(transferPartnersPath(region), {
            airlines: readJson(path.join(DATA_DIR, `transfer_airline_${region}.json`)),
            hotels: readJson(path.join(DATA_DIR, `transfer_hotel_${region}.json`)),
        });

        // Bank & card pages
        for (const [bank, { cards = [] }] of Object.entries(cardsData.issuers)) {
            addDataUrl(bankPath(region, bank), { cards, facts: cards.map((card) => comparedFactsFor(bank, card)) });

            for (const card of cards) {
                const topPicks = Object.values(categories).map(c => [
                    c.name,
                    c.cards.findIndex(x => x.bank === bank && x.cardName === card),
                ]);
                // Only pages that show the comparison include it, so the rest keep their hash
                const family = familyFactsFor(bank, card, cards);
                addDataUrl(cardPath(region, bank, card), {
                    cards,
                    topPicks,
                    facts: factsFor(bank, card),
                    ...(family && { family }),
                });
            }
        }
    }

    // NOTE: Intentionally excluding pages blocked by robots.txt:
    // /calculator, /my-cards, /milestones, /best-card, /spend-simulator, /transfer-calculator, /mcc-lookup, /connected-apps
    // Also excluding /howto (root) since it redirects to /in/howto

    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(({ path: urlPath, lastmod }) => `  <url>
    <loc>${BASE_URL}${urlPath}</loc>
    <lastmod>${lastmod}</lastmod>
  </url>`).join('\n')}
</urlset>
`;

    fs.writeFileSync(SITEMAP_PATH, sitemap);
    fs.writeFileSync(LASTMOD_PATH, `${JSON.stringify(next, null, 2)}\n`);
    console.log(`Sitemap generated with ${urls.length} URLs at ${SITEMAP_PATH}`);
}

generateSitemap();
