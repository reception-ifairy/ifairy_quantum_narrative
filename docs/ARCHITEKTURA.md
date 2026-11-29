# Architektura

**IGNIS // iFairy Academy** to interaktywna gra edukacyjna „wybierz własną drogę” osadzona w kanonie iFairy Universe, dla klas Year 1–6. Podróż prowadzi **mentor z karty** (jeden iFairy na przedmiot) przez swoją krainę według modelu 3 faz (wejście, przekład na prawdziwe cele jednostki, personalizacja). IGNIS jest gospodarzem strony głównej.

- **Mentorzy** to karty w repo (`content/cards/*.json`, schemat `shared/cards.ts`, opis: [KARTY.md](KARTY.md)).
- **Curriculum** (jednostki Y1–Y6 z celami DfE, profile lat) przychodzi z API curriculum.ifairy.co.uk (`server/curriculum/client.ts`).
- **Kanon iFairy** (reguły narracji i bezpieczeństwa, humor, canon lock, wygląd iFairies, checklista portali, Tinkermasterzy i przewodnicy głosu, lore na żywo) przychodzi z API lore iFairy Universe.
- **Sync** zamraża każdego mentora razem z curriculum przedmiotu i kanonem.
- **Wycofane:**
  - w 7.0: 14 światów IGNISa;
  - w 6.0: świat Grimm Protocol i 40 przygód z kanonu.
  Ich zapisane historie serwer archiwizuje (410).

Jeden proces Node (Express) obsługuje API gry, panel admina i frontend React (w dev przez Vite, w produkcji jako statyczny build).

```mermaid
flowchart LR
  P[Gracz<br/>przeglądarka] -- "#/ · #/story/:id" --> FE[Frontend React]
  S[Sysadmin] -- "#/admin" --> FE
  FE -- "/api/*" --> API[Express<br/>server/app.ts]
  API --> MED[Media<br/>server/media.ts]
  MED -- ilustracje --> GI[(Gemini / OpenAI)]
  MED -- głos --> TT[(OpenAI TTS / Gemini TTS)]
  S -- "Art kit" --> AK[Art Kit<br/>server/artkit/]
  AK -- "plan (style bible + prompty)" --> CL
  AK -- "26 grafik" --> OI[(OpenAI Images)]
  AK -- "opublikowany zestaw" --> FE
  API --> FS[(DATA_DIR<br/>config, historie, media)]
  API --> IF[Tura mentora<br/>server/story/worlds/ifairy/]
  IF -- "strona jako JSON" --> CL[(Claude<br/>Anthropic)]
  IF -- "terminy kanonu" --> UV[(iFairy Universe<br/>API lore :8793)]
  S -- "Sync" --> UC[Karty mentorów + curriculum + kanon<br/>server/universe/]
  UC -- "REF → chunk" --> UV
  FE -. "głos i dyktowanie w przeglądarce" .- P
```

---

## 1. Struktura repozytorium

```
.
├── server.ts                  Punkt startowy: createApp() + Vite (dev) albo statyczny dist/ (prod)
├── server/
│   ├── app.ts                 Aplikacja Express: nagłówki, JSON, /api/health, routery, /media, obsługa błędów
│   ├── routes.ts              Publiczne API gry: mentorzy, podróże (rok, jednostka, tryb), akcje, cofanie, następna jednostka, ilustracje, głos, limity, archiwum
│   ├── admin.ts               API panelu admina: autoryzacja, konfiguracja, test kluczy i listy modeli, testy na żywo
│   ├── config.ts              Konfiguracja (zod) w DATA_DIR/config.json, klucze (panel > zmienna środowiskowa), maskowanie
│   ├── media.ts               Wybór dostawcy ilustracji i głosu, styl ilustracji, mapowanie błędów dostawców
│   ├── artkit/
│   │   ├── planner.ts         Claude jako dyrektor artystyczny: style bible + prompt na slot; składanie promptu obrazu
│   │   ├── generator.ts       Kolejka renderów OpenAI (3 naraz), publikacja i cofnięcie publikacji
│   │   ├── store.ts           Stan art kitu (DATA_DIR/artkit/kit.json) i pliki obrazów, sprzątanie
│   │   └── routes.ts          Publiczne /api/artkit, /artkit/*, /favicon.png, /og.png; API panelu art kitu
│   ├── providers/
│   │   ├── anthropic.ts       Klient Claude, lista modeli, czytelne błędy SDK
│   │   ├── gemini.ts          Lista modeli, ilustracje (z obrazem referencyjnym), TTS (PCM → WAV)
│   │   ├── openai.ts          Lista modeli, ilustracje (gpt-image / DALL·E), TTS (mp3)
│   │   └── types.ts           ModelInfo, Media, ProviderError, czyszczenie komunikatów błędów
│   ├── gm/
│   │   ├── kernel/rng.ts      Kości z HMAC(seed, historia|rodzic|ruch|indeks), commit sha256 ziarna
│   │   ├── kernel/rules.ts    2d6 + podejście (siła), pasma, opcje wyniku jako dane, walidacja wyboru
│   │   ├── kernel/events.ts   Zdarzenia GM i czysty reduktor (meters, przedmioty, warunki, fakty, NPC, quest, czas, zegary)
│   │   ├── kernel/quests.ts   Szkielety questów per łuk nauki (3 fazy, zadanie domowe), cele przekształcone, zegary
│   │   ├── tools.ts           Narzędzia GM (strict), limity na stronę, Ledger zamieniający wywołania w zdarzenia
│   │   ├── loop.ts            Pętla narzędzi: rundy, termin, ostatnia runda bez narzędzi, lint i naprawa, sędzia Haiku, probe
│   │   ├── safety.ts          Redakcja danych osobowych, flaga niepokoju, lint strony (bogowie, pytania o dane, kontrakt wyborów)
│   │   └── audit.ts           Audyt historii: kości z ziarna, stan = rodzic + zdarzenia
│   ├── cards/
│   │   ├── registry.ts        Karty mentorów z content/cards: walidacja, problemy, jeden mentor na przedmiot
│   │   └── legacy.ts          Tolerancyjny parser uszkodzonych plików legacy (karty ambasadorów, curricula.json)
│   ├── curriculum/
│   │   └── client.ts          Klient curriculum.ifairy.co.uk: jednostki Y1–Y6 z celami, profile lat (tylko etykiety przedmiotu i roku)
│   ├── universe/
│   │   ├── client.ts          Klient API lore (klucz, grant, timeouty), searchCanonSafe: cache 10 min, nigdy nie rzuca błędem
│   │   ├── terms.ts           Lista dozwolonych terminów kanonu; z niej (i tylko z niej) składa się zapytanie o lore
│   │   ├── canon.ts           Referencje kanonu: narracja i bezpieczeństwo (CORE_REFS), Tinkermasterzy, głosy, blokada wizualna, portale
│   │   ├── catalogue.ts       Sync: kanon (REF → oczekiwany chunk) + karta mentora [C1] + curriculum przedmiotu → snapshot z hashem
│   │   ├── store.ts           DATA_DIR/universe: catalogue.json i niezmienne snapshoty mentorów
│   │   ├── pii.ts             Wzorce danych osobowych z guardu Universe (imię bohatera iFairy)
│   │   └── admin.ts           API panelu: status (też curriculum i karty), test Universe i curriculum, sync, podgląd promptu dla roku i trybu
│   └── story/
│       ├── engine.ts          Wspólne: StoryError, PlayerAction, pick(), pathTo(), test modelu w panelu
│       ├── public.ts          publicStory(): przeglądarka dostaje kartę mentora i jednostkę, nie materiał promptu
│       ├── store.ts           Zapis historii (pamięć + JSON na dysku) i plików mediów, ochrona ścieżek
│       └── worlds/ifairy/
│           ├── prompt.ts      Prompt mentora (persona z karty, jednostka, profil roku, 3 fazy, profil dla dzieci) ze snapshotu i podróży
│           ├── humour.ts      Przykłady humoru mentorów (poprzeczka, nie szablon)
│           ├── page.ts        Schemat strony i normalizacja (siły, opcja C, faza, Field Guide, bez śmierci)
│           └── turn.ts        Start podróży (rok, jednostka, tryb), powitanie z karty, akcja, lore na żywo, następna jednostka kursu
├── shared/
│   ├── artkit.ts              Sloty stałe + mentorSlots() (portret i okładka krainy z karty) i typy art kitu
│   ├── cards.ts               Mentor Card v2 (zod), walidacja kanonu, lata Y1–Y6, słownik przedmiotów
│   ├── types.ts               Typy wspólne dla serwera i klienta: Story, Page, Choice, Stats, Phase, Force, PublicStory
│   └── universe.ts            AdventureCard (mentor + jednostki), AdventureSnapshot (karta, curriculum), UnitBrief, YearBrief, NpcCard, courseOf()
├── src/                       Frontend (React 19, Tailwind 4, motion)
│   ├── main.tsx               Start: MotionConfig (ograniczenie ruchu), podświetlenie za kursorem
│   ├── App.tsx                Router oparty na hash, ekrany ładowane na żądanie, śnieg, powiadomienia
│   ├── api.ts                 Klient HTTP API gry i admina, zapamiętane rozgrywki (localStorage)
│   ├── artkit.ts              useArt(): opublikowany art kit (slot → URL), pobierany raz na wczytanie strony
│   ├── ui.tsx                 System komponentów: Button, IconButton, Badge, Meter, Segmented, Sheet, Toast, Logo, SnowToggle
│   ├── meta.ts                Siły jako sposoby uczenia się, fazy, zakończenia, teksty czytnika, okładki, „x min ago”
│   ├── prefs.ts               Przełącznik śniegu (localStorage + useSyncExternalStore)
│   ├── index.css              Tokeny motywu (@theme), konteksty drewno / papier, komponenty CSS, animacje
│   ├── components/
│   │   ├── SVGCharacter.tsx   IGNIS, gospodarz Akademii: księga-robot z ekranem CRT, nastroje, skrzydła, mówienie
│   │   ├── Effects.tsx        ComicBurst, EmberSparks, StringLights, Snow, Equalizer, RuneLoader
│   │   └── TimelineMap.tsx    Drzewo forków z cofaniem
│   └── screens/
│       ├── Home.tsx           Akademia: IGNIS, 3 fazy, imię, język i sposób uczenia się, mentorzy, arkusz rok → jednostka → tryb, zapisane podróże
│       ├── Story.tsx          Czytnik: strona z fazą, Field Guide, wybory, własne słowa i zdjęcie, ilustracja, głos, zakończenia, kolejny etap, Codex, skróty
│       ├── Admin.tsx          Konsola sysadmina
│       ├── ArtKitPanel.tsx    Sekcja „Art kit”: plan, render, podgląd, edycja promptów, publikacja
│       └── UniversePanel.tsx  Sekcja „iFairy Universe & curriculum”: Universe, curriculum, karty, sync, podgląd promptu mentora
├── content/
│   ├── cards/                 12 kart mentorów (Mentor Card v2), recenzowane w PR
│   └── legacy/                Oryginalne pliki legacy (dla proweniencji; runtime ich nie czyta)
├── scripts/cards/             check.ts (npm run cards:check), forge.ts (npm run cards:forge)
├── tests/                     Vitest: strona i kontekst, konfiguracja, dostawcy, API, Universe i curriculum, karty i legacy, Akademia, GM, art kit (sztuczne Anthropic, OpenAI, Universe)
├── docs/                      Ta dokumentacja, OPERATORZY.md i QUANTUM_EDUVERSE.md (źródło projektu)
├── .github/workflows/ci.yml   CI: typecheck, testy, build
└── data/ (gitignored)         Tworzony w runtime: config.json, stories/, media/, artkit/, universe/
```

---

## 2. Przebieg jednej tury

```mermaid
sequenceDiagram
  participant G as Gracz
  participant F as Frontend (Story.tsx)
  participant A as API (routes.ts)
  participant E as Tura (worlds/ifairy/turn.ts)
  participant C as Claude
  participant M as Media (Gemini/OpenAI)

  G->>F: klika wybór 2 / wpisuje ruch / dołącza obraz
  F->>F: wybuch komiksowy, karta „Committed”, reszta gaśnie
  F->>A: POST /api/story/:id/act {pageId, choiceId | custom, image?}
  A->>A: limit zapytań, walidacja (zod), blokada historii
  A->>E: act(story, pageId, input)
  E->>E: sprawdza wybór i zakończenie, ekranuje dane osobowe
  E->>C: system (cache) + ostatnie 6 stron + STAN + styl uczenia się + fragmenty kanonu + akcja [+ obraz]
  C-->>E: JSON strony (structured output, z fazą i Field Guide)
  E->>E: normalizacja, przycięcie wskaźników, ekwipunek, cytaty, id
  A->>A: zapis do DATA_DIR/stories/:id.json
  A-->>F: {page, story}
  F->>F: przewrócenie strony, efekt pisania, +N/−N na wskaźnikach
  F->>A: POST /page/:pageId/image (w tle)
  A->>M: [blokada wyglądu iFairy] + styl + kraina + wygląd mentora z karty + opis sceny [+ obraz referencyjny]
  M-->>A: obraz → DATA_DIR/media/:story/:page.png
  A-->>F: {url} → ilustracja „wywołuje się”
  opt włączony głos
    F->>A: POST /page/:pageId/speech
    A-->>F: {url} albo null (wtedy czyta przeglądarka)
  end
```

Najważniejsze decyzje:
- **Stan gry trzyma serwer.** Klient wysyła tylko `pageId` + `choiceId` albo tekst własnego ruchu, więc nie może podrobić odpowiedzi modelu ani statystyk.
- **Tekst nie czeka na ilustrację.** Obraz i głos generują się osobnymi wywołaniami w tle.
- **Koszt kontekstu jest stały:** Claude dostaje tylko ostatnie 6 stron, a starsze trafiają do kontekstu jako streszczenie, które model sam aktualizuje co stronę. Prompt systemowy jest stały dla pary świat + język, więc trafia do cache'a.
- **Gałęzie są tanie:** każda strona zapisuje pełny stan (wskaźniki, ekwipunek, fazę, notatkę Field Guide), więc cofnięcie to tylko przesunięcie wskaźnika `currentPageId`. Błąd to nowa gałąź rzeczywistości.

---

## 2a. Akademia: Sync i tura

**Sync** (panel → „iFairy Universe & curriculum” → *Sync now*) zamraża każdego mentora:
1. Kanon z Universe: każdy REF musi trafić w oczekiwany chunk, inaczej cały Sync kończy się błędem i zostają poprzednie snapshoty.
2. Profile lat Y1–Y6 z curriculum, raz na Sync. Brak profilu daje domyślne wartości dla tego roku.
3. Karty z `content/cards`. Karta z błędem trafia do raportu i jest pomijana.
4. Dla każdej karty: jednostki przedmiotu Y1–Y6 (`/v1/units?subject&year`, z celami DfE). Snapshot zawiera:
   - kartę;
   - `curriculum` (rok → profil i jednostki);
   - `[C1]` (strona mentora złożona z karty);
   - kanon;
   - NPC (asystenci z sekretami, Tinkermasterzy, głosy);
   - blokadę wizualną.
   Wersja ma postać `kanon+curriculum8#hash8`. Błąd curriculum dla przedmiotu działa fail-closed per mentor: zostaje poprzedni snapshot.

**Start podróży** (`POST /api/story` z `adventureId`, `year`, `unitId?`, `mode`):
- `startAdventure` przypina snapshot, `year`, `unitId` (domyślnie pierwsza jednostka roku) i `mode`;
- jednostka spoza kursu albo rok bez jednostek dają 404.

**Tura:**
1. `buildLoreQuery()` składa do 8 terminów z listy dozwolonych: glosariusz kanonu, kraina i asystenci, terminy z ruchu gracza i sceny. Tekst gracza nigdy nie trafia do Universe ani do curriculum.
2. `searchCanonSafe()` zwraca fragmenty z uchwytami L1–L4; przy awarii Universe tura idzie dalej bez nich.
3. Claude dostaje prompt systemowy `ifairySystemPrompt(snap, lang, maxDepth, gm, journey)`:
   - persona mentora z karty;
   - kanon;
   - jednostka z celami;
   - blok roku (długość zdań, nowe terminy, pochwały, słowa zakazane, długość narracji wg poziomu);
   - łuk nauki (`three-phase` albo `homework`).
   Prompt jest stały przez całą podróż (cache). Pierwsza tura niesie powitanie z karty z imieniem odkrywcy.
4. `toIfairyPage()` normalizuje stronę jak wcześniej. W trybie GM `lintPage()` łapie też słowa zakazane roku i daje jedną rundę naprawy.

**Następna jednostka:** `POST /api/story/:id/next-chapter` (tylko quest, po zakończeniu) startuje nową podróż z kolejną jednostką kursu: ten sam przedmiot, kolejność rok → `order`. Bierze najnowszy snapshot mentora i przenosi więzi, fakty, przedmioty i styl uczenia się.

---

## 2b. AI Game Master

Włączany w panelu (*Game Master*), działa tylko dla podróży rozpoczętych, gdy jest włączony (`Story.gm`). Zasada: **kod decyduje, model opowiada**.

```mermaid
sequenceDiagram
  participant A as routes.ts
  participant T as worlds/ifairy/turn.ts
  participant K as gm/kernel
  participant L as gm/loop.ts
  participant C as Claude
  participant X as gm/tools.ts (Ledger)

  A->>T: act(story, pageId, {choiceId | custom})
  T->>T: screenInput: redakcja danych osobowych, flaga niepokoju
  alt wybrana opcja ma risk = risky
    T->>K: rollCheck (pre-roll) z HMAC(seed, historia|rodzic|ruch|indeks)
  end
  T->>L: runGmTurn (GM CONTEXT: podejścia, warunki, fakty, pre-roll, flagi)
  loop do maxRounds, w budżecie czasu
    L->>C: system (cache) + narzędzia (strict, stała kolejność) + rozmowa
    C-->>L: tool_use (roll_check, choose_outcome, grant_item, …)
    L->>X: wykonanie po kolei, limity, walidacja reguł
    X-->>L: tool_result (wszystkie w jednej wiadomości)
  end
  C-->>L: strona JSON (bez statystyk i przedmiotów)
  L->>L: lint (+ opcjonalnie sędzia Haiku) → najwyżej jedna naprawa
  L->>X: settle(): nierozstrzygnięte rzuty dostają najłagodniejszy wynik
  L-->>T: Page z page.gm = {rolls, events, state, trace, usage}
```

- **Mechanika:** 2d6 + podejście (najsilniejsza siła +2, pozostałe +1), ryzyko ±1, warunki −1, suma modyfikatorów −2..+3. 10+ jasny sukces (korzyść), 7–9 sukces z kosztem (koszt + korzyść), 6− zwrot akcji (ruch GM, nigdy porażka). Opcje wyniku i ich efekty są danymi w `rules.ts`.
- **Brak narzędzia = brak skutku:** schemat strony GM nie ma pól statystyk ani ekwipunku. Każda zmiana to zdarzenie z narzędzia, a `fold(stan rodzica, zdarzenia)` musi dać zapisany stan (sprawdza to audyt).
- **Uczciwe kości:** ziarno jest tylko na serwerze (`Story.gmSecret`), przeglądarka dostaje jego sha256 (`gmCommit`). Ten sam ruch po cofnięciu daje te same kości.
- **Cache:** narzędzia i prompt systemowy są stałe (kolejność renderowania: narzędzia → system → wiadomości), drugi breakpoint stoi na końcu tury gracza. Wiadomości w turze są tylko dopisywane (zachowane bloki thinking).
- **NPC:** karty w snapshocie: asystenci mentora (`assistant: true`, zawsze na liście GM, z sekretami z karty), 12 Tinkermasterów i 4 przewodników głosu z kanonu. Relacje affinity / trust / respect (−3..3), pamięć z ważnością (8 najważniejszych), sekrety ujawniane tylko przez `reveal_secret` przy odpowiednim zaufaniu. Tekst sekretu nie trafia do promptu, dopóki nie zostanie ujawniony.
- **Quest, konsekwencje, świat:** szkielet celów zależny od łuku nauki (`three-phase`: portal, eksperyment, wzór, przekład jako kulminacja, „zrób to po swojemu”; `homework`: pokaż, zrozum, krok, rozwiązanie jako kulminacja, wyjaśnij), cele zamknięte, nieudane albo przekształcone. Zaplanowane konsekwencje odpalają się jako zdarzenia kernela na stronie, na którą przypadają. Każda strona to pora dnia dalej; zegary zagrożeń i plotki (prawdziwość widzi tylko GM). Notatki reżysera w GM CONTEXT pilnują tempa; zakończenie `canon` wymaga zamkniętej kulminacji.
- **Kurs jako ścieżka:** `POST /api/story/:id/next-chapter` po zakończeniu questu tworzy podróż z kolejną jednostką kursu, z przeniesionymi podejściami, więziami, faktami, przedmiotami i stylem uczenia się (`Story.campaign`, stan startowy w `Story.gmStart`). Tryb homework nie jest ścieżką (400).
- **Budżet:** `gm.turnBudgetMs` (domyślnie 75 s) przy nginx `proxy_read_timeout` 180 s; poniżej 20 s następna runda idzie z `tool_choice: none`, poniżej 8 s tura kończy się 502 bez zapisu.

---

## 3. Art Kit: jak powstaje szata graficzna

```mermaid
sequenceDiagram
  participant S as Sysadmin (Art kit)
  participant R as artkit/routes.ts
  participant P as planner.ts
  participant C as Claude
  participant G as generator.ts
  participant O as OpenAI Images
  participant F as Frontend (useArt)

  S->>R: POST /api/admin/artkit/plan {notes}
  R->>P: planArtKit(notes)
  P->>C: system (gra, paleta UI, model Ignisa, wygląd iFairy) + sloty + notatki (stream, effort high)
  C-->>P: style bible + prompt i alt dla każdego slotu
  P-->>R: plan (brakujące sloty z briefu) → kit.json
  S->>R: POST /generate {slots?}
  R->>G: kolejka (3 naraz)
  loop każdy slot
    G->>O: style bible + prompt slotu + ograniczenia (rozmiar, tło, jakość)
    O-->>G: PNG → DATA_DIR/artkit/files/<slot>-<id>.png
  end
  S->>R: POST /publish
  F->>R: GET /api/artkit → {slot: url}
  F->>F: podmienia CSS/SVG na grafiki tam, gdzie slot ma obraz
```

**Sloty** (`shared/artkit.ts` + `server/artkit/slots.ts`): scena warsztatu z portalem, Ignis (poza bohatera, Ignis malujący), dla każdej karty portret mentora (`portrait-<id>`, przezroczysty) i okładka krainy (`cover-<id>`), 4 ikony sił, 3 odznaki zakończeń, znak marki i karta do udostępniania. Nowa karta przynosi swoje sloty sama. Każdy slot zna swoje miejsce w interfejsie, więc plan uwzględnia kadrowanie (okładki są przycinane do paska) i czytelność w małym rozmiarze (ikony 44 px).

---

## 4. Model danych (`shared/types.ts`)

| Typ | Pola kluczowe | Uwagi |
|---|---|---|
| `Story` | `id`, `taleId` (id karty mentora), `lang`, `heroName`, `timeline`, `rootPageId`, `currentPageId`, `pages`, `world: "ifairy"`, `adventure`, `year`, `unitId`, `mode`, `maxDepth`, `style` | Wszystkie strony wszystkich gałęzi w jednej mapie. Brak `world` albo rodzaj spoza Edu-Verse = archiwum (410) |
| `Page` | `parentId`, `depth`, `action`, `narration`, `quip`, `mood`, `choices`, `ending`, `stats`, `inventory`, `summary`, `imagePrompt`, `imageUrl`, `audioUrl`, `lore`, `freeForm`, `scene`, `phase`, `fieldNote`, `safety`, `gm` | Pełny stan po tej stronie |
| `Choice` | `id`, `label`, `kind` (`logos` · `mythos` · `gnosis` · `phantasia`), `risk?` | `id` nadaje serwer; siła to zarazem sposób uczenia się |
| `Stats` | `chaos` = Dysonans 0..100, `karma` = Harmonia −100..100, `mana` = Etherium 0..100 | Start: 0 / 0 / 60. Nazwy pól zostały z pierwszej wersji gry |
| `PageGm` (`shared/gm.ts`) | `rolls` (kości, modyfikatory, pasmo, wybrane opcje, `streamKey`), `events`, `state` (podejścia, warunki, fakty, NPC, quest, świat), `trace`, `usage` | Tylko podróże z Game Masterem; fakty `gm_only` nie wychodzą do przeglądarki |
| `AdventureSnapshot` (`shared/universe.ts`) | karta na stronę główną (`id`, `kind: "mentor"`, `order`, `emoji`, `hue`, `title`, `tagline`, `mentor` {imię, tytuł, przedmiot, kraina}, `units` rok → jednostki, `version`) + `card` (Mentor Card v2), `curriculum` (rok → `profile`, `units` z celami), `curriculumVersion`, `setting`, `cast`, `loreTerms`, `art`, `sources` (C1 strona mentora, dalej kanon), `checklist`, `canonVersion`, `hash`, `npcs`, `imageLock` | Zamrożony przy Sync, przypięty do podróży przy starcie |

**Zasady gry pilnowane po stronie serwera** (`toIfairyPage` / `toGmPage` / `ifairyAct`):
- zmiana każdego wskaźnika to najwyżej ±25 na stronę (z Game Masterem tylko przez zdarzenia narzędzi);
- najwyżej 3 wybory (z Game Masterem 2 z różnymi siłami), a przy zakończeniu żadnych i bez opcji C;
- typ wyboru to jedna z czterech sił, faza jedna z trzech; zakończenia spoza `canon` · `subverted` · `secret` zamieniają się w `canon`;
- ekwipunek ma najwyżej 12 unikalnych przedmiotów, a obraz dołączony przez gracza dopisuje się jako `🖼 opis`;
- wartości spoza listy (nastrój, siła, faza, typ zakończenia) zamieniają się w bezpieczną wartość domyślną, więc strona nie wysypuje się z ich powodu.

---

## 5. Gdzie leżą dane

| Miejsce | Zawartość |
|---|---|
| `DATA_DIR/config.json` (prawa 600) | Ustawienia z panelu i klucze zapisane w panelu |
| `DATA_DIR/stories/<id>.json` | Pełne historie (cache w pamięci + zapis na dysk); historie z wycofanych światów (też 14 światów IGNISa) zostają, ale nie są serwowane |
| `DATA_DIR/media/<storyId>/<pageId>.png\|mp3\|wav` | Wygenerowane ilustracje i nagrania, serwowane pod `/media/...` |
| `DATA_DIR/artkit/kit.json` | Plan art kitu, stan każdego slotu, opublikowany zestaw |
| `DATA_DIR/artkit/files/*.png` | Grafiki art kitu, serwowane pod `/artkit/...` z cache „immutable” |
| `DATA_DIR/universe/catalogue.json` | Wynik ostatniego Sync: wersja kanonu, bieżący snapshot każdego mentora, raport |
| `DATA_DIR/universe/snapshots/<id>@<hash8>.json` | Niezmienne snapshoty mentorów (trzymane są 3 ostatnie na mentora) |
| `localStorage` gracza | `ignis.runs` (do 20 podróży; lista pokazuje tylko podróże Akademii), `ignis.lang`, `ignis.hero`, `ignis.year`, `ignis.force` (sposób uczenia się), `ignis.snow` |
| `sessionStorage` sysadmina | `ignis.adminPw` (tylko na czas karty) |

---

## 6. Frontend

- **Routing przez hash:** `#/` to ekran główny, `#/story/:id` czytnik, `#/admin` konsola. Czytnik i konsola ładują się na żądanie.
- **Dwa konteksty kolorów, te same tokeny:**
  - domyślny to *drewniana ściana* (jasny tekst na ciemnym tle);
  - klasy `.card` / `.paper` przełączają te same tokeny (`--color-ink`, `--color-surface`, …) na *papier* (ciemny tekst na kremowym tle).
  
  Dzięki temu komponent działa w obu miejscach bez wariantów.
- **Animacje:**
  - `motion` obsługuje przejścia stron, wskaźniki, listy, panele i powiadomienia;
  - czyste CSS obsługuje wybuchy komiksowe, iskry, lampki, śnieg i kominek;
  - SMIL (animacje wewnątrz SVG) obsługuje twarz i skrzydła IGNISa na stronie głównej; w czytniku narruje mentor (portret z art kitu albo medalion w kolorze karty).
  
  Wszystko respektuje systemowe ograniczenie ruchu.
- **Skróty w czytniku:** `1`–`4` wybór, `/` własny ruch, `M` mapa linii czasu, `V` czytanie na głos, `Spacja` pominięcie animacji tekstu.
- **Jedna Akademia:** strona główna pokazuje mentorów, gdy Akademia jest włączona i zsynchronizowana, a inaczej kartę „The portals are still closed”. Teksty czytnika, siły jako sposoby uczenia się, fazy i zakończenia są w `src/meta.ts`, a kolory sił w tokenach `--color-logos` / `-mythos` / `-gnosis` / `-phantasia`.
