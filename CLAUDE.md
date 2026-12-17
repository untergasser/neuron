# Neuron: interaktive Nervenzelle für den Unterricht

Simulation einer Nervenzelle im Browser, reines SVG + JavaScript, ohne Bibliotheken.
Vorbild für Aufbau und Aussehen: https://github.com/untergasser/eudiometer
Ziel-Repository: https://github.com/untergasser/neuron (GPL-3.0)
Geplante Adresse: https://untergasser.github.io/neuron/

## Stand (17.12.2026)

- Zeichnung, Geräte, Steuerbox, Impressum und Datenschutz sind fertig.
- **Die eigentliche Simulation fehlt noch.** Sie ist der nächste Schritt.
- Im Repository lag zuletzt nur `LICENSE`, GitHub Pages war noch nicht eingerichtet.

| Funktioniert | Fehlt noch |
|---|---|
| Regler aller Geräte (Stufen mit − und +) | Einfluss der Regler auf die Zelle |
| Uhr mit Play, Pause, Stop und Zeitlupe | Aktionspotenziale, EPSP, IPSP, Animation |
| Knöpfe „Impuls 1/2“: Standbild der Impulse | Impulse laufend, zur Versuchszeit passend |
| Einzelimpuls: nur Impulsbild leuchtet auf | Reiz auslösen |
| Haken „Beschriftung“ und „Myelinscheide“ | Messkurven (bisher Nulllinie) |
| Nadeln verschiebbar (Maus, Finger, Pfeiltasten), Kabel folgen | Erkennen, was eine Nadelspitze berührt |
| Fünf Sprachen, Vorauswahl nach Browser | Übersetzungen von Muttersprachlern prüfen lassen |

## Dateien

- `index.html`: Titel, Fußzeile, lädt `nervenzelle.svg` mit `<object>`, übernimmt die
  Sprache der Zeichnung für Titel und Fußzeile
- `nervenzelle.svg`: **einzige Quelle** für Zeichnung, Geräte, Stile und Skript
- `base.css`: Aussehen aller HTML-Seiten
- `legal/impressum.html`, `legal/privacy.html`: Link-Text der zweiten ist „Datenschutz“

Es gibt keinen Build-Schritt. Die SVG wird direkt bearbeitet.

## Feste Regeln

1. **Das Skript bleibt in der SVG.** Nur so läuft die Seite auch per Doppelklick
   (`file://`). Ein Skript in `index.html` käme dort nicht an die SVG heran, daran
   scheitert das Eudiometer. Einzige Ausnahme: `index.html` empfängt per `postMessage`
   Sprache, Titel und Linktexte. Absender mit `window.frames[0]` prüfen, denn
   `contentWindow` des `<object>` ist bei `file://` in Firefox `null`.
2. **Nichts von fremden Servern laden, keine Cookies, kein localStorage.** Das
   verspricht `legal/privacy.html`. Wer das ändert, muss den Text dort anpassen.
3. **Die SVG muss auch in Inkscape und LibreOffice stimmen.** Deshalb in der SVG
   keine CSS-Variablen, kein `<foreignObject>`, kein `href` zwischen Verläufen.
4. **Gültiges XML:** Skript in `<![CDATA[ ... ]]>`, in Kommentaren kein `--`.
5. **Lesbar im Texteditor:** 2 Leerzeichen je Ebene, keine Tabs, höchstens 100 Zeichen
   pro Zeile, Attribute langer Tags untereinander, Kurvendaten in Spalten. Keinen
   automatischen Formatierer über die SVG laufen lassen.
6. **Deutsch:** Kommentare, IDs und Funktionsnamen. IDs ohne Umlaute.
7. Vorhandene IDs nicht umbenennen, das Skript hängt daran.
8. **Fünf Sprachen:** Texte stehen deutsch in der SVG, Englisch, Spanisch, Französisch
   und Chinesisch in `UEBERSETZUNG` (Schlüssel = deutscher Text). Jeder neue sichtbare
   Text und jedes neue `aria-label` braucht dort einen Eintrag in allen vier Sprachen.
   Texte mit wenig Platz bekommen `data-breite`, dann setzt das Skript sie kleiner.

## Gestaltung, so vom Nutzer festgelegt

- Ganze Seite samt Titel und Fußzeile in der Hintergrundfarbe der Zeichnung, ohne Kästen.
- Synapsen sitzen **seitlich an den Ästen**, nie an den Spitzen der Dendriten.
- Dendriten rechts: schlank, gegabelt wie bei der mittleren Zelle, nicht wie Wurzeln.
- Hemmendes Axon rötlich, am linken Dendriten **genau gegenüber** der Synapse des
  lachsfarbenen, erregenden Axons.
- Nur eine Synapse ist beschriftet. „Axone vorgeschalteter Nervenzellen“ steht unten.
- Medium sehr hellblau, von innen nach außen `#f9fdff`, `#f2fafe`, `#e4f3fc`.
- Schale von oben gesehen. Die Gerätereihe darüber ist etwa 2/3 so hoch wie die Schale.
- Anschlüsse bei allen Geräten gleich: Minus links, Plus rechts. Minus geht an die
  gemeinsame Masse, Plus an die Nadeln. In der Anfangslage kreuzen sich keine Kabel;
  verschiebt der Nutzer Nadeln, dürfen sie sich kreuzen.
- Jeder Impulsgenerator hat drei Nadeln, zwei davon stecken anfangs im Medium nahe der
  Masse. Alle Nadeln sind frei im Bild verschiebbar, ihre Neigung bleibt dabei gleich.
- Steuerbox ist kein Gerät: keine Füllung, nur dünner Rahmen. Play, Pause, Stop unten
  rechts. Zeit im Format `h:mm:ss ms`. Zeitlupe bis 10000×. Darunter die Sprachwahl
  DE EN ES FR 中文, dann die Haken „Beschriftung“ (alle) und „Myelinscheide“, ohne
  Überschriften.
- Sprache vorab nach dem Browser, sonst Englisch. Impressum und Datenschutz bleiben
  deutsch, nur ihre Linktexte und der Titel werden übersetzt.
- Die Myelinscheide nimmt beim Ausblenden ihre Beschriftung mit. Das Axon liegt
  durchgehend darunter.

## Bedeutung der Einstellungen

- **Impulsabstand** = Pause vom Ende eines Impulses bis zum Beginn des nächsten.
  0 = keine Serie, nur Einzelimpulse.
- **Impulslänge** 0 = gar kein Impuls, „Einzelimpuls“ ist dann gesperrt.
- **Zeitlupe** 1000 = Versuchszeit läuft tausendmal langsamer als die echte Zeit.
- **Div** = ein Kästchen. Bildschirm: 10 × 7 Kästchen zu je 26 Einheiten.

## Aufbau der SVG

Koordinaten: x 0 bis 2236, y −620 bis 976. Die Schale beginnt bei y = 0, Geräte liegen
darüber. Innerhalb eines Geräts zählt ab dessen linker oberer Ecke.

Hauptgruppen von hinten nach vorn: `hintergrund`, `schale`, `medium`, `masse`,
`nervenzellen`, `myelinscheide`, `beschriftung_myelinscheide`, `beschriftung_allgemein`,
`geraete`, `steuerbox`, `nadeln`, `kabel`. Übersicht im Kopfkommentar der Datei.

Muster der IDs (n = Gerätenummer, k = Generator 1 oder 2):

- `generator_n_impulslaenge`, `generator_n_impulsabstand`, `generator_n_einzelimpuls`
- `oszilloskop_n_spannung`, `oszilloskop_n_zeit`, `oszilloskop_n_impuls_k`
- `oszilloskop_n_spur` (Messkurve), `oszilloskop_n_spur_impuls_k` (Impulsspur)
- `nadel_generator_n`, `nadel_generator_n_b`, `nadel_generator_n_c`,
  `nadel_oszilloskop_n`; das Kabel heißt jeweils `kabel_` statt `nadel_`
- `schalter_beschriftung` (alle Beschriftungen), `schalter_myelinscheide`, `sprachwahl`

### Skript

- Aktueller Wert eines Reglers: `wertVon('generator_1_impulslaenge')` (steht in
  `data-wert`). Stufen und Einheiten: Konstante `REGLER`.
- `bildZeichnen(jetzt)` läuft bei jedem Bild, solange Play aktiv ist. **Hier kommt die
  Simulation hinein.** `zeit` ist die Versuchszeit in ms, `zeitlupe` der Faktor.
- Pro Bild rückt die echte Zeit höchstens 100 ms vor (Schutz bei Hintergrund-Tabs).
- `wiedergabe('stop')` setzt `zeit` auf 0. Dort muss später auch die Zelle zurück in Ruhe.
- `impulslinie()` ist nur eine Vorschau: Der erste Impuls beginnt immer nach einem
  Kästchen. Später durch die echten Impulse ersetzen.
- `nadeln`: alle Nadeln mit `x`, `y` (Spitze) und `winkel`, laufend aktuell.
- Texte, die das Skript erzeugt, über `uebersetzt('deutscher Text')` ausgeben.

## Geometrie für die Animation

Alle Linien sind geprüft: Sie verlaufen innerhalb der gezeichneten Form. Punkte als x y.

**Mittellinien, in Richtung der Erregung:**

| Weg | Pfad |
|---|---|
| `axon_oben` (grün) | `M 110 266 C 185 284, 255 228, 335 230 C 395 232, 483 228, 504 293` |
| `axon_mitte` (lachs) | `M 110 390 C 185 414, 245 356, 315 352 C 383 348, 485 354, 517 446` |
| `axon_hemmend` (rot) | `M 110 538 C 185 526, 265 574, 385 579 C 443 582, 508 584, 514 525` |
| `axon_unten` (türkis), Stamm | `M 110 768 C 185 794, 255 742, 335 728` |
| türkis, Ast 1 | `M 335 728 C 385 716, 385 592, 523 607` |
| türkis, Ast 2 | `M 335 728 C 385 720, 455 716, 527 689` |
| türkis, Ast 3 | `M 335 728 C 395 742, 571 858, 584 738` |
| Hauptaxon ab Axonhügel | `M 763 498 C 885 514, 1005 572, 1165 552 C 1325 532, 1415 472, 1587 492` |
| Gabel oben / unten | `M 1587 492 C 1617 495, 1631 464, 1651 436` / `M 1587 492 C 1619 498, 1637 518, 1657 548` |
| zu Endknöpfchen 1 / 2 | `M 1651 436 C 1671 402, 1677 348, 1717 308` / `M 1651 436 C 1677 400, 1729 424, 1773 398` |
| zu Endknöpfchen 3 / 4 | `M 1657 548 C 1687 574, 1729 504, 1787 508` / `M 1657 548 C 1679 574, 1727 572, 1765 618` |
| zu Endknöpfchen 5 | `M 1657 548 C 1669 588, 1655 632, 1681 688` |

**Synaptische Spalte links:** grün 493 304, lachs 510 459, hemmend 510 512,
türkis 530 621, 538 700 und 569 736.

**Endknöpfchen rechts (Mitte):** 1: 1729 296, 2: 1788 390, 3: 1804 509, 4: 1776 632,
5: 1688 704. Knöpfchen 1 und 2 liegen an `dendrit_oben`, 3 bis 5 an `dendrit_unten`.

**Ranviersche Schnürringe:** 1072 556, 1240 539, 1405 500.

**Dendriten rechts (Linienzüge von der Synapse zum Rand):**

- oben, von Knöpfchen 1: 1685 259, 1811 277, 1917 296, 2031 278, 2129 260
- oben, von Knöpfchen 2: 1749 356, 1859 362, 1917 296, dann weiter wie oben
- unten, von Knöpfchen 3: 1761 533, 1871 549, 1975 614, 2057 636, 2129 656
- unten, von Knöpfchen 4: 1735 654, 1873 681, 1975 614, dann weiter
- unten, von Knöpfchen 5: 1647 742, 1779 717, 1873 681, dann weiter

**Nadelspitzen in der Anfangslage:**

| Gerät | Spitze | Ort |
|---|---|---|
| Impulsgenerator 1 | 205 768 | türkises Axon (drei Synapsen) |
| Impulsgenerator 1, Nadel b und c | 225 140, 280 160 | Medium nahe der Masse |
| Impulsgenerator 2 | 350 230 | grünes Axon |
| Impulsgenerator 2, Nadel b und c | 480 145, 528 160 | Medium nahe der Masse |
| Oszilloskop 1 | 684 436 | Zellkörper |
| Oszilloskop 2 | 1072 556 | 1. Schnürring |
| Oszilloskop 3 | 1405 499 | 3. Schnürring |
| Oszilloskop 4 | 1880 290 | `dendrit_oben` der Folgezelle |

Nadel versetzen: `translate(x y)` ist die Spitze, `rotate()` die Neigung, die Nadel ist
140 Einheiten lang. Das Kabel muss die Form `M Buchse C Punkt 1, Punkt 2, Griffende`
behalten: Punkt 1 senkrecht unter der Buchse, Punkt 2 in Verlängerung der Nadel. Das
Skript liest daraus die Kabelform und behält sie beim Verschieben im selben Verhältnis.

## Offene Entscheidungen: vor der Simulation beim Nutzer klären

1. **Wann reizt oder misst eine Nadel?** Welche Axone gereizt werden, entscheidet der
   Nutzer durch Einstechen. Die Simulation muss aus der Lage der Spitze ableiten, was
   sie berührt, etwa über den Abstand zu den Mittellinien unten. Offen: Grenzabstand,
   und was eine Nadel bewirkt, die nur im Medium steckt.
2. **Art der Simulation:** anschaulich mit typischen Kurvenformen (empfohlen) oder
   berechnet, zum Beispiel nach Hodgkin-Huxley?
3. **Farbe des lachsfarbenen Axons:** gelb oder hellblau, damit Rot eindeutig Hemmung ist?
4. **Mikrosekunden in der Zeitanzeige?** Bei 10000× springt die Millisekunde nur alle
   10 Sekunden.

Naheliegende Lernziele: Schwelle und Alles-oder-nichts, räumliche und zeitliche
Summation, Verrechnung von EPSP und IPSP, Refraktärzeit, saltatorische Leitung
(Laufzeit zwischen Oszilloskop 2 und 3, mit und ohne Myelinscheide), Signal in der
Folgezelle. Zahlenwerte fachlich belegen und nicht raten.

## Prüfen nach jeder Änderung

```bash
xmllint --noout nervenzelle.svg    # fehlt xmllint: python3 -c "import xml.dom.minidom as m; m.parse('nervenzelle.svg')"
npx html-validate@9 --preset standard index.html legal/*.html
LC_ALL=C awk 'length($0) > 100 || /\t/ {print FILENAME": "FNR}' nervenzelle.svg
```

Die Zeilenlänge zählt in Bytes: Ein chinesisches Zeichen zählt dreifach.

Danach im Browser testen, **per Doppelklick und über einen Webserver**
(`python3 -m http.server`): Regler, Einzelimpuls, Impulsknöpfe, Play/Pause/Stop,
Zeitlupe, beide Haken, Nadeln ziehen (auch mit Pfeiltasten), alle fünf Sprachen samt
Titel und Fußzeile, Bedienung mit Tab und Leertaste, Druckansicht. In der Konsole darf
kein Fehler stehen.

## Zusammenarbeit

- Kurz und präzise auf Deutsch antworten.
- Fehlen Angaben, nachfragen statt raten. Unsicherheit offen sagen.
- Widersprechen, wenn eine Annahme nicht stimmt.
- Fakten mit Quelle und Link, Rechtliches mit Paragraph und Link.
- Schulbezug ist immer Hessen.
