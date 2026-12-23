# Stadion Króla

Zanim zaczniesz: `~/Documents/GitHub/gamedev-kb/AGENTS.md`.

- Geometria tylko w `tools/build_stadion.py` (+ `kit.py`); nie poprawiaj GLB ręcznie. `npm run model`, potem zrzuty.
- Fazy `W_*` (2015) i `N_*` (2022) w nazwach siatek sterują przełącznikiem etapów. Nazwa materiału = klucz w `MATY` (`src/stadion.ts`).
- Kolor wierzchołka to przesłonięcie nieba, mnoży tylko światło otoczenia.
- Ściany widowni dodawaj przez `facing()`: kierunek obiegu zależy od strony, odwrócony stopień znika i widać czerń.
- Zrzuty: `node tools/shots.mjs KATALOG nazwa:pora[+kibice+pokaz+2015]:x,y,z:cx,cy,cz:fov` i porównanie ze `zdjecia/`.
- Test: `npm run build && node tools/test.mjs`.
- Każdy wymiar ma wpis z pewnością w `docs/pomiary.md`; zmyślone elementy oznaczaj.
