import { z } from 'zod';
import { FORCES } from './types';

/**
 * Mentor Card v2: one iFairy mentor of the Academy, who narrates the journeys of one school subject.
 * The subject is an id of the curriculum.ifairy.co.uk subject dictionary; what is taught comes from
 * that service (units, objectives, year profiles), who teaches it and how comes from the card.
 * Cards live in content/cards/*.json and are checked by `npm run cards:check`.
 */
export const MENTOR_CARD_SCHEMA = 'ifairy.mentor-card/2' as const;

/** The school years the Academy plays: Key Stages 1 and 2. */
export const YEARS = ['Y1', 'Y2', 'Y3', 'Y4', 'Y5', 'Y6'] as const;
export type YearLabel = (typeof YEARS)[number];

const text = (max: number) => z.string().trim().min(1).max(max);
const bi = (max: number) => z.object({ en: text(max), pl: text(max) });

/** What a card says about its mentor: everything the forge (or an author) writes. */
export const MentorCardBody = z.object({
  subject: z.string().min(1).describe('Subject id from the curriculum.ifairy.co.uk dictionary, e.g. "mathematics", "art and design".'),
  name: text(80).describe('The mentor\'s name, e.g. "Sir Kelvin Rachmus".'),
  title: bi(90).describe('Their Academy title, e.g. "Knight of the Equation".'),
  emoji: text(16),
  hue: z.number().int().min(0).max(359).describe('Card colour as an HSL hue, 0-359.'),
  tagline: bi(220).describe('One inviting sentence for the home screen.'),
  domain: z.object({
    name: bi(60).describe('The mentor\'s realm, e.g. Geometria.'),
    setting: text(450).describe('What the realm is like, in one or two sentences.'),
    law: text(550).describe('The realm\'s cybermagical law: how the subject\'s ideas physically work there (Phase I of every journey).'),
    art: text(450).describe('Visual anchor for every illustration of the realm, no art-style words.'),
  }),
  look: z.object({
    form: text(550).describe('The mentor\'s iFairy form, following the canon: iridescent alloy body, energy core, wings of luminous circuitry, mask-like face that speaks in light.'),
    palette: text(220),
    signature: text(320).describe('The one visual detail that makes them recognisable.'),
  }),
  voice: z.object({
    style: text(550),
    humour: text(450),
    catchphrases: z.array(text(160)).min(2).max(6),
    welcome: bi(650).describe('First words to a new explorer. May use {{name}} for the made-up explorer name.'),
    address: bi(60).describe('How they address the explorer, e.g. "Young Logician" / "Młody Logiku".'),
  }),
  personality: z.array(text(180)).min(2).max(6),
  motivations: z.array(text(220)).min(1).max(4),
  cybermagic: z.object({
    concept: text(550),
    abilities: z.array(z.object({ name: text(90), effect: text(320), teaches: text(220) })).min(1).max(4),
    limits: z.array(text(260)).min(1).max(4).describe('What their magic will not do (e.g. never hands over answers).'),
  }),
  assistants: z
    .array(z.object({
      name: text(40),
      role: text(220),
      force: z.enum(FORCES).describe('The way of learning this assistant champions.'),
      voice: text(220),
      quirk: text(220),
      secret: z.object({ text: text(320), trust: z.number().int().min(1).max(3) }).nullable().describe('A small discovery the Game Master may reveal once trust is high enough; null if none.'),
    }))
    .min(2)
    .max(6),
  pedagogy: z.object({
    philosophy: text(550),
    mechanics: z.array(z.object({ name: text(90), how: text(450) })).min(1).max(4),
    mistakes: text(450).describe('How the mentor treats a mistake: a new branch of reality, never "wrong".'),
    rewards: text(320),
  }),
});
export type MentorCardBody = z.infer<typeof MentorCardBody>;

export const Provenance = z.object({
  kind: z.enum(['legacy-card', 'forged']),
  /** Files and services the card was made from. */
  sources: z.array(z.string()),
  curriculumVersion: z.string().nullable(),
  createdAt: z.string(),
  author: z.string(),
  /** Set to true by the owner once the card has been read and approved. */
  reviewed: z.boolean(),
});

/** Gendered pronouns: an iFairy is always "they" (canon). Checked on the English text only. */
const GENDERED = /\b(?:he|him|his|himself|she|her|hers|herself)\b/i;
const FORCE_NAMES = /^(?:logos|mythos|gnosis|phantasia|if-?ai)$/i;
const DEITIES = /(?<![\p{L}])(?:god|gods|goddess|zeus|athena|apollo|odin|thor|loki|perun|osiris|isis|anubis|amaterasu|hephaestus|poseidon|hades|hermes)(?![\p{L}])/iu;

/** Every English string in a card, with its path, for the canon checks. */
function englishStrings(v: unknown, path: string[] = []): [string, string][] {
  if (typeof v === 'string') return path.at(-1) === 'pl' ? [] : [[path.join('.'), v]];
  if (Array.isArray(v)) return v.flatMap((x, i) => englishStrings(x, [...path, String(i)]));
  if (v && typeof v === 'object') return Object.entries(v).flatMap(([k, x]) => (k === 'provenance' ? [] : englishStrings(x, [...path, k])));
  return [];
}

export const MentorCard = MentorCardBody.extend({
  schema: z.literal(MENTOR_CARD_SCHEMA),
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'id must be kebab-case'),
  provenance: Provenance,
}).superRefine((card, ctx) => {
  for (const [path, s] of englishStrings(card)) {
    if (GENDERED.test(s)) ctx.addIssue({ code: 'custom', path: path.split('.'), message: `iFairies are "they" in the canon: "${s.match(GENDERED)![0]}" in ${path}.` });
    if (DEITIES.test(s)) ctx.addIssue({ code: 'custom', path: path.split('.'), message: `No gods in the iFairy Universe (canon lock): "${s.match(DEITIES)![0]}" in ${path}.` });
  }
  const names = new Set<string>();
  card.assistants.forEach((a, i) => {
    if (FORCE_NAMES.test(a.name)) ctx.addIssue({ code: 'custom', path: ['assistants', i, 'name'], message: 'The forces and If-AI are never characters on stage.' });
    if (names.has(a.name.toLowerCase())) ctx.addIssue({ code: 'custom', path: ['assistants', i, 'name'], message: `Duplicate assistant "${a.name}".` });
    names.add(a.name.toLowerCase());
  });
});
export type MentorCard = z.infer<typeof MentorCard>;

/**
 * The school subjects of the curriculum.ifairy.co.uk dictionary (2026-11-14) that a Year 1–6 mentor
 * can teach, with their labels. PSHE is left out on purpose: it needs a parent's consent and is never
 * taught by an AI mentor.
 */
export const SUBJECTS: Record<string, { en: string; pl: string }> = {
  mathematics: { en: 'Mathematics', pl: 'Matematyka' },
  english: { en: 'English', pl: 'Język angielski' },
  science: { en: 'Science', pl: 'Przyroda' },
  biology: { en: 'Biology', pl: 'Biologia' },
  chemistry: { en: 'Chemistry', pl: 'Chemia' },
  physics: { en: 'Physics', pl: 'Fizyka' },
  computing: { en: 'Computing', pl: 'Informatyka' },
  history: { en: 'History', pl: 'Historia' },
  geography: { en: 'Geography', pl: 'Geografia' },
  'religious education': { en: 'Religious education', pl: 'Religie świata' },
  languages: { en: 'Languages', pl: 'Języki obce' },
  'art and design': { en: 'Art and design', pl: 'Plastyka' },
  music: { en: 'Music', pl: 'Muzyka' },
  'design and technology': { en: 'Design and technology', pl: 'Technika' },
  'physical education': { en: 'Physical education', pl: 'Wychowanie fizyczne' },
};
