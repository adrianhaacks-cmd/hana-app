# Riss

**Macht ein Foto. Zerreißt es. Ganz wird es erst, wenn ihr euch wiederseht.**

Ihr macht zusammen ein Foto und zerreißt es mit dem Finger. Jeder behält nur sein Stück, das andere wird vom eigenen Handy gelöscht. Beim nächsten Treffen scannen sich die Handys, und das Foto wächst mit einer Goldnaht zusammen.

## Was drinsteckt
- **Reißen:** Papierkante mit Fasern, die dem Finger folgt, mit live erzeugtem Reißgeräusch. 2 bis 6 Stücke.
- **Unscharf bis zum Schluss:** Niemand sieht das ganze Foto. Klar wird nur das eigene Stück.
- **Lichtcode statt Server:** Das Stück wandert als Folge flackernder QR-Codes von Bildschirm zu Kamera, ohne Internet. Ein Fountain-Code gleicht verpasste Bilder aus.
- **Rückseite:** eine Nachricht, die erst beim Wiedersehen lesbar wird.
- **Zeitschloss:** frühestens in 30 Tagen, in einem Jahr oder an Silvester. Es richtet sich nach der Uhr des Handys.
- **Teilen:** Story-Bild und Hochkant-Video (1080 × 1920) direkt aus der App.
- Deutsch und Englisch, hell und dunkel, offline nutzbar, Sicherung als Datei. Kein Konto, keine Statistik, keine Cookies.

## Ausprobieren
```bash
cd riss && python3 -m http.server 8123   # dann http://localhost:8123
```
Die Kamera braucht `https` oder `localhost`. Für zwei echte Handys muss der Ordner also auf einem Webspace mit https liegen. Ein Build-Schritt ist nicht nötig.

## Dateien
| Datei | Aufgabe |
|---|---|
| `core.js` | Risskanten, Lichtcode, Datenpaket und Prüfung fremder Daten |
| `paper.js` | Papier, Riss unter dem Finger, Goldnaht, Klang |
| `app.js` | Bildschirme und Ablauf |
| `config.js` | Adresse, die im „App öffnen“-Code steht (leer = aktuelle Adresse) |
| `sw.js` | Offline-Betrieb |

## Tests
```bash
node --test test/core.test.cjs        # Kern
node test/two-phones.cjs              # zwei simulierte Handys (Server auf 8123, Playwright)
node test/two-phones.cjs "" 3         # drei Handys
```
Der zweite Test schickt den Lichtcode wirklich als Bild durch eine simulierte Kamera (schräg, unscharf, verrauscht).

## Grenzen
- **Noch nicht auf echten Handys getestet:** Lesegeschwindigkeit, Fokus und Spiegelungen zeigen sich erst dort.
- **Kein Kopierschutz:** Der Lichtcode lässt sich abfilmen, und wer die Galerie nutzt, hat das Original noch.
- **Safari** löscht Daten ungenutzter Webseiten nach etwa sieben Tagen. Deshalb auf den Home-Bildschirm legen. Eine fertige Version gehört als echte App in die Stores.
- **Eigenes Repository empfohlen:** Riss liegt hier neben Hana, einer App für Mädchen ab 9. Beide teilen sich unter derselben Adresse den Browser-Speicher, und Hanas Service Worker löscht beim Aktualisieren fremde Offline-Vorräte.

Fremdcode: jsQR (Apache 2.0), qrcode-generator (MIT). Schriften: Dela Gothic One, Instrument Sans, Caveat (OFL).
