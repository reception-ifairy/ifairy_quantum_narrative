import { useCallback, useEffect, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowUp, BookMarked, Brain, GitFork, HeartHandshake, ImagePlus, Lightbulb, Mic, PenLine, ScrollText, Share2, Sparkles, Undo2, Volume2, VolumeX, X } from 'lucide-react';
import { SVGCharacter } from '../components/SVGCharacter';
import { DiceTray } from '../components/DiceTray';
import { navigate } from '../App';
import { SEGMENTS } from '../../shared/gm';
import { TimelineMap } from '../components/TimelineMap';
import { ComicBurst, Equalizer, RuneLoader, StringLights } from '../components/Effects';
import { api, rememberRun } from '../api';
import { coverStyle, endingOf, KIND, PHASE, TEXT, YEAR_LABEL } from '../meta';
import { useArt } from '../artkit';
import { Badge, Button, IconButton, Kbd, Meter, Sheet, SnowToggle, cx, useToast } from '../ui';
import type { Choice, ChoiceKind, LoreRef, Mood, Page, PublicConfig, PublicStory } from '../../shared/types';
import type { AdventureCard } from '../../shared/universe';

const KIND_ICON: Record<ChoiceKind | 'custom', typeof Brain> = {
  logos: Brain,
  mythos: ScrollText,
  gnosis: HeartHandshake,
  phantasia: Sparkles,
  custom: PenLine,
};

/** The sound effect each kind of choice makes when picked. */
const SFX: Record<ChoiceKind | 'custom', string> = {
  logos: 'CLICK!', mythos: 'ONCE…', gnosis: 'AWW!', phantasia: 'SPARK!', custom: 'POOF!',
};

/**
 * The mentor narrates the journey: their painted portrait from the art kit, or a glowing medallion in
 * their card's colour. IGNIS stands in only for stories without a mentor card.
 */
function Narrator({ isTalking, mood, size, sparks, mentor }: { isTalking: boolean; mood: Mood; size: number; sparks?: boolean; mentor?: AdventureCard }) {
  const art = useArt();
  if (!mentor) return <SVGCharacter isTalking={isTalking} mood={mood} size={size} sparks={sparks} />;
  const portrait = art.src(`portrait-${mentor.id}`);
  const color = `hsl(${mentor.hue} 85% 62%)`;
  return (
    <motion.div
      className="relative grid place-items-center"
      style={{ width: size, height: size }}
      animate={isTalking ? { y: [0, -4, 0], rotate: [0, -2, 2, 0] } : { y: [0, -3, 0] }}
      transition={{ duration: isTalking ? 0.9 : 4, repeat: Infinity, ease: 'easeInOut' }}
      role="img"
      aria-label={`${mentor.mentor.name} looks ${mood}`}
    >
      {portrait ? (
        <img src={portrait} alt="" className="w-full h-full object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.45)]" />
      ) : (
        <span
          className="grid place-items-center w-full h-full rounded-full border-[3px] border-outline shadow-[0_4px_0_var(--color-outline)]"
          style={{ ...coverStyle(mentor.hue), boxShadow: `0 0 ${isTalking ? 28 : 14}px -2px ${color}`, fontSize: size * 0.45 }}
        >
          {mentor.emoji}
        </span>
      )}
    </motion.div>
  );
}

/** The explorer's Field Guide: every translation home earned along the path to this page, oldest first. */
function fieldGuideOf(story: PublicStory, page: Page): { id: string; depth: number; note: string }[] {
  const out: { id: string; depth: number; note: string }[] = [];
  for (let p: Page | undefined = page; p; p = p.parentId ? story.pages[p.parentId] : undefined) {
    if (p.fieldNote) out.unshift({ id: p.id, depth: p.depth, note: p.fieldNote });
  }
  return out;
}

/** Every canon passage cited along the path to this page, newest first, each once. */
function codexOf(story: PublicStory, page: Page): LoreRef[] {
  const seen = new Map<string, LoreRef>();
  for (let p: Page | undefined = page; p; p = p.parentId ? story.pages[p.parentId] : undefined) {
    for (const l of p.lore ?? []) if (!seen.has(l.ref)) seen.set(l.ref, l);
  }
  return [...seen.values()];
}

type Picked = { id: string; kind: ChoiceKind | 'custom'; label: string };

function WritingIndicator({ page, text }: { page: number; text: string }) {
  return (
    <div className="flex items-center gap-3 text-sm text-muted" aria-live="polite">
      <span className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="w-1.5 h-1.5 rounded-full bg-ember shadow-[0_0_8px_var(--color-ember)]"
            animate={{ y: [0, -5, 0], opacity: [0.4, 1, 0.4] }}
            transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
          />
        ))}
      </span>
      {text} {page}…
    </div>
  );
}

type Attachment = { mime: 'image/jpeg'; data: string; preview: string };

/** Downscales a picked image so artifacts stay well under the upload limit. */
async function toAttachment(file: File): Promise<Attachment> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const preview = canvas.toDataURL('image/jpeg', 0.85);
  return { mime: 'image/jpeg', data: preview.split(',')[1], preview };
}

/**
 * Reveals `text` a few characters per frame. Progress is tied to `key` (the page id), so a new page
 * never inherits the previous page's "done" state for even a frame.
 */
function useTypewriter(text: string, key: string) {
  const [state, setState] = useState({ key: '', shown: '', done: false });
  useEffect(() => {
    if (!key) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setState({ key, shown: text, done: true });
      return;
    }
    setState({ key, shown: '', done: false });
    let i = 0;
    const timer = setInterval(() => {
      i += 4;
      const done = i >= text.length;
      setState({ key, shown: text.slice(0, i), done });
      if (done) clearInterval(timer);
    }, 16);
    return () => clearInterval(timer);
  }, [key, text]);
  const skip = useCallback(() => setState({ key, shown: text, done: true }), [key, text]);
  const current = state.key === key;
  return { shown: current ? (state.done ? text : state.shown) : '', done: current && state.done, skip };
}

const isTyping = (el: EventTarget | null) => el instanceof HTMLElement && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);

export function StoryScreen({ storyId }: { storyId: string }) {
  const toast = useToast();
  const art = useArt();
  const [story, setStory] = useState<PublicStory | null>(null);
  const [loadError, setLoadError] = useState('');
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [busy, setBusy] = useState(false);
  const [custom, setCustom] = useState('');
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [showMap, setShowMap] = useState(false);
  const [showCodex, setShowCodex] = useState(false);
  const [voiceOn, setVoiceOn] = useState(false);
  const [imageState, setImageState] = useState<'idle' | 'loading' | 'failed'>('idle');
  const [listening, setListening] = useState(false);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [burst, setBurst] = useState<{ key: number; target: string; x: number; y: number; color: string; word: string } | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const page: Page | undefined = story?.pages[story.currentPageId];
  const { shown, done, skip } = useTypewriter(page?.narration ?? '', page?.id ?? '');

  useEffect(() => {
    api.story(storyId)
      .then((s) => {
        setStory(s);
        rememberRun(s);
      })
      .catch((e) => setLoadError(e.message));
    api.config().then(setConfig).catch(() => {});
  }, [storyId]);

  // Illustration arrives after the text so reading never waits on the image model.
  useEffect(() => {
    if (!story || !page || page.imageUrl || !config?.image) return;
    let alive = true;
    setImageState('loading');
    api.image(story.id, page.id)
      .then(({ url }) => {
        if (!alive) return;
        setStory((s) => (s ? { ...s, pages: { ...s.pages, [page.id]: { ...s.pages[page.id], imageUrl: url } } } : s));
        setImageState('idle');
      })
      .catch(() => alive && setImageState('failed'));
    return () => {
      alive = false;
    };
  }, [page?.id, config?.image]);

  // Narration audio: provider TTS when configured, the browser's voice otherwise.
  useEffect(() => {
    const stop = () => {
      window.speechSynthesis?.cancel();
      audioRef.current?.pause();
    };
    if (!voiceOn || !story || !page) return stop;
    let alive = true;
    if (config?.tts && config.tts !== 'browser') {
      api.speech(story.id, page.id).then(({ url }) => {
        if (!alive || !url) return;
        audioRef.current = new Audio(url);
        audioRef.current.play().catch(() => {});
      }).catch((e) => toast(e.message, 'error'));
    } else if (window.speechSynthesis) {
      const u = new SpeechSynthesisUtterance(`${page.narration.replace(/[*_#`]/g, '')} ... ${page.quip}`);
      u.lang = story.lang === 'pl' ? 'pl-PL' : 'en-US';
      u.pitch = 0.7;
      window.speechSynthesis.speak(u);
    }
    return () => {
      alive = false;
      stop();
    };
  }, [voiceOn, page?.id]);

  const send = async (input: { choiceId?: string; custom?: string }, chosen: Picked) => {
    if (!story || !page || busy) return;
    setBusy(true);
    setPicked(chosen);
    try {
      const { story: next } = await api.act(story.id, {
        pageId: page.id,
        ...input,
        image: input.custom !== undefined && attachment ? { mime: attachment.mime, data: attachment.data } : undefined,
      });
      setStory(next);
      rememberRun(next);
      setCustom('');
      setAttachment(null);
      setImageState('idle');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
      setPicked(null);
    }
  };

  /** Fires the burst from the click point (or the card's center for keyboard picks), then sends. */
  const choose = (c: Choice, e?: { clientX: number; clientY: number }) => {
    if (!page || busy) return;
    const el = document.querySelector(`[data-choice="${c.id}"]`);
    if (el) {
      const r = el.getBoundingClientRect();
      const x = e && e.clientX ? e.clientX - r.left : r.width / 2;
      const y = e && e.clientY ? e.clientY - r.top : r.height / 2;
      setBurst({ key: Date.now(), target: c.id, x, y, color: KIND[c.kind].color, word: SFX[c.kind] });
    }
    send({ choiceId: c.id }, { id: c.id, kind: c.kind, label: c.label });
  };

  const sendCustom = () => send({ custom }, { id: 'custom', kind: 'custom', label: custom.trim() || 'Shows the artifact' });

  const jump = async (pageId: string) => {
    if (!story) return;
    setBusy(true);
    try {
      setStory(await api.goto(story.id, pageId));
      setShowMap(false);
      toast('Rolled back. Your next move opens a new branch of reality.');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  /** A course: the next unit opens as a new story with this one's bonds, facts and items. */
  const nextChapter = async () => {
    if (!story) return;
    setBusy(true);
    try {
      const next = await api.nextChapter(story.id);
      rememberRun(next);
      navigate(`story/${next.id}`);
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const listen = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR || !story) return toast('Voice input is not supported in this browser.', 'error');
    const rec = new SR();
    rec.lang = story.lang === 'pl' ? 'pl-PL' : 'en-US';
    rec.onresult = (e: any) => setCustom((c) => `${c} ${e.results[0][0].transcript}`.trim().slice(0, 280));
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    setListening(true);
    rec.start();
  };

  const share = async () => {
    if (!story || !page) return;
    const head = story.adventure;
    const endingLabel = page.ending ? endingOf(page.ending.type).label : '';
    const meters = `${TEXT.meters.karma.toLowerCase()} ${page.stats.karma} · ${TEXT.meters.chaos.toLowerCase()} ${page.stats.chaos}`;
    const notes = fieldGuideOf(story, page).length;
    const text = `JOURNEY #${story.timeline} · ${head?.title[story.lang] ?? story.taleId}\n${page.ending ? `${endingLabel}: ${page.ending.title}\n` : ''}${meters}${notes ? ` · ${notes} field guide ${notes === 1 ? 'entry' : 'entries'}` : ''}\n${TEXT.narrator}: "${page.quip}"\n${location.href}`;
    try {
      await navigator.clipboard.writeText(text);
      toast('Journey card copied to clipboard.');
    } catch {
      toast('Clipboard blocked. Copy the URL instead.', 'error');
    }
  };

  // Keyboard: 1-4 choose, / type, M map, V voice, Space/Enter skip the typewriter.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target) || !page) return;
      if (!done && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        return skip();
      }
      const n = Number(e.key);
      if (n >= 1 && n <= page.choices.length && done && !busy) {
        return choose(page.choices[n - 1]);
      }
      if (e.key === '/') {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key.toLowerCase() === 'm') setShowMap((v) => !v);
      else if (e.key.toLowerCase() === 'v') setVoiceOn((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!story || !page) {
    return (
      <div className="min-h-screen grid place-items-center px-4 text-center">
        {loadError ? (
          <div>
            <p className="font-serif text-2xl">This journey cannot be opened.</p>
            <p className="text-muted mt-2">{loadError}</p>
            <a href="#/" className="inline-block mt-6 text-ember hover:underline">Back to the worlds</a>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 text-muted">
            <SVGCharacter isTalking mood="neutral" size={120} />
            <span className="eyebrow">Opening the portal…</span>
          </div>
        )}
      </div>
    );
  }


  // The header and placeholders show the pinned world's card.
  const head = story.adventure;
  const codex = codexOf(story, page);
  const guide = fieldGuideOf(story, page);
  const ignisMood: Mood = busy ? 'hyped' : page.mood;
  const parent = page.parentId ? story.pages[page.parentId] : null;
  const canSend = !busy && (custom.trim().length > 0 || !!attachment);
  const forks = Object.values(story.pages).filter((p) => p.parentId && Object.values(story.pages).some((q) => q.parentId === p.parentId && q.id !== p.id)).length;
  const ending = page.ending ? endingOf(page.ending.type) : null;
  const endingColor = ending ? { ok: 'var(--color-sane)', warn: 'var(--color-dumb)', danger: 'var(--color-danger)', ember: 'var(--color-ember)' }[ending.tone] : '';

  const illustration = config?.image ? (
    <div className="frame">
    <div className="relative aspect-square overflow-hidden bg-screen">
      <AnimatePresence mode="wait">
        {page.imageUrl ? (
          <motion.div key={page.imageUrl} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {/* "Developing" reveal: blurred and desaturated, then sharp, then a slow drift. */}
            <motion.img
              src={page.imageUrl}
              alt={page.imagePrompt}
              className="absolute inset-0 w-full h-full object-cover kenburns"
              initial={{ filter: 'blur(24px) saturate(0) brightness(1.4)', scale: 1.1 }}
              animate={{ filter: 'blur(0px) saturate(1) brightness(1)', scale: 1 }}
              transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
            />
            <motion.div className="absolute inset-0 bg-ember mix-blend-overlay" initial={{ opacity: 0.7 }} animate={{ opacity: 0 }} transition={{ duration: 1.2 }} />
          </motion.div>
        ) : (
          <motion.div key="placeholder" className="absolute inset-0 grid place-items-center" style={head ? coverStyle(head.hue) : undefined} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {head && art.src(`cover-${head.id}`) && (
              <img src={art.src(`cover-${head.id}`)} alt="" className="absolute inset-0 w-full h-full object-cover opacity-45 blur-[2px] scale-105" />
            )}
            {imageState === 'failed' ? (
              <div className="flex flex-col items-center gap-3 text-sm text-ink/80">
                <motion.span className="text-6xl" animate={{ rotate: [0, -6, 6, 0] }} transition={{ duration: 2, repeat: Infinity }}>{head?.emoji}</motion.span>
                <span>The illustration slipped into another world. Imagine it for now.</span>
              </div>
            ) : (
              <>
                <div className="absolute inset-0 scanline" />
                <div className="relative flex flex-col items-center gap-4 text-sm text-ink/80">
                  {art.src('ignis-painting') ? (
                    <motion.img
                      src={art.src('ignis-painting')}
                      alt={art.alt('ignis-painting')}
                      className="w-44 h-44 object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.5)]"
                      animate={{ y: [0, -8, 0], rotate: [0, -2, 2, 0] }}
                      transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                    />
                  ) : (
                    <RuneLoader />
                  )}
                  <span className="font-pixel text-sm text-pixel [text-shadow:0_0_8px_var(--color-pixel)]">painting this page…</span>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </div>
  ) : null;

  const stats = (
    <>
      <Meter label={TEXT.meters.karma} value={page.stats.karma} min={-100} max={100} center color="var(--color-mythos)" />
      <Meter label={TEXT.meters.chaos} value={page.stats.chaos} color="var(--color-gnosis)" />
      <Meter label={TEXT.meters.mana} value={page.stats.mana} color="var(--color-mana)" />
    </>
  );

  const parentInventory = new Set(parent?.inventory ?? []);

  return (
    <div>
      {/* Top bar */}
      <header className="sticky top-0 z-30 bg-[#3a2619] border-b-[3px] border-outline shadow-[0_6px_0_#00000033]">
        <div className="mx-auto max-w-6xl h-16 px-4 sm:px-6 flex items-center gap-3">
          <IconButton label="Back to the Academy" onClick={() => (location.hash = '/')}>
            <ArrowLeft size={18} />
          </IconButton>
          <span
            className="grid place-items-center w-10 h-10 rounded-xl text-lg shrink-0 border-[2.5px] border-outline shadow-[0_3px_0_var(--color-outline)] bg-cover bg-center"
            style={head ? (art.src(`cover-${head.id}`) ? { backgroundImage: `url(${art.src(`cover-${head.id}`)})` } : coverStyle(head.hue)) : undefined}
          >
            {head && !art.src(`cover-${head.id}`) && head.emoji}
          </span>
          <div className="min-w-0">
            <div className="font-serif font-bold text-lg truncate leading-tight">{head?.title[story.lang] ?? '…'}</div>
            <div className="font-mono text-[11px] text-faint truncate">{story.unit ? `${YEAR_LABEL[story.unit.year] ?? story.unit.year} · ${story.unit.title}${story.mode === 'homework' ? ' · homework' : ''} · ` : ''}#{story.timeline} · {story.heroName}</div>
          </div>
          <div className="hidden lg:grid gap-5 ml-auto mr-4 grid-cols-3 w-[340px]">{stats}</div>
          <div className="flex items-center gap-1 ml-auto lg:ml-0">
            <IconButton label={voiceOn ? 'Mute narration (V)' : 'Read aloud (V)'} active={voiceOn} onClick={() => setVoiceOn((v) => !v)}>
              {voiceOn ? <><Volume2 size={18} /><Equalizer /></> : <VolumeX size={18} />}
            </IconButton>
            <IconButton label="Codex: field guide and canon so far" active={showCodex} onClick={() => setShowCodex(true)}>
              <BookMarked size={18} />
              {(codex.length > 0 || guide.length > 0) && <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-gold shadow-[0_0_6px_var(--color-gold)]" />}
            </IconButton>
            <IconButton label="Timeline map (M)" active={showMap} onClick={() => setShowMap(true)}>
              <GitFork size={18} />
              {forks > 0 && <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-ember shadow-[0_0_6px_var(--color-ember)]" />}
            </IconButton>
            <IconButton label="Copy journey card" onClick={share}>
              <Share2 size={18} />
            </IconButton>
            <SnowToggle />
          </div>
        </div>
      </header>
      {/* Hung under the bar but scrolls away with the page, so it never covers what you're reading. */}
      <div className="relative h-0 z-20"><StringLights count={24} /></div>

      <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-12 pb-10 lg:pt-14 grid lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] gap-8 lg:gap-12">
        {/* Visual column */}
        <aside className="order-last lg:order-none lg:sticky lg:top-24 self-start space-y-4">
          {illustration && <div className="hidden lg:block">{illustration}</div>}

          <div className="hidden lg:flex gap-5 items-start pt-2">
            <div className="shrink-0 -my-2">
              <Narrator isTalking={busy || !done} mood={ignisMood} size={config?.image ? 96 : 130} mentor={head} />
            </div>
            <div className="bubble min-w-0 flex-1 px-4 py-3 mt-2">
              <div className="eyebrow mb-1 !text-[#9c7f62]">{head?.mentor.name ?? TEXT.narrator} · {busy ? 'writing' : 'aside'}</div>
              <AnimatePresence mode="wait">
                <motion.p
                  key={busy ? 'busy' : page.id}
                  className="font-serif font-medium text-[15px] leading-snug"
                  initial={{ opacity: 0, y: 6, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -6 }}
                >
                  {busy ? TEXT.busy : `“${page.quip}”`}
                </motion.p>
              </AnimatePresence>
            </div>
          </div>

          <div className="card p-4 grid grid-cols-2 gap-4 lg:hidden">{stats}</div>

          {page.gm && <DiceTray key={page.id} rolls={page.gm.rolls} commit={story.gmCommit} />}

          <div className="card p-4">
            <div className="eyebrow mb-2">🎒 Inventory</div>
            {page.inventory.length ? (
              <motion.div layout className="flex flex-wrap gap-1.5">
                <AnimatePresence>
                  {page.inventory.map((i) => {
                    const fresh = !!parent && !parentInventory.has(i);
                    return (
                      <motion.span
                        layout
                        key={i}
                        initial={{ opacity: 0, scale: 0.6, y: 6 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.6 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                        className={cx(
                          'font-pixel text-sm px-2 py-0.5 rounded-lg border-2 border-outline shadow-[0_2px_0_var(--color-outline)]',
                          fresh ? 'bg-gold text-outline shadow-[0_2px_0_var(--color-outline),0_0_16px_-2px_var(--color-gold)]' : 'bg-raised text-ink',
                        )}
                      >
                        {fresh && <span className="mr-1">✦</span>}
                        {i}
                      </motion.span>
                    );
                  })}
                </AnimatePresence>
              </motion.div>
            ) : (
              <p className="text-sm text-faint">{TEXT.emptyInventory}</p>
            )}
            {!!page.gm?.state.conditions.length && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="eyebrow">Conditions</span>
                {page.gm.state.conditions.map((c) => <Badge key={c} tone="warn">{c}</Badge>)}
              </div>
            )}
          </div>
        </aside>

        {/* Reading column */}
        <article className="min-w-0 max-w-[68ch]" style={{ perspective: 1600 }}>
          {illustration && <div className="lg:hidden mb-6">{illustration}</div>}

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={page.id}
              className="relative"
              style={{ transformOrigin: 'left center' }}
              initial={{ opacity: 0, rotateY: 16, x: 48, filter: 'blur(8px)' }}
              animate={{ opacity: 1, rotateY: 0, x: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, rotateY: -18, x: -56, filter: 'blur(8px)' }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* An ember light sweeping across the fresh page. */}
              <motion.div
                aria-hidden
                className="pointer-events-none absolute -inset-y-4 w-32 -skew-x-12 bg-gradient-to-r from-transparent via-[#ffd36b33] to-transparent"
                initial={{ left: '-20%', opacity: 1 }}
                animate={{ left: '110%', opacity: 0 }}
                transition={{ duration: 1.1, ease: 'easeOut', delay: 0.2 }}
              />

              <div className="card relative overflow-hidden p-6 sm:p-8">
              {/* Ruled-paper hint and a folded corner. */}
              <div aria-hidden className="pointer-events-none absolute inset-0 opacity-50 [background:repeating-linear-gradient(180deg,transparent_0_33px,#e8d6b4_33px_34px)]" />
              <div aria-hidden className="absolute top-0 right-0 w-10 h-10 bg-[linear-gradient(225deg,var(--color-bg)_50%,#e9d4ac_50%)] border-l-[3px] border-b-[3px] border-outline rounded-bl-xl" />
              <div className="relative flex flex-wrap items-center gap-2 mb-5">
                <span className="eyebrow">Page {page.depth + 1}</span>
                {page.phase && PHASE[page.phase] && (
                  <span title={PHASE[page.phase].desc}><Badge tone="ember">Phase {PHASE[page.phase].n} · {PHASE[page.phase].label}</Badge></span>
                )}
                {page.action && page.action.kind !== 'boot' && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted max-w-full">
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: KIND[page.action.kind]?.color, boxShadow: `0 0 6px ${KIND[page.action.kind]?.color}` }} />
                    <span className="truncate">{page.action.label}</span>
                  </span>
                )}
              </div>

              <div className={cx('relative prose-story', !done && 'caret cursor-pointer')} onClick={done ? undefined : skip}>
                <Markdown>{shown}</Markdown>
              </div>
              {!done && (
                <button onClick={skip} className="relative mt-1 text-xs font-bold text-faint hover:text-muted inline-flex items-center gap-2">
                  Skip animation <Kbd>Space</Kbd>
                </button>
              )}
              </div>

              {page.fieldNote && done && (
                // Phase II made visible: the strange law translated into the science of our world.
                <motion.div initial={{ opacity: 0, y: 8, rotate: -1 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 20 }} className="card mt-4 p-4 flex gap-3 items-start !bg-[#fff6d6]" role="note">
                  <span className="grid place-items-center w-9 h-9 shrink-0 rounded-full border-[2.5px] border-outline bg-gold text-outline shadow-[0_3px_0_var(--color-outline)]"><Lightbulb size={18} /></span>
                  <span>
                    <span className="block eyebrow">Field Guide · in our world</span>
                    <span className="block font-serif font-semibold mt-0.5">{page.fieldNote}</span>
                  </span>
                </motion.div>
              )}

              {page.safety?.distress && (
                // Shown whenever the player's own words sounded upset, whatever the narrator wrote.
                <div className="card mt-4 p-4 text-sm !bg-[#e8f4ff]" role="note">
                  <div className="font-serif font-bold">{head?.mentor.name ?? TEXT.narrator} hopes you are all right.</div>
                  <p className="text-muted mt-1">If something real is worrying you, please talk to a trusted adult. In the UK you can contact Childline free and in confidence: call 0800 1111 or visit childline.org.uk.</p>
                </div>
              )}

              <div className="lg:hidden mt-6 flex items-center gap-4">
                <Narrator isTalking={busy || !done} mood={ignisMood} size={64} sparks={false} mentor={head} />
                <p className="bubble flex-1 px-3 py-2 font-serif font-medium text-sm leading-snug">{busy ? TEXT.busy : `“${page.quip}”`}</p>
              </div>

              {/* What happens next */}
              <div className="mt-8">
                {page.ending && ending ? (
                  done && (
                  <motion.div
                    key={`end-${page.id}`}
                    initial={{ opacity: 0, y: 16, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.7, delay: 0.1 }}
                    className="card p-6 sm:p-8 text-center relative overflow-visible"
                    style={{ boxShadow: `0 0 60px -20px ${endingColor}` }}
                  >
                    <div className="absolute inset-0 rounded-[17px] opacity-25" style={head ? coverStyle(head.hue) : undefined} />
                    <motion.div className="absolute inset-0 rounded-[17px]" style={{ background: endingColor }} initial={{ opacity: 0.5 }} animate={{ opacity: 0 }} transition={{ duration: 1.2, delay: 0.3 }} />
                    <ComicBurst key={page.id} x="50%" y="38%" color={endingColor} word="EUREKA!" size={190} delay={0.45} />
                    <div className="relative">
                      {art.src(`ending-${page.ending.type}`) && (
                        <motion.img
                          src={art.src(`ending-${page.ending.type}`)}
                          alt={art.alt(`ending-${page.ending.type}`)}
                          className="mx-auto -mt-16 mb-2 w-32 h-32 object-contain drop-shadow-[4px_6px_0_var(--color-outline)]"
                          initial={{ scale: 0, rotate: -30 }}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={{ type: 'spring', stiffness: 260, damping: 11, delay: 0.4 }}
                        />
                      )}
                      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.5 }}>
                        <Badge tone={ending.tone}>{ending.label}</Badge>
                      </motion.div>
                      <motion.h2
                        className="toon-title text-4xl sm:text-5xl mt-4 text-[#fff6e2]"
                        style={{ textShadow: `0 0 28px ${endingColor}` }}
                        initial={{ opacity: 0, letterSpacing: '0.3em', filter: 'blur(8px)' }}
                        animate={{ opacity: 1, letterSpacing: '0em', filter: 'blur(0px)' }}
                        transition={{ duration: 1, delay: 0.6 }}
                      >
                        {page.ending.title}
                      </motion.h2>
                      <p className="text-sm text-muted mt-3">
                        {Object.keys(story.pages).length} pages written in this journey{guide.length ? ` · ${guide.length} field guide ${guide.length === 1 ? 'entry' : 'entries'}` : ''}
                      </p>
                      <div className="flex flex-wrap justify-center gap-2 mt-6">
                        {parent && (
                          <Button onClick={() => jump(parent.id)} disabled={busy}><Undo2 size={16} /> Roll back one page</Button>
                        )}
                        <Button onClick={() => setShowMap(true)}><GitFork size={16} /> Fork from the map</Button>
                        {story.mode !== 'homework' && story.unit?.next && (
                          <Button variant="primary" onClick={nextChapter} disabled={busy}>Next unit: {story.unit.next.title}</Button>
                        )}
                        <Button variant="primary" onClick={share}><Share2 size={16} /> Share ending</Button>
                      </div>
                    </div>
                  </motion.div>
                  )
                ) : (
                  (done || busy) && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
                      <div className="font-serif font-bold text-lg text-gold mb-3 mt-2">{busy ? 'Committed!' : 'What do you do?'}</div>
                      <ol className="space-y-2">
                        {picked?.kind === 'custom' && (
                          <motion.li initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                            <ChoiceCard index={null} kind="custom" label={picked.label} kindLabel={TEXT.customKind} committed />
                          </motion.li>
                        )}
                        {page.choices.map((c, i) => {
                          const isPicked = picked?.id === c.id;
                          return (
                            <motion.li
                              key={c.id}
                              initial={{ opacity: 0, x: -12 }}
                              animate={busy && !isPicked ? { opacity: 0.22, x: 0, scale: 0.98, filter: 'grayscale(1)' } : { opacity: 1, x: 0, scale: isPicked ? 1.01 : 1, filter: 'grayscale(0)' }}
                              transition={{ delay: busy ? 0 : i * 0.06, type: 'spring', stiffness: 300, damping: 26 }}
                            >
                              <ChoiceCard
                                index={i + 1}
                                letter={'AB'[i]}
                                id={c.id}
                                kind={c.kind}
                                label={c.label}
                                disabled={busy}
                                committed={isPicked}
                                onPick={(e) => choose(c, e)}
                                title={c.risk === 'risky' ? 'Risky: the dice decide how it goes' : undefined}
                                risky={c.risk === 'risky'}
                              >
                                {burst?.target === c.id && <ComicBurst key={burst.key} x={burst.x} y={burst.y} color={burst.color} word={burst.word} size={96} />}
                              </ChoiceCard>
                            </motion.li>
                          );
                        })}
                      </ol>

                      {busy ? (
                        <div className="mt-5"><WritingIndicator page={page.depth + 2} text={TEXT.writing} /></div>
                      ) : (
                        <>
                          {/* Composer */}
                          <div className="ring-flow card mt-5 transition-shadow">
                            {attachment && (
                              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="flex items-center gap-3 px-3 pt-3">
                                <img src={attachment.preview} alt="Attached image" className="w-12 h-12 object-cover rounded-lg border-[2.5px] border-outline rotate-[-4deg] shadow-[2px_3px_0_var(--color-outline)]" />
                                <span className="text-xs text-muted flex-1">Image attached. {head?.mentor.name ?? TEXT.narrator} will read it: a photo of your homework, or an artefact for the realm.</span>
                                <IconButton label="Remove image" onClick={() => setAttachment(null)}><X size={16} /></IconButton>
                              </motion.div>
                            )}
                            <textarea
                              ref={inputRef}
                              rows={1}
                              value={custom}
                              onChange={(e) => setCustom(e.target.value.slice(0, 280))}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                  e.preventDefault();
                                  if (canSend) sendCustom();
                                } else if (e.key === 'Escape') inputRef.current?.blur();
                              }}
                              placeholder={page.freeForm ? `C) ${page.freeForm}` : 'Or write your own idea…'}
                              className="block w-full resize-none bg-transparent px-4 pt-3.5 pb-1 text-[15px] font-semibold placeholder:text-faint focus:outline-none field-sizing-content max-h-40"
                            />
                            <div className="flex items-center gap-1 px-2 pb-2">
                              <IconButton label="Dictate your idea" active={listening} onClick={listen}>
                                <Mic size={18} />
                                {listening && <Equalizer />}
                              </IconButton>
                              {config?.vision && (
                                <IconButton label="Attach an image: a photo of your homework or an artefact" active={!!attachment} onClick={() => fileRef.current?.click()}><ImagePlus size={18} /></IconButton>
                              )}
                              <span className="ml-auto mr-2 text-xs text-faint tabular-nums">{custom.length > 200 ? `${custom.length}/280` : ''}</span>
                              <motion.div animate={canSend ? { scale: 1 } : { scale: 0.9 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }}>
                                <Button
                                  variant="primary"
                                  size="sm"
                                  disabled={!canSend}
                                  onClick={sendCustom}
                                  aria-label="Send your idea"
                                  className={cx('h-9 w-9 px-0', canSend && 'shadow-[0_0_22px_-2px_var(--color-ember)]')}
                                >
                                  <ArrowUp size={18} />
                                </Button>
                              </motion.div>
                            </div>
                            <input
                              ref={fileRef}
                              type="file"
                              accept="image/*"
                              hidden
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
                                if (f) setAttachment(await toAttachment(f).catch(() => null));
                              }}
                            />
                          </div>
                          <p className="hidden sm:flex flex-wrap items-center gap-x-4 gap-y-1 mt-4 text-xs font-semibold text-faint">
                            <span><Kbd>1</Kbd>–<Kbd>{page.choices.length}</Kbd> choose</span>
                            <span><Kbd>/</Kbd> write</span>
                            <span><Kbd>M</Kbd> timeline</span>
                            <span><Kbd>V</Kbd> voice</span>
                          </p>
                        </>
                      )}
                    </motion.div>
                  )
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </article>
      </div>

      <Sheet open={showMap} onClose={() => setShowMap(false)} title="Timeline">
        <TimelineMap story={story} onJump={jump} busy={busy} />
      </Sheet>
      <Sheet open={showCodex} onClose={() => setShowCodex(false)} title="Codex">
          <div className="eyebrow mb-2">Field Guide</div>
          {guide.length ? (
            <ol className="space-y-2 mb-6">
              {guide.map((g) => (
                <li key={g.id} className="card p-3 text-sm flex gap-2">
                  <Lightbulb size={16} className="shrink-0 mt-0.5 text-ember" />
                  <span><span className="font-semibold">{g.note}</span> <span className="text-faint text-xs">· page {g.depth + 1}</span></span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-faint mb-6">No entries yet. Translate what you discover in the realm into real knowledge and your mentor will write it down here.</p>
          )}
          {page.gm?.state.quest && (
            <>
              <div className="eyebrow mb-2">Quest</div>
              <ol className="space-y-1 mb-6 text-sm">
                {page.gm.state.quest.map((n) => (
                  <li key={n.id} className={cx('flex gap-2', n.status === 'locked' && 'text-faint')}>
                    <span className="w-4 shrink-0">{{ done: '✓', failed: '✗', transformed: '↻', active: '▸', locked: '·' }[n.status]}</span>
                    <span className={cx(n.status === 'active' && 'font-bold', (n.status === 'done' || n.status === 'transformed') && 'line-through text-muted')}>{n.title}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
          {page.gm?.state.npcs && Object.values(page.gm.state.npcs).some((n) => n.met) && (
            <>
              <div className="eyebrow mb-2">Bonds</div>
              <ul className="space-y-2 mb-6">
                {Object.entries(page.gm.state.npcs).filter(([, n]) => n.met).map(([id, n]) => (
                  <li key={id} className="text-sm">
                    <div className="font-bold capitalize">{id.replace(/-/g, ' ')}</div>
                    <div className="grid grid-cols-3 gap-3 mt-1">
                      {(['affinity', 'trust', 'respect'] as const).map((axis) => (
                        <Meter key={axis} label={axis} value={n[axis]} min={-3} max={3} center color="var(--color-gnosis)" />
                      ))}
                    </div>
                    {n.memories.length > 0 && <p className="text-xs text-faint mt-1">Remembers: {n.memories.at(-1)!.text}</p>}
                  </li>
                ))}
              </ul>
            </>
          )}
          {page.gm?.state.world && (
            <>
              <div className="eyebrow mb-2">World</div>
              <p className="text-sm mb-2">Day {page.gm.state.world.day}, {SEGMENTS[page.gm.state.world.segment]}</p>
              <div className="grid grid-cols-2 gap-3 mb-2">
                {page.gm.state.world.clocks.map((c) => <Meter key={c.id} label={c.label} value={c.value} max={c.max} color="var(--color-ember)" />)}
              </div>
              {page.gm.state.world.rumours.length > 0 && (
                <ul className="text-xs text-muted space-y-0.5 mb-2">{page.gm.state.world.rumours.slice(-3).map((r) => <li key={r.id}>“{r.text}”</li>)}</ul>
              )}
              <div className="mb-6" />
            </>
          )}
          {!!page.gm?.state.facts.length && (
            <>
              <div className="eyebrow mb-2">Journal</div>
              <ul className="space-y-1.5 mb-6 text-sm">
                {page.gm.state.facts.map((f) => (
                  <li key={f.id}><span className="font-bold">{f.subject}:</span> <span className="text-muted">{f.text}</span>{f.ref && <span className="font-mono text-[11px] text-faint"> · {f.ref}</span>}</li>
                ))}
              </ul>
              <div className="eyebrow mb-2">Canon</div>
            </>
          )}
          <p className="text-sm text-muted mb-4">Passages your mentor drew on along this path: their own card and the iFairy Universe canon.</p>
          {codex.length ? (
            <ul className="space-y-3">
              {codex.map((l) => (
                <li key={l.ref} className="card p-4">
                  <div className="font-serif font-semibold leading-snug">{l.title}</div>
                  <div className="font-mono text-[11px] text-faint mt-0.5 break-all">{l.ref}</div>
                  <p className="text-sm text-muted mt-2 whitespace-pre-line">{l.excerpt}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-faint">No passages cited yet on this path.</p>
          )}
        </Sheet>
    </div>
  );
}

/** One choice: glowing kind icon, label, and its number key. */
function ChoiceCard({
  index,
  letter,
  id,
  kind,
  label,
  kindLabel: kindLabelOverride,
  risky,
  disabled,
  committed,
  onPick,
  title,
  children,
}: {
  index: number | null;
  /** Options are lettered A and B, per the canon's choice block. */
  letter?: string;
  id?: string;
  kind: ChoiceKind | 'custom';
  label: string;
  kindLabel?: string;
  /** Game Master: picking this option rolls the dice. */
  risky?: boolean;
  disabled?: boolean;
  committed?: boolean;
  onPick?: (e: React.MouseEvent) => void;
  title?: string;
  children?: React.ReactNode;
}) {
  const { color } = KIND[kind];
  const kindLabel = kindLabelOverride ?? KIND[kind].label;
  const Icon = KIND_ICON[kind];
  const iconArt = useArt().src(`icon-${kind}`);
  return (
    <button
      data-choice={id}
      disabled={disabled && !committed}
      onClick={committed ? undefined : onPick}
      title={title}
      className={cx(
        'paper sticker spotlight group relative w-full flex items-center gap-4 text-left bg-surface px-3.5 py-3',
        disabled && !committed && 'opacity-40',
        committed && 'commit-glow cursor-default',
      )}
      style={{ ['--k' as string]: color, ['--spot' as string]: color }}
    >
      <span
        className={cx('grid place-items-center w-11 h-11 rounded-full shrink-0 border-[2.5px] border-outline text-white shadow-[0_3px_0_var(--color-outline)] transition-transform group-hover:scale-110 group-hover:-rotate-12', committed && 'animate-bounce')}
        style={{ background: `radial-gradient(circle at 35% 30%, color-mix(in srgb, ${color} 55%, white), ${color})` }}
      >
        {iconArt ? (
          <img src={iconArt} alt="" className="w-[130%] max-w-none h-[130%] object-contain drop-shadow-[1px_2px_0_#241913]" />
        ) : (
          <Icon size={20} strokeWidth={2.5} className="drop-shadow-[1px_1px_0_#241913]" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-bold leading-snug">{letter && <span className="mr-1.5 font-serif" style={{ color }}>{letter})</span>}{label}</span>
        <span className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide" style={{ color }}>
          {kindLabel}
          {kind !== 'custom' && <span className="text-faint normal-case">· {KIND[kind].learn}</span>}
          {risky && <span className="text-faint normal-case">· 🎲 risky</span>}
        </span>
      </span>
      {index !== null && <Kbd>{index}</Kbd>}
      {children}
    </button>
  );
}
