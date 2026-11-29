/**
 * The iFairy canon every mentor's journey is told in, fetched from the Universe at sync time:
 * narration rules, safety, humour, what an iFairy is and looks like, the portal checklist and the
 * canon iFairies the Game Master may voice. The mentors themselves come from content/cards.
 */

/** Canon NPCs every Game Master journey can draw on: the twelve Tinkermasters and four voice guides. */
export const TINKER_REFS = [0, 1, 2, 3].map((d) => ({
  district: { ref: `REF:NEXUS_DISTRICTS:districts[${d}]`, chunkId: `NEXUS_DISTRICTS:/districts[${d}]` },
  masters: [0, 1, 2].map((t) => ({ ref: `REF:NEXUS_DISTRICTS:districts[${d}]/tinkermasters[${t}]`, chunkId: `NEXUS_DISTRICTS:/districts[${d}]/tinkermasters[${t}]` })),
}));
export const VOICE_REFS = ['numerix', 'lexicora', 'quilla', 'chronica'].map((v) => ({
  ref: `REF:NARRATIVE_STYLE:ifairy_character_voice_guides:specific_character_voices:${v}`,
  chunkId: `NARRATIVE_STYLE:/content/ifairy_character_voice_guides/specific_character_voices/${v}`,
}));

function physicalForm(sec: string) {
  const path = `canonical_volume/books/BOOK_10B_PHYSIOLOGY_AND_NATURE/chapters/CH_10B_01_PHYSICAL_FORM/sections/${sec}`;
  return { ref: `REF:SPECIES_IFAIRY:${path}`, chunkId: `SPECIES_IFAIRY:/${path}` };
}

/**
 * The canon the narrator follows, fetched once per sync and quoted in every system prompt. The
 * canon narrator's own persona (the Archivist) is left out on purpose: the mentor tells the journey.
 */
export const CORE_REFS: { ref: string; chunkId: string }[] = [
  ['narrator:voice:humour', 'narrator/voice/humour'],
  ['narrator:scene_structure:intro', 'narrator/scene_structure/intro'],
  ['narrator:scene_structure:core', 'narrator/scene_structure/core'],
  ['narrator:scene_structure:wrap', 'narrator/scene_structure/wrap'],
  ['interaction_contract:choice_block', 'interaction_contract/choice_block'],
  ['interaction_contract:choice_block:rules', 'interaction_contract/choice_block/rules'],
  ['safety', 'safety'],
  ['safety:privacy_rule', 'safety/privacy_rule'],
  ['safety:emotional_safety', 'safety/emotional_safety'],
  ['safety:void_content_handling', 'safety/void_content_handling'],
  ['practical_implementation:handling_common_scenarios:user_distress', 'practical_implementation/handling_common_scenarios/user_distress'],
  // The canon's cybermagical humour system: what to joke about, how often, and each force's comedy.
  ['cybermagic_humour_system:core_principles', 'cybermagic_humour_system/core_principles'],
  ...['technomagical_puns', 'cosmic_scale_absurdity', 'ifairy_daily_life_humour', 'narrator_self_deprecation'].map((c) => [`cybermagic_humour_system:humour_categories:${c}`, `cybermagic_humour_system/humour_categories/${c}`]),
  ...['logos', 'mythos', 'gnosis', 'phantasia'].map((f) => [`cybermagic_humour_system:humour_categories:archetype_personality_humour:${f}_comedy`, `cybermagic_humour_system/humour_categories/archetype_personality_humour/${f}_comedy`]),
  ['cybermagic_humour_system:humour_integration_rules:frequency', 'cybermagic_humour_system/humour_integration_rules/frequency'],
  ['cybermagic_humour_system:humour_integration_rules:placement', 'cybermagic_humour_system/humour_integration_rules/placement'],
  ['cybermagic_humour_system:example_integrated_scene', 'cybermagic_humour_system/example_integrated_scene'],
].map(([ref, path]) => ({ ref: `REF:NARRATIVE_STYLE:${ref}`, chunkId: `NARRATIVE_STYLE:/content/${path}` }))
  .concat([
    { ref: 'REF:FOUNDATIONS:CANON_LOCK', chunkId: 'FOUNDATIONS:/CANON_LOCK' },
    { ref: 'REF:NEXUS_DISTRICTS:canon_rules', chunkId: 'NEXUS_DISTRICTS:/canon_rules' },
    // What an iFairy is and what one looks like (canon R6 visual lock), so narration follows the canon.
    { ref: 'REF:GLOSSARY:terms[8]', chunkId: 'GLOSSARY:/terms[8]' },
    ...[
      'SEC_10B_01_01_core_nature',
      'SEC_10B_01_02_body_structure/canonical_data/the_aperture',
      'SEC_10B_01_02_body_structure/canonical_data/three_material_rule',
      'SEC_10B_01_03_wings/canonical_data/structure',
      'SEC_10B_01_04_face_and_eyes/canonical_data/visor_specification',
      'SEC_10B_01_04_face_and_eyes/canonical_data/eye_specification',
      'SEC_10B_01_04_face_and_eyes/canonical_data/resonance_antennae',
      'SEC_10B_01_06_visual_identity_and_gender_neutrality',
    ].map(physicalForm),
  ]);

/** The exact text image prompts prepend when an iFairy is in the picture (canon R6 §6). */
export const IMAGE_LOCK_REF = physicalForm('SEC_10B_01_06_visual_identity_and_gender_neutrality/canonical_data/image_guard_rule');

/** The chunk holding the portal consistency checklist: every journey is reached through a portal. */
export const PORTALS_ROOT = { ref: 'REF:PORTALS_AND_GUARDIANS:story_hooks', chunkId: 'PORTALS_AND_GUARDIANS:/' };

/** A cast entry is "Name, who they are"; the name is what NPC ids, lore lookups and the Codex use. */
export const castName = (who: string) => who.split(/,\s+/)[0].trim();
