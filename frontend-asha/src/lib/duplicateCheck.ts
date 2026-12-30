/**
 * Client-side duplicate patient detection (Devanagari -> Latin transliteration + Levenshtein + village + age +-1).
 * Warns the ASHA worker; never blocks registration.
 */
const DEV_MAP: Record<string, string> = {
  अ: 'a', आ: 'a', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au',
  'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', '्': '', 'ं': 'n',
  क: 'k', ख: 'kh', ग: 'g', घ: 'gh', च: 'ch', छ: 'ch', ज: 'j', झ: 'jh', ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n',
  त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n', प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', ळ: 'l',
  व: 'v', श: 'sh', ष: 'sh', स: 's', ह: 'h',
};

export function normalizeName(raw: string): string {
  let out = '';
  for (const ch of raw || '') {
    out += DEV_MAP[ch] ?? ch;
  }
  return out.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
}

export function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

export function nameSimilarity(a: string, b: string): number {
  const na = normalizeName(a);
  const nb = normalizeName(b);
  if (!na || !nb) return 0;
  return 1 - levenshtein(na, nb) / Math.max(na.length, nb.length);
}

export interface DuplicateCandidate {
  id: string;
  name: string;
  village: string;
  age: number;
}

export function findPossibleDuplicates<T extends DuplicateCandidate>(
  query: { name: string; village: string; age: number },
  pool: T[]
): Array<T & { similarity: number }> {
  return pool
    .filter((p) => p.village.toLowerCase() === query.village.toLowerCase() && Math.abs(p.age - query.age) <= 1)
    .map((p) => ({ ...p, similarity: Number(nameSimilarity(query.name, p.name).toFixed(2)) }))
    .filter((p) => p.similarity >= 0.65)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 5);
}
