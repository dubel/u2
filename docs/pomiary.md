# Pomiary i pewność danych

Układ: środek boiska = (0, 0), +Y wzdłuż osi boiska ku trybunie północnej, +X ku al. Unii, Z w górę, metry.
Punkt odniesienia 51.758950825 N, 19.426292 E; oś boiska obrócona o 130,88° od wschodu (`tools/geo.py`).

| Element | Wartość | Skąd | Pewność |
|---|---|---|---|
| Boisko | 105 × 68 m | dane publiczne, OSM, ortofotomapa | wysoka |
| Obrys dachu | wschód 78,4, zachód 81,5, północ i południe 99 m od środka | ortofotomapa 0,1 m, poprawka na pochylenie zdjęcia | wysoka (ok. 0,5 m) |
| Dźwigary | 46 sztuk, moduł 12,6 m, z tego 17 z etapu 2015 | ortofotomapa; liczba 17 podana w publikacjach | wysoka |
| Leje membrany | 8,7 m od krawędzi, w środku pola | ortofotomapa | wysoka |
| Głębokość i krzywizna lejów | 5,6 m | zdjęcia od spodu i z drona | średnia |
| Wysokość dachu | 25,8 m w najwyższym miejscu; zewnętrzna krawędź 21,5 m | 25,82 m z publikacji; krawędź ze zdjęć | pierwsza wysoka, druga średnia |
| Promenada, wieniec | 4,7 m i 14,3 m | zdjęcia | średnia |
| Widownia | 26 rzędów po 0,80 m, promień łuków 10 m | ortofotomapa, zdjęcia | średnia |
| Krzesełka | 18 137 w modelu, 18 029 oficjalnie | rozstaw 0,508 m przyjęty | różnica 0,6% |
| Etap 2015 | ok. 5679 w modelu, 5700 oficjalnie | jak wyżej | dobra |
| Napis ŁKS ŁÓDŹ na wschodniej | położenie i litery | zdjęcia z 2022 r. | średnia |
| Czerwone „chmury” na pozostałych trybunach | rozkład losowy w pasie rzędów 8–18 | zdjęcia | przybliżenie, nie krzesełko po krzesełku |
| Elewacja zachodnia | podział szkła, „ŁÓDŹ”, pionowe pasy | zdjęcia | dobra |
| Biurowiec północny | obrys z ortofotomapy, 18 m wysokości | brak zdjęcia elewacji | **elewacja zmyślona** |
| Wnętrza (loże, hol, kasy) | brak | | poza zakresem |

## Rozbieżności i braki

- Rysunków projektowych nie znaleziono w otwartym internecie. Projekt: Perbo-Projekt (Kraków) i DiG Sowińscy (Gliwice);
  program funkcjonalno-użytkowy: Sweco 2018, przetarg ZIM-DZ.2620.3.2019. Dokumentację można uzyskać z Zarządu Inwestycji
  Miejskich w trybie dostępu do informacji publicznej.
- Publikowana „szerokość do krawędzi dachu 119,84 m” nie zgadza się z ortofotomapą (ok. 160 m). Model trzyma się ortofotomapy.
- Usługa WCS GUGiK (NMPT, NMT) zwróciła dla tego arkusza same zera, więc wysokości nie są potwierdzone LIDAR-em.
- Lampy, auta, drzewa przy placu i wysokości części budynków są przybliżone.
