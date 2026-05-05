// Bengali/English fuzzy name matching utilities.
// - Strips honorifics & common prefix/suffix words
// - Normalises spaces, Unicode (NFC), and Bengali/Arabic digits
// - Token-based partial matching with Levenshtein tolerance
// - Returns a score so callers can sort best matches first

const HONORIFICS = [
  "মো", "মোঃ", "মো:", "মোহাম্মদ", "মুহাম্মদ", "মুহম্মদ",
  "মোসাঃ", "মোসাম্মৎ", "মোসাম্মাত", "মুসাম্মৎ", "মুসাম্মাত",
  "মিসেস", "মিসঃ", "মিস্টার", "জনাব", "জনাবা",
  "মিয়া", "মিঞা", "মিআ",
  "শেখ", "সৈয়দ", "সরদার", "সরকার", "তালুকদার", "ভূঁইয়া", "ভূঁঞা", "চৌধুরী", "মন্ডল", "মণ্ডল",
  "আহম্মদ", "আহমেদ", "আহমদ", "আহাম্মদ",
  "ইসলাম", "হোসেন", "হোসাইন", "হুসাইন",
  "উদ্দিন", "উদ্দীন",
  "খাতুন", "বেগম", "বিবি", "নেছা", "নিসা", "আক্তার", "আকতার",
  "মাষ্টার", "মাস্টার", "ডাঃ", "ডা.", "এড.", "এডভোকেট",
  "mr", "mrs", "ms", "md", "mohammad", "muhammad",
];

const HONORIFIC_SET = new Set(HONORIFICS.map((h) => normalizeWord(h)));

// Convert Bengali/Arabic digits to ASCII.
function normalizeDigits(s: string): string {
  return s
    .replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

export function normalizeText(s: string): string {
  if (!s) return "";
  return normalizeDigits(s)
    .normalize("NFC")
    .replace(/[।,.()[\]{}'" `~!@#$%^&*-_=+/\\|<>?:;]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function normalizeWord(w: string): string {
  return normalizeText(w).replace(/[ঃ:.\s]/g, "");
}

export function tokenize(s: string): string[] {
  const norm = normalizeText(s);
  if (!norm) return [];
  return norm
    .split(" ")
    .map((w) => w.replace(/[ঃ:.]/g, ""))
    .filter(Boolean);
}

export function stripHonorifics(tokens: string[]): string[] {
  return tokens.filter((t) => !HONORIFIC_SET.has(t));
}

// Damerau-light Levenshtein, capped early to keep it cheap.
export function editDistance(a: string, b: string, max = 2): number {
  if (a === b) return 0;
  const al = a.length;
  const bl = b.length;
  if (Math.abs(al - bl) > max) return max + 1;
  if (al === 0) return bl;
  if (bl === 0) return al;
  let prev = new Array(bl + 1);
  let curr = new Array(bl + 1);
  for (let j = 0; j <= bl; j++) prev[j] = j;
  for (let i = 1; i <= al; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= bl; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > max) return max + 1;
    [prev, curr] = [curr, prev];
  }
  return prev[bl];
}

// Score how well a query name matches a candidate name.
// Higher is better. 0 means "no match".
export function scoreName(query: string, candidate: string): number {
  const qTokensRaw = tokenize(query);
  const cTokensRaw = tokenize(candidate);
  if (qTokensRaw.length === 0) return 1; // empty query = no constraint
  if (cTokensRaw.length === 0) return 0;

  const qTokens = stripHonorifics(qTokensRaw);
  const cTokens = stripHonorifics(cTokensRaw);
  const effectiveQ = qTokens.length ? qTokens : qTokensRaw;
  const effectiveC = cTokens.length ? cTokens : cTokensRaw;

  // Whole-string fast path
  const qJoined = effectiveQ.join("");
  const cJoined = effectiveC.join("");
  if (cJoined === qJoined) return 100;
  if (cJoined.startsWith(qJoined)) return 90;
  if (cJoined.includes(qJoined)) return 75;

  let total = 0;
  let matchedTokens = 0;
  for (const qt of effectiveQ) {
    let best = 0;
    for (const ct of effectiveC) {
      let s = 0;
      if (ct === qt) s = 20;
      else if (ct.startsWith(qt) || qt.startsWith(ct)) s = 16;
      else if (ct.includes(qt) || qt.includes(ct)) s = 12;
      else {
        const maxLen = Math.max(qt.length, ct.length);
        const tol = maxLen >= 6 ? 2 : 1;
        const d = editDistance(qt, ct, tol);
        if (d <= tol) s = Math.max(0, 10 - d * 3);
      }
      if (s > best) best = s;
    }
    if (best > 0) {
      matchedTokens++;
      total += best;
    }
  }

  // Require every query token to find some match (AND within a single field).
  if (matchedTokens < effectiveQ.length) return 0;
  return total;
}

// Score a free-text field (address etc.) by substring + token overlap.
export function scoreField(query: string, candidate: string): number {
  const q = normalizeText(query);
  const c = normalizeText(candidate);
  if (!q) return 1;
  if (!c) return 0;
  if (c.includes(q)) return 60;
  const qTokens = tokenize(q);
  const cTokens = tokenize(c);
  let hit = 0;
  for (const qt of qTokens) {
    if (cTokens.some((ct) => ct.includes(qt) || qt.includes(ct) || editDistance(qt, ct, 1) <= 1)) {
      hit++;
    }
  }
  if (hit < qTokens.length) return 0;
  return 20 + hit * 5;
}

// Compare normalized DOB strings loosely (digits only).
export function scoreDob(query: string, candidate: string): number {
  if (!query) return 1;
  const q = normalizeDigits(query).replace(/\D/g, "");
  const c = normalizeDigits(candidate).replace(/\D/g, "");
  if (!q) return 1;
  if (!c) return 0;
  if (c === q) return 50;
  if (c.includes(q) || q.includes(c)) return 30;
  return 0;
}
