import type { Lang } from './types';
import type { MentorCard, YearLabel } from './cards';

/**
 * What the home screen offers: a mentor of the iFairy Academy, who leads the journeys of one school
 * subject. Stories pinned to the retired Edu-Verse worlds (world, lab, homework) are archived.
 */
export type AdventureKind = 'mentor';
export const ADVENTURE_KINDS: readonly AdventureKind[] = ['mentor'];
/** The learning arc the mentor follows: the 3-phase model, or the homework scaffold. */
export type AdventureStructure = 'three-phase' | 'homework';
/** How a journey is played: a quest through the mentor's realm, or help with a real homework task. */
export type StoryMode = 'quest' | 'homework';
export const STORY_MODES: readonly StoryMode[] = ['quest', 'homework'];
export const structureOf = (mode: StoryMode | undefined): AdventureStructure => (mode === 'homework' ? 'homework' : 'three-phase');

/** A curriculum unit as the home screen lists it. */
export interface UnitCard {
  unitId: string;
  year: YearLabel;
  order: number;
  title: string;
  summary: string;
}

/** A unit as the mentor teaches it: the curriculum.ifairy.co.uk unit with its linked DfE objectives. */
export interface UnitBrief extends UnitCard {
  keyConcepts: string[];
  aims: string[];
  exampleActivity?: string;
  objectives: { loCode: string; statement: string }[];
  /** "reviewed" once the curriculum owner approved the unit, otherwise "draft". */
  status: string;
}

/** How to talk to a child of this school year (curriculum.ifairy.co.uk year profile). */
export interface YearBrief {
  year: YearLabel;
  title: string;
  keyStage: string;
  level: number;
  note: string;
  sentenceWords: [number, number];
  newTermsMax: number;
  questionsPerReply: number;
  praiseWords: boolean;
  avoidPhrases: Record<Lang, string[]>;
}

/** What the home screen shows for a mentor. */
export interface AdventureCard {
  id: string;
  kind: AdventureKind;
  order: number;
  emoji: string;
  hue: number;
  /** The mentor's name, the same in both languages. */
  title: Record<Lang, string>;
  tagline: Record<Lang, string>;
  mentor: {
    name: string;
    title: Record<Lang, string>;
    subject: string;
    subjectLabel: Record<Lang, string>;
    domain: Record<Lang, string>;
  };
  /** The units the mentor can open, by school year; only years with units are present. */
  units: Partial<Record<YearLabel, UnitCard[]>>;
  /** Canon build, curriculum version and content hash, e.g. "2.2.0-EN#1a2b3c4d". */
  version: string;
}

/** A passage the narrator may cite by its handle (C1, C2, …): the mentor's card, the curriculum, the canon. */
export interface CanonPassage {
  handle: string;
  ref: string;
  title: string;
  text: string;
}

/** An NPC the Game Master can voice: the mentor's assistants or a canon iFairy. */
export interface NpcCard {
  id: string;
  name: string;
  tier: 'ifairy' | 'role';
  /** One of the mentor's assistants: on the journey from the start, so always on the GM's list. */
  assistant?: boolean;
  role: string;
  voice: string;
  /** What this NPC can plausibly know; they never voice facts beyond it. */
  knows: string[];
  /** Authored on the card; revealed only through reveal_secret once trust is high enough. */
  secret?: { id: string; text: string; trust: number };
  ref?: string;
}

/** Everything the mentor needs, frozen at sync time and pinned into each journey at its start. */
export interface AdventureSnapshot extends AdventureCard {
  card: MentorCard;
  /** The subject's Year 1–6 units and year profiles from curriculum.ifairy.co.uk. */
  curriculum: Partial<Record<YearLabel, { profile: YearBrief | null; units: UnitBrief[] }>>;
  curriculumVersion: string;
  /** Where journeys happen: the mentor's realm. */
  setting: string;
  /** "Name, role" of every assistant; names seed NPC ids, the lore whitelist and the Codex. */
  cast: string[];
  /** Canon terms that seed the live lore lookups. */
  loreTerms: string[];
  /** Visual anchor added to every illustration prompt. */
  art: string;
  /** Passages quoted in the system prompt: the mentor's card, then the canon rules. */
  sources: CanonPassage[];
  /** The portal consistency checklist from PORTALS_AND_GUARDIANS. */
  checklist: string[];
  canonVersion: string;
  hash: string;
  /** Game Master NPCs: the mentor's assistants plus the canon iFairies. Secrets stay on the server. */
  npcs?: NpcCard[];
  /** The canon's iFairy visual lock, prepended to illustrations that show an iFairy. */
  imageLock?: { text: string; ref: string };
}

export const cardOf = ({ id, kind, order, emoji, hue, title, tagline, mentor, units, version }: AdventureCard): AdventureCard => ({
  id, kind, order, emoji, hue, title, tagline, mentor, units, version,
});

/** Whether a story's pinned adventure is an Academy mentor; stories from retired worlds are archived. */
export const isEduverse = (adventure: Pick<AdventureCard, 'kind'> | undefined | null): boolean =>
  !!adventure && (ADVENTURE_KINDS as readonly string[]).includes(adventure.kind);

/** Units of one subject in course order: by year, then by order within the year. */
export function courseOf(snap: Pick<AdventureSnapshot, 'curriculum'>): UnitBrief[] {
  return Object.entries(snap.curriculum)
    .sort(([a], [b]) => Number(a.slice(1)) - Number(b.slice(1)))
    .flatMap(([, y]) => [...(y?.units ?? [])].sort((a, b) => a.order - b.order));
}
