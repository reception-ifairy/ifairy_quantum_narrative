import fs from 'fs';
import os from 'os';
import path from 'path';
import type { AddressInfo } from 'net';
import type { Server } from 'http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startFakeAnthropic } from './fakeAnthropic';
import { startFakeOpenAI } from './fakeOpenAI';
import { ifairyPage, LOCK_TEXT, startFakeUniverse, UNIVERSE_KEY } from './fakeUniverse';
import { unitId } from './fakeCurriculum';

const fake = await startFakeAnthropic();
const fakeU = await startFakeUniverse();
const fakeO = await startFakeOpenAI();
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'ignis-ifairy-'));
process.env.DATA_DIR = DATA;
process.env.ANTHROPIC_BASE_URL = fake.url;
process.env.OPENAI_BASE_URL = fakeO.url;
process.env.ANTHROPIC_API_KEY = 'sk-ant-test-key-0000';
process.env.OPENAI_API_KEY = 'sk-openai-test-0000';
delete process.env.ADMIN_PASSWORD;
delete process.env.UNIVERSE_API_KEY;

const { createApp } = await import('../server/app');
const config = await import('../server/config');
config.saveConfig({
  ...config.getConfig(),
  limits: { actionsPerMinute: 500, imagesPerDay: 10 },
  image: { provider: 'openai', model: 'gpt-image-1' },
  universe: { enabled: true, url: fakeU.url, grant: 'if-ai' },
});
let server: Server;
let base = '';

beforeAll(async () => {
  server = createApp().listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  server.close();
  await Promise.all([fake.close(), fakeU.close(), fakeO.close()]);
});

const call = async (method: string, url: string, body?: unknown) => {
  const res = await fetch(base + url, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: res.status, body: await res.json().catch(() => null) };
};
const lastUserText = () => fake.requests.at(-1)!.body.messages.at(-1).content.at(-1).text as string;
const start = (over: Record<string, unknown> = {}) => {
  fake.enqueue(ifairyPage());
  return call('POST', '/api/story', { world: 'ifairy', adventureId: 'sir-kelvin-rachmus', lang: 'en', heroName: 'Nova', ...over });
};

describe('connecting the Universe', () => {
  it('keeps the Academy closed until it is synced', async () => {
    const worlds = (await call('GET', '/api/worlds')).body;
    expect(worlds.find((w: any) => w.id === 'ifairy')).toMatchObject({ ready: false, adventures: 0 });
    const res = await call('POST', '/api/story', { world: 'ifairy', adventureId: 'sir-kelvin-rachmus', lang: 'en', heroName: 'Nova' });
    expect(res.status).toBe(404);
    expect(fake.requests).toHaveLength(0);
  });

  it('saves the key, tests it with a real search, and syncs from the admin panel', async () => {
    const put = await call('PUT', '/api/admin/config', { keys: { universe: UNIVERSE_KEY } });
    expect(put.body.universeKey).toEqual({ source: 'admin', masked: 'uapi_t…0000' });
    expect(JSON.stringify(put.body)).not.toContain(UNIVERSE_KEY);

    const test = await call('POST', '/api/admin/universe/test', {});
    expect(test.body).toMatchObject({ ok: true, version: '2.2.0-EN', chunks: 1779 });
    expect(fakeU.requests.at(-1)!.url).toBe('/v1/search');

    const sync = await call('POST', '/api/admin/universe/sync');
    expect(sync.body.catalogue.counts).toEqual({ mentor: 12 });
    const worlds = (await call('GET', '/api/worlds')).body;
    expect(worlds.find((w: any) => w.id === 'ifairy')).toMatchObject({ ready: true, adventures: 12, canonVersion: '2.2.0-EN' });
    const cards = (await call('GET', '/api/adventures')).body;
    expect(cards[0]).toMatchObject({ id: 'sir-kelvin-rachmus', kind: 'mentor', order: 1, mentor: { name: 'Sir Kelvin Rachmus', subject: 'mathematics' } });
    expect(Object.keys(cards[0].units)).toEqual(['Y1', 'Y2', 'Y3', 'Y4', 'Y5', 'Y6']);
    expect(cards[0]).not.toHaveProperty('card');

    const status = (await call('GET', '/api/admin/universe/status')).body;
    expect(status.cards.valid).toHaveLength(12);
    expect(status.cards.problems).toEqual([]);
    expect(status.curriculum.key.source).toBe('env');
    const ctest = await call('POST', '/api/admin/universe/curriculum/test', {});
    expect(ctest.body).toMatchObject({ ok: true, year: 'Y3 profile' });

    const preview = await call('GET', '/api/admin/universe/adventures/profesor-verbatim/prompt?lang=pl&year=Y5');
    expect(preview.body.prompt).toContain('You are Profesor Verbatim');
    expect(preview.body.prompt).toContain('Unit: "english Y5 topic 1"');
    expect(preview.body.prompt).toContain('LO-Y5-1: Pupils should be taught english idea 1.');
    expect(preview.body.prompt).toContain('School year: Year 5');
    expect(preview.body.prompt).toContain('"źle", "łatwe"');
    expect(preview.body.prompt).toContain('Phase II, Translation to our world');
    expect(preview.body.prompt).not.toContain('You are IGNIS');
    const homework = await call('GET', '/api/admin/universe/adventures/profesor-verbatim/prompt?lang=en&mode=homework');
    expect(homework.body.prompt).toContain('Never just hand over the final answer.');
  });

  it('keeps Universe settings when other sections are saved, and merges partial sections', async () => {
    await call('PUT', '/api/admin/config', { story: { effort: 'low' } });
    let cfg = (await call('GET', '/api/admin/config')).body;
    expect(cfg.universe).toEqual({ enabled: true, url: fakeU.url, grant: 'if-ai' });
    expect(cfg.universeKey.source).toBe('admin');
    expect(cfg.story.model).toBe('claude-opus-5-5');
    await call('PUT', '/api/admin/config', { universe: { grant: 'book-gm' } });
    cfg = (await call('GET', '/api/admin/config')).body;
    expect(cfg.universe).toEqual({ enabled: true, url: fakeU.url, grant: 'book-gm' });
    expect((await call('PUT', '/api/admin/config', { universe: { url: 'not a url' } })).status).toBe(400);
  });
});

describe('a journey with a mentor', () => {
  let story: any;

  it('starts with the mentor and pins the mentor, year and unit into the story', async () => {
    const res = await start();
    expect(res.status).toBe(200);
    story = res.body;
    expect(story.world).toBe('ifairy');
    expect(Object.keys(story.adventure).sort()).toEqual(['emoji', 'hue', 'id', 'kind', 'mentor', 'order', 'tagline', 'title', 'units', 'version']);
    expect(story).toMatchObject({ year: 'Y3', unitId: unitId('mathematics', 'Y3', 1), mode: 'quest' });
    expect(story.unit).toEqual({ title: 'mathematics Y3 topic 1', year: 'Y3', next: { unitId: unitId('mathematics', 'Y3', 2), title: 'mathematics Y3 topic 2', year: 'Y3' } });
    const root = story.pages[story.currentPageId];
    expect(root.choices.map((c: any) => c.kind)).toEqual(['logos', 'gnosis']);
    expect(root.freeForm).toMatch(/^Use your own words/);
    expect(root.phase).toBe('entry');
    // C1 is the mentor's own page, L1 the first live excerpt; the unknown X9 is dropped.
    expect(root.lore.map((l: any) => l.ref)).toEqual(['ACADEMY:sir-kelvin-rachmus', 'REF:GLOSSARY:terms[9]']);
    expect(root.stats).toEqual({ chaos: 10, karma: 5, mana: 55 });

    const req = fake.requests.at(-1)!.body;
    const system = req.system[0].text as string;
    expect(system).toContain('You are Sir Kelvin Rachmus, Knight of the Equation');
    expect(system).toContain("The realm's law:");
    expect(system).toContain('Unit: "mathematics Y3 topic 1" (Year 3, unit 1;');
    expect(system).toContain('"wrong", "easy", "well done"');
    expect(system).toContain('narration: 80-130 words');
    expect(system).not.toContain('You are IGNIS');
    // The card's welcome opens the journey, with the made-up explorer name.
    expect(lastUserText()).toMatch(/<welcome>[^<]*Nova/);
    expect(system).toContain("Use 'Narrative Portals', not 'Portal Hearts'.");
    expect(system).not.toContain('meatbag');
    expect(system).not.toContain('Grimm');
    expect(system).not.toContain('Nexus of iFairy civilisation'); // live excerpts never go into the cached prompt
    expect(lastUserText()).toContain('<canon_excerpts');
    expect(lastUserText()).toContain('[L1] REF:GLOSSARY:terms[9] — Golden City');
  });

  it('returns only the card of the pinned adventure, not the prompt material', async () => {
    const got = (await call('GET', `/api/story/${story.id}`)).body;
    expect(got.adventure.card).toBeUndefined();
    expect(got.adventure.curriculum).toBeUndefined();
    expect(JSON.stringify(got)).not.toContain("Use 'Narrative Portals', not 'Portal Hearts'.");
    expect(JSON.stringify(got)).not.toContain('Canon text of REF:NARRATIVE_STYLE:safety');
    const saved = JSON.parse(fs.readFileSync(path.join(DATA, 'stories', `${story.id}.json`), 'utf8'));
    expect(saved.adventure.card.id).toBe('sir-kelvin-rachmus');
    expect(saved).toMatchObject({ year: 'Y3', mode: 'quest' });
  });

  it('keeps the system prompt byte-identical across turns, and sends the Universe only canon terms', async () => {
    const firstSystem = fake.requests.at(-1)!.body.system[0].text;
    const root = story.pages[story.currentPageId];
    const note = 'In our world, scientists sort living things into groups by what they have in common.';
    fake.enqueue(ifairyPage({ scene: { location: 'The Golden City', present: ['the Sorting Wind'] }, phase: 'translation', field_note: note }));
    const step = await call('POST', `/api/story/${story.id}/act`, { pageId: root.id, choiceId: root.choices[0].id });
    expect(step.status).toBe(200);
    expect(step.body.page.action).toEqual({ kind: 'logos', label: 'Sort everything that hums into one pile' });
    expect(step.body.page).toMatchObject({ phase: 'translation', fieldNote: note });
    expect(fake.requests.at(-1)!.body.system[0].text).toBe(firstSystem);

    fake.enqueue(ifairyPage());
    const typed = 'my name is Tom 07123456789 and I open the Portal to the Nexus';
    const own = await call('POST', `/api/story/${story.id}/act`, { pageId: step.body.page.id, custom: typed });
    expect(own.status).toBe(200);
    expect(fake.requests.at(-1)!.body.system[0].text).toBe(firstSystem);
    expect(lastUserText()).toContain('IN THEIR OWN WORDS');
    const query = fakeU.searches.at(-1)!;
    expect(query).toContain('Nexus');
    expect(query).not.toMatch(/Tom|0712|name/);
    expect(fakeU.requests.some((r) => r.url === '/v1/search' && /Tom|0712/.test(JSON.stringify(r.body)))).toBe(false);
  });

  it('keeps playing when the Universe is down', async () => {
    fakeU.setDown(true);
    const current = (await call('GET', `/api/story/${story.id}`)).body;
    const page = current.pages[current.currentPageId];
    fake.enqueue(ifairyPage({ lore_refs: ['L1'] }));
    // A term not looked up before, so the 10-minute excerpt cache cannot answer for the Universe.
    const res = await call('POST', `/api/story/${story.id}/act`, { pageId: page.id, custom: 'I ask about the Holographic Memory' });
    fakeU.setDown(false);
    expect(res.status).toBe(200);
    expect(lastUserText()).not.toContain('<canon_excerpts');
    expect(res.body.page.lore).toEqual([]);
  });

  it('puts the canon visual lock in front of a picture with an iFairy, and only then', async () => {
    // The opening page shows only the realm: no iFairy, no lock.
    const plain = await call('POST', `/api/story/${story.id}/page/${story.rootPageId}/image`, {});
    expect(plain.status).toBe(200);
    expect(plain.body.guard).toEqual({ guard: 'not_applicable' });
    expect(fakeO.requests.at(-1)!.body.prompt).toContain('Towers of interlocking geometric crystals');
    expect(fakeO.requests.at(-1)!.body.prompt).not.toContain('SUBJECT SPECIES RULE');

    const cur = (await call('GET', `/api/story/${story.id}`)).body;
    fake.enqueue(ifairyPage({ image_prompt: 'An iFairy Navigator lights the meadow with their wings' }));
    const step = await call('POST', `/api/story/${story.id}/act`, { pageId: cur.currentPageId, custom: 'I ask the Navigator for help' });
    const img = await call('POST', `/api/story/${story.id}/page/${step.body.page.id}/image`, {});
    expect(img.status).toBe(200);
    expect(img.body.guard).toMatchObject({ guard: 'ifairy_visual_lock', canonVersion: '2.2.0-EN' });
    const prompt = fakeO.requests.at(-1)!.body.prompt as string;
    expect(prompt.startsWith(`${LOCK_TEXT}\n\nSUBJECT:\n`)).toBe(true);
    expect(prompt).toContain('An iFairy Navigator lights the meadow');

    // The mentor by name is an iFairy too, and is drawn from their card.
    fake.enqueue(ifairyPage({ image_prompt: 'Sir Kelvin Rachmus points at a glowing triangle' }));
    const next = await call('POST', `/api/story/${story.id}/act`, { pageId: step.body.page.id, custom: 'I look at the triangle' });
    const mimg = await call('POST', `/api/story/${story.id}/page/${next.body.page.id}/image`, {});
    expect(mimg.body.guard).toMatchObject({ guard: 'ifairy_visual_lock' });
    expect(fakeO.requests.at(-1)!.body.prompt).toContain('Sir Kelvin Rachmus, an iFairy:');
  });

  it('never gives IGNIS or Krasnoludki the iFairy lock, and refuses an iFairy picture without it', async () => {
    fake.enqueue(ifairyPage({ image_prompt: 'IGNIS, a small flying book-robot with a glowing screen face, an ember antenna and wings of luminous circuitry, waves at two Krasnoludki holding idea-balloons' }));
    const halls = await call('POST', '/api/story', { world: 'ifairy', adventureId: 'lumina', lang: 'en', heroName: 'Nova' });
    const img = await call('POST', `/api/story/${halls.body.id}/page/${halls.body.rootPageId}/image`, {});
    expect(img.body.guard).toEqual({ guard: 'not_applicable' });
    expect(fakeO.requests.at(-1)!.body.prompt).not.toContain('SUBJECT SPECIES RULE');

    // A story pinned to a snapshot without the lock cannot illustrate an iFairy.
    const file = path.join(DATA, 'stories', `${halls.body.id}.json`);
    const { getStory } = await import('../server/story/store');
    const live = getStory(halls.body.id)!;
    delete live.adventure!.imageLock;
    live.pages[live.rootPageId].imagePrompt = 'A Tinkermaster greets the Krasnoludki';
    live.pages[live.rootPageId].imageUrl = null;
    const refused = await call('POST', `/api/story/${halls.body.id}/page/${halls.body.rootPageId}/image`, {});
    expect(refused.status).toBe(503);
    expect(refused.body.error).toMatch(/visual lock/);
    expect(fs.existsSync(file)).toBe(true);
  });

  it('refuses a real-looking name, a mentor that is not synced, and a unit off the course', async () => {
    const bad = await call('POST', '/api/story', { world: 'ifairy', adventureId: 'sir-kelvin-rachmus', lang: 'en', heroName: 'my name is Tom' });
    expect(bad.status).toBe(400);
    expect(bad.body.error).toMatch(/made-up explorer name/);
    expect((await call('POST', '/api/story', { world: 'ifairy', adventureId: 'nope', lang: 'en', heroName: 'Nova' })).status).toBe(404);
    const off = await call('POST', '/api/story', { world: 'ifairy', adventureId: 'lumina', lang: 'en', heroName: 'Nova', year: 'Y2', unitId: unitId('mathematics', 'Y2', 1) });
    expect(off.status).toBe(404);
    expect(off.body.error).toMatch(/not on this mentor's course/);
    expect((await call('POST', '/api/story', { world: 'ifairy', adventureId: 'lumina', lang: 'en', heroName: 'Nova', year: 'Y9' })).status).toBe(400);
  });

  it('caps a page: no deaths, at most three options, forces only', async () => {
    const res = await start({ adventureId: 'lady-historia', year: 'Y6' });
    expect(res.body.unitId).toBe(unitId('history', 'Y6', 1));
    const root = res.body.pages[res.body.currentPageId];
    fake.enqueue(ifairyPage({ ending: { type: 'death', title: 'Gone' }, choices: [{ label: 'x', kind: 'sudo' }] }));
    const end = await call('POST', `/api/story/${res.body.id}/act`, { pageId: root.id, choiceId: root.choices[0].id });
    expect(end.body.page.ending).toEqual({ type: 'canon', title: 'Gone' });
    expect(end.body.page.choices).toEqual([]);
    expect(end.body.page.freeForm).toBeUndefined();
  });
});

describe('homework help', () => {
  it('sends the photo of the task first and tells the mentor it may be homework', async () => {
    const res = await start({ adventureId: 'sir-kelvin-rachmus', strongest: 'logos', year: 'Y4', mode: 'homework' });
    expect(res.status).toBe(200);
    expect(res.body.mode).toBe('homework');
    const system = fake.requests.at(-1)!.body.system[0].text as string;
    expect(system).toContain('Mode: Homework help');
    expect(system).toContain('Gentle Nudge');
    expect(lastUserText()).toContain('LEARNING STYLE: the explorer likes to learn through Logos');
    fake.enqueue(ifairyPage({ artifact_description: 'a worksheet of fraction sums', phase: 'entry' }));
    const photo = { mime: 'image/jpeg', data: Buffer.from('fake jpeg').toString('base64') };
    const step = await call('POST', `/api/story/${res.body.id}/act`, { pageId: res.body.currentPageId, custom: 'Can you help me with this?', image: photo });
    expect(step.status).toBe(200);
    const last = fake.requests.at(-1)!.body.messages.at(-1).content;
    expect(last[0]).toMatchObject({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg' } });
    expect(last.at(-1).text).toContain('photo of their homework');
    expect(step.body.page.inventory).toContain('🖼 a worksheet of fraction sums');
  });
});
