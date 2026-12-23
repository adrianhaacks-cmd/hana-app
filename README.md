# Hana – Handy-App (New Roots)

Hana beantwortet Mädchen von 9 bis 16 Fragen zu Periode und Körper: in 25 Sprachen, mit Bildern, vorgelesen. Anonym.

**Installieren:** Die Seite dieses Repositorys (GitHub Pages) in **Safari** öffnen, dann **Teilen** und **Zum Home-Bildschirm**. Auf Android in Chrome: **App installieren**.

## Datenschutz
- **Ohne Server bleibt alles auf dem Handy.** Eine Content-Security-Policy verbietet jede Netzwerkverbindung (`connect-src 'none'`) und alles von fremden Servern. Der Browser setzt das selbst durch. Mit Server erlaubt sie genau eine Verbindung: die zum Hana-Server.
- **Keine Cookies, keine Statistik, kein Konto.** Gemerkt wird nur die gewählte Stimme.
- **Verlässt sie die App**, wird sofort alles gelöscht und nur eine Uhr gezeigt.
- **Funktioniert ohne Internet**, sobald die App einmal geöffnet wurde.

## Mit Hana sprechen (KI-Server)
Ohne Server zeigt Hana die 14 Themen, liest sie vor und hat die Karte für eine erwachsene Person. Mit Server können Mädchen **reinsprechen oder tippen**, und Hana berät sie im Gespräch. Das umfasst Periode, Zyklus und Beschwerden, Pubertät, sexuelle Gewalt, häusliche Gewalt, Gefahren im Netz, Gefühle sowie geprüfte Hilfenummern.

**Einrichten (einmalig, etwa 10 Minuten):**
1. **API-Schlüssel:** Auf [console.anthropic.com](https://console.anthropic.com) ein Konto anlegen, Guthaben aufladen und unter *API Keys* einen Schlüssel erstellen.
2. **Server:** Auf [render.com](https://render.com) anmelden (mit GitHub), dann **New → Blueprint** und dieses Repository wählen. Render liest `render.yaml` und fragt nach `ANTHROPIC_API_KEY`: den Schlüssel einfügen und **Deploy** klicken. Danach steht oben eine Adresse wie `https://hana-xxxx.onrender.com`.
3. **App verbinden:** In diesem Repository `source/app-config.json` öffnen, auf den Stift klicken, die Adresse eintragen, zum Beispiel `{ "api": "https://hana-xxxx.onrender.com" }`, und speichern (*Commit changes*). GitHub baut die App dann von selbst neu. Ein paar Minuten später hat sie Mikrofon und Schreibfeld.

**Gut zu wissen:**
- **Kosten:** Jede Frage kostet bei Anthropic etwas Guthaben. Der Server begrenzt die Fragen pro Handy und pro Tag (`HANA_DAILY_LIMIT`, Standard 3000).
- **Render kostenlos:** Der Server schläft nach einer Weile ohne Nutzung ein. Die erste Antwort danach kann bis zu etwa einer Minute dauern. Für echten Einsatz einen kleinen bezahlten Plan wählen.
- **Datenschutz mit Server:**
  - Fragen gehen über den Hana-Server an Anthropic. Der Hana-Server speichert und protokolliert nichts: keine Fragen, keine Antworten, keine Adressen.
  - Nur die App von `adrianhaacks-cmd.github.io` darf ihn nutzen.
  - Die Sicherheitsregel der App erlaubt genau diese eine Verbindung.
- **Spracheingabe auf dem iPhone** nutzt die Spracherkennung von Apple. Dabei verarbeitet Apple das Gesprochene.

## Hilfe
Die **Karte für eine erwachsene Person** zeigt in der Sprache der erwachsenen Person, dass das Mädchen Hilfe braucht. Die Karte liest sich auf Wunsch auch vor. Dabei wird nichts verschickt und nichts gespeichert.

Verschlüsselte Nachrichten an Vertrauenspersonen gibt es nur in der Schul-Version mit eigenem Server und Helfer-Postfach.

## Aufbau dieses Repositorys
- **Oberste Ebene:** die fertig gebaute App, so wie GitHub Pages sie ausliefert. Bitte nicht von Hand ändern.
- **`source/`:** der Quellcode. Dazu gehören die Schul-Version mit Server (KI-Fragen, verschlüsselte Nachrichten an Vertrauenspersonen, Helfer-Postfach) und die Build-Skripte. Details stehen in `source/README.md`.

## Hana ändern
- **Texte und Themen** stehen in `source/public/lang/<sprache>.js`, zum Beispiel `de.js` oder `en.js`. Jede Sprache hat eine eigene Datei.
- **Aussehen:** `source/public/einfach.css` und `source/public/skins.css`.
- **Funktionen:** `source/public/einfach.js`.

**Automatisch:** Wird etwas in `source/` geändert, auch direkt auf GitHub, baut GitHub die App von selbst neu (*Actions → App neu bauen*).

Von Hand geht es so:

```bash
cd source
npm run build:app
```

Dann committen und pushen. Ein bis zwei Minuten später ist die neue Version online. Auf dem iPhone erscheint sie beim übernächsten Öffnen von Hana.
