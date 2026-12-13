/**
 * The Rezidențiat bank stores one long explanation per question, one line per option:
 *   "A · fals: <hook> De ce e greșit: <why> Cum era corect: <fix>"
 *   "D · adevărat «<quote>»"
 *   "Sursa: Kumar, p. 351"
 * This turns it into rows the UI can lay out; anything that doesn't follow the pattern returns null
 * so the caller can fall back to the plain text.
 */
export interface ExplanationRow {
  letter: string;
  verdict: 'adevarat' | 'fals';
  /** The lead sentence (for "adevărat" rows: the supporting quote). */
  claim: string;
  why?: string;
  correct?: string;
}

export interface ParsedExplanation {
  rows: ExplanationRow[];
  source?: string;
}

const ROW = /^([A-E])\s*[·•\-–.)]\s*(adev[ăa]rat|fals)\s*[:\-–]?\s*(.*)$/i;
const WHY = /De ce e gre[șş]it:\s*/i;
const FIX = /Cum era corect:\s*/i;

export function parseBankExplanation(text: string | null | undefined): ParsedExplanation | null {
  if (!text) return null;
  const rows: ExplanationRow[] = [];
  let source: string | undefined;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const src = /^Sursa:\s*(.+)$/i.exec(line);
    if (src) { source = src[1].trim(); continue; }
    const m = ROW.exec(line);
    if (!m) continue;
    const verdict = m[2].toLowerCase().startsWith('adev') ? 'adevarat' : 'fals';
    let body = m[3].trim();
    let correct: string | undefined;
    let why: string | undefined;
    const fixAt = body.search(FIX);
    if (fixAt >= 0) {
      correct = body.slice(fixAt).replace(FIX, '').trim();
      body = body.slice(0, fixAt).trim();
    }
    const whyAt = body.search(WHY);
    if (whyAt >= 0) {
      why = body.slice(whyAt).replace(WHY, '').trim();
      body = body.slice(0, whyAt).trim();
    }
    rows.push({ letter: m[1].toUpperCase(), verdict, claim: body.replace(/^[«"“]|[»"”]$/g, '').trim(), why, correct });
  }
  return rows.length >= 2 ? { rows, source } : null;
}
