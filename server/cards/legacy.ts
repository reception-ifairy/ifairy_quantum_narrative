/**
 * Reading the legacy iFairy files (the "iFairy ambassador blueprint" character cards and the old
 * curricula.json). They were assembled by hand and several are not valid JSON: trailing commas, a
 * stray closing brace that pops half a card out of its section, a file that starts without its
 * opening brace, fragments glued together with tag lines, a fragment cut off mid-way. The parser
 * recovers every value it can and never throws; the forge then reads fields by name, wherever they
 * ended up nesting.
 */

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

/** Removes commas that stand right before a closing bracket, outside strings. */
export function dropTrailingCommas(src: string): string {
  let out = '';
  let inStr = false;
  let esc = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inStr) {
      out += ch;
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    if (ch === ',') {
      let j = i + 1;
      while (j < src.length && /\s/.test(src[j])) j++;
      if (src[j] === '}' || src[j] === ']') continue;
    }
    out += ch;
  }
  return out;
}

/**
 * Walks one top-level value, string-aware. A closer that would end the root while the text goes on
 * with `,` is a stray brace and is dropped; a value cut off before its end is closed at the last
 * point where an object or array was complete.
 */
export function balance(src: string, opts: { strayRoot?: boolean } = {}): string {
  const strayRoot = opts.strayRoot ?? true;
  const stack: string[] = [];
  let out = '';
  let inStr = false;
  let esc = false;
  let lastSafe: { len: number; stack: string[] } | null = null;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inStr) {
      out += ch;
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === '{' || ch === '[') stack.push(ch === '{' ? '}' : ']');
    else if (ch === '}' || ch === ']') {
      if (strayRoot && stack.length === 1) {
        const rest = src.slice(i + 1).trimStart();
        if (rest.startsWith(',')) continue; // stray: the root goes on
      }
      if (stack.at(-1) !== ch) continue; // a closer of the wrong kind
      stack.pop();
      out += ch;
      lastSafe = { len: out.length, stack: [...stack] };
      if (!stack.length) return out;
      continue;
    }
    out += ch;
  }
  if (!stack.length) return out;
  // Truncated: keep what was complete and close the brackets still open at that point.
  if (!lastSafe) return '';
  return out.slice(0, lastSafe.len) + [...lastSafe.stack].reverse().join('');
}

/** Every JSON value recoverable from a legacy file, in order. */
export function parseLoose(raw: string): Json[] {
  // Tag lines such as <expanded_curriculum> separate glued fragments.
  const segments = raw.replace(/^﻿/, '').split(/^\s*<\/?[a-z_][\w-]*>\s*$/im);
  const values: Json[] = [];
  for (let seg of segments) {
    seg = dropTrailingCommas(seg).trim();
    // A fragment that starts with a key has lost its opening brace.
    if (seg.startsWith('"')) seg = `{${seg}`;
    while (seg) {
      const start = seg.search(/[{[]/);
      if (start < 0) break;
      const piece = balance(seg.slice(start));
      if (!piece) break;
      try {
        values.push(JSON.parse(dropTrailingCommas(piece)));
      } catch {
        /* an unrecoverable piece: skip it */
      }
      seg = seg.slice(start + Math.max(piece.length, 1)).trim();
      // A fragment closed early leaves `, "key": …` behind: those keys belong to an object of their own.
      if (seg.startsWith(',')) seg = `{${seg.slice(1)}`;
    }
  }
  return values;
}

/**
 * The fields of a legacy card by key name, wherever they nest. The first occurrence wins; values
 * under the same key elsewhere are ignored.
 */
export function flattenByKey(values: Json[]): Record<string, Json> {
  const out: Record<string, Json> = {};
  const walk = (v: Json) => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (!v || typeof v !== 'object') return;
    for (const [k, x] of Object.entries(v)) {
      if (!(k in out)) out[k] = x;
      walk(x);
    }
  };
  values.forEach(walk);
  return out;
}

export interface LegacyYear {
  year: string;
  title: string;
  objectives?: string;
  topics?: string[];
  activities?: string[];
  british_context?: string;
}
export interface LegacyModule {
  module_name: string;
  tinkermaster: string;
  overview: string;
  strands?: string[];
  years: LegacyYear[];
}

/**
 * The modules of the legacy curricula.json. The file nests its fragments inconsistently (even
 * `{ {` in one place), so each module object is cut out on its own, starting from the brace before
 * its "module_name". A module found twice keeps the copy with more years.
 */
export function legacyModules(raw: string): LegacyModule[] {
  const src = dropTrailingCommas(raw);
  const found = new Map<string, LegacyModule>();
  for (const m of src.matchAll(/"module_name"\s*:/g)) {
    const open = src.lastIndexOf('{', m.index);
    if (open < 0) continue;
    try {
      const mod = JSON.parse(dropTrailingCommas(balance(src.slice(open), { strayRoot: false }))) as LegacyModule;
      if (typeof mod.module_name !== 'string' || !Array.isArray(mod.years)) continue;
      mod.years = mod.years.filter((y) => y && typeof y.year === 'string' && typeof y.title === 'string');
      const prev = found.get(mod.module_name);
      if (!prev || mod.years.length > prev.years.length) found.set(mod.module_name, mod);
    } catch {
      /* a module cut off beyond repair */
    }
  }
  return [...found.values()];
}

/** The parts of a legacy ambassador card worth distilling; technical settings and roadmaps are left out. */
export const LEGACY_CARD_FIELDS = [
  'name', 'tinkermaster_title', 'description', 'welcome_message', 'core_philosophy_statement',
  'general_form_concept', 'wing_design', 'facial_expression_system', 'color_palette_and_lighting_style', 'visual_summary_narrative', 'mannerisms_and_gestures',
  'personality_traits', 'emotional_range', 'motivations', 'interests', 'favorite_quotes', 'catchphrases', 'humor_profile',
  'iFairy_universe_context', 'iFairy_academy_role', 'relationship_dynamics', 'key_narrative_arcs',
  'overall_speech_style', 'voice_timbre_tone_accent', 'tone_and_writing_style', 'dialogue_characteristics',
  'core_magic_concept', 'signature_abilities', 'inherent_limitations_and_ethics',
  'educational_philosophy_summary', 'interaction_style_summary', 'key_interactive_elements', 'key_interaction_mechanics',
  'user_error_response_strategies', 'reward_systems', 'easter_eggs_and_secrets',
] as const;

/** A legacy card reduced to the fields above, as compact JSON for a prompt. */
export function legacyCardDigest(raw: string, maxPerField = 2500): string {
  const flat = flattenByKey(parseLoose(raw));
  const out: Record<string, string> = {};
  for (const k of LEGACY_CARD_FIELDS) {
    if (flat[k] === undefined) continue;
    const s = typeof flat[k] === 'string' ? (flat[k] as string) : JSON.stringify(flat[k]);
    out[k] = s.length > maxPerField ? `${s.slice(0, maxPerField)}…` : s;
  }
  return JSON.stringify(out, null, 1);
}
