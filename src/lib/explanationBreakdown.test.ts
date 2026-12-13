import { describe, expect, it } from 'vitest';
import { parseBankExplanation } from './explanationBreakdown';

const SAMPLE = [
  'A · fals: Anemia din boli cronice conduce clasamentul doar pe secția ta de interne! De ce e greșit: Nu este prima cauză la nivel global. Cum era corect: Cea mai frecventă cauză este carența de fier.',
  'B · fals: Boala cronică de rinichi îți dă bătăi de cap! De ce e greșit: Este o cauză normocitară. Cum era corect: Carența de fier.',
  'D · adevărat «anemia microcitară apare secundar carenței de fier»',
  'Sursa: Kumar, p. 351',
].join('\n');

describe('parseBankExplanation', () => {
  it('splits each option line into verdict, reason and correction', () => {
    const parsed = parseBankExplanation(SAMPLE)!;
    expect(parsed.rows.map((r) => [r.letter, r.verdict])).toEqual([['A', 'fals'], ['B', 'fals'], ['D', 'adevarat']]);
    expect(parsed.rows[0].why).toBe('Nu este prima cauză la nivel global.');
    expect(parsed.rows[0].correct).toBe('Cea mai frecventă cauză este carența de fier.');
    expect(parsed.rows[0].claim.startsWith('Anemia din boli cronice')).toBe(true);
    expect(parsed.rows[2].claim).toBe('anemia microcitară apare secundar carenței de fier');
    expect(parsed.source).toBe('Kumar, p. 351');
  });

  it('returns null for free-form explanations', () => {
    expect(parseBankExplanation('Pentru că mecanismul e acesta.')).toBeNull();
    expect(parseBankExplanation(undefined)).toBeNull();
  });
});
