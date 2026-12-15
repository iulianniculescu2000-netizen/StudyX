/**
 * Scenarii „Vezi în carte” fără AI, pe grile reale din banca de rezidențiat (eșantion fix, determinist).
 * Un candidat e „plauzibil” când pasajul întors (text, capitol, topic) conține tema grilei (`must`).
 * Raportul cu rata de acoperire apare în consolă la fiecare rulare.
 */
import { describe, expect, it } from 'vitest';
import bancaRez from '../../data/rezidentiat/banca-rez.json';
import { foldText, textOfPassage, type PassageQuery } from '../bookPassage';
import { runBookAgent, type AgentAsk } from './index';

interface RawQuestion { text: string; explanation?: string; options: Array<{ text: string; isCorrect: boolean }> }
interface Bank { specialties: Array<{ quizzes: Array<{ questions: RawQuestion[] }> }> }

/** Aceeași ordine ca la numerotarea eșantionului (disciplină › specialitate › test › întrebare). */
const flatten = (banks: Bank[]): RawQuestion[] => banks.flatMap((d) => d.specialties.flatMap((s) => s.quizzes.flatMap((q) => q.questions)));
const BANCA = flatten(bancaRez as unknown as Bank[]);

const queryOf = (question: RawQuestion): PassageQuery => ({
  question: question.text,
  answer: question.options.filter((o) => o.isCorrect).map((o) => o.text).join(', '),
  explanation: question.explanation,
  wrongAnswers: question.options.filter((o) => !o.isCorrect).map((o) => o.text),
});

/** [indice, începutul enunțului (garanție că indicele e cel bun), tema care trebuie să apară în pasaj]. */
const SAMPLE: Array<[number, string, RegExp]> = [
  [44, 'Coagulii arteriali se caracterizeaz', /tromb|coagul/],
  [556, 'Referitor la antiaritmicele de clas', /antiaritmic|beta|blocant|aritmi/],
  [959, 'Referitor la funcționarea dispozitivelor', /ventricular|insuficient|asistare/],
  [2525, 'Despre monitorizarea și prognosticul cancerelor', /tiroid/],
  [3116, 'Cauzele secundare ale anemiei hemolitice', /anemi|hemolitic/],
  [3450, 'Manifestările clinice și complicațiile posibile', /hemolitic|nou-nascut|bilirubin|icter/],
  [4178, 'Anemia normocromă normocitară din boala cronic', /rinichi|renal|anemi|eritropoietin/],
  [5061, 'Care procent din forța de muncă ar putea deveni astmatic', /astm/],
  [5889, 'Simptomele asociate răspunsului inflamator în sepsis', /sepsis|inflamat/],
  [6312, 'Lipopeptidul cu timp de eliminare prelungit', /daptomicin|lipopeptid|antibiotic|sepsis/],
];

const offline: AgentAsk = async () => { throw new Error('fără AI'); };
const noWait = { sleep: async () => undefined };
const rows = SAMPLE.map(([index, start, must]) => ({ question: BANCA[index], start, must }));

describe('„Vezi în carte” fără AI: eșantion fix din bancă', () => {
  it('indicii eșantionului arată spre grilele așteptate', () => {
    for (const row of rows) expect(row.question?.text.startsWith(row.start), row.start).toBe(true);
  });

  it('pentru cel puțin jumătate se găsește un pasaj plauzibil, marcat „nu e verificat de AI”', async () => {
    const lines: string[] = [];
    let found = 0;
    let plausible = 0;
    for (const { question, start, must } of rows) {
      const passage = await runBookAgent(queryOf(question), offline, noWait);
      const hit = passage ? must.test(foldText(`${textOfPassage(passage)} ${passage.chapter ?? ''} ${passage.topic ?? ''}`)) : false;
      if (passage) found += 1;
      if (hit) plausible += 1;
      if (passage) expect(passage.verified).toBe(false);
      if (passage) expect(passage.highlights).toEqual([]);
      lines.push(`${hit ? 'OK  ' : passage ? 'slab' : 'nimic'} ${start.slice(0, 48)} -> ${passage ? `${passage.book} p.${passage.page}` : '-'}`);
    }
    console.log(`Acoperire fără AI: ${plausible}/${rows.length} plauzibile (${found} cu pasaj)\n${lines.join('\n')}`);
    expect(plausible).toBeGreaterThanOrEqual(Math.ceil(rows.length / 2));
  }, 120000);
});
