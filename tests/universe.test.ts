import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterAll, describe, expect, it } from 'vitest';
import { CHECKLIST_LINE, startFakeUniverse, UNIVERSE_KEY } from './fakeUniverse';

const fake = await startFakeUniverse();
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ignis-universe-'));
delete process.env.UNIVERSE_API_KEY;

const config = await import('../server/config');
const { searchCanonSafe, universe } = await import('../server/universe/client');
const { mentorPage, splitChecklist, syncCatalogue } = await import('../server/universe/catalogue');
const { getSnapshot, listCards } = await import('../server/universe/store');
const { buildLoreQuery, whitelistFor } = await import('../server/universe/terms');
const { loadCards } = await import('../server/cards/registry');
const { CURRICULUM_VERSION, unitId } = await import('./fakeCurriculum');

config.saveConfig({ ...config.getConfig(), keys: { universe: UNIVERSE_KEY }, universe: { enabled: true, url: fake.url, grant: 'if-ai' } });
afterAll(() => fake.close());

const { cards } = loadCards();

describe('the Academy catalogue', () => {
  it('has one valid mentor card per subject in the repo', () => {
    expect(cards.length).toBeGreaterThanOrEqual(12);
    expect(new Set(cards.map((c) => c.subject)).size).toBe(cards.length);
    expect(cards.map((c) => c.subject)).toEqual(expect.arrayContaining(['mathematics', 'english', 'science']));
  });

  it("composes the mentor's own page from the card", () => {
    const rachmus = cards.find((c) => c.id === 'sir-kelvin-rachmus')!;
    const page = mentorPage(rachmus);
    expect(page).toMatch(/^Sir Kelvin Rachmus, .*: the iFairy Academy mentor of Mathematics\./);
    expect(page).toContain(`Realm: ${rachmus.domain.name.en}.`);
    expect(page).toContain(rachmus.assistants[0].name);
  });

  it('splits the consistency checklist into its ten rules', () => {
    const items = splitChecklist(CHECKLIST_LINE);
    expect(items).toHaveLength(10);
    expect(items[5]).toBe('Ascension = invitation, never abduction; respect Narrative Integrity.');
  });
});

describe('sync', () => {
  it('freezes every mentor with their curriculum and the canon they teach in', async () => {
    const cat = await syncCatalogue();
    expect(cat.canonVersion).toBe('2.2.0-EN');
    expect(cat.report.filter((r) => r.status === 'failed')).toHaveLength(0);
    expect(cat.report.filter((r) => r.status === 'new')).toHaveLength(cards.length);

    const list = listCards();
    expect(list).toHaveLength(cards.length);
    // Subject-dictionary order: mathematics first, then English.
    expect(list.slice(0, 2).map((c) => c.id)).toEqual(['sir-kelvin-rachmus', 'profesor-verbatim']);
    expect(list[0]).toMatchObject({ kind: 'mentor', order: 1, title: { en: 'Sir Kelvin Rachmus' }, mentor: { subject: 'mathematics', subjectLabel: { en: 'Mathematics' } } });
    expect(list[0].units.Y3!.map((u) => u.unitId)).toEqual([unitId('mathematics', 'Y3', 1), unitId('mathematics', 'Y3', 2), unitId('mathematics', 'Y3', 3)]);
    // The home screen card carries no prompt material.
    expect(list[0]).not.toHaveProperty('card');
    expect(list[0]).not.toHaveProperty('curriculum');

    const snap = getSnapshot('profesor-verbatim')!;
    expect(snap.curriculumVersion).toBe(CURRICULUM_VERSION);
    expect(Object.keys(snap.curriculum)).toEqual(['Y1', 'Y2', 'Y3', 'Y4', 'Y5', 'Y6']);
    expect(snap.curriculum.Y4!.profile).toMatchObject({ year: 'Y4', level: 2, avoidPhrases: { en: ['wrong', 'easy', 'well done'] } });
    expect(snap.curriculum.Y4!.units[0].objectives).toEqual([{ loCode: 'LO-Y4-1', statement: 'Pupils should be taught english idea 1.' }]);
    expect(snap.checklist).toHaveLength(10);
    expect(snap.sources[0]).toMatchObject({ handle: 'C1', ref: 'ACADEMY:profesor-verbatim', title: 'iFairy Academy: Profesor Verbatim' });
    expect(snap.sources.map((s) => s.ref)).toContain('REF:NARRATIVE_STYLE:safety:privacy_rule');
    // The canon narrator's own persona is not part of the Academy: the mentor narrates.
    expect(snap.sources.map((s) => s.ref)).not.toContain('REF:NARRATIVE_STYLE:narrator');
    // Assistants are iFairy NPCs (with their secrets), next to the canon Tinkermasters.
    const assistants = snap.npcs!.filter((n) => n.role.includes('assistant to Profesor Verbatim'));
    expect(assistants.length).toBe(snap.card.assistants.length);
    expect(assistants.every((n) => n.tier === 'ifairy')).toBe(true);
    expect(assistants.some((n) => n.secret)).toBe(true);
    expect(snap.npcs!.map((n) => n.name)).toContain('Axioma');
    expect(snap.imageLock?.text).toMatch(/^SUBJECT SPECIES RULE/);
    expect(snap.version).toMatch(/^2\.2\.0-EN\+cv123456#[0-9a-f]{8}$/);
  });

  it('is stable: unchanged inputs keep the version, a canon edit makes a new one', async () => {
    const before = getSnapshot('lumina')!.version;
    expect((await syncCatalogue()).report.find((r) => r.id === 'lumina')!.status).toBe('unchanged');
    fake.setRef('REF:NARRATIVE_STYLE:safety', { text: 'Canon text of REF:NARRATIVE_STYLE:safety, revised.' });
    const row = (await syncCatalogue()).report.find((r) => r.id === 'lumina')!;
    expect(row.status).toBe('changed');
    expect(row.version).not.toBe(before);
  });

  it('fails closed when a canon REF lands on another node, keeping the last good snapshots', async () => {
    const good = getSnapshot('virtuoso')!.version;
    fake.setRef('REF:FOUNDATIONS:CANON_LOCK', { id: 'FOUNDATIONS:/cross_references' });
    await expect(syncCatalogue()).rejects.toThrow(/expected FOUNDATIONS:\/CANON_LOCK/);
    expect(getSnapshot('virtuoso')!.version).toBe(good);
    fake.setRef('REF:FOUNDATIONS:CANON_LOCK', { id: 'FOUNDATIONS:/CANON_LOCK' });
  });

  it('keeps each mentor\'s last snapshot when the curriculum is down, and says why', async () => {
    const good = getSnapshot('technotron')!.version;
    fake.setCurriculumDown(true);
    const cat = await syncCatalogue();
    fake.setCurriculumDown(false);
    const row = cat.report.find((r) => r.id === 'technotron')!;
    expect(row.status).toBe('failed');
    expect(row.detail).toMatch(/Curriculum error 503|curriculum/i);
    expect(getSnapshot('technotron')!.version).toBe(good);
  });

  it('serves no snapshot of a retired Edu-Verse world', async () => {
    const { writeCatalogue, getCatalogue } = await import('../server/universe/store');
    const cat = getCatalogue()!;
    const old = { ...cat, adventures: { ...cat.adventures, 'world-loopia': { ...cat.adventures.lumina, file: 'world-loopia@00000000.json' } } };
    fs.mkdirSync(path.join(process.env.DATA_DIR!, 'universe', 'snapshots'), { recursive: true });
    fs.writeFileSync(path.join(process.env.DATA_DIR!, 'universe', 'snapshots', 'world-loopia@00000000.json'), JSON.stringify({ id: 'world-loopia', kind: 'world', order: 2 }));
    writeCatalogue(old);
    expect(getSnapshot('world-loopia')).toBeNull();
    expect(listCards().map((c) => c.id)).not.toContain('world-loopia');
    writeCatalogue(cat);
  });
});

describe('client', () => {
  it('explains a wrong key and a grant the key may not use', async () => {
    await expect(universe.health({ key: 'uapi_wrong' })).rejects.toThrow(/did not accept the key/);
    fake.setAllowedGrants(['story-guide']);
    await expect(universe.search('Golden City', 1)).rejects.toThrow(/not allowed to use that grant/);
    fake.setAllowedGrants(['if-ai', 'book-gm']);
  });

  it('keeps only relevant excerpts, caches them, and degrades to nothing', async () => {
    const first = await searchCanonSafe(['Golden City', 'Nexus']);
    expect(first.map((e) => e.title)).toEqual(['Golden City', 'Narrative Portals']);
    expect(first[0].ref).toBe('REF:GLOSSARY:terms[9]');
    const calls = fake.searches.length;
    await searchCanonSafe(['Golden City', 'Nexus']);
    expect(fake.searches.length).toBe(calls);

    fake.setDown(true);
    expect(await searchCanonSafe(['Holographic Memory'])).toEqual([]);
    fake.setDown(false);
    config.saveConfig({ ...config.getConfig(), universe: { ...config.getConfig().universe, enabled: false } });
    expect(await searchCanonSafe(['Holographic Memory'])).toEqual([]);
    config.saveConfig({ ...config.getConfig(), universe: { ...config.getConfig().universe, enabled: true } });
  });
});

describe('lore queries', () => {
  it('are built only from canon terms, never from what the player typed', () => {
    const snap = getSnapshot('architectus')!;
    const whitelist = whitelistFor(snap);
    const typed = 'my name is Tom 07123456789, I live at 12 Oak Road. Take me to the Golden City and the Złote Miasto Nexus!';
    const terms = buildLoreQuery(snap, null, typed);
    expect(terms).toContain('Golden City');
    expect(terms).toContain('Nexus');
    expect(terms.every((t) => whitelist.includes(t))).toBe(true);
    expect(terms.join(' ')).not.toMatch(/Tom|0712|Oak|name/);
    expect(terms.length).toBeLessThanOrEqual(8);
  });

  it('follow the scene of the previous page and the lore anchors', () => {
    const snap = getSnapshot('sir-kelvin-rachmus')!;
    const assistant = snap.card.assistants[0].name;
    const parent = { scene: { location: snap.card.domain.name.en, present: [assistant, 'a stranger called Bob'] } } as any;
    const terms = buildLoreQuery(snap, parent, 'I look around');
    expect(terms).toEqual(expect.arrayContaining([assistant, snap.card.domain.name.en, 'cybermagic']));
    expect(buildLoreQuery(snap, null, '')).toEqual(['cybermagic', 'Tinkermasters', 'Narrative Portals']);
    expect(terms.join(' ')).not.toMatch(/Bob/);
  });
});
