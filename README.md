# Stadion Króla w 3D

Na żywo: https://dubel.dev/u2/ (push na `master` publikuje przez GitHub Actions).

Interaktywna rekonstrukcja Stadionu Miejskiego im. Władysława Króla w Łodzi (al. Unii Lubelskiej 2): trybuna zachodnia
z 2015 r. i trzy trybuny otwarte 22 kwietnia 2022 r. Geometria powstaje w Blenderze ze skryptu, widok działa w przeglądarce (three.js).

```
npm install
npm run dev              # http://localhost:3050
npm run build            # dist/
npm run model            # Blender: public/assets/stadion.glb, krzeselka.bin, stadion.json
npm run model:okolica    # Blender: dworzec, tory, wiadukty, ulice (public/assets/okolica.glb)
node tools/test.mjs      # test interakcji i czas GPU na dist/
node tools/trasy.mjs     # drożność tras od kołowrotów do krzesełek
node tools/wybor.mjs     # panel wyboru miejsca: plan, listy, telefon
node tools/mruga.mjs zdjecia/m dzien   # mrugnięcia w filmie, klatka po klatce
node tools/start.mjs 30 40             # czas startu dist/ przy 30 Mb/s i 40 ms
```

## Sterowanie

| | mysz i klawiatura | pad Xbox |
|---|---|---|
| film / z lotu / losowe krzesełko | przyciski na dole | Menu / View / Y |
| spacer | WASD, Shift (bieg), spacja (skok), przeciąganie (rozglądanie) | drążki, spust, A |
| spacer z przewodnikiem: 22 sektory od kołowrotu na krzesełko, klub VIP, Skybox, tunel piłkarzy, sklep U2 ŁKS Store, wjazd narożny, promenada z gastronomią i toaletami | lista „Przejdź od wejścia…”; Shift przyspiesza, WASD przejmuje sterowanie | drążek przejmuje sterowanie |
| widok z miejsca | klik w krzesełko | Y |
| kibice, pora dnia | przyciski na dole | X, krzyżak w górę |

Parametry adresu: `?pora=dzien|zachod|noc`, `?kibice`, `?oprawa` (kartoniada z meczu otwarcia; inne: `?oprawa=meczy`, `dym`, `race`, `barwy`), `?etap=2015`, `?czysto` (bez interfejsu), `?skala=1` (stała rozdzielczość).

Wymiary i ich pewność: [docs/pomiary.md](docs/pomiary.md). Źródła i licencje: [docs/CREDITS.md](docs/CREDITS.md).
