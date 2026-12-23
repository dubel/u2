# Stadion Króla w 3D

Interaktywna rekonstrukcja Stadionu Miejskiego im. Władysława Króla w Łodzi (al. Unii Lubelskiej 2): trybuna zachodnia
z 2015 r. i trzy trybuny otwarte 22 kwietnia 2022 r. Geometria powstaje w Blenderze ze skryptu, widok działa w przeglądarce (three.js).

```
npm install
npm run dev              # http://localhost:3050
npm run build            # dist/
npm run model            # Blender: public/assets/stadion.glb, krzeselka.bin, stadion.json
node tools/test.mjs      # test interakcji i czas GPU na dist/
```

## Sterowanie

| | mysz i klawiatura | pad Xbox |
|---|---|---|
| film / z lotu / losowe krzesełko | przyciski na dole | Menu / View / Y |
| spacer | WASD, Shift (bieg), spacja (skok), przeciąganie (rozglądanie) | drążki, spust, A |
| widok z miejsca | klik w krzesełko | Y |
| kibice, pora dnia | przyciski na dole | X, krzyżak w górę |

Parametry adresu: `?pora=dzien|zachod|noc`, `?kibice`, `?etap=2015`, `?czysto` (bez interfejsu), `?skala=1` (stała rozdzielczość).

Wymiary i ich pewność: [docs/pomiary.md](docs/pomiary.md). Źródła i licencje: [docs/CREDITS.md](docs/CREDITS.md).
