/**
 * The Art Kit: every piece of artwork the UI knows how to use. Claude plans a prompt for each slot,
 * OpenAI renders it, and the frontend swaps it in where listed under `usedIn` (falling back to the
 * built-in CSS/SVG look when a slot is empty). Add a slot here only together with the UI that shows it.
 */

export type ArtSize = '1024x1024' | '1536x1024' | '1024x1536';
export type ArtGroup = 'scene' | 'character' | 'cover' | 'icon' | 'badge' | 'brand';

export interface ArtSlot {
  id: string;
  group: ArtGroup;
  label: string;
  /** What the picture must show: fixed requirements the planner builds on. */
  brief: string;
  /** Where the UI displays it, so the planner can design for the crop and size. */
  usedIn: string;
  size: ArtSize;
  transparent: boolean;
}

/** What a mentor's two slots are drawn from: their card's look and realm. */
export interface MentorArt {
  id: string;
  name: string;
  realm: string;
  look: string;
  art: string;
}

/**
 * Two slots per mentor card: a portrait (`portrait-<card id>`) and a realm cover (`cover-<card id>`).
 * Built from the cards on the server, so a new card brings its slots with it.
 */
export const mentorSlots = (m: MentorArt): ArtSlot[] => [
  {
    id: `portrait-${m.id}`,
    group: 'character',
    label: `Mentor: ${m.name}`,
    brief: `${m.name}, an iFairy mentor of the Academy, in a friendly welcoming pose, waist up, facing the viewer: ${m.look}`,
    usedIn: 'Mentor card on the home screen (about 160 px) and the narrator avatar in the reader (about 90 px).',
    size: '1024x1024',
    transparent: true,
  },
  {
    id: `cover-${m.id}`,
    group: 'cover',
    label: `Realm: ${m.realm}`,
    brief: `Storybook cover scene of ${m.realm}, the realm of ${m.name}: ${m.art}. No characters in the foreground; one clear focal idea, readable when cropped to a wide strip.`,
    usedIn: 'Mentor card header (wide strip, about 360x160 crop), saved-run thumbnails, the reader header and the empty illustration frame.',
    size: '1536x1024',
    transparent: false,
  },
];

const FORCE_ICONS: [string, string, string][] = [
  ['logos', 'Logos', 'a glowing geometric crystal with a tiny ruler and a pattern of dots: patterns and reasoning'],
  ['mythos', 'Mythos', 'an open scroll with a little clock and a spiral of story-light: stories and time'],
  ['gnosis', 'Gnosis', 'two small hands holding a softly glowing heart: feelings and empathy'],
  ['phantasia', 'Phantasia', 'a lightbulb bursting into stars and paint splashes: imagination and play'],
];

const ENDINGS: [string, string, string][] = [
  ['canon', 'World understood', 'a little portal with a golden check-mark rune and a field-guide page tucked into it'],
  ['subverted', 'Your own world-model', 'a small planet the explorer built, with a hand-drawn flag and a twist arrow orbiting it'],
  ['secret', 'Secret discovery', 'a keyhole-shaped portal with a tiny glowing key and sparkles'],
];

/** The slots every kit has; the mentors' slots are added on the server (server/artkit/slots.ts). */
export const BASE_SLOTS: ArtSlot[] = [
  {
    id: 'scene-workshop',
    group: 'scene',
    label: 'Workshop backdrop',
    brief:
      "IGNIS's cozy cyber-magic workshop at night, the entrance hall of the iFairy Academy: timber beams, a stone fireplace, shelves of glowing grimoires and gadgets, fairy-light garlands, a frosty window with falling snow, and a shimmering round portal in the far wall with a glimpse of a strange world. Leave the left half calm and darker so a headline can sit over it.",
    usedIn: 'Full-width background behind the home screen hero, dimmed under the text.',
    size: '1536x1024',
    transparent: false,
  },
  {
    id: 'ignis-hero',
    group: 'character',
    label: 'IGNIS, hero pose',
    brief: 'IGNIS the grimoire-robot flying toward the viewer, waving, warm pixel smile on its screen face, wings spread, a tiny portal sparkling beside it.',
    usedIn: 'Home screen hero, about 260 px tall, floating next to the headline.',
    size: '1024x1024',
    transparent: true,
  },
  {
    id: 'ignis-painting',
    group: 'character',
    label: 'IGNIS painting',
    brief: 'IGNIS hovering at a tiny easel, painting with a glowing brush held in its robot hand, focused squint on its screen face.',
    usedIn: 'Shown while a page illustration is being generated, about 180 px.',
    size: '1024x1024',
    transparent: true,
  },
  ...FORCE_ICONS.map(([id, label, scene]) => ({
    id: `icon-${id}`,
    group: 'icon' as const,
    label: `Choice: ${label}`,
    brief: `${scene[0].toUpperCase()}${scene.slice(1)}.`,
    usedIn: 'Round icon on choice cards, 44 px.',
    size: '1024x1024' as ArtSize,
    transparent: true,
  })),
  ...ENDINGS.map(([id, label, scene]) => ({
    id: `ending-${id}`,
    group: 'badge' as const,
    label: `Ending: ${label}`,
    brief: `A round sticker badge for the "${label}" ending: ${scene}.`,
    usedIn: 'Top of the ending card, about 120 px, pops in with a comic burst.',
    size: '1024x1024' as ArtSize,
    transparent: true,
  })),
  {
    id: 'brand-mark',
    group: 'brand',
    label: 'App mark',
    brief: "A square app icon: IGNIS's CRT face with a happy pixel smile and the ember antenna, on a rounded tile.",
    usedIn: 'Header logo (40 px) and browser favicon.',
    size: '1024x1024',
    transparent: true,
  },
  {
    id: 'brand-share',
    group: 'brand',
    label: 'Share card',
    brief: 'A wide social share image: IGNIS flying out of a shimmering portal into the iFairy Academy, with little glimpses of the mentors\' realms (floating letters, glowing geometry, a living map, musical notes) around it, and the words "iFairy Academy" in chunky cartoon lettering.',
    usedIn: 'Link preview image (og:image) when the game is shared.',
    size: '1536x1024',
    transparent: false,
  },
];


/** Published kit as the frontend sees it: slot id → image URL. */
export interface PublicArtKit {
  version: number;
  assets: Record<string, string>;
  alt: Record<string, string>;
}

/** Admin view of the working kit. */
export interface ArtPlan {
  style_name: string;
  summary: string;
  palette: { name: string; hex: string; role: string }[];
  line_and_shading: string;
  lighting: string;
  motifs: string[];
  ignis_model_sheet: string;
  avoid: string[];
  assets: { slot: string; prompt: string; alt: string }[];
}

export type AssetStatus = 'idle' | 'queued' | 'rendering' | 'done' | 'failed';

export interface ArtAsset {
  slot: string;
  status: AssetStatus;
  url: string | null;
  error: string | null;
  updatedAt: number;
}

export interface ArtKitState {
  plan: ArtPlan | null;
  plannedAt: number | null;
  plannedWith: string | null;
  notes: string;
  assets: Record<string, ArtAsset>;
  published: PublicArtKit | null;
  publishedAt: number | null;
  running: boolean;
}
