
// @ts-nocheck
/* Motorul interfeței StudyX mobil (designul v3), legat la datele reale ale profilului (app/data). */
import type { SxEnv } from "../lib/env";
import { hapticSuccess, hapticError } from "../lib/platform";
import * as D from "../data/store";
import * as M from "../data/model";
import * as IMP from "../data/importer";
import * as R from "../data/recent";
import * as BANK from "../data/bank";
import * as FACB from "../data/facbank";
import * as N from "../lib/notify";
import { createPlanse } from "./planse";
import { parseExplanation, renderSmartExpl } from "./explicatii";
import { roastForMistake, STORY_ROAST_HOOKS, STORY_TF_QUIPS, STORY_VERDICTS, STORY_HOROSCOPE, STORY_EXCUSES, STORY_DAILY_OPENERS, STORY_PEARL_QUIPS, TOT_BINE } from "./glume2";
export function startStudyX(env: SxEnv){
const $c=(id)=>document.getElementById(id)||document.createElement("div");
const ACC={
  indigo:{n:'Indigo',a:'#5b5cf0',b:'#8b5cf6',ink:'#4f46e5',m1:'139,92,246',m2:'56,189,248',m3:'244,114,182'},
  ocean:{n:'Ocean',a:'#0284c7',b:'#6366f1',ink:'#0369a1',m1:'56,130,246',m2:'34,211,238',m3:'129,140,248'},
  teal:{n:'Clinic',a:'#0d9488',b:'#0891b2',ink:'#0f766e',m1:'20,184,166',m2:'56,189,248',m3:'163,230,53'},
  violet:{n:'Ametist',a:'#7c3aed',b:'#c026d3',ink:'#6d28d9',m1:'168,85,247',m2:'236,72,153',m3:'99,102,241'},
  graphite:{n:'Grafit',a:'#334155',b:'#64748b',ink:'#1e293b',m1:'100,116,139',m2:'148,163,184',m3:'203,213,225'}
};
const REZ={a:'#e11d48',b:'#f97316'};
/* Preferințe doar ale acestui telefon (nu intră în profil și nici în backup). */
const DEF={theme:null,acc:'indigo',glass:50,rad:115,rez:1,goal:40,rezMode:true,haptic:true,fxFull:false,cool:'1h',lastBackup:{},celebrated:{},combos:[],simHist:[],notifOn:false,notifTime:'19:00'};
let P=Object.assign({},DEF);
let hadPrefs=false;
try{const s=JSON.parse(localStorage.getItem('sx-proto2')||'null');if(s){hadPrefs=true;Object.assign(P,s)}}catch(e){}
if(!ACC[P.acc])P.acc='indigo';
if(!P.lastBackup||typeof P.lastBackup!=='object')P.lastBackup={};
if(!P.celebrated||typeof P.celebrated!=='object')P.celebrated={};
if(!Array.isArray(P.combos))P.combos=[];if(!Array.isArray(P.simHist))P.simHist=[];if(!/^\d{2}:\d{2}$/.test(P.notifTime||''))P.notifTime='19:00';
if(!P.theme){P.theme=(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light'}
/* Pauza după care o grilă făcută poate fi recomandată din nou. */
/* Ce e nou în versiunea instalată (apare în Setări → Actualizări și o dată după actualizare). */
const WHATSNEW={'0.2.7':['Explicații interactive pe 3 straturi la grilele greșite: replică pe varianta aleasă, „De ce e greșit” și „Cum era corect”, plus acordeon pentru variantele judecate corect','Planșe: când greșești o grilă, „Învață din planșa” te duce exact la pasajul care răspunde, evidențiat cu highlighter hașurat (tema luminoasă și cea întunecată)','Bara de jos a pasajului: treci între pasajele grilei, estompezi restul planșei sau închizi evidențierea','Legarea de grile se extinde ușor la planșe noi: fișier de ancore + script (ancore-planse.py)'],'0.2.6':['Medicina de recuperare: 45 grile noi la Facultate (Balneofiziokinetoterapie), cu răspunsuri multiple','Plus 3 flashcarduri cu întrebările deschise: SPA, terapia ocupațională și contraindicațiile ortezelor','Răspunsurile deduse în sursă sunt marcate „de verificat cu cursul”'],'0.2.5':['Bara Citește · Tocește · Esențial fixată curat la derulare, fără text sau margini tăiate deasupra','Tema întunecată rafinată: fundal slate-indigo, carduri și foi cu contrast mult mai clar','Bara de sistem Android aliniată la noua temă întunecată'],'0.2.4':['Rezidențiat → Studiu: planșele tale vii (Insuficiența cardiacă, 19 planșe), cu modurile Citește, Tocește și Esențial','Schemele se desenează pe rând și se pot mări cu o atingere','Grilele reale ale temei, direct din planșe','Tema luminoasă mai clară: contrast, piste, comutatoare și foi'],'0.2.3':['Tranziții mult mai fluide și vizibile între Story-uri (carusel dual-layer fără flash)','Navigare la 120 Hz între ecrane, întrebări din Quiz/Simulare și urcarea cardurilor noi','Splash la pornire sincronizat pe primul frame și toast decalat de snackbar'],'0.2.2':['Banca de Flashcarduri: 188 de carduri noi în Cardiologie (Insuficiență cardiacă, 19 pachete)','Story-uri interactive noi pe Panou: Lecția zilei, Tema zilei, Știai că? și Greșelile zilei','Memento zilnic cu notificări locale la ora aleasă și card cu data examenului','Set combinat pe capitole/teme și punctaj oficial Rezidențiat (nota 1–10)','Ecran Flashcarduri aerisit și recalibrat în Facultate și Rezidențiat'],'0.2.1':['Nou în Banca de Rezidențiat: Cardiologie — Insuficiență cardiacă (3 seturi, 150 de grile; total 1.302 grile)','Intro animat la pornire, Panou dinamic și atmosferă dedicată pentru Flashcarduri','Combo de răspunsuri corecte la grile și întoarcere 3D cu aură luminoasă la carduri','Mod dedicat Flashcarduri în Facultate și Rezidențiat, complet separat de grile','Story-uri fluide și capitole curate în Kumar & Clark și Lawrence (import rapid de grile)'],'0.2.0':['Evidențiere clară cu verde pentru răspunsul corect ratat și etichete Corect/Greșit','Explicații structurate pe rânduri (A–E) cu badge-uri colorate și Sursa jos, fără suprapunere','Căutare rapidă în Rezidențiat, bare de progres pe capitole și ritm în Simulare'],'0.1.9':['Fundal viu stil Gemini (subtil & aerisit), adaptat pe capitole și teme','Bara de jos cu pastilă glisantă și tranziții parallax fluide la 120 Hz','Reparată pâlpâirea și saltul foii la Verifică actualizările'],'0.1.8':['Biblioteca de Rezidențiat organizată pe cărți: Kumar și Clark & Lawrence','1.152 de grile organizate pe capitole și teme, cu explicații complete','Tranziții direcționale mai fluide și carduri noi colorate'],'0.1.7':['Banca de Rezidențiat are acum 951 de grile în 6 discipline','Nou: Pneumologie (astm bronșic), 3 seturi cu 83 de grile','Grilele tale, statisticile și seturile șterse rămân cum le-ai lăsat'],'0.1.6':['Banca de Rezidențiat: 868 de grile în 5 discipline, direct în Rezidențiat','Efecte noi: ecranele urcă lin, aură colorată la răspuns, inel și confetti la final'],'0.1.5':['Actualizarea a venit direct din aplicație, de pe GitHub','Aici vezi de acum ce e nou în versiunea instalată']};
const COOL_MS={'1h':3600000,'1d':86400000,'1w':604800000,off:0};
const COOL_LBL={'1h':'1 oră','1d':'1 zi','1w':'1 săptămână',off:'oprită'};
const save=()=>{try{localStorage.setItem('sx-proto2',JSON.stringify(P))}catch(e){}};

const I={
home:'<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
list:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 9h10M7 13h10M7 17h6"/>',
cards:'<rect x="6" y="3" width="13" height="17" rx="3"/><path d="M3 7v11a3 3 0 0 0 3 3h9"/>',
spark:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
flame:'<path d="M12 2s5 4.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 1.5-4S9 11 11 11c0-4 1-9 1-9z"/>',
clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',x:'<path d="M6 6l12 12M18 6 6 18"/>',
search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
send:'<path d="M5 12h13M13 6l6 6-6 6"/>',right:'<path d="m9 6 6 6-6 6"/>',left:'<path d="m15 6-6 6 6 6"/>',
book:'<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 19.5V4.5"/>',
target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 21a2 2 0 0 0 4 0"/>',
moon:'<path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
cloud:'<path d="M7 18a5 5 0 1 1 .9-9.9A6 6 0 0 1 19 10a4 4 0 0 1-1 8z"/>',
help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01"/>',
plus:'<path d="M12 5v14M5 12h14"/>',alert:'<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
undo:'<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
upload:'<path d="M12 16V4M6 10l6-6 6 6"/><path d="M4 20h16"/>',
download:'<path d="M12 4v12M6 10l6 6 6-6"/><path d="M4 20h16"/>',
loader:'<path d="M12 3a9 9 0 1 0 9 9"/>',
github:'<path d="M9 19c-4 1.5-4-2-6-2.5M15 22v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1-.3-3.4 1.3a11.6 11.6 0 0 0-6 0C6.8 2.8 5.8 3.1 5.8 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4.4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V22"/>',
folderplus:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 10v6M9 13h6"/>',
grad:'<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5M22 9v6"/>',
steth:'<path d="M5 3v6a5 5 0 0 0 10 0V3"/><path d="M10 14v2a5 5 0 0 0 10 0v-2"/><circle cx="20" cy="12" r="2"/>',
grid:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
note:'<path d="M5 3h10l4 4v14H5z"/><path d="M14 3v5h5M8 13h8M8 17h5"/>',
trophy:'<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
refresh:'<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
timer:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
play:'<path d="M7 4v16l13-8z"/>',
bulb:'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
pen:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
star:'<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
dots:'<circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/>',
trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
/* pictograme medicale (capitole, teme, foldere) */
folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
bookopen:'<path d="M12 6.5C10 5 7 4.4 3 4.8v13c4-.4 7 .2 9 1.7 2-1.5 5-2.1 9-1.7v-13c-4-.4-7 .2-9 1.7z"/><path d="M12 6.5v13"/>',
scalpel:'<path d="M3 21l5.5-5.5"/><path d="M8.5 15.5 18.6 5.4a2 2 0 0 1 2.9 2.8l-7.4 8c-1.6 1.6-3.9 1.4-5.6-.7z"/><path d="M7 14l3 3"/>',
vein:'<path d="M2 8.5c4 0 6-2.5 10-2.5s6 2.5 10 2.5M2 15.5c4 0 6 2.5 10 2.5s6-2.5 10-2.5"/><ellipse cx="12" cy="12" rx="4.2" ry="2.6"/><path d="M4.5 12h1.5M18 12h1.5"/>',
liver:'<path d="M3 9.5C3 6.5 5.5 5 9 5h10c1.9 0 2.8 1.6 2.2 3.4C19.8 13.4 14 19 8.8 19 5.3 19 3 15 3 9.5z"/><path d="M13.5 5.2c-1.4 3.4-1.2 7.4.6 11.4"/>',
heart:'<path d="M19.6 13 12 20.5 4.4 13A4.9 4.9 0 0 1 12 6.6 4.9 4.9 0 0 1 19.6 13z"/><path d="M7 12.5h2.5l1.2-2 2 4 1.3-2H17"/>',
glucose:'<rect x="3" y="2.5" width="11" height="17" rx="2.5"/><rect x="5.5" y="5.5" width="6" height="4.5" rx="1"/><path d="M8.5 19.5v2.5M6.5 14h4"/><path d="M19 11.5s-2.5 2.8-2.5 4.6a2.5 2.5 0 0 0 5 0c0-1.8-2.5-4.6-2.5-4.6z"/>',
drops:'<path d="M9 3S4 8.4 4 12a5 5 0 0 0 10 0c0-3.6-5-9-5-9z"/><path d="M17.5 11.5s-3 3.2-3 5.3a3 3 0 0 0 6 0c0-2.1-3-5.3-3-5.3z"/>',
thyroid:'<path d="M12 9.5C11 6.5 9.2 5 7 5 4.6 5 3.5 7.8 3.5 11c0 4.3 1.8 8 4.6 8 2.2 0 3.3-2.6 3.9-5.3.6 2.7 1.7 5.3 3.9 5.3 2.8 0 4.6-3.7 4.6-8 0-3.2-1.1-6-3.5-6-2.2 0-4 1.5-5 4.5z"/><path d="M12 2.5v4"/>',
stomach:'<path d="M9 2.5V7c0 1.6 1.3 2.6 3 2.6 2.1 0 2.8-2.6 5.2-2.6C19.8 7 21 9.4 21 12.4c0 5.3-4.6 8.6-9.8 8.6C7.5 21 5 18.8 5 15.8c0-2.3 1.6-3.3 1.6-5.3"/><path d="M14.5 21l-1.3-2.2"/>',
blood:'<path d="M12 2.8s-6.5 7-6.5 11.6a6.5 6.5 0 0 0 13 0C18.5 9.8 12 2.8 12 2.8z"/><path d="M9.2 14.8a2.9 2.9 0 0 0 2.8 2.8"/>',
bp:'<circle cx="14" cy="9.5" r="7"/><path d="M14 9.5l3.2-3M9.5 9.5H11M14 4.5V6M18.5 9.5H17"/><path d="M11 16v1.5a3 3 0 0 1-3 3H6.5"/><ellipse cx="4.5" cy="20.5" rx="2" ry="1.5"/>',
virus:'<circle cx="12" cy="12" r="5"/><path d="M12 2.5V7M12 17v4.5M2.5 12H7M17 12h4.5M5.3 5.3l3.2 3.2M15.5 15.5l3.2 3.2M5.3 18.7l3.2-3.2M15.5 8.5l3.2-3.2"/><path d="M10.5 11h.01M13.5 13h.01"/>',
kidney:'<path d="M11.5 3C15.6 3 19.5 6.6 19.5 12s-3.9 9-8 9c-3 0-5-2-5-4.4 0-2.1 2-3 2-4.6s-2-2.5-2-4.6C6.5 5 8.5 3 11.5 3z"/><path d="M8.5 12H6.5C5 12 4 13 4 14.6V22"/><path d="M12.5 8.5c1.6.9 2.5 2.1 2.5 3.5s-.9 2.6-2.5 3.5"/>',
brain:'<path d="M12 5a3 3 0 0 0-5.6-1A3.2 3.2 0 0 0 3.8 8 3.4 3.4 0 0 0 3 13.8a3.3 3.3 0 0 0 2.2 4.6A3.2 3.2 0 0 0 12 19.5z"/><path d="M12 5a3 3 0 0 1 5.6-1A3.2 3.2 0 0 1 20.2 8a3.4 3.4 0 0 1 .8 5.8 3.3 3.3 0 0 1-2.2 4.6A3.2 3.2 0 0 1 12 19.5z"/><path d="M8 9.5c1.1 0 2 .8 2 2M16 9.5c-1.1 0-2 .8-2 2M7.5 15c1.2-.3 2.2.2 2.8 1M16.5 15c-1.2-.3-2.2.2-2.8 1"/>',
lungs:'<path d="M12 3v8M12 8.5l-2.5 2.5M12 8.5l2.5 2.5"/><path d="M8.5 7.5C5.5 7.5 3 12.3 3 17c0 2 1 3.2 3 3.2s3-1.6 3-3.2V9.5"/><path d="M15.5 7.5c3 0 5.5 4.8 5.5 9.5 0 2-1 3.2-3 3.2s-3-1.6-3-3.2V9.5"/>',
bone:'<path d="M17 10c.7-.7 1.7 0 2.5 0a2.5 2.5 0 1 0 0-5 .5.5 0 0 1-.5-.5 2.5 2.5 0 1 0-5 0c0 .8.7 1.8 0 2.5l-7 7c-.7.7-1.7 0-2.5 0a2.5 2.5 0 0 0 0 5c.3 0 .5.2.5.5a2.5 2.5 0 1 0 5 0c0-.8-.7-1.8 0-2.5z"/>',
bacterium:'<rect x="4.5" y="8" width="15" height="8" rx="4" transform="rotate(-40 12 12)"/><path d="M17.6 6.4c.9-.9 1.6-.4 2.4-1.2s.3-1.5 1.2-2.4M6.4 17.6c-.9.9-1.6.4-2.4 1.2s-.3 1.5-1.2 2.4"/><path d="M10.2 12.6h.01M13.4 10.6h.01"/>',
ecg:'<rect x="2" y="3.5" width="20" height="14" rx="2.5"/><path d="M5 11h3.2l1.5-3.2 2.6 6.2 1.6-3H19"/><path d="M8 21h8M12 17.5V21"/>',
pill:'<rect x="2.5" y="8.5" width="19" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="m8.5 8.5 7 7"/>',
flask:'<path d="M9 3h6M10 3v6l-5.6 9.5A1.7 1.7 0 0 0 5.9 21h12.2a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7 15h10"/>',
micro:'<path d="M6 18h8M3 22h18M14 22a7 7 0 1 0 0-14h-1M9 14h2M9 12a2 2 0 0 1-2-2V6h6v4a2 2 0 0 1-2 2zM12 6V3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3"/>',
gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/><circle cx="12" cy="12" r="6.5"/>',
bandage:'<rect x="2" y="8" width="20" height="8" rx="4" transform="rotate(-45 12 12)"/><path d="M10.5 10.5h.01M13.5 13.5h.01M10.5 13.5h.01M13.5 10.5h.01"/>',
baby:'<circle cx="12" cy="9" r="5.5"/><path d="M10 8.5h.01M14 8.5h.01M10.5 11c.8.6 2.2.6 3 0M12 3.5c-1 0-1.5.7-1.5 1.3"/><path d="M6.5 21c.6-2.6 2.8-4.3 5.5-4.3s4.9 1.7 5.5 4.3"/>'
};
/* Sigla StudyX (aceeași ca public/icon.svg de pe desktop și pictograma din launcher). */
const LOGO='<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" aria-hidden="true" style="display:block"><rect width="200" height="200" rx="44" fill="#0F0F12"/><path d="M40,56 Q40,50 46,50 L94,54 L94,150 L46,154 Q40,154 40,148 Z" fill="white"/><path d="M106,54 L154,50 Q160,50 160,56 L160,148 Q160,154 154,154 L106,150 Z" fill="white"/><line x1="100" y1="50" x2="100" y2="154" stroke="#0071E3" stroke-width="1.5" opacity="0.55"/><circle cx="100" cy="47" r="4.5" fill="#0071E3"/><circle cx="100" cy="157" r="4.5" fill="#0071E3"/><line x1="52" y1="82" x2="84" y2="82" stroke="black" stroke-width="2.5" stroke-linecap="round" opacity="0.1"/><line x1="52" y1="93" x2="84" y2="93" stroke="black" stroke-width="2.5" stroke-linecap="round" opacity="0.1"/><line x1="52" y1="104" x2="72" y2="104" stroke="black" stroke-width="2.5" stroke-linecap="round" opacity="0.1"/><rect x="67" y="63" width="12" height="2.5" rx="1.25" fill="#0071E3" opacity="0.5"/><rect x="72" y="58" width="2.5" height="12" rx="1.25" fill="#0071E3" opacity="0.5"/><path d="M112,108 L122,108 L125,95 L128,76 L131,134 L135,108 L152,108" fill="none" stroke="#0071E3" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ic=(n,s=22,st='')=>`<svg class="i" viewBox="0 0 24 24" width="${s}" height="${s}" style="${st}" aria-hidden="true">${I[n]}</svg>`;
let rgN=0;
const ring=(p,size=110,w=11,col)=>{const r=(size-w)/2,c=2*Math.PI*r;const id='rg'+(rgN++);
 return `<svg width="${size}" height="${size}" style="transform:rotate(-90deg);flex:none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="${col||'var(--acc)'}"/><stop offset="1" stop-color="${col||'rgb(var(--m2))'}"/></linearGradient></defs><circle cx="${size/2}" cy="${size/2}" r="${r}" stroke="var(--track,var(--chip))" stroke-width="${w}" fill="none"/><circle cx="${size/2}" cy="${size/2}" r="${r}" stroke="url(#${id})" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c*(1-Math.max(0,Math.min(1,p||0)))}"/></svg>`};
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const plural=(n,a,b)=>n===1?`1 ${a}`:`${n} ${n%100>=20||n>=100&&n%100===0?'de ':''}${b}`;
const pct=p=>Math.round((p||0)*100)+'%';
const cut=(s,n)=>{s=String(s||'');return s.length>n?s.slice(0,n-1).trimEnd()+'…':s};
const LET='ABCDEFGHIJ';

/* ---------- culori de folder (ca pe desktop) ---------- */
const FCOL={blue:'#3b82f6',purple:'#8b5cf6',pink:'#ec4899',red:'#ef4444',orange:'#f97316',green:'#22c55e',teal:'#14b8a6'};
const RULES=[[/cardio|inim|vascular|hipertens/i,'❤️','red'],[/derma|piele/i,'🩹','pink'],[/neuro|psihiatr/i,'🧠','purple'],[/pneumo|respir|pulmon/i,'🫁','teal'],[/gastro|digestiv|hepat|ficat/i,'🍽️','orange'],[/nefro|renal|rinichi|urolog/i,'🫘','blue'],[/endocrin|diabet/i,'🧬','green'],[/hemato|s[aâ]nge|anemi/i,'🩸','red'],[/infect|microbio|bacterio|virus/i,'🦠','green'],[/pediatr|copil/i,'🧸','orange'],[/gineco|obstetr/i,'🤰','pink'],[/ortoped|reumat/i,'🦴','blue'],[/anatom/i,'🩻','purple'],[/fiziolog/i,'⚙️','blue'],[/biochim/i,'🧪','orange'],[/farmacolog/i,'💊','teal'],[/chirurg/i,'🔪','red'],[/patolog|histolog/i,'🔬','purple'],[/urgent|\bati\b|terapie intensiv/i,'🚑','red'],[/semiolog/i,'🩺','teal'],[/exam|rezident|licen/i,'🎯','red'],[/recapitul|repet/i,'🔁','orange'],[/gre[sș]el/i,'🧯','red'],[/an(ul)?\s*\d|semestr/i,'🎓','blue']];
const suggest=name=>{for(const [re,e,c] of RULES)if(re.test(name))return{e,c};return null};
/* Pictogramele SVG din alegătorul de foldere; folderul păstrează în date emoji-ul pereche (formatul desktopului nu se schimbă). */
const PICK=[['folder','📁'],['grad','🎓'],['steth','🩺'],['heart','❤️'],['bp','💓'],['brain','🧠'],['lungs','🫁'],['blood','🩸'],['bacterium','🦠'],['virus','🧫'],['kidney','🫘'],['stomach','🍽️'],['drops','💧'],['thyroid','🧬'],['glucose','🍬'],['bone','🦴'],['pill','💊'],['micro','🔬'],['flask','🧪'],['scalpel','🔪'],['baby','🧸'],['ecg','🚑'],['bandage','🩹'],['gear','⚙️'],['bookopen','📘'],['target','🎯'],['refresh','🔁'],['alert','🧯'],['star','⭐']];
const EMOJIS=PICK.map(x=>x[1]);
const vs=e=>String(e||'').replace(/️/g,'');
const EMOJI_ICON={};PICK.forEach(([k,e])=>EMOJI_ICON[vs(e)]=k);
Object.assign(EMOJI_ICON,{[vs('🩻')]:'bone',[vs('🤰')]:'baby',[vs('📚')]:'bookopen',[vs('🫀')]:'heart',[vs('💉')]:'pill',[vs('🌡️')]:'ecg'});
const nrm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
/* Ordinea contează: cele specifice înaintea celor generale (ex. hipertensiune înainte de cardio, hepatic înainte de gastro). */
const ICON_RULES=[[/trombo|venoas|embol|anticoag/,'vein'],[/hipertens|tensiun/,'bp'],[/hepat|ficat|biliar/,'liver'],[/diabet|glicem/,'glucose'],[/hidro|electrolit|acido-baz|acidobaz/,'drops'],[/endocrin|tiroid|hipofiz|suprarenal|gusa/,'thyroid'],[/\bits\b|hiv|virus|viral|hepatit/,'virus'],[/sepsis|bacteri|infect|microbio|antibio/,'bacterium'],[/terapie intensiv|\bati\b|urgent|resuscit|traumat/,'ecg'],[/cardio|inim|cardiac|vascular|coronar/,'heart'],[/gastro|digestiv|stomac|esofag|intestin|colon|duoden|pancrea/,'stomach'],[/hemato|sange|anemi|sanger|leucem/,'blood'],[/nefro|renal|rinichi|urolog|urinar|glomerul/,'kidney'],[/neuro|psihiatr|creier/,'brain'],[/pneumo|respir|pulmon|astm|bronh/,'lungs'],[/reumat|ortoped|articul|osteo|anatom/,'bone'],[/derma|piele|arsur/,'bandage'],[/pediatr|copil|nou-nasc|gineco|obstetr/,'baby'],[/fiziolog/,'gear'],[/biochim/,'flask'],[/farmacolog|medicat/,'pill'],[/chirurg|lawrence/,'scalpel'],[/patolog|histolog/,'micro'],[/semiolog/,'steth'],[/kumar/,'bookopen'],[/exam|rezident|licen/,'target'],[/recapitul|repet/,'refresh'],[/gresel/,'alert'],[/an(ul)?\s*\d|semestr/,'grad']];
const iconByName=name=>{const n=nrm(name);for(const [re,k] of ICON_RULES)if(re.test(n))return k;return null};
/* Pictograma unui folder: cărțile au pictograma lor, temele o moștenesc de la capitol, apoi numele, apoi emoji-ul salvat. */
const fIconMemo=new Map();
function fIcon(f){
  if(!f)return null;
  const mk=f.id+'|'+f.n+'|'+f.e;if(fIconMemo.has(mk))return fIconMemo.get(mk);
  let k=null;
  if(f.id==='rzbf-book-kumar'||(isBookId(f.id)&&/kumar/i.test(f.n)))k='bookopen';
  else if(f.id==='rzbf-book-lawrence'||(isBookId(f.id)&&/lawrence/i.test(f.n)))k='scalpel';
  else if(f.id&&inBookChapter(f.id)){let c=f;while(c&&c.p&&!isBookId(c.p))c=fById(c.p);k=c&&c!==f?fIcon(c):(iconByName(f.n)||EMOJI_ICON[vs(f.e)]||null)}
  else{const sg=suggest(f.n);const manual=EMOJI_ICON[vs(f.e)]&&vs(f.e)!==vs('📁')&&(!sg||vs(sg.e)!==vs(f.e));k=(manual?EMOJI_ICON[vs(f.e)]:null)||iconByName(f.n)||EMOJI_ICON[vs(f.e)]||null}
  fIconMemo.set(mk,k);return k;
}
/* Desenul pictogramei (SVG sau, dacă nimic nu se potrivește, emoji-ul salvat). */
/* În foaia de folder: alegerea manuală câștigă; altfel pictograma după nume. */
const nfKey=n=>(n.manual?EMOJI_ICON[vs(n.e)]:null)||iconByName(n.name)||EMOJI_ICON[vs(n.e)]||null;
const nfGlyph=n=>{const k=nfKey(n);return k?ic(k,22):esc(n.e)};
const fGlyph=(f,s=20)=>{const k=fIcon(f);return k?ic(k,s):esc(f.e)};

/* ---------- bibliografia de Rezidențiat (cărțile incluse în aplicația de desktop) ---------- */
const BOOKS=[
 {k:'K',n:'Kumar și Clark',sub:'Medicină clinică',pages:1012,g:'g4',ch:['Sepsisul și tratamentul infecțiilor bacteriene','Echilibrul hidro-electrolitic și acido-bazic','Terapie intensivă','Hematologie','Reumatologie','Endocrinologie','Diabetul zaharat','Neurologie','Pneumologie','Boala venoasă tromboembolică','Cardiologie','Hipertensiunea arterială','Gastroenterologie','Bolile hepatice','Tulburări renale și ale tractului urinar','ITS și infecția HIV']},
 {k:'L',n:'Lawrence',sub:'Chirurgie generală',pages:884,g:'g1',ch:['Evaluarea și managementul perioperator','Sângerările chirurgicale','Infecțiile chirurgicale','Traumatologie','Arsurile','Herniile peretelui abdominal','Esofagul','Stomacul și duodenul','Intestinul subțire și apendicele','Colon, rect și anus','Căile biliare','Pancreasul','Ficatul și splina','Bolile sistemului vascular','ORL: bolile capului și gâtului','Chirurgie ortopedică']},
 {k:'S',n:'Sinopsis',sub:'Medicină de familie',pages:412,g:'g2',ch:['Medicina de familie','Prevenția','Vaccinări','Îngrijiri paliative']}
];
const CB_F={all:'Toate',new:'Nefăcute',wrong:'Greșite',weak:'Cele mai slabe'};const CB_T={mix:'Ca la examen',cs:'Doar CS',cm:'Doar CM'};
const comboName=(folders,filter)=>{const ns=folders.map(id=>(fById(id)||{}).n).filter(Boolean);return (ns.length>2?ns.slice(0,2).join(' + ')+` + ${ns.length-2}`:ns.join(' + ')||'Combinație')+(filter&&filter!=='all'?' · '+CB_F[filter].toLowerCase():'')};
const comboRow=c=>{const live=c.folders.filter(id=>fById(id));return `<div class="glass press row" style="padding:12px 14px" data-act="comboPlay" data-v="${esc(c.id)}"><div class="tile g3" style="width:34px;height:34px">${ic('grid',17)}</div><div style="flex:1;min-width:0"><div class="b" style="font-size:14px;line-height:1.25;overflow-wrap:anywhere">${esc(c.name)}</div><div class="xs mut" style="margin-top:2px">${plural(live.length,'capitol/temă','capitole/teme')} · ${CB_F[c.filter]} · ${CB_T[c.type]} · ${c.n?c.n+' grile':'toate'}</div></div><button class="iconbtn" data-act="comboDel" data-v="${esc(c.id)}" aria-label="Șterge combinația" style="width:40px;height:44px;margin:-6px -10px -6px -4px;background:none;box-shadow:none;border:0;color:var(--mut)">${ic('trash',17)}</button></div>`};
const ERRTYPE={definitie:'Definiție',mecanism:'Mecanism',exceptie:'Excepție',vecin:'Confuzie cu vecinul',inversare:'Inversare'};

/* ---------- date reale (se recalculează doar când se schimbă ceva) ---------- */
let DV=null;
const dv=()=>DV||(DV={F:M.uiFolders(),Q:M.uiSets(),O:M.overview()});
/* Progresul pe arbore (grile încercate o dată și acuratețe), calculat o dată pe randare și ținut până la următoarea schimbare de date. */
let PRV=null,PRM=new Map();
const fProg=id=>{const d=dv();if(PRV!==d){PRV=d;PRM=new Map();d.PI=M.folderProgressIndex()}
  if(PRM.has(id))return PRM.get(id);
  const own=d.PI.get(id)||{total:0,tried:0,ok:0,ans:0};const r={total:own.total,tried:own.tried,ok:own.ok,ans:own.ans};
  PRM.set(id,r);kids(id).forEach(k=>{const c=fProg(k.id);r.total+=c.total;r.tried+=c.tried;r.ok+=c.ok;r.ans+=c.ans});return r};
/* La flashcarduri: carduri văzute măcar o dată și câte sunt scadente, pe tot arborele folderului. */
let CRV=null,CRM=new Map();
const cProg=id=>{const d=dv();if(CRV!==d){CRV=d;CRM=new Map();d.CI=M.folderCardIndex()}
  if(CRM.has(id))return CRM.get(id);const own=d.CI.get(id)||{total:0,seen:0,due:0};const r={total:own.total,seen:own.seen,due:own.due};
  CRM.set(id,r);kids(id).forEach(k=>{const c=cProg(k.id);r.total+=c.total;r.seen+=c.seen;r.due+=c.due});return r};
let WCV=null,WCM={bySet:new Map(),byFolder:new Map()};
const weakCounts=()=>{const d=dv();if(WCV===d)return WCM;WCV=d;
  const bySet=new Map(),byFolder=new Map();
  for(const w of (d.O.weak||[])){const qid=String(w.key||'').split(':')[0];if(qid)bySet.set(qid,(bySet.get(qid)||0)+1)}
  for(const q of d.Q){if(q.k!=='q')continue;const c=bySet.get(q.id)||0;if(!c||!q.f)continue;
    let fid=q.f;const seen=new Set();
    while(fid&&!seen.has(fid)){seen.add(fid);byFolder.set(fid,(byFolder.get(fid)||0)+c);const f=fById(fid);fid=f&&f.p?f.p:null}
  }
  WCM={bySet,byFolder};return WCM};
const cardLine=(r,cls='')=>r.total?`<div class="fprog ${cls}"><div class="fprog-txt">${r.seen?`${Math.max(1,Math.round(r.seen/r.total*100))}% învățate${r.due?` · ${r.due} de repetat`:''}`:'<span >Neînceput</span>'}</div></div>`:'';
const progLine=(r,cls='')=>r.total?`<div class="fprog ${cls}"><div class="fprog-txt">${r.tried?`${Math.max(1,Math.round(r.tried/r.total*100))}% făcut · ${Math.round(r.ok/Math.max(1,r.ans)*100)}% corect`:'<span >Neînceput</span>'}</div></div>`:'';
const accCol=r=>{const a=r.ok/Math.max(1,r.ans);return a>=.7?'#16a34a':a>=.5?'#f59e0b':'#ef4444'};
const prof=()=>D.activeProfile();
const firstName=()=>{const p=prof();return p?p.username.split(/\s+/)[0]:''};
const initial=()=>{const p=prof();return p?(p.username.trim()[0]||'?').toUpperCase():'?'};
const avaStyle=()=>{const p=prof();return p&&p.gradient?`background:${p.gradient}`:''};

/* ---------- stare ---------- */
const S={tab:'panou',stack:[],anim:'enter',segAnim:0,
 q:{items:[],i:0,sel:[],struck:{},checked:false,expMore:false,res:[],ans:[],done:false,combo:0,label:'Grile',mode:'Antrenament',start:0,qStart:0,before:0},
 c:{items:[],i:0,flip:false,flipping:false,rez:false,done:0,stats:{hard:0,good:0,easy:0},label:'Carduri',hist:[],start:0,logged:false},
 thread:'gen',chats:{gen:[],rez:[]},typing:false,draft:'',
 facSeg:'grile',rezSeg:'grile',search:'',rezSearch:'',org:'panou',
 sheet:null,revMore:false,nf:null,qe:null,toast:null,live:null,story:null,storyDir:0,seen:{},
 celebrate:false,snack:null,achCat:'toate',upd:{state:'idle',pct:0},wname:''};
const scr=document.getElementById('scr');
const cur=()=>S.stack.length?S.stack[S.stack.length-1]:{v:S.tab};
const fById=id=>dv().F.find(f=>f.id===id);
const isRez=()=>{const c=cur();if(c.v==='sim'||c.v==='plbook'||c.v==='plchap'||c.v==='pltopic'||c.v==='plate'||c.v==='plquiz')return true;if(c.v==='folder')return (fById(c.p)||{}).s==='rez';if(c.v==='quiz')return S.q.mode==='Mod Rezidențiat'||S.q.mode==='Simulare examen';if(c.v==='cards')return !!S.c.rez;return S.tab==='rez'&&!S.stack.length};

/* ---------- componente ---------- */
const head=(title,sub,right='')=>`<div class="row sb" style="margin:8px 0 14px;gap:10px"><button class="iconbtn glass press" data-act="back" aria-label="Înapoi">${ic('left',19)}</button><div style="flex:1;min-width:0">${sub?`<div class="crumb">${sub}</div>`:''}<div class="h2" style="font-size:19px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${title}</div></div>${right}</div>`;
const emo=f=>{const col=FCOL[f.c]||FCOL.blue;return `<span class="em fi" style="--fc:${col};background:color-mix(in srgb,${col} 18%,transparent)">${fGlyph(f,20)}</span>`};
const inboxEm=()=>`<span class="em fi" style="--fc:var(--mut);background:var(--chip)">${ic('download',19)}</span>`;
const kids=id=>dv().F.filter(f=>f.p===id);
const qIn=(id,kind)=>dv().Q.filter(q=>q.f===id&&(!kind||q.k===kind)).sort((a,b)=>(b.pin?1:0)-(a.pin?1:0));
const countDeep=(id,kind)=>{let n=qIn(id,kind).length;kids(id).forEach(k=>n+=countDeep(k.id,kind));return n};
const countQDeep=(id,kind)=>{let n=qIn(id,kind).reduce((a,s)=>a+s.n,0);kids(id).forEach(k=>n+=countQDeep(k.id,kind));return n};
const isBookId=id=>{if(!id)return false;if(id==='rzbf-book-kumar'||id==='rzbf-book-lawrence')return true;const f=fById(id);return !!(f&&f.p==='rez'&&/^(kumar|lawrence)/i.test(f.n))};
const inBookChapter=id=>{if(!id||isBookId(id))return false;let f=fById(id);while(f&&f.p&&f.p!=='rez'){if(isBookId(f.p))return true;f=fById(f.p)}return false};
const bookProgress=(id,kind)=>{const deep=M.folderDeepIds(id);const sets=dv().Q.filter(s=>s.f&&deep.has(s.f)&&(!kind||s.k===kind));const tried=sets.filter(s=>s.tried);return tried.length?tried.reduce((a,s)=>a+s.p,0)/tried.length:0};
const pathOf=id=>{const a=[];let f=fById(id);while(f){a.unshift(f.n);f=f.p&&f.p!=='rez'?fById(f.p):null}return a};
const empty=(t,s,btn='')=>`<div class="glass" style="padding:20px 18px;text-align:center"><div class="b">${t}</div><div class="sm mut" style="margin-top:5px;line-height:1.45">${s}</div>${btn}</div>`;
/* Eticheta unui folder în alegătorul de foldere: cartea mică în față, apoi doar ultimele 1–2 niveluri. */
const chipLabel=id=>{const p=pathOf(id);if(p.length<=2)return esc(p.join(' › '));const last=p.slice(-2).join(' › ');const tail=last.length<=40?last:p[p.length-1];return `<span class="cp-pre">${esc(cut(p[0],14))} ›</span>${esc(cut(tail,38))}`};
const qRow=q=>{const ec=q.k==='q'?(weakCounts().bySet.get(q.id)||0):0;const isNew=!q.tried&&q.createdAt&&(Date.now()-q.createdAt)<7*864e5;return `<div class="glass press row" style="padding:12px 14px" data-act="${q.k==='c'?'startCards':'startQuiz'}" data-v="${esc(q.id)}"><div class="tile ${q.k==='c'?'g5':'g3'}" style="width:34px;height:34px">${ic(q.k==='c'?'cards':'list',17)}</div><div style="flex:1;min-width:0"><div class="b" style="font-size:14px;line-height:1.25;overflow-wrap:anywhere">${q.pin?'📌 ':''}${esc(q.t)}${isNew?' <span class="pill new-badge">Nou</span>':''}</div><div class="sm mut">${q.n} ${q.k==='c'?(q.n===1?'card':'carduri'):(q.n===1?'întrebare':'întrebări')} · ${q.tried?pct(q.p)+(q.k==='c'?' știute':''):'neîncercat'}${ec?` · <span class="f-err-badge" style="margin-top:0">${plural(ec,'eroare','erori')}</span>`:''}</div></div><div style="position:relative;display:grid;place-items:center">${ring(q.p,34,4,q.p>=.7?'#16a34a':q.p>=.5?'var(--acc)':'#f59e0b')}</div><button class="iconbtn" data-act="sOpt" data-v="${esc(q.id)}" aria-label="Opțiuni pentru ${esc(q.t)}" style="width:40px;height:44px;margin:-6px -10px -6px -4px;background:none;box-shadow:none;border:0;color:var(--mut)">${ic('dots',18)}</button></div>`};
const cardRow=q=>{const f=q.f&&q.f!=='rez'?fById(q.f):null;const crumb=f?cut(pathOf(f.id).join(' › '),36):(q.rez?'Rezidențiat':'Fără folder');return `<div class="glass press row" style="padding:12px 14px" data-act="startCards" data-v="${esc(q.id)}"><div class="tile g5" style="width:36px;height:36px">${ic('cards',18)}</div><div style="flex:1;min-width:0"><div class="b" style="font-size:14px;line-height:1.25;overflow-wrap:anywhere">${q.pin?'📌 ':''}${esc(q.t)}</div><div class="xs mut" style="margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(crumb)} · ${plural(q.n,'card','carduri')} · ${q.tried?pct(q.p)+' știute':'neîncercat'}</div></div><div style="position:relative;display:grid;place-items:center">${ring(q.p,34,4,q.p>=.7?'#16a34a':q.p>=.5?'#ec4899':'#f59e0b')}</div><span class="mut" style="margin-right:-4px">${ic('right',17)}</span></div>`};
const folderTile=(f,kind='q')=>{if(kind==='c')return cardTile(f);const col=FCOL[f.c]||FCOL.blue;const sub=kids(f.id).length;const sets=countDeep(f.id,kind);const qn=countQDeep(f.id,kind);const pg=kind==='q'?fProg(f.id):null;const ec=kind==='q'?(weakCounts().byFolder.get(f.id)||0):0;const pr=sets&&kind!=='q'?bookProgress(f.id,kind):0;const inCh=inBookChapter(f.id)||isBookId(f.p);const unitA=kind==='c'?'card':'grilă',unitB=kind==='c'?'carduri':'grile';const meta=sub?`${plural(sub,inCh?'temă':'subfolder',inCh?'teme':'subfoldere')} · ${sets?plural(qn,unitA,unitB):(inCh?'în curând':'fără '+unitB)}`:(sets?`${plural(sets,'set','seturi')} · ${plural(qn,unitA,unitB)}`:(inCh?'în curând':'gol'));return `<div class="glass folder-card press" style="--fc:${col}" data-act="open" data-v="folder" data-p="${f.id}"><div class="row sb" style="align-items:flex-start;gap:6px">${emo(f)}${ec?`<span class="f-err-badge" style="margin-top:0">${plural(ec,'eroare','erori')}</span>`:''}</div><div class="b folder-title">${esc(f.n)}</div><div class="xs mut">${meta}</div>${pg&&pg.total?`<div class="bar fbar" style="height:4px;margin-top:9px"><i style="width:${pg.tried?Math.max(3,Math.round(pg.tried/pg.total*100)):0}%;background:${pg.tried?accCol(pg):col}"></i></div>${progLine(pg)}`:pr>0?`<div class="bar" style="height:4px;margin-top:8px"><i style="width:${Math.round(pr*100)}%;background:${col}"></i></div>`:''}</div>`};
const cardTile=f=>{const col=FCOL[f.c]||FCOL.blue;const sub=kids(f.id).length;const n=countQDeep(f.id,'c');const decks=countDeep(f.id,'c');const inCh=inBookChapter(f.id)||isBookId(f.p);const pg=cProg(f.id);
  const meta=n?`${sub?plural(sub,inCh?'temă':'subfolder',inCh?'teme':'subfoldere')+' · ':''}${plural(n,'card','carduri')}`:(inCh?'0 carduri · în curând':sub?plural(sub,inCh?'temă':'subfolder',inCh?'teme':'subfoldere'):'gol');
  return `<div class="glass folder-card press ${n?'':'soon'}" style="--fc:${col}" data-act="open" data-v="folder" data-p="${f.id}" data-k="c">${emo(f)}<div class="b folder-title">${esc(f.n)}</div><div class="xs mut">${meta}</div>${pg.total?`<div class="bar fbar" style="height:4px;margin-top:9px"><i style="width:${pg.seen?Math.max(3,Math.round(pg.seen/pg.total*100)):0}%;background:${pg.seen?'#ec4899':col}"></i></div>${cardLine(pg)}`:''}</div>`};
/* Folderul la flashcarduri: același arbore ca la grile (aceleași ID-uri), dar doar pachetele de carduri. */
function cardFolder(id){
  if(id==='rez'||id==='__none'){const ds=id==='rez'?qIn('rez','c'):qIn(null,'c').filter(x=>!x.rez);return head('Pachete fără folder',id==='rez'?'Rezidențiat · Flashcarduri':'Facultate · Flashcarduri')+`<div class="stack">${ds.length?ds.map(cardRow).join(''):empty('Nimic aici','Pachetele de carduri fără folder apar aici.')}</div>`}
  const f=fById(id);if(!f)return head('Folder','')+empty('Folderul nu mai există','A fost șters sau înlocuit de un backup.');
  const sub=kids(id),decks=qIn(id,'c'),rez=f.s==='rez',isBook=isBookId(id),locked=inBookChapter(id)&&!isBook;const n=countQDeep(id,'c');const pg=cProg(id);
  const p=pathOf(id);p.pop();
  const right='';
  return head(`<span class="hico" style="--fc:${FCOL[f.c]||FCOL.blue}">${fGlyph(f,18)}</span>${esc(f.n)}`,esc((rez?'Rezidențiat':'Facultate')+' · Flashcarduri'+(p.length?' › '+p.join(' › '):'')),right)+
  `<div class="row" style="gap:7px;flex-wrap:wrap">${sub.length?`<span class="pill">${plural(sub.length,isBook?'capitol':locked||inBookChapter(id)?'temă':'subfolder',isBook?'capitole':locked||inBookChapter(id)?'teme':'subfoldere')}</span>`:''}<span class="pill">${plural(countDeep(id,'c'),'pachet','pachete')}</span><span class="pill" style="color:#db2777">${plural(n,'card','carduri')}</span>${pg.seen?`<span class="pill">${Math.max(1,Math.round(pg.seen/pg.total*100))}% învățate${pg.due?` · ${pg.due} de repetat`:''}</span>`:''}</div>
  ${n?`<div class="row" style="gap:8px;margin-top:12px"><button class="btn sm fc-learn" style="flex:1" data-act="startCards" data-v="folder:${id}">${ic('play',14)}Învață tot din folder (${n})</button></div>`:''}
  ${sub.length?`<div class="sec"><div class="h2" style="font-size:16px">${isBook?'Capitole':inBookChapter(id)?'Teme':'Subfoldere'}</div></div><div class="grid2">${sub.map(cardTile).join('')}</div>`:''}
  ${decks.length||!sub.length?`<div class="sec"><div class="h2" style="font-size:16px">Pachete de carduri</div>${decks.length?`<span class="xs mut b">${plural(decks.length,'pachet','pachete')}</span>`:''}</div><div class="stack">${decks.length?decks.map(cardRow).join(''):empty('Carduri în curând','Cardurile pentru această temă vin odată cu actualizările aplicației.')}</div>`:''}`;
}
const dateLabel=()=>{const s=new Date().toLocaleDateString('ro-RO',{weekday:'long',day:'numeric',month:'long'});return s.charAt(0).toUpperCase()+s.slice(1)};
const daysTo=iso=>{if(!iso)return null;const t=new Date(iso+'T00:00:00').getTime();return Math.max(0,Math.ceil((t-Date.now())/864e5))};
/* Examenul (doar pe acest telefon, în P.exam ca AAAA-LL-ZZ): zile rămase, cu semn (negativ = a trecut). */
const examDays=()=>{if(!P.exam||!/^\d{4}-\d{2}-\d{2}$/.test(P.exam))return null;const [y,m,d]=P.exam.split('-').map(Number);const t=new Date(y,m-1,d);const n=new Date();n.setHours(0,0,0,0);return Math.round((t.getTime()-n.getTime())/864e5)};
const examDateLbl=()=>{if(!P.exam)return '';const [y,m,d]=P.exam.split('-').map(Number);return new Date(y,m-1,d).toLocaleDateString('ro-RO',{day:'numeric',month:'long',year:'numeric'})};
const examChip=()=>{const n=examDays();if(n==null)return '';return n<0?'a trecut':n===0?'azi':plural(n,'zi','zile')};
function examCard(){
  const n=examDays();
  if(n==null)return `<button class="glass press exam-set" data-act="sheet" data-v="exam">${ic('cal',16)}<span>Setează data examenului</span><span class="mut" style="margin-left:auto">${ic('right',16)}</span></button>`;
  const u=M.rezUntried();
  const big=n<0?'Examenul a trecut':n===0?'Azi e examenul':`Examen în ${plural(n,'zi','zile')}`;
  const sub=n>0?(u.untried?`${plural(u.untried,'grilă de Rezidențiat nefăcută','grile de Rezidențiat nefăcute')} · ~${Math.ceil(u.untried/n)} pe zi ca să termini banca`:'Ai încercat toate grilele de Rezidențiat. Acum recapitulează greșelile.'):n===0?'Succes! Respiră adânc și citește atent fiecare variantă.':'Setează data următorului examen din Setări.';
  return `<div class="glass press exam-card" data-act="tab" data-v="rez"><div class="exam-ic">${ic('cal',20)}</div><div style="flex:1;min-width:0"><div class="eyebrow" style="color:var(--racc)">${esc(examDateLbl())}</div><div class="b" style="font-size:16.5px;margin-top:2px">${big}</div><div class="sm mut" style="margin-top:2px;line-height:1.35">${sub}</div></div><span class="mut">${ic('right',19)}</span></div>`;
}
const ago=ts=>{if(!ts)return '';const m=Math.round((Date.now()-ts)/60000);if(m<1)return 'acum';if(m<60)return `acum ${plural(m,'minut','minute')}`;const h=Math.round(m/60);if(h<24)return `acum ${plural(h,'oră','ore')}`;return `acum ${plural(Math.round(h/24),'zi','zile')}`};

/* ---------- primul start: profil local ---------- */
function welcome(){
  const ps=D.listProfiles();
  return `<div class="col" style="min-height:100%;justify-content:center;gap:12px;padding:10px 4px 30px">
   <div class="app-logo" style="width:68px;height:68px">${LOGO}</div>
   <h1 class="h1" style="margin-top:6px">Bun venit în StudyX</h1>
   <div class="sm mut" style="line-height:1.5">Alege cum începi. Poți importa sau exporta oricând din Setări → Backup și export.</div>
   <div class="glass" style="padding:16px;margin-top:6px"><div class="row" style="gap:10px"><div class="tile g3" style="width:36px;height:36px">${ic('user',18)}</div><div><div class="b">Profil nou</div><div class="xs mut">Începi de la zero, direct pe telefon</div></div></div>
    <input class="field" id="wn" placeholder="Cum te cheamă?" value="${esc(S.wname)}" autocomplete="off" aria-label="Numele tău" style="margin-top:12px">
    <button class="btn" style="width:100%;margin-top:10px" data-act="wCreate" id="wgo">${ic('check',17)}Creează profilul</button></div>
   <div class="glass" style="padding:16px"><div class="row" style="gap:10px"><div class="tile g4" style="width:36px;height:36px">${ic('upload',18)}</div><div><div class="b">Import backup desktop</div><div class="xs mut">Aduci grilele, folderele și progresul de pe calculator</div></div></div>
    <button class="btn" style="width:100%;margin-top:12px" data-act="wImport">${ic('upload',17)}Alege fișierul de backup</button>
    <div class="xs mut" style="margin-top:8px;line-height:1.45">Pe desktop: Setări → Backup și export → Exportă. Profilul păstrează același ID ca pe calculator.</div></div>
   ${ps.length?`<div class="eyebrow" style="margin-top:14px">Sau continuă cu</div><div class="glass list">${ps.map(p=>`<div class="it" data-act="profPick" data-v="${p.id}"><div class="ava" style="width:34px;height:34px;font-size:14px;box-shadow:none;${p.gradient?'background:'+p.gradient:''}">${esc((p.username[0]||'?').toUpperCase())}</div><div class="lbl">${esc(p.username)}</div><span class="mut">${ic('right',16)}</span></div>`).join('')}</div>`:''}
  </div>`;
}

/* ---------- ecrane ---------- */
const TAB_ITEMS=[['panou','home','Panou'],['fac','grad','Facultate'],['rez','steth','Rezidențiat'],['more','grid','Mai mult']];
function tabsHTML(){
  const idx=Math.max(0,TAB_ITEMS.findIndex(x=>x[0]===S.tab));
  return `<nav id="sx-tabs" class="tab glass" aria-label="Meniu" style="--ti:${idx}"><span class="tab-pill" aria-hidden="true"></span>${TAB_ITEMS.map(([k,i,l])=>`<button class="t ${S.tab===k?'on':''}" data-act="tab" data-v="${k}" ${S.tab===k?'aria-current="page"':''}><span class="ib">${ic(i,20)}</span>${l}</button>`).join('')}</nav>`;
}
const STORIES=[
 {k:'ieri',l:'Ieri',i:'check',bg:'linear-gradient(155deg,#4338ca 0%,#7c3aed 52%,#ec4899 100%)',h:()=>{const O=dv().O;const p=Math.min(100,Math.round(O.doneToday/Math.max(1,P.goal)*100));return `<div class="story-badge">${ic('check',24)}</div><div class="eyebrow" style="color:rgba(255,255,255,.78)">Ziua de ieri</div><div class="big">${O.yesterday}</div><div style="font-size:21px;font-weight:800;letter-spacing:-.5px">${O.yesterday===1?'element lucrat':'elemente lucrate'}</div><div class="story-pills"><span class="story-pill">Țintă: ${P.goal}/zi</span><span class="story-pill">Azi: ${O.doneToday} (${p}%)</span></div><div class="glassw">${O.yesterday?`Ieri ai ținut ritmul. Azi ai parcurs deja <b>${O.doneToday}</b> din cele <b>${P.goal}</b> propuse.`:`Ieri a fost zi de pauză. Azi ai <b>${O.doneToday}</b> din <b>${P.goal}</b> — fiecare pas contează.`}</div>`}},
 {k:'sapt',l:'Săptămâna',i:'target',bg:'linear-gradient(155deg,#0f766e 0%,#0369a1 55%,#4338ca 100%)',h:()=>{const O=dv().O;return `<div class="story-badge">${ic('target',24)}</div><div class="eyebrow" style="color:rgba(255,255,255,.78)">Săptămâna aceasta</div><div class="big">${O.weekAccuracy!=null?O.weekAccuracy+'%':O.weekTotal}</div><div style="font-size:21px;font-weight:800;letter-spacing:-.5px">${O.weekAccuracy!=null?'acuratețe în ultimele 7 zile':'elemente lucrate săptămâna asta'}</div><div class="story-pills"><span class="story-pill">Medie: ${O.weekAvg}/zi</span><span class="story-pill">🔥 Serie: ${plural(O.streak,'zi','zile')}</span></div><div class="glassw">Ai parcurs <b>${plural(O.weekTotal,'element','elemente')}</b> în ultimele 7 zile. Consistența bate sesiunile lungi și rare.</div>`}},
 {k:'gres',l:'Capcane',i:'alert',bg:'linear-gradient(155deg,#be123c 0%,#dc2626 52%,#b45309 100%)',h:()=>{const w=dv().O.weak[0];return w?`<div class="story-badge">${ic('alert',24)}</div><div class="eyebrow" style="color:rgba(255,255,255,.78)">Unde greșești des</div><div style="font-size:21px;font-weight:800;letter-spacing:-.5px;line-height:1.25">${esc(cut(w.text,125))}</div><div class="story-pills"><span class="story-pill">Greșită de ${w.wrong===1?'o dată':w.wrong+' ori'}</span>${w.set?`<span class="story-pill">${esc(cut(w.set,26))}</span>`:''}</div><div class="glassw">O grilă revine în Caietul de erori până o rezolvi corect de două ori la rând.</div><button class="btn story-cta" style="color:#be123c" data-act="startQuiz" data-v="errors">${ic('refresh',16)}Exersează greșelile</button>`:`<div class="story-badge">${ic('check',24)}</div><div class="eyebrow" style="color:rgba(255,255,255,.78)">Caietul de erori</div><div style="font-size:28px;font-weight:800;letter-spacing:-.9px;line-height:1.15">Nicio capcană activă</div><div class="glassw">Grilele pe care le greșești apar automat aici, gata de reluat rapid înainte de examen.</div>`}},
 {k:'azi',l:'Azi',i:'spark',bg:'linear-gradient(155deg,#312e81 0%,#6d28d9 52%,#0ea5e9 100%)',h:()=>{const O=dv().O;const rows=[O.dueCards?`${plural(O.dueCards,'card scadent','carduri scadente')}`:'',O.dueQuiz?`${plural(O.dueQuiz,'grilă de recapitulat','grile de recapitulat')}`:'',O.weak.length?`${plural(Math.min(O.weak.length,10),'greșeală de reluat','greșeli de reluat')}`:''].filter(Boolean);return `<div class="story-badge">${ic('spark',24)}</div><div class="eyebrow" style="color:rgba(255,255,255,.78)">Planul pentru azi</div><div style="font-size:28px;font-weight:800;letter-spacing:-.9px;line-height:1.15">${rows.length?'Ce ai pregătit azi':'Ești complet la zi'}</div><div class="glassw">${rows.length?rows.map((r,i)=>`<div style="display:flex;align-items:center;gap:8px;${i?'margin-top:6px':''}"><span class="story-step">${i+1}</span><span>${r}</span></div>`).join(''):'Nimic scadent acum. Poți deschide un capitol nou din Rezidențiat sau Facultate.'}</div><button class="btn story-cta" style="color:#4338ca" data-act="storyDaily">${ic('play',15)}${rows.length?'Începe sesiunea zilnică':'Alege un set'}</button>`}}
];

/* ---------- 0.2.2: Greșelile zilei, Lecția zilei, Tema zilei, story-uri interactive ---------- */
const today=()=>M.dayStr();
const hashS=x=>{let h=2166136261;for(const c of String(x)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0};
/* Greșelile zilei: până la 10 grile din Caietul de erori, alese o dată pe zi (recente întâi, apoi scadente). */
function dayErr(){const d=today();if(!P.dayErr||P.dayErr.d!==d){P.dayErr={d,keys:M.weakKeysRanked().slice(0,10)};save()}return {all:P.dayErr.keys,left:P.dayErr.keys.filter(M.isStillWeak)}}
function startErrDay(){const its=M.itemsByKeys(dayErr().left);if(!its.length){toast('Nicio greșeală de recuperat azi');return}startItems(its,'Greșelile zilei','errday')}
const ERR_TIP={definitie:'Recitește definiția exactă: un singur cuvânt schimbă sensul.',mecanism:'Fă-ți lanțul cauză → efect; greșeala stă de obicei într-o verigă.',exceptie:'Caută cuvântul-capcană: „cu excepția”, „NU”, „FALS”.',vecin:'Pune cele două noțiuni una lângă alta și notează diferența-cheie.',inversare:'Citește de două ori «NU» și «EXCEPTÂND».'};
/* Explicația pe variante din bancă: „A · adevărat: …”, plus „Sursa: …”. */
function explRows(raw){const p=parseExplanation(raw);const rows={};Object.keys(p.rows).forEach(k=>{const r=p.rows[k];rows[r.idx]={ok:r.ok,t:r.rawText,parsed:r.parsed}});return {rows,src:p.src}}
/* Lecția zilei: până la 5 fișe din greșelile recente, grupate pe capitole; se alege la prima deschidere din zi. */
function lesson(){const d=today();if(!P.lesson||P.lesson.d!==d){const ks=M.weakKeysRanked().filter(k=>{const st=M.statFor(k);return st&&Date.now()-(st.lastSeen||0)<4*864e5}).slice(0,5);const its=M.itemsByKeys(ks);its.sort((a,b)=>chapOf(a.quizId).localeCompare(chapOf(b.quizId),'ro'));P.lesson={d,keys:its.map(it=>it.quizId+':'+it.q.id)};save()}return M.itemsByKeys(P.lesson.keys)}
function lessonStreak(){const L=P.lessonDays||[];let n=0;const t=new Date();t.setHours(0,0,0,0);for(let k=0;k<400;k++){const dd=new Date(t);dd.setDate(t.getDate()-k);if(L.includes(M.dayStr(dd)))n++;else if(k>0)break}return n}
/* Tema zilei: tema cea mai puțin lucrată (sau cu acuratețea cea mai mică), aceeași toată ziua. */
function temaZilei(){const d=today();if(P.tema&&P.tema.d===d&&fById(P.tema.id))return fById(P.tema.id);
  const th=dv().F.filter(f=>f.s==='rez'&&inBookChapter(f.id)&&!kids(f.id).length&&countQDeep(f.id,'q')>=3);if(!th.length)return null;
  const sc=f=>{const r=fProg(f.id);return (r.tried/Math.max(1,r.total))*.6+(r.ans?r.ok/r.ans:1)*.4+(hashS(d+f.id)%100)/2000};
  th.sort((a,b)=>sc(a)-sc(b));P.tema={d,id:th[0].id};save();return th[0]}
function freshIn(folderId,n){const all=M.itemsFor('folder:'+folderId,'q').items;const un=all.filter(it=>{const st=M.statFor(it.quizId+':'+it.q.id);return !st||st.timesCorrect+st.timesWrong===0});const pool=un.length>=n?un:all;const h=today()+folderId;return pool.map(it=>[it,hashS(h+it.q.id)]).sort((a,b)=>a[1]-b[1]).slice(0,n).map(x=>x[0])}
/* Datele Story-urilor pregătite o dată pe zi și cache-uite pe `today()`. */
let DAY_CACHE:any=null;
const dayCache=()=>{const d=today();if(!DAY_CACHE||DAY_CACHE.d!==d)DAY_CACHE={d};return DAY_CACHE};
function factsOfDay(){const c=dayCache();if(c.facts)return c.facts;const d=c.d;
  const th=dv().F.filter(f=>f.s==='rez'&&inBookChapter(f.id)&&!kids(f.id).length&&countQDeep(f.id,'q')>0).map(f=>[f,hashS(d+'f'+f.id)]).sort((a,b)=>a[1]-b[1]).map(x=>x[0]);const list=[];
  for(const f of th){if(list.length>=3)break;for(const it of freshIn(f.id,5)){const e=parseExplanation(it.q.explanation);const ok=Object.values(e.rows).filter(r=>!r.ok).map(r=>r.parsed.structured?(r.parsed.fix||r.parsed.why):r.parsed.plain).filter(txt=>txt.length>=25&&txt.length<=240);if(!ok.length)continue;const pick=ok[hashS(d+it.q.id)%ok.length];const quip=STORY_PEARL_QUIPS[hashS(d+'pq'+it.q.id)%STORY_PEARL_QUIPS.length];list.push({t:pick.charAt(0).toUpperCase()+pick.slice(1),quip,src:e.src,theme:f.n,f:f.id});break}}
  return (c.facts=list)}
function roastOfDay(){const c=dayCache();if(c.roast)return c.roast;const d=c.d;
  const weak=dv().O.weak.slice(0,12);
  const out:any[]=[];
  if(weak.length){
    const picked=weak.map(w=>[w,hashS(d+'rw'+w.key)]).sort((a,b)=>b[0].wrong-a[0].wrong||a[1]-b[1]).slice(0,4).map(x=>x[0]);
    const its=M.itemsByKeys(picked.map(w=>w.key));
    its.forEach((it,idx)=>{const w=picked[idx];const e=parseExplanation(it.q.explanation);const cor=M.correctIdx(it.q);
      const fixRow=cor.map(ci=>e.rows[ci]).find(r=>r&&(r.parsed.fix||r.parsed.why||r.parsed.plain))||Object.values(e.rows).find((r:any)=>r&&(r.parsed.fix||r.parsed.why||r.parsed.plain));
      const fix=fixRow?(fixRow.parsed.fix||fixRow.parsed.why||fixRow.parsed.plain):(e.rest&&e.rest[0])||'';
      const hook=roastForMistake({id:it.q.id,qText:it.q.text,setTitle:it.setTitle,wrongCount:w.wrong});
      out.push({hook,q:it.q.text,fix,theme:chapOf(it.quizId),src:e.src,fromWeak:true,wrong:w.wrong,quizId:it.quizId,qid:it.q.id,f:dv().Q.find(x=>x.id===it.quizId)?.f||''});
    });
  }
  if(out.length<3){
    const th=dv().F.filter(f=>f.s==='rez'&&inBookChapter(f.id)&&!kids(f.id).length&&countQDeep(f.id,'q')>0).map(f=>[f,hashS(d+'rt'+f.id)]).sort((a,b)=>a[1]-b[1]).map(x=>x[0]);
    for(const f of th){if(out.length>=3)break;const it=freshIn(f.id,3)[0];if(!it)continue;const e=parseExplanation(it.q.explanation);const cor=M.correctIdx(it.q);
      const fixRow=cor.map(ci=>e.rows[ci]).find(r=>r&&(r.parsed.fix||r.parsed.why||r.parsed.plain))||Object.values(e.rows).find((r:any)=>r&&(r.parsed.fix||r.parsed.why||r.parsed.plain));
      const fix=fixRow?(fixRow.parsed.fix||fixRow.parsed.why||fixRow.parsed.plain):(e.rest&&e.rest[0])||'';
      const hook=STORY_ROAST_HOOKS[hashS(d+'rh'+it.q.id)%STORY_ROAST_HOOKS.length];
      out.push({hook,q:it.q.text,fix,theme:f.n,src:e.src,fromWeak:false,wrong:0,quizId:it.quizId,qid:it.q.id,f:f.id});
    }
  }
  return (c.roast=out)}
function tfOfDay(){const c=dayCache();if(c.tf)return c.tf;const d=c.d;
  const th=dv().F.filter(f=>f.s==='rez'&&inBookChapter(f.id)&&!kids(f.id).length&&countQDeep(f.id,'q')>0).map(f=>[f,hashS(d+'tf'+f.id)]).sort((a,b)=>a[1]-b[1]).map(x=>x[0]);
  const list:any[]=[];
  for(const f of th){if(list.length>=3)break;
    for(const it of freshIn(f.id,6)){const e=parseExplanation(it.q.explanation);
      const cand=Object.values(e.rows).map(r=>({ok:r.ok,why:r.parsed.structured?(r.parsed.fix||r.parsed.why):r.parsed.plain,opt:it.q.options[r.idx]?.text||''})).filter(x=>x.opt.length>=22&&x.opt.length<=150&&x.why.length>=16);
      if(!cand.length)continue;
      const pick=cand[hashS(d+it.q.id)%cand.length];
      list.push({id:'tf:'+d+':'+it.q.id,stmt:pick.opt,isTrue:!!pick.ok,why:pick.why,theme:f.n,src:e.src,f:f.id});break;
    }
  }
  return (c.tf=list)}
function betOfDay(){const c=dayCache();if(c.bet!==undefined)return c.bet;const d=c.d;
  const th=dv().F.filter(f=>f.s==='rez'&&inBookChapter(f.id)&&!kids(f.id).length&&countQDeep(f.id,'q')>=2).map(f=>[f,hashS(d+'bt'+f.id)]).sort((a,b)=>a[1]-b[1]).map(x=>x[0]);
  for(const f of th){const cm=freshIn(f.id,10).find(it=>M.isMulti(it.q));if(cm)return (c.bet={it:cm,theme:f.n,f:f.id})}
  return (c.bet=null)}
function horoscopOfDay(){const c=dayCache();if(c.horo)return c.horo;return (c.horo=STORY_HOROSCOPE[hashS(c.d+'horo')%STORY_HOROSCOPE.length])}
function scuzeOfDay(){const c=dayCache();if(c.scuze)return c.scuze;const h=hashS(c.d+'scz');return (c.scuze=[0,1,2].map(i=>STORY_EXCUSES[(h+i*5)%STORY_EXCUSES.length]))}
function diagOfDay(){const c=dayCache();if(c.diag)return c.diag;const O=dv().O;const hr=new Date().getHours();
  const dx=O.weak.length>=15?'Sindrom acut de amânare a Caietului de erori':O.streak===0?'Hipotonie de serie (0 zile active)':O.accuracy!=null&&O.accuracy<60?'Intoxicație severă cu variante-capcană':O.doneToday>=P.goal?'Hiperperformanță compensatorie':'Ritm sinusal stabil pe Rezidențiat';
  const pills=[`Serie: ${plural(O.streak,'zi','zile')}`,O.accuracy!=null?`Acuratețe: ${O.accuracy}%`:'Start nou',`${O.weak.length} erori active`];
  const rx=[O.weak.length?`Înghite ${Math.min(10,O.weak.length)} greșeli din Caietul de erori înainte de culcare.`:'Menține profilaxia cu 15 grile noi.',hr<12?'Doza de dimineață: 1 planșă în modul Tocește.':'Seara: recapitulare 10 carduri scadente.',`Ținta zilnică: ${O.doneToday}/${P.goal} completate azi.`];
  return (c.diag={dx,pills,rx,cta:O.weak.length?'Aplică tratamentul':'Începe doza'})}
function isSeen(k){return P.stSeen&&P.stSeen.d===today()&&P.stSeen.k[k]}
function markSeen(k){if(!P.stSeen||P.stSeen.d!==today())P.stSeen={d:today(),k:{}};if(!P.stSeen.k[k]){P.stSeen.k[k]=1;save()}}

/* Grilă jucată chiar în story: CS = un atingere, CM = bifezi și „Verifică”. Răspunsul contează ca oricare altul. */
S.sqs={};S.sqItems={};S.sff={};S.stTf={};S.stRev=0;
function sqHTML(it,key,tag){S.sqItems[key]=it;const st=S.sqs[key]||(S.sqs[key]={sel:[],done:false,ok:false});const q=it.q,cor=M.correctIdx(q),multi=M.isMulti(q);
  const cls=i=>{if(!st.done)return st.sel.includes(i)?'sel':'';const c=cor.includes(i),x=st.sel.includes(i);return c&&x?'right':!c&&x?'wrong':c?'miss':''};const e=parseExplanation(q.explanation);
  const wi=st.sel.filter(i=>!cor.includes(i)).find(i=>e.rows[i]&&e.rows[i].rawText);
  let whyHTML='';
  if(wi!=null){const p=e.rows[wi].parsed;if(p.structured){const hk=p.hook&&p.hook.length<=85?`<div style="margin-top:4px;font-style:italic;opacity:.92">${esc(p.hook)}</div>`:'';const wTxt=p.why?`De ce nu ${LET[wi]}: ${p.why}`:'';const fTxt=p.fix?`Corect: ${p.fix}`:'';whyHTML=`${hk}${wTxt?`<div style="margin-top:4px">${esc(cut(wTxt,150))}</div>`:''}${fTxt?`<div style="margin-top:3px;opacity:.92">${esc(cut(fTxt,140))}</div>`:''}`}else{whyHTML=`<div style="margin-top:4px">${esc(cut(`De ce nu ${LET[wi]}: `+p.plain,200))}</div>`}}
  const react=st.done?(st.ok?TOT_BINE[hashS(q.id)%TOT_BINE.length]:roastForMistake({id:q.id,qText:q.text,setTitle:it.setTitle,sel:st.sel,cor,isMulti:multi,isPartial:st.sel.some(x=>cor.includes(x))})):'';
  return `<div class="sq ${st.done?(st.ok?'sq-ok':'sq-bad'):''}">${tag?`<span class="story-pill" style="align-self:flex-start">${tag}</span>`:''}<div class="sq-q">${esc(cut(q.text,210))}</div><div class="xs" style="opacity:.75;font-weight:600">${multi?'CM · bifează 2–4 variante':'CS · o singură variantă'}</div>
  <div class="sq-opts">${q.options.map((o,i)=>`<button class="sq-o ${cls(i)}" data-act="sqOpt" data-v="${i}" data-p="${esc(key)}" ${st.done?'disabled':''}><b>${LET[i]}</b><span>${esc(cut(o.text,120))}</span></button>`).join('')}</div>
  ${!st.done&&multi?`<button class="btn story-cta sq-go" data-act="sqCheck" data-p="${esc(key)}" ${st.sel.length?'':'disabled'}>${ic('check',15)}Verifică</button>`:''}
  ${st.done?`<div class="st-react"><span class="st-r-ava">SX</span><div class="st-r-bub">${esc(react)}</div></div><div class="glassw sq-ex"><b>${st.ok?'Corect! ':'Corect: '+cor.map(i=>LET[i]).join(', ')}</b>${whyHTML}${e.src?`<div class="sq-src">${ic('book',12)}${esc(e.src)}</div>`:''}<div class="xs" style="opacity:.7;margin-top:6px">Atinge dreapta pentru mai departe</div></div>`:''}</div>`}
function sqAnswer(key){const st=S.sqs[key],it=S.sqItems[key];if(!st||!it||st.done)return;const ev=M.judgeQuestion(it.q,st.sel);st.done=true;st.ok=ev==='correct';M.recordQuizAnswer(it,st.ok);R.markDone(it.quizId,it.q.id);buzz(st.ok);S.stRev++;S.stNoAnim=true;render()}
const storyTop=(icn,eyebrow)=>`<div class="story-badge">${ic(icn,24)}</div><div class="eyebrow" style="color:rgba(255,255,255,.8)">${eyebrow}</div>`;

/* Fișa unei greșeli în Lecția zilei. */
function lessonCard(it,k,n){const q=it.q,cor=M.correctIdx(q),key=it.quizId+':'+q.id,ch=M.lastChoice(it.quizId,q),e=parseExplanation(q.explanation),st=M.statFor(key);
  const wrong=ch.filter(i=>!cor.includes(i));const tip=st&&st.errorType&&ERR_TIP[st.errorType];
  const keep=cor.slice(0,4).map(i=>{const rt=e.rows[i]&&(e.rows[i].parsed.fix||e.rows[i].parsed.plain||e.rows[i].rawText);return `<div class="ls-li"><b>${LET[i]}</b><span>${esc(cut(q.options[i].text,cor.length>2?90:130))}${rt?' — '+esc(cut(rt,80)):''}</span></div>`}).join('');
  const wr=wrong.length&&e.rows[wrong[0]]?e.rows[wrong[0]]:null;
  const wrWhy=wr?(wr.parsed.why||wr.parsed.plain):'';
  const wrFix=wr&&wr.parsed.structured?wr.parsed.fix:'';
  return `<div class="eyebrow" style="color:rgba(255,255,255,.8)">Fișa ${k} din ${n} · ${esc(cut(chapOf(it.quizId),28))}</div><div class="ls-q">${esc(cut(q.text,150))}</div>
  <div class="ls-vs"><div class="ls-b bad"><span>Tu ai ales</span><b>${ch.length?ch.map(i=>LET[i]).join(', '):'—'}</b></div><div class="ls-arrow">${ic('right',16)}</div><div class="ls-b ok"><span>Corect</span><b>${cor.map(i=>LET[i]).join(', ')}</b></div></div>
  <div class="glassw ls-keep"><div class="ls-h">${ic('bulb',14)}De ținut minte</div>${keep}</div>
  ${wrWhy?`<div class="ls-why"><b>De ce nu ${LET[wrong[0]]}:</b> ${esc(cut(wrWhy,140))}${wrFix?`<div style="margin-top:4px"><b>Cum e corect:</b> ${esc(cut(wrFix,150))}</div>`:''}</div>`:''}
  ${tip?`<div class="ls-tip">${ic('spark',13)}${tip}</div>`:''}${e.src?`<div class="sq-src">${ic('book',12)}${esc(e.src)}</div>`:''}`}

const STORY_DEFS=[
 {k:'lectie',l:'Lecția zilei',i:'bookopen',gold:true,bg:'linear-gradient(155deg,#78350f 0%,#92400e 50%,#b45309 100%)',ok:()=>dv().Q.length>0,slides:()=>{const L=lesson();
   if(!L.length){const t=temaZilei();return [{h:()=>`${storyTop('bookopen','Lecția zilei')}<div style="font-size:28px;font-weight:800;letter-spacing:-.9px;line-height:1.15">Nicio greșeală recentă</div><div class="glassw">Asta înseamnă că lucrezi curat. Lecția de azi se construiește din grilele pe care le greșești, așa că o tură din tema zilei o hrănește.</div>${t?`<button class="btn story-cta" style="color:#b45309" data-act="startQuiz" data-v="folder:${t.id}">${ic('play',15)}Tema zilei: ${esc(cut(t.n,26))}</button>`:''}`}]}
   const chs=[...new Set(L.map(it=>chapOf(it.quizId)))];
   return [...L.map((it,i)=>({h:()=>lessonCard(it,i+1,L.length),hold:true})),{h:()=>{const n=lessonStreak();return `${storyTop('trophy','Lecția zilei · gata')}<div style="font-size:27px;font-weight:800;letter-spacing:-.8px;line-height:1.18">Azi recapitulezi ${plural(L.length,'idee','idei')} din ${esc(chs.slice(0,2).join(' și '))}${chs.length>2?' și altele':''}</div><div class="story-pills"><span class="story-pill">${ic('flame',12)} ${plural(n,'zi','zile')} de lecții la rând</span></div><div class="glassw">Le fixezi cel mai bine dacă le încerci acum din nou, fără să te uiți la răspuns.</div><button class="btn story-cta" style="color:#b45309" data-act="lessonTest">${ic('play',15)}Testează-mă</button>`},on:()=>{P.lessonDays=(P.lessonDays||[]).filter(x=>x!==today()).concat([today()]).slice(-400);save()}}]}},
 {k:'gres',l:'Greșeli',i:'refresh',bg:'linear-gradient(155deg,#9f1239 0%,#e11d48 52%,#c2410c 100%)',ok:()=>dayErr().left.length>0,slides:()=>{const its=M.itemsByKeys(dayErr().left).slice(0,5);const keys=its.map(it=>'g:'+it.quizId+':'+it.q.id);
   return [...its.map((it,i)=>({quiz:true,h:()=>sqHTML(it,keys[i],`Revanșa ${i+1} din ${its.length}`)})),{h:()=>{const done=keys.filter(k=>S.sqs[k]&&S.sqs[k].done),ok=done.filter(k=>S.sqs[k].ok).length;const left=dayErr().left.length;return `${storyTop('check','Greșelile zilei')}<div class="big">${ok}/${done.length||its.length}</div><div style="font-size:21px;font-weight:800;letter-spacing:-.5px">${done.length?ok===done.length?'Toate recuperate. Bravo!':ok?'recuperate acum — bravo!':'Le reluăm, sunt grele':'încă de încercat'}</div><div class="glassw">${left?`Mai ai ${plural(left,'grilă','grile')} în Greșelile zilei. O grilă iese din Caietul de erori după două răspunsuri corecte la rând.`:'Caietul de azi e curat. Ne vedem mâine.'}</div>${left?`<button class="btn story-cta" style="color:#be123c" data-act="errday">${ic('play',15)}Greșelile zilei (${left})</button>`:''}`}}]}},
 {k:'ieri',l:'Ieri',i:'check',bg:STORIES[0].bg,ok:()=>dv().O.quizAnswers+dv().O.cardReviews>0,slides:()=>[{h:STORIES[0].h}]},
 {k:'examen',l:'Examen',i:'cal',bg:'linear-gradient(155deg,#881337 0%,#be123c 50%,#7c3aed 100%)',ok:()=>{const n=examDays();return n!=null&&n>=0},slides:()=>[{h:()=>{const n=examDays(),u=M.rezUntried(),O=dv().O;const need=n>0?Math.ceil(u.untried/n):u.untried;const pace=O.weekAvg;const good=pace>=need;
   return `${storyTop('cal',examDateLbl())}<div class="big st-pop">${n}</div><div style="font-size:21px;font-weight:800;letter-spacing:-.5px">${n===0?'Azi e examenul. Succes!':n===1?'zi până la examen':'zile până la examen'}</div><div class="story-pills"><span class="story-pill">${plural(u.untried,'grilă nefăcută','grile nefăcute')}</span><span class="story-pill">Ritm: ${pace}/zi</span></div><div class="glassw">${n>0?`Ca să termini banca îți trebuie <b>~${need} pe zi</b>. ${good?'Ritmul tău de săptămâna asta ajunge: ești pe drum.':'Mai accelerează puțin: câteva grile în plus pe zi fac diferența.'}`:'Respiră adânc, citește atent fiecare variantă. Ai muncit pentru ziua asta.'}</div>`}}]},
 {k:'tema',l:'Tema zilei',i:'target',bg:'linear-gradient(155deg,#064e3b 0%,#0f766e 50%,#0369a1 100%)',ok:()=>!!temaZilei(),slides:()=>{const t=temaZilei();const its=freshIn(t.id,3);const r=fProg(t.id);
   return [{h:()=>`<div class="story-badge">${fGlyph(t,24)}</div><div class="eyebrow" style="color:rgba(255,255,255,.8)">Tema zilei · ${esc(cut(chapOf(M.itemsFor('folder:'+t.id,'q').items[0]?.quizId||''),30))}</div><div style="font-size:27px;font-weight:800;letter-spacing:-.8px;line-height:1.15">${esc(t.n)}</div><div class="story-pills"><span class="story-pill">${plural(r.total,'grilă','grile')}</span><span class="story-pill">${r.tried?`${Math.max(1,Math.round(r.tried/r.total*100))}% făcut`:'neîncepută'}</span></div><div class="glassw">Trei grile rapide, chiar aici. Atinge dreapta și începem.</div>`},
     ...its.map((it,i)=>({quiz:true,h:()=>sqHTML(it,'t:'+it.quizId+':'+it.q.id,`Grila ${i+1} din ${its.length}`)})),
     {h:()=>{const ks=its.map(it=>'t:'+it.quizId+':'+it.q.id);const ok=ks.filter(k=>S.sqs[k]&&S.sqs[k].ok).length;const pool=ok===its.length?STORY_VERDICTS.perfect:ok>=2?STORY_VERDICTS.mid:ok===1?STORY_VERDICTS.low:STORY_VERDICTS.zero;const vMsg=pool[hashS(today()+t.id)%pool.length];return `${storyTop('target','Tema zilei')}<div class="big">${ok}/${its.length}</div><div style="font-size:21px;font-weight:800;letter-spacing:-.5px">${ok===its.length?'Impecabil!':ok?'Bun început':'Tema are nevoie de tine'}</div><div class="st-react"><span class="st-r-ava">SX</span><div class="st-r-bub">${esc(vMsg)}</div></div><div class="glassw" style="margin-top:10px">Continuă cu tot setul din ${esc(cut(t.n,40))}; punctajul și nota le vezi la final.</div><button class="btn story-cta" style="color:#0f766e" data-act="startQuiz" data-v="folder:${t.id}">${ic('play',15)}Fă tot setul</button>`}}]}},
 {k:'stiai',l:'Știai că?',i:'bulb',bg:'linear-gradient(155deg,#1e3a8a 0%,#4f46e5 50%,#0ea5e9 100%)',ok:()=>factsOfDay().length>0,slides:()=>factsOfDay().map((f,i,a)=>({h:()=>`${storyTop('bulb',`Știai că? · ${i+1} din ${a.length}`)}<div class="st-fact">${esc(f.t)}</div><div class="st-anchor"><b>De reținut cu SX</b>${esc(f.quip)}</div><div class="story-pills"><span class="story-pill">${esc(cut(f.theme,34))}</span>${f.src?`<span class="story-pill">${ic('book',12)} ${esc(cut(f.src,30))}</span>`:''}</div>${i===a.length-1?`<button class="btn story-cta" style="color:#3730a3" data-act="startQuiz" data-v="folder:${f.f}">${ic('play',15)}Grile din tema asta</button>`:''}`}))},
 {k:'roast',l:'Roast SX',i:'flame',bg:'linear-gradient(155deg,#701a75 0%,#be123c 52%,#ea580c 100%)',ok:()=>roastOfDay().length>0,slides:()=>roastOfDay().map((r,i,a)=>({hold:true,h:()=>{const pl=PL.qLink(r.quizId,r.qid,false);return `${storyTop('flame',`Roast-ul zilei · ${i+1} din ${a.length}`)}<div class="st-roast"><span class="st-r-ava">SX</span><div class="st-r-bub">${esc(r.hook)}</div></div><div class="glassw" style="margin-top:12px"><div class="xs" style="opacity:.75;font-weight:700;text-transform:uppercase;letter-spacing:.05em">${r.fromWeak?`Unde ai călcat strâmb${r.wrong>1?` (${r.wrong}×)`:''}`:'Capcana pe care o pregătește comisia'}</div><div style="margin-top:4px;font-weight:600;line-height:1.35">${esc(cut(r.q,135))}</div>${r.fix?`<div class="st-anchor"><b>Ancoră de memorie</b>${esc(cut(r.fix,170))}</div>`:''}</div>${pl?`<div style="margin-top:8px">${pl}</div>`:''}<div class="story-pills"><span class="story-pill">${esc(cut(r.theme,32))}</span>${r.src?`<span class="story-pill">${ic('book',12)} ${esc(cut(r.src,26))}</span>`:''}</div>${i===a.length-1?(r.fromWeak?`<button class="btn story-cta" style="color:#be123c" data-act="errday">${ic('refresh',15)}Ia-ți revanșa</button>`:`<button class="btn story-cta" style="color:#be123c" data-act="startQuiz" data-v="folder:${r.f}">${ic('play',15)}Încearcă tema</button>`):''}`}}))},
 {k:'tf',l:'Adevărat?',i:'spark',bg:'linear-gradient(155deg,#0f766e 0%,#2563eb 52%,#7c3aed 100%)',ok:()=>tfOfDay().length>0,slides:()=>tfOfDay().map((x,i,a)=>({quiz:true,h:()=>{const st=S.stTf[x.id];const done=!!st;const ok=done&&st.pick===x.isTrue;const quip=done?(ok?STORY_TF_QUIPS.ok[hashS(x.id+'ok')%STORY_TF_QUIPS.ok.length]:STORY_TF_QUIPS.bad[hashS(x.id+'bad')%STORY_TF_QUIPS.bad.length]):'';
   return `${storyTop('spark',`Adevărat sau Capcană? · ${i+1} din ${a.length}`)}<div class="st-tf-stmt">${esc(cut(x.stmt,165))}</div><div class="st-tf-grid"><button class="st-tf-btn ${done?(x.isTrue?'right':st.pick===true?'wrong':'dim'):''}" data-act="stTf" data-v="1" data-p="${esc(x.id)}" ${done?'disabled':''}>${ic('check',16)}Adevărat</button><button class="st-tf-btn ${done?(!x.isTrue?'right':st.pick===false?'wrong':'dim'):''}" data-act="stTf" data-v="0" data-p="${esc(x.id)}" ${done?'disabled':''}>${ic('x',16)}Capcană</button></div>${done?`<div class="st-tf-quip"><b>${ok?'Corect!':'Capcană!'}</b> ${esc(quip)}<div style="margin-top:6px;opacity:.9;font-weight:500">${esc(cut(x.why,155))}</div></div>`:`<div class="story-pills"><span class="story-pill">${esc(cut(x.theme,34))}</span></div>`}`}}))},
 {k:'horoscop',l:'Horoscop',i:'moon',bg:'linear-gradient(155deg,#1e1b4b 0%,#581c87 52%,#be185d 100%)',ok:()=>dv().Q.length>0,slides:()=>{const e=horoscopOfDay();return [{h:()=>`${storyTop('moon',`Horoscop medical · ${dateLabel()}`)}<div class="st-rx-dx">${esc(e.sign)}</div><div class="story-pills"><span class="story-pill">☕ ${esc(e.coffee)}</span><span class="story-pill">CM norocos: ${esc(e.cm)}</span></div><div class="glassw"><div style="font-weight:600;line-height:1.42">${esc(e.msg)}</div><div style="margin-top:10px;padding-top:9px;border-top:1px solid rgba(255,255,255,.18);font-size:13px;opacity:.92"><b>Sfatul astrelor:</b> ${esc(e.tip)}</div></div><button class="btn story-cta" style="color:#581c87" data-act="storyDaily">${ic('play',15)}Începe sesiunea</button>`}]}},
 {k:'scuze',l:'Scuze SX',i:'bulb',bg:'linear-gradient(155deg,#18181b 0%,#9f1239 55%,#d97706 100%)',ok:()=>dv().Q.length>0,slides:()=>scuzeOfDay().map((e,i,a)=>({h:()=>`${storyTop('bulb',`Scuza #${i+1} demontată`)}<div class="glassw" style="margin-bottom:2px"><div class="xs" style="opacity:.75;font-weight:700;text-transform:uppercase;letter-spacing:.05em">Ce îți spui tu</div><div style="margin-top:4px;font-size:17px;font-weight:700;line-height:1.3">${esc(e.ex)}</div></div><div class="st-roast"><span class="st-r-ava">SX</span><div class="st-r-bub">${esc(e.reply)}</div></div><div class="story-pills"><span class="story-pill">${esc(cut(e.rx,48))}</span></div>${i===a.length-1?`<button class="btn story-cta" style="color:#9f1239" data-act="storyDaily">${ic('play',15)}Gata cu scuzele, încep</button>`:''}`}))},
 {k:'diag',l:'Consult SX',i:'steth',bg:'linear-gradient(155deg,#0f172a 0%,#312e81 52%,#be123c 100%)',ok:()=>dv().Q.length>0,slides:()=>{const e=diagOfDay();return [{h:()=>`${storyTop('steth','Fișă de consult · StudyX')}<div class="st-rx-dx">${esc(e.dx)}</div><div class="story-pills">${e.pills.map(p=>`<span class="story-pill">${esc(p)}</span>`).join('')}</div><div class="glassw"><div class="xs" style="opacity:.75;font-weight:700;text-transform:uppercase;letter-spacing:.05em;margin-bottom:6px">Rețetă compensată 100%</div>${e.rx.map((r,i)=>`<div style="display:flex;align-items:flex-start;gap:8px;${i?'margin-top:7px':''}"><span class="story-step">${i+1}</span><span style="line-height:1.35">${esc(r)}</span></div>`).join('')}</div><button class="btn story-cta" style="color:#312e81" data-act="storyDaily">${ic('play',15)}${esc(e.cta)}</button>`}]}},
 {k:'pariu',l:'Pariul',i:'spark',bg:'linear-gradient(155deg,#4c1d95 0%,#9d174d 52%,#d97706 100%)',ok:()=>!!betOfDay(),slides:()=>{const e=betOfDay();return [{h:()=>`${storyTop('spark','Pariul comisiei')}<div style="font-size:25px;font-weight:800;letter-spacing:-.7px;line-height:1.18">Comisia pariază 5 puncte că pici în capcana asta.</div><div class="story-pills"><span class="story-pill">${esc(cut(e.theme,34))}</span><span class="story-pill">CM · 2–4 corecte</span></div><div class="glassw">E o singură grilă, aleasă pe sprânceană din bancă. Atinge dreapta și dovedește-le contrariul.</div>`},{quiz:true,h:()=>sqHTML(e.it,'p:'+today()+':'+e.it.q.id,'Pariul comisiei · 5 puncte')}]}},
 {k:'gres1',l:'Capcane',i:'alert',bg:STORIES[2].bg,ok:()=>dv().O.weak.length>0,slides:()=>{const w=dv().O.weak[0];const it=M.itemsByKeys([w.key])[0];return it?[{quiz:true,h:()=>sqHTML(it,'c:'+w.key,`Capcana zilei · greșită de ${w.wrong===1?'o dată':w.wrong+' ori'}`)}]:[{h:STORIES[2].h}]}},
 {k:'sapt',l:'Săptămâna',i:'chart',bg:STORIES[1].bg,ok:()=>dv().O.weekTotal>0,slides:()=>[{h:STORIES[1].h}]},
 {k:'record',l:'Record',i:'trophy',bg:'linear-gradient(155deg,#713f12 0%,#92400e 45%,#9d174d 100%)',ok:()=>dv().O.quizAnswers>0,slides:()=>[{h:()=>{const O=dv().O;const best=P.simHist.length?P.simHist.reduce((a,h)=>h.grade>a.grade?h:a):null;const got=ACH.filter(achDone);
   return `<div class="st-spark" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>${storyTop('trophy','Recordurile tale')}<div class="st-rec"><div><b>${best?fmtGrade(best.grade):'—'}</b><span>cea mai bună notă la simulare</span></div><div><b>${O.longest}</b><span>${O.longest===1?'zi':'zile'} — cea mai lungă serie</span></div><div><b>${O.accuracy!=null?O.accuracy+'%':'—'}</b><span>acuratețe totală</span></div><div><b>${O.quizAnswers.toLocaleString('ro-RO')}</b><span>grile rezolvate</span></div></div><div class="glassw">${got.length?`${plural(got.length,'insignă obținută','insigne obținute')}: ${got.slice(-3).map(a=>esc(a.n)).join(', ')}.`:'Prima insignă e la 100 de grile. Ești pe drum.'}</div>`}}]},
 {k:'flash',l:'Flash',i:'cards',bg:'linear-gradient(155deg,#831843 0%,#be185d 50%,#b45309 100%)',ok:()=>dv().O.dueCards>0,slides:()=>M.itemsFor('due','c').items.slice(0,5).map((it,i,a)=>({hold:true,h:()=>{const k='f:'+it.quizId+':'+it.q.id;const fl=!!S.sff[k];return `<div class="eyebrow" style="color:rgba(255,255,255,.8)">Card ${i+1} din ${a.length} · ${esc(cut(it.setTitle,28))}</div><button class="st-card ${fl?'flip':''}" data-act="sfFlip" data-p="${esc(k)}" aria-label="Întoarce cardul"><span class="st-face f">${esc(cut(it.q.text,160))}<small>Atinge ca să vezi răspunsul</small></span><span class="st-face b">${esc(cut(M.cardBack(it.q),220))}</span></button>${i===a.length-1?`<button class="btn story-cta" style="color:#be185d" data-act="storyCards">${ic('play',15)}Repetă toate cardurile scadente</button>`:''}`}}))},
 {k:'azi',l:'Azi',i:'spark',bg:STORIES[3].bg,ok:()=>dv().Q.length>0,slides:()=>[{h:()=>{const O=dv().O,n=examDays(),t=temaZilei(),E=dayErr();const opener=STORY_DAILY_OPENERS[hashS(today()+'open')%STORY_DAILY_OPENERS.length];const rows=[n!=null&&n>=0?`${n===0?'Azi e examenul':`Examen în ${plural(n,'zi','zile')}`}`:'',`Ținta: ${O.doneToday} din ${P.goal} azi`,E.left.length?`${plural(E.left.length,'greșeală','greșeli')} de recuperat`:'',t?`Tema zilei: ${esc(cut(t.n,32))}`:'',O.dueCards?plural(O.dueCards,'card scadent','carduri scadente'):''].filter(Boolean);
   return `${storyTop('spark','Planul pentru azi')}<div style="font-size:27px;font-weight:800;letter-spacing:-.9px;line-height:1.15">Ce ai pregătit azi</div><div class="st-roast" style="margin-top:6px"><span class="st-r-ava">SX</span><div class="st-r-bub" style="font-size:14px;padding:10px 13px">${esc(opener)}</div></div><div class="glassw">${rows.map((r,i)=>`<div style="display:flex;align-items:center;gap:8px;${i?'margin-top:7px':''}"><span class="story-step">${i+1}</span><span>${r}</span></div>`).join('')}</div><button class="btn story-cta" style="color:#4338ca" data-act="storyDaily">${ic('play',15)}Începe</button>`}}]}
];
let SL=[];
const visStories=()=>STORY_DEFS.filter(x=>{try{return x.ok()}catch(e){console.warn('story',x.k,e);return false}}).sort((a,b)=>(isSeen(a.k)?1:0)-(isSeen(b.k)?1:0));
function dailyCards(){if(!dv().Q.length)return '';const L=lesson(),E=dayErr();const lc=L.length,ec=E.left.length;if(!lc&&!ec)return '';
  const a=lc?`<div class="glass press day-card gold" data-act="story" data-v="lectie"><div class="day-ic">${ic('bookopen',18)}</div><div style="min-width:0"><div class="b">Lecția zilei</div><div class="xs mut">${plural(lc,'fișă','fișe')} · ${Math.max(1,Math.round(lc*.7))} min${isSeen('lectie')?' · citită':''}</div></div></div>`:'';
  const b=ec?`<div class="glass press day-card" data-act="errday"><div class="day-ic red">${ic('target',18)}</div><div style="min-width:0"><div class="b">${ec===1?'O greșeală':plural(ec,'greșeală','greșeli')} de recuperat</div><div class="xs mut">~${Math.max(2,Math.round(ec*.6))} min${E.all.length>ec?` · ${E.all.length-ec} recuperate`:''}</div></div></div>`:'';
  return `<div class="${lc&&ec?'grid2':''} day-row">${a}${b}</div>`}

/* Mementoul zilnic: următoarele 7 zile, la ora aleasă, cu mesaje din datele tale. */
function reminderOpts(d,at){const O=dv().O,E=dayErr(),ed=examDays(),t=temaZilei();const o=[];
  if(d<=1&&E.left.length)o.push({title:`Ai ${plural(E.left.length,'grilă','grile')} care vor revanșa 💪`,body:'Greșelile zilei: câteva minute și le pui la punct.',extra:{key:'errday'}});
  if(ed!=null&&ed-d>0){const n=ed-d,u=M.rezUntried();o.push({title:n===1?'Mâine e examenul':`Mai sunt ${plural(n,'zi','zile')} până la examen`,body:u.untried?`Azi ~${Math.ceil(u.untried/n)} grile și ești pe drum.`:'O tură scurtă de recapitulare azi?',extra:{key:'panou'}})}
  if(d===0&&O.streak>0)o.push({title:`Seria ta de ${plural(O.streak,'zi','zile')} te așteaptă 🔥`,body:'Un set scurt și o duci mai departe.',extra:{key:'panou'}});
  if(t)o.push({title:`10 grile din ${cut(t.n,38)}?`,body:'Tema zilei te așteaptă. Atinge și începi direct.',extra:{key:'folder:'+t.id}});
  o.push({title:`Ținta de azi: ${plural(P.goal,'grilă','grile')}`,body:'Pas cu pas, ca un rezident adevărat 🩺',extra:{key:'panou'}});
  if(d===0&&E.left.length)return o[0];
  return o[(hashS(M.dayStr(at))+d)%o.length]}
function reminderList(){if(!P.notifOn)return [];const [hh,mm]=P.notifTime.split(':').map(Number);const out=[];
  for(let d=0;d<7;d++){const at=new Date();at.setDate(at.getDate()+d);at.setHours(hh,mm,0,0);if(at.getTime()<=Date.now()+60000)continue;if(d===0&&dv().O.doneToday>=P.goal)continue;out.push({id:7000+d,at,...reminderOpts(d,at)})}
  return out}
let remT=0;
function refreshReminders(){if(!N.notifSupported)return;clearTimeout(remT);remT=setTimeout(()=>{try{N.scheduleReminders(reminderList())}catch(e){}},900)}
function panou(){
  const {O,Q}=dv();const due=O.dueCards+O.dueQuiz;const p=Math.min(1,O.doneToday/Math.max(1,P.goal));
  const any=O.quizAnswers+O.cardReviews>0||Q.length>0;
  const sum=null;const rq=Q.filter(s=>s.rez&&s.k==='q');const rc=Q.filter(s=>s.rez&&s.k==='c');
  const last=Q.filter(s=>!s.rez&&s.tried).sort((a,b)=>b.at-a.at)[0];
  const lastF=last&&last.f&&last.f!=='rez'?fById(last.f):null;
  const accVal=O.weekAccuracy!=null?O.weekAccuracy:O.accuracy;
  const hero=Q.length?`<div class="glass hero"><div id="panou-ring" data-p="${p}" style="position:relative;display:grid;place-items:center">${ring(p,104,11)}<div style="position:absolute;text-align:center"><div class="num" data-count="${Math.round(p*100)}" data-suf="%">${Math.round(p*100)}%</div><div class="xs mut">din țintă</div></div></div>
    <div class="col" style="gap:3px;min-width:0;flex:1"><div class="eyebrow">Sesiune zilnică</div><div class="h2" style="font-size:20px">${due?plural(due,'element','elemente'):'Ești la zi'}</div><div class="sm mut">${due?`${plural(O.dueCards,'card','carduri')} · ${plural(O.dueQuiz,'grilă','grile')} · ${plural(Math.min(O.weak.length,99),'greșeală','greșeli')}`:`${O.doneToday} din ${P.goal} azi · nimic scadent`}</div>
    <button class="btn" style="margin-top:9px;height:42px" data-act="daily">${ic('play',15)}${due?'Începe':'Exersează un set'}</button></div></div>`
   :`<div class="glass" style="padding:18px"><div class="eyebrow">Primul pas</div><div class="h2" style="font-size:19px;margin-top:4px">Adaugă primul set</div><div class="sm mut" style="margin-top:5px;line-height:1.45">Importă grile sau creează flashcarduri. De aici încolo, Panoul îți arată ce e de repetat.</div><button class="btn" style="width:100%;margin-top:12px" data-act="firstSet">${ic('plus',16)}Adaugă acum</button><div class="xs mut" style="margin-top:10px;text-align:center">Ai StudyX și pe calculator? <span class="link" data-act="sheet" data-v="bk">Importă un backup</span> (opțional)</div></div>`;
  const vsList=any?visStories():[];
  const unseenN=vsList.filter(x=>!isSeen(x.k)).length;
  return `<div class="row sb" style="margin:8px 0 14px"><div><div class="mut sm b">${dateLabel()}</div><h1 class="h1">Bună, ${esc(firstName())}</h1></div><div style="position:relative"><div class="ava press" data-act="open" data-v="setari" role="button" aria-label="Profil și setări" style="${avaStyle()}">${esc(initial())}</div>${S.upd.state==='avail'?'<span class="ndot" style="position:absolute;top:1px;right:1px"></span>':''}</div></div>
  ${vsList.length?`<div class="sto-head"><span class="eyebrow">Story-urile zilei</span>${unseenN?`<span class="sto-head-pill">Azi · ${unseenN} noi</span>`:'<span class="xs mut b">Toate văzute azi</span>'}</div><div class="stories">${vsList.map(x=>`<button class="sto press ${isSeen(x.k)?'seen':''} ${x.gold?'gold':''}" data-act="story" data-v="${x.k}"><span class="rg"><span style="background:${x.bg}">${ic(x.i,21)}</span></span><span class="sto-lbl">${x.l}</span></button>`).join('')}</div>`:''}
  <div class="stack">
   ${examCard()}
   ${dailyCards()}
   ${hero}
   <div class="grid2">
    <div class="glass press" style="padding:14px" data-act="open" data-v="stats"><div class="tile g1">${ic('flame',19)}</div><div class="num" style="margin-top:10px" data-count="${O.streak}" data-unit="zi|zile">${plural(O.streak,'zi','zile')}</div><div class="sm mut">${O.streak?'serie activă':'începe o serie azi'}</div></div>
    <div class="glass press" style="padding:14px" data-act="open" data-v="stats"><div class="tile g2">${ic('target',19)}</div><div class="num" style="margin-top:10px"${accVal!=null?` data-count="${accVal}" data-suf="%"`:''}>${accVal!=null?accVal+'%':'—'}</div><div class="sm mut">${O.weekAccuracy!=null?'acuratețe săpt.':O.accuracy!=null?'acuratețe totală':'fără grile încă'}</div></div>
   </div>
   ${sum?`<div class="glass press" style="padding:14px" data-act="tab" data-v="rez">
    <div class="row sb"><span class="rezbadge">${ic('steth',14)}Rezidențiat</span>${daysTo(sum.exam)!=null?`<span class="pill">${plural(daysTo(sum.exam),'zi','zile')}</span>`:''}</div>
    <div class="row" style="margin:10px 0 11px"><div style="flex:1;min-width:0"><div class="b" style="font-size:15px">${sum.phase<=4?`Trecerea ${sum.phase} din 4`:'Simulări și recapitulare'}</div><div class="sm mut">${sum.today?`Azi: ${esc(sum.today.n)} · ${esc(sum.today.src)}`:`${sum.done} din ${sum.total} topicuri`}</div></div><span class="mut">${ic('right',19)}</span></div>
    <div class="bar"><i style="width:${Math.round(sum.pct||0)}%;background:linear-gradient(90deg,var(--racc),var(--racc2))"></i></div></div>`
   :`<div class="glass press row" style="padding:13px 14px" data-act="tab" data-v="rez"><div class="tile" style="background:linear-gradient(135deg,var(--racc),var(--racc2))">${ic('steth',17)}</div><div style="flex:1;min-width:0"><div class="b">Rezidențiat</div><div class="sm mut">${rq.length||rc.length?`${plural(rq.reduce((a,s)=>a+s.n,0),'grilă','grile')}${rc.length?' · '+plural(rc.reduce((a,s)=>a+s.n,0),'card','carduri'):''}`:'Grilele și cardurile pentru examen, separat de facultate'}</div></div><span class="mut">${ic('right',19)}</span></div>`}
   ${last?`<div class="glass press" style="padding:14px" data-act="${last.k==='c'?'startCards':'startQuiz'}" data-v="${esc(last.id)}">
    <div class="row sb"><div class="eyebrow">Continuă · Facultate</div><span class="crumb">${esc(lastF?cut(pathOf(lastF.id).join(' › '),34):'Fără folder')}</span></div>
    <div class="row" style="margin:10px 0 11px">${lastF?emo(lastF):inboxEm()}<div style="flex:1;min-width:0"><div class="b" style="font-size:15px">${esc(last.t)}</div><div class="sm mut">${last.n} ${last.k==='c'?'carduri':'întrebări'} · ${pct(last.p)} corecte</div></div><span class="mut">${ic('right',19)}</span></div>
    <div class="bar"><i style="width:${Math.round(last.p*100)}%"></i></div></div>`:''}
   <div class="glass" style="padding:14px 14px 10px"><div class="row sb"><div><div class="eyebrow">Săptămâna ta</div><div class="b" style="margin-top:4px">${plural(O.weekTotal,'element','elemente')} <span class="mut sm" style="font-weight:500">· media ${O.weekAvg}/zi</span></div></div></div>
    ${O.weekTotal?`<div class="bars">${O.week.map(w=>{const mx=Math.max(1,...O.week.map(x=>x.v));return `<div class="${w.today?'today':''}"><i style="height:${Math.max(2,Math.round(w.v/mx*58))}px"></i><span>${w.d}</span></div>`}).join('')}</div>`:`<div class="sm mut" style="padding:10px 0 6px">Ce lucrezi apare aici, zi de zi.</div>`}</div>
   <div class="glass press row" style="padding:13px 14px" data-act="open" data-v="erori"><div class="tile g7">${ic('alert',19)}</div><div style="flex:1;min-width:0"><div class="b">Caiet de erori</div><div class="sm mut">${O.weak.length?`${plural(O.weak.length,'întrebare','întrebări')} de recuperat`:'Nicio greșeală de recuperat'}</div></div><span class="mut">${ic('right',19)}</span></div>
  </div>`;
}
function fac(){
  const {F,Q}=dv();
  const q=S.search.trim().toLowerCase();
  const isCards=S.facSeg==='carduri';
  const roots=F.filter(f=>f.s==='fac'&&!f.p);
  const facSets=Q.filter(x=>!x.rez);
  const qSets=facSets.filter(x=>x.k==='q').sort((a,b)=>b.at-a.at);
  const cSets=facSets.filter(x=>x.k==='c').sort((a,b)=>b.at-a.at);
  const nq=qSets.reduce((a,s)=>a+s.n,0),nc=cSets.reduce((a,s)=>a+s.n,0);
  const cTried=cSets.filter(s=>s.tried);
  const cPr=cTried.length?cTried.reduce((a,s)=>a+s.p,0)/cTried.length:0;
  const found=q?facSets.filter(x=>x.k===(isCards?'c':'q')&&x.t.toLowerCase().includes(q)):[];
  const ffound=q?F.filter(f=>f.s==='fac'&&f.n.toLowerCase().includes(q)):[];
  const looseQ=qIn(null,'q').filter(x=>!x.rez);
  const modeBar=`<div class="mode-seg" style="--mi:${isCards?1:0};margin:0 0 14px"><span class="mode-pill"></span><button class="${!isCards?'on':''}" data-act="facSeg" data-v="grile">${ic('list',16)}Grile${nq?`<span class="mode-cnt">${nq}</span>`:''}</button><button class="${isCards?'on':''}" data-act="facSeg" data-v="carduri">${ic('cards',16)}Flashcarduri${nc?`<span class="mode-cnt">${nc}</span>`:''}</button></div>`;
  return `<div class="row sb" style="margin:8px 0 12px"><div><div class="mut sm b">${isCards?'Memorare activă pentru cursuri':'Grile de la cursuri și examene'}</div><h1 class="h1">Facultate</h1></div>${isCards?'':`<button class="round press" data-act="sheet" data-v="add" data-p="" aria-label="Adaugă">${ic('plus',21)}</button>`}</div>
  ${modeBar}
  <label class="glass row" style="padding:0 13px;height:44px;border-radius:var(--rb);gap:9px"><span class="mut">${ic('search',18)}</span><input id="srch" value="${esc(S.search)}" placeholder="${isCards?'Caută foldere și pachete de carduri':'Caută foldere și seturi de grile'}" style="flex:1;min-width:0;border:0;background:transparent;font:500 14.5px var(--font);color:var(--fg);outline:none"></label>
  <div class="${S.segAnim?'seg-enter':''}">${q?`<div class="sec"><div class="h2" style="font-size:16px">Rezultate</div></div><div class="stack">${ffound.map(f=>`<div class="glass press row" style="padding:11px 14px" data-act="open" data-v="folder" data-p="${f.id}" ${isCards?'data-k="c"':''}>${emo(f)}<div style="flex:1;min-width:0"><div class="b">${esc(f.n)}</div><div class="crumb">${esc(pathOf(f.id).join(' › '))}</div></div></div>`).join('')}${found.map(isCards?cardRow:qRow).join('')}${!ffound.length&&!found.length?empty('Nimic găsit','Încearcă alt cuvânt.'):''}</div>`
  :isCards?`<div class="sec"><div class="h2" style="font-size:16px">Folderele mele</div>${nc?`<span class="link" data-act="startCards" data-v="fac">Repetă toate (${nc})</span>`:''}</div>
   ${roots.length?`<div class="grid2">${roots.map(cardTile).join('')}</div>`:empty('Încă nu ai foldere','Folderele de la Grile apar și aici; cardurile vin odată cu actualizările.')}
   ${qIn(null,'c').filter(x=>!x.rez).length?`<div class="glass press row" style="padding:12px 14px;margin-top:11px" data-act="open" data-v="folder" data-p="__none" data-k="c">${inboxEm()}<div style="flex:1"><div class="b">Pachete fără folder</div><div class="sm mut">${plural(qIn(null,'c').filter(x=>!x.rez).length,'pachet','pachete')}</div></div><span class="mut">${ic('right',18)}</span></div>`:''}
`
  :`<div class="sec"><div class="h2" style="font-size:16px">Folderele mele</div>${roots.length?`<span class="link" data-act="open" data-v="tree">Vezi arborele</span>`:''}</div>
   ${roots.length?'':`<div class="sm mut" style="margin:-4px 2px 10px;line-height:1.45">Un folder pe an sau pe materie ține grilele în ordine. Începe cu primul.</div>`}
   <div class="grid2">${roots.map(f=>folderTile(f,'q')).join('')}<button class="dashed press" data-act="newFolder" data-v="fac" data-p="">${ic('folderplus',22)}Folder nou</button></div>
   <div class="sec"><div class="h2" style="font-size:16px">Grile recente</div><span class="link" data-act="igOpen" data-p="">Importă grile</span></div>
   <div class="stack">${qSets.length?qSets.slice(0,5).map(qRow).join(''):empty('Încă nu ai grile','Importă grile din PDF, Word (.docx) sau text direct într-un folder.',`<button class="btn sm" style="margin:12px auto 0" data-act="igOpen" data-p="">${ic('upload',15)}Importă grile</button>`)}</div>
   ${looseQ.length?`<div class="glass press row" style="padding:12px 14px;margin-top:11px" data-act="open" data-v="folder" data-p="__none">${inboxEm()}<div style="flex:1"><div class="b">Grile fără folder</div><div class="sm mut">${plural(looseQ.length,'set','seturi')}</div></div><span class="mut">${ic('right',18)}</span></div>`:''}`}</div>`;
}
function tree(){
  const node=(f,d)=>`<div class="it" style="padding-left:${12+d*18}px" data-act="open" data-v="folder" data-p="${f.id}">${emo(f)}<div class="lbl">${esc(f.n)}</div><span class="val">${countDeep(f.id,'q')}</span></div>`+kids(f.id).map(k=>node(k,d+1)).join('');
  const roots=dv().F.filter(f=>f.s==='fac'&&!f.p);
  return head('Toate folderele','Facultate')+(roots.length?`<div class="glass list">${roots.map(f=>node(f,0)).join('')}</div>`:empty('Niciun folder','Creează primul folder de mai jos.'))+`
  <div class="sm mut" style="margin:12px 4px">Mutarea și redenumirea folderelor se fac din meniul ⋯ al fiecărui folder sau de pe desktop.</div>
  <button class="btn ghost" style="width:100%" data-act="newFolder" data-v="fac" data-p="">${ic('folderplus',18)}Folder nou</button>`;
}
function folder(id,kind){
  if(kind==='c')return cardFolder(id);
  if(id==='__none'){const qs=qIn(null,'q').filter(x=>!x.rez);return head('Grile fără folder','Facultate')+`<div class="stack">${qs.length?qs.map(qRow).join(''):empty('Nimic aici','Seturile de grile importate fără folder apar aici.')}</div><div class="sm mut" style="margin:12px 4px">Poți muta orice set într-un folder din butonul ⋯.</div>`}
  if(id==='rez'){const qs=qIn('rez','q');return head('Grile fără folder','Rezidențiat')+`<div class="stack">${qs.length?qs.map(qRow).join(''):empty('Nimic aici','Seturile de grile puse direct în Rezidențiat apar aici.')}</div>`}
  const f=fById(id);if(!f)return head('Folder','')+empty('Folderul nu mai există','A fost șters sau înlocuit de un backup.');
  const sub=kids(id),qSets=qIn(id,'q'),rez=f.s==='rez';
  const deep=M.folderDeepIds(id);const deepQ=dv().Q.filter(s=>s.f&&deep.has(s.f)&&s.k==='q');
  const hasQ=deepQ.length>0;
  const p=pathOf(id);p.pop();
  const isBook=isBookId(id);
  const lockedSub=inBookChapter(id);
  const qn=countQDeep(id,'q'),sn=countDeep(id,'q');
  const ar=M.archivedSets().filter(x=>x.f===id&&x.k==='q');
  const topRight=lockedSub
    ?`<div class="row" style="gap:8px"><button class="iconbtn glass press" data-act="igOpen" data-p="${id}" aria-label="Adaugă grile">${ic('plus',19)}</button></div>`
    :`<div class="row" style="gap:8px"><button class="iconbtn glass press" data-act="fEdit" data-v="${id}" aria-label="Editează folderul">${ic('dots',19)}</button><button class="iconbtn glass press" data-act="sheet" data-v="add" data-p="${id}" aria-label="Adaugă în folder">${ic('plus',19)}</button></div>`;
  const subBlock=sub.length
    ?`<div class="sec"><div class="h2" style="font-size:16px">${isBook?'Capitole':lockedSub?'Teme':'Subfoldere'}</div></div><div class="grid2">${sub.map(s=>folderTile(s,'q')).join('')}${lockedSub?'':`<button class="dashed press" data-act="newFolder" data-v="${f.s}" data-p="${id}">${ic('folderplus',22)}${isBook?'Capitol nou':'Subfolder'}</button>`}</div>`
    :(lockedSub?'':`<button class="dashed press" style="width:100%;margin-top:14px;flex-direction:row;align-items:center" data-act="newFolder" data-v="${f.s}" data-p="${id}">${ic('folderplus',20)}${isBook?'Adaugă un capitol':'Adaugă un subfolder'}</button>`);
  return head(`<span class="hico" style="--fc:${FCOL[f.c]||FCOL.blue}">${fGlyph(f,18)}</span>${esc(f.n)}`,esc((rez?'Rezidențiat':'Facultate')+(p.length?' › '+p.join(' › '):'')),topRight)+
  `<div class="row" style="gap:7px;flex-wrap:wrap">${sub.length||!lockedSub?`<span class="pill">${plural(sub.length,isBook?'capitol':lockedSub?'temă':'subfolder',isBook?'capitole':lockedSub?'teme':'subfoldere')}</span>`:''}<span class="pill">${plural(sn,'set','seturi')}</span>${qn?`<span class="pill acc">${plural(qn,'grilă','grile')}</span>`:''}${(()=>{const r=fProg(id);return r.tried?`<span class="pill" style="color:${accCol(r)}">${Math.max(1,Math.round(r.tried/r.total*100))}% făcut · ${Math.round(r.ok/Math.max(1,r.ans)*100)}% corect</span>`:''})()}</div>
  ${hasQ?`<div style="margin-top:12px"><button class="btn sm" style="width:100%" data-act="startQuiz" data-v="folder:${id}">${ic('play',14)}Rezolvă grile din tot (${qn})</button></div>`:''}
  ${subBlock}
  ${(qSets.length||!sub.length||ar.length)?`<div class="sec"><div class="h2" style="font-size:16px">Seturi de grile</div><span class="link" data-act="igOpen" data-p="${id}">Adaugă grile</span></div>
  ${ar.length?`<div class="xs mut b" style="margin:0 2px 8px">${plural(ar.length,'set arhivat','seturi arhivate')} (le scoți din arhivă din ⋯)</div><div class="stack" style="margin-bottom:10px;opacity:.7">${ar.map(qRow).join('')}</div>`:''}
  <div class="stack">${qSets.length?qSets.map(qRow).join(''):empty('Niciun set de grile încă','Importă grile din PDF, Word (.docx) sau text direct aici.',`<button class="btn sm" style="margin:12px auto 0" data-act="igOpen" data-p="${id}">${ic('upload',15)}Adaugă grile</button>`)}</div>`:''}`;
}
function rez(){
  const {F,Q}=dv();const rf=F.filter(f=>f.p==='rez');const rs=Q.filter(s=>s.rez);
  const qSets=rs.filter(s=>s.k==='q'),cSets=rs.filter(s=>s.k==='c').sort((a,b)=>b.at-a.at);
  const nq=qSets.reduce((a,s)=>a+s.n,0),nc=cSets.reduce((a,s)=>a+s.n,0);
  const cTried=cSets.filter(s=>s.tried);
  const cPr=cTried.length?cTried.reduce((a,s)=>a+s.p,0)/cTried.length:0;
  const isCards=S.rezSeg==='carduri',isStudy=S.rezSeg==='studiu';
  const dup=M.duplicateCount();const direct=qIn('rez','q');
  const kumar=rf.find(f=>f.id==='rzbf-book-kumar'||/kumar/i.test(f.n));
  const lawrence=rf.find(f=>f.id==='rzbf-book-lawrence'||/lawrence/i.test(f.n));
  const bookIds=new Set([kumar?.id,lawrence?.id].filter(Boolean));
  const customFolders=rf.filter(f=>!bookIds.has(f.id));
  const bookCard=(f,meta,kind='q')=>{
    if(!f)return '';
    if(kind==='c'){const ch=kids(f.id).length,n=countQDeep(f.id,'c'),cp=cProg(f.id);
      return `<div class="book-card press" style="background:${meta.bg};box-shadow:0 16px 32px -16px ${meta.sh}" data-act="open" data-v="folder" data-p="${f.id}" data-k="c"><div class="row sb" style="align-items:flex-start"><div class="book-badge">${meta.icon}</div><span class="book-pill">${esc(meta.sub)}</span></div><div style="margin-top:14px"><div class="book-title">${esc(f.n)}</div><div class="book-meta">${ch?plural(ch,'capitol','capitole')+' · ':''}${n?plural(n,'card','carduri'):'carduri în curând'}</div></div>${cp.total?`<div class="book-bar"><i style="width:${cp.seen?Math.max(3,Math.round(cp.seen/cp.total*100)):0}%"></i></div>${cardLine(cp,'on-dark')}`:''}</div>`}
    const ch=kids(f.id).length,sets=countDeep(f.id,'q'),qn=countQDeep(f.id,'q'),pg=fProg(f.id);
    return `<div class="book-card press" style="background:${meta.bg};box-shadow:0 16px 32px -16px ${meta.sh}" data-act="open" data-v="folder" data-p="${f.id}">
      <div class="row sb" style="align-items:flex-start">
        <div class="book-badge">${meta.icon}</div>
        <span class="book-pill">${esc(meta.sub)}</span>
      </div>
      <div style="margin-top:14px">
        <div class="book-title">${esc(f.n)}</div>
        <div class="book-meta">${sets?`${ch?plural(ch,'capitol','capitole')+' · ':''}${plural(sets,'set','seturi')} · ${plural(qn,'grilă','grile')}`:`${ch?plural(ch,'capitol','capitole')+' · ':''}În pregătire · atinge pentru a adăuga grile`}</div>
      </div>
      ${sets&&pg.total?`<div class="book-bar"><i style="width:${pg.tried?Math.max(3,Math.round(pg.tried/pg.total*100)):0}%"></i></div>${progLine(pg,'on-dark')}`:''}
    </div>`;
  };
  const q=S.rezSearch.trim().toLowerCase();
  const rff=q?F.filter(f=>f.s==='rez'&&f.n.toLowerCase().includes(q)):[];
  const rsf=q?rs.filter(s=>s.k===(isCards?'c':'q')&&s.t.toLowerCase().includes(q)):[];
  const modeBar=`<div class="mode-seg rez-seg three" style="--mi:${isStudy?2:isCards?1:0};margin:0 0 12px"><span class="mode-pill"></span><button class="${!isCards&&!isStudy?'on':''}" data-act="rezSeg" data-v="grile">${ic('list',16)}Grile${nq?`<span class="mode-cnt">${nq}</span>`:''}</button><button class="${isCards?'on':''}" data-act="rezSeg" data-v="carduri">${ic('cards',16)}Carduri${nc?`<span class="mode-cnt">${nc}</span>`:''}</button><button class="${isStudy?'on':''}" data-act="rezSeg" data-v="studiu">${ic('bookopen',16)}Studiu</button></div>`;
  return `<div class="row sb" style="margin:8px 0 10px"><div><div class="rezbadge">${ic('steth',13)}Pregătire pentru examen</div><div class="row" style="gap:8px;align-items:center"><h1 class="h1">Rezidențiat</h1>${examChip()?`<button class="exam-chip press" data-act="sheet" data-v="exam" aria-label="Data examenului">${ic('cal',12)}${examChip()}</button>`:''}</div></div>${isCards||isStudy?'':`<button class="round press" data-act="sheet" data-v="rezAdd" data-p="" aria-label="Adaugă" style="background:linear-gradient(135deg,var(--racc),var(--racc2));box-shadow:0 8px 18px -8px var(--racc)">${ic('plus',21)}</button>`}</div>
  ${modeBar}
  <label class="glass row" style="padding:0 13px;height:44px;border-radius:var(--rb);gap:9px;margin-bottom:14px"><span class="mut">${ic('search',18)}</span><input id="rsrch" value="${esc(S.rezSearch)}" placeholder="${isStudy?'Caută planșe, teme, subiecte (ex. ECG, criterii)':isCards?'Caută capitole, teme, pachete de carduri':'Caută capitole, teme, seturi de grile'}" style="flex:1;min-width:0;border:0;background:transparent;font:500 14.5px var(--font);color:var(--fg);outline:none"></label>
  <div class="${S.segAnim?'seg-enter':''}">${isStudy?(q?PL.searchHTML(q):PL.segHTML()):q?`<div class="sec"><div class="h2" style="font-size:16px">Rezultate</div></div><div class="stack">${rff.map(f=>`<div class="glass press row" style="padding:11px 14px" data-act="open" data-v="folder" data-p="${f.id}" ${isCards?'data-k="c"':''}>${emo(f)}<div style="flex:1;min-width:0"><div class="b">${esc(f.n)}</div><div class="crumb">${esc(pathOf(f.id).join(' › '))}</div></div></div>`).join('')}${rsf.map(isCards?cardRow:qRow).join('')}${!rff.length&&!rsf.length?empty('Nimic găsit','Încearcă alt cuvânt.'):''}</div>`
  :isCards?`<div class="sec" style="margin-top:4px"><div class="h2" style="font-size:16px">Biblioteca de carduri</div>${nc?`<span class="link rez" data-act="startCards" data-v="rez">Repetă toate (${nc})</span>`:`<span class="xs mut b">0 carduri</span>`}</div>
   <div class="stack" style="gap:12px">${bookCard(kumar,{icon:ic('bookopen',24),sub:'Medicină clinică',bg:'linear-gradient(135deg,#2563eb 0%,#4f46e5 55%,#7c3aed 100%)',sh:'rgba(59,130,246,.55)'},'c')}${bookCard(lawrence,{icon:ic('scalpel',24),sub:'Chirurgie generală',bg:'linear-gradient(135deg,#be123c 0%,#c2410c 100%)',sh:'rgba(225,29,72,.5)'},'c')}</div>
   ${customFolders.length||qIn('rez','c').length?`<div class="sec"><div class="h2" style="font-size:16px">Folderele tale</div></div><div class="stack">${customFolders.map(f=>`<div class="glass press row" style="padding:11px 14px" data-act="open" data-v="folder" data-p="${f.id}" data-k="c">${emo(f)}<div style="flex:1;min-width:0"><div class="b">${esc(f.n)}</div><div class="sm mut">${countQDeep(f.id,'c')?plural(countQDeep(f.id,'c'),'card','carduri'):'fără carduri'}</div></div><span class="mut">${ic('right',18)}</span></div>`).join('')}${qIn('rez','c').length?`<div class="glass press row" style="padding:11px 14px" data-act="open" data-v="folder" data-p="rez" data-k="c">${inboxEm()}<div style="flex:1"><div class="b">Pachete fără folder</div><div class="sm mut">${plural(qIn('rez','c').length,'pachet','pachete')}</div></div><span class="mut">${ic('right',18)}</span></div>`:''}</div>`:''}
`
  :`<div class="sec" style="margin-top:4px"><div class="h2" style="font-size:16px">Biblioteca de grile</div><span class="xs mut b">${plural(nq,'grilă','grile')}</span></div>
  <div class="stack" style="gap:12px">
    ${bookCard(kumar,{icon:ic('bookopen',24),sub:'Medicină clinică',bg:'linear-gradient(135deg,#2563eb 0%,#4f46e5 55%,#7c3aed 100%)',sh:'rgba(59,130,246,.55)'})}
    ${bookCard(lawrence,{icon:ic('scalpel',24),sub:'Chirurgie generală',bg:'linear-gradient(135deg,#be123c 0%,#c2410c 100%)',sh:'rgba(225,29,72,.5)'})}
  </div>
  ${customFolders.length||direct.length?`<div class="sec"><div class="h2" style="font-size:16px">Folderele tale</div></div><div class="stack">${customFolders.map(f=>`<div class="glass press row" style="padding:11px 14px" data-act="open" data-v="folder" data-p="${f.id}">${emo(f)}<div style="flex:1;min-width:0"><div class="b">${esc(f.n)}</div><div class="sm mut">${countDeep(f.id,'q')?plural(countDeep(f.id,'q'),'set','seturi'):'gol'}</div></div><span class="mut">${ic('right',18)}</span></div>`).join('')}${direct.length?`<div class="glass press row" style="padding:11px 14px" data-act="open" data-v="folder" data-p="rez">${inboxEm()}<div style="flex:1"><div class="b">Grile fără folder</div><div class="sm mut">${plural(direct.length,'set','seturi')}</div></div><span class="mut">${ic('right',18)}</span></div>`:''}</div>`:''}
  ${P.combos.length?`<div class="sec"><div class="h2" style="font-size:16px">Seturile tale combinate</div><span class="link" data-act="comboOpen" data-v="play">+ Combină</span></div><div class="stack">${P.combos.map(comboRow).join('')}</div>`:''}
  <div class="sec"><div class="h2" style="font-size:16px">Antrenament examen</div></div>
  <div class="glass list">
   <div class="it" data-act="comboOpen" data-v="play"><div class="tile g3">${ic('grid',16)}</div><div class="lbl">Set combinat<div class="xs mut" style="font-weight:500">Alegi capitolele și temele, apoi ce fel de grile</div></div><span class="mut">${ic('right',18)}</span></div>
   <div class="it" data-act="open" data-v="sim"><div class="tile g7">${ic('timer',16)}</div><div class="lbl">Simulare examen<div class="xs mut" style="font-weight:500">${nq?`Grile amestecate din cele ${nq} ale tale`:'Apare după ce ai grile de Rezidențiat'}</div></div><span class="mut">${ic('right',18)}</span></div>
   ${dup?`<div class="it" data-act="sheet" data-v="dup"><div class="tile g6">${ic('refresh',16)}</div><div class="lbl">Întrebări duplicate</div><span class="val">${dup}</span></div>`:''}
  </div>`}</div>`;
}
function quiz(){
  const Qz=S.q,N=Qz.items.length;
  if(Qz.done){const ok=Qz.res.filter(Boolean).length,ans=Qz.res.filter(r=>r!==undefined).length;const p=ok/Math.max(1,ans);
   const os=M.officialScore(Qz.items,Qz.ans);const br=Qz.exam?examDisc(Qz,os):[];
   return `<div class="row sb" style="margin:6px 0 26px"><button class="iconbtn glass press" data-act="closeQuiz" aria-label="Închide">${ic('x',19)}</button><div style="text-align:center;min-width:0;flex:1"><div class="b sm" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(Qz.label)}</div><div class="xs mut">${Qz.mode}</div></div><div style="width:38px"></div></div>
   <div class="col" style="align-items:center;text-align:center;gap:6px"><div class="resring" style="position:relative;display:grid;place-items:center" data-p="${p}">${ring(p,160,13,p>=.6?'#16a34a':'#d97706')}<canvas id="conf2" class="conf2" aria-hidden="true"></canvas><div style="position:absolute"><div class="num" style="font-size:38px"><span id="resn" data-to="${ok}">${ok}</span>/${ans}</div><div class="sm mut">corecte</div></div></div>
   <h2 class="h2" style="margin-top:14px;font-size:21px">${Qz.key==='errday'?(ok?`Ai recuperat ${ok} din ${ans}${ok*2>=ans?' — bravo!':''}`:'Le reluăm mâine, cu mintea limpede'):p>=.8?'Excelent!':p>=.6?'Bine, mai e puțin':'Mai repetăm puțin'}</h2><div class="sm mut" style="max-width:280px">${Qz.key==='errday'?(ans-ok?`${ans-ok===1?'O grilă rămâne':plural(ans-ok,'grilă rămâne','grile rămân')} pentru mâine. `:'Greșelile de azi sunt la zi. '):''}${Qz.key==='errday'?'':ok<ans?'Grilele greșite intră în Caietul de erori și revin mâine.':'Toate corecte. Revin când le e timpul.'}${Qz.exam&&ans<Qz.items.length?` ${plural(Qz.items.length-ans,'grilă nerezolvată','grile nerezolvate')} (nu se punctează).`:''}</div></div>
   ${os.max?`<div class="glass score-card" style="margin-top:16px"><div class="row sb" style="align-items:flex-start;gap:10px"><div style="min-width:0"><div class="eyebrow">Punctaj oficial Rezidențiat</div><div class="num" style="font-size:26px;margin-top:6px">${fmtPts(os.pts)} <span class="sm mut" style="font-weight:600">/ ${fmtPts(os.max)} puncte</span></div></div><div class="grade" style="--gc:${gradeCol(os.grade)}"><span class="xs">Nota</span><b>${fmtGrade(os.grade)}</b></div></div><div class="sm b" style="margin-top:10px;color:${gradeCol(os.grade)}">${gradeVerdict(os.grade)}</div>${Qz.exam?(()=>{const un=Qz.items.length-Qz.res.filter(r=>r!==undefined).length;return `<div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap"><span class="pts" style="--gc:${os.pts/os.max>=.6?'var(--ok)':'var(--bad)'}">${os.pts/os.max>=.6?'Peste pragul de 60%':'Sub pragul de 60%'} (${Math.ceil(os.max*.6)} p)</span>${un?`<span class="pts" style="--gc:var(--mut)">${plural(un,'nerezolvată','nerezolvate')}</span>`:''}</div>`})():''}<div class="xs mut" style="margin-top:6px;line-height:1.4">${os.cs?plural(os.cs,'grilă CS','grile CS')+' × 4 p':''}${os.cs&&os.cm?' · ':''}${os.cm?plural(os.cm,'grilă CM','grile CM')+' × 5 p':''}. CM: 1 punct pe fiecare variantă judecată corect; sub 2 sau peste 4 bifate = 0.</div></div>`:''}
   ${Qz.exam?`<div class="glass" style="padding:14px;margin-top:11px"><div class="row sb"><div class="eyebrow">Pe capitole (cele mai slabe întâi)</div><span class="xs mut b">~${Math.round(((Qz.end||Date.now())-Qz.start)/1000/Math.max(1,Qz.items.length))} s/grilă</span></div>${br.map(d=>`<div style="margin-top:10px"><div class="row sb sm" style="gap:8px"><span class="b" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(d.n)}</span><span class="mut" style="flex:none">${d.pts}/${d.max} p · ${Math.round(d.pts/d.max*100)}%</span></div><div class="bar" style="margin-top:5px"><i style="width:${d.pts/d.max*100}%;background:${d.pts/d.max>=.6?'var(--ok)':d.pts/d.max>=.4?'var(--warn)':'var(--bad)'}"></i></div></div>`).join('')}</div>`:''}
   <div class="eyebrow" style="margin:18px 2px 8px">Revizuire · atinge o grilă</div>
   <div class="glass list">${Qz.items.map((it,i)=>Qz.res[i]===undefined&&!Qz.exam?'':`<div class="it" data-act="review" data-v="${i}"><span style="color:${Qz.res[i]===undefined?'var(--mut)':Qz.res[i]?'var(--ok)':Qz.part&&Qz.part[i]?'var(--warn)':'var(--bad)'}">${ic(Qz.res[i]===undefined?'dots':Qz.res[i]?'check':'x',19)}</span><div class="lbl sm" style="font-weight:500">${esc(cut(it.q.text,140))}</div><span class="pts" style="--gc:${os.per[i].pts===os.per[i].max?'var(--ok)':os.per[i].pts?'var(--warn)':'var(--bad)'}">${os.per[i].pts}/${os.per[i].max}</span><span class="mut">${ic('right',16)}</span></div>`).join('')}</div>
   <div class="stack" style="margin-top:16px">${ok<ans?`<button class="btn" data-act="restartQuiz">${ic('refresh',17)}Reia grilele greșite</button>`:`<button class="btn" data-act="restartQuiz">${ic('refresh',17)}Reia setul</button>`}<button class="btn ghost" data-act="closeQuiz">Înapoi</button></div>`}
  if(Qz.exam)return examQ();
  const it=Qz.items[Qz.i],q=it.q,cor=M.correctIdx(q),multi=M.isMulti(q);
  const st=i=>{if(!Qz.checked)return Qz.sel.includes(i)?'sel':'';const c=cor.includes(i),s=Qz.sel.includes(i);return c&&s?'right':(!c&&s?'wrong':(c?'miss':''))};
  const okNow=Qz.checked&&Qz.res[Qz.i];
  return `<div class="row sb" style="margin:6px 0 2px"><button class="iconbtn glass press" data-act="closeQuiz" aria-label="Închide">${ic('x',19)}</button><div style="text-align:center;min-width:0;flex:1"><div class="b sm" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(Qz.label)}</div><div class="xs mut">${Qz.mode}</div></div><span class="pill warn" id="tmr">${ic('clock',13)}${Qz.exam?left(Qz.exam.end):clock(Qz.qStart)}</span></div>
  <div class="dash">${N<=40?Qz.items.map((_,i)=>`<i class="${i<Qz.i||(i===Qz.i&&Qz.checked)?(Qz.res[i]?'ok':'bad'):(i===Qz.i?'cur':'')}"></i>`).join(''):`<i class="cur" style="flex:${Qz.i+1}"></i><i style="flex:${N-Qz.i-1}"></i>`}</div>
  <div class="row qa" style="gap:7px;margin-bottom:10px;flex-wrap:wrap"><span class="pill">Întrebarea ${Qz.i+1} / ${N}</span><span class="pill acc">${multi?'CM · mai multe corecte':'CS · un răspuns'}</span>${Qz.combo>=2?`<span class="pill combo-pill ${Qz.checked&&okNow&&Qz.combo>=3?'burst':''}${Qz.checked&&okNow&&[3,5,8,10,15,20,25,30].includes(Qz.combo)?' combo-burst':''}">🔥 ${Qz.combo} la rând</span>`:''}${Qz.exam&&Qz.i>0?`<span class="pill">${Math.round((Date.now()-Qz.start)/1000/Qz.i)}s/grilă</span>`:''}</div>
  <h2 class="h2 qa" style="font-size:17px;line-height:1.3;margin-bottom:14px;text-wrap:balance">${esc(q.text)}</h2>
  ${q.imageUrl?`<img src="${esc(q.imageUrl)}" alt="" style="max-width:100%;border-radius:var(--rc);margin-bottom:12px">`:''}
  <div class="stack" style="gap:9px">${q.options.map((o,i)=>{const s=st(i);const sk=(Qz.struck&&Qz.struck[Qz.i]&&Qz.struck[Qz.i].includes(i))?' sx-opt-struck':'';const tag=s==='miss'?'<span class="opt-tag miss">Ratat</span>':s==='right'?'<span class="opt-tag ok">Corect</span>':s==='wrong'?'<span class="opt-tag bad">Greșit</span>':'';return `<button class="opt glass ${s}${sk}" data-act="opt" data-v="${i}" ${Qz.checked?'disabled':''}><span class="L">${LET[i]||i+1}</span><span style="flex:1">${esc(o.text)}</span>${tag}</button>`}).join('')}</div>
  ${Qz.checked?(()=>{const part=Qz.part&&Qz.part[Qz.i];const et=okNow?null:M.errorTypeOf(it);const expKey=Qz.i+':'+it.quizId+':'+q.id;const fresh=Qz.expFor!==expKey;Qz.expFor=expKey;const chosenL=Qz.sel.map(i=>LET[i]).join(', ')||'nimic';const corL=cor.map(i=>LET[i]).join(', ');const vpCls=okNow?'ok':part?'part':'bad';const headHTML=`<div class="exp-vp ${vpCls}" role="status"><span class="exp-vp-ic">${vpCls==='ok'?ic('check',18):vpCls==='part'?'<b>–</b>':ic('x',18)}</span><div class="exp-vp-tx"><b>${okNow?'Corect':part?'Parțial':'Greșit'}</b><small>${okNow?`Ai bifat ${chosenL}. Exact așa.`:`Ai bifat ${chosenL}. Corect ${cor.length>1?'erau ':'era '}${corL}.`}</small></div><button type="button" class="exp-x press" data-exp-close aria-label="Ascunde panoul">${ic('x',16)}</button></div>`;const footHTML=`${okNow?'':`<div class="xs mut b" style="margin:14px 0 6px">Ce fel de greșeală? (pentru Caietul de erori)</div><div class="row" style="gap:6px;flex-wrap:wrap">${Object.entries(ERRTYPE).map(([k,l])=>`<button class="chip ${et===k?'on':''}" data-act="errType" data-v="${k}" style="height:32px;font-size:12.5px">${l}</button>`).join('')}</div>`}<div class="row" style="margin-top:12px;gap:6px;flex-wrap:wrap"><span class="src">${ic('book',12)}${esc(cut(it.setTitle,40))}</span></div>`;return `<div class="exp-spacer"></div><div class="exp-dock${fresh?' fresh':''}" data-dock>${renderSmartExpl({q,sel:Qz.sel,cor,openMore:false,toggleAct:'expMore',esc,ic,plural,planseLinkHTML:'',headHTML,footHTML,dock:true})}</div><button type="button" class="exp-reopen glass press" data-exp-reopen>${ic('spark',14)}<span>Vezi explicația</span></button>`})():''}
  <div class="row qact" style="margin-top:14px;gap:9px">
  ${Qz.checked?`${PL.qBtn(it.quizId,q.id,okNow)}<button class="btn" style="flex:1" data-act="nextQ">${Qz.i===N-1?'Vezi rezultatul':'Următoarea'}${ic('right',17)}</button>`:`${PL.qBtn(it.quizId,q.id,true,true)}<button class="btn" style="flex:1" data-act="check" ${Qz.sel.length?'':'disabled'}>Verifică răspunsul</button>`}</div>`;
}
const fmtPts=n=>String(n).replace('.',',');
const fmtGrade=g=>g.toFixed(2).replace('.',',');
const gradeCol=g=>g>=8.5?'var(--ok)':g>=7?'#0369a1':g>=5?'var(--warn)':'var(--bad)';
const gradeVerdict=g=>g>=9.5?'Excepțional: nivel de vârf la examen.':g>=9?'Excelent: ritmul unui loc bun la Rezidențiat.':g>=8?'Foarte bine: mai șlefuiește detaliile.':g>=7?'Bine: baza e solidă, reia greșelile.':g>=5?'Suficient: mai e de lucru pe capitolele slabe.':'Insuficient: reia teoria și grilele greșite.';
function examQ(){const Qz=S.q,N=Qz.items.length,it=Qz.items[Qz.i],q=it.q,multi=M.isMulti(q);const done=Qz.items.filter((_,i)=>Qz.ans[i]&&Qz.ans[i].length).length;const fl=!!(Qz.flags&&Qz.flags[Qz.i]);
  return `<div class="row sb" style="margin:6px 0 2px"><button class="iconbtn glass press" data-act="closeQuiz" aria-label="Închide">${ic('x',19)}</button><div style="text-align:center;min-width:0;flex:1"><div class="b sm" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(Qz.label)}</div><div class="xs mut">${plural(done,'răspuns','răspunsuri')} din ${N}</div></div><span class="pill warn" id="tmr">${ic('clock',13)}${left(Qz.exam.end)}</span></div>
  <div class="bar" style="height:5px;margin:12px 0 12px"><i style="width:${done/N*100}%;background:linear-gradient(90deg,var(--racc),var(--racc2))"></i></div>
  <div class="row qa" style="gap:7px;margin-bottom:10px;flex-wrap:wrap"><span class="pill">Grila ${Qz.i+1} / ${N}</span><span class="pill acc">${multi?'CM · 2–4 corecte':'CS · un răspuns'}</span>${fl?`<span class="pill warn">${ic('star',12)}marcată</span>`:''}</div>
  <h2 class="h2 qa" style="font-size:17px;line-height:1.3;margin-bottom:14px;text-wrap:balance">${esc(q.text)}</h2>
  ${q.imageUrl?`<img src="${esc(q.imageUrl)}" alt="" style="max-width:100%;border-radius:var(--rc);margin-bottom:12px">`:''}
  <div class="stack" style="gap:9px">${q.options.map((o,i)=>{const sk=(Qz.struck&&Qz.struck[Qz.i]&&Qz.struck[Qz.i].includes(i))?' sx-opt-struck':'';return `<button class="opt glass ${Qz.sel.includes(i)?'sel':''}${sk}" data-act="opt" data-v="${i}"><span class="L">${LET[i]||i+1}</span><span style="flex:1">${esc(o.text)}</span></button>`}).join('')}</div>
  ${multi&&Qz.sel.length&&(Qz.sel.length<2||Qz.sel.length>4)?`<div class="xs" style="color:var(--warn);margin-top:8px;font-weight:600">La CM bifează între 2 și 4 variante, altfel grila ia 0.</div>`:''}
  <div class="row qact ex-bar" style="margin-top:14px;gap:8px"><button class="iconbtn glass press" data-act="exPrev" aria-label="Grila anterioară" ${Qz.i?'':'disabled'}>${ic('left',18)}</button><button class="iconbtn glass press ${fl?'flag-on':''}" data-act="exFlag" aria-label="Marchează pentru revenire" aria-pressed="${fl}">${ic('star',17)}</button><button class="iconbtn glass press" data-act="sheet" data-v="exnav" aria-label="Toate grilele">${ic('grid',17)}</button>${Qz.i<N-1?`<button class="btn" style="flex:1" data-act="exNext">${Qz.sel.length?'Următoarea':'Sari peste'}${ic('right',17)}</button>`:`<button class="btn" style="flex:1;background:linear-gradient(135deg,var(--racc),var(--racc2));box-shadow:none" data-act="sheet" data-v="exsub">Predă${ic('check',16)}</button>`}</div>
  ${Qz.i<N-1?`<div style="text-align:center;margin-top:12px"><span class="link" data-act="sheet" data-v="exsub">Predă simularea</span></div>`:''}`}
const left=end=>{const s=Math.max(0,Math.ceil((end-Date.now())/1000));const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s%60).padStart(2,'0')};
const clock=t0=>{const s=Math.max(0,Math.floor((Date.now()-(t0||Date.now()))/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
function cards(){
  const C=S.c,N=C.items.length,left=N-C.i;
  const h=`<div class="row sb" style="margin:6px 0 12px"><button class="iconbtn glass press" data-act="back" aria-label="Înapoi">${ic('left',19)}</button><div style="text-align:center;min-width:0;flex:1"><div class="b" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(C.label)}</div><div class="xs mut">${left} rămase · ${C.done} făcute</div></div><button class="iconbtn glass press" data-act="undoCard" aria-label="Anulează">${ic('undo',18)}</button></div>
  <div class="bar"><i style="width:${C.i/Math.max(1,N)*100}%"></i></div>`;
  if(C.i>=N){const s=C.stats;return h+`<div class="col" style="align-items:center;text-align:center;margin-top:50px;gap:8px"><div class="tile g2" style="width:72px;height:72px;border-radius:calc(22px*var(--rs))">${ic('trophy',34)}</div><h2 class="h2" style="font-size:22px;margin-top:10px">Gata!</h2><div class="sm mut">${plural(C.done,'card repetat','carduri repetate')}. Revin când devin scadente.</div>
   <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:9px;width:100%;margin-top:18px">${[['Greu',s.hard,'var(--bad)'],['Bine',s.good,'var(--acc)'],['Ușor',s.easy,'var(--ok)']].map(([l,v,c])=>`<div class="glass" style="padding:13px 6px"><div class="num" style="color:${c}">${v}</div><div class="sm mut">${l}</div></div>`).join('')}</div>
   <button class="btn" style="width:100%;margin-top:18px" data-act="resetCards">${ic('refresh',17)}Reia setul</button></div>`}
  const it=C.items[C.i],nx=C.items[C.i+1],iv=M.cardIntervals(it);const cardIn=!!C.nextAnim;C.nextAnim=false;
  return h+`<div class="deck">${nx?`<div class="ghost glass"></div>`:''}
   <div class="fc ${C.flip?'flip':''} ${C.flipping?'flipping':''} ${cardIn?'card-in':''}" id="fc"><div class="in">
    <div class="face front glass"><div class="row sb"><span class="pill acc">${esc(cut(it.setTitle,28))}</span><span class="xs mut">Atinge pentru răspuns</span></div>
     <div style="flex:1;display:grid;place-items:center;text-align:center;overflow:auto"><div><div style="font-size:${it.q.text.length>120?17:23}px;font-weight:800;letter-spacing:-.6px;line-height:1.22;text-wrap:balance">${esc(it.q.text)}</div></div></div>
     <div class="row sb xs b"><span style="color:var(--bad)">← Greu</span><span class="mut">↑ Bine</span><span style="color:var(--ok)">Ușor →</span></div></div>
    <div class="face back glass"><div class="row sb"><span class="pill acc">Răspuns</span><span class="xs mut">${esc(cut(it.setTitle,28))}</span></div>
     <div style="flex:1;display:grid;place-items:center;text-align:center;overflow:auto"><div style="font-size:${M.cardBack(it.q).length>160?15:18}px;font-weight:600;line-height:1.45;text-wrap:balance">${esc(M.cardBack(it.q))}</div></div>
     <div class="xs mut" style="text-align:center">Cât de bine ai știut?</div></div></div></div>
   <div class="stamp hard" id="st-hard">GREU</div><div class="stamp easy" id="st-easy">UȘOR</div><div class="stamp good" id="st-good">BINE</div></div>
  <div class="rate">${[['hard','Greu',iv.hard,'var(--bad)'],['good','Bine',iv.good,'var(--acc)'],['easy','Ușor',iv.easy,'var(--ok)']].map(([k,l,s,c])=>`<button class="glass press" data-act="rate" data-v="${k}"><b style="color:${c}">${l}</b><small>${s}</small></button>`).join('')}</div>`;
}
function more(){
  const {O,Q}=dv();const lv=level();const nq=Q.filter(s=>s.rez&&s.k==='q').reduce((a,s)=>a+s.n,0);
  const T=[['daily','g3','play','Sesiune zilnică',O.dueCards+O.dueQuiz?`${O.dueCards+O.dueQuiz} azi`:'la zi'],['review','g4','refresh','Recapitulare',O.dueQuiz?`${O.dueQuiz} grile la zi`:'nimic scadent'],['erori','g7','alert','Caiet de erori',O.weak.length?plural(O.weak.length,'eroare','erori'):'fără erori'],['sim','g1','timer','Simulare examen',nq?plural(nq,'grilă','grile'):'fără grile'],['stats','g4','chart','Statistici',O.streak?`serie ${plural(O.streak,'zi','zile')}`:'fără serie'],['realizari','g5','trophy','Realizări',`nivelul ${lv.lvl}`]];
  return `<div style="margin:8px 0 14px"><h1 class="h1">Mai mult</h1></div>
  <div class="grid2">${T.map(([v,g,i,l,s])=>`<div class="glass press" style="padding:13px" data-act="open" data-v="${v}"><div class="tile ${g}">${ic(i,18)}</div><div class="b" style="margin-top:9px;font-size:14px">${l}</div><div class="xs mut">${s}</div></div>`).join('')}</div>
  <div class="glass list" style="margin-top:12px"><div class="it" data-act="open" data-v="setari"><div class="ava" style="width:34px;height:34px;font-size:14px;box-shadow:none;${avaStyle()}">${esc(initial())}</div><div class="lbl">Setări<div class="xs mut" style="font-weight:500">Profil, backup, aspect, pauza grilelor</div></div>${S.upd.state==='avail'?'<span class="pill acc">Update</span>':''}<span class="mut">${ic('right',18)}</span></div></div>`;
}
function stats(){
  const {O}=dv();const rows=M.accuracyByTopFolder();
  if(!O.quizAnswers&&!O.cardReviews)return head('Statistici','')+empty('Încă nu ai statistici','După primele grile și carduri vezi aici acuratețea, timpul de studiu și zilele lucrate.');
  const today=new Date();today.setHours(0,0,0,0);
  const h=Array.from({length:105},(_,i)=>{const d=new Date(today);d.setDate(d.getDate()-(104-i));return O.studyDates.has(M.dayStr(d))});
  const hrs=O.hours<1?Math.round(O.hours*60)+' min':(O.hours<10?O.hours.toFixed(1).replace('.',','):Math.round(O.hours))+' h';
  return head('Statistici','')+`<div class="grid2">${[['Grile rezolvate',O.quizAnswers.toLocaleString('ro-RO')],['Acuratețe',O.accuracy!=null?O.accuracy+'%':'—'],['Timp de studiu',hrs],['Carduri repetate',O.cardReviews.toLocaleString('ro-RO')]].map(([a,b])=>`<div class="glass" style="padding:13px"><div class="xs mut b">${a}</div><div class="num" style="margin-top:4px">${b}</div></div>`).join('')}</div>
  <div class="glass" style="padding:14px;margin-top:11px"><div class="row sb"><div class="eyebrow">Ultimele 15 săptămâni</div><span class="xs mut">cea mai lungă serie: ${plural(O.longest,'zi','zile')}</span></div><div class="heat">${h.map(v=>`<i style="background:${v?'color-mix(in srgb,var(--acc) 80%,transparent)':'var(--chip)'}"></i>`).join('')}</div></div>
  ${rows.length?`<div class="glass" style="padding:14px;margin-top:11px"><div class="eyebrow">Pe foldere</div>${rows.map(({n,p})=>`<div style="margin-top:10px"><div class="row sb sm"><span class="b">${esc(n)}</span><span class="mut">${pct(p)}</span></div><div class="bar" style="margin-top:5px"><i style="width:${p*100}%"></i></div></div>`).join('')}</div>`:''}`;
}
function erori(){
  const all=dv().O.weak;const W=S.errF?all.filter(w=>w.type===S.errF):all;
  if(!W.length)return head('Caiet de erori','')+empty('Nicio eroare de recuperat','Grilele și cardurile greșite apar aici și rămân până le știi de două ori la rând.');
  return head('Caiet de erori','')+`<div class="glass row" style="padding:14px;margin-bottom:12px"><div class="tile g7">${ic('alert',19)}</div><div style="flex:1"><div class="b">${plural(all.length,'eroare','erori')} de recuperat</div><div class="sm mut">Cele mai greșite sunt primele</div></div></div>
 <div class="chips" style="margin-bottom:12px"><button class="chip ${!S.errF?'on':''}" data-act="errF" data-v="">Toate (${all.length})</button>${Object.entries(ERRTYPE).map(([k,l])=>{const n=all.filter(w=>w.type===k).length;return n?`<button class="chip ${S.errF===k?'on':''}" data-act="errF" data-v="${k}">${l} (${n})</button>`:''}).join('')}</div>
 <div class="stack">${W.length?'':empty('Nimic la acest tip','Alege alt tip sau „Toate”.')}${W.slice(0,60).map(w=>`<div class="glass press" style="padding:13px" data-act="startQuiz" data-v="err:${esc(w.key)}"><div class="row sb" style="gap:8px;align-items:flex-start"><div class="b" style="font-size:14px;line-height:1.3">${esc(cut(w.text,110))}</div>${w.type&&ERRTYPE[w.type]?`<span class="pill warn">${ERRTYPE[w.type]}</span>`:''}</div><div class="sm mut" style="margin-top:3px">${esc(cut(w.set,40))} · ${w.wrong===1?'o greșeală':w.wrong+' greșeli'}</div></div>`).join('')}</div>
 <button class="btn" style="width:100%;margin-top:14px" data-act="startQuiz" data-v="errors">${ic('refresh',17)}Repetă toate erorile</button>`}
function sim(){
 const av=M.simAvailable(null);const H=P.simHist.slice(-30);
 const card=(n,mins,title,sub,main)=>`<button class="sim-opt press ${main?'main':''}" data-act="startSim" data-v="${n}" ${av?'':'disabled'}><div class="sim-ic">${ic(main?'timer':'clock',20)}</div><div style="flex:1;min-width:0;text-align:left"><div class="b" style="font-size:15px">${title}</div><div class="xs ${main?'':'mut'}" style="margin-top:2px;${main?'opacity:.9':''}">${sub}</div></div><span>${ic('play',15)}</span></button>`;
 const pts=H.map(h=>h.grade);const chart=pts.length>1?(()=>{const W=300,Hh=70,mx=10,step=W/(pts.length-1);const xy=pts.map((g,i)=>[i*step,Hh-4-(g/mx)*(Hh-8)]);const th=Hh-4-.6*mx/mx*(Hh-8);return `<svg viewBox="0 0 ${W} ${Hh}" class="sim-chart" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="${W}" y1="${th}" y2="${th}" class="th"/><polyline points="${xy.map(p=>p.join(',')).join(' ')}" class="ln"/>${xy.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="3.2" class="${H[i].pts/H[i].max>=.6?'ok':'bad'}"/>`).join('')}</svg><div class="row sb xs mut" style="margin-top:4px"><span>Nota în timp</span><span>linia = prag 60%</span></div>`})():'';
 return head('Simulare examen','Rezidențiat')+`<div class="sm mut" style="margin:-4px 2px 12px;line-height:1.45">Ca în ziua examenului: 25% CS și 75% CM, 1,2 minute pe grilă, răspunsurile se văd doar la final. Poți sări peste grile și le poți marca pentru mai târziu.</div>
 <div class="stack" style="gap:10px">${card(200,240,'Simulare completă','200 de grile · 4 ore · din 950 de puncte',true)}${card(50,60,'Mini-simulare','50 de grile · 1 oră · din 237 de puncte',false)}
 <button class="sim-opt press" data-act="comboOpen" data-v="sim"><div class="sim-ic alt">${ic('grid',20)}</div><div style="flex:1;min-width:0;text-align:left"><div class="b" style="font-size:15px">Simulare pe capitole</div><div class="xs mut" style="margin-top:2px">Alegi capitolele, apoi 50, 100 sau 200 de grile</div></div><span class="mut">${ic('right',16)}</span></button></div>
 <div class="xs mut b" style="margin:10px 2px 0">${plural(av,'grilă disponibilă','grile disponibile')} în Rezidențiat</div>
 <div class="sec"><div class="h2" style="font-size:16px">Istoric simulări</div>${H.length?`<span class="xs mut b">${plural(H.length,'simulare','simulări')}</span>`:''}</div>
 ${H.length?`<div class="glass" style="padding:14px">${chart}<div class="${chart?'':''}" style="${chart?'margin-top:10px':''}">${H.slice().reverse().slice(0,12).map(h=>{const pass=h.pts/h.max>=.6;return `<div class="sim-h"><div style="flex:1;min-width:0"><div class="b sm" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(h.label)}</div><div class="xs mut">${new Date(h.at).toLocaleDateString('ro-RO',{day:'numeric',month:'short'})} · ${fmtPts(h.pts)}/${h.max} p · ${Math.round(h.sec/60)} min</div></div><span class="pts" style="--gc:${pass?'var(--ok)':'var(--bad)'}">${pass?'peste 60%':'sub 60%'}</span><b class="sim-g" style="color:${gradeCol(h.grade)}">${fmtGrade(h.grade)}</b></div>`}).join('')}</div></div>`:empty('Nicio simulare încă','După prima simulare vezi aici nota, punctajul și cum evoluezi.')}`}
function simOld(){const rs=dv().Q.filter(s=>s.rez&&s.k==='q');const nq=rs.reduce((a,s)=>a+s.n,0);const tried=rs.filter(s=>s.tried);const acc=tried.length?tried.reduce((a,s)=>a+s.p,0)/tried.length:null;
 return head('Simulare examen','Rezidențiat')+`<div class="glass" style="padding:16px"><div class="row" style="gap:12px"><div class="tile g7" style="width:46px;height:46px">${ic('timer',22)}</div><div><div class="b">Simulare din grilele tale</div><div class="sm mut">Grile amestecate din toate seturile de Rezidențiat</div></div></div>
 <div class="grid2" style="margin-top:14px">${[['Grile disponibile',nq.toLocaleString('ro-RO')],['Acuratețe Rezidențiat',acc!=null?pct(acc):'—']].map(([a,b])=>`<div style="background:var(--chip);border-radius:calc(12px*var(--rs));padding:10px"><div class="xs mut b">${a}</div><div class="b" style="font-size:18px">${b}</div></div>`).join('')}</div>
 ${nq?`<button class="btn" style="width:100%;margin-top:14px;background:linear-gradient(135deg,var(--racc),var(--racc2))" data-act="startQuiz" data-v="sim:200">${ic('play',15)}Simulare completă${nq<200?`, ${nq} grile`:', 200 de grile'}</button>${nq>50?`<button class="btn ghost" style="width:100%;margin-top:9px" data-act="startQuiz" data-v="sim:50">Mini-simulare, 50 de grile</button>`:''}`:`<div class="sm mut" style="margin-top:14px;line-height:1.45">Adaugă grile într-un folder de Rezidențiat sau importă-le de pe desktop.</div>`}</div>`}
const ACH=[
 {id:'g100',cat:'grile',e:'🎯',n:'100 de grile',d:'Rezolvă 100 de grile',mc:'#f59e0b',cur:O=>O.quizAnswers,goal:100,xp:50},
 {id:'g250',cat:'grile',e:'🏹',n:'250 de grile',d:'Rezolvă 250 de grile',mc:'#f97316',cur:O=>O.quizAnswers,goal:250,xp:100},
 {id:'g1000',cat:'grile',e:'🏆',n:'1000 de grile',d:'Rezolvă 1000 de grile',mc:'#eab308',cur:O=>O.quizAnswers,goal:1000,xp:300},
 {id:'perf',cat:'grile',e:'💯',n:'Set perfect',d:'Un set de cel puțin 20 de grile fără greșeală',mc:'#22c55e',cur:O=>O.perfect?1:0,goal:1,xp:80},
 {id:'s7',cat:'serie',e:'🔥',n:'Serie de 7 zile',d:'Studiază 7 zile la rând',mc:'#ef4444',cur:O=>O.longest,goal:7,xp:60},
 {id:'s30',cat:'serie',e:'🌋',n:'Serie de 30 de zile',d:'Studiază 30 de zile la rând',mc:'#e11d48',cur:O=>O.longest,goal:30,xp:200},
 {id:'c100',cat:'carduri',e:'🃏',n:'100 de carduri',d:'Repetă 100 de carduri',mc:'#a78bfa',cur:O=>O.cardReviews,goal:100,xp:40},
 {id:'c500',cat:'carduri',e:'🧠',n:'500 de carduri',d:'Repetă 500 de carduri',mc:'#8b5cf6',cur:O=>O.cardReviews,goal:500,xp:80},
 {id:'c2000',cat:'carduri',e:'🧬',n:'2000 de carduri',d:'Repetă 2000 de carduri',mc:'#a855f7',cur:O=>O.cardReviews,goal:2000,xp:200},
];
const achCur=a=>a.cur(dv().O);
const achDone=a=>achCur(a)>=a.goal;
const TITLES=['Boboc','Student harnic','Intern curios','Rezident în devenire','Rezident','Specialist','Profesor'];
function level(){const xp=ACH.filter(achDone).reduce((a,x)=>a+x.xp,0)+Math.floor((dv().O.quizAnswers+dv().O.cardReviews)/10);const lvl=1+Math.floor(xp/150);return {xp,lvl,next:lvl*150,base:(lvl-1)*150,title:TITLES[Math.min(TITLES.length-1,Math.floor((lvl-1)/2))]}}
function realizari(){
  const cats=[['toate','Toate'],['grile','Grile'],['carduri','Carduri'],['serie','Serie'],['rez','Rezidențiat']];
  const list=ACH.filter(a=>S.achCat==='toate'||a.cat===S.achCat);
  const got=ACH.filter(achDone).length;const L=level();const O=dv().O;
  const next=ACH.filter(a=>!achDone(a)).sort((a,b)=>achCur(b)/b.goal-achCur(a)/a.goal)[0];
  return head('Realizări','')+`<div class="glass lvl"><div class="row" style="gap:14px"><div class="medal got" style="--mc:var(--acc);--p:100;width:62px;height:62px"><span style="color:#fff;font-size:22px;font-weight:800">${L.lvl}</span></div><div style="flex:1;min-width:0"><div class="eyebrow">Nivelul ${L.lvl}</div><div class="b" style="font-size:17px">${L.title}</div><div class="sm mut">${L.xp} din ${L.next} XP până la nivelul ${L.lvl+1}</div></div></div><div class="bar" style="margin-top:12px;height:8px"><i style="width:${(L.xp-L.base)/150*100}%;background:linear-gradient(90deg,#f59e0b,#ec4899)"></i></div>
  <div class="grid2" style="margin-top:12px;grid-template-columns:repeat(3,1fr);gap:8px">${[[got+'/'+ACH.length,'insigne'],[O.quizAnswers,'grile'],[O.streak,'zile la rând']].map(([a,b])=>`<div style="background:var(--chip);border-radius:calc(12px*var(--rs));padding:8px;text-align:center"><div class="b" style="font-size:16px">${a}</div><div class="xs mut">${b}</div></div>`).join('')}</div></div>
  ${next?`<div class="glass row press" style="padding:12px 14px;margin-top:11px" data-act="sheet" data-v="ach" data-p="${next.id}"><div class="medal" style="--mc:${next.mc};--p:${Math.round(Math.min(1,achCur(next)/next.goal)*100)};width:44px;height:44px;font-size:20px"><span>${next.e}</span></div><div style="flex:1;min-width:0"><div class="xs mut b">Următoarea insignă</div><div class="b">${next.n}</div><div class="sm mut">${Math.min(achCur(next),next.goal)} din ${next.goal}</div></div><span class="xp">+${next.xp} XP</span></div>`:''}
  <div class="chips" style="margin:16px -18px 12px">${cats.map(([k,l])=>`<button class="chip ${S.achCat===k?'on':''}" data-act="achCat" data-v="${k}">${l}</button>`).join('')}</div>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:9px">${list.map(a=>{const d=achDone(a);const pc=Math.min(100,Math.round(achCur(a)/a.goal*100));return `<div class="glass badge press" data-act="sheet" data-v="ach" data-p="${a.id}"><div class="medal ${d?'got':'lock'}" style="--mc:${a.mc};--p:${pc}"><span>${a.e}</span></div><div class="b">${a.n}</div><div class="xs ${d?'':'mut'}" style="${d?'color:var(--ok);font-weight:600':''}">${d?'obținută':pc+'%'}</div></div>`}).join('')}</div>`;
}
function setari(){
  const p=prof();const lb=p&&P.lastBackup[p.id];
  const it=(g,i,l,v,act,dv_)=>`<div class="it" data-act="${act||'toast'}" data-v="${dv_||l}"><div class="tile ${g}">${ic(i,16)}</div><div class="lbl">${l}</div>${v?`<span class="val">${v}</span>`:''}<span class="mut">${ic('right',16)}</span></div>`;
  const tg=(l,sub,k)=>`<div class="it" style="cursor:default"><div class="lbl">${l}<div class="xs mut" style="font-weight:500;margin-top:1px">${sub}</div></div><button class="tog ${P[k]?'on':''}" data-act="tog" data-v="${k}" role="switch" aria-checked="${!!P[k]}" aria-label="${l}"></button></div>`;
  return head('Setări','')+`<div class="stack" style="gap:12px">
   <div class="glass it press" style="padding:13px" data-act="sheet" data-v="prof"><div class="ava" style="width:48px;height:48px;font-size:18px;${avaStyle()}">${esc(initial())}</div><div class="lbl" style="font-size:16px">${esc(p?p.username:'')}<div class="sm mut" style="font-weight:500">Profil local · ${lb?'backup '+ago(lb):'fără backup încă'}</div></div><span class="mut">${ic('right',16)}</span></div>
   <div class="glass list">${it('g1','clock','Pauza grilelor făcute',COOL_LBL[P.cool]||'1 oră','sheet','cool')}${it('g2',P.theme==='dark'?'moon':'sun','Aspect',P.theme==='dark'?'Întunecat':'Luminos','theme')}${it('g5','target','Ținta zilnică',plural(P.goal,'element','elemente'),'sheet','goal')}${it('g7','cal','Data examenului',P.exam?examDateLbl():'nesetată','sheet','exam')}${it('g3','bell','Memento zilnic',P.notifOn?P.notifTime:'oprit','sheet','notif')}</div>
   <div class="glass list">${tg('Mod Rezidențiat','Grilele din Rezidențiat se joacă în modul examen','rezMode')}${tg('Vibrații la răspuns','Feedback scurt la corect și greșit','haptic')}${tg('Efecte vizuale complete','Sticlă cu blur și tranziții lungi; pe unele telefoane sunt sacadate','fxFull')}</div>
   <div class="glass list"><div class="it" data-act="sheet" data-v="upd"><div class="tile g3">${ic('download',16)}</div><div class="lbl">Actualizări<div class="xs mut" style="font-weight:500">${S.upd.state==='avail'?'Versiunea '+env.version+' · '+S.upd.latest+' disponibilă':'Versiunea '+env.version+' · din GitHub'}</div></div>${S.upd.state==='avail'?`<span class="pill acc">${S.upd.latest} nouă</span>`:''}<span class="mut">${ic('right',16)}</span></div>${it('g4','cloud','Backup și export',lb?ago(lb):'niciodată','sheet','bk')}</div>
   <div class="glass list"><div class="it" data-act="sheet" data-v="resetApp"><div class="tile g7">${ic('trash',16)}</div><div class="lbl" style="color:var(--bad)">Resetează aplicația<div class="xs mut" style="font-weight:500">Șterge toate profilurile, progresul și setările locale</div></div><span class="mut">${ic('right',16)}</span></div></div>
   <div class="xs mut" style="text-align:center;padding:6px 0 4px">StudyX mobil ${env.version}</div></div>`;
}
const PL=createPlanse({esc,ic,P,save,render:()=>render(),push:(v,p)=>push(v,p),toast:t=>toast(t),plural,buzz:ok=>buzz(ok),S,scr,head,emo,fGlyph,suggest,cut,cur,itemsByKeys:ks=>M.itemsByKeys(ks),weakKeys:()=>M.weakKeysRanked(),startItems:(a,b,c)=>startItems(a,b,c)});
const plbook=p=>PL.bookView(p),plchap=p=>PL.chapView(p),pltopic=p=>PL.topicView(p),plate=p=>PL.plateView(p),plquiz=p=>PL.grileView(p);
const VIEWS={panou,fac,rez,more,tree,folder,quiz,cards,stats,erori,sim,realizari,setari,plbook,plchap,pltopic,plate,plquiz};
const NOTAB=['quiz','cards','plate','plquiz'];

/* ---------- foi de jos ---------- */
function sheetHTML(){
  const s=S.sheet;let h='';
  const opt=(i,g,l,a,v,p)=>`<div class="it" data-act="${a}" data-v="${esc(v)}" data-p="${esc(p)}" data-t="${l}"><div class="tile ${g}">${ic(i,16)}</div><div class="lbl">${l}</div><span class="mut">${ic('right',16)}</span></div>`;
  if(s.k==='add'){const f=fById(s.p);const sc=f?f.s:'fac';const isBk=isBookId(s.p);const inCh=inBookChapter(s.p);h=`<div class="h2">Adaugă ${f?'în '+esc(f.n):'în Facultate'}</div><div class="glass list" style="margin-top:14px">${inCh?'':opt('folderplus','g3',isBk?'Capitol nou':f?'Subfolder nou':'Folder nou','newFolder',sc,s.p||'')}${opt('upload','g2','Importă grile (PDF, Word, text)','igOpen','',s.p||'')}${sc==='fac'&&!s.p?opt('cards','g5','Set de flashcarduri nou','qeOpen','c',''):''}${opt('cloud','g6','Backup de pe desktop','sheet','bk','')}</div>`}
  if(s.k==='cadd'){const f=fById(s.p);const locked=s.p&&inBookChapter(s.p)&&!isBookId(s.p);h=`<div class="h2">Adaugă ${f?'în '+esc(f.n):''}</div><div class="sm mut" style="margin:4px 0 0">La flashcarduri, în același folder ca grilele</div><div class="glass list" style="margin-top:14px">${opt('cards','g5','Pachet nou de carduri','qeOpen','c',s.p||'')}${locked?'':opt('folderplus','g3',f&&isBookId(f.id)?'Capitol nou':'Subfolder nou','newFolder',f?f.s:'fac',s.p||'')}</div>`}
  if(s.k==='rezAdd'){h=`<div class="h2">Adaugă în Rezidențiat</div><div class="glass list" style="margin-top:14px">${opt('folderplus','g7','Folder nou în Rezidențiat','newFolder','rez','rez')}${opt('upload','g2','Importă grile (PDF, Word, text)','igOpen','','rez')}${opt('cards','g5','Set de flashcarduri nou','qeOpen','c','rez')}${opt('cloud','g6','Backup de pe desktop','sheet','bk','')}</div>`}
  if(s.k==='nf'){const n=S.nf;const scope=n.scope;const skip=n.edit?M.folderDeepIds(n.edit):new Set();const opts=[{id:scope==='rez'?'rez':'',n:scope==='rez'?'Rezidențiat':'Facultate (sus)'}].concat(dv().F.filter(f=>f.s===scope&&!skip.has(f.id)&&!inBookChapter(f.id)).map(f=>({id:f.id,n:pathOf(f.id).join(' › '),h:chipLabel(f.id)})));
   h=`<div class="h2">${n.edit?'Editează folderul':scope==='rez'?'Folder nou în Rezidențiat':'Folder nou'}</div><div class="sm mut" style="margin:4px 0 14px">${n.edit?'Nume, pictogramă, culoare și locul lui':'Organizează-ți grilele în foldere'}</div>
   <div class="row" style="gap:10px"><span class="em fi" id="nf-prev" style="width:46px;height:46px;font-size:22px;--fc:${FCOL[n.c]};background:color-mix(in srgb,${FCOL[n.c]} 20%,transparent)">${nfGlyph(n)}</span><input class="field" id="nf-name" placeholder="ex. Cardiologie, Anul 5, Licență" value="${esc(n.name)}" autocomplete="off" aria-label="Numele folderului"></div>
   <div class="xs mut" id="nf-hint" style="margin:6px 2px 0;min-height:15px">${n.auto?'Pictogramă și culoare alese după nume. Le poți schimba.':''}</div>
   <div class="eyebrow" style="margin:12px 0 7px">Pictograma</div><div class="emo">${PICK.map(([k,e])=>`<button data-act="nfEmoji" data-v="${e}" class="${k===nfKey(n)?'on':''}" style="--fc:${FCOL[n.c]}" aria-label="Pictograma ${k}">${ic(k,19)}</button>`).join('')}</div>
   <div class="eyebrow" style="margin:14px 0 7px">Culoarea</div><div class="cols">${Object.entries(FCOL).map(([k,v])=>`<button data-act="nfCol" data-v="${k}" class="${k===n.c?'on':''}" style="background:${v}" aria-label="Culoarea ${k}"></button>`).join('')}</div>
   <div class="eyebrow" style="margin:14px 0 7px">Pune-l în</div><div class="chip-pick">${opts.map(o=>`<button class="chip ${o.id===n.parent?'on':''}" data-act="nfParent" data-v="${o.id}" style="max-width:100%;overflow:hidden;text-overflow:ellipsis">${o.h||esc(o.n)}</button>`).join('')}</div>
   <button class="btn" style="width:100%;margin-top:16px" data-act="nfCreate" ${n.name.trim()?'':'disabled'} id="nf-go">${ic(n.edit?'check':'folderplus',17)}${n.edit?'Salvează':'Creează folderul'}</button>
   ${n.edit?`<button class="btn ghost" style="width:100%;margin-top:8px;color:var(--bad)" data-act="sheet" data-v="fdel" data-p="${n.edit}">${ic('trash',17)}Șterge folderul</button>`:''}`}
  if(s.k==='fdel'){const f=M.folderInfo(s.p);h=f?`<div class="h2">Ștergi „${esc(f.n)}”?</div><div class="sm mut" style="margin:8px 2px 14px;line-height:1.5">Se șterg folderul${f.subfolders?`, ${plural(f.subfolders,'subfolder','subfoldere')}`:''} și ${plural(f.sets,'set','seturi')} din el. Statisticile rămân. Ai câteva secunde să anulezi.</div><button class="btn" style="width:100%;background:var(--bad);box-shadow:none" data-act="fDel" data-v="${f.id}">${ic('trash',17)}Șterge</button><button class="btn ghost" style="width:100%;margin-top:8px" data-act="closeSheet">Renunță</button>`:''}
  if(s.k==='sopt'){const o=S.so;const where=[{id:'',n:'Fără folder'}].concat(o.rez?[{id:'rez',n:'Rezidențiat'}]:[]).concat(dv().F.filter(f=>f.s===(o.rez?'rez':'fac')).map(f=>({id:f.id,n:pathOf(f.id).join(' › '),h:chipLabel(f.id)})));
   h=`<div class="row sb"><div class="h2">${o.kind==='c'?'Set de carduri':'Set de grile'}</div><span class="pill">${plural(o.n,o.kind==='c'?'card':'întrebare',o.kind==='c'?'carduri':'întrebări')}</span></div>
   <input class="field" id="so-title" value="${esc(o.title)}" autocomplete="off" aria-label="Titlul setului" style="margin-top:12px">
   <div class="eyebrow" style="margin:12px 0 7px">Folder</div><div class="chip-pick">${where.map(w=>`<button class="chip ${w.id===(o.folder||'')?'on':''}" data-act="soFolder" data-v="${w.id}" style="max-width:100%;overflow:hidden;text-overflow:ellipsis">${w.h||esc(w.n)}</button>`).join('')}</div>
   <button class="btn" style="width:100%;margin-top:16px" data-act="soSave">${ic('check',17)}Salvează</button>
   ${(()=>{const fl=M.setFlags(o.id);const tgs=(l,k)=>`<div class="it" style="cursor:default"><div class="lbl" style="font-size:14px">${l}</div><button class="tog ${fl[k]?'on':''}" data-act="soTog" data-v="${k}" role="switch" aria-checked="${fl[k]}" aria-label="${l}"></button></div>`;return `<div class="glass list" style="margin-top:12px">${o.kind==='q'?tgs('Amestecă întrebările','shuffleQuestions')+tgs('Amestecă variantele','shuffleAnswers'):''}${opt('star','g2',fl.pinned?'Scoate din fixate':'Fixează sus','soPin',o.id,'')}${opt('note','g6',fl.archived?'Scoate din arhivă':'Arhivează','soArch',o.id,'')}${opt('cards','g4','Duplică setul','soDup',o.id,'')}</div>`})()}
   <div class="glass list" style="margin-top:12px">${opt('pen','g3',o.kind==='c'?'Editează cardurile':'Editează întrebările','qeEdit',o.id,'')}${opt('play','g1',o.kind==='c'?'Repetă cardurile':'Joacă setul',o.kind==='c'?'startCards':'startQuiz',o.id,'')}</div>
   <button class="btn ghost" style="width:100%;margin-top:12px;color:var(--bad)" data-act="sheet" data-v="sdel" data-p="${o.id}">${ic('trash',17)}Șterge setul</button>`}
  if(s.k==='sdel'){const o=M.setInfo(s.p);h=o?`<div class="h2">Ștergi „${esc(o.title)}”?</div><div class="sm mut" style="margin:8px 2px 14px;line-height:1.5">Se șterge setul cu ${plural(o.n,o.kind==='c'?'card':'întrebare',o.kind==='c'?'carduri':'întrebări')}. Ai câteva secunde să anulezi.</div><button class="btn" style="width:100%;background:var(--bad);box-shadow:none" data-act="sDel" data-v="${o.id}">${ic('trash',17)}Șterge</button><button class="btn ghost" style="width:100%;margin-top:8px" data-act="closeSheet">Renunță</button>`:''}
  if(s.k==='qe'){const e=S.qe,card=e.kind==='c',cq=e.cur;
   const where=(e.rez?[{id:'rez',n:'Rezidențiat'}]:[{id:'',n:'Fără folder'}]).concat(dv().F.filter(f=>f.s===(e.rez?'rez':'fac')).map(f=>({id:f.id,n:pathOf(f.id).join(' › '),h:chipLabel(f.id)})));
   const list=e.qs.length?`<div class="eyebrow" style="margin:14px 0 7px">${card?'Cardurile setului':'Întrebările setului'}</div><div class="glass list" style="max-height:210px;overflow:auto">${e.qs.map((d,i)=>`<div class="it" data-act="qePick" data-v="${i}" style="${i===e.idx?'background:var(--acc-soft)':''}"><span class="pill" style="width:30px;justify-content:center">${i+1}</span><div class="lbl" style="font-size:13.5px;font-weight:500">${esc(cut(d.text,70))}</div><button class="iconbtn" data-act="qeDel" data-v="${i}" aria-label="Șterge întrebarea ${i+1}" style="width:30px;height:30px;background:none;box-shadow:none;border:0;color:var(--bad)">${ic('x',16)}</button></div>`).join('')}</div>`:'';
   h=`<div class="row sb"><div class="h2">${e.editId?(card?'Editează cardurile':'Editează setul'):(card?'Carduri noi':'Grile noi')}</div><span class="pill">${plural(e.qs.length,card?'card':'întrebare',card?'carduri':'întrebări')}</span></div>
   <input class="field" id="qe-title" placeholder="Titlul setului, ex. ${card?'Anemii':'Insuficiența cardiacă'}" value="${esc(e.title)}" autocomplete="off" aria-label="Titlul setului" style="margin-top:12px">
   <div class="eyebrow" style="margin:12px 0 7px">Folder</div><div class="chip-pick">${where.map(o=>`<button class="chip ${o.id===(e.folder||'')?'on':''}" data-act="qeFolder" data-v="${o.id}" style="max-width:100%;overflow:hidden;text-overflow:ellipsis">${o.h||esc(o.n)}</button>`).join('')}</div>
   ${list}<div class="eyebrow" style="margin:14px 0 7px">${e.idx!=null?`Editezi ${card?'cardul':'întrebarea'} ${e.idx+1}`:`${card?'Card nou':'Întrebare nouă'} (${e.qs.length+1})`}</div>
   <textarea class="field" id="qe-text" rows="3" placeholder="${card?'Fața cardului (întrebarea)':'Enunțul grilei'}" style="height:auto;padding:11px 14px;resize:none;line-height:1.4" aria-label="${card?'Fața cardului':'Enunțul'}">${esc(cq.text)}</textarea>
   ${card?`<textarea class="field" id="qe-back" rows="3" placeholder="Spatele cardului (răspunsul)" style="height:auto;padding:11px 14px;resize:none;line-height:1.4;margin-top:8px" aria-label="Răspunsul">${esc(cq.back)}</textarea>`
   :`<div class="xs mut" style="margin:8px 2px">Atinge litera ca să marchezi răspunsurile corecte.</div><div class="stack" style="gap:7px">${cq.opts.map((o,i)=>`<div class="row" style="gap:8px"><button class="opt glass ${cq.ok[i]?'right':''}" style="width:44px;padding:8px;justify-content:center;flex:none" data-act="qeOk" data-v="${i}" aria-label="Varianta ${LET[i]} corectă" aria-pressed="${!!cq.ok[i]}"><span class="L">${LET[i]}</span></button><input class="field" data-qe-opt="${i}" placeholder="Varianta ${LET[i]}${i>1?' (opțional)':''}" value="${esc(o)}" autocomplete="off" aria-label="Varianta ${LET[i]}"></div>`).join('')}</div>
   <textarea class="field" id="qe-expl" rows="2" placeholder="Explicație (opțional)" style="height:auto;padding:11px 14px;resize:none;line-height:1.4;margin-top:8px" aria-label="Explicație">${esc(cq.expl)}</textarea>`}
   <div class="grid2" style="margin-top:14px"><button class="btn ghost" data-act="qeAdd">${ic(e.idx!=null?'check':'plus',16)}${e.idx!=null?'Actualizează':card?'Încă un card':'Adaugă încă una'}</button><button class="btn" data-act="qeSave">${ic('check',16)}Salvează setul</button></div>`}
  if(s.k==='ach'){const a=ACH.find(x=>x.id===s.p);const d=achDone(a);const pc=Math.min(100,Math.round(achCur(a)/a.goal*100));h=`<div class="col" style="align-items:center;text-align:center;gap:8px;isolation:isolate"><div class="medal ${d?'got':'lock'}" style="--mc:${a.mc};--p:${pc};width:84px;height:84px;font-size:38px"><span>${a.e}</span></div><div class="h2" style="margin-top:6px">${a.n}</div><div class="sm mut">${a.d}</div><div class="row" style="gap:8px;margin-top:4px"><span class="xp">+${a.xp} XP</span>${d?'<span class="pill ok">Obținută</span>':`<span class="pill">${Math.min(achCur(a),a.goal)} din ${a.goal}</span>`}</div></div>${d?'':`<div class="bar" style="margin-top:14px;height:8px"><i style="width:${pc}%;background:${a.mc}"></i></div>`}<button class="btn ${d?'ghost':''}" style="width:100%;margin-top:16px" data-act="${d?'closeSheet':'tab'}" data-v="${a.cat==='rez'?'rez':'fac'}">${d?'Închide':'Lucrează la ea'}</button>`}
  if(s.k==='upd'){const u=S.upd;const st=u.state,rc=!!u.rechecking;
   const step=st==='checking'?0:st==='avail'?1:st==='dl'?1:st==='ready'||st==='perm'?2:st==='done'?3:0;
   const steps=['Verificare','Descărcare','Instalare'];
   const title=rc?'Se verifică...':st==='done'?'Aplicația este la zi':st==='checking'?'Se verifică...':st==='avail'?'Actualizare disponibilă':st==='dl'?'Se descarcă...':st==='ready'?'Gata de instalare':st==='perm'?'Mai e un pas':st==='err'?'Nu am putut verifica':'Actualizări';
   const chkBtn=lbl=>`<button class="btn ghost" style="width:100%;margin-top:${st==='avail'?8:12}px" data-act="updCheck" ${rc?'disabled':''}><span class="${rc?'spin':''}" style="display:inline-grid;place-items:center">${ic('refresh',16)}</span>${rc?'Se verifică pe GitHub...':lbl}</button>`;
   const top=`<div class="row" style="gap:12px"><div class="tile g6" style="width:44px;height:44px">${ic('github',22)}</div><div style="flex:1"><div class="h2">${title}</div><div class="sm mut">Versiunea instalată: ${env.version} · din GitHub, separat de desktop</div></div></div>
   <div class="row" style="gap:6px;margin-top:14px">${steps.map((n,i)=>`<div style="flex:1"><div class="bar" style="height:4px"><i class="${rc&&i===0?'bar-pulse':''}" style="width:${rc?(i===0?65:0):i<step||st==='done'?100:i===step&&st==='checking'?50:i===step&&st==='dl'?Math.max(4,u.pct||0):0}%"></i></div><div class="xs ${(!rc&&(i<step||st==='done'))||(rc&&i===0)?'b':'mut'}" style="margin-top:4px">${n}</div></div>`).join('')}</div>`;
   let body='';
   if(st==='avail')body=`<div class="glass" style="padding:13px;margin-top:14px"><div class="row sb"><div class="b">StudyX ${esc(u.latest)}</div><span class="pill acc">nouă</span></div><div class="xs mut" style="margin:2px 0 8px">${esc(u.date||'')}${u.size?' · '+esc(u.size):''}</div>${u.notes&&u.notes.length?`<ul class="chlog">${u.notes.map(n=>`<li>${esc(n)}</li>`).join('')}</ul>`:''}</div><button class="btn" style="width:100%;margin-top:14px" data-act="updGo" ${rc?'disabled':''}>${ic('download',17)}${env.canSelfUpdate?'Descarcă și instalează':'Descarcă noua versiune'}</button>${u.dlErr?`<div class="sm" style="margin-top:10px;color:var(--bad);text-align:center;line-height:1.4">${esc(u.dlErr)}</div>`:''}${chkBtn('Verifică din nou')}<div class="xs mut" style="text-align:center;margin-top:10px;line-height:1.4">${env.canSelfUpdate?'Se descarcă din GitHub în aplicație; Android îți cere confirmarea instalării. Datele tale rămân pe telefon.':'Se descarcă în browser; Android îți cere confirmarea instalării. Datele tale rămân pe telefon.'}</div>`;
   if(st==='dl')body=`<div class="col" style="align-items:center;gap:10px;padding:22px 0 6px"><div class="num" style="font-size:30px">${u.pct>=0?(u.pct||0)+'%':'...'}</div><div class="bar" style="width:100%;height:8px"><i style="width:${Math.max(3,u.pct||0)}%"></i></div><div class="sm mut">StudyX ${esc(u.latest)}${u.size?' · '+esc(u.size):''}, din GitHub</div></div>`;
   if(st==='ready')body=`<div class="col" style="align-items:center;text-align:center;gap:8px;padding:16px 0 4px"><div class="tile g2" style="width:56px;height:56px;border-radius:50%">${ic('check',28)}</div><div class="b">StudyX ${esc(u.latest)} e descărcat și verificat</div><div class="sm mut" style="line-height:1.4">Aceeași aplicație, aceeași semnătură, versiune mai nouă. Datele rămân pe telefon.</div></div><button class="btn" style="width:100%;margin-top:12px" data-act="updInstall">${ic('download',17)}Instalează acum</button>`;
   if(st==='perm')body=`<div class="sm" style="margin-top:14px;line-height:1.5">Android cere o singură dată permisiunea <b>Instalează aplicații necunoscute</b> pentru StudyX. Deschide Setări, activează comutatorul, apoi revino aici.</div><button class="btn" style="width:100%;margin-top:14px" data-act="updPerm">${ic('right',16)}Deschide Setări</button><button class="btn ghost" style="width:100%;margin-top:8px" data-act="updInstall">Am activat, instalează</button>`;
   if(st==='checking')body=`<div class="col" style="align-items:center;gap:10px;padding:26px 0"><span class="spin" style="color:var(--acc)">${ic('loader',30)}</span><div class="sm mut">Caut pe GitHub, în studyx-mobil-releases...</div></div>`;
   if(st==='done')body=`<div class="col" style="align-items:center;text-align:center;gap:8px;padding:18px 0 4px"><div class="tile g2" style="width:56px;height:56px;border-radius:50%">${ic('check',28)}</div><div class="b">Ai ultima versiune</div><div class="sm mut">Verific singur la pornire și îți spun când apare ceva nou.</div></div>${WHATSNEW[env.version]?`<div class="glass" style="padding:13px;margin-top:12px"><div class="eyebrow">Ce e nou în ${esc(env.version)}</div><ul class="chlog" style="margin-top:6px">${WHATSNEW[env.version].map(n=>`<li>${esc(n)}</li>`).join('')}</ul></div>`:''}${chkBtn('Verifică actualizările')}`;
   if(st==='err'||st==='idle')body=`<div class="col" style="align-items:center;text-align:center;gap:8px;padding:18px 0 4px"><div class="sm mut">${st==='err'?esc(u.error||'Fără conexiune la GitHub.'):'Nu am verificat încă.'}</div></div>${chkBtn('Verifică actualizările')}`;
   h=top+body}
  if(s.k==='dup'){const n=M.duplicateCount();h=`<div class="h2">${plural(n,'întrebare duplicată','întrebări duplicate')}</div><div class="sm mut" style="margin:6px 0 14px;line-height:1.45">Același enunț apare în mai multe seturi. Unirea lor (cu păstrarea statisticilor) se face deocamdată pe desktop.</div><button class="btn ghost" style="width:100%" data-act="closeSheet">Am înțeles</button>`}
  if(s.k==='prof'){const ps=D.listProfiles(),a=prof();h=`<div class="h2">Profiluri pe acest telefon</div><div class="sm mut" style="margin:4px 0 12px">Fiecare profil are grilele, cardurile și progresul lui.</div>
   <div class="glass list">${ps.map(p=>`<div class="it" data-act="profPick" data-v="${p.id}"><div class="ava" style="width:34px;height:34px;font-size:14px;box-shadow:none;${p.gradient?'background:'+p.gradient:''}">${esc((p.username[0]||'?').toUpperCase())}</div><div class="lbl">${esc(p.username)}<div class="xs mut" style="font-weight:500">creat ${new Date(p.createdAt).toLocaleDateString('ro-RO')}</div></div>${a&&a.id===p.id?`<span class="pill ok">${ic('check',12)}activ</span>`:`<span class="mut">${ic('right',16)}</span>`}</div>`).join('')}</div>
   ${a?`<div class="eyebrow" style="margin:16px 0 7px">Redenumește profilul activ</div><div class="row" style="gap:8px"><input class="field" id="pr" value="${esc(S.prName!=null?S.prName:a.username)}" autocomplete="off" aria-label="Numele profilului"><button class="btn ghost" style="flex:none" data-act="profRename">Salvează</button></div>`:''}
   <div class="eyebrow" style="margin:16px 0 7px">Profil nou</div><div class="row" style="gap:8px"><input class="field" id="pn" placeholder="Nume" value="${esc(S.wname)}" autocomplete="off" aria-label="Numele profilului nou"><button class="btn" style="flex:none" data-act="profCreate" id="pgo">Creează</button></div>
   ${ps.filter(p=>!a||p.id!==a.id).length?`<div class="eyebrow" style="margin:16px 0 7px">Șterge un profil</div><div style="display:flex;gap:7px;flex-wrap:wrap">${ps.filter(p=>!a||p.id!==a.id).map(p=>`<button class="chip" style="color:var(--bad)" data-act="sheet" data-v="pdel" data-p="${p.id}">${ic('trash',13)} ${esc(p.username)}</button>`).join('')}</div>`:''}`}
  if(s.k==='cnt'){const c=S.cnt;const all=M.itemsFor(c.key,'q').items;const fresh=freshOf(all);const win=COOL_MS[P.cool]||0;const sizes=[10,20,50].filter(n=>n<fresh.length);
   h=`<div class="h2">Câte grile faci?</div><div class="sm mut" style="margin:4px 0 14px;line-height:1.45">${esc(cut(c.label,60))} · ${plural(all.length,'grilă','grile')}${win?`. ${fresh.length===all.length?'Niciuna făcută':`${plural(fresh.length,'nefăcută','nefăcute')}`} în ultima ${COOL_LBL[P.cool]==='1 oră'?'oră':COOL_LBL[P.cool]==='1 zi'?'zi':'săptămână'}.`:''}</div>
   ${fresh.length?`<div class="grid2">${sizes.map(n=>`<button class="btn ghost" data-act="cntGo" data-v="${n}">${n}</button>`).join('')}<button class="btn" data-act="cntGo" data-v="${fresh.length}" style="${sizes.length%2?'':'grid-column:1/-1'}">Toate (${fresh.length})</button></div>`
   :`<div class="glass" style="padding:14px;text-align:center"><div class="b">Le-ai făcut pe toate recent</div><div class="sm mut" style="margin-top:4px">Revin ${(()=>{const t=nextBack(all);const m=Math.max(1,Math.round((t-Date.now())/60000));return m<60?`în ${plural(m,'minut','minute')}`:m<1440?`în ${plural(Math.round(m/60),'oră','ore')}`:`în ${plural(Math.round(m/1440),'zi','zile')}`})()}.</div></div><button class="btn" style="width:100%;margin-top:12px" data-act="cntAny">${ic('refresh',16)}Fă-le oricum</button>`}
   ${win&&fresh.length&&fresh.length<all.length?`<button class="btn ghost sm" style="width:100%;margin-top:10px" data-act="cntAny">Include și cele făcute recent (${all.length})</button>`:''}`}
  if(s.k==='cool'){h=`<div class="h2">Pauza grilelor făcute</div><div class="sm mut" style="margin:4px 0 14px;line-height:1.45">O grilă pe care ai verificat-o nu ți se mai recomandă când alegi câte grile faci dintr-un set, până trece pauza. Se ține minte pe profil, și după repornire.</div>
   <div class="row" style="gap:8px;flex-wrap:wrap">${Object.keys(COOL_MS).map(k=>`<button class="chip ${P.cool===k?'on':''}" data-act="setCool" data-v="${k}">${COOL_LBL[k][0].toUpperCase()+COOL_LBL[k].slice(1)}</button>`).join('')}</div>
   <button class="btn ghost" style="width:100%;margin-top:16px" data-act="coolReset">${ic('refresh',16)}Uită grilele făcute până acum</button>`}
  if(s.k==='rev'){const Q=S.q,i=+s.p,it=Q.items[i];if(it){const q=it.q,cor=M.correctIdx(q),sel=Q.ans[i]||[];const okRev=cor.every(j=>sel.includes(j))&&sel.length===cor.length;const plLink=PL.qLink(it.quizId,q.id,okRev);h=`<div class="eyebrow">Grila ${i+1} · ${esc(cut(it.setTitle,40))}</div><div class="b" style="font-size:16px;line-height:1.35;margin:6px 0 12px">${esc(q.text)}</div>
   <div class="stack" style="gap:7px">${q.options.map((o,j)=>{const c=cor.includes(j),me=sel.includes(j);return `<div class="opt glass ${c&&me?'right':me?'wrong':c?'miss':''}" style="cursor:default"><span class="L">${LET[j]}</span><span style="flex:1">${esc(o.text)}</span>${me?'<span class="xs b">ales</span>':''}</div>`}).join('')}</div>
   <div class="sm" style="margin-top:12px;line-height:1.5">${q.explanation?renderSmartExpl({q,sel,cor,openMore:!!S.revMore,toggleAct:'revMore',esc,ic,plural,planseLinkHTML:plLink}):`<span class="mut">Fără explicație în set.</span>${plLink}`}</div>
   <button class="btn" style="width:100%;margin-top:14px" data-act="closeSheet">Închide</button>`}}
  if(s.k==='ig'){const g=S.ig||{};const where=[{id:'',n:'Fără folder'},{id:'rez',n:'Rezidențiat'}].concat(dv().F.map(f=>({id:f.id,n:(f.s==='rez'?'Rez › ':'')+pathOf(f.id).join(' › ')})));
   if(!g.ex)h=`<div class="h2">Importă grile</div><div class="sm mut" style="margin:6px 0 12px;line-height:1.45">Din PDF, Word (.docx) sau text, cu același cititor ca pe desktop. Dacă formatul nu e recunoscut și ai o cheie AI, le citește AI-ul.</div>
    <button class="btn" style="width:100%" data-act="igFile" ${g.busy?'disabled':''}>${ic('upload',17)}Alege un fișier</button>
    <div class="eyebrow" style="margin:16px 0 7px">Sau lipește textul</div><textarea class="field" id="ig-text" rows="6" placeholder="1. Enunț...\nA. ...\nB. ...\nRăspuns: A, C" style="height:auto;padding:11px 14px;resize:none;line-height:1.4">${esc(g.text||'')}</textarea>
    <button class="btn ghost" style="width:100%;margin-top:9px" data-act="igText" ${g.busy?'disabled':''}>${g.busy?'Citesc…':'Citește grilele din text'}</button>${g.msg?`<div class="xs mut" style="margin-top:8px">${esc(g.msg)}</div>`:''}`;
   else{const st=g.ex.stats;h=`<div class="h2">${plural(st.total,'grilă găsită','grile găsite')}</div><div class="sm mut" style="margin:6px 0 12px;line-height:1.45">${st.withAnswer} cu răspuns${st.needsReview?`, ${st.needsReview} de verificat`:''}${g.ex.dedupe&&g.ex.dedupe.removed&&g.ex.dedupe.removed.length?`, ${g.ex.dedupe.removed.length} duplicate scoase`:''}.${g.ex.perFile.filter(f=>f.error).map(f=>' '+esc(f.error)).join('')}</div>
    ${st.total?`<input class="field" id="ig-title" value="${esc(g.title||'')}" placeholder="Titlul setului" aria-label="Titlul setului"><div class="eyebrow" style="margin:12px 0 7px">Folder</div><div class="chip-pick">${where.map(o=>`<button class="chip ${o.id===(g.folder||'')?'on':''}" data-act="igFolder" data-v="${o.id}" style="max-width:100%;overflow:hidden;text-overflow:ellipsis">${o.h||esc(o.n)}</button>`).join('')}</div>
    <div class="glass list" style="margin-top:12px;max-height:200px;overflow:auto">${g.ex.questions.slice(0,30).map((q,i)=>`<div class="it" style="cursor:default"><span class="pill" style="width:30px;justify-content:center">${i+1}</span><div class="lbl" style="font-size:13px;font-weight:500">${esc(cut(q.text,90))}${q.answerSource==='none'?' <span class="pill warn">fără răspuns</span>':''}</div></div>`).join('')}</div>
    <div class="grid2" style="margin-top:12px"><button class="btn ghost" data-act="igReset">Altul</button><button class="btn" data-act="igSave">${ic('check',16)}Salvează setul</button></div>`:`<button class="btn ghost" style="width:100%" data-act="igReset">Încearcă alt fișier</button>`}`}}
  if(s.k==='pdel'){const pr=D.listProfiles().find(x=>x.id===s.p);h=pr?`<div class="h2">Ștergi profilul „${esc(pr.username)}”?</div><div class="sm mut" style="margin:8px 2px 14px;line-height:1.5">Se șterg de pe telefon grilele, folderele și progresul lui. Nu se poate anula; fă întâi un backup dacă vrei să le păstrezi.</div><button class="btn" style="width:100%;background:var(--bad);box-shadow:none" data-act="profDel" data-v="${pr.id}">${ic('trash',17)}Șterge profilul</button><button class="btn ghost" style="width:100%;margin-top:8px" data-act="sheet" data-v="prof">Renunță</button>`:''}
  if(s.k==='notif'){const now=new Date();const pv=reminderOpts(0,now);h=`<div class="h2">Memento zilnic</div><div class="sm mut" style="margin:4px 0 14px;line-height:1.45">Un mesaj scurt pe zi, cu ce ai de făcut: greșeli de recuperat, tema zilei, zilele până la examen. Dacă ți-ai atins deja ținta, în ziua aceea nu te deranjează.</div>
   <div class="glass list"><div class="it" data-act="notifTog"><div class="lbl">Trimite-mi un memento<div class="xs mut" style="font-weight:500">${N.notifSupported?'Pe acest telefon':'Merge în aplicația de pe telefon; aici vezi doar cum arată'}</div></div><button class="tog ${P.notifOn?'on':''}" type="button" role="switch" aria-checked="${!!P.notifOn}" aria-label="Memento zilnic"></button></div>
   <div class="it" style="cursor:default"><div class="lbl">Ora</div><input type="time" id="notif-time" class="field" value="${esc(P.notifTime)}" aria-label="Ora mementoului" style="width:120px;height:40px;color-scheme:${P.theme==='dark'?'dark':'light'}"></div></div>
   ${S.notifHint?`<div class="notif-hint" role="alert">${esc(S.notifHint)}</div>`:''}
   <div class="eyebrow" style="margin:14px 0 7px">Așa arată</div><div class="notif-prev"><div class="row" style="gap:7px"><span class="np-ic">${LOGO}</span><span class="xs b">StudyX</span><span class="xs mut">· ${esc(P.notifTime)}</span></div><div class="b sm" style="margin-top:7px">${esc(pv.title)}</div><div class="sm mut" style="margin-top:2px;line-height:1.35">${esc(pv.body)}</div></div>
   <button class="btn" style="width:100%;margin-top:14px" data-act="notifSave">${ic('check',17)}Salvează</button>`}
  if(s.k==='combo'){const B=S.cb;const sim=B.mode==='sim';
   const rf=dv().F.filter(f=>f.p==='rez'&&countQDeep(f.id,'q')>0);
   const on=id=>B.sel.includes(id);const anc=id=>{let f=fById(id);while(f&&f.p&&f.p!=='rez'){if(B.sel.includes(f.p))return true;f=fById(f.p)}return false};
   const row=(f,d)=>{const sub=kids(f.id).filter(k=>countQDeep(k.id,'q')>0);const chk=on(f.id)||anc(f.id);const open=B.open.includes(f.id);const col=FCOL[f.c]||FCOL.blue;
     return `<div class="cb-row" style="padding-left:${8+d*20}px"><button class="cb-chk ${chk?'on':''}" data-act="cbTog" data-v="${f.id}" role="checkbox" aria-checked="${chk}" aria-label="${esc(f.n)}">${chk?ic('check',14):''}</button><span class="em fi cb-em" style="--fc:${col};background:color-mix(in srgb,${col} 16%,transparent)">${fGlyph(f,15)}</span><button class="cb-n" data-act="${sub.length&&!isBookId(f.id)?'cbOpen':'cbTog'}" data-v="${f.id}"><span>${esc(f.n)}</span><span class="xs mut">${countQDeep(f.id,'q')}</span></button>${sub.length&&!isBookId(f.id)?`<button class="cb-x ${open?'open':''}" data-act="cbOpen" data-v="${f.id}" aria-label="Arată temele">${ic('right',15)}</button>`:''}</div>${(isBookId(f.id)||open)?sub.map(k=>row(k,d+1)).join(''):''}`};
   const r={folders:B.sel,filter:sim?'all':B.filter,type:sim?'mix':B.type,n:null};const cnt=B.sel.length?(sim?M.simAvailable(B.sel):M.comboItems(r).count):0;
   const chips=(lbls,key)=>`<div class="row" style="gap:6px;flex-wrap:wrap">${Object.entries(lbls).map(([k,l])=>`<button class="chip ${String(B[key])===String(k)?'on':''}" data-act="cbSet" data-v="${key}" data-p="${k}">${l}</button>`).join('')}</div>`;
   const take=Math.min(cnt,B.n||cnt);
   h=`<div class="row sb"><div class="h2">${sim?'Simulare pe capitole':'Set combinat'}</div>${B.sel.length?`<span class="pill acc">${plural(cnt,'grilă','grile')}</span>`:''}</div><div class="sm mut" style="margin:4px 0 12px;line-height:1.4">${sim?'Bifează capitolele sau temele din care vrei simularea.':'Bifează capitolele sau temele pe care le amesteci.'}</div>
   <div class="glass cb-tree">${rf.map(f=>row(f,0)).join('')||'<div class="sm mut" style="padding:12px">Nu ai grile în Rezidențiat încă.</div>'}</div>
   ${sim?`<div class="eyebrow" style="margin:14px 0 7px">Câte grile</div><div class="grid2" style="grid-template-columns:repeat(3,1fr);gap:8px">${[50,100,200].map(n=>`<button class="btn ${n===200?'':'ghost'}" data-act="cbSim" data-v="${n}" ${cnt?'':'disabled'} style="flex-direction:column;gap:0;height:54px;${n===200?'background:linear-gradient(135deg,var(--racc),var(--racc2));box-shadow:none':''}"><span>${cnt?Math.min(n,cnt):n} grile</span><span class="xs" style="opacity:.8;font-weight:600">${Math.round((cnt?Math.min(n,cnt):n)*1.2)} min</span></button>`).join('')}</div>`
   :`<div class="eyebrow" style="margin:14px 0 7px">Ce grile</div>${chips(CB_F,'filter')}<div class="eyebrow" style="margin:12px 0 7px">Tipul</div>${chips(CB_T,'type')}<div class="eyebrow" style="margin:12px 0 7px">Câte</div>${chips({20:'20',50:'50',100:'100',0:'Toate'},'n')}
   <button class="btn" style="width:100%;margin-top:16px" data-act="cbStart" ${cnt?'':'disabled'}>${ic('play',15)}Începe${cnt?` (${plural(take,'grilă','grile')})`:''}</button>
   <button class="btn ghost" style="width:100%;margin-top:8px" data-act="cbSave" ${B.sel.length?'':'disabled'}>${ic('star',15)}Salvează combinația</button>`}`}
  if(s.k==='exnav'){const Q=S.q;h=`<div class="row sb"><div class="h2">Grilele simulării</div><span class="pill">${Q.items.filter((_,i)=>Q.ans[i]&&Q.ans[i].length).length}/${Q.items.length}</span></div><div class="row xs mut" style="gap:12px;margin:6px 0 12px"><span><i class="exl a"></i>rezolvată</span><span><i class="exl f"></i>marcată</span><span><i class="exl"></i>nerezolvată</span></div><div class="exgrid" style="max-height:52vh;overflow:auto">${Q.items.map((_,i)=>`<button class="${Q.ans[i]&&Q.ans[i].length?'a':''} ${Q.flags&&Q.flags[i]?'f':''} ${i===Q.i?'cur':''}" data-act="exGo" data-v="${i}">${i+1}</button>`).join('')}</div>`}
  if(s.k==='exsub'){const Q=S.q;const un=Q.items.map((_,i)=>i).filter(i=>!(Q.ans[i]&&Q.ans[i].length));const fl=Q.items.map((_,i)=>i).filter(i=>Q.flags&&Q.flags[i]);
   h=`<div class="h2">Predai simularea?</div><div class="sm mut" style="margin:6px 2px 12px;line-height:1.45">${un.length?`Ai ${plural(un.length,'grilă nerezolvată','grile nerezolvate')}; ele iau 0 puncte.`:'Ai răspuns la toate grilele.'}${fl.length?` ${plural(fl.length,'grilă marcată','grile marcate')} pentru revenire.`:''}</div>
   ${un.length?`<div class="eyebrow" style="margin-bottom:7px">Nerezolvate</div><div class="exgrid" style="max-height:120px;overflow:auto">${un.slice(0,80).map(i=>`<button data-act="exGo" data-v="${i}">${i+1}</button>`).join('')}</div>`:''}
   ${fl.length?`<div class="eyebrow" style="margin:10px 0 7px">Marcate</div><div class="exgrid" style="max-height:90px;overflow:auto">${fl.map(i=>`<button class="f" data-act="exGo" data-v="${i}">${i+1}</button>`).join('')}</div>`:''}
   <button class="btn" style="width:100%;margin-top:16px;background:linear-gradient(135deg,var(--racc),var(--racc2));box-shadow:none" data-act="exSubmit">${ic('check',17)}Predă și vezi punctajul</button><button class="btn ghost" style="width:100%;margin-top:8px" data-act="closeSheet">Continuă simularea</button>`}
  if(s.k==='exam'){const n=new Date();const today=`${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`;h=`<div class="h2">Data examenului</div><div class="sm mut" style="margin:4px 0 14px;line-height:1.45">Panoul îți arată câte zile mai ai și câte grile de Rezidențiat pe zi ca să termini banca. Data rămâne doar pe acest telefon.</div>
   <input class="field" type="date" id="exam-date" value="${esc(P.exam||'')}" min="${today}" aria-label="Data examenului" style="color-scheme:${P.theme==='dark'?'dark':'light'}">
   <button class="btn" style="width:100%;margin-top:14px" data-act="examSave">${ic('check',17)}Salvează</button>
   ${P.exam?`<button class="btn ghost" style="width:100%;margin-top:8px" data-act="examClear">${ic('x',16)}Șterge data</button>`:''}`}
  if(s.k==='goal'){h=`<div class="h2">Ținta zilnică</div><div class="sm mut" style="margin:4px 0 14px">Câte grile și carduri vrei să lucrezi pe zi. Inelul de pe Panou se umple după ea.</div><div class="row" style="gap:8px;flex-wrap:wrap">${[20,40,60,100,150].map(g=>`<button class="chip ${P.goal===g?'on':''}" data-act="setGoal" data-v="${g}">${g}</button>`).join('')}</div>`}
  if(s.k==='bk'){const p=prof();const lb=p&&P.lastBackup[p.id];const O=dv().O;h=`<div class="row" style="gap:12px"><div class="tile g4" style="width:44px;height:44px">${ic('cloud',22)}</div><div style="flex:1"><div class="h2">Backup și export</div><div class="sm mut">${lb?'Ultimul backup '+ago(lb):'Nu ai făcut încă un backup'}</div></div></div>
   <div class="sm mut" style="margin:12px 2px;line-height:1.5">Fișierul are același format ca backup-ul de pe desktop: îl poți importa în StudyX pe calculator și invers. Conține ${plural(dv().Q.length,'set','seturi')}, ${plural(dv().F.length,'folder','foldere')} și progresul (${plural(O.quizAnswers+O.cardReviews,'răspuns','răspunsuri')}).</div>
   <button class="btn" style="width:100%" data-act="bkExport">${ic('download',17)}Exportă backup</button>
   <button class="btn ghost" style="width:100%;margin-top:8px" data-act="bkImport">${ic('upload',17)}Importă din fișier</button>
   <div class="xs mut" style="text-align:center;margin-top:10px;line-height:1.45">La import alegi: <b>unire</b> cu ce ai pe telefon (după ID-uri, câștigă varianta mai nouă) sau <b>înlocuire</b>. Îți arăt ce se schimbă înainte.</div>`}
  if(s.k==='imp'){const m=D.backupSummary(s.b);const p=prof();const mp=S.mergePlan;h=`<div class="h2">Ce faci cu backup-ul?</div><div class="glass" style="padding:13px;margin-top:12px"><div class="b">${m.name?esc(m.name):'Backup StudyX'}${m.date?` · ${new Date(m.date).toLocaleDateString('ro-RO')}`:''}</div><div class="sm mut" style="margin-top:3px">${plural(m.sets,'set','seturi')} · ${plural(m.folders,'folder','foldere')} · ${plural(m.answered,'întrebare lucrată','întrebări lucrate')}</div></div>
   ${mp?`<div class="glass" style="padding:13px;margin-top:10px"><div class="eyebrow">Unire cu profilul ${esc(p?p.username:'')}</div><div class="sm" style="margin-top:6px;line-height:1.6">${plural(mp.setsNew,'set nou','seturi noi')} · ${plural(mp.setsUpdated,'set actualizat','seturi actualizate')} (mai noi în fișier)<br>${plural(mp.setsKept,'set rămâne','seturi rămân')} cum e pe telefon · ${plural(mp.foldersNew,'folder nou','foldere noi')}<br>${plural(mp.statsNewer,'statistică mai nouă','statistici mai noi')} · ${plural(mp.sessionsNew,'sesiune','sesiuni')} · ${plural(mp.notesNew,'notiță nouă','notițe noi')}${mp.notesConflict?` (${mp.notesConflict} diferite: rămân cele de pe telefon)`:''}</div></div>
   <button class="btn" style="width:100%;margin-top:12px" data-act="bkMerge">${ic('check',17)}Unește (recomandat)</button>`:''}
   <div class="sm mut" style="margin:12px 2px;line-height:1.5">Sau <b>înlocuiește tot</b>: grilele, folderele, statisticile și notițele profilului <b>${esc(p?p.username:'')}</b> devin cele din fișier. Păstrez o copie a datelor de acum.</div>
   <button class="btn ghost" style="width:100%" data-act="bkApply">${ic('refresh',17)}Înlocuiește tot</button><button class="btn ghost" style="width:100%;margin-top:8px" data-act="closeSheet">Renunță</button>`}
  if(s.k==='resetApp'){h=`<div class="h2">Resetezi aplicația?</div><div class="sm mut" style="margin:8px 2px 14px;line-height:1.5">Se șterg toate profilurile, seturile create de tine, statisticile și setările de pe telefon. Banca de grile, carduri și planșe se va reîncărca curat când creezi un profil nou.</div><button class="btn ghost" style="width:100%;margin-bottom:8px" data-act="bkExport">${ic('download',17)}Exportă backup întâi</button><button class="btn" style="width:100%;background:var(--bad);box-shadow:none" data-act="resetAppConfirm">${ic('trash',17)}Da, resetează tot</button><button class="btn ghost" style="width:100%;margin-top:8px" data-act="closeSheet">Renunță</button>`}
  return h;
}
const STORY_CHROME=()=>{const st=SL[S.story],sl=S.slides[S.sl];
 return `<div class="segs">${S.slides.map((_,j)=>`<i class="${j<S.sl?'done':j===S.sl?(sl.quiz||sl.hold?'cur hold':'cur'):''}"><b></b></i>`).join('')}</div>
 <div class="row sb" style="margin-top:12px;position:relative;z-index:3"><div class="row" style="gap:9px"><span class="ava" style="width:30px;height:30px;font-size:12px;background:rgba(255,255,255,.22);backdrop-filter:blur(8px);box-shadow:0 1px 0 rgba(255,255,255,.35) inset">${ic(st.i,15)}</span><div><div style="font-size:13.5px;font-weight:700;line-height:1.1">${st.l}</div><div style="font-size:10.5px;opacity:.72">${S.story+1} din ${SL.length} · ${sl.quiz?'răspunde, apoi atinge dreapta':'atinge marginile sau glisează'}</div></div></div><button class="story-x press" data-act="closeStory" aria-label="Închide">${ic('x',20)}</button></div>`};
const STORY_SLIDE=()=>`<div class="content ${S.stNoAnim?'noanim':S.storyDir>0?'s-in-r':S.storyDir<0?'s-in-l':''}">${S.slides[S.sl].h()}</div>`;
const storySi=()=>`${S.story}:${S.sl}:${S.stRev}`;
const STORYH=()=>`<div class="story story-in ${SL[S.story].gold?'gold':''}" data-si="${storySi()}" style="background:${SL[S.story].bg}"><div class="story-chrome">${STORY_CHROME()}</div><div class="tapL" data-act="storyNav" data-v="-1"></div><div class="tapR" data-act="storyNav" data-v="1"></div><div class="story-stage">${STORY_SLIDE()}</div></div>`;

function celebrateHTML(){const L=level();return `<div class="celebrate" role="dialog" aria-label="Felicitări"><canvas id="conf"></canvas><div class="ccard"><div class="big">🎯</div><div class="eyebrow" style="color:#db2777">Insignă nouă</div><div class="h2" style="font-size:23px;margin-top:4px">Felicitări, ${esc(firstName())}!</div><div style="font-size:14.5px;line-height:1.45;margin:8px 0 12px">Ai rezolvat <b>100 de grile</b>. Primele 100 sunt cele mai grele, de aici merge din ce în ce mai ușor.</div><span class="xp">+50 XP · nivelul ${L.lvl}</span><div class="stack" style="margin-top:18px;gap:8px"><button class="btn" data-act="celebAch">${ic('trophy',17)}Vezi realizările</button><button class="btn ghost" data-act="celebClose">Continuă</button></div></div></div>`}
function confetti(id='conf',n=120){const c=document.getElementById(id);if(!c||matchMedia('(prefers-reduced-motion: reduce)').matches)return;const r=c.getBoundingClientRect();c.width=r.width*2;c.height=r.height*2;const x=c.getContext('2d');x.scale(2,2);
 const cols=['#f59e0b','#ec4899','#8b5cf6','#22c55e','#38bdf8','#ef4444'];const P_=Array.from({length:n},()=>({x:r.width/2,y:r.height*.42,vx:(Math.random()-.5)*9,vy:-Math.random()*9-3,s:4+Math.random()*5,c:cols[Math.random()*6|0],a:Math.random()*6,va:(Math.random()-.5)*.3,round:Math.random()<.3}));
 let t=0;(function f(){if(!document.getElementById(id))return;x.clearRect(0,0,r.width,r.height);P_.forEach(p=>{p.vy+=.22;p.vx*=.99;p.x+=p.vx;p.y+=p.vy;p.a+=p.va;x.save();x.translate(p.x,p.y);x.rotate(p.a);x.fillStyle=p.c;x.globalAlpha=Math.max(0,1-t/170);if(p.round){x.beginPath();x.arc(0,0,p.s/2,0,7);x.fill()}else x.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);x.restore()});if(++t<180)requestAnimationFrame(f)})()}
function snack(text,undoFn,o={}){clearTimeout(snack.h);S.snack={text,undoFn,done:o.done,ms:o.ms};render();snack.h=setTimeout(()=>{S.snack=null;render()},o.ms||4000)}
/* ---------- randare cu shell persistent (fără reset pe fundal/taburi/foi) ---------- */
let shellReady=false,bootSplash=true,pulseT=0,edgeT=0,flipT=0,panouRaf=0;
function ensureShell(){
  if(shellReady&&document.getElementById('sx-stage'))return;
  const showSplash=bootSplash&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&P.fxFull!=='off';
  bootSplash=false;
  scr.innerHTML=`<div class="mesh" id="sx-mesh" aria-hidden="true"><i class="orb o1"></i><i class="orb o2"></i><i class="orb o3"></i><i class="orb o4"></i></div>
   <div id="sx-stage" class="stage"></div>
   <div id="sx-edge" class="edge-glow" aria-hidden="true"></div>
   <div id="sx-float"></div>
   ${tabsHTML()}
   <div id="sx-sheet-layer"></div>
   <div id="sx-modal-layer"></div>
   ${showSplash?`<div id="sx-splash" class="splash" aria-hidden="true"><div class="splash-orb"></div><div class="splash-card"><div class="splash-logo">${LOGO}</div><div class="splash-title">StudyX</div><div class="splash-sub">Facultate · Rezidențiat</div></div></div>`:''}`;
  shellReady=true;
}
function pulseMesh(kind=''){
  const m=document.getElementById('sx-mesh');if(!m||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const cls=kind==='combo'?'pulse-combo':'pulse';
  m.classList.remove('pulse','pulse-combo');void m.offsetWidth;m.classList.add(cls);
  clearTimeout(pulseT);pulseT=setTimeout(()=>m.classList.remove('pulse','pulse-combo'),980);
}
function flashEdge(kind){
  const el=document.getElementById('sx-edge');
  if(!el||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  el.className='edge-glow';void el.offsetWidth;
  el.className='edge-glow on '+kind;
  clearTimeout(edgeT);edgeT=setTimeout(()=>{el.className='edge-glow'},520);
}
function triggerFlip(el){
  S.c.flip=!S.c.flip;S.c.flipping=true;
  if(el){
    el.style.transform='';
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      el.classList.remove('flipping');void el.offsetWidth;el.classList.add('flipping');
    }
    el.classList.toggle('flip',S.c.flip);
  }
  clearTimeout(flipT);
  flipT=setTimeout(()=>{S.c.flipping=false;const f=document.getElementById('fc');if(f)f.classList.remove('flipping')},500);
}
let _fwCache:Map<string,number>|null=null;
function folderWeakCounts(){
  if(_fwCache)return _fwCache;
  _fwCache=new Map();
  const d=dv();
  for(const w of d.O.weak){const qid=w.key.split(':')[0];const st=d.Q.find(x=>x.id===qid);if(st&&st.f)_fwCache.set(st.f,(_fwCache.get(st.f)||0)+1);}
  return _fwCache;
}
function syncOptUI(){
  const vw=scr.querySelector('.view.current');if(!vw)return;
  const Q=S.q;
  vw.querySelectorAll('.opt[data-act="opt"]').forEach(b=>{b.classList.toggle('sel',Q.sel.includes(+(b as HTMLElement).dataset.v!));});
  const chk=vw.querySelector('[data-act="check"]') as HTMLButtonElement|null;
  if(chk)chk.disabled=!Q.sel.length;
  const exNext=vw.querySelector('[data-act="exNext"]');
  if(exNext)exNext.innerHTML=`${Q.sel.length?'Următoarea':'Sari peste'}${ic('right',17)}`;
}
function render(){
  _fwCache=null;
  ensureShell();
  rgN=0;
  const noProf=!prof();
  const c=noProf?{v:'welcome'}:cur();const fn=noProf?welcome:(VIEWS[c.v]||panou);
  const stage=document.getElementById('sx-stage');
  const prev=stage.querySelector('.view.current');
  const key=c.v+(c.p||'');
  const keep=prev&&prev.dataset.k===key?prev.scrollTop:0;
  const notab=noProf||NOTAB.includes(c.v);
  scr.classList.toggle('rezw',!noProf&&!!P.rez&&isRez());
  scr.classList.toggle('hastab',!notab);
  scr.classList.toggle('in-quiz',!noProf&&(c.v==='quiz'||c.v==='cards'));
  const cardsMode=!noProf&&((c.v==='fac'&&S.facSeg==='carduri')||(c.v==='rez'&&S.rezSeg==='carduri')||c.v==='cards');
  scr.classList.toggle('cards-mode',cardsMode);
  const showMini=!noProf&&S.live&&!NOTAB.includes(c.v);
  const active=document.activeElement;const focusId=active&&scr.contains(active)&&active.id?active.id:null;const selPos=focusId&&active.selectionStart!=null?active.selectionStart:null;

  const anim=S.anim;
  const cls=`view current ${notab?'notab':''} ${showMini?'withmini':''} ${anim} ${S.fx?'fx-'+S.fx:''}`.trim();
  const html=fn(c.p,c.k);
  S.segAnim=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;

  if(prev&&!anim&&prev.dataset.k===key){
    prev.className=cls;
    prev.innerHTML=html;
    prev.scrollTop=keep;
  }else{
    if(prev){
      if(!reduced&&(anim==='push'||anim==='pop')){
        const oldScroll=prev.scrollTop;
        prev.classList.remove('current','enter','push','pop');
        prev.classList.add('leaving',anim==='push'?'leave-push':'leave-pop');
        prev.scrollTop=oldScroll;
        setTimeout(()=>{if(prev.parentNode)prev.remove()},390);
      }else{
        prev.remove();
      }
    }
    stage.querySelectorAll('.view.leaving').forEach((el,idx,arr)=>{if(idx<arr.length-1)el.remove()});
    const next=document.createElement('main');
    next.className=cls;
    next.dataset.k=key;
    next.innerHTML=html;
    stage.appendChild(next);
    if(!anim)next.scrollTop=keep;
  }
  S.anim='';
  if(S.fx&&!S.fxT)S.fxT=setTimeout(()=>{S.fx='';S.fxT=0},60);

  /* elemente plutitoare (mini-sesiune & snackbar) */
  const fl=document.getElementById('sx-float');
  fl.innerHTML=`${showMini?`<div class="mini glass" data-act="resume" role="button" aria-label="Revino la sesiune"><span class="dot"></span><div style="flex:1;min-width:0"><div class="b sm" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(S.live.label)}</div><div class="xs mut" id="lvt">${liveTxt()}</div></div><span class="btn sm" style="height:34px">Continuă</span><button class="x" data-act="dismissLive" aria-label="Închide sesiunea">${ic('x',15)}</button></div>`:''}${S.snack&&!S.sheet?`<div class="snack ${notab?'top':''}" role="status">${esc(S.snack.text)}<button data-act="undo">Anulează</button><i style="animation-duration:${(S.snack.ms||4000)/1000}s"></i></div>`:''}`;

  /* bara de jos persistentă cu pastilă glisantă */
  const tb=document.getElementById('sx-tabs');
  if(tb){
    tb.classList.toggle('hide',notab);
    const idx=Math.max(0,TAB_ITEMS.findIndex(x=>x[0]===S.tab));
    tb.style.setProperty('--ti',String(idx));
    tb.querySelectorAll('.t').forEach(b=>{
      const on=b.dataset.v===S.tab;
      b.classList.toggle('on',on);
      if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
    });
  }

  /* foaia de jos: dacă e deja deschisă, actualizăm doar interiorul (fără recreare scrim/sheet = zero pâlpâire) */
  const sl=document.getElementById('sx-sheet-layer');
  if(!S.sheet){
    if(sl.firstChild&&!closing)sl.innerHTML='';
  }else{
    const bodyHTML=sheetHTML();
    const existingBody=sl.querySelector('.sheet-body');
    const existingSheet=sl.querySelector('.sheet');
    if(existingBody&&!closing){
      const shScroll=existingSheet?existingSheet.scrollTop:0;
      existingBody.innerHTML=bodyHTML;
      if(existingSheet)existingSheet.scrollTop=shScroll;
    }else if(!closing){
      sl.innerHTML=`<div class="scrim" data-act="closeSheet"></div><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div><div class="sheet-body">${bodyHTML}</div></div>`;
    }
    S.sheet.still=true;
    bindSheetDrag();
    /* folderul ales să fie la vedere în alegător */
    sl.querySelectorAll('.chip-pick').forEach(cp=>{const on=cp.querySelector('.chip.on');if(on&&on.offsetTop-cp.offsetTop>cp.clientHeight-30)cp.scrollTop=on.offsetTop-cp.offsetTop-4});
  }

  /* stories & felicitări (carusel dual-layer fără flash) */
  const ml=document.getElementById('sx-modal-layer');
  const exStory=ml.querySelector('.story');
  if(S.story!=null){
    const s=SL[S.story];
    if(exStory&&!storyClosing){
      exStory.classList.remove('story-in');
      exStory.classList.toggle('gold',!!s.gold);
      exStory.style.background=s.bg;
      if(exStory.dataset.si!==storySi()){
        exStory.dataset.si=storySi();
        const ch=exStory.querySelector('.story-chrome');
        const stg=exStory.querySelector('.story-stage');
        if(ch&&stg){
          ch.innerHTML=STORY_CHROME();
          const oldC=stg.querySelector('.content:not(.leaving)');
          stg.querySelectorAll('.content.leaving').forEach(el=>el.remove());
          if(oldC&&!S.stNoAnim&&S.storyDir&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
            oldC.classList.remove('s-in-r','s-in-l','noanim');
            oldC.classList.add('leaving',S.storyDir>0?'s-out-l':'s-out-r');
            setTimeout(()=>{if(oldC.parentNode)oldC.remove()},400);
          }else if(oldC){oldC.remove()}
          const nw=document.createElement('div');
          nw.className=`content ${S.stNoAnim?'noanim':S.storyDir>0?'s-in-r':S.storyDir<0?'s-in-l':''}`;
          nw.innerHTML=S.slides[S.sl].h();
          stg.appendChild(nw);
        }else{exStory.innerHTML=`<div class="story-chrome">${STORY_CHROME()}</div><div class="tapL" data-act="storyNav" data-v="-1"></div><div class="tapR" data-act="storyNav" data-v="1"></div><div class="story-stage">${STORY_SLIDE()}</div>`}
      }
    }else if(!storyClosing){
      ml.innerHTML=`${STORYH()}${S.celebrate?celebrateHTML():''}`;
    }
    S.storyDir=0;S.stNoAnim=false;
  }else if(!storyClosing){
    ml.innerHTML=S.celebrate?celebrateHTML():'';
  }

  bindExtra(c);
  PL.bind(c);
  if(focusId&&S.sheet){const el=document.getElementById(focusId);if(el){el.focus();if(selPos!=null&&el.setSelectionRange)try{el.setSelectionRange(selPos,selPos)}catch(e){}}}
  if(S.celebrate&&!S.confDone){S.confDone=true;confetti()}
  if(S.fx==='res')playResult();
}
/** Final de set: inelul se umple și scorul numără până la rezultat; peste 80%, o rafală scurtă de confetti. */
function playResult(){const w=scr.querySelector('.view.current .resring')||scr.querySelector('.resring');if(!w)return;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){return}
  const arc=w.querySelector('svg circle:last-of-type'),num=document.getElementById('resn');if(!arc||!num)return;
  const full=parseFloat(arc.getAttribute('stroke-dasharray')),end=parseFloat(arc.getAttribute('stroke-dashoffset')),to=+num.dataset.to,t0=performance.now(),D=900;
  arc.style.strokeDashoffset=full;num.textContent='0';
  (function f(t){if(!num.isConnected)return;const k=Math.min(1,(t-t0)/D),e=1-Math.pow(1-k,3);arc.style.strokeDashoffset=full+(end-full)*e;num.textContent=Math.round(to*e);
    if(k<1)requestAnimationFrame(f);else if(+w.dataset.p>=.8)confetti('conf2',36)})(t0)}
/** Panou dinamic la deschidere: inelul zilnic se umple lin și cifrele urcă rapid. */
function playPanouIntro(fromSplash=false){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||scr.classList.contains('lite'))return;
  if(!prof()||cur().v!=='panou')return;
  const vw=scr.querySelector('.view.current');if(!vw)return;
  if(fromSplash){vw.classList.remove('enter');void vw.offsetWidth;vw.classList.add('enter')}
  const rw=document.getElementById('panou-ring');
  const arc=rw?rw.querySelector('svg circle:last-of-type'):null;
  const full=arc?parseFloat(arc.getAttribute('stroke-dasharray'))||0:0;
  const p=rw?Math.max(0,Math.min(1,parseFloat(rw.dataset.p||'0')||0)):0;
  const end=full*(1-p);
  if(arc&&full)arc.style.strokeDashoffset=String(full);
  const nums=Array.from(vw.querySelectorAll('[data-count]')).map(el=>({
    el,
    to:parseFloat(el.dataset.count||'0')||0,
    suf:el.dataset.suf||'',
    unit:el.dataset.unit?el.dataset.unit.split('|'):null
  }));
  nums.forEach(n=>{n.el.textContent=n.unit?plural(0,n.unit[0],n.unit[1]):'0'+n.suf});
  if(!arc&&!nums.length)return;
  cancelAnimationFrame(panouRaf);
  const t0=performance.now(),DR=620,DC=520;
  (function step(t){
    if(!vw.isConnected)return;
    const dt=Math.max(0,t-t0);
    if(arc&&full){
      const kr=Math.min(1,dt/DR),er=1-Math.pow(1-kr,3);
      arc.style.strokeDashoffset=String(full+(end-full)*er);
    }
    const kc=Math.min(1,dt/DC),ec=1-Math.pow(1-kc,3);
    nums.forEach(n=>{
      if(!n.el.isConnected)return;
      const val=Math.round(n.to*ec);
      n.el.textContent=n.unit?plural(val,n.unit[0],n.unit[1]):val+n.suf;
    });
    if(dt<Math.max(DR,DC))panouRaf=requestAnimationFrame(step);
  })(t0);
}
/** Foaia coboară și fundalul se stinge înainte de închidere (doar transform/opacity); fără animații: imediat. */
let closing=false;
function closeSheetNow(){S.sheet=null;S.qe=null;S.so=null;render()}
/* Foile de jos se închid și trăgându-le în jos: de pe mâner/antet oricând, din rest doar când conținutul e derulat sus.
   Evenimente touch (WebView 124 trimite pointercancel). Foaia urmează degetul 1:1, în sus cu rezistență; fundalul se estompează. */
function bindSheetDrag(){
  const sl=document.getElementById('sx-sheet-layer');const sh=sl&&sl.querySelector('.sheet');if(!sh||sh.dataset.drag)return;sh.dataset.drag='1';
  const scrim=sl.querySelector('.scrim');const lite=()=>scr.classList.contains('lite')||matchMedia('(prefers-reduced-motion: reduce)').matches;
  let y0=0,x0=0,dy=0,t0=0,armed=false,drag=false,lastY=0,lastT=0,vel=0;
  const scrollableParent=el=>{for(let n=el;n&&n!==sh;n=n.parentElement){if(n.scrollHeight>n.clientHeight+2){const o=getComputedStyle(n).overflowY;if(o==='auto'||o==='scroll')return n}}return null};
  sh.addEventListener('touchstart',e=>{if(closing||e.touches.length!==1)return;const t=e.touches[0],tg=e.target;
    if(tg.closest('input,textarea,select,[contenteditable]')){armed=false;return}
    const top=sh.getBoundingClientRect().top;const onHandle=t.clientY-top<44||!!tg.closest('.grab');
    const inner=scrollableParent(tg);
    armed=onHandle||(sh.scrollTop<=0&&(!inner||inner.scrollTop<=0));
    y0=lastY=t.clientY;x0=t.clientX;dy=0;t0=lastT=Date.now();vel=0;drag=false},{passive:true});
  sh.addEventListener('touchmove',e=>{if(!armed)return;const t=e.touches[0];const d=t.clientY-y0,dx=t.clientX-x0;
    if(!drag){if(Math.abs(d)<8&&Math.abs(dx)<8)return;if(d<=0||Math.abs(dx)>Math.abs(d)){armed=false;return}drag=true;sh.style.transition='none';sh.style.animation='none';if(scrim){scrim.style.transition='none';scrim.style.animation='none'}}
    e.preventDefault();const now=Date.now();vel=(t.clientY-lastY)/Math.max(1,now-lastT);lastY=t.clientY;lastT=now;
    dy=d>0?d:-Math.pow(-d,.6);sh.style.transform=`translate3d(0,${dy}px,0)`;if(scrim)scrim.style.opacity=String(Math.max(0,1-Math.max(0,dy)/(sh.offsetHeight||1)))},{passive:false});
  const end=()=>{if(!drag){armed=false;return}drag=false;armed=false;const h=sh.offsetHeight||1;const fast=vel>0.6&&dy>40;const ms=lite()?120:220;
    if(dy>Math.min(h*0.3,140)||(vel>0.45&&dy>32)){closing=true;sh.style.transition=`transform ${ms}ms cubic-bezier(.4,0,1,1)`;sh.style.transform=`translate3d(0,${h+30}px,0)`;if(scrim){scrim.style.transition=`opacity ${ms}ms`;scrim.style.opacity='0'}
      setTimeout(()=>{closing=false;sl.innerHTML='';closeSheetNow()},ms+10)}
    else{sh.style.transition=lite()?'transform .12s ease-out':'transform .34s cubic-bezier(.2,1.25,.4,1)';sh.style.transform='';if(scrim){scrim.style.transition='opacity .2s';scrim.style.opacity=''}}};
  sh.addEventListener('touchend',end);sh.addEventListener('touchcancel',end);
  /* și cu mausul (browser/desktop): același gest, doar din mâner sau antet */
  sh.addEventListener('mousedown',e=>{if(closing||e.button!==0)return;const top=sh.getBoundingClientRect().top;if(e.clientY-top>=44&&!e.target.closest('.grab'))return;if(e.target.closest('input,textarea,select,button,[data-act]'))return;
    armed=true;drag=false;y0=lastY=e.clientY;x0=e.clientX;dy=0;t0=lastT=Date.now();vel=0;e.preventDefault();
    const mv=ev=>{const d=ev.clientY-y0;if(!drag){if(Math.abs(d)<6)return;if(d<=0){return}drag=true;sh.style.transition='none';sh.style.animation='none';if(scrim){scrim.style.transition='none';scrim.style.animation='none'}}
      const now=Date.now();vel=(ev.clientY-lastY)/Math.max(1,now-lastT);lastY=ev.clientY;lastT=now;dy=d>0?d:-Math.pow(-d,.6);sh.style.transform=`translate3d(0,${dy}px,0)`;if(scrim)scrim.style.opacity=String(Math.max(0,1-Math.max(0,dy)/(sh.offsetHeight||1)))};
    const up=()=>{window.removeEventListener('mousemove',mv);window.removeEventListener('mouseup',up);end()};
    window.addEventListener('mousemove',mv);window.addEventListener('mouseup',up)});
}
/* Gest Android: glisare din marginea stângă (<= 28 px) pentru Înapoi, cu pastilă vizuală și prag de viteză. */
(function bindEdgeSwipeBack(){
  let sx=0,sy=0,dx=0,dy=0,lastX=0,lastT=0,vx=0,armed=false,active=false,vw:HTMLElement|null=null,pill:HTMLElement|null=null;
  const ensurePill=()=>{if(!pill){pill=document.createElement('div');pill.className='edge-back';pill.innerHTML=ic('left',18);scr.appendChild(pill);}return pill;};
  scr.addEventListener('touchstart',e=>{
    if(e.touches.length!==1||S.stack.length===0||S.story!=null||S.sheet||S.celebrate)return;
    if(document.getElementById('sx-pl-peek')||scr.querySelector('.pl-zoom'))return;
    const c=cur();if(c.v==='quiz'||c.v==='cards')return;
    const t=e.touches[0];if(t.clientX>28)return;
    const tg=e.target as HTMLElement|null;if(tg&&tg.closest('.tw,.stories,input,textarea'))return;
    vw=scr.querySelector('.view.current');if(!vw)return;
    armed=true;active=false;sx=lastX=t.clientX;sy=t.clientY;dx=dy=0;vx=0;lastT=Date.now();
  },{passive:true});
  scr.addEventListener('touchmove',e=>{
    if(!armed||!vw||e.touches.length!==1)return;
    const t=e.touches[0];dx=t.clientX-sx;dy=t.clientY-sy;
    const now=Date.now(),dt=Math.max(1,now-lastT);vx=(t.clientX-lastX)/dt;lastX=t.clientX;lastT=now;
    if(!active){
      if(Math.abs(dx)<12&&Math.abs(dy)<12)return;
      if(dx<=0||dx<=Math.abs(dy)*1.4){armed=false;return;}
      active=true;vw.style.transition='none';vw.style.willChange='transform';
    }
    if(e.cancelable)e.preventDefault();
    const tx=Math.max(0,dx);
    vw.style.transform=`translate3d(${tx.toFixed(1)}px,0,0)`;
    const p=ensurePill();
    const k=Math.min(1,tx/96);
    p.classList.toggle('ready',tx>88||vx>0.45);
    p.style.opacity=String(Math.min(1,k*1.15));
    p.style.transform=`translate3d(${Math.min(24,tx*0.24).toFixed(1)}px,-50%,0) scale(${(0.75+0.25*k).toFixed(3)})`;
  },{passive:false});
  const endEdge=()=>{
    if(!armed){return;}armed=false;
    if(!active||!vw){active=false;return;}
    active=false;const el=vw;vw=null;
    const goBack=dx>88||(vx>0.45&&dx>34);
    if(pill){pill.style.opacity='0';pill.style.transform='translate3d(-16px,-50%,0) scale(.75)';}
    if(goBack){
      el.style.transition='transform .18s cubic-bezier(.4,0,1,1)';
      el.style.transform='translate3d(100%,0,0)';
      setTimeout(()=>{el.style.transition='';el.style.transform='';el.style.willChange='';back();},160);
    }else{
      el.style.transition='transform .26s cubic-bezier(.22,1,.36,1)';
      el.style.transform='';
      setTimeout(()=>{el.style.transition='';el.style.willChange='';},270);
    }
  };
  scr.addEventListener('touchend',endEdge,{passive:true});
  scr.addEventListener('touchcancel',endEdge,{passive:true});
})();
function closeSheetSoft(done){const sh=scr.querySelector('#sx-sheet-layer .sheet');
  if(!sh||closing||matchMedia('(prefers-reduced-motion: reduce)').matches){done();return}
  closing=true;sh.classList.add('out');const sc=scr.querySelector('#sx-sheet-layer .scrim');if(sc)sc.classList.add('out');
  setTimeout(()=>{closing=false;const sl=document.getElementById('sx-sheet-layer');if(sl)sl.innerHTML='';done()},195)}
function go(tab){const changed=S.tab!==tab;S.tab=tab;S.stack=[];S.anim=changed?'enter':'';S.sheet=null;if(changed)pulseMesh();render();if(changed&&tab==='panou')playPanouIntro()}
function push(v,p,k){S.stack.push(k?{v,p,k}:{v,p});S.anim='push';S.sheet=null;render()}
function back(){if(S.stack.length){S.stack.pop();S.anim='pop';render()}}
function toast(t){S.toast=t;scr.querySelectorAll('.toast').forEach(e=>e.remove());const el=document.createElement('div');el.className='toast'+(S.snack&&!S.sheet?' with-snack':'');el.setAttribute('role','status');el.textContent=t;scr.appendChild(el);
  clearTimeout(toast.h);toast.h=setTimeout(()=>{S.toast=null;scr.querySelectorAll('.toast').forEach(e=>e.remove())},Math.min(6000,1800+String(t).length*45))}
const buzz=ok=>{if(ok)hapticSuccess(!!P.haptic);else hapticError(!!P.haptic);};

let liveT=null;
function liveTxt(){if(!S.live)return'';const s=Math.floor((Date.now()-S.live.start)/1000);const prog=S.live.kind==='q'?`${Math.min(S.q.i+(S.q.checked?1:0),S.q.items.length)}/${S.q.items.length} grile`:`${S.c.i}/${S.c.items.length} carduri`;return prog+' · '+String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
function startLive(label,kind){S.live={start:Date.now(),label,kind};if(!liveT)liveT=setInterval(()=>{const el=document.getElementById('lvt');if(el&&S.live)el.textContent=liveTxt()},1000)}
let timer=null;
function bindExtra(c){
  const si=document.getElementById('srch');
  if(si){si.oninput=e=>{S.search=e.target.value;const pos=e.target.selectionStart;render();const n=document.getElementById('srch');n.focus();n.setSelectionRange(pos,pos)}}
  const rsi=document.getElementById('rsrch');
  if(rsi){rsi.oninput=e=>{S.rezSearch=e.target.value;const pos=e.target.selectionStart;render();const n=document.getElementById('rsrch');n.focus();n.setSelectionRange(pos,pos)}}
  const wn=document.getElementById('wn');
  if(wn){wn.oninput=e=>{S.wname=e.target.value};wn.onkeydown=e=>{if(e.key==='Enter'&&S.wname.trim())doCreateProfile()}}
  const pn=document.getElementById('pn');
  if(pn){pn.oninput=e=>{S.wname=e.target.value;document.getElementById('pgo').disabled=!S.wname.trim()};pn.onkeydown=e=>{if(e.key==='Enter'&&S.wname.trim())doCreateProfile()}}
  const nm=document.getElementById('nf-name');
  if(nm){nm.oninput=e=>{const n=S.nf;n.name=e.target.value;const sg=suggest(n.name);const ik=iconByName(n.name);if((sg||ik)&&!n.manual){const pe=ik&&PICK.find(x=>x[0]===ik);n.e=pe?pe[1]:sg.e;if(sg)n.c=sg.c;n.auto=true}
    const pr=document.getElementById('nf-prev');pr.innerHTML=nfGlyph(n);pr.style.setProperty('--fc',FCOL[n.c]);pr.style.background=`color-mix(in srgb,${FCOL[n.c]} 20%,transparent)`;
    document.getElementById('nf-hint').textContent=n.auto?'Pictogramă și culoare alese după nume. Le poți schimba.':'';
    document.getElementById('nf-go').disabled=!n.name.trim();
    const nk=nfKey(n);scr.querySelectorAll('.emo button').forEach(b=>{b.classList.toggle('on',EMOJI_ICON[vs(b.dataset.v)]===nk);b.style.setProperty('--fc',FCOL[n.c])});scr.querySelectorAll('.cols button').forEach(b=>b.classList.toggle('on',b.dataset.v===n.c))};
    nm.onkeydown=e=>{if(e.key==='Enter'&&S.nf.name.trim())createFolder()}}
  if(S.qe&&S.sheet&&S.sheet.k==='qe'){const e=S.qe;const bindv=(id,k,obj)=>{const el=document.getElementById(id);if(el)el.oninput=ev=>{obj[k]=ev.target.value}};
    bindv('qe-title','title',e);bindv('qe-text','text',e.cur);bindv('qe-back','back',e.cur);bindv('qe-expl','expl',e.cur);
    scr.querySelectorAll('[data-qe-opt]').forEach(el=>{el.oninput=ev=>{e.cur.opts[+el.dataset.qeOpt]=ev.target.value}})}
  if(c.v==='quiz'&&!S.q.done&&(!S.q.checked||S.q.exam)&&!timer){timer=setInterval(()=>{const cc=cur();const Q=S.q;if(Q.exam&&!Q.done&&Date.now()>=Q.exam.end){clearInterval(timer);timer=null;finishExamNow();return}if(cc.v!=='quiz'||(Q.checked&&!Q.exam)||Q.done){clearInterval(timer);timer=null;return}const el=document.getElementById('tmr');if(el)el.innerHTML=ic('clock',13)+(Q.exam?left(Q.exam.end):clock(Q.qStart))},1000)}
  const fc=document.getElementById('fc');if(fc)swipe(fc);
  const explEl=scr.querySelector('.view.current .expl');
  if(explEl&&c.v==='quiz'&&S.q.checked){let sx=0,sy=0,dx=0,dy=0,dn=false;
   explEl.addEventListener('touchstart',e=>{const t=e.touches[0];if(t){dn=true;sx=t.clientX;sy=t.clientY;dx=dy=0}},{passive:true});
   explEl.addEventListener('touchmove',e=>{const t=e.touches[0];if(dn&&t){dx=t.clientX-sx;dy=t.clientY-sy}},{passive:true});
   explEl.addEventListener('touchend',()=>{if(!dn)return;dn=false;if(dx<-75&&Math.abs(dx)>Math.abs(dy)*1.4){const btn=scr.querySelector('[data-act="nextQ"]');if(btn)btn.click()}})}
  const mini=scr.querySelector('.mini');
  if(mini){let sx=0,dx=0,dn=false,mv=false;
   drag(mini,{start:(x,y,e)=>{if(e&&e.target&&e.target.closest&&e.target.closest('.x'))return false;dn=true;mv=false;sx=x;dx=0;mini.classList.add('drag')},
    move:x=>{if(!dn)return false;dx=x-sx;if(Math.abs(dx)>6)mv=true;else return false;mini.style.transform=`translateX(${dx}px)`;mini.style.opacity=1-Math.min(.8,Math.abs(dx)/220)},
    end:()=>{if(!dn)return;dn=false;mini.classList.remove('drag');if(Math.abs(dx)>90){mini.style.transform=`translateX(${dx>0?400:-400}px)`;mini.style.opacity=0;setTimeout(dismissLive,180)}else{mini.style.transform='';mini.style.opacity=''}}});
   mini.addEventListener('click',e=>{if(mv){e.stopPropagation();mv=false}},true)}
  const stEl=document.querySelector('#sx-modal-layer .story');
  if(stEl&&!stEl.dataset.bound){stEl.dataset.bound='1';let sx=0,sy=0,dx=0,dy=0,dn=false,mv=false,holdT=0,t0=0,lastY=0,lastX=0,lastT=0,vy=0,vx=0,mode='';
   const pause=()=>{stEl.classList.add('paused');clearTimeout(storyT);storyRem=Math.max(400,storyRem-(Date.now()-storyStart))};
   const resume=()=>{if(!stEl.classList.contains('paused')||S.story==null||storyClosing)return;stEl.classList.remove('paused');storyStart=Date.now();clearTimeout(storyT);armStory()};
   stEl.addEventListener('touchstart',e=>{const t=e.touches[0];if(!t||e.touches.length!==1)return;dn=true;mv=false;mode='';sx=lastX=t.clientX;sy=lastY=t.clientY;dx=dy=0;vx=vy=0;t0=lastT=Date.now();clearTimeout(holdT);holdT=setTimeout(()=>{if(dn&&!mv)pause()},180)},{passive:true});
   const clearDrag=(anim)=>{if(anim)stEl.style.transition='transform .32s cubic-bezier(.22,1,.36,1),opacity .22s ease-out,border-radius .28s';stEl.style.transform='';stEl.style.opacity='';stEl.style.borderRadius=''};
   stEl.addEventListener('touchmove',e=>{const t=e.touches[0];if(!dn||!t)return;dx=t.clientX-sx;dy=t.clientY-sy;const now=Date.now(),dt=Math.max(1,now-lastT);vx=(t.clientX-lastX)/dt;vy=(t.clientY-lastY)/dt;lastX=t.clientX;lastY=t.clientY;lastT=now;
    if(!mode){if(Math.abs(dx)+Math.abs(dy)<10)return;mv=true;clearTimeout(holdT);if(dy>10&&dy>Math.abs(dx)*1.2)mode='y';else if(Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)*1.3)mode='x';else{dn=false;return};pause();stEl.style.animation='none';stEl.style.transition='none';stEl.style.willChange='transform,opacity'}
    if(mode==='y'&&dy>0){const p=Math.min(1,dy/420);stEl.style.transform=`translate3d(0,${dy}px,0) scale(${(1-p*.12).toFixed(3)})`;stEl.style.opacity=(1-p*.52).toFixed(3);stEl.style.borderRadius=Math.min(34,dy/3.2)+'px'}
    else if(mode==='x'){const damp=dx*0.52;stEl.style.transform=`translate3d(${damp.toFixed(1)}px,0,0)`;stEl.style.opacity=String(Math.max(0.55,1-Math.abs(dx)/520))}},{passive:true});
   stEl.addEventListener('touchend',()=>{clearTimeout(holdT);if(!dn)return;dn=false;const m=mode;mode='';
    if(m==='y'&&(dy>70||(vy>0.45&&dy>28))){stEl.classList.remove('paused');closeStory(true);return}
    if(m==='x'&&((Math.abs(dx)>56&&Math.abs(dx)>Math.abs(dy)*1.4)||(Math.abs(vx)>0.48&&Math.abs(dx)>32))){clearDrag(false);stEl.style.transition='';stEl.classList.remove('paused');openStory(S.story+(dx<0?1:-1),dx<0?1:-1);return}
    if(m)clearDrag(true);
    resume()});
   stEl.addEventListener('touchcancel',()=>{clearTimeout(holdT);dn=false;const m=mode;mode='';if(m)clearDrag(true);resume()});
   stEl.addEventListener('click',e=>{if(mv){e.stopPropagation();mv=false}},true)}
}
function endQuizSession(){const Q=S.q;if(!Q.logged&&Q.res.some(r=>r!==undefined)){Q.logged=true;M.finishQuiz(Q.items,Q.ans,Q.res,Q.start,Q.mode!=='Antrenament');refreshReminders()}}
function endCardSession(){const C=S.c;if(!C.logged&&C.done>0){C.logged=true;M.studied(C.start)}}
function dismissLive(){const saved=S.live;S.live=null;if(saved.kind==='q')endQuizSession();else endCardSession();toast(`${saved.label} închisă`)}
/** Grilele făcute în pauza din Setări nu se recomandă; restul se iau în ordinea setului (sau amestecat, dacă setul cere). */
const freshOf=items=>{const win=COOL_MS[P.cool]||0;if(!win)return items;const now=Date.now();return items.filter(it=>now-R.lastDone(it.quizId,it.q.id)>=win)};
const nextBack=items=>{const win=COOL_MS[P.cool]||0;const t=Math.min(...items.map(it=>R.lastDone(it.quizId,it.q.id)+win));return isFinite(t)?t:0};
function startQuiz(key,o={}){
  key=String(key||'');
  const r=M.itemsFor(key,'q');
  if(!r.items.length){toast(key==='errors'?'Nicio grilă greșită de reluat':'Nu sunt grile aici încă');return}
  const choosable=!/^(due|errors|err:|sim:)/.test(key);
  if(choosable&&o.n===undefined&&r.items.length>10){S.cnt={key,label:r.label};S.sheet={k:'cnt'};render();return}
  if(o.n!==undefined){const pool=o.any?r.items:freshOf(r.items);if(!pool.length){toast('Toate grilele au fost făcute recent');return}
    const single0=dv().Q.some(s=>s.id===key);const ordered=M.prepareItems(pool,single0?M.setWantsShuffle(key):/^(folder:|rez)/.test(key));
    r.items=ordered.slice(0,o.n);if(pool.length<o.n&&!o.any)toast(`Doar ${plural(pool.length,'grilă nefăcută','grile nefăcute')} acum`)}
  const allRez=r.items.every(it=>(dv().Q.find(s=>s.id===it.quizId)||{}).rez);
  const single=dv().Q.some(s=>s.id===key);const pool=/^(folder:|rez|sim:)/.test(String(key));
  const items=o.n!==undefined?r.items:M.prepareItems(r.items,single?M.setWantsShuffle(key):pool);
  const penalty=(allRez&&P.rezMode)||(single&&M.isPenaltySet(key));
  S.q={items,i:0,sel:[],struck:{},checked:false,expMore:false,res:[],ans:[],part:[],done:false,combo:0,label:r.label,mode:penalty?'Mod Rezidențiat':'Antrenament',start:Date.now(),qStart:Date.now(),before:dv().O.quizAnswers,logged:false,key};
  startLive(S.q.label,'q');S.stack=S.stack.filter(x=>!NOTAB.includes(x.v));push('quiz')}
function startExam(count){const b=M.buildExam(count);if(!b){toast('Nu sunt destule grile de Rezidențiat');return}
  S.q={items:b.items,i:0,sel:[],struck:{},checked:false,expMore:false,res:[],ans:[],part:[],done:false,combo:0,label:`Simulare · ${b.items.length} grile`,mode:'Simulare examen',start:Date.now(),qStart:Date.now(),before:dv().O.quizAnswers,logged:false,key:'exam',exam:{end:Date.now()+b.minutes*60000,questions:b.questions}};
  startLive(S.q.label,'q');S.stack=S.stack.filter(x=>!NOTAB.includes(x.v));push('quiz')}
function finishExamNow(){const Q=S.q;if(Q.done)return;submitExamNow();toast('Timpul s-a terminat')}
/* Capitolul unei grile: folderul de sub carte (sau primul folder de sub Rezidențiat). */
function chapOf(quizId){const st=dv().Q.find(x=>x.id===quizId);let f=st&&st.f&&st.f!=='rez'?fById(st.f):null;while(f&&f.p&&f.p!=='rez'&&!isBookId(f.p))f=fById(f.p);return f?f.n:(st&&st.rez?'Rezidențiat':'Altele')}
function examDisc(Qz,os){const m=new Map();Qz.items.forEach((it,i)=>{const n=chapOf(it.quizId);const r=m.get(n)||{n,pts:0,max:0};r.pts+=os.per[i].pts;r.max+=os.per[i].max;m.set(n,r)});return [...m.values()].filter(r=>r.max).sort((a,b)=>a.pts/a.max-b.pts/b.max)}
function startSim(count,folders=null,label=null){const b=M.simItems(count,folders);if(!b.items.length){toast('Nu sunt destule grile de Rezidențiat');return}
  S.sheet=null;S.q={items:b.items,i:0,sel:[],struck:{},checked:false,expMore:false,res:[],ans:[],part:[],flags:[],done:false,combo:0,label:label||(b.items.length>=200?'Simulare completă':b.items.length<=50?'Mini-simulare':`Simulare · ${b.items.length} grile`),mode:'Simulare examen',start:Date.now(),qStart:Date.now(),before:dv().O.quizAnswers,logged:false,key:'exam',exam:{end:Date.now()+b.minutes*60000}};
  startLive(S.q.label,'q');S.stack=S.stack.filter(x=>!NOTAB.includes(x.v));push('quiz')}
function submitExamNow(){const Q=S.q;if(Q.done)return;const r=M.submitExam(Q.items,Q.ans);Q.res=r.res;Q.part=r.part;Q.items.forEach((it,i)=>{if(Q.ans[i]&&Q.ans[i].length)R.markDone(it.quizId,it.q.id)});Q.end=Date.now();Q.done=true;S.live=null;S.sheet=null;endQuizSession();
  const os=M.officialScore(Q.items,Q.ans);P.simHist.push({at:Date.now(),label:Q.label,n:Q.items.length,pts:os.pts,max:os.max,grade:os.grade,sec:Math.round((Q.end-Q.start)/1000)});if(P.simHist.length>60)P.simHist=P.simHist.slice(-60);save();
  S.anim='enter';S.fx='res';if(cur().v==='quiz')render()}
function startItems(items,label,key){if(!items.length){toast('Nu sunt grile pentru alegerea asta');return}
  const allRez=items.every(it=>(dv().Q.find(s=>s.id===it.quizId)||{}).rez);
  S.sheet=null;S.q={items,i:0,sel:[],struck:{},checked:false,expMore:false,res:[],ans:[],part:[],done:false,combo:0,label,mode:allRez&&P.rezMode?'Mod Rezidențiat':'Antrenament',start:Date.now(),qStart:Date.now(),before:dv().O.quizAnswers,logged:false,key};
  startLive(label,'q');S.stack=S.stack.filter(x=>!NOTAB.includes(x.v));push('quiz')}
function playCombo(c){const r=M.comboItems({folders:c.folders.filter(id=>fById(id)),filter:c.filter,type:c.type,n:c.n||null});startItems(r.items,c.name,'combo')}
function startCards(key){
  key=String(key||'');
  const r=M.itemsFor(key,'c');
  if(!r.items.length){toast(key==='due'?'Niciun card scadent acum':'Nu sunt carduri aici încă');return}
  clearTimeout(flipT);
  const allRez=key==='rez'||(r.items.length>0&&r.items.every(it=>(dv().Q.find(s=>s.id===it.quizId)||{}).rez));
  S.c={items:r.items,i:0,flip:false,flipping:false,rez:allRez,done:0,stats:{hard:0,good:0,easy:0},label:r.label,hist:[],start:Date.now(),logged:false,key};
  startLive(S.c.label,'c');S.stack=S.stack.filter(x=>!NOTAB.includes(x.v));push('cards')}
function startDaily(){const O=dv().O;
  if(O.dueCards){startCards('due');return}
  if(O.dueQuiz){startQuiz('due');return}
  const last=dv().Q.filter(s=>s.n).sort((a,b)=>b.at-a.at)[0];
  if(last){last.k==='c'?startCards(last.id):startQuiz(last.id);return}
  toast('Adaugă întâi un set')}

/* Glisare pe atingere: unele WebView-uri trimit „pointercancel” după primii pixeli chiar cu touch-action:none,
   așa că pe ecranul tactil folosim evenimentele touch (cu preventDefault), iar pointer doar pentru mouse. */
function drag(el,{start,move,end}){
  el.onpointerdown=e=>{if(e.pointerType==='touch')return;if(start(e.clientX,e.clientY,e)===false)return;try{el.setPointerCapture(e.pointerId)}catch(_){}};
  el.onpointermove=e=>{if(e.pointerType!=='touch')move(e.clientX,e.clientY)};
  el.onpointerup=e=>{if(e.pointerType!=='touch')end()};
  el.onpointercancel=e=>{if(e.pointerType!=='touch')end()};
  el.addEventListener('touchstart',e=>{const t=e.touches[0];if(t)start(t.clientX,t.clientY,e)},{passive:true});
  el.addEventListener('touchmove',e=>{const t=e.touches[0];if(t&&move(t.clientX,t.clientY)!==false&&e.cancelable)e.preventDefault()},{passive:false});
  el.addEventListener('touchend',()=>end());el.addEventListener('touchcancel',()=>end());
}
function swipe(el){
  let sx=0,sy=0,dx=0,dy=0,down=false,moved=false;
  const sh=document.getElementById('st-hard'),se=document.getElementById('st-easy'),sg=document.getElementById('st-good');
  drag(el,{
   start:(x,y)=>{down=true;moved=false;sx=x;sy=y;dx=dy=0;el.classList.add('drag')},
   move:(x,y)=>{if(!down)return false;dx=x-sx;dy=y-sy;if(Math.abs(dx)+Math.abs(dy)>6)moved=true;if(!moved)return false;
    el.style.transform=`translate(${dx}px,${Math.min(dy,40)}px) rotate(${dx/18}deg)`;
    sh.style.opacity=Math.max(0,Math.min(1,-dx/90));se.style.opacity=Math.max(0,Math.min(1,dx/90));sg.style.opacity=Math.abs(dx)<50?Math.max(0,Math.min(1,-dy/90)):0},
   end:()=>{if(!down)return;down=false;el.classList.remove('drag');
    if(!moved){[sh,se,sg].forEach(s=>{if(s)s.style.opacity=0});triggerFlip(el);return}
    let k=null;if(dx>90)k='easy';else if(dx<-90)k='hard';else if(dy<-90)k='good';
    if(k){flashEdge(k);el.style.transform=k==='good'?'translate(0,-700px)':`translate(${dx>0?600:-600}px,${dy}px) rotate(${dx/10}deg)`;setTimeout(()=>rate(k),220)}
    else{el.style.transform='';[sh,se,sg].forEach(s=>s.style.opacity=0)}}
  });
}
function rate(k){const C=S.c;const it=C.items[C.i];if(!it)return;clearTimeout(flipT);C.hist.push({u:M.recordCard(it,k),k});C.stats[k]++;C.done++;C.i++;C.flip=false;C.flipping=false;C.nextAnim=true;if(C.i>=C.items.length){if(S.live&&S.live.kind==='c')S.live=null;endCardSession()}render()}
let storyT=null,storyStart=0,storyRem=5200,storyClosing=false;
function openStory(i,dir=0,slide=0){if(storyClosing)return;if(i<0)return;if(i>=SL.length){closeStory();return}
  const changed=S.story!==i;S.storyDir=S.story==null?0:(dir||(i>S.story?1:-1));S.story=i;
  if(changed||!S.slides){S.slides=SL[i].slides();if(!S.slides.length){S.story=null;return openStory(i+(dir<0?-1:1),dir)}S.sqs={};S.sqItems={};S.sff={}}
  S.sl=slide<0?S.slides.length-1:Math.min(slide,S.slides.length-1);markSeen(SL[i].k);onSlide();
  storyRem=5200;storyStart=Date.now();render();armStory()}
function armStory(){clearTimeout(storyT);const sl=S.slides&&S.slides[S.sl];if(S.story==null||!sl||sl.quiz||sl.hold)return;storyStart=Date.now();storyT=setTimeout(()=>storyStep(1),storyRem)}
function storyStep(d){if(S.story==null)return;const n=S.sl+d;if(n>=0&&n<S.slides.length){S.storyDir=d;S.sl=n;onSlide();storyRem=5200;render();armStory()}else openStory(S.story+d,d,d<0?-1:0)}
function onSlide(){const sl=S.slides&&S.slides[S.sl];if(sl&&sl.on)try{sl.on()}catch(e){}}
function openStoryKey(k){SL=visStories();const i=SL.findIndex(x=>x.k===k);if(i<0)return;S.story=null;S.slides=null;openStory(i,0)}
function closeStory(fromDrag){clearTimeout(storyT);const el=document.querySelector('#sx-modal-layer .story');
  if(fromDrag===true&&el&&!storyClosing){/* pornește de unde a lăsat degetul: același transform, doar alunecă mai departe și se stinge */
    storyClosing=true;S.story=null;el.style.pointerEvents='none';void el.offsetWidth;
    el.style.transition='transform .26s cubic-bezier(.45,.05,.9,.55),opacity .24s ease-out';
    el.style.transform=`translate3d(0,${Math.round(innerHeight*.55)}px,0) scale(.86)`;el.style.opacity='0';
    setTimeout(()=>{storyClosing=false;render()},270);return}
  if(!el||storyClosing||matchMedia('(prefers-reduced-motion: reduce)').matches){S.story=null;storyClosing=false;render();return}
  storyClosing=true;S.story=null;el.classList.remove('story-in');el.classList.add('story-out');
  setTimeout(()=>{storyClosing=false;render()},210)}
function openNF(scope,parent){S.nf={scope,parent:parent||(scope==='rez'?'rez':''),name:'',e:scope==='rez'?'🎯':'📁',c:scope==='rez'?'red':'blue',auto:false,manual:false};S.sheet={k:'nf'};render();setTimeout(()=>{const n=document.getElementById('nf-name');if(n)n.focus()},320)}
function openFolderEdit(id){const f=fById(id);if(!f)return;S.nf={edit:id,scope:f.s,parent:f.p||'',name:f.n,e:f.e,c:FCOL[f.c]?f.c:'blue',auto:false,manual:!!EMOJI_ICON[vs(f.e)]&&fIcon(f)===EMOJI_ICON[vs(f.e)]};S.sheet={k:'nf'};render()}
function createFolder(){const n=S.nf;const name=n.name.trim();if(!name){toast('Scrie un nume pentru folder');return}
  if(n.edit){const err=M.updateFolderMeta(n.edit,{name,emoji:n.e,color:n.c,parent:n.parent||null});if(err){toast(err);return}S.sheet=null;S.nf=null;DV=null;render();toast('Folder actualizat');return}
  if(M.folderNameTaken(name,n.parent||(n.scope==='rez'?'rez':null))){toast('Există deja un folder cu acest nume acolo');return}
  const id=M.createFolder(name,n.e,n.c,n.parent||null,n.scope);S.sheet=null;S.nf=null;DV=null;
  if(n.scope==='rez'&&!S.stack.length&&S.tab!=='rez'){S.tab='rez';S.stack=[]}
  push('folder',id);toast(n.scope==='rez'?'Folder creat în Rezidențiat':'Folder creat')}
const newDraft=()=>({text:'',opts:['','','','',''],ok:[false,false,false,false,false],expl:'',back:''});
function openQE(kind,folder){const f=folder&&folder!=='rez'?fById(folder):null;const rez=folder==='rez'||(f&&f.s==='rez')||(!folder&&isRez());
  S.qe={kind,folder:folder||'',rez,title:'',qs:[],cur:newDraft(),idx:null,editId:null};S.sheet={k:'qe'};render();setTimeout(()=>{const n=document.getElementById('qe-title');if(n)n.focus()},320)}
function qeValid(d,kind){if(kind==='c')return d.text.trim()&&d.back.trim()?'':'Scrie fața și spatele cardului';const filled=d.opts.filter(o=>o.trim()).length;if(!d.text.trim())return 'Scrie enunțul grilei';if(filled<2)return 'Scrie cel puțin două variante';if(!d.opts.some((o,i)=>o.trim()&&d.ok[i]))return 'Marchează cel puțin un răspuns corect';return ''}
const qeEmpty=d=>!d.text.trim()&&!d.back.trim()&&!d.opts.some(o=>o.trim());
const cloneDraft=d=>({...d,opts:[...d.opts],ok:[...d.ok]});
function openQEEdit(id){const o=M.setInfo(id);if(!o)return;S.qe={kind:o.kind,folder:o.folder||'',rez:o.rez,title:o.title,qs:M.setDrafts(id),cur:newDraft(),idx:null,editId:id};S.sheet={k:'qe'};render()}
/** Pune întrebarea din editor la locul ei (cea editată) sau la sfârșit (una nouă). */
function qeCommit(){const e=S.qe;if(qeEmpty(e.cur)&&e.idx==null)return true;const err=qeValid(e.cur,e.kind);if(err){toast(err);return false}
  if(e.idx!=null)e.qs[e.idx]=e.cur;else e.qs.push(e.cur);e.cur=newDraft();e.idx=null;return true}
function qeAdd(){const e=S.qe;if(qeEmpty(e.cur)&&e.idx==null){toast(e.kind==='c'?'Scrie fața și spatele cardului':'Scrie enunțul grilei');return false}if(!qeCommit())return false;render();setTimeout(()=>{const n=document.getElementById('qe-text');if(n)n.focus()},60);return true}
function qeSave(){const e=S.qe;if(!qeCommit())return;
  if(!e.qs.length){toast(e.editId?'Setul trebuie să aibă măcar o întrebare. Ca să-l ștergi, folosește „Șterge setul”.':e.kind==='c'?'Adaugă cel puțin un card':'Adaugă cel puțin o grilă');return}
  if(e.editId){M.updateSet(e.editId,{title:e.title,folder:e.folder||null,drafts:e.qs});const n=e.qs.length;S.qe=null;S.sheet=null;DV=null;render();toast(`Set actualizat · ${plural(n,'întrebare','întrebări')}`);return}
  const id=M.createSet(e.kind,e.title,e.folder||null,e.qs);const n=e.qs.length,kind=e.kind,folder=e.folder;const rez=e.rez;S.qe=null;S.sheet=null;DV=null;
  if(kind==='c'){S.stack=[];if(rez){S.tab='rez';S.rezSeg='carduri'}else{S.tab='fac';S.facSeg='carduri'}S.anim='enter';render()}
  else if(folder){const top=cur();if(!(top.v==='folder'&&top.p===folder)){if(folder==='rez'){S.tab='rez';S.stack=[]}push('folder',folder)}else render()}
  else{if(S.tab!=='fac'){S.tab='fac';S.stack=[]}S.facSeg='grile';S.anim='enter';render()}
  toast(`Set salvat · ${plural(n,kind==='c'?'card':'grilă',kind==='c'?'carduri':'grile')}`)}
async function doCreateProfile(){const n=S.wname.trim();if(!n){toast('Scrie-ți numele mai sus');const w=document.getElementById('wn')||document.getElementById('pn');if(w)w.focus();return}await D.createProfile(n);S.wname='';S.sheet=null;S.tab='panou';S.stack=[];S.live=null;S.anim='enter';DV=null;render();toast(`Profilul ${n} e gata`)}
function pickFile(cb,o={}){const input=document.createElement('input');input.type='file';input.accept=o.accept||'application/json,.json';input.style.display='none';document.body.appendChild(input);
  input.onchange=async()=>{const file=input.files&&input.files[0];input.remove();if(!file)return;try{await cb(o.raw?file:await file.text())}catch(err){toast(err&&err.message||'Fișier invalid')}};input.click()}
async function igRun(files){const g=S.ig;g.busy=true;g.msg='';render();
  try{const ex=await IMP.readGrile(files,m=>{g.msg=m;const el=scr.querySelector('.sheet .xs.mut');if(el)el.textContent=m});g.ex=ex;g.title=g.title||(files[0].name==='grile-lipite.txt'?'Grile importate':files[0].name.replace(/\.[^.]+$/,''))}
  catch(err){g.msg=String(err&&err.message||err)}finally{g.busy=false;S.sheet={k:'ig'};render()}}
async function doExport(){try{const {filename,content}=D.buildBackup();const ok=await env.shareFile(filename,content);if(ok){const p=prof();if(p){P.lastBackup[p.id]=Date.now();save()}S.sheet=null;toast('Backup exportat')}}catch(err){toast('Exportul a eșuat: '+(err&&err.message||err))}}

function updCheckRun(silent){
  if(S.upd&&S.upd.rechecking)return;
  const keepCard=!silent&&S.upd&&['done','avail','err'].includes(S.upd.state);
  if(keepCard)S.upd={...S.upd,rechecking:true};else S.upd={state:'checking'};
  if(!silent)render();
  const minWait=new Promise(res=>setTimeout(res,silent?0:560));
  Promise.all([env.checkUpdate(),minWait]).then(([r])=>{
    S.upd=r.newer?{state:'avail',latest:r.latest,url:r.url,notes:r.notes,date:r.date,size:r.size}:{state:'done'};
    render();
    if(silent&&r.newer)toast(`StudyX ${r.latest} e disponibil: Setări → Actualizări`);
  }).catch(e=>{
    S.upd={state:silent?'idle':'err',error:String(e&&e.message||e)};
    render();
  });
}
/* ---------- acțiuni ---------- */
/* Câmpurile se citesc din pagină la fiecare clic: tastatura poate termina un cuvânt fără eveniment „input” (compunere). */
function syncInputs(){const g=id=>{const el=document.getElementById(id);return el?el.value:null};let v;
  if((v=g('wn'))!=null)S.wname=v;if((v=g('pn'))!=null)S.wname=v;
  if(S.nf&&(v=g('nf-name'))!=null)S.nf.name=v;
  if(S.so&&(v=g('so-title'))!=null)S.so.title=v;
  if((v=g('pr'))!=null)S.prName=v;
  if(S.ig){if((v=g('ig-text'))!=null)S.ig.text=v;if((v=g('ig-title'))!=null)S.ig.title=v}
  if(S.qe){const e=S.qe;if((v=g('qe-title'))!=null)e.title=v;if((v=g('qe-text'))!=null)e.cur.text=v;if((v=g('qe-back'))!=null)e.cur.back=v;if((v=g('qe-expl'))!=null)e.cur.expl=v;scr.querySelectorAll('[data-qe-opt]').forEach(el=>{e.cur.opts[+el.dataset.qeOpt]=el.value})}}
['pointerdown','focusout'].forEach(ev=>scr.addEventListener(ev,()=>{syncInputs();const pg=document.getElementById('pgo');if(pg)pg.disabled=!S.wname.trim();const ng=document.getElementById('nf-go');if(ng&&S.nf)ng.disabled=!S.nf.name.trim()},true));
let suppressOptClickUntil=0;
(()=>{let optT=0,ox=0,oy=0;
  const clr=()=>{clearTimeout(optT);optT=0};
  scr.addEventListener('touchstart',e=>{
    clr();if(e.touches.length!==1)return;
    const o=e.target.closest('.opt[data-act="opt"]');if(!o||(S.q.checked&&!S.q.exam))return;
    const t=e.touches[0];ox=t.clientX;oy=t.clientY;
    optT=setTimeout(()=>{
      optT=0;const idx=+o.dataset.v;if(isNaN(idx))return;
      o.classList.toggle('sx-opt-struck');
      S.q.struck=S.q.struck||{};const arr=S.q.struck[S.q.i]||(S.q.struck[S.q.i]=[]);
      const pos=arr.indexOf(idx);if(pos>=0)arr.splice(pos,1);else arr.push(idx);
      suppressOptClickUntil=Date.now()+400;
    },400);
  },{passive:true});
  scr.addEventListener('touchmove',e=>{if(!optT||!e.touches[0])return;const t=e.touches[0];if(Math.hypot(t.clientX-ox,t.clientY-oy)>10)clr()},{passive:true});
  scr.addEventListener('touchend',clr,{passive:true});
  scr.addEventListener('touchcancel',clr,{passive:true});
  scr.addEventListener('contextmenu',e=>{if(e.target.closest('.opt[data-act="opt"]')&&(!S.q.checked||S.q.exam))e.preventDefault()});
})();
scr.addEventListener('click',e=>{
  syncInputs();
  const t=e.target.closest('[data-act]');if(!t||!scr.contains(t))return;
  const a=t.dataset.act,v=t.dataset.v,p=t.dataset.p;
  if(a==='opt'&&Date.now()<suppressOptClickUntil)return;
  if(S.story!=null&&!['storyNav','closeStory','startQuiz','storyDaily','sqOpt','sqCheck','stTf','sfFlip','lessonTest','errday','storyCards','plFromQ'].includes(a))return;
  if(a==='plFromQ'&&S.story!=null){clearTimeout(storyT);storyClosing=false;S.story=null;render();}
  if(S.celebrate&&!['celebClose','celebAch'].includes(a))return;
  if(a.startsWith('pl')&&PL.act(a,v,p,t))return;
  switch(a){
   case'tab':if(v===S.tab&&S.stack.length){S.stack=[];S.sheet=null;S.anim='pop';render()}else go(v);break;
   case'open':
     if(v==='daily'){startDaily();break}
     if(v==='review'){startQuiz('due');break}
     push(v,p,t.dataset.k);break;
   case'daily':startDaily();break;
   case'firstSet':go('fac');S.sheet={k:'add',p:''};render();break;
   case'back':if(cur().v==='cards'&&S.c.done===0&&S.live&&S.live.kind==='c'){const saved=S.live,c=S.c;S.live=null;back();snack(`${c.label} închisă, fără progres`,()=>{S.live=saved;S.c=c;push('cards')})}else back();break;
   case'dismissLive':dismissLive();break;
   case'undo':{const u=S.snack&&S.snack.undoFn,done=S.snack&&S.snack.done;clearTimeout(snack.h);S.snack=null;if(u){u();render();toast(done||'Am readus sesiunea')}break}
   case'celebClose':S.celebrate=false;render();break;
   case'celebAch':S.celebrate=false;S.achCat='toate';S.stack=S.stack.filter(x=>!NOTAB.includes(x.v));S.tab='more';push('realizari');break;
   case'achCat':S.achCat=v;render();break;
   case'updCheck':updCheckRun(false);break;
   case'updGo':{const u=S.upd;if(!u.url)break;
     if(!env.canSelfUpdate){env.openUrl(u.url);toast('Descărcarea pornește în browser');break}
     Object.assign(u,{state:'dl',pct:0,dlErr:''});render();
     let last=0;env.downloadUpdate(u.url,u.latest,pct=>{u.pct=pct;const now=Date.now();if(S.sheet&&S.sheet.k==='upd'&&now-last>120){last=now;render()}})
      .then(()=>{u.state='ready';render()})
      .catch(e=>{Object.assign(u,{state:'avail',dlErr:String(e&&e.message||e)});render()});break}
   case'updInstall':env.installUpdate().then(r=>{S.upd.state=r==='permission'?'perm':'ready';render();if(r==='started')toast('Confirmă instalarea în fereastra Android')}).catch(e=>toast(String(e&&e.message||e)));break;
   case'updPerm':env.openInstallSettings();break;
   case'facSeg':if(S.facSeg!==v){S.facSeg=v;S.search='';S.segAnim=1;pulseMesh();render()}break;
   case'rezSeg':if(S.rezSeg!==v){S.rezSeg=v;S.rezSearch='';S.segAnim=1;pulseMesh();render()}break;
   case'orgTab':S.org=v;render();break;
   case'storyDaily':clearTimeout(storyT);storyClosing=false;S.story=null;render();startDaily();break;
   case'startQuiz':clearTimeout(storyT);storyClosing=false;S.story=null;S.sheet=null;render();startQuiz(v);break;
   case'startCards':S.sheet=null;startCards(v);break;
   case'restartQuiz':{const Q=S.q;const wrong=Q.items.filter((_,i)=>Q.res[i]===false);const items=wrong.length?wrong:Q.items;
     Object.assign(S.q,{items,i:0,sel:[],struck:{},checked:false,expMore:false,res:[],ans:[],part:[],done:false,combo:0,exam:null,start:Date.now(),qStart:Date.now(),logged:false,before:dv().O.quizAnswers});startLive(S.q.label,'q');S.anim='enter';render();break}
   case'closeQuiz':{if(S.q.done){S.live=null;back();break}
     const answered=S.q.res.filter(r=>r!==undefined).length;
     if(answered===0){const saved=S.live,q=S.q;S.live=null;back();snack(`${q.label} închisă, fără progres`,()=>{S.live=saved;S.q=q;push('quiz')})}
     else{S.live=null;endQuizSession();back();toast(`Am salvat ${plural(answered,'răspuns','răspunsuri')}`)}break}
   case'opt':{const i=+v,q=S.q.items[S.q.i].q;if(S.q.checked&&!S.q.exam)break;if(!M.isMulti(q))S.q.sel=S.q.exam&&S.q.sel[0]===i?[]:[i];else S.q.sel=S.q.sel.includes(i)?S.q.sel.filter(x=>x!==i):[...S.q.sel,i];if(S.q.exam)S.q.ans[S.q.i]=S.q.sel.length?S.q.sel.slice():undefined;syncOptUI();break}
   case'check':{const Q=S.q,it=Q.items[Q.i];S.fx='ans';Q.expMore=false;const ev=M.judgeQuestion(it.q,Q.sel);const ok=ev==='correct';
     if(ok){Q.combo=(Q.combo||0)+1;if(Q.combo>=3)pulseMesh('combo');else pulseMesh()}else Q.combo=0;
     Q.res[Q.i]=ok;Q.part[Q.i]=ev==='partial';R.markDone(it.quizId,it.q.id);Q.ans[Q.i]=Q.sel.slice();Q.checked=true;M.recordQuizAnswer(it,ok);buzz(ok);
     const answered=Q.res.filter(r=>r!==undefined).length;const p=prof();
     if(p&&!P.celebrated[p.id]&&Q.before<100&&Q.before+answered>=100){P.celebrated[p.id]=1;save();render();setTimeout(()=>{S.celebrate=true;S.confDone=false;render()},700)}else render();break}
   case'expMore':S.q.expMore=!S.q.expMore;S.fx='';render();break;
   case'nextQ':if(S.q.i===S.q.items.length-1){S.q.done=true;S.live=null;endQuizSession();S.anim='enter';S.fx='res'}else{S.fx='q';S.q.i++;S.q.sel=[];S.q.checked=false;S.q.expMore=false;S.q.qStart=Date.now()}render();break;
   case'resume':push(S.live.kind==='q'?'quiz':'cards');break;
   case'rate':{flashEdge(v);const fc=document.getElementById('fc');if(fc){const st=document.getElementById(v==='hard'?'st-hard':v==='easy'?'st-easy':'st-good');if(st)st.style.opacity=1;fc.style.transform=v==='good'?'translate(0,-700px)':`translate(${v==='easy'?600:-600}px,0) rotate(${v==='easy'?18:-18}deg)`;setTimeout(()=>rate(v),240)}break}
   case'undoCard':{const C=S.c;const h=C.hist.pop();if(h){clearTimeout(flipT);M.undoCard(h.u);C.i--;C.done=Math.max(0,C.done-1);C.stats[h.k]=Math.max(0,C.stats[h.k]-1);C.flip=false;C.flipping=false;render()}else toast('Nimic de anulat');break}
   case'resetCards':{clearTimeout(flipT);const r=M.itemsFor(S.c.key,'c');Object.assign(S.c,{items:r.items.length?r.items:S.c.items,i:0,flip:false,flipping:false,done:0,stats:{hard:0,good:0,easy:0},hist:[],start:Date.now(),logged:false});startLive(S.c.label,'c');S.anim='enter';render();break}
   case'tog':P[v]=!P[v];save();if(v==='fxFull')applyP();render();break;
   case'theme':themeSwitch(e,t);break;
   case'sheet':S.sheet={k:v,p};render();break;
   case'closeSheet':closeSheetSoft(closeSheetNow);break;
   case'toastClose':S.sheet=null;toast(t.dataset.t||'Gata');break;
   case'newFolder':openNF(v==='rez'?'rez':'fac',p);break;
   case'nfEmoji':S.nf.e=v;S.nf.manual=true;S.nf.auto=false;render();break;
   case'nfCol':S.nf.c=v;S.nf.manual=true;S.nf.auto=false;render();break;
   case'nfParent':S.nf.parent=v;render();break;
   case'nfCreate':createFolder();break;
   case'qeOpen':openQE(v,p||'');break;
   case'qeFolder':S.qe.folder=v;render();break;
   case'qeOk':{const d=S.qe.cur;d.ok[+v]=!d.ok[+v];render();break}
   case'qePick':{const e=S.qe,i=+v;if(e.idx===i)break;if(!qeCommit())break;e.idx=i;e.cur=cloneDraft(e.qs[i]);render();break}
   case'qeDel':{const e=S.qe,i=+v;e.qs.splice(i,1);if(e.idx===i){e.idx=null;e.cur=newDraft()}else if(e.idx!=null&&e.idx>i)e.idx--;render();break}
   case'qeEdit':openQEEdit(v);break;
   case'fEdit':openFolderEdit(v);break;
   case'fDel':{const ids=M.folderDeepIds(v);const name=(fById(v)||{}).n||'Folder';const u=M.deleteFolderDeep(v);S.sheet=null;S.nf=null;DV=null;
     const before=S.stack.slice();S.stack=S.stack.filter(x=>!(x.v==='folder'&&ids.has(x.p)));S.anim='pop';
     snack(`„${name}” a fost șters`,()=>{M.restore(u);S.stack=before;DV=null},{ms:7000,done:'Folderul a fost readus'});break}
   case'sOpt':{const o=M.setInfo(v);if(!o)break;S.so={...o};S.sheet={k:'sopt'};render();break}
   case'soFolder':S.so.folder=v;render();break;
   case'soSave':{const o=S.so;M.updateSet(o.id,{title:o.title,folder:o.folder||null});S.sheet=null;S.so=null;DV=null;render();toast('Set actualizat');break}
   case'sDel':{const o=M.setInfo(v);const u=M.deleteSet(v);S.sheet=null;S.so=null;DV=null;snack(`„${o?o.title:'Setul'}” a fost șters`,()=>{M.restore(u);DV=null},{ms:7000,done:'Setul a fost readus'});break}
   case'qeAdd':qeAdd();break;
   case'qeSave':qeSave();break;
   case'wCreate':case'profCreate':doCreateProfile();break;
   case'profPick':{if(S.live){S.live=null}D.switchProfile(v).then(()=>{S.sheet=null;S.tab='panou';S.stack=[];S.anim='enter';DV=null;render();toast(`Profil: ${(prof()||{}).username||''}`)});break}
   case'wImport':pickFile(async text=>{const b=D.parseBackup(text);await D.createProfileFromBackup(b);await D.applyBackup(b);S.tab='panou';S.stack=[];DV=null;render();toast('Backup restaurat')});break;
   case'examSave':{const el=document.getElementById('exam-date');const val=el&&el.value;if(!val||!/^\d{4}-\d{2}-\d{2}$/.test(val)){toast('Alege o dată');break}P.exam=val;save();S.sheet=null;render();const n=examDays();toast(n>0?`Examen în ${plural(n,'zi','zile')}`:n===0?'Azi e examenul':'Data e în trecut');break}
   case'examClear':delete P.exam;save();S.sheet=null;render();toast('Data examenului a fost ștearsă');break;
   case'setGoal':P.goal=+v;save();S.sheet=null;render();toast(`Ținta: ${v} pe zi`);break;
   case'bkExport':doExport();break;
   case'bkImport':pickFile(text=>{const b=D.parseBackup(text);S.mergePlan=D.planMerge(b);S.sheet={k:'imp',b};render()});break;
   case'bkApply':{const b=S.sheet.b;S.sheet=null;render();D.applyBackup(b).then(()=>{S.stack=[];S.tab='panou';S.live=null;DV=null;render();toast('Backup restaurat')}).catch(err=>toast(err&&err.message||'Restaurarea a eșuat'));break}
   case'review':S.revMore=false;S.sheet={k:'rev',p:v};render();break;
   case'revMore':S.revMore=!S.revMore;render();break;
   case'cntGo':{const c=S.cnt;S.sheet=null;S.cnt=null;startQuiz(c.key,{n:+v});break}
   case'cntAny':{const c=S.cnt;const n=M.itemsFor(c.key,'q').items.length;S.sheet=null;S.cnt=null;startQuiz(c.key,{n,any:true});break}
   case'setCool':P.cool=v;save();render();toast(v==='off'?'Pauza e oprită':`Pauză: ${COOL_LBL[v]}`);break;
   case'coolReset':R.clearRecent();S.sheet=null;render();toast('Grilele făcute au fost uitate');break;
   case'errType':{const it=S.q.items[S.q.i];const curT=M.errorTypeOf(it);M.setErrorType(it,curT===v?null:v);render();break}
   case'errF':S.errF=v||null;render();break;
   case'startExam':case'startSim':startSim(+v);break;
   case'comboOpen':S.cb={mode:v||'play',sel:[],open:[],filter:'all',type:'mix',n:20};S.sheet={k:'combo'};render();break;
   case'cbTog':{const B=S.cb;let f=fById(v);const anc=[];let a=f;while(a&&a.p&&a.p!=='rez'){anc.push(a.p);a=fById(a.p)}const selAnc=anc.find(x=>B.sel.includes(x));
     if(B.sel.includes(v))B.sel=B.sel.filter(x=>x!==v);
     else if(selAnc){/* debifez o temă dintr-un capitol bifat: rămân bifate celelalte teme */B.sel=B.sel.filter(x=>x!==selAnc);const keep=x=>{const ks=kids(x).filter(k=>countQDeep(k.id,'q')>0);return ks};let cur=selAnc;const path=anc.slice(0,anc.indexOf(selAnc)).reverse().concat([v]);for(const step of path){keep(cur).forEach(k=>{if(k.id!==step)B.sel.push(k.id)});cur=step}}
     else{const deep=M.folderDeepIds(v);B.sel=B.sel.filter(x=>!deep.has(x));B.sel.push(v)}
     render();break}
   case'cbOpen':{const B=S.cb;B.open=B.open.includes(v)?B.open.filter(x=>x!==v):[...B.open,v];render();break}
   case'cbSet':{const B=S.cb;B[v]=v==='n'?(+p||0):p;render();break}
   case'cbStart':{const B=S.cb;const r=M.comboItems({folders:B.sel,filter:B.filter,type:B.type,n:B.n||null});startItems(r.items,comboName(B.sel,B.filter),'combo');break}
   case'cbSave':{const B=S.cb;const c={id:'cb'+Date.now().toString(36),name:comboName(B.sel,B.filter),folders:B.sel.slice(),filter:B.filter,type:B.type,n:B.n||null};P.combos.unshift(c);P.combos=P.combos.slice(0,20);save();S.sheet=null;render();toast('Combinația e salvată în Rezidențiat');break}
   case'cbSim':{const B=S.cb;startSim(+v,B.sel.slice(),`Simulare · ${comboName(B.sel,'all')}`);break}
   case'comboPlay':{const c=P.combos.find(x=>x.id===v);if(c)playCombo(c);break}
   case'comboDel':{const k=P.combos.findIndex(x=>x.id===v);if(k<0)break;const c=P.combos[k];P.combos.splice(k,1);save();render();snack('Combinație ștearsă',()=>{P.combos.splice(k,0,c);save();render()});break}
   case'exPrev':case'exNext':case'exGo':{const Q=S.q;const to=a==='exPrev'?Q.i-1:a==='exNext'?Q.i+1:+v;if(to<0||to>=Q.items.length)break;Q.i=to;Q.sel=(Q.ans[to]||[]).slice();Q.qStart=Date.now();S.sheet=null;S.fx='q';render();break}
   case'exFlag':{const Q=S.q;Q.flags=Q.flags||[];Q.flags[Q.i]=!Q.flags[Q.i];render();break}
   case'exSubmit':submitExamNow();break;
   case'soTog':{M.setOption(S.so.id,v,!M.setFlags(S.so.id)[v]);render();break}
   case'soPin':{M.togglePin(v);S.sheet=null;S.so=null;render();toast(M.setFlags(v).pinned?'Fixat sus':'Nu mai e fixat');break}
   case'soArch':{const was=M.setFlags(v).archived;M.toggleArchive(v);S.sheet=null;S.so=null;render();toast(was?'Scos din arhivă':'Arhivat (îl găsești în folderul lui)');break}
   case'soDup':{const id=M.duplicateSet(v);S.sheet=null;S.so=null;render();toast(id?'Copie creată':'Nu am putut duplica');break}
   case'profRename':{const a=prof();if(a&&S.prName&&S.prName.trim()){M.renameProfile(a.id,S.prName);S.prName=null;render();toast('Profil redenumit')}break}
   case'profDel':{M.deleteProfile(v);S.sheet=null;render();toast('Profil șters de pe telefon');break}
   case'resetAppConfirm':{S.sheet=null;render();D.resetAppAll().then(()=>{location.reload()}).catch(err=>toast(err&&err.message||'Resetarea a eșuat'));break}
   case'igOpen':S.ig={folder:p||'',text:'',title:''};S.sheet={k:'ig'};render();break;
   case'igFile':pickFile(f=>igRun([f]),{raw:true,accept:'.pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain'});break;
   case'igText':{const t=(S.ig.text||'').trim();if(t.length<20){toast('Lipește întâi grilele');break}igRun([IMP.textAsFile(t)]);break}
   case'igFolder':S.ig.folder=v;render();break;
   case'igReset':S.ig={folder:S.ig.folder,text:'',title:''};render();break;
   case'igSave':{const g=S.ig;const r=IMP.saveExtracted(g.ex,g.title,g.folder||null);const folder=g.folder;S.ig=null;S.sheet=null;DV=null;if(folder){if(folder==='rez'){S.tab='rez';S.stack=[]}push('folder',folder)}else{S.tab='fac';S.stack=[];render()}toast(`Set importat · ${plural(r.n,'grilă','grile')}`);break}
   case'bkMerge':{const mp=S.mergePlan;S.sheet=null;S.mergePlan=null;render();mp.apply().then(r=>{S.stack=[];S.tab='panou';S.live=null;DV=null;snack('Backup unit cu datele de pe telefon',()=>{r.undo().then(()=>{DV=null;render()})},{ms:10000,done:'Unirea a fost anulată'})}).catch(err=>toast(err&&err.message||'Unirea a eșuat'));break}
   case'story':openStoryKey(v);break;
   case'sqOpt':{const st=S.sqs[p],it=S.sqItems[p];if(!st||!it||st.done)break;const i=+v;if(M.isMulti(it.q)){st.sel=st.sel.includes(i)?st.sel.filter(x=>x!==i):[...st.sel,i];S.stRev++;S.stNoAnim=true;render()}else{st.sel=[i];sqAnswer(p)}break}
   case'sqCheck':sqAnswer(p);break;
   case'stTf':{const item=tfOfDay().find(x=>x.id===p);if(!item||S.stTf[p])break;const pick=v==='1';S.stTf[p]={pick};buzz(pick===item.isTrue);S.stRev++;S.stNoAnim=true;render();break}
   case'sfFlip':{S.sff[p]=!S.sff[p];const el=t.closest('.st-card');if(el)el.classList.toggle('flip',!!S.sff[p]);break}
   case'lessonTest':{const its=lesson();clearTimeout(storyT);storyClosing=false;S.story=null;render();startItems(its,'Lecția zilei · test','errday');break}
   case'errday':clearTimeout(storyT);storyClosing=false;if(S.story!=null){S.story=null;render()}startErrDay();break;
   case'storyCards':clearTimeout(storyT);storyClosing=false;S.story=null;render();startCards('due');break;
   case'notifTog':(async()=>{
     if(P.notifOn){P.notifOn=false;S.notifHint=null;save();render();refreshReminders();toast('Memento oprit');return}
     if(N.notifSupported){
       const r=await N.requestNotifPermission();
       if(!r.ok){
         S.notifHint=r.state==='error'?`Nu am putut cere permisiunea (${r.err||'eroare necunoscută'}). Poți porni notificările și manual: Setări Android › Aplicații › StudyX › Notificări.`
           :`Android a blocat notificările pentru StudyX. Deschide Setări › Aplicații › StudyX › Notificări și pornește-le, apoi revino aici: se activează singur.`;
         render();toast('Notificările sunt blocate în Android');return}
     }
     S.notifHint=null;P.notifOn=true;save();render();refreshReminders();toast(N.notifSupported?`Memento zilnic la ${P.notifTime}`:'Pornit. Pe telefon primești mementoul la ora aleasă')})();break;
   case'notifSave':{const el=document.getElementById('notif-time');const val=el&&el.value;if(val&&/^\d{2}:\d{2}$/.test(val))P.notifTime=val;save();S.sheet=null;render();refreshReminders();toast(P.notifOn?`Memento zilnic la ${P.notifTime}`:'Ora salvată. Pornește mementoul ca să-l primești');break}
   case'storyNav':storyStep(+v);break;
   case'closeStory':closeStory();break;
   case'toast':toast(v);break;
  }
});

/* ---------- reglaje ---------- */
function applyP(){
  const a=ACC[P.acc],r=document.documentElement.style;
  r.setProperty('--acc',a.a);r.setProperty('--acc2',a.b);r.setProperty('--acc-ink',a.ink);r.setProperty('--m1',a.m1);r.setProperty('--m2',a.m2);r.setProperty('--m3',a.m3);
  r.setProperty('--acc-soft',`color-mix(in srgb, ${a.a} 15%, transparent)`);
  r.setProperty('--racc',P.rez?REZ.a:a.a);r.setProperty('--racc2',P.rez?REZ.b:a.b);
  const g=P.glass/100;r.setProperty('--ga',(0.92-g*0.55).toFixed(2));r.setProperty('--blur',Math.round(4+g*26)+'px');
  r.setProperty('--rs',(P.rad/100).toFixed(2));
  scr.classList.remove('light','dark');scr.classList.add(P.theme);
  scr.classList.toggle('no-blur',!P.fxFull);
  env.onTheme(P.theme);
}
function setP(k,v){P[k]=v;save();applyP();render()}
/* Comutarea Luminos/Întunecat: cerc care se extinde din punctul atins (View Transition, doar transform/clip),
   cu rezervă simplă (fundal vechi care se estompează) dacă WebView-ul nu o suportă. */
let themeBusy=false;
function themeSwitch(ev,row){
  if(themeBusy)return;
  const next=P.theme==='dark'?'light':'dark';
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rc=row.getBoundingClientRect();
  const x=ev&&ev.clientX?ev.clientX:rc.left+rc.width/2,y=ev&&ev.clientY?ev.clientY:rc.top+rc.height/2;
  const R=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y))+8;
  const pop=()=>requestAnimationFrame(()=>{const sv=scr.querySelector('.it[data-act="theme"] .tile svg');if(sv&&sv.animate)sv.animate([{transform:'rotate(-120deg) scale(.3)',opacity:.1},{transform:'rotate(12deg) scale(1.18)',opacity:1,offset:.65},{transform:'none',opacity:1}],{duration:520,easing:'cubic-bezier(.22,.9,.3,1)'})});
  if(reduce){setP('theme',next);return}
  if(typeof document.startViewTransition==='function'){
    themeBusy=true;
    try{
      const vt=document.startViewTransition(()=>{setP('theme',next)});
      vt.ready.then(()=>{document.documentElement.animate({clipPath:[`circle(0px at ${x}px ${y}px)`,`circle(${R}px at ${x}px ${y}px)`]},{duration:560,easing:'cubic-bezier(.3,.75,.25,1)',pseudoElement:'::view-transition-new(root)'});pop()}).catch(()=>{});
      vt.finished.finally(()=>{themeBusy=false});
    }catch(err){themeBusy=false;setP('theme',next);pop()}
    return;
  }
  const ov=document.createElement('div');ov.className='theme-veil';ov.style.background=getComputedStyle(scr).getPropertyValue('--bg')||'#000';scr.appendChild(ov);
  setP('theme',next);pop();
  ov.animate([{opacity:1},{opacity:0}],{duration:380,easing:'ease-out'}).onfinish=()=>ov.remove();
  setTimeout(()=>{if(ov.parentNode)ov.remove()},700)
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(S.story!=null)closeStory();else if(S.sheet){S.sheet=null;S.qe=null;render()}else back()}});
/* Datele s-au schimbat (răspuns, set nou, import): recalculăm și redesenăm, fără să stricăm o foaie deschisă. */
D.subscribe(()=>{DV=null;if(S.sheet&&['qe','nf','prof','sopt','ig','cnt','combo','exnav','exsub','notif','exam'].includes(S.sheet.k))return;render()});
D.onStorageIssue(msg=>toast(msg));
applyP();render();
{
  const sp=document.getElementById('sx-splash');
  if(sp){
    if(matchMedia('(prefers-reduced-motion: reduce)').matches||scr.classList.contains('lite')){
      sp.remove();
    }else{
      requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(()=>{
        sp.style.pointerEvents='none';
        sp.classList.add('out');
        playPanouIntro(true);
        setTimeout(()=>{if(sp.parentNode)sp.remove()},380);
      },1250)));
    }
  }else{
    playPanouIntro(false);
  }
}
window.__sx={S,go,back,render,closeStory,playPanouIntro,canBackInside(){return S.story!=null||!!S.sheet||S.stack.length>0},get canBack(){return this.canBackInside()||S.tab!=="panou"}};
/* după o actualizare: o singură dată, „Actualizat la X” */
if((P.seenVer||hadPrefs)&&P.seenVer!==env.version)setTimeout(()=>toast(`StudyX actualizat la ${env.version}`),1200);
if(P.seenVer!==env.version){P.seenVer=env.version;save()}
if(BANK.lastSeeded)setTimeout(()=>toast(`Banca de Rezidențiat: ${plural(BANK.lastSeeded,'grilă nouă','grile noi')}`),2600);
if(FACB.lastSeededFac)setTimeout(()=>toast(`Facultate › Medicina de recuperare: ${plural(FACB.lastSeededFac,'întrebare nouă','întrebări noi')}`),BANK.lastSeeded?5200:2600);
setTimeout(()=>updCheckRun(true),1250);
/* memento: reprogramăm la pornire, la revenirea în aplicație și după fiecare sesiune */
refreshReminders();
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){DV=null;
  if(N.notifSupported)N.hasPermission().then(ok=>{
    if(ok&&S.notifHint&&!P.notifOn){S.notifHint=null;P.notifOn=true;save();refreshReminders();render();toast(`Memento zilnic la ${P.notifTime}`)}
    else if(!ok&&P.notifOn){P.notifOn=false;save();render();toast('Notificările au fost oprite din Android')}
  }).catch(()=>{});
  refreshReminders();if(S.tab==='panou'&&!S.stack.length&&S.story==null&&!S.sheet)render()}});
N.onReminderTap(x=>{const k=(x&&x.key)||'panou';S.sheet=null;S.story=null;go('panou');if(k==='errday')setTimeout(startErrDay,450);else if(k.startsWith('folder:'))setTimeout(()=>startQuiz(k),450)});
}
