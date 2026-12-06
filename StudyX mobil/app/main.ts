import '@fontsource-variable/inter';
import './ui/styles.css';
import { startStudyX } from './ui/engine';
import { bindBackButton, createEnv } from './lib/platform';
import { onProfileLoaded, onProfilePurged, startData } from './data/store';
import { purgeBank, seedBank } from './data/bank';
import { purgeCardBank, seedCardBank } from './data/cardbank';
import { purgeFacBank, seedFacBank } from './data/facbank';

// Banca de grile de Rezidențiat inclusă: se adaugă în profil ce lipsește, fără dubluri și fără să suprascrie.
// Întâi grilele (creează capitolele), apoi flashcardurile, în același arbore.
onProfileLoaded(async (id: string) => { const n = await seedBank(id); await seedCardBank(id); await seedFacBank(id); return n; });
onProfilePurged(async (id: string) => { await purgeBank(id); await purgeCardBank(id); await purgeFacBank(id); });

// Datele profilului (aceleași store-uri și chei ca pe desktop) se încarcă înainte de prima randare.
Promise.all([createEnv(), startData()]).then(([env]) => {
  startStudyX(env);
  bindBackButton();
});
