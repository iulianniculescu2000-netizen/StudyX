import type { QuestionStat, Quiz } from '../types';

export type QuizProgressStatus = 'new' | 'in_progress' | 'done' | 'needs_review';

export interface QuizProgressSummary {
  total: number;
  answered: number;
  correct: number;
  wrong: number;
  unseen: number;
  progress: number;
  accuracy: number;
  status: QuizProgressStatus;
}

export interface QuizSubgroup {
  label: string | null;
  quizzes: Quiz[];
}

const fold = (value: string) =>
  value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

/** Calculează progresul și acuratețea pentru un subcapitol (set de grile) din statisticile profilului. */
export function computeQuizProgress(
  quiz: Pick<Quiz, 'questions'>,
  questionStats: Record<string, QuestionStat>,
): QuizProgressSummary {
  const total = quiz.questions.length;
  let answered = 0;
  let correct = 0;
  let wrong = 0;
  let totalCorrect = 0;
  let totalAttempts = 0;

  for (const q of quiz.questions) {
    const st = questionStats[q.id];
    if (!st) continue;
    const attempts = (st.timesCorrect ?? 0) + (st.timesWrong ?? 0);
    if (attempts === 0 && !st.lastSeen) continue;
    answered += 1;
    totalCorrect += st.timesCorrect ?? 0;
    totalAttempts += attempts;
    if ((st.timesWrong ?? 0) > 0 && (st.consecutiveCorrect ?? 0) === 0) {
      wrong += 1;
    } else if ((st.timesCorrect ?? 0) > 0) {
      correct += 1;
    }
  }

  const unseen = Math.max(0, total - answered);
  const progress = total > 0 ? Math.round((answered / total) * 100) : 0;
  const accuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;

  let status: QuizProgressStatus = 'new';
  if (answered > 0) {
    if (wrong > 0) status = 'needs_review';
    else if (answered >= total) status = 'done';
    else status = 'in_progress';
  }

  return { total, answered, correct, wrong, unseen, progress, accuracy, status };
}

type GroupRule = { label: string; test: (foldedTitle: string) => boolean };

const CARDIO_GROUPS: GroupRule[] = [
  {
    label: 'Coronaropatie & SCA',
    test: (t) => t.includes('angina') || t.includes('coronarian') || t.includes('stemi') || t.includes('ateroscleroz'),
  },
  {
    label: 'Valvulopatii & Endocardită',
    test: (t) => t.includes('valv') || t.includes('mitral') || t.includes('aortic') || t.includes('tricuspid') || t.includes('endocardit'),
  },
  {
    label: 'Aritmii & Conducere',
    test: (t) =>
      t.includes('aritmi') ||
      t.includes('fibrilat') ||
      t.includes('flutter') ||
      t.includes('tahicard') ||
      t.includes('bradicard') ||
      t.includes('bav') ||
      t.includes('bloc') ||
      t.includes('brugada') ||
      t.includes('resuscit') ||
      t.includes('extrasistol'),
  },
  {
    label: 'Miocard, Pericard & Vascular',
    test: () => true,
  },
];

const NEFRO_GROUPS: GroupRule[] = [
  {
    label: 'Glomerulopatii',
    test: (t) =>
      t.includes('glomerul') ||
      t.includes('nefrotic') ||
      t.includes('leziuni minime') ||
      t.includes('iga') ||
      t.includes('alport') ||
      t.includes('mbg') ||
      t.includes('anca') ||
      t.includes('lupica') ||
      t.includes('amiloidoz') ||
      t.includes('implicarea rinichiului') ||
      t.includes('diabetica'),
  },
  {
    label: 'BCR, Dializă & Transplant',
    test: (t) => t.includes('cronica de rinichi') || t.includes('dializ') || t.includes('transplant'),
  },
  {
    label: 'NTI, IRA & Altele',
    test: () => true,
  },
];

const DIABET_GROUPS: GroupRule[] = [
  {
    label: 'Diagnostic, Tipuri & Terapie',
    test: (t) =>
      t.includes('abilitati') ||
      t.includes('clasificarea') ||
      t.includes('tip 2') ||
      t.includes('diagnostic') ||
      t.includes('fiziologia') ||
      t.includes('insulinoterapi') ||
      t.includes('antidiabetic') ||
      t.includes('transplant'),
  },
  {
    label: 'Urgențe metabolice',
    test: (t) => t.includes('cetoacidoz') || t.includes('hiperosmolar') || t.includes('hipoglicem'),
  },
  {
    label: 'Complicații',
    test: () => true,
  },
];

/** Grupează subcapitolele în secțiuni tematice pentru capitolele mari (>8 subcapitole). */
export function groupChapterQuizzes(chapterTitle: string, quizzes: Quiz[]): QuizSubgroup[] {
  if (quizzes.length <= 8) {
    return [{ label: null, quizzes }];
  }

  const k = fold(chapterTitle);
  let rules: GroupRule[] | null = null;
  if (k.includes('cardio')) rules = CARDIO_GROUPS;
  else if (k.includes('renal') || k.includes('nefro')) rules = NEFRO_GROUPS;
  else if (k.includes('diabet')) rules = DIABET_GROUPS;

  if (!rules) {
    return [{ label: null, quizzes }];
  }

  const buckets = new Map<string, Quiz[]>(rules.map((r) => [r.label, []]));
  for (const quiz of quizzes) {
    const t = fold(quiz.title);
    const matched = rules.find((r) => r.test(t)) ?? rules[rules.length - 1];
    buckets.get(matched.label)!.push(quiz);
  }

  return rules
    .map((r) => ({ label: r.label, quizzes: buckets.get(r.label)! }))
    .filter((g) => g.quizzes.length > 0);
}
