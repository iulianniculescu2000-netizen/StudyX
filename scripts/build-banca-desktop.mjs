/**
 * Construiește banca de grile StudyX Desktop din folderul local „Banca de grile”.
 *
 *   node scripts/build-banca-desktop.mjs ["C:\Users\Iulian\Desktop\Rezidentiat\Banca de grile"]
 *
 * Citește toate fișierele .json (schema canonical-v1) și orice .pdf care nu are .json pereche,
 * normalizează diacriticele pentru numele specialităților/seturilor și scrie:
 *   src/data/rezidentiat/banca-rez.json (format BankDiscipline[])
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFParse } from 'pdf-parse';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DEFAULT_SRC = 'C:\\Users\\Iulian\\Desktop\\Rezidentiat\\Banca de grile';
const SRC_DIR = process.argv[2] || DEFAULT_SRC;
const OUT_FILE = path.join(ROOT, 'src', 'data', 'rezidentiat', 'banca-rez.json');

const LETTERS = ['A', 'B', 'C', 'D', 'E'];

/** Numele folderelor de pe disc sunt fără diacritice; în aplicație le afișăm corect. */
const SPECIALTY_NAMES = {
  'Boala venoasa tromboembolica': 'Boala venoasă tromboembolică',
  'Boli hepatice': 'Boli hepatice',
  'Cardiologie': 'Cardiologie',
  'Diabet': 'Diabet',
  'Echilibru hidro-electrolitic': 'Echilibru hidro-electrolitic',
  'Endocrinologie': 'Endocrinologie',
  'Gastroenterologie': 'Gastroenterologie',
  'Hematologie': 'Hematologie',
  'Hipertensiune arteriala': 'Hipertensiune arterială',
  'ITS si HIV': 'ITS și HIV',
  'Nefrologie': 'Nefrologie',
  'Neurologie': 'Neurologie',
  'Pneumologie': 'Pneumologie',
  'Reumatologie': 'Reumatologie',
  'Sepsis': 'Sepsis',
  'Terapie intensiva': 'Terapie intensivă',
};

const TITLE_REPLACEMENTS = [
  ['Complicatiile TEV (riscul de recurenta, sindrom post-trombotic)', 'Complicațiile TEV (riscul de recurență, sindrom post-trombotic)'],
  ['Introducere si patogeneza trombozei', 'Introducere și patogeneza trombozei'],
  ['Medicatia anticoagulanta', 'Medicația anticoagulantă'],
  ['Tratamentul bolii tromboembolice venoase', 'Tratamentul bolii tromboembolice venoase'],
  ['Trombofiliile si sindromul antifosfolipidic', 'Trombofiliile și sindromul antifosfolipidic'],
  ['TVP si EP - aspecte clinice si diagnostic', 'TVP și EP - aspecte clinice și diagnostic'],
  ['Insuficienta cardiaca', 'Insuficiență cardiacă'],
  ['Gusa eutiroidiana si nodulul toxic', 'Gușa eutiroidiană și nodulul toxic'],
  ['Anemia aplastica', 'Anemia aplastică'],
  ['Anemia hemolitica congenitala (extra programa)', 'Anemia hemolitică congenitală (extra programă)'],
  ['Anemia hemolitica dobandita (AHAI)', 'Anemia hemolitică dobândită (AHAI)'],
  ['Anemia hemolitica non-imuna (mecanica, MAHA)', 'Anemia hemolitică non-imună (mecanică, MAHA)'],
  ['Anemia macrocitara (megaloblastica, B12, folat)', 'Anemia macrocitară (megaloblastică, B12, folat)'],
  ['Anemia normocitara (boli cronice, sideroblastica)', 'Anemia normocitară (boli cronice, sideroblastică)'],
  ['Boala hemolitica a nou-nascutului', 'Boala hemolitică a nou-născutului'],
  ['Hemoglobinuria paroxistica nocturna', 'Hemoglobinuria paroxistică nocturnă'],
  ['Amiloidoza renala', 'Amiloidoza renală'],
  ['Boala cronica de rinichi', 'Boala cronică de rinichi'],
  ['Extra programa', 'Extra programă'],
  ['Glomerulonefrita acuta, rapid progresiva si post-streptococica', 'Glomerulonefrita acută, rapid progresivă și post-streptococică'],
  ['Glomerulonefrita membranoasa', 'Glomerulonefrita membranoasă'],
  ['Glomeruloscleroza focala si segmentara', 'Glomeruloscleroza focală și segmentară'],
  ['Glomerulul si bolile glomerulare - generalitati', 'Glomerulul și bolile glomerulare - generalități'],
  ['Implicarea rinichiului in alte afectiuni (PAN, sclerodermie, SHU)', 'Implicarea rinichiului în alte afecțiuni (PAN, sclerodermie, SHU)'],
  ['Insuficienta renala acuta', 'Insuficiența renală acută'],
  ['Nefrita lupica', 'Nefrita lupică'],
  ['Nefritele tubulointerstitiale', 'Nefritele tubulointerstițiale'],
  ['Sindromul Alport si boala membranei bazale subtiri', 'Sindromul Alport și boala membranei bazale subțiri'],
  ['Vasculita IgA (Henoch-Schonlein) si alte afectari renale', 'Vasculita IgA (Henoch-Schönlein) și alte afectări renale'],
  ['Abilitati clinice in infectii si sepsis', 'Abilități clinice în infecții și sepsis'],
  ['Introducerea si recunoasterea sepsisului', 'Introducerea și recunoașterea sepsisului'],
  ['Hemodinamica si transportul de oxigen', 'Hemodinamica și transportul de oxigen'],
  ['Insuficienta respiratorie', 'Insuficiența respiratorie'],
  ['Oxigenoterapia si suportul respirator (ventilatia mecanica)', 'Oxigenoterapia și suportul respirator (ventilația mecanică)'],
  ['Sindromul de detresa respiratorie acuta (ARDS)', 'Sindromul de detresă respiratorie acută (ARDS)'],
];

function prettifyTitle(rawTitle) {
  let title = rawTitle.trim();
  for (const [plain, nice] of TITLE_REPLACEMENTS) {
    if (title.startsWith(plain)) {
      title = nice + title.slice(plain.length);
      break;
    }
  }
  return title;
}

function parseKey(raw) {
  return new Set(String(raw ?? '').toUpperCase().match(/[A-E]/g) ?? []);
}

function convertJsonQuestion(entry) {
  const g = entry.grila ?? entry;
  const key = parseKey(g.raspuns);
  const letters = Object.keys(g.optiuni ?? {}).sort();
  const lines = [];
  for (const L of letters) {
    const s = g.surse?.[L];
    if (key.has(L)) {
      lines.push(`${L} · adevărat${s?.citat ? ` «${s.citat}»` : ''}`);
    } else {
      const reason = s?.motiv || (s?.citat ? `«${s.citat}»` : '');
      lines.push(reason ? `${L} · fals: ${reason}` : `${L} · fals`);
    }
  }
  const carte = g.carte || 'Kumar';
  const page = g.pdf_page;
  const sourceLine = page ? `Sursa: ${carte}, p. ${page}` : `Sursa: ${carte}`;
  const explanation = [g.explicatie, ...lines, sourceLine].filter(Boolean).join('\n');
  return {
    text: String(g.enunt ?? '').trim(),
    multipleCorrect: g.tip === 'CM' || key.size > 1,
    explanation,
    tags: ['rezidentiat', carte, ...(page ? [`p. ${page}`] : [])],
    options: letters.map((L) => ({
      text: String(g.optiuni[L] ?? '').trim(),
      isCorrect: key.has(L),
    })),
  };
}

async function parsePdfSet(pdfPath) {
  const parser = new PDFParse({ data: fs.readFileSync(pdfPath) });
  try {
    const res = await parser.getText();
    const rawLines = res.text
      .split(/\r?\n/)
      .map((l) => l.trimEnd())
      // Elimină marcajele de pagină „-- 1 of 12 --” sau „pagina N”
      .filter((l) => !/^--\s*\d+\s+of\s+\d+\s*--$/.test(l.trim()) && !/^pagina\s+\d+$/i.test(l.trim()));

    const blocks = [];
    let current = null;
    for (const line of rawLines) {
      const m = line.trim().match(/^Grila\s+(\d+)\b(.*)$/);
      if (m) {
        if (current) blocks.push(current);
        current = { num: Number(m[1]), header: m[2].trim(), lines: [] };
      } else if (current) {
        current.lines.push(line.trim());
      }
    }
    if (current) blocks.push(current);

    const questions = [];
    for (const block of blocks) {
      const lines = block.lines.filter(Boolean);
      const idxA = lines.findIndex((l) => /^A\s+/.test(l) || l === 'A');
      if (idxA === -1) continue;
      const stem = lines.slice(0, idxA).join(' ').replace(/\s+/g, ' ').trim();
      const ansIdx = lines.findIndex((l, i) => i > idxA && /^Răspuns corect:/i.test(l));
      if (ansIdx === -1) continue;

      const opts = {};
      let curL = null;
      for (let i = idxA; i < ansIdx; i++) {
        const l = lines[i];
        const mOpt = l.match(/^([A-E])(?:\s+(.*))?$/);
        if (mOpt && LETTERS.includes(mOpt[1])) {
          curL = mOpt[1];
          opts[curL] = mOpt[2] ? [mOpt[2].trim()] : [];
        } else if (curL) {
          opts[curL].push(l);
        }
      }

      const key = parseKey(lines[ansIdx].split(':')[1] ?? '');
      const explLines = [];
      let sourceLine = '';
      for (let i = ansIdx + 1; i < lines.length; i++) {
        const l = lines[i];
        if (/^Sursa:/i.test(l)) {
          sourceLine = l;
          break;
        }
        if (/^[A-E]\s*·\s*(adevărat|fals)/i.test(l)) {
          explLines.push(l);
        } else if (explLines.length > 0) {
          explLines[explLines.length - 1] += ' ' + l;
        }
      }
      if (sourceLine) explLines.push(sourceLine);

      const options = LETTERS.filter((L) => opts[L]).map((L) => ({
        text: opts[L].join(' ').replace(/\s+/g, ' ').trim(),
        isCorrect: key.has(L),
      }));
      if (options.length < 2 || !stem || key.size === 0) continue;

      const pageMatch = sourceLine.match(/p\.\s*(\d+)/i);
      questions.push({
        text: stem,
        multipleCorrect: /\bCM\b/.test(block.header) || key.size > 1,
        explanation: explLines.join('\n'),
        tags: ['rezidentiat', 'Kumar', ...(pageMatch ? [`p. ${pageMatch[1]}`] : [])],
        options,
      });
    }
    return questions;
  } finally {
    await parser.destroy();
  }
}

async function main() {
  if (!fs.existsSync(SRC_DIR)) {
    console.error(`Folderul sursă nu există: ${SRC_DIR}`);
    process.exit(1);
  }

  const allJson = [];
  const allPdf = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.json')) allJson.push(full);
      else if (entry.name.endsWith('.pdf')) allPdf.push(full);
    }
  }
  walk(SRC_DIR);
  allJson.sort();
  allPdf.sort();

  const jsonKeys = new Set(allJson.map((p) => path.relative(SRC_DIR, p).slice(0, -5)));
  const pdfOnly = allPdf.filter((p) => !jsonKeys.has(path.relative(SRC_DIR, p).slice(0, -4)));

  const bySpecialty = new Map();
  const addQuiz = (rawSpec, title, questions) => {
    const specName = SPECIALTY_NAMES[rawSpec] || rawSpec;
    if (!bySpecialty.has(specName)) bySpecialty.set(specName, []);
    bySpecialty.get(specName).push({
      title: prettifyTitle(title),
      category: specName,
      shuffleQuestions: false,
      shuffleAnswers: true,
      penaltyMode: true,
      questions,
    });
  };

  let totalQuestions = 0;
  let totalSets = 0;

  for (const jsonPath of allJson) {
    const rel = path.relative(SRC_DIR, jsonPath);
    const rawSpec = rel.split(path.sep)[0];
    const title = path.basename(jsonPath, '.json');
    const parsed = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    const entries = Array.isArray(parsed) ? parsed : (parsed.grile || parsed.questions || []);
    const questions = entries.map(convertJsonQuestion).filter((q) => q.text && q.options.length >= 2);
    if (questions.length === 0) continue;
    addQuiz(rawSpec, title, questions);
    totalQuestions += questions.length;
    totalSets += 1;
  }

  for (const pdfPath of pdfOnly) {
    const rel = path.relative(SRC_DIR, pdfPath);
    const rawSpec = rel.split(path.sep)[0];
    const title = path.basename(pdfPath, '.pdf');
    const questions = await parsePdfSet(pdfPath);
    if (questions.length === 0) {
      console.warn(`ATENȚIE: 0 grile extrase din PDF: ${rel}`);
      continue;
    }
    addQuiz(rawSpec, title, questions);
    totalQuestions += questions.length;
    totalSets += 1;
    console.log(`PDF-only inclus: ${rel} (${questions.length} grile)`);
  }

  const specialties = [...bySpecialty.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'ro'))
    .map(([specialty, quizzes]) => ({
      specialty,
      quizzes: quizzes.sort((a, b) => a.title.localeCompare(b.title, 'ro', { numeric: true })),
    }));

  const output = [
    {
      discipline: 'Medicină internă',
      specialties,
    },
  ];

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(output), 'utf8');
  const sizeMb = (fs.statSync(OUT_FILE).size / (1024 * 1024)).toFixed(2);
  console.log(`Generat ${OUT_FILE}: ${specialties.length} specialități, ${totalSets} seturi, ${totalQuestions} grile (${sizeMb} MB).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
