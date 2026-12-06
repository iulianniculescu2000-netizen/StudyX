"""
Banca de flashcarduri de Rezidențiat -> app/data/banca-carduri.json (intră în APK, ca banca de grile).

Intrare: un folder cu fișiere .json (implicit Desktop\\Carduri-Rezidentiat). Fiecare fișier are un pachet
sau o listă de pachete în formatul:

  {
    "book": "Kumar",                      (opțional: "Kumar" implicit, sau "Lawrence")
    "chapter": "Hematologie",             (capitolul, ca în banca de grile; diacriticele/majusculele nu contează)
    "theme": "Anemia aplastica",          (opțional: tema din capitol; dacă lipsește din bancă, se creează)
    "deck": "Anemia aplastică — esențiale",
    "cards": [ { "front": "...", "back": "...", "source": "Kumar, p. 359" } ]
  }

Reguli (le respectă și app/data/cardbank.ts):
- ID-uri stabile: pachetul după (carte, capitol, temă, titlu), cardul după (pachet, față).
  Rularea repetată nu dublează nimic; un card cu fața schimbată e un card nou.
- Capitolele și temele existente se iau din app/data/banca-rez.json (aceleași foldere ca la grile).
- Ce a șters utilizatorul pe telefon nu revine (aplicația ține minte ce a adăugat).
- Scriptul se oprește cu eroare la: capitol necunoscut, card fără față/spate, sursă în alt format decât „Carte, p. N”,
  fețe duplicate în același pachet.

Folosire:  python scripts/banca-carduri.py [folder-intrare]
"""
import hashlib
import json
import re
import sys
import time
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BANK_REZ = ROOT / 'app' / 'data' / 'banca-rez.json'
OUT = ROOT / 'app' / 'data' / 'banca-carduri.json'
DEFAULT_IN = Path.home() / 'Desktop' / 'Carduri-Rezidentiat'
BOOKS = {'kumar': 'rzbf-book-kumar', 'lawrence': 'rzbf-book-lawrence'}
SOURCE_RE = re.compile(r'^(Kumar|Lawrence|Sinopsis)[^,]*, p\. ?\d+(\s*[-–]\s*\d+)?$')


def norm(s: str) -> str:
    s = unicodedata.normalize('NFD', str(s or '')).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()


def h(*parts: str, n: int = 10) -> str:
    return hashlib.sha1('|'.join(parts).encode('utf-8')).hexdigest()[:n]


def main() -> int:
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_IN
    if not src.is_dir():
        print(f'Nu găsesc folderul {src}')
        return 1
    folders = json.loads(BANK_REZ.read_text(encoding='utf-8'))['folders']
    by_parent: dict[str, list[dict]] = {}
    for f in folders:
        by_parent.setdefault(f.get('parentId') or '', []).append(f)

    errors: list[str] = []
    out_folders: dict[str, dict] = {}
    decks: dict[str, dict] = {}
    for file in sorted(src.glob('*.json')):
        try:
            data = json.loads(file.read_text(encoding='utf-8'))
        except Exception as e:  # noqa: BLE001
            errors.append(f'{file.name}: JSON invalid ({e})')
            continue
        for k, d in enumerate(data if isinstance(data, list) else [data]):
            where = f'{file.name}#{k + 1}'
            book_id = BOOKS.get(norm(d.get('book') or 'kumar').split(' ')[0])
            if not book_id:
                errors.append(f'{where}: carte necunoscută „{d.get("book")}”')
                continue
            chap = next((f for f in by_parent.get(book_id, []) if norm(f['name']) == norm(d.get('chapter', ''))), None)
            if not chap:
                errors.append(f'{where}: capitol necunoscut „{d.get("chapter")}” (vezi capitolele din banca-rez.json)')
                continue
            folder_id = chap['id']
            theme = (d.get('theme') or '').strip()
            if theme:
                th = next((f for f in by_parent.get(chap['id'], []) if norm(f['name']) == norm(theme)), None)
                if th:
                    folder_id = th['id']
                else:
                    folder_id = 'rzcf-' + h(chap['id'], norm(theme))
                    out_folders[folder_id] = {'id': folder_id, 'name': theme, 'emoji': chap.get('emoji', '🃏'),
                                              'color': chap.get('color', 'pink'), 'parentId': chap['id']}
            title = (d.get('deck') or '').strip()
            if not title:
                errors.append(f'{where}: lipsește titlul pachetului („deck”)')
                continue
            deck_id = 'rzcd-' + h(book_id, norm(d['chapter']), norm(theme), norm(title))
            deck = decks.setdefault(deck_id, {'id': deck_id, 'folderId': folder_id, 'title': title, 'cards': []})
            seen = {norm(c['front']) for c in deck['cards']}
            for j, c in enumerate(d.get('cards') or []):
                front, back, source = (c.get('front') or '').strip(), (c.get('back') or '').strip(), (c.get('source') or '').strip()
                if not front or not back:
                    errors.append(f'{where} card {j + 1}: lipsește fața sau spatele')
                    continue
                if source and not SOURCE_RE.match(source):
                    errors.append(f'{where} card {j + 1}: sursa „{source}” nu e de forma „Kumar, p. 359”')
                    continue
                if norm(front) in seen:
                    errors.append(f'{where} card {j + 1}: față repetată în pachet')
                    continue
                seen.add(norm(front))
                card = {'id': 'rzcc-' + h(deck_id, norm(front), n=12), 'front': front, 'back': back}
                if source:
                    card['source'] = source
                deck['cards'].append(card)

    if errors:
        print('Am găsit probleme; banca NU a fost scrisă:')
        for e in errors:
            print(' -', e)
        return 1
    bank = {'version': 1, 'builtAt': int(time.time() * 1000), 'folders': list(out_folders.values()),
            'decks': [d for d in decks.values() if d['cards']]}
    OUT.write_text(json.dumps(bank, ensure_ascii=False, indent=1), encoding='utf-8')
    n = sum(len(d['cards']) for d in bank['decks'])
    print(f'Scris {OUT.name}: {len(bank["decks"])} pachete, {n} carduri, {len(out_folders)} teme noi.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
