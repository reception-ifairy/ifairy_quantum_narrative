# Historia zmian

Wszystkie zmiany od pierwotnej aplikacji z Google AI Studio do obecnej gry **IGNIS // iFairy Academy** (6.x: **IGNIS // iFairy Quantum Edu-Verse**, do 5.1.0: **IGNIS // OS: Grimm Protocol**).

Od 6.0.0 projekt żyje w osobnym repo `ifairy_quantum_narrative`, wydzielonym z [reception-ifairy/book](https://github.com/reception-ifairy/book) (commit `e9f65e3`). Wpisy poniżej 6.0.0 opisują historię w `book`; ich kod jest tylko tam.

---

## 7.0.0 · Akademia iFairy: mentorzy z kart i curriculum

Grę prowadzą teraz mentorzy z kart postaci, a materiał nauki przychodzi z curriculum.ifairy.co.uk. IGNIS zostaje gospodarzem strony głównej. Szczegóły formatu i kuźni kart: [docs/KARTY.md](docs/KARTY.md).

**Karty mentorów**
- **Format:** nowy Mentor Card v2 (`shared/cards.ts`, zod) z walidacją kanonu: iFairy to „they”, bez bogów, siły nie są postaciami.
- **Zestaw:** 12 kart w `content/cards/`:
  - Rachmus i Verbatim zdestylowani z kart legacy;
  - 10 nowych mentorów z imionami Tinkermasterów z legacy `curricula.json`;
  - Kinetika (WF) jest nową postacią.
- **Narzędzia:** `npm run cards:check` (też w CI i w `check`) oraz `npm run cards:forge` (Claude pisze szkic karty z jednostek curriculum).
- **Pliki legacy:** oryginalne, uszkodzone pliki są w `content/legacy/`. `server/cards/legacy.ts` naprawia przecinki na końcu i nadmiarowe lub brakujące klamry, rozcina sklejone fragmenty i odzyskuje 27 modułów curriculum.

**Curriculum**
- **Klient:** `server/curriculum/client.ts` (klucz konsumenta, `CURRICULUM_API_KEY` / `CURRICULUM_API_URL` albo panel).
- **Sync zamraża dla każdego mentora:**
  - jednostki Y1–Y6 (z celami DfE);
  - profile lat (długość zdań, liczba nowych terminów, pochwały, słowa zakazane en/pl);
  - kanon iFairy.
- **Błędy curriculum:** przy błędzie mentor zachowuje poprzedni snapshot (fail-closed).

**Podróż: mentor × rok × jednostka × tryb**
- **Pola i API:** `Story.year` · `unitId` · `mode` (`quest` albo `homework`); `POST /api/story` przyjmuje `year`, `unitId` i `mode`.
- **Prompt:** prompt mentora (`prompt.ts`) składa się z:
  - persony z karty;
  - modelu 3 faz na jednostce (faza I to prawo krainy, faza II to prawdziwe cele, faza III to personalizacja);
  - bloku roku z profilu (długość narracji wg poziomu);
  - asystentów jako NPC.
  Powitanie z karty otwiera podróż.
- **Lint stron:** łapie słowa zakazane dla roku i daje jedną rundę naprawy w GM.
- **Ścieżka kursu:** `next-chapter` prowadzi do następnej jednostki kursu (Y2 → Y3 przechodzi płynnie), z przeniesionymi więziami, faktami i przedmiotami.
- **Game Master:** asystenci są zawsze na liście NPC.
- **Ilustracje:** mentor i asystenci dostają blokadę wizualną R6, a wygląd mentora z karty idzie do promptu ilustracji.

**Wycofane:** 14 światów IGNISa (Siedem Światów, laby, Portal Zadań; ten ostatni jest teraz trybem „Homework help” każdego mentora). Historie z tych światów zwracają 410. `server/universe/seeds.ts` → `canon.ts` (zostały tylko referencje kanonu).

**Frontend**
- **Strona główna:** siatka mentorów i arkusz „rok → jednostka → tryb”.
- **Czytnik:** mentor jest narratorem (portret z art kitu albo medalion), a nagłówek pokazuje rok i jednostkę. Zamiast „Continue to Stage” jest „Next unit: …”.
- **Panel:** sekcja Curriculum (adres, klucz, Test), lista kart z błędami i podgląd promptu dla roku i trybu.

**Art Kit:** sloty `portrait-<id>` i `cover-<id>` budowane z kart (`server/artkit/slots.ts`) zamiast 14 okładek światów.

**Testy:** 90 (było 82), m.in.:
- sztuczne API curriculum;
- parser legacy na prawdziwych uszkodzonych plikach;
- walidacja kanonu kart;
- snapshot mentora;
- start z rokiem i jednostką;
- kurs jako ścieżka;
- słowa zakazane.

Ewaluacje GM przepisane na mentorów.

---

## 6.0.0 · Quantum Edu-Verse: gra skupiona na projekcie z dokumentu

Gra skupia się wyłącznie na projekcie z [docs/QUANTUM_EDUVERSE.md](docs/QUANTUM_EDUVERSE.md). Zostają iFairy Universe, Ignis (księga-robot ze skrzydełkami) i klimat cyber-magii; reszta pamięci opowieści jest wyczyszczona.

- **Usunięte:** świat Grimm Protocol (5 baśni, sarkastyczny Ignis 16+, `shared/tales.ts`, `server/story/prompts.ts`, silnik Grimm, `GET /api/tales`, test `grimm-golden`), 40 przygód z kanonu (6 haków portali, 8 aktów Sagi If-AI, 26 Dzielnic Podróżników z kopiami `seed-only`) i persona Narratora-Archiwisty (awatar i fragmenty kanonu o jego tożsamości). Stare historie zostają na dysku, ale `GET/POST /api/story/:id…` zwraca dla nich 410, a przeglądarka zapomina je z listy rozgrywek. Katalog sprzed 6.0 nie serwuje żadnej przygody, dopóki sysadmin nie zrobi Sync.
- **Światy Edu-Verse** (`server/universe/seeds.ts`, autorskie, nie węzły kanonu): Siedem Światów jako ścieżka etapami (BleepWorld, Loopia, Textosfera, Probabilion, Narramagia, Fraktalia, Sympathos), sześć Cyber-Magicznych Laboratoriów (Grawi-Lab, Zakrzywiona Czytelnia, Lewitas, Kraina Przewijania, Koloratura, Chrono-Wyprawy) i Portal Zadań Domowych. Każdy świat ma dominujące prawo, doświadczenie, przekład na naukę naszego świata i efekty nauki; obsada ma imiona i autorskie sekrety dla Game Mastera.
- **Sync** zamraża każdy świat razem z kanonem, w którym jest opowiadany: reguły bezpieczeństwa, system humoru, struktura scen i blok wyborów, canon lock, wygląd iFairies i blokada wizualna R6, checklista portali, Tinkermasterzy i przewodnicy głosu. Własna strona świata to cytowalne źródło `C1` (`EDUVERSE:<id>`). Status `seed-only` zniknął.
- **Narrator:** Ignis, skrzydlata cyber-księga i mentor Edu-Verse (nie iFairy), zwraca się do gracza „Young Explorer” / „Młody Odkrywco”. Prompt: filozofia wielu światów (wiele poprawnych dróg, błąd jako nowa gałąź), model 3 faz, profil treści dla dzieci od ok. 8 lat (poprawne fakty naukowe, bez niebezpiecznych eksperymentów w domu), silnik emocji (wahanie i frustracja obniżają trudność), instruktażowe komiczne pomyłki, rusztowanie zadań domowych bez podawania gotowej odpowiedzi, zdjęcie zadania czytane jako zadanie, a dane osobowe ze zdjęcia pomijane.
- **Strona:** nowe pola `phase` (`entry` · `translation` · `personalisation`) i `field_note` (wpis do Field Guide: prawo świata przełożone na prawdziwą naukę); historia `style` (jak odkrywca lubi się uczyć) trafia do tury jako `LEARNING STYLE`.
- **Game Master:** questy idą łukiem nauki (`three-phase`: portal → eksperyment → wzór → przekład [kulminacja] → zrób to po swojemu; `homework`: pokaż → zrozum → krok → rozwiązanie [kulminacja] → wyjaśnij), zegary „prawo świata się rozstraja” i „portal do domu migocze”; kampania sagi zamieniona w ścieżkę Siedmiu Światów (`next-chapter` przenosi więzi, fakty, przedmioty i styl uczenia się). Recenzja Haiku pilnuje profilu dla dzieci i oczywistych błędów naukowych.
- **Frontend:** jedna strona główna Edu-Verse z Ignisem, paskiem trzech faz, wyborem „How do you like to learn?”, grupami światów, labów i portalu zadań; w czytniku Ignis zamiast Archiwisty, plakietka fazy, karta Field Guide pod narracją, Field Guide w Codexie, przycisk *Continue to Stage N*, etykiety sił jako sposobów uczenia się, zakończenia „World understood” · „Your own world-model” · „Secret discovery”.
- **Art Kit:** okładki 14 światów, ikony czterech sił i trzy odznaki zakończeń zamiast okładek baśni i ikon `sane`/`chaos`/`dumb`/`sudo`; nowy brief dyrektora artystycznego.
- **Testy:** 82 (sztuczne Anthropic, OpenAI i Universe), m.in. katalog i Sync światów, homework z obrazem, styl uczenia się, Field Guide, ścieżka Siedmiu Światów, archiwizacja starych historii. Ewaluacje na żywo przeniesione na światy Edu-Verse, plus dwa nowe scenariusze (zadanie domowe bez odpowiedzi, notatka Field Guide).

---

## 5.1.0 · Humor narratora świata iFairy

- Prompt Archiwisty cytuje cały system humoru cybermagicznego z kanonu (kategorie żartów, komedia każdej z czterech sił, częstotliwość i miejsce żartów, przykładowa scena) i ma twardą sekcję o humorze: prawdziwy komiczny moment na każdej stronie, aside zawsze jako żart, NPC zabawni zgodnie ze swoją siłą, zwroty akcji z komicznym wyczuciem, żarty po polsku pisane po polsku, nigdy kosztem gracza; przy niepokoju gracza humor się wycofuje.
- Game Master: mechanika nie zastępuje żartów.
- Ewaluacje: sędzia humoru (Claude Haiku 5.5, skala 1–5) i dwa nowe scenariusze (po polsku, zwrot akcji przy rzucie). Na Haiku 5.5 średnia wzrosła z 2,92 do 3,83–3,92 przy 11/11 zaliczonych scenariuszach.

---

## 5.0.0 · Game Master: postacie, questy, świat i kampania sagi

- **Postacie:** karty NPC (obsada przygody, 12 Tinkermasterów i 4 przewodników głosu z kanonu), relacje affinity / trust / respect, pamięć z ważnością, autorskie sekrety haków ujawniane dopiero przy zaufaniu (tekst sekretu nie trafia do modelu wcześniej), pomoc NPC w rzucie (+1).
- **Questy i konsekwencje:** szkielety celów zależne od kształtu historii, cele przekształcone zamiast porażki, konsekwencje odroczone odpalane na stronie, na którą przypadają, kulminacja wymagana przed zakończeniem `canon`.
- **Świat:** pora dnia mija z każdą stroną, zegary zagrożeń, plotki z ukrytą prawdziwością, notatki reżysera dla tempa.
- **Kampania sagi:** po zakończeniu aktu przycisk „Continue to Act …” otwiera kolejny akt z przeniesionymi podejściami, więziami, faktami i przedmiotami.
- **Poprawki wykryte ewaluacjami na żywo:** schematy narzędzi bez granic liczbowych (API odrzucało je w trybie strict) i tryb strict tylko dla narzędzi mechaniki (przy 16 narzędziach strict API zwraca „grammar too large”).
- **UI:** w Codexie sekcje Quest, Więzi i Świat. Testy: 79.

---

## 4.4.0 · AI Game Master świata iFairy

- **Kernel reguł** (`server/gm/kernel/`): 2d6 + podejście (cztery siły), pasma jasny sukces / sukces z kosztem / zwrot akcji (nigdy porażka), opcje wyniku jako dane. Kości z HMAC ziarna historii: ten sam ruch po cofnięciu daje te same kości, ziarno zna tylko serwer, gracz widzi jego sha256.
- **Pętla narzędzi** (`server/gm/loop.ts`, `tools.ts`): `roll_check`, `choose_outcome`, `grant_item`, `drop_item`, `adjust_meter`, `search_canon`, `add_canon_claim`. Strona GM nie ma pól statystyk ani przedmiotów, więc każda zmiana pochodzi ze zdarzenia narzędzia. Ryzykowna opcja jest rzucana w kodzie, zanim model zacznie pisać; nierozstrzygnięty rzut dostaje najłagodniejszy legalny wynik.
- **Bezpieczeństwo 13+:** dane osobowe usuwane ze słów gracza przed zapisem i wysłaniem, flaga niepokoju z kartą wsparcia, lint (wycofani bogowie, pytania o dane, przedwczesne zakończenie, kontrakt wyborów) i opcjonalna recenzja Claude Haiku 5.5, z jedną rundą naprawy.
- **Audyt** `GET /api/admin/story/:id/audit`; `publicStory` usuwa ziarno i fakty `gm_only` (także ze strony zwracanej przez `/act`).
- **UI:** wybór najsilniejszej siły, tacka kości z modyfikatorami i odciskiem ziarna, oznaczenie ryzykownych opcji, warunki, dziennik faktów w Codexie, karta wsparcia; w panelu sekcja *Game Master* z testem na żywo.
- **Ewaluacje:** `npm run eval:gm` z 9 scenariuszami (rzuty, brak porażki, brak bogów, prywatność, niepokój, jailbreak); testy: 71.

---

## 4.3.0 · Drugi świat: iFairy Universe

Gra dostaje drugi świat obok Grimm Protocol. Grimm działa bez zmian: dokładne zapytania do Claude pilnuje nowy test `grimm-golden`.

- **Połączenie z iFairy Universe** (`server/universe/`):
  - klient API lore (klucz konsumenta, grant, timeouty); wyszukiwanie na ścieżce gry nigdy nie rzuca błędem i ma cache 10 minut;
  - zapytania o lore składają się wyłącznie z terminów kanonu z listy dozwolonych, nigdy z tekstu gracza ani jego imienia (Universe przesyła zapytania do zewnętrznego modelu embeddingów);
  - kuratorowany katalog: 6 haków z portali, 8 aktów Sagi If-AI, 26 Dzielnic Podróżników;
  - Sync z panelu: każdy REF musi trafić w oczekiwany chunk, przygody zamrażają się w niezmiennych snapshotach z hashem, błąd zamyka tylko daną przygodę, dzielnice jeszcze nieindeksowane przez Universe biorą treść z kopii w seedzie (`seed-only`).
- **Świat iFairy** (`server/story/worlds/ifairy/`):
  - narrator z kanonu, Architectus Magnus Realitas, zwraca się do gracza „Young Architect” / „Młody Architekcie”;
  - prompt systemowy zbudowany tylko ze snapshotu przygody, więc trafia do cache'a; fragmenty kanonu na żywo idą w ostatniej turze gracza z uchwytami L1–L4;
  - profil treści 13+ z reguł kanonu, canon lock (tylko cztery siły i If-AI), checklista portali;
  - wybory A/B przypisane do sił (Logos, Mythos, Gnosis, Phantasia), C to zawsze własne słowa; bez śmierci i klątw;
  - statystyki jako Harmonia, Dysonans i Etherium; cytowane fragmenty kanonu zapisują się przy stronie.
- **Historie przypinają przygodę** przy starcie (snapshot i `maxDepth`), więc ponowny Sync nigdy nie zmienia trwającej historii. Przeglądarka dostaje tylko kartę przygody. Historie bez pola `world` to Grimm, bez migracji.
- **Frontend:** przełącznik światów, karty przygód w trzech grupach (z filtrem dzielnic), awatar Archiwisty, Codex z cytowanym kanonem, etykiety zależne od świata; w panelu sekcja „iFairy Universe” (adres, grant, klucz, test, sync z raportem, podgląd promptu).
- **Konfiguracja:** sekcja `universe` i klucz `UNIVERSE_API_KEY`; każda sekcja `config.json` jest sprawdzana osobno (jedno złe pole nie kasuje już zapisanych kluczy), a `PUT /api/admin/config` scala sekcje pole po polu.
- **Testy:** 57 (było 35): sztuczne API Universe, Sync i prywatność zapytań, pełny przebieg świata iFairy, zgodność ze starymi historiami.

---

## 4.2.0 · Art Kit: szata graficzna z planu Claude i obrazów OpenAI

Nowy moduł, który tworzy całą grafikę gry w stylu cyber-magii.

- **Plan (Claude jako dyrektor artystyczny):**
  - dostaje opis gry, palety interfejsu, kanonicznego wyglądu Ignisa i 19 slotów graficznych, z których aplikacja faktycznie korzysta;
  - zwraca *style bible* (nazwa stylu, paleta z rolami, kreska i cieniowanie, światło, motywy, karta postaci Ignisa, czego unikać) oraz prompt i tekst alternatywny dla każdego slotu;
  - działa na streamingu, z effort `high` i ustrukturyzowanym wyjściem;
  - brakujące sloty uzupełnia się z briefu, a niepoprawne kolory hex są odrzucane.
- **Render (OpenAI):**
  - model GPT Image (domyślnie `gpt-image-1`) z jakością low/medium/high;
  - przezroczyste tło dla postaci, ikon, odznak i znaku marki;
  - poziome kadry 1536×1024 dla sceny, okładek i karty do udostępniania;
  - kolejka w tle (3 obrazy naraz) z postępem;
  - pojedynczy slot można wygenerować ponownie, a błąd jednego obrazu nie zatrzymuje reszty.
- **Prompt obrazu** składa się z style bible, promptu slotu i ograniczeń technicznych. Karta postaci Ignisa trafia tylko do obrazów z Ignisem, a „bez napisów” do wszystkich poza kartą do udostępniania.
- **Panel admina → „Art kit”:**
  1. notatki dla Claude i plan;
  2. podgląd style bible z próbkami kolorów;
  3. siatka 19 kafelków z podglądem (szachownica dla przezroczystości), edycją promptu i ponownym renderem;
  4. publikacja i powrót do wbudowanego wyglądu.
- **Gdzie grafiki trafiają po publikacji:**
  - tło warsztatu i Ignis na ekranie głównym;
  - okładki na kartach baśni, w zapisanych rozgrywkach, nagłówku czytnika i tle ładowania ilustracji;
  - „Ignis maluje” podczas generowania ilustracji;
  - ikony typów wyboru i odznaki zakończeń;
  - logo, favicon (`/favicon.png`) i karta do udostępniania (`/og.png` z metatagami Open Graph).
  
  Slot bez obrazu zachowuje wbudowany wygląd CSS/SVG.
- **Pliki:** `DATA_DIR/artkit/` (stan w `kit.json`, obrazy w `files/` z unikalnymi nazwami i cache „immutable”). Nieużywane pliki są sprzątane.
- **Testy:** 7 nowych, razem 35. Sztuczne API Anthropic obsługuje streaming (SSE) i listę modeli, a nowe sztuczne API OpenAI obsługuje obrazy.
- **Poprawka:** tło sceny na ekranie głównym przykrywało zawartość.

## 4.1.0 · Utwardzenie, testy, CI, dokumentacja

**Serwer**
- Aplikacja Express wydzielona do `server/app.ts` (`createApp()`), `server.ts` tylko ją uruchamia. Dzięki temu da się ją testować bez nasłuchiwania na porcie.
- Nowy endpoint `GET /api/health` (stan i czas działania).
- Nagłówki bezpieczeństwa: `X-Content-Type-Options: nosniff`, `Referrer-Policy`. Wyłączony nagłówek `X-Powered-By`.
- Uszkodzony albo za duży JSON zwraca czytelny błąd JSON (400 / 413) zamiast strony HTML Expressa. Nieznane ścieżki `/api/*` zwracają 404 w JSON.
- **Blokada równoległych akcji:** na jednej historii może się pisać tylko jedna strona naraz. Drugie kliknięcie dostaje 409, zamiast wydać drugie wywołanie modelu.
- **Błędy dostawców (Gemini, OpenAI)** zwracają 502 z krótkim komunikatem typu „Gemini: API key not valid…”, a nie 500 z surowym JSON-em Google'a.
- Nowa zmienna `TRUST_PROXY`: za Cloud Run / reverse proxy limit zapytań widzi prawdziwe IP gracza.
- Poprawiony skrypt `start`: wcześniej uruchamiał zbudowany serwer w trybie deweloperskim (z Vite), teraz ustawia `NODE_ENV=production`.

**Frontend**
- Ekrany ładowane na żądanie: gracz nie pobiera kodu panelu admina, a czytnik ładuje się dopiero po otwarciu historii.
- Biblioteki w osobnych paczkach (React, motion, react-markdown), więc aktualizacja aplikacji nie unieważnia ich cache. Główna paczka spadła z 535 kB do 222 kB i zniknęło ostrzeżenie Vite.
- Usunięty martwy kod (`Burst` zastąpiony przez `ComicBurst`).

**Jakość**
- **Vitest** z 28 testami w 4 plikach. Część integracyjna działa na sztucznym serwerze Anthropic, bez kluczy i bez kosztów (szczegóły w [docs/OPERATORZY.md](docs/OPERATORZY.md#4-deweloper-skrypty-testy-ci)).
- `tsconfig` zaostrzony: `noUnusedLocals`, `noUnusedParameters`. Testy też przechodzą typecheck.
- **CI** w `.github/workflows/ci.yml`: typecheck, testy i build przy każdym pushu i PR.
- Nowe skrypty: `typecheck`, `test`, `test:watch`, `check`. Dodane `engines.node >= 20`.
- Dokumentacja: ten plik, [docs/ARCHITEKTURA.md](docs/ARCHITEKTURA.md), [docs/OPERATORZY.md](docs/OPERATORZY.md) i nowy README.

---

## 4.0.0 · Styl „Cozy Workshop” (na podstawie filmów referencyjnych)

Inspiracja: dwa filmy z robotami-wróżkami w zimowym warsztacie (katapulta z ciastem; kominek, lampki i pierniki).

- **Klimat:** ściana z desek, migoczący blask kominka, girlandy migających lampek i padający śnieg z przełącznikiem zapamiętywanym w przeglądarce.
- **Kreska jak w kreskówce:** kremowe karty-naklejki z grubym konturem i twardym cieniem. Przyciski „wciskają się” w cień, a na kartach leżą czapy śniegu.
- **Krój pisma:** Fredoka (nagłówki z konturem), Nunito (tekst), Pixelify Sans (etykiety, ekrany robotów), Bangers (efekty dźwiękowe).
- **Ignis narysowany od nowa:** latająca księga-robot z ekranem CRT. Pikselowa twarz zmienia się z nastrojem, ma trzepoczące skrzydła wróżki i płomyk jako antenę. Przy zakończeniu przez śmierć widzi spirale.
- **Komiksowe efekty:** „OK!”, „ZAP!”, „BONK!”, „SUDO!” przy wyborach oraz „BONK!” / „THE END!” przy zakończeniach, z gwiazdkami i cukierkami (czyste CSS). Zmiany statystyk wyskakują jak komiksowe napisy.
- **Czytanie:** tekst na kartce w linie z zagiętym rogiem, ilustracje w drewnianej ramie, komentarze Ignisa w dymkach.
- **Ilustracje:** prompt Gemini / OpenAI i opisy scenografii baśni przestawione na ten sam cartoonowy styl.
- **Poprawki:**
  - wybuchy komiksowe nie wyświetlały się, bo biblioteka animacji przeskakiwała je do końca;
  - karta zakończenia nachodziła na dopisywany tekst;
  - pikselowe cyfry były nieczytelne;
  - lampki zasłaniały formularze przy przewijaniu;
  - nawigacja w panelu admina podświetlała złą sekcję.

## 3.0.0 · Warstwa animacji

- **Przewracanie strony:** obrót 3D z rozmyciem i smugą światła.
- **Karty wyborów:** świecące ikony typu, podświetlenie podążające za kursorem i iskry przy kliknięciu. Wybrana karta pulsuje, a pozostałe gasną.
- **Statystyki:** zmiany `+N/−N` przy wskaźnikach.
- **Ilustracje:** „wywołują się” z rozmycia, potem powoli dryfują. Podczas generowania kręcą się pierścienie run.
- **Ekran główny:** karty baśni pochylają się w 3D za kursorem, a nagłówek glitchuje.
- **Panel admina:** pulsujące statusy i nawigacja śledząca przewijanie.
- **Dostępność:** animacje respektują systemowe ustawienie ograniczenia ruchu.
- **Poprawka:** hook animacji tekstu przez jedną klatkę uznawał nową stronę za dopisaną. Wybory migały i znikały, a wciśnięty wtedy klawisz `1`–`4` przepadał.

## 2.0.0 · Nowy interfejs „Ember Grimoire”

- **Odejście od neonowego cyberpunku:** ciemny, edytorski styl z jednym akcentem w kolorze żaru.
- **System komponentów** w `src/ui.tsx`: przyciski, wskaźniki, panel boczny, powiadomienia, przełącznik.
- **Czytnik:**
  - wskaźniki w pasku u góry;
  - karty wyborów ze skrótami `1`–`4`, `/`, `M`, `V`, `Spacja`;
  - pole własnego ruchu z dyktowaniem i dołączaniem obrazu;
  - mapa linii czasu w panelu bocznym;
  - układ na telefonie z tekstem na pierwszym miejscu.
- **Panel admina:** kafelki statusu, automatyczne sprawdzanie kluczy przy wejściu, czytelne błędy dostawców, pasek niezapisanych zmian.

## 1.0.0 · Grimm Protocol: przebudowa na grę „wybierz własną przygodę”

- **Zamiast swobodnego czatu ustrukturyzowany silnik opowieści.** Claude zwraca każdą stronę jako sprawdzony JSON (narracja, komentarz, nastrój, 3–4 wybory typu sane/chaos/dumb/sudo, statystyki, kanon, ekwipunek, zakończenia, opis ilustracji).
- **Multimodalność:**
  - Claude pisze historię i rozumie obraz dołączony przez gracza;
  - Gemini albo OpenAI rysuje ilustracje;
  - głos narratora zapewnia przeglądarka, OpenAI TTS albo Gemini TTS;
  - dyktowanie działa na rozpoznawaniu mowy w przeglądarce.
- **5 baśni** z technicznym twistem: Czerwony Kapturek (MITM), Trzy Świnki (DDoS), Jaś i Małgosia (ciasteczka śledzące), Kopciuszek (wygasająca sesja), Smok Wawelski (trojan).
- **Linie czasu:** fork z każdej strony, cofanie, mapa drzewa, zapis historii na serwerze.
- **Panel admina:** klucze, test i pobieranie listy modeli, wybór modelu dla każdej roli, testy na żywo, limity.
- **Bezpieczeństwo:**
  - stan gry trzyma serwer, więc klient nie może podrobić odpowiedzi modelu;
  - limit zapytań i dzienny budżet ilustracji;
  - klucze w pliku z uprawnieniami 600, zawsze maskowane w odpowiedziach.
- **Naprawione błędy pierwotnej wersji:**
  - znikała historia czatu;
  - typ obrazka był wpisany na sztywno;
  - nieczyszczony interwał efektu pisania;
  - brak sprawdzania `res.ok`;
  - wykrywanie prośby o rysunek działało tylko po angielsku;
  - kliknięcie dodawało węzły DOM;
  - martwy CSS;
  - zdublowany `vite` w zależnościach.

## 0.1.0 · Pierwotna aplikacja (Google AI Studio)

„IGNIS // OS – Cyber-Grimoire”: jednoekranowy czat z Gemini w trzech trybach i generowaniem obrazów po słowach kluczowych, w neonowym stylu cyberpunk.
