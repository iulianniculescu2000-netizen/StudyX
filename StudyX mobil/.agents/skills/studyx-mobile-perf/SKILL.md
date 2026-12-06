---
name: studyx-mobile-perf
description: Previne lag-ul WebView, tăierile de text, suprapunerile de layout și vibrațiile agresive în StudyX mobil
---

# StudyX Mobile Performance, Haptics & Layout Guardrails

Respectă strict aceste reguli la orice modificare pe `app/ui/`, `app/lib/` și CSS:

## 1. Anti-lag (UI & randare)
- **NU apela `render()` complet la interacțiuni frecvente**: bifarea variantelor (`case 'opt'`), `long-press` strikethrough (`lpStart`) și flip/swipe simplu trebuie să actualizeze DOM-ul pe loc (`syncOptUI()` / toggle clase CSS).
- **Cache per-randare și O(1)**:
  - Numărarea erorilor pe foldere în `folderTile()` folosește `folderWeakCounts()` (calculat o singură dată pe `render()`, resetat la `null` la început de `render()`).
  - Maparea `grilă -> temă planșă` din `planse.ts` folosește `KEY_TO_TOPIC` (`Map` O(1)), nu `Object.keys(LEG).find(...)`.
  - Calculul datelor pentru Story-uri (`factsOfDay`, `roastOfDay`, `duelOfDay`, `betOfDay`) se cache-uiește per `today()`.
- **Fără animații/filtre grele pe GPU Android WebView**:
  - NU folosi animații infinite pe fundaluri/overlay-uri (`bubShine`, `bubSweep`) și EVITĂ `filter:` pe containere mari în timpul tranzițiilor (`.exp-on`).
  - În `planse.css` / `planse.ts`, estomparea cardurilor neevidențiate se face cu clasa explicită `.pl-dim` + `opacity`, NU cu selectorul `:has(mark.pl-hl)` + `filter:`.

## 2. Overlay-uri & layout mobil (`360×780`)
- Overlay-urile persistente precum `#sx-pl-peek` (Quick-Peek) se montează pe `scr`, NU pe `#sx-modal-layer` (care este golit de `render()`).
- Balonul sarcastic (`.exp-dock > .exp-bub .exp-bub-t`): FĂRĂ `-webkit-line-clamp` (taie mesajele); folosește `max-height` calibrat cu `--sat` + `overflow-y: auto`.
- Tabelele din planșe (`.pl-paper .tw` / `table`): FĂRĂ `min-width` rigid mai mare ca lățimea utilă pe 360 px; folosește `width: 100%; max-width: 100%; overflow-wrap: anywhere`.
- Bara de pasaje `.pl-hlbar .pl-hl-tx b`: păstrează `white-space: nowrap; overflow: hidden; text-overflow: ellipsis` ca să nu se suprapună peste butoanele `< 1 / 2 >`.

## 3. Feedback haptic (vibrații)
- Vibrațiile trebuie să fie **strict selective** (doar când utilizatorul răspunde la o grilă — `check`, `sqAnswer`, `stTf`, grilele din planșe), NU la tab-uri, bifări de variante, `long-press` sau flashcarduri.
- Folosește doar impulsuri fine `ImpactStyle.Light` (`hapticSuccess`: 1 puls scurt; `hapticError`: 2 pulsuri discrete la `80 ms`), fără `NotificationType.Error` agresiv.

## 4. Verificare live înainte de build final
- Testează în browser pe viewport `360×780` (sau emulator/ADB): 0 erori în consolă, 0 overflow orizontal, tranziții rapide pe bifare/Verifică/Quick-Peek/Story-uri.
