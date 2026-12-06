# Capturi reale StudyX: raport

Data: 22.11.2026 · ramura `studyx-1.3` (commit 57aca2f) · nimic modificat în `src/`, `electron/`, configuri sau git.

## Ce am rulat

1. **Server:** Vite dev cu configul real al aplicației (`vite.config.ts`), pornit dintr-un config separat din scratchpad: **fără HMR, port 5217, cache Vite propriu**, ca să nu ating `node_modules/.vite` folosit de `electron:dev` sau de alte sesiuni. Portul 5173 nu a fost atins. Serverul e oprit acum.
2. **Browser:** Brave (`C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe`, același ca în proiectul `visual` din Playwright), headless, condus de `playwright-core` din `node_modules`. **Context de browser nou**: localStorage/IndexedDB goale, deci profil nou, izolat. Profilul real (`%APPDATA%\StudyX`) nu a fost atins; nu s-a pornit Electron.
3. **Script:** [`shoot.mjs`](shoot.mjs) (moduri: `all`, `probe`, `play`). Rulare: `node previews/capturi-reale/shoot.mjs all`, cu serverul pornit pe 5217 (sau `BASE=...`).
4. **Profil:** creat prin ecranul real de bun venit (nume „Andreea”), filmul și turul închise prin butoanele lor.
5. **Date de test:** [`seed.js`](seed.js), injectate cu `page.evaluate` prin store-urile reale (`quizStore`, `folderStore`, `statsStore`), la fel cum face deja `tests/visual/routes.visual.spec.ts`:
   - 4 grile de Rezidențiat (Cardiologie 6 întrebări cu penalizare, Pneumologie 4, Gastro 3, Nefro 2), cu răspunsuri multiple și explicații;
   - 2 pachete de flashcarduri (Semne și triade clinice, Antidoturi);
   - 2 foldere (Medicină internă, Chirurgie);
   - 12 sesiuni trecute, statistici SM-2 pe fiecare întrebare (unele greșite și scadente, 3 cu tip de eroare „mecanism”), o serie de 8 zile, 38 h de studiu.
6. **Sesiunea și rezultatele** sunt făcute prin interfață: varianta A → „Verifică selecția” → „Nu știam / Ghiceam / Știam sigur”, până la `/results/seed-nefro`.
7. **Tema** s-a schimbat din Setări → Aspect (radio Luminos / Întunecat), ca în testele existente. `reducedMotion: 'reduce'`, `deviceScaleFactor: 1`.
8. **Toastul** a fost declanșat prin `useToastStore.addToast(...)`. Înaintea celorlalte capturi am golit toasturile, ca să nu acopere ecranul.

## Ce a blocat și cum am ocolit

- **Nicio API Electron lipsă:** renderer-ul pornește și în browser simplu (testele e2e/visual se bazează deja pe asta), așa că **nu am scris niciun mock pentru `window.electron`**.
- **Așteptarea pe `getByRole('textbox', {name:'Cum te cheamă?'}).or(main).first()` a expirat:** `.first()` dintr-un `or()` ia primul element din DOM, iar acela era un `<main>` ascuns. Am așteptat în schimb `#welcome-name` sau `main`. Același tipar e și în `tests/e2e/app.spec.ts` și `tests/visual/routes.visual.spec.ts`, deci acolo poate da expirări intermitente.
- **Prima rulare a sesiunii de grile nu a ajuns la rezultate:** clicul pe variantă nu era înregistrat. Am trecut la `getByRole('button', {name:/^A /})` plus tasta `1`, apoi butoanele de încredere.
- **Flashcarduri:** sesiunea arată doar cardurile scadente (aici 1/1). Verso-ul l-am obținut cu un clic pe card.
- **Rezidențiat:** băncile Lawrence + Kumar / Modele Grile nu sunt adăugate, ca să nu import date mari. Ecranul arată starea „Să începem!”. Organizare are planul implicit (555 topicuri).
- **Erori în consolă:** niciuna în ultima rulare (`pageerror` / `console.error`).
- **Scroll orizontal:** nicio pagină nu a depășit lățimea ferestrei.

## Capturi (39)

| Fișier | Ecran |
|---|---|
| `01-panou-luminos-1920.png`, `01-panou-intunecat-1920.png` | Panou |
| `01-panou-luminos-1280.png`, `01-panou-intunecat-1280.png` | Panou la 1280×720 |
| `01-panou-luminos-2560.png`, `01-panou-intunecat-2560.png` | Panou la 2560×1080 (zona goală din dreapta) |
| `02-grile-lista-{luminos,intunecat}-1920.png` | Grile: listă |
| `03-grile-detaliu-{luminos,intunecat}-1920.png` | Grile: detaliu (Cardiologie) |
| `04-grile-sesiune-{luminos,intunecat}-1920.png` | Sesiune de joc: întrebare nerezolvată |
| `05-grile-sesiune-raspuns-{luminos,intunecat}-1920.png` | Sesiune de joc: după „Verifică selecția” |
| `06-grile-rezultate-{luminos,intunecat}-1920.png` | Rezultate |
| `07-flashcarduri-hub-{luminos,intunecat}-1920.png` | Flashcarduri: hub |
| `08-flashcarduri-sesiune-{luminos,intunecat}-1920.png` | Flashcarduri: sesiune, față |
| `09-flashcarduri-sesiune-verso-{luminos,intunecat}-1920.png` | Flashcarduri: sesiune, verso + evaluare |
| `10-biblioteca-{luminos,intunecat}-1920.png` | Biblioteca AI (Knowledge vault, goală) |
| `11-chat-ai-{luminos,intunecat}-1920.png` | Chat AI (sertarul deschis peste Panou, fără cheie AI) |
| `12-rezidentiat-{luminos,intunecat}-1920.png` | Rezidențiat |
| `13-rezidentiat-organizare-{luminos,intunecat}-1920.png` | Rezidențiat → Organizare |
| `14-statistici-{luminos,intunecat}-1920.png` | Statistici |
| `15-caiet-erori-{luminos,intunecat}-1920.png` | Caiet de erori |
| `16-recapitulare-zilnica-{luminos,intunecat}-1920.png` | Sesiune zilnică (`/daily-review`) |
| `17-setari-{luminos,intunecat}-1920.png` | Setări → Aspect |
| `18-notificare-toast-luminos-1920.png` | Toast „Succes” declanșat manual |
| `19-panou-toast-realizare-peste-titlu-luminos-1920.png` | Toast real „Realizare câștigată definitiv”, apărut singur la prima intrare (din rularea de probă) |

Fișiere auxiliare: `shoot.mjs`, `seed.js`, `_log.txt` (jurnalul ultimei rulări), `RAPORT.md`.

## Defecte vizuale observate

Gravitatea e estimată: **[mare]** se vede imediat sau induce în eroare, **[mediu]**, **[mic]**.

### Panou (`01-*`)
- **[mare] Toastul acoperă titlul.** Notificarea sus-centru stă exact peste „Bună seara, Andreea”: „Bună se█”. Toastul e centrat pe fereastră, nu pe zona de conținut, deci cade peste începutul titlului. Apare singur la prima intrare, cu realizarea „Săptămâna de studiu” (`19-*`, `18-*`).
- **[mediu] Ecran lat:** la 2560 conținutul rămâne o coloană de ~900 px centrată pe fereastră, cu ~700 px goi de fiecare parte, iar bara laterală rămâne lipită în stânga (`01-panou-*-2560.png`). La 1920 golurile sunt de ~390 px stânga / ~390 px dreapta.
- **[mediu] Serie incoerentă:** cardul „Serie” arată **9 zile**, harta consistenței „**6 zile la rând**”, iar bara laterală „9 zile de serie”. Harta pare calculată din alte date (răspunsuri) decât seria.
- **[mic]** „Timp studiu” se rupe pe două rânduri („TIMP / STUDIU”), deci cifra 38h coboară mai jos decât în celelalte 3 carduri și rândul nu e aliniat.
- **[mic]** Pe un profil nou, „Grile 4” apare cu insigna roșie „▼50%” și „Timp studiu ▼50%”: comparația pare negativă fără istoric real.
- **[mic] 1280×720:** secțiunea „Foldere” din bara laterală dispare de tot (nu doar se derulează), iar mascota din dreapta-jos stă lipită de marginea cardurilor.

### Grile: listă (`02-*`)
- **[mediu]** Cele 2 pachete de flashcarduri apar printre grile („6 grile disponibile”), iar bara laterală spune „Toate grilele **4**”. Cele două numere nu se potrivesc, iar tag-ul `#FLASHCARD` apare ca filtru.
- **[mic]** Iconița de filtru stă singură pe un rând gol, deasupra categoriilor. Butonul „Cele mai noi” e decalat cu ~30 px față de marginea dreaptă a panoului și lasă un rând aproape gol.

### Grile: detaliu (`03-*`)
- **[mic]** Etichetele plăcilor de acțiuni (EDITEAZĂ, COPIAZĂ, JSON, PDF, ANKI, ARHIVEAZĂ) au ~9 px, cu majuscule. În întunecat au contrast slab.
- **[mic]** Butonul „?” de lângă „Greșeli (2)” plutește în afara rândului de butoane, mai sus decât ele.

### Sesiune de joc (`04-*`, `05-*`)
- **[mediu]** După „Verifică selecția”, antetul colorat al sesiunii e derulat sub marginea de sus: „ÎNAPOI LA DETALII” atinge marginea ferestrei, fără spațiu deasupra (`05-*`).
- **[mic]** Textul de ajutor spune „apoi apasă **„Confirmă”**”, dar butonul se numește „**Verifică selecția**”.
- **[mic]** În spatele conținutului apare un dreptunghi albăstrui cu colțuri rotunjite, de la x≈260, y≈10, care nu se aliniază cu nicio coloană (bine vizibil în luminos, `04-*` și `08-*`).
- **[mic]** Variantele D/E, estompate după verificare, au contrast foarte slab în întunecat.

### Rezultate (`06-*`)
- **[mediu]** „**0** Greșite” în statistică, dar eticheta de dedesubt spune „**1 greșeală de revizuit**”: răspunsul parțial e numărat ca greșeală într-un loc și nu în celălalt.
- **[mic]** Cardul „Același scor” are textul rupt urât („50% → / 50%”) și contrast slab în întunecat.

### Flashcarduri (`07-*`, `08-*`, `09-*`)
- **[mic]** Pe față nu există niciun indiciu că se întoarce cu clic sau cu Space: cardul e alb, iar sub el e un gol de ~120 px.
- **[mic]** Pe verso apare insigna „✓ RĂSPUNS CORECT” înainte ca utilizatorul să se fi evaluat.
- **[mic]** Insigna „DUE” e în engleză. Subtitlurile „Reia mai curând / Ritm normal / Revino mai târziu” sunt mici (~9 px) și colorate pe fundal închis, cu contrast slab.

### Biblioteca AI (`10-*`)
- **[mic]** Secțiunea e etichetată „FOLDERE”, dar starea goală vorbește despre documente. „Folder nou” e un link mic sub card, ușor de ratat. Câmpul de căutare are fundal gri, spre deosebire de câmpurile albe din restul aplicației.

### Chat AI (`11-*`)
- **[mediu]** Iconița cu creier din primul ecran e tăiată sus de linia antetului sertarului: zona derulabilă începe peste ea.
- **[mic]** Subtitlul „Asistent calibrat pe profi…” e trunchiat, iar antetul e foarte înghesuit (titlu, „Configurează AI în Setări”, comutator Chat/Studio, 3 iconițe).
- **[mic]** Sugestia „Rezumă documentul în 5 idei-cheie” apare fără niciun document deschis.

### Rezidențiat → Organizare (`13-*`)
- **[mare] Profil nou, dar deja „în urmă”:** „Ai rămas în urmă cu **101 subiecte**”, „101 restanțe · termen trecut”. Planul implicit pornește pe 6 oct. 2026, înainte de crearea profilului, așa că un utilizator nou începe cu sute de ore de recuperat.
- **[mic]** Titlurile „Urmează” și „Săptămâna aceasta” nu sunt pe aceeași linie de bază (diferență de ~4 px).

### Statistici (`14-*`)
- **[mediu]** „Activitate (90 zile)” ocupă ~200 px din stânga unui card de ~900 px; restul cardului e gol. Stilul (puncte) diferă și de harta din Panou (dreptunghiuri).

### Caiet de erori (`15-*`)
- **[mic]** Checkbox-urile au contrast slab în întunecat. Altfel arată curat.

### Sesiune zilnică (`16-*`)
- **[mediu]** Coloana are ~620 px și începe la x≈768, în timp ce toate celelalte pagini au ~900 px și încep la x≈632. Trecerea de la Panou la ea pare un salt. Sub buton, ~2/3 din ecran rămâne gol.
- **[mic]** Apare o formă circulară foarte palidă, fără rost, la ~(1515, 425) în luminos.

### Setări (`17-*`)
- **[mic]** În întunecat, opțiunile neselectate „Luminos” / „Automat” au contrast slab. Pagina e mult goală sub cardul Aspect, dar asta e acceptabil.

### General
- Mascota din dreapta-jos stă peste conținut pe toate ecranele. La 1280 se apropie de carduri.
- Bara laterală spune „Toate grilele 4”, „Recapitulare 4”, „Sesiune zilnică 4”, în timp ce Panoul spune „6 elemente de revăzut” (2 carduri + 4 grile), așa că numerele par să nu se potrivească.
