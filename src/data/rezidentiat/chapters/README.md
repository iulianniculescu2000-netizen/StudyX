# Capitole structurate (.json)

Pune fișierele `.json` (`schemaVersion: "1.0"`) în subfolderele corespunzătoare:
- `kumar/` — Kumar și Clark (`preset: "kumar"`)
- `lawrence/` — Lawrence (`preset: "lawrence"`)
- `sinopsis/` — Sinopsis (`preset: "sinopsis"`)

Sunt încărcate lazy pe fundal de `src/lib/structuredChapters.ts` și alimentează automat Chat-ul AI, Explicațiile AI și „Vezi în carte”. Capitolele fără `.json` folosesc automat fallback-ul din `*.pages.json`.
