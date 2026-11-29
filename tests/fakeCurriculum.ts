/**
 * Stand-in for curriculum.ifairy.co.uk, served by the fake Universe's HTTP server: every subject has
 * two units in each of Years 1–6 (mathematics has a third in Year 3), each linked to one objective,
 * and each year has a profile with words to avoid.
 */
export const CURRICULUM_KEY = 'ckey_test_000000';
export const CURRICULUM_VERSION = 'cv1234567890abcdef';

export const unitId = (subject: string, year: string, n: number) => `${subject.replace(/\s+/g, '-')}-${year.toLowerCase()}-u${n}`;

function units(subject: string, year: string) {
  const count = subject === 'mathematics' && year === 'Y3' ? 3 : 2;
  return Array.from({ length: count }, (_, i) => ({
    unitId: unitId(subject, year, i + 1),
    framework: 'owner-topics-2025',
    subject,
    course: subject,
    keyStage: Number(year.slice(1)) <= 2 ? 'KS1' : 'KS2',
    year,
    level: Number(year.slice(1)) <= 2 ? 1 : Number(year.slice(1)) <= 4 ? 2 : 3,
    order: i + 1,
    title: `${subject} ${year} topic ${i + 1}`,
    summary: `What ${year} learns about ${subject}, part ${i + 1}.`,
    keyConcepts: [],
    aims: [],
    estSessions: 2,
    sensitive: false,
    objectives: [{ loCode: `LO-${year}-${i + 1}`, statement: `Pupils should be taught ${subject} idea ${i + 1}.`, yearGroup: year, link: 'pending', linkId: i + 1 }],
    prereqs: [],
    status: 'draft',
    reviewed: false,
    exampleActivity: `Imagine a quest about ${subject}.`,
  }));
}

function profile(year: string) {
  const n = Number(year.slice(1));
  return {
    yearLabel: year,
    title: `${year} profile`,
    keyStage: n <= 2 ? 'KS1' : n <= 4 ? 'LKS2' : 'UKS2',
    level: n <= 2 ? 1 : n <= 4 ? 2 : 3,
    deliveryModeNote: 'Child-operated with an adult nearby.',
    checks: { sentenceWords: [6 + n, 10 + n], newTermsMax: 2, questionsPerReply: 1, praiseWords: false, avoidPhrases: { en: ['wrong', 'easy', 'well done'], pl: ['źle', 'łatwe'] } },
  };
}

/** The response for a curriculum route, or null when the URL is not one. */
export function curriculumRoute(url: string, auth: string, down: boolean): { status: number; body: object } | null {
  const u = new URL(url, 'http://fake');
  const isUnits = u.pathname === '/v1/units';
  const year = u.pathname.match(/^\/v1\/years\/(Y[1-6])\/profile$/)?.[1];
  if (!isUnits && !year) return null;
  if (down) return { status: 503, body: { ok: false, error: 'Down.' } };
  if (auth !== `Bearer ${CURRICULUM_KEY}`) return { status: 401, body: { ok: false, error: 'Unauthorized.' } };
  if (year) return { status: 200, body: { ok: true, data: profile(year) } };
  const subject = u.searchParams.get('subject') ?? '';
  const y = u.searchParams.get('year') ?? '';
  const list = subject === 'empty-subject' ? [] : units(subject, y);
  return { status: 200, body: { ok: true, data: { total: list.length, curriculumVersion: CURRICULUM_VERSION, units: list } } };
}
