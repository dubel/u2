# Źródła i licencje

| Zasób | Autor, licencja | Użycie |
|---|---|---|
| Budynki, drogi, zieleń | © OpenStreetMap contributors, ODbL | `otoczenie.json` |
| Ortofotomapa | Główny Urząd Geodezji i Kartografii, geoportal.gov.pl | `grunt_*.webp`, pomiary |
| Beton (Concrete019), trawa (Grass001) | ambientCG, CC0 | `assets/tex/` |
| Drzewa | EZ-Tree, Daniel Greenheck, MIT; kora: Poly Haven i TextureCan, CC0 | `drzewa.webp` |
| Sektorówka z meczu otwarcia | rysunek własny na wzór zdjęcia oprawy kibiców ŁKS, napis czcionką Z003 (URW) | `sektorowka.webp` |
| Kibice | postacie i animacje Mixamo (Adobe), wyrenderowane do sprite'ów | `kibice*.webp` |
| three.js, three-mesh-bvh | MIT | kod |

Herb klubu i napisy są odrysowane (`src/napisy.ts`); herb jest znakiem ŁKS Łódź. Zdjęcia, na których wzorowano model,
należą do autorów i nie wchodzą do repozytorium (`zdjecia/` jest ignorowane).

Wzór wnętrz, wejść i napisu (tylko oglądane): [Stadium Guide](https://www.youtube.com/watch?v=3_r2FLWyrRE), [StylKibica](https://www.youtube.com/watch?v=5eUwkcCgOJk),
[ŁKS TV](https://www.youtube.com/watch?v=xZ94bRDjezU), [REMBA TV](https://www.youtube.com/watch?v=E7axHhz8J0o), [Otwarcie lóż](https://www.youtube.com/watch?v=AVD06laPB48),
[FAQ i plan stadionu](https://lkslodz.pl/bilety/faq/), [Skybox](https://lkslodz.pl/skybox/).

Opis konstrukcji: builderpolska.pl, sztuka-architektury.pl, modernizacjaroku.org.pl, whitemad.pl, uml.lodz.pl, lkslodz.pl, Wikipedia.
- `data/strefa.json`, `public/assets/nawierzchnie.webp`, układ parkingów i ulic: © OpenStreetMap contributors, ODbL.
- `data/okolica.json`, `data/miasto.json`, `okolica.glb`, `miasto.bin`, `nawierzchnie_daleko.webp`: © OpenStreetMap contributors, ODbL.
- `data/wysokosci.npz`, `teren.bin`: numeryczny model terenu, Główny Urząd Geodezji i Kartografii, geoportal.gov.pl.
- `data/gwiazdy.csv`: katalog Hipparcos, ESA 1997, pobrany z archiwum ESA.
- Oprawa „Męczy nas piłka… ale nie tylko dla piłki tutaj jesteśmy” i nocne racowisko: odrysowane i odtworzone na podstawie prywatnych zdjęć z meczów; autorzy oryginalnej oprawy to kibice ŁKS. Zdjęć nie ma w repozytorium.
- Krzesełka i światło nocne: zamodelowane na podstawie prywatnych zdjęć ze stadionu i zdjęć producenta (Nowy Styl); zdjęć nie ma w repozytorium.
- Tablice pamiątkowe, wejście MEDIA i napis ŁÓDŹ na elewacji zachodniej narysowane od nowa na podstawie obejrzanych zdjęć z Wikimedia Commons; zdjęć nie ma w repozytorium.
- Auta: modele ze Sketchfab na licencji [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): [low-poly Škoda Octavia RS 2020](https://sketchfab.com/3d-models/low-poly-skoda-octavia-rs-2020-d567807ce57e415ba9a1ffdf07e0cf5b) (D_U); [low-poly Volkswagen Passat B8](https://sketchfab.com/3d-models/low-poly-volkswagen-passat-b8-de203c04b4da40c8beb9a460ffe3eb7e) (D_U); [Dacia Logan Low Poly](https://sketchfab.com/3d-models/dacia-logan-low-poly-aedc2d2f43fb40639d17b77f3f5c8d47) (solid3DDD); [Dacia Duster Low Poly](https://sketchfab.com/3d-models/dacia-duster-low-poly-ea275644cd634593b6a97eacf0ede405) (solid3DDD); [Audi A4 (B9) - Single Mesh Static Prop](https://sketchfab.com/3d-models/audi-a4-b9-single-mesh-static-prop-d9b608298ef64cc5813286bc63629c8e) (Dester); [Opel Astra 2008 (From scan)](https://sketchfab.com/3d-models/opel-astra-2008-from-scan-4591ce5c3b444d0197e8cea7d6cd033c) (Exidnost); [Low Poly Car - BMW E46 1998](https://sketchfab.com/3d-models/low-poly-car-bmw-e46-1998-d9bfd8126e754164b48ded833c017bbf) (ROH3D); [Compact Hatchback](https://sketchfab.com/3d-models/compact-hatchback-abbd4e65bbf1475b866d84735088b8ff) (RCC Design). Zmiany: usunięte wnętrza i niewidoczne ściany, uproszczona siatka, wspólny atlas, wymienny kolor lakieru, zmyślone polskie tablice rejestracyjne (`tools/build_auta.py`). Nazwy i znaki producentów należą do ich właścicieli.
- Atlas Arena, Sport Arena im. Żylińskiego i kasy przy al. Unii zamodelowane od nowa na podstawie obejrzanych zdjęć z Wikimedia Commons (Zorro2212, Stevenlodz), Google Street View i panoram użytkowników Map Google; żadne z nich nie jest w repozytorium. Nazwa i znak Atlas Arena należą do właścicieli.
- Ogrodzenie terenu i bramy: przebieg © OpenStreetMap contributors (ODbL) i ortofotomapa GUGiK, wygląd na podstawie obejrzanego Google Street View; przeplatanka i napis ze starych bram odrysowane ze zdjęcia, które nie jest w repo.
- Boisko treningowe: położenie i linie z ortofotomapy GUGiK, bandy, piłkochwyty, ławki i bramki zamodelowane od nowa na podstawie obejrzanej galerii Radia Łódź z treningu 23.06.2026 (fot. Robert Zwoliński); zdjęć nie ma w repozytorium.
- Sklep, sektor gości i strefa wschodnia odrysowane na podstawie obejrzanych zdjęć (lodz.pl, radiolodz.pl, lkslodz.pl), filmu z YouTube i Google Street View; żaden z tych materiałów nie jest w repozytorium.
- Światło nocne, wejścia i promenada (tylko oglądane): [mecz ŁKS – Jagiellonia](https://www.youtube.com/watch?v=_lXj_KHGJQI), [Stadium Tour](https://www.youtube.com/watch?v=P7VT5rFMxTg), [vlog TS Podbeskidzie](https://www.youtube.com/watch?v=bKusCEOfyLc), raporty z budowy ŁKS TV: [listopad 2021](https://www.youtube.com/watch?v=0kAPsGuxWT4), [styczeń 2022](https://www.youtube.com/watch?v=8WMWjQFs7is), [kwiecień 2022](https://www.youtube.com/watch?v=siUokyJXW4A), [mapa cateringu klubu](https://lkslodz.pl/kibice/catering/).
