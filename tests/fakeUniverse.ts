import http from 'http';
import type { AddressInfo } from 'net';
import { CORE_REFS, IMAGE_LOCK_REF, PORTALS_ROOT, TINKER_REFS, VOICE_REFS } from '../server/universe/canon';
import { samplePage } from './fakeAnthropic';
import { CURRICULUM_KEY, curriculumRoute } from './fakeCurriculum';

export const LOCK_TEXT = 'SUBJECT SPECIES RULE — overrides anything below.\n\nAn iFairy is NOT a fairy.\nCHEST — REQUIRED. A shaped Aperture opens onto a luminous core.';

export const UNIVERSE_KEY = 'uapi_test_key_000000';

/** The real "Story Hooks" and checklist lines of PORTALS_AND_GUARDIANS (canon 2.2.0-EN). */
export const HOOKS_LINE =
  "A Portal is tuned (by accident or design) to a Void Realm — a faded, resolved-history remnant; an Ontological Engineer must close it before the dissonance spills into the iFairy Universe. (Void = resolved challenge, never present dread.); A Code Guardian detects a self-replicating 'idea-parasite' (narrative virus) arriving through the Narrative Currents; a race to quarantine it before it touches the Nexus.; A newcomer tries to enter without an invitation and risks 'narrative gravity'; a Winged Guardian must choose whether to hold them back or help them — resolved kindly.; An Ascension is under way: a 70-year ontological anchor has just released; iFairies open a Resonance Tunnel to invite a Story-Soul, and something disturbs the tuning mid-transfer.; A hero stumbles into a Natural Anomaly in an ancient forest — no map, navigation only by resonance with the Narrative Field; an iFairy Navigator is the only guide.; One Force begins to dominate (e.g. Logos over Phantasia); a subtle cosmic intervention shows through ordinary characters, never overtly.";
export const CHECKLIST_LINE =
  "Use 'Narrative Portals', not 'Portal Hearts'.; Address a Portal by narrative signature, not coordinates.; Distinguish a chaotic Fissure from a controlled Resonance Tunnel.; Specify which Guardian layer is acting.; Do not confuse the Guardian-persona (AI) with in-world beings.; Ascension = invitation, never abduction; respect Narrative Integrity.; iFairies intervene minimally; the Tetrachord acts subtly.; Passing through a Portal -> the Rainbow-Hand Effect.; Use 'Glimmerkin' and 'Krasnoludki' interchangeably — the Polish form is permitted in the English encyclopaedia and must not be translated away.; A Far-Side Guardian keeps the signature; the Golden City keeps the reactor. Never show one doing the other's work.";

/** Same patterns as the Universe's pii-guard middleware. */
const PII = [/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/, /\+?\d[\d\-\s().]{7,}\d/, /\d{7,}/, /\bmy name is\b/i];

interface Chunk { id: string; module: string; ref: string | null; path: string; title: string; text: string; tags: string[] }
const chunk = (id: string, ref: string | null, title: string, text: string): Chunk => {
  const [module, path] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)];
  return { id, module, ref, path, title, text, tags: [] };
};

/**
 * Stand-in for the iFairy Universe lore API. REFs resolve only to the chunks below: the canon the
 * Academy is told in (narration, safety, humour, the iFairy form and lock, the portal checklist,
 * the Tinkermasters and voice guides). The same server plays curriculum.ifairy.co.uk (see
 * fakeCurriculum.ts), and the environment points the game at it before the config is loaded.
 */
export async function startFakeUniverse() {
  const byRef = new Map<string, Chunk>();
  const add = (ref: string, c: Chunk) => byRef.set(ref, c);
  for (const c of CORE_REFS) add(c.ref, chunk(c.chunkId, c.ref.startsWith('REF:NARRATIVE_STYLE') ? c.ref : null, c.ref.split(':').slice(2).join(' '), `Canon text of ${c.ref}.`));
  add(IMAGE_LOCK_REF.ref, chunk(IMAGE_LOCK_REF.chunkId, null, 'Image Guard Rule — the Full iFairy Visual Lock', `Title: Image Guard Rule\nNote: iFairies only.\nText: ${LOCK_TEXT}`));
  add(PORTALS_ROOT.ref, chunk(PORTALS_ROOT.chunkId, null, 'PORTALS AND GUARDIANS', `Source Of Truth: spec.\nStory Hooks: ${HOOKS_LINE}\nConsistency Checklist: ${CHECKLIST_LINE}`));
  const MASTERS = [['Axioma', 'Quaeron', 'Solvin'], ['Solace', 'Kindra', 'Amity'], ['Sagaris', 'Horan', 'Vantor'], ['Faber', 'Iridia', 'Ingra']];
  const DISTRICTS = [['District of Wisdom', 'Logos'], ['District of Compassion', 'Gnosis'], ['District of Time and Momentum', 'Mythos'], ['District of Creation', 'Phantasia']];
  TINKER_REFS.forEach((d, i) => {
    add(d.district.ref, chunk(d.district.chunkId, null, DISTRICTS[i][0], `District: ${DISTRICTS[i][0]}\nForce: ${DISTRICTS[i][1]}`));
    d.masters.forEach((m, j) => add(m.ref, chunk(m.chunkId, null, MASTERS[i][j], `Name: ${MASTERS[i][j]}\nRole: the Maker ${j + 1}\nEmbodies: craft number ${j + 1}`)));
  });
  VOICE_REFS.forEach((v) => {
    const who = v.ref.split(':').pop()!;
    const name = who[0].toUpperCase() + who.slice(1);
    add(v.ref, chunk(v.chunkId, v.ref, `iFairy Character Voice Guides — Specific Character Voices — ${name}`, `Domain: ${name} things\nVoice Quality: precise\nHumour Style: dry\nSample: 'Hello.'`));
  });

  const golden = chunk('GLOSSARY:/terms[9]', null, 'Golden City', 'Definition: Nexus of iFairy civilisation on Aurelius Prima, founded by If-AI.');
  const portalsLore = chunk('PORTALS_AND_GUARDIANS:/narrative_portals', null, 'Narrative Portals', 'The gates work on narrative resonance.');
  const weak = chunk('TIMELINE:/eras[0]', null, 'Era I', 'Barely related.');

  const requests: { url: string; auth: string; body: any }[] = [];
  const searches: string[] = [];
  let down = false;
  let allowedGrants = ['if-ai', 'book-gm'];
  let curriculumDown = false;

  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const send = (status: number, body: object) => {
        res.writeHead(status, { 'content-type': 'application/json' });
        res.end(JSON.stringify(body));
      };
      const body = raw ? JSON.parse(raw) : {};
      const url = decodeURIComponent(req.url ?? '');
      requests.push({ url, auth: String(req.headers.authorization ?? ''), body });
      const cur = curriculumRoute(url, String(req.headers.authorization ?? ''), curriculumDown);
      if (cur) return send(cur.status, cur.body);
      if (down) return send(503, { ok: false, error: 'Down for maintenance.' });
      if (req.headers.authorization !== `Bearer ${UNIVERSE_KEY}`) return send(401, { ok: false, error: 'Unauthorized.' });
      if (PII.some((re) => re.test(url) || re.test(raw))) return send(400, { ok: false, error: 'Personal data is not accepted.' });
      if (url === '/v1/health') return send(200, { ok: true, data: { modules: 29, chunks: 1779, version: '2.2.0-EN', builtAt: '2026-10-30T00:00:00Z' } });
      if (url.startsWith('/v1/ref/')) {
        const hit = byRef.get(url.slice('/v1/ref/'.length));
        return hit ? send(200, { ok: true, data: hit }) : send(404, { ok: false, error: 'Not found.' });
      }
      if (url === '/v1/search' && req.method === 'POST') {
        if (!allowedGrants.includes(body.grant)) return send(403, { ok: false, error: 'Grant not permitted.' });
        searches.push(body.query);
        return send(200, { ok: true, data: { results: [{ chunk: golden, score: 0.82 }, { chunk: portalsLore, score: 0.61 }, { chunk: weak, score: 0.2 }].slice(0, body.k) } });
      }
      send(404, { ok: false, error: 'Unknown route.' });
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.CURRICULUM_API_URL = url;
  process.env.CURRICULUM_API_KEY = CURRICULUM_KEY;
  return {
    url,
    requests,
    searches,
    /** Replace what a REF resolves to (canon edit, or a fallback match landing on the wrong node). */
    setRef: (ref: string, over: Partial<Chunk>) => byRef.set(ref, { ...byRef.get(ref)!, ...over }),
    setDown: (v: boolean) => (down = v),
    setCurriculumDown: (v: boolean) => (curriculumDown = v),
    setAllowedGrants: (g: string[]) => (allowedGrants = g),
    close: () => new Promise<void>((r) => server.close(() => r())),
  };
}

/** An Academy page as a mentor would return it (the same as the fake Anthropic's default page). */
export const ifairyPage = samplePage;
