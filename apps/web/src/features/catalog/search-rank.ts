/**
 * Search relevance scoring (Phase 5) — the in-memory mirror of the
 * Postgres pg_trgm ranking used by the Prisma catalog adapter.
 *
 * Both adapters answer a text query the same way:
 *   - a literal substring hit always counts (title > description >
 *     vendor shop name);
 *   - otherwise a trigram-similarity hit counts when it is close
 *     enough, which is what makes search typo-tolerant
 *     ("عسل طبعی" still finds "عسل طبیعی").
 *
 * The score is only an ordering signal: with an explicit user sort
 * (cheapest, priciest, bestselling) the sort wins and the score is
 * just a filter. Pure functions — unit-tested without a database.
 */

/** Minimum trigram similarity for a fuzzy hit (mirrors pg_trgm's default 0.3, slightly looser for short Persian words). */
export const FUZZY_THRESHOLD = 0.25;

function trigrams(input: string): Set<string> {
  const padded = `  ${input.trim().toLowerCase()} `;
  const grams = new Set<string>();
  for (let i = 0; i + 3 <= padded.length; i++) grams.add(padded.slice(i, i + 3));
  return grams;
}

/** Dice coefficient over character trigrams — the same family of measure pg_trgm's similarity() computes. */
export function trigramSimilarity(a: string, b: string): number {
  const ga = trigrams(a);
  const gb = trigrams(b);
  if (ga.size === 0 || gb.size === 0) return 0;
  let shared = 0;
  for (const gram of ga) if (gb.has(gram)) shared++;
  return (2 * shared) / (ga.size + gb.size);
}

export interface SearchableText {
  title: string;
  description: string;
  shopName: string;
}

/**
 * Relevance score in [0, 1]; 0 means "not a match at all".
 * Substring hits dominate fuzzy ones so an exact phrase never
 * ranks below a near-miss.
 */
export function scoreSearchMatch(query: string, text: SearchableText): number {
  const q = query.trim().toLowerCase();
  if (!q) return 0;
  const title = text.title.toLowerCase();
  const description = text.description.toLowerCase();
  const shop = text.shopName.toLowerCase();

  if (title.includes(q)) return title.startsWith(q) ? 1 : 0.95;
  if (shop.includes(q)) return 0.85;
  if (description.includes(q)) return 0.75;

  // Fuzzy path, word by word: a multi-word query still matches when
  // one word is mistyped, because each query word is compared with
  // the best-matching word of the field instead of the whole string.
  const words = q.split(/\s+/).filter(Boolean);
  const fieldScore = (field: string): number => {
    const fieldWords = field.split(/\s+/).filter(Boolean);
    if (fieldWords.length === 0) return 0;
    let sum = 0;
    for (const word of words) {
      let best = trigramSimilarity(field, word);
      for (const fw of fieldWords) best = Math.max(best, trigramSimilarity(fw, word));
      sum += best;
    }
    return sum / words.length;
  };

  const fuzzy = Math.max(
    fieldScore(title),
    fieldScore(shop) * 0.9,
    fieldScore(`${title} ${description}`) * 0.8,
  );
  return fuzzy >= FUZZY_THRESHOLD ? fuzzy * 0.7 : 0;
}
