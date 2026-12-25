import { REGION_SLUGS } from '../config/regions.js';

/** Returns bySlug ({ in, sg, ... }), or stops the build when a country in regions.js has no data. */
export function perRegion(file, bySlug) {
  const missing = REGION_SLUGS.filter((slug) => !bySlug[slug]);
  if (missing.length > 0) {
    throw new Error(`src/core/data: import ${missing.map((slug) => `${file}_${slug}.json`).join(', ')}`);
  }
  return bySlug;
}
