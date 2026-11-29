import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { balance, dropTrailingCommas, flattenByKey, legacyCardDigest, legacyModules, parseLoose } from '../server/cards/legacy';
import { loadCards } from '../server/cards/registry';
import { MentorCard } from '../shared/cards';
import { avoidedPhrases, lintPage } from '../server/gm/safety';

const legacy = (f: string) => fs.readFileSync(path.join('content/legacy', f), 'utf8');

describe('legacy files', () => {
  it('drops trailing commas and stray or missing brackets', () => {
    expect(JSON.parse(dropTrailingCommas('{"a": [1, 2,], "b": "x,}",}'))).toEqual({ a: [1, 2], b: 'x,}' });
    // A stray "}" that would end the root early while the text goes on.
    expect(JSON.parse(balance('{"a": {"b": 1}}, "c": 2}'))).toEqual({ a: { b: 1 }, c: 2 });
    // Cut off mid-way: closed at the last complete value.
    expect(JSON.parse(balance('{"a": [{"x": 1}, {"y": '))).toEqual({ a: [{ x: 1 }] });
    expect(parseLoose('  "k": 1 }')).toEqual([{ k: 1 }]);
  });

  it('recovers both ambassador cards, whatever nesting the broken braces left', () => {
    for (const f of ['profesor-verbatim.json', 'sir-kelvin-rachmus.json']) {
      const raw = legacy(f);
      expect(() => JSON.parse(raw)).toThrow(); // the file really is broken
      const flat = flattenByKey(parseLoose(raw));
      expect(flat.name).toMatch(/Verbatim|Rachmus/);
      for (const k of ['core_magic_concept', 'key_interaction_mechanics', 'challenge_design', 'final_statements']) expect(flat).toHaveProperty(k);
      const digest = legacyCardDigest(raw);
      expect(digest.length).toBeLessThan(raw.length / 2);
      expect(digest).not.toContain('gpt-4o'); // technical settings are left out
    }
  });

  it('recovers every module of the glued curricula file, keeping the fuller copy of a duplicate', () => {
    const raw = legacy('curricula.json');
    expect(() => JSON.parse(raw)).toThrow();
    const mods = legacyModules(raw);
    expect(mods).toHaveLength(27);
    expect(mods.find((m) => m.module_name === 'Mathematics')).toMatchObject({ tinkermaster: 'Sir Rachmus, the Axiom Knight' });
    expect(mods.find((m) => m.module_name === 'Biology')!.years.length).toBeGreaterThanOrEqual(5);
    expect(mods.every((m) => m.years.every((y) => typeof y.title === 'string'))).toBe(true);
  });
});

describe('mentor cards', () => {
  const { cards, problems } = loadCards();

  it('all pass the schema and the canon checks', () => {
    expect(problems).toEqual([]);
    expect(cards.length).toBeGreaterThanOrEqual(12);
    for (const c of cards) {
      expect(c.assistants.length).toBeGreaterThanOrEqual(2);
      expect(new Set(c.assistants.map((a) => a.force)).size).toBeGreaterThanOrEqual(3);
      expect(JSON.stringify(c).length).toBeLessThan(13_000);
    }
  });

  it('refuse gendered iFairies, gods on stage and forces as characters', () => {
    const good = cards[0];
    const bad = structuredClone(good);
    bad.voice.style = 'He speaks slowly.';
    bad.cybermagic.concept = 'Borrowed from Zeus.';
    bad.assistants[0].name = 'Logos';
    const issues = MentorCard.safeParse(bad).error!.issues.map((i) => i.message).join(' | ');
    expect(issues).toMatch(/"they"/);
    expect(issues).toMatch(/No gods/);
    expect(issues).toMatch(/never characters/);
    // Polish text is not checked for English pronouns.
    const pl = structuredClone(good);
    pl.tagline.pl = 'Ona i on uczą razem.';
    expect(MentorCard.safeParse(pl).success).toBe(true);
  });

  it('reports a broken card without hiding the good ones', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ignis-cards-'));
    fs.writeFileSync(path.join(dir, `${cards[0].id}.json`), JSON.stringify(cards[0]));
    fs.writeFileSync(path.join(dir, 'broken.json'), '{ nope');
    fs.writeFileSync(path.join(dir, 'twin.json'), JSON.stringify({ ...cards[0], id: 'twin' }));
    const r = loadCards(dir);
    expect(r.cards.map((c) => c.id)).toEqual([cards[0].id]);
    expect(r.problems.map((p) => p.file).sort()).toEqual(['broken.json', 'twin.json']);
    expect(r.problems.find((p) => p.file === 'twin.json')!.message).toMatch(/already has a mentor/);
  });
});

describe("the school year's words to avoid", () => {
  it('are found as whole words and turned into a repair request', () => {
    expect(avoidedPhrases('Well done! That was not wrong at all, just wrongish.', ['well done', 'wrong', 'easy'])).toEqual(['well done', 'wrong']);
    expect(avoidedPhrases('Uneasy clouds.', ['easy'])).toEqual([]);
    const page = { narration: 'This is easy.', narrator_aside: '', free_form_prompt: 'Use your own words', choices: [{ label: 'a', kind: 'logos' }, { label: 'b', kind: 'gnosis' }], ending: null };
    expect(lintPage(page, 2, ['easy']).join(' ')).toMatch(/never use: "easy"/);
    expect(lintPage(page, 2)).toEqual([]);
  });
});
