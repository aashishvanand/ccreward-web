import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env.local manually if not in CI/production
if (!process.env.STATIC_DATA_API_KEY || !process.env.NEXT_PUBLIC_API_BASE_URL) {
    const envPath = path.join(__dirname, '../.env.local');
    if (fs.existsSync(envPath)) {
        const envConfig = fs.readFileSync(envPath, 'utf8');
        envConfig.split('\n').forEach(line => {
            const match = line.match(/^([^=]+)=(.*)$/);
            if (match) {
                const key = match[1].trim();
                const value = match[2].trim().replace(/^['"]|['"]$/g, ''); // Remove quotes if present
                if (key === 'STATIC_DATA_API_KEY') process.env.STATIC_DATA_API_KEY = value;
                if (key === 'NEXT_PUBLIC_API_BASE_URL') process.env.NEXT_PUBLIC_API_BASE_URL = value;
            }
        });
    }
}

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;
const API_BASE_URL = `${BASE_URL}/v4/static/`;
const DATA_DIR = path.join(__dirname, '../src/data');
const API_KEY = process.env.STATIC_DATA_API_KEY;

const FILES_TO_FETCH = [
    'banks_in.json',
    'banks_sg.json',
    'bankImages_in.json',
    'bankImages_sg.json',
    'cardCategories_in.json',
    'cardCategories_sg.json',
    'cardImages_in.json',
    'cardImages_sg.json',
    'cards_in.json',
    'cards_sg.json',
    'transfer_airline_in.json',
    'transfer_airline_sg.json',
    'transfer_hotel_in.json',
    'transfer_hotel_sg.json'
];

// Fetched if available; when the API doesn't serve them (yet), an empty list is written so the
// pages that import them still build and simply leave that content out.
const OPTIONAL_FILES = [
    'cardSummary_in.json',
    'cardSummary_sg.json',
];

if (!API_KEY) {
    console.warn('⚠️ STATIC_DATA_API_KEY is not set. Skipping data fetch.');
    process.exit(0);
}

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Fetch with retry on rate limits, server errors and transient network failures
const MAX_RETRIES = 3;
const fetchWithRetry = async (url, headers) => {
    for (let attempt = 0; ; attempt++) {
        let response;
        try {
            response = await fetch(url, { headers });
        } catch (error) {
            // fetch rejects on DNS/connection/reset errors: retry those too
            if (attempt >= MAX_RETRIES) throw error;
            console.log(`⚠️ Network error (${error.cause?.code || error.message}). Retrying attempt ${attempt + 1}...`);
            await new Promise(r => setTimeout(r, (attempt + 1) * 2000)); // 2s, 4s, 6s
            continue;
        }
        if (!(response.status === 429 || response.status >= 500) || attempt >= MAX_RETRIES) {
            return response;
        }
        console.log(`⚠️ HTTP ${response.status}. Retrying attempt ${attempt + 1}...`);
        await new Promise(r => setTimeout(r, (attempt + 1) * 2000)); // 2s, 4s, 6s
    }
};

const downloadFile = async (filename) => {
    const url = `${API_BASE_URL}${filename}`;
    const filePath = path.join(DATA_DIR, filename);

    try {
        const response = await fetchWithRetry(url, { 'x-api-key': API_KEY });
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        // Stream the body straight to disk
        const writer = fs.createWriteStream(filePath);

        await new Promise((resolve, reject) => {
            Readable.fromWeb(response.body).pipe(writer);
            writer.on('finish', () => {
                writer.close();
                console.log(`✅ Fetched ${filename}`);
                resolve();
            });
            writer.on('error', (err) => {
                writer.close();
                fs.unlink(filePath, () => { });
                reject(err);
            });
        });

    } catch (error) {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        throw new Error(`Failed to fetch ${filename}: ${error.message}`);
    }
};

async function fetchAll() {
    console.log('🚀 Starting static data fetch...');
    try {
        // Still fetch sequentially to be nice, but rely on retry for rate limits
        for (const file of FILES_TO_FETCH) {
            await downloadFile(file);
            // Small delay to be polite
            await new Promise(r => setTimeout(r, 500));
        }

        for (const file of OPTIONAL_FILES) {
            try {
                await downloadFile(file);
            } catch (error) {
                console.warn(`⚠️ ${error.message}; writing an empty ${file}`);
                fs.writeFileSync(path.join(DATA_DIR, file), '[]');
            }
            await new Promise(r => setTimeout(r, 500));
        }

        console.log('✨ All static data fetched successfully.');
    } catch (error) {
        console.error('❌ Error fetching static data:', error.message);
        process.exit(1);
    }
}

fetchAll();
