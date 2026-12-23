# Hana – Handy-App (New Roots)

Hana beantwortet Mädchen von 9 bis 16 Fragen zu Periode und Körper: in 25 Sprachen, mit Bildern, vorgelesen. Anonym.

**Installieren:** Die Seite dieses Repositorys (GitHub Pages) in **Safari** öffnen, dann **Teilen** und **Zum Home-Bildschirm**. Auf Android in Chrome: **App installieren**.

## Datenschutz
- **Alles bleibt auf dem Handy.** Eine Content-Security-Policy verbietet jede Netzwerkverbindung (`connect-src 'none'`) und alles von fremden Servern. Der Browser setzt das selbst durch.
- **Keine Cookies, keine Statistik, kein Konto.** Gemerkt wird nur die gewählte Stimme.
- **Verlässt sie die App**, wird sofort alles gelöscht und nur eine Uhr gezeigt.
- **Funktioniert ohne Internet**, sobald die App einmal geöffnet wurde.

## Hilfe
Die **Karte für eine erwachsene Person** zeigt in der Sprache der erwachsenen Person, dass das Mädchen Hilfe braucht. Die Karte liest sich auf Wunsch auch vor. Dabei wird nichts verschickt und nichts gespeichert.

Freie Fragen an die KI und verschlüsselte Nachrichten an Vertrauenspersonen gibt es nur in der Schul-Version mit eigenem Server.

## Aufbau dieses Repositorys
- **Oberste Ebene:** die fertig gebaute App, so wie GitHub Pages sie ausliefert. Bitte nicht von Hand ändern.
- **`source/`:** der Quellcode. Dazu gehören die Schul-Version mit Server (KI-Fragen, verschlüsselte Nachrichten an Vertrauenspersonen, Helfer-Postfach) und die Build-Skripte. Details stehen in `source/README.md`.

## Hana ändern
- **Texte und Themen** stehen in `source/public/lang/<sprache>.js`, zum Beispiel `de.js` oder `en.js`. Jede Sprache hat eine eigene Datei.
- **Aussehen:** `source/public/einfach.css` und `source/public/skins.css`.
- **Funktionen:** `source/public/einfach.js`.

Danach die App neu bauen und an die oberste Ebene kopieren:

```bash
cd source
npm run build:app
```

Dann committen und pushen. Ein bis zwei Minuten später ist die neue Version online. Auf dem iPhone erscheint sie beim übernächsten Öffnen von Hana.
