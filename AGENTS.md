# Stadion Króla

Zanim zaczniesz: `~/Documents/GitHub/gamedev-kb/AGENTS.md`.

- Geometria tylko w `tools/build_stadion.py` (+ `kit.py`); nie poprawiaj GLB ręcznie. `npm run model`, potem zrzuty.
- Fazy `W_*` (2015) i `N_*` (2022) w nazwach siatek sterują przełącznikiem etapów. Nazwa materiału = klucz w `MATY` (`src/stadion.ts`).
- Kolor wierzchołka to przesłonięcie nieba, mnoży tylko światło otoczenia.
- Ściany widowni dodawaj przez `facing()`: kierunek obiegu zależy od strony, odwrócony stopień znika i widać czerń.
- Zrzuty: `node tools/shots.mjs KATALOG nazwa:pora[+kibice+oprawa+pokaz+2015]:x,y,z:cx,cy,cz:fov` i porównanie ze `zdjecia/`.
- Wnętrza, wejścia, ogrodzenie i trasy: `tools/wnetrza.py`. Materiały `Wn_*` świecą same (emisja razy krótkie AO), nie przyjmują światła słońca. Materiał `Kolizja` jest niewidoczny.
- Oprawy nocne poza jupiterami: funkcja `lampy()` w `src/stadion.ts` (analityczne linie opraw wzdłuż niecki, bez lamp three.js). Pomieszczenia promenady: lista `POKOJE`, a otwory w ścianie wynikają z niej (`otwory()`, `mur()`).
- Teren wokół stadionu: `tools/strefa.py` (maska nawierzchni, miejsca parkingowe, auta, mur, słup, krawężniki). Używają go oba buildery: `build_otoczenie.py` zapisuje maskę i auta, `build_stadion.py` geometrię, więc po zmianie uruchom oba.
- Krawędź trybun od murawy: `barierka()`, `schodki()` i lista `SCHODKI` w `tools/build_stadion.py`; balustrada sama omija furtki z tej listy. Pręty rysuje `pretyPlotu()` (`Barierka_Prety`, `Furtka_Prety`).
- Test: `npm run build && node tools/test.mjs && node tools/trasy.mjs && node tools/wybor.mjs` (drugi sprawdza drożność każdej trasy; uruchom po każdej zmianie geometrii).
- Atlas Arena, Sport Arena i kasy przy al. Unii: `tools/hale.py`, materiały `At_*`, `Ha_*`, `Ks_*` (osobne siatki, żeby nie psuć dokładności kwantyzacji stadionu). Stałe środka i promieni Atlasa oraz bryły hali powtarzają się w shaderach (`cienHal`, wycięcie fosy w `src/otoczenie.ts`); zmieniaj razem.
- Boisko treningowe: `tools/trening.py`, materiały `Tr_*`. Układ (u w poprzek, v wzdłuż), obrys ogrodzenia i maszty powtarzają się w `TRENING` w `src/stadion.ts` (cień band, światło masztów, wycięcie gruntu); zmieniaj razem. Znak na bandach rysuje `bandaTreningowa()` bez czcionki.
- Ogrodzenie terenu, bramy wjazdowe 3 i 4, stare bramy z przeplatanką: `tools/plot.py`, materiały `Pl_*`. Pręty rysuje shader `pretyPlotu()` z UV w metrach. `LINIE` wyznaczają też pas bez drzew w `build_otoczenie.py`, więc po zmianie uruchom oba buildery. Szlabany i budki: `tools/strefa.py`.
- Auta: `tools/build_auta.py` (oryginały z `zrodla/auta/`, poza repo) daje `auta.glb` i atlas; w scenie `src/auta.ts`: dwa `BatchedMesh` (stojące rzucają cień do mapy, jadące mają plamę cienia, bo mapa cieni jest statyczna), trzy poziomy szczegółów, ruch po osi `ruch` z `otoczenie.json`. Czwarta składowa koloru egzemplarza steruje kołami i światłami.
- Krzesełka: liczba, numery i układ rzędów tylko z `tools/miejsca.txt` (plan miejsc klubu); położenie liczy `tools/miejsca.py`, razem z przejściami w łukach.
- Każdy wymiar ma wpis z pewnością w `docs/pomiary.md`; zmyślone elementy oznaczaj.
- Oprawa: `src/oprawa.ts` (barwy kartonów, płachta), rysunek sektorówki `tools/build_sektorowka.py`.
- `compileAsync` tylko pod `postfx.sceneTarget`; grunt ma otwór pod murawą, nie zasłaniaj go inną płaszczyzną na tej samej wysokości.
- Herb (`Herb`, `Herb_Maly`, `Wn_Herb`) to siatka z `Kit.herb()`, nie tekstura: znaki z przezroczystego płótna 2D znikały na iPhonie. Ścieżki powtarzają się w `src/napisy.ts` i `tools/kit.py`; zmieniaj razem.
- Pamięć na telefonie: płótno 2D zwalnia się po wysłaniu do GPU (`tex()`), mapy cieni nieużywanej pory są usuwane. Po utracie kontekstu WebGL strona wczytuje się od nowa w tym samym widoku (`src/main.ts`), bo zwolnionych źródeł nie da się wysłać drugi raz.
- Ścieżki assetów pisz jako zwykły napis `'assets/plik'`: wtyczka w `vite.config.ts` wstawia skrót treści do nazwy pliku w `dist/` (`stadion.<skrót>.glb`), żeby stary kod z cache nie dostał nowego modelu. Ścieżki sklejanej z kawałków nie zobaczy.
- Okolica (dworzec, tory, wiadukty, al. Unii na północ): `tools/teren.py` (rzeźba terenu, płaska pod stadionem), `tools/ulice.py` (nawierzchnie, latarnie, trasy aut, mapa światła), `tools/build_okolica.py` (materiały `Ok_*`). Po zmianie w `teren.py` lub `ulice.py` uruchom `python3 tools/build_otoczenie.py` i `npm run model:okolica`. Pary kanałów maski nawierzchni: `KIND` w `ulice.py` i shader gruntu w `src/otoczenie.ts`; zmieniaj razem.
- Tło miasta i gwiazdy: `tools/build_miasto.py` daje `miasto.bin`, rysuje `src/miasto.ts` (trzy wywołania rysowania). Gwiazd nie rysuj w shaderze nieba.
- Światło latarni nocą to jedna mapa `swiatla.webp`, kanał R sód, kanał G białe maszty parkingów (funkcja `ulica()` w `src/stadion.ts`, opcja `ulica` w `latka()`), bez lamp three.js. Światło niecki stadionu ogranicza `niecka()`, żeby dach z góry był ciemny.
- Krzesełko: `krzeselko()` w `src/krzesla.ts`, trzy stopnie szczegółu. Puste siedzisko jest złożone, z kibicami rozłożone (`zajete()`). Dalekie egzemplarze chowa shader wokół `uOko`, więc promień `R` musi być wspólny.
- Oprawy: warianty w `WARIANTY` (`src/oprawa.ts`), rysunki `tools/build_oprawy.py`. Dym to symulacja na GPU w `src/dym.ts`: przekrój trybuny i dachu (`odl()`, `dachY()`, `pelne()`) powtarza wymiary modelu, więc po zmianie dachu lub trybuny południowej popraw oba. Blask rac na scenie: `race()` w `src/stadion.ts`. Zrzut: `noc+oprawa=race`. Na telefonie (`TELEFON`) lista zawiera tylko warianty bez `zrodla`, czyli bez dymu i rac.
