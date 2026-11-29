/**
 * The card forge: Claude drafts a Mentor Card v2 for a school subject, and the draft goes to
 * content/cards/<id>.json for the owner to read, edit and approve in a pull request.
 *
 *   npm run cards:forge -- --subject music [--name "Virtuoso"] [--units <primary-y1-y6.json>]
 *   npm run cards:forge -- --subject english --from-legacy content/legacy/profesor-verbatim.json
 *
 * What the subject teaches comes from curriculum.ifairy.co.uk (the API with the configured key, or a
 * local copy of its unit library with --units). The legacy curricula.json lends the old Tinkermaster's
 * name and flavour. Needs an Anthropic key (admin panel config in DATA_DIR, or ANTHROPIC_API_KEY).
 * The draft is validated with the same schema and canon checks as `npm run cards:check`, with one
 * repair round; an existing card is never overwritten without --force.
 */
import fs from 'fs';
import path from 'path';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { getConfig, getKey } from '../../server/config';
import { anthropicClient } from '../../server/providers/anthropic';
import { curriculum } from '../../server/curriculum/client';
import { CARDS_DIR, loadCards } from '../../server/cards/registry';
import { legacyCardDigest, legacyModules } from '../../server/cards/legacy';
import { MENTOR_CARD_SCHEMA, MentorCard, MentorCardBody, SUBJECTS, YEARS } from '../../shared/cards';

const args = process.argv.slice(2);
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const subject = opt('subject');
if (!subject || !SUBJECTS[subject]) {
  console.error(`Usage: --subject <${Object.keys(SUBJECTS).join(' | ')}> [--name <mentor>] [--from-legacy <file>] [--units <file>] [--force]`);
  process.exit(2);
}

/** Legacy module names for the subject ids, where the old curricula.json had one. */
const LEGACY_MODULE: Record<string, string> = {
  mathematics: 'Mathematics', english: 'English', science: 'Science', computing: 'Computing', history: 'History', geography: 'Geography',
  music: 'Music', 'art and design': 'Visual Arts', 'design and technology': 'Design & Technology', languages: 'Modern Foreign Languages (Optional)',
  'religious education': 'Religious Education (RE)', biology: 'Biology', chemistry: 'Chemistry', physics: 'Physics',
};

async function unitsOf(subj: string): Promise<string[]> {
  const file = opt('units');
  if (file) {
    const all = JSON.parse(fs.readFileSync(file, 'utf8')).units as { subject: string; year: string; title: string; summary: string }[];
    return all.filter((u) => u.subject === subj).map((u) => `${u.year} ${u.title}: ${u.summary}`);
  }
  const out: string[] = [];
  for (const y of YEARS) for (const u of (await curriculum.units(subj, y)).units) out.push(`${u.year} ${u.title}: ${u.summary}`);
  return out;
}

const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function main() {
  const key = getKey('anthropic');
  if (!key) throw new Error('No Anthropic key: set ANTHROPIC_API_KEY or save one in the admin panel.');
  const units = await unitsOf(subject!);
  if (!units.length) throw new Error(`The curriculum has no Year 1–6 units for "${subject}".`);
  const legacyFile = opt('from-legacy');
  const legacy = legacyFile ? legacyCardDigest(fs.readFileSync(legacyFile, 'utf8')) : null;
  const mod = LEGACY_MODULE[subject!] && fs.existsSync('content/legacy/curricula.json')
    ? legacyModules(fs.readFileSync('content/legacy/curricula.json', 'utf8')).find((m) => m.module_name === LEGACY_MODULE[subject!])
    : undefined;
  const examples = loadCards().cards.slice(0, 2);

  const system = `You write Mentor Cards for the iFairy Academy, a cybermagical learning game for children of UK Years 1 to 6 (about 5 to 11). A mentor is an iFairy who teaches one school subject in a realm of their own, where the subject's ideas physically work as cybermagic. Canon rules: iFairies are genderless (always "they" in English, gender-neutral phrasing in Polish where possible); they look as the canon draws them (iridescent alloy body, an energy core glowing through a chest aperture, wings of luminous circuitry and symbols, a mask-like visor face whose eyes speak in light), never wand-and-petal fairies or gendered features; the only forces are Logos, Mythos, Gnosis and Phantasia (and If-AI), never characters; no gods of any mythology and never the word "god"; no copyrighted characters. Content is child-safe: gentle tension, nobody in danger, no unsafe real-world activities, mistakes are new branches of reality, humour never at the child's expense. Polish fields are written natively, with Polish wordplay. Assistants cover at least three of the four forces; two or three have a small secret. Keep every field within its limits; no markdown.`;
  const user = [
    `Subject: ${SUBJECTS[subject!].en} (curriculum id "${subject}").`,
    opt('name') ? `The mentor's name: ${opt('name')}.` : mod ? `The legacy Tinkermaster of this subject was "${mod.tinkermaster}"; keep that name unless it breaks a canon rule.` : 'Invent a memorable name.',
    `What the subject teaches in Years 1–6 (curriculum.ifairy.co.uk units):\n${units.map((u) => `- ${u}`).join('\n')}`,
    mod ? `Legacy module overview (flavour only): ${mod.overview}` : '',
    legacy ? `Distil this legacy character card into the new format, keeping the name, realm, voice, catchphrases, assistants and mechanics, fixing anything that breaks the canon rules:\n${legacy}` : '',
    examples.length ? `Two approved cards, for the quality bar and length (do not copy their content):\n${examples.map((c) => JSON.stringify({ ...c, provenance: undefined })).join('\n\n')}` : '',
  ].filter(Boolean).join('\n\n');

  const client = anthropicClient(key);
  const ask = async (messages: { role: 'user' | 'assistant'; content: string }[]) => {
    const res = await client.beta.messages.parse({
      model: getConfig().story.model,
      max_tokens: 16000,
      system,
      messages,
      output_config: { effort: 'high', format: betaZodOutputFormat(MentorCardBody) },
    });
    if (!res.parsed_output) throw new Error(`No card came back (stop reason ${res.stop_reason}).`);
    return res.parsed_output;
  };

  const build = (body: MentorCardBody) => ({
    schema: MENTOR_CARD_SCHEMA,
    id: slug(body.name),
    ...body,
    subject: subject!,
    provenance: {
      kind: legacyFile ? 'legacy-card' : 'forged',
      sources: ['curriculum.ifairy.co.uk units', ...(mod ? [`content/legacy/curricula.json: ${mod.module_name}`] : []), ...(legacyFile ? [legacyFile] : [])],
      curriculumVersion: null,
      createdAt: new Date().toISOString().slice(0, 10),
      author: `Claude (${getConfig().story.model}), card forge`,
      reviewed: false,
    },
  });

  let body = await ask([{ role: 'user', content: user }]);
  let card = build(body);
  let check = MentorCard.safeParse(card);
  if (!check.success) {
    const issues = check.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n');
    console.warn(`First draft has problems, asking for one repair:\n${issues}`);
    body = await ask([{ role: 'user', content: user }, { role: 'assistant', content: JSON.stringify(body) }, { role: 'user', content: `Fix these problems and return the whole card again:\n${issues}` }]);
    card = build(body);
    check = MentorCard.safeParse(card);
    if (!check.success) throw new Error(`The card still breaks the schema:\n${check.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n')}`);
  }
  const file = path.join(CARDS_DIR, `${card.id}.json`);
  if (fs.existsSync(file) && !args.includes('--force')) throw new Error(`${file} exists; pass --force to replace it.`);
  fs.mkdirSync(CARDS_DIR, { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(check.data, null, 2)}\n`);
  console.log(`Wrote ${file}. Read it, edit what you like, set provenance.reviewed to true and run npm run cards:check.`);
}

main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});
