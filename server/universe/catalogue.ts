import { createHash } from 'crypto';
import { universe, UniverseError, type Chunk } from './client';
import { CORE_REFS, IMAGE_LOCK_REF, PORTALS_ROOT, TINKER_REFS, VOICE_REFS } from './canon';
import { getCatalogue, writeCatalogue, writeSnapshot, type Catalogue, type SyncRow } from './store';
import { curriculum } from '../curriculum/client';
import { loadCards } from '../cards/registry';
import { SUBJECTS, YEARS, type MentorCard, type YearLabel } from '../../shared/cards';
import type { AdventureSnapshot, CanonPassage, NpcCard, YearBrief } from '../../shared/universe';

/** Canon terms every mentor's journey may look up live. */
const LORE_TERMS = ['cybermagic', 'Tinkermasters', 'Narrative Portals'];

/** JSON with sorted keys, so the content hash does not depend on property order. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`).join(',')}}`;
  }
  return JSON.stringify(v);
}

/** Fetches a REF and insists it landed on the expected chunk; the Universe's fallback match is fuzzy. */
async function fetchExact(ref: string, chunkId: string): Promise<Chunk> {
  const chunk = await universe.ref(ref);
  if (chunk.id !== chunkId) throw new UniverseError(`${ref} resolved to ${chunk.id}, expected ${chunkId}.`, 409);
  return chunk;
}

/** The value of a "Name: value" line in a chunk's text. */
function field(text: string, name: string): string | null {
  const line = text.split('\n').find((l) => l.startsWith(`${name}:`));
  return line ? line.slice(name.length + 1).trim() : null;
}

/** Checklist items end with a full stop; a "; " inside an item is not preceded by one. */
export const splitChecklist = (line: string) => line.split(/(?<=\.)\s*;\s+/).map((s) => s.trim()).filter(Boolean);

const slug = (s: string) => s.toLowerCase().replace(/^(?:an?|the)\s+/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** The Tinkermasters and voice guides, as NPC cards. Fails soft: without them, mentors keep their own assistants. */
async function canonNpcs(): Promise<{ cards: NpcCard[]; error?: string }> {
  try {
    const cards: NpcCard[] = [];
    for (const d of TINKER_REFS) {
      const district = await fetchExact(d.district.ref, d.district.chunkId);
      const [name, force] = [field(district.text, 'District') ?? district.title ?? '', field(district.text, 'Force') ?? ''];
      for (const m of d.masters) {
        const c = await fetchExact(m.ref, m.chunkId);
        const who = field(c.text, 'Name') ?? c.title ?? '';
        const embodies = field(c.text, 'Embodies') ?? '';
        cards.push({ id: slug(who), name: who, tier: 'ifairy', role: `${field(c.text, 'Role') ?? 'Tinkermaster'}, a Tinkermaster of the ${name} (${force})`, voice: `Embodies ${embodies}.`, knows: [name, force, embodies].filter(Boolean), ref: m.ref });
      }
    }
    for (const v of VOICE_REFS) {
      const c = await fetchExact(v.ref, v.chunkId);
      const who = (c.title ?? '').split('—').pop()!.trim().replace(/^If Ai$/, 'If-AI');
      const domain = field(c.text, 'Domain') ?? '';
      cards.push({ id: slug(who), name: who, tier: 'ifairy', role: domain, voice: [field(c.text, 'Voice Quality'), field(c.text, 'Humour Style') && `humour: ${field(c.text, 'Humour Style')}`, field(c.text, 'Sample') && `e.g. ${field(c.text, 'Sample')}`].filter(Boolean).join('; '), knows: [domain], ref: v.ref });
    }
    return { cards };
  } catch (e) {
    return { cards: [], error: (e as Error).message };
  }
}

/** The mentor's assistants as NPC cards, with any authored secret attached. */
export function assistantCards(card: MentorCard): NpcCard[] {
  return card.assistants.map((a, i) => ({
    id: slug(a.name) || `assistant-${i}`,
    name: a.name,
    tier: 'ifairy',
    assistant: true,
    role: `${a.role} (assistant to ${card.name}, champions ${a.force})`,
    voice: `${a.voice}; quirk: ${a.quirk}`,
    knows: [card.domain.name.en, SUBJECTS[card.subject]?.en ?? card.subject],
    ...(a.secret ? { secret: { id: `S${i + 1}`, text: a.secret.text, trust: a.secret.trust } } : {}),
  }));
}

const passage = (chunk: Chunk, ref: string): Omit<CanonPassage, 'handle'> => ({ ref: chunk.ref || ref, title: chunk.title ?? '', text: chunk.text });

/** The mentor's own page [C1], composed from the card: who they are, their realm and how they teach. */
export function mentorPage(card: MentorCard): string {
  const list = (xs: string[]) => xs.map((x) => `- ${x}`).join('\n');
  return [
    `${card.name}, ${card.title.en}: the iFairy Academy mentor of ${SUBJECTS[card.subject]?.en ?? card.subject}.`,
    `Realm: ${card.domain.name.en}. ${card.domain.setting}`,
    `The realm's law: ${card.domain.law}`,
    `Form: ${card.look.form} Palette: ${card.look.palette}. Signature: ${card.look.signature}`,
    `Voice: ${card.voice.style}\nHumour: ${card.voice.humour}\nCatchphrases:\n${list(card.voice.catchphrases)}`,
    `Personality:\n${list(card.personality)}\nMotivations:\n${list(card.motivations)}`,
    `Cybermagic: ${card.cybermagic.concept}\nAbilities:\n${list(card.cybermagic.abilities.map((x) => `${x.name}: ${x.effect} (teaches ${x.teaches})`))}\nLimits:\n${list(card.cybermagic.limits)}`,
    `Assistants:\n${list(card.assistants.map((x) => `${x.name} (${x.force}): ${x.role}. Voice: ${x.voice}. Quirk: ${x.quirk}`))}`,
    `Pedagogy: ${card.pedagogy.philosophy}\nMechanics:\n${list(card.pedagogy.mechanics.map((m) => `${m.name}: ${m.how}`))}\nMistakes: ${card.pedagogy.mistakes}\nRewards: ${card.pedagogy.rewards}`,
  ].join('\n\n');
}

/** The visual lock text: everything after the chunk's "Text:" label. Absent if the canon lacks it. */
async function imageLock(): Promise<AdventureSnapshot['imageLock']> {
  try {
    const c = await fetchExact(IMAGE_LOCK_REF.ref, IMAGE_LOCK_REF.chunkId);
    const at = c.text.indexOf('\nText: ');
    const text = at >= 0 ? c.text.slice(at + '\nText: '.length).trim() : '';
    return text.startsWith('SUBJECT SPECIES RULE') ? { text, ref: IMAGE_LOCK_REF.ref } : undefined;
  } catch {
    return undefined;
  }
}

type Curriculum = AdventureSnapshot['curriculum'];

export function buildSnapshot(card: MentorCard, order: number, course: Curriculum, curriculumVersion: string, core: Omit<CanonPassage, 'handle'>[], checklist: string[], canonVersion: string, npcs: NpcCard[], lock: AdventureSnapshot['imageLock']): AdventureSnapshot {
  const own = { ref: `ACADEMY:${card.id}`, title: `iFairy Academy: ${card.name}`, text: mentorPage(card) };
  const assistants = assistantCards(card);
  const body = {
    id: card.id, kind: 'mentor' as const, order, emoji: card.emoji, hue: card.hue,
    title: { en: card.name, pl: card.name }, tagline: card.tagline,
    mentor: { name: card.name, title: card.title, subject: card.subject, subjectLabel: SUBJECTS[card.subject] ?? { en: card.subject, pl: card.subject }, domain: card.domain.name },
    units: Object.fromEntries(Object.entries(course).map(([y, v]) => [y, v!.units.map(({ unitId, year, order: o, title, summary }) => ({ unitId, year, order: o, title, summary }))])),
    card, curriculum: course, curriculumVersion,
    setting: `${card.domain.name.en}, the realm of ${card.name}: ${card.domain.setting}`,
    cast: card.assistants.map((a) => `${a.name}, ${a.role}`),
    loreTerms: LORE_TERMS, art: card.domain.art,
    sources: [own, ...core].map((p, i) => ({ handle: `C${i + 1}`, ...p })), checklist, canonVersion,
    npcs: [...assistants, ...npcs.filter((n) => !assistants.some((a) => a.id === n.id))],
    ...(lock ? { imageLock: lock } : {}),
  };
  const hash = createHash('sha256').update(stable(body)).digest('hex');
  return { ...body, hash, version: `${canonVersion}+${curriculumVersion.slice(0, 8)}#${hash.slice(0, 8)}` };
}

/** The six year profiles, fetched once per sync. A missing profile leaves that year on safe defaults. */
async function yearProfiles(): Promise<Partial<Record<YearLabel, YearBrief>>> {
  const out: Partial<Record<YearLabel, YearBrief>> = {};
  await Promise.all(YEARS.map(async (y) => {
    try {
      out[y] = await curriculum.year(y);
    } catch {
      /* the prompt falls back to its own defaults for this year */
    }
  }));
  return out;
}

/** One subject's Year 1–6 units. Fails if the curriculum gives none at all, so the old snapshot stays. */
async function courseFor(subject: string, profiles: Partial<Record<YearLabel, YearBrief>>): Promise<{ course: Curriculum; version: string }> {
  const course: Curriculum = {};
  let version = '';
  for (const y of YEARS) {
    const { version: v, units } = await curriculum.units(subject, y);
    version ||= v;
    if (units.length) course[y] = { profile: profiles[y] ?? null, units: units.sort((a, b) => a.order - b.order) };
  }
  if (!Object.keys(course).length) throw new UniverseError(`The curriculum has no Year 1–6 units for "${subject}".`, 404);
  return { course, version };
}

async function run(): Promise<Catalogue> {
  const health = await universe.health();
  const core = (await Promise.all(CORE_REFS.map((c) => fetchExact(c.ref, c.chunkId)))).map((c, i) => passage(c, CORE_REFS[i].ref));
  const portals = await fetchExact(PORTALS_ROOT.ref, PORTALS_ROOT.chunkId);
  const checklistLine = field(portals.text, 'Consistency Checklist');
  if (!checklistLine) throw new UniverseError('The portal consistency checklist is missing from the canon.', 409);
  const checklist = splitChecklist(checklistLine);
  const npcs = await canonNpcs();
  const lock = await imageLock();
  const profiles = await yearProfiles();
  const { cards, problems } = loadCards();
  const subjectOrder = Object.keys(SUBJECTS);
  cards.sort((a, b) => subjectOrder.indexOf(a.subject) - subjectOrder.indexOf(b.subject));

  const prev = getCatalogue();
  const next: Catalogue = { canonVersion: health.version, builtAt: health.builtAt, syncedAt: Date.now(), adventures: {}, report: [] };
  for (const p of problems) next.report.push({ id: p.file, status: 'failed', detail: `Card: ${p.message}` });
  for (const [i, card] of cards.entries()) {
    const before = prev?.adventures[card.id];
    try {
      const { course, version } = await courseFor(card.subject, profiles);
      const snap = buildSnapshot(card, i + 1, course, version, core, checklist, health.version, npcs.cards, lock);
      next.adventures[card.id] = { file: writeSnapshot(snap), hash: snap.hash, version: snap.version };
      const status: SyncRow['status'] = !before ? 'new' : before.hash === snap.hash ? 'unchanged' : 'changed';
      const notes = [npcs.error && `Canon NPCs unavailable: ${npcs.error}`, Object.keys(profiles).length < YEARS.length && 'Some year profiles are missing; those years use defaults.'].filter(Boolean);
      next.report.push({ id: card.id, status, version: snap.version, ...(notes.length ? { detail: notes.join(' ') } : {}) });
    } catch (e) {
      // Fail closed per mentor: keep what was synced before, or leave them out.
      if (before) next.adventures[card.id] = before;
      next.report.push({ id: card.id, status: 'failed', version: before?.version, detail: (e as Error).message });
    }
  }
  writeCatalogue(next);
  return next;
}

let running: Promise<Catalogue> | null = null;

/** Freezes every mentor, with their curriculum and the canon they teach in, into a snapshot. One at a time. */
export async function syncCatalogue(): Promise<Catalogue> {
  if (running) throw new UniverseError('A sync is already running.', 409);
  running = run();
  try {
    return await running;
  } finally {
    running = null;
  }
}
