# Hana – Prototyp

Anonyme Sprach-App zur Aufklärung über die Periode, gedacht für Gemeinde-Tablets. Das Konzept steht in [KONZEPT.md](KONZEPT.md).

## Starten

Voraussetzung ist Node.js ab Version 20.

```bash
npm install
npm run mock          # Demo ohne KI, um die Oberfläche anzusehen → http://localhost:8080
```

Mit echter KI:

```bash
ant auth login        # oder: export ANTHROPIC_API_KEY=...
npm start
```

## Einstellungen (Umgebungsvariablen)

| Variable | Bedeutung |
|---|---|
| `PORT` | Port des Servers (Standard 8080) |
| `HANA_KIOSK_TOKEN` | Wenn gesetzt, dürfen nur registrierte Tablets fragen. So wird ein Tablet registriert: einmalig `https://server/?kiosk=TOKEN` öffnen. |
| `HANA_EFFORT` | KI-Denktiefe `low` / `medium` / `high` (Standard `low`: schnelle, kurze Antworten) |
| `HANA_MOCK=1` | Demo-Modus ohne KI |
| `HANA_UI` | Aussehen: `standard` (Standard), `einfach` (rund und verspielt, einfachere Antworten für 9–16) oder `slash` (slashsociety-Marke) |
| `HANA_BRAND` | Name hinter „by …“ auf der Startseite, z. B. `New Roots` |
| `HANA_HELPERS` / `HANA_HELP_STORE` | Vertrauenspersonen (siehe unten) |

## Tablet einrichten

1. Android-Tablet, Chrome. Die Seite über HTTPS öffnen (das Mikrofon funktioniert nur mit HTTPS) und „Zum Startbildschirm hinzufügen" wählen.
2. **Bildschirmfixierung** oder eine Kiosk-App (z. B. Android Enterprise „Dedicated device") aktivieren, damit nur Hana läuft.
3. In den Android-Einstellungen Sprachpakete und Stimmen für die Sprachen der Region herunterladen. Danach funktionieren Spracherkennung und Vorlesen besser, teils auch offline.
4. Kopfhörer anschließen.

## Dateien

- `server.js` – Webserver und Anbindung an Claude (Streaming, keine Speicherung, Rate-Limit)
- `prompt.js` – Verhalten, Wissen und Schutzregeln der KI (**vor dem Einsatz von Fachleuten prüfen lassen**)
- `public/knowledge.js` – Offline-Bildkarten (9 Themen in EN/DE/FR/ES/PT/SW) und Sprachliste
- `public/einfach.html`, `public/einfach.js`, `public/einfach.css` – die App selbst (für alle Versionen): eine Seite mit aufklappbaren Bildkarten, Vorlesen, Spracheingabe, Vertrauensperson, Löschen, Verstecken, Inaktivitäts-Reset
- `public/skins.css` – die drei Looks (`standard`, `einfach`, `slash`)
- `help.js` (Server), `public/helfer.html` – anonyme Nachrichten an Vertrauenspersonen
- `public/legacy/` – die alte Chat-Oberfläche (bis Dezember 2026), nur noch zum Nachschlagen

## Smartphones

Die App passt sich an Handys an: Sprachwahl in zwei Spalten, kleinerer Sprechknopf, Bildkarten zum Wischen und „Verstecken" als einzelnes Symbol. Mädchen mit eigenem oder Familien-Handy öffnen einfach die Adresse des Servers und wählen „Zum Startbildschirm hinzufügen". Die App heißt dort nur „Hana" und hat eine Blume als Symbol. Nach dem ersten Besuch funktionieren die Bildkarten auch ohne Internet. Die ganze App ist kleiner als 60 KB und lädt daher auch bei schwachem Netz schnell.

## Handy-App (iPhone und Android, Dezember 2026)

`node build-app.mjs` baut Hana als installierbare App in den Ordner `app/`: New Roots, ruhiges Design, 25 Sprachen, 14 Themen.

- **Alles bleibt auf dem Handy.** Eine Content-Security-Policy verbietet jede Netzwerkverbindung (`connect-src 'none'`) und alles von fremden Servern. Das setzt der Browser selbst durch: Hana *kann* nichts verschicken. Keine Cookies, keine Statistik, kein Konto. Gemerkt wird nur die gewählte Stimme.
- **Ohne Internet:** Nach dem ersten Öffnen liegen alle Dateien auf dem Handy. Vorlesen kommt von den Stimmen des Handys.
- **Verlässt sie Hana** (andere App, Home-Taste, Sperre), wird sofort alles gelöscht und nur eine Uhr gezeigt. Auch im App-Umschalter ist nichts zu sehen.
- **Hilfe ohne Server:** die Karte für eine erwachsene Person und die Hilfe-Nummer (falls eingestellt). Freie Fragen an die KI und Nachrichten an Vertrauenspersonen brauchen den Schul-Server und sind in der App aus.
- **Gemessen** (Testrechner, iPhone-Größe): erster Start 57–111 ms, danach 40 ms, ohne Internet 25–29 ms. Zum Vergleich: die bisherige Testversion 700–724 ms und 4 Anfragen an Google Fonts.

Installieren: Den Ordner `app/` auf einen HTTPS-Webspace legen (z. B. GitHub Pages). Auf dem iPhone in **Safari** öffnen → **Teilen** → **Zum Home-Bildschirm**. Auf Android in Chrome: **App installieren**.

## Testversion als claude.ai-Link

`node build-artifact.mjs` baut `dist/hana.html`, eine einzelne Datei, die als claude.ai-Artifact läuft. Dort kommen KI, Diktierfunktion und Vorlesestimme von claude.ai statt vom eigenen Server. Die Testversion läuft über das claude.ai-Konto der Person, die sie öffnet. Sie ist zum Ausprobieren gedacht, nicht für den Einsatz bei Mädchen; dafür ist der eigene Server da.

## slashsociety-Version

`node build-artifact.mjs slash` baut `dist/hana-slashsociety.html`. Diese Version folgt dem slashsociety-Brand-Kit: kleingeschriebene Wortmarke mit Strich, gezeichneter Slash als Signet (`public/icon-slash.svg`), eckige Kästen mit Linien in Ink, nummerierte Mono-Etiketten, handschriftliche Notizen und Paper (#F3F0E7) als Grund. Ink (#191919) wird nur für Schrift und Linien benutzt, nie als Hintergrund. Statt Gelb nutzt sie die Hana-Farben Türkis (Pantone 3252 C) und Lila (Pantone 2572 C). Die Gestaltung steht in `public/skins.css` (Abschnitt `slash`).

## New-Roots-Version

`node build-artifact.mjs newroots` baut `dist/hana-newroots.html`: das normale Hana-Design (Türkis 3252 C, Lila 2572 C, Blumen-Signet), oben auf der Startseite steht einmal „by New Roots“. Auf dem eigenen Server reicht `HANA_BRAND="New Roots" node server.js`; der Name wird dann in der Startseite eingesetzt.

## Eine Bedienung, drei Looks (Dezember 2026)

Alle Versionen (Hana, slashsociety, New Roots, Hana einfach) funktionieren jetzt **gleich**. Sie unterscheiden sich nur im Aussehen:

| Version | Bauen | Server | Look |
|---|---|---|---|
| Hana | `node build-artifact.mjs` | `node server.js` | ruhig und klar, Inter/Fraunces |
| New Roots | `node build-artifact.mjs newroots` | `HANA_BRAND="New Roots" node server.js` | wie Hana, „by New Roots“ |
| slashsociety | `node build-artifact.mjs slash` | `HANA_UI=slash node server.js` | Markenkit: Paper, Ink-Linien, eckig, Archivo |
| Hana einfach | `node build-artifact.mjs einfach` | `HANA_UI=einfach node server.js` | rund und verspielt, Nunito; die KI antwortet extra einfach |

Was überall gleich ist:

- **Alles auf einer Seite:** Die Bildkarten klappen direkt auf. Dazu gehören die Körperzeichnung bei „Was ist die Periode?“ und die Produktübersicht mit Bezugsquellen.
- **Vorlesen:** Jede Karte hat einen Lautsprecher. Es gibt den Knopf „Stimme wechseln“ und einen Hinweis, wenn nichts zu hören ist.
- **Hilfe mit Vertrauensperson und Code:** Ablauf wie unten beschrieben.
- **Verstecken:** Das Auge oben (oder die Escape-Taste) löscht alles und zeigt nur eine Uhr in ihrer Sprache. Dreimal tippen führt zurück zum Start.
- **Löschen und automatischer Reset:** Löschen geht mit einem Tipp. Nach 90 Sekunden ohne Bedienung wird automatisch zurückgesetzt.

Die frühere Chat-Oberfläche liegt unter `public/legacy/` und wird nicht mehr gepflegt.

### Stimme

Hana spricht mit einer weiblichen Stimme, wenn das Gerät eine hat. Männliche Stimmen werden übersprungen.

- **Kein Stimmenverzeichnis:** Viele Handys liefern keine Liste der Stimmen. Dann wird die Standardstimme der Sprache benutzt.
- **Stimme wechseln:** Der Knopf geht die vorhandenen Stimmen durch.
- **Nichts zu hören:** Dann erscheint ein Hinweis (Lautstärke, Stummschaltung, Sprachpaket).
- **In der claude.ai-Testversion:** Dort kommt die Stimme von claude.ai. Welche der vier claude.ai-Stimmen weiblich klingt, ist nicht dokumentiert. Voreingestellt ist „airy“, „Stimme wechseln“ probiert die anderen durch.

## Sprachen & Inhalte (Stand Dezember 2026)

- Alle Texte liegen pro Sprache in `public/lang/<code>.js` (25 Sprachen). Daraus erzeugt `node build-knowledge.mjs` die Datei `public/knowledge.js`. `build-artifact.mjs` ruft das automatisch auf.
- 12 Offline-Themen.
  - Groß direkt unter der Begrüßung (auch nach Fehlern und offline): *Ich blute zum ersten Mal*.
  - Weiter unten, über „Fertig – alles löschen“, immer sichtbar, mit rotem Stopp-Zeichen (✋): *Jemand hat mich angefasst oder verletzt*.
  - Die übrigen 10 Themen stehen in der Themenleiste.
- Startseite: „Hana ist für alle Mädchen.“, darunter „Hi! Ich bin Hana, deine Freundin. Frag mich alles über deine Periode und deinen Körper – wann immer du willst.“ Beides wechselt durch alle 25 Sprachen. Der Hinweis auf Gewalt steht nicht auf der Startseite, sondern erst im Chat.
- Sperrbildschirm (Verstecken-Knopf oder Escape-Taste): Uhr, Datum und Entsperr-Hinweis in der Sprache des Mädchens.
- Die übrigen Themen:
  - *Kommt meine Periode bald?*
  - *Warum blute ich?*
  - *Was kann ich benutzen?*
  - *Sauber bleiben*
  - *Ist das normal?*
  - *Bauchschmerzen*
  - *Schule & Alltag*
  - *Wann brauche ich Hilfe?*
  - *Mein Körper gehört mir*
  - *Mir geht es sehr schlecht*
- Startbild: „Hana ist für alle Mädchen“ und der Hinweis auf Hilfe bei Übergriffen. Beide Sätze wechseln alle 5 s durch alle 25 Sprachen und lassen sich anhalten (Pause-Knopf). Begonnen wird mit der Sprache des Geräts.
- Sexuelle Gewalt: Die Texte und der KI-Prompt folgen der traumasensiblen Erstversorgung nach WHO-Leitlinie 2017 und der psychologischen Ersten Hilfe.
  - Hana glaubt dem Mädchen und sagt ihr, dass es nicht ihre Schuld ist, auch wenn sie erstarrt ist.
  - Hana stellt keine Ausfragen und keine „Warum“-Fragen.
  - Medizinische Hilfe innerhalb von 3 Tagen: Schutz vor HIV bis 72 h, Notfallverhütung bis 5 Tage.
  - Eine Vertrauensperson finden und weitererzählen, bis jemand hilft.
  - Eine Atem- und Erdungsübung bei Angst.
  - Hinweise zu Suizidgedanken, Kinderheirat und Genitalverstümmelung.
- **Alle Übersetzungen müssen vor dem Einsatz von Muttersprachlerinnen und lokalen Gesundheitsfachkräften geprüft werden**, vor allem Hausa, Yoruba, Igbo, isiZulu, Kinyarwanda, Somali, Paschtu, Amharisch und Burmesisch.
- Lokale Kinder-Notrufnummer einmalig pro Gerät setzen: `?helpline=116111`. Die Nummer wird dann beim Thema *Jemand tut mir weh* angezeigt.

## Barrierefreiheit

- Bedienelemente haben Beschriftungen für Screenreader in der gewählten Sprache. Nachrichten tragen das `lang`-Attribut, damit sie richtig vorgelesen werden. Der Chat meldet sich als „beschäftigt“, solange eine Antwort kommt.
- Schriftgröße in 3 Stufen (Aa-Knopf). Unterstützt hohen Kontrast, reduzierte Bewegung und den Windows-Kontrastmodus. Tippflächen sind mindestens 44 px groß.
- Die Inaktivitätswarnung hat einen Knopf „Ich bin noch da“. Der Versteck-Bildschirm lässt sich auch per Tastatur verlassen (3 × Enter).

## Spracheingabe (Fragen reinsprechen)

**Empfohlen: eigene Spracherkennung auf dem Server (Ordner `stt/`).**
- Versteht alle 25 Sprachen, auch Hausa, Yoruba, Igbo, Kinyarwanda, Somali und Paschtu. Grundlage ist das offene Modell Meta MMS mit über 1.100 Sprachen.
- Funktioniert auf jedem Tablet und Handy mit einem halbwegs aktuellen Browser, auch Firefox.
- Die Stimme geht **nur an euren eigenen Server**, nicht an Google oder Apple. Sie wird nur im Arbeitsspeicher verarbeitet, nie gespeichert, nie protokolliert.
- Ablauf für das Mädchen:
  1. Sie tippt aufs Mikrofon und spricht.
  2. Ein Ring um den Knopf zeigt, dass sie gehört wird.
  3. Nach 1,6 s Stille wird automatisch gesendet, spätestens nach 28 s.
  4. Wird nichts verstanden, sagt Hana in ihrer Sprache: „Sag es bitte noch einmal oder schreibe.“

Einrichtung, auf demselben Server wie Hana:

```bash
cd stt
python3 -m venv .venv && . .venv/bin/activate
pip install torch --index-url https://download.pytorch.org/whl/cpu   # ohne Grafikkarte
pip install -r requirements.txt
python stt_server.py          # lädt beim ersten Start das Modell (ca. 4 GB), lauscht nur auf 127.0.0.1:8100
```

- Danach Hana normal starten (`npm start`). Der Server findet die Spracherkennung automatisch. Andere Adresse: `HANA_STT_URL=http://…`. Ausschalten: `HANA_STT_URL=`.
- Hardware: etwa 8 GB RAM. Mit CPU dauert eine Frage meist 1–4 s, mit Grafikkarte deutlich weniger.
- Ohne Internet am Server: Das Modell einmal vorab herunterladen, Spracherkennung läuft dann komplett offline.
- Ist die Spracherkennung nicht erreichbar, nimmt die App automatisch die Erkennung des Browsers. Gibt es auch die nicht, bleiben Tippen und Bilder.
- Test ohne Modell: `HANA_STT_FAKE=1 python stt_server.py` liefert einen festen Text. Der Demo-Modus (`npm run mock`) simuliert die Spracherkennung ebenfalls.

**Ersatz: Spracherkennung des Browsers.**
- Läuft in Chrome, Edge und Samsung Internet auf Android, in Chrome und Edge am Computer sowie in Safari auf iPhone und iPad.
- Braucht HTTPS. Weniger Sprachen, und die Stimme geht dabei an Google oder Apple.

**Artifact-Testversion auf claude.ai.**
- Sprechen nur in Chrome/Edge am Computer und in der Claude-Desktop-App, nicht in der Claude-App auf dem Handy.
- Die eigene Spracherkennung gibt es dort nicht, sie braucht den Hana-Server.

## Vergleichbare Angebote und was Hana anders macht (Stand Dezember 2026)

- **Oky (UNICEF):** Periodenkalender und Lern-App für Mädchen. Mit Mädchen entwickelt, läuft offline, mehrere Nutzerinnen auf einem Handy, in einigen Ländern als Telefon-Sprachdienst (IVR) und Radiosendung. Feste Inhalte, keine freie Frage.
- **Forschungs-Chatbots:** Mai (Roman Urdu, mit Sprachein- und -ausgabe), ein WhatsApp-Chatbot mit Sprachmodell in Pakistan, Sakhi (Bengali, WhatsApp). Jeweils eine Sprache, eine Region, meist Smartphone nötig.
- **Hana kombiniert:** freie Fragen per Stimme in 25 Sprachen, Antworten zum Anhören, ein gemeinsames Tablet ohne Konto und ohne Namen, eine Offline-Grundversorgung (12 Themen), einen eigenen Weg für Mädchen, denen jemand Gewalt angetan hat (traumasensibel), und Hilfe für Flucht-, Lager- und Kriegssituationen (Binden aus Stoff, wenig Wasser, Hygienepakete, Stress und ausbleibende Periode).

Übernommen aus Forschung und Praxis: lokale Wörter, Umschreibungen und Lateinschrift (Roman Urdu, Hinglish, Arabizi) verstehen; Inhalte von Fachleuten prüfen lassen; Mädchen mit Behinderung mitdenken.

**Vor dem Einsatz nötig:** Alle Texte von Muttersprachlerinnen und Gesundheitsfachkräften vor Ort prüfen lassen. Pro Einsatzort echte Hilfenummern und Anlaufstellen über `?helpline=` eintragen. Mit Mädchen vor Ort testen.

## Hana einfach (vierte Version, für Mädchen von 9 bis 16)

Gleiche Idee, gleiche Farben, neu gebaut: so einfach, dass eine 9-Jährige sie ohne Hilfe benutzen kann, und trotzdem nicht kindisch für eine 16-Jährige.

- **Dateien:** `public/einfach.html`, `public/einfach.css`, `public/einfach.js`. Die Inhalte kommen aus denselben Sprachdateien.
- **Testseite bauen:** `node build-artifact.mjs einfach` erzeugt `dist/hana-einfach.html`. Mit `node build-artifact.mjs einfach newroots` steht „by New Roots“ darin.
- **Tablet:** Mit `HANA_UI=einfach node server.js` öffnet das Tablet direkt diese Version. Sonst ist sie unter `/einfach.html` erreichbar.
- **Nur drei Bildschirme:**
  1. **Hallo:** fünf Mädchen wie in den anderen Versionen, darunter „Hana ist für alle Mädchen“ und „Hi! Ich bin Hana, deine Freundin…“, mit Knopf zum Anhören. Die Sprache des Geräts steht groß ganz oben, ein Tipp genügt.
  2. **Start:** Hana begrüßt sie (vorgelesen). Darunter:
     - groß: „Ich blute zum ersten Mal“
     - „Was ist eine Periode?“ (kindgerechte Erklärung, neues Thema in allen Versionen)
     - vier Bildkarten: Was kann ich benutzen? · Wem kann ich es sagen? · Kommt meine Periode bald? · Warum blute ich?
     - ein großer Knopf „Frag Hana“ (Mikrofon), daneben ein Stift zum Schreiben
     - „Mehr Fragen“ öffnet die übrigen 7 Themen
     - weiter unten der rote Knopf „Jemand hat mich angefasst oder verletzt“
  3. **Gespräch:** Hanas Antworten mit Gesicht, groß und vorgelesen. Bei der ersten Periode: erst beruhigen, dann drei Schritte mit Bild (Binde oder Tuch, waschen, einer Frau erzählen). Nach jeder Antwort schlägt Hana 2–3 passende nächste Fragen vor.
- **Löschen:** Der Knopf „Löschen“ ist oben, immer sichtbar. Ein Tipp löscht alles und führt zurück zum Hallo-Bildschirm. Die Escape-Taste löscht ebenfalls. Nach 90 Sekunden ohne Berührung wird alles automatisch gelöscht.
- **Neues Thema in allen Versionen:** „Wem kann ich es sagen?“, mit den genauen Worten, die ein Mädchen sagen kann („Ich habe meine Periode bekommen. Kannst du mir helfen?“). Hintergrund: Viele Mädchen trauen sich aus Scham nicht, mit der Mutter zu sprechen.
- **KI-Ansprache:** Die einfache Version schickt `style: "simple"`. Dann gelten zusätzlich die Regeln aus `SIMPLE_PROMPT` in `prompt.js`: große Schwester statt Lehrerin, Sätze mit etwa 10 Wörtern, 2–4 Sätze pro Antwort, erst trösten, dann ein bis zwei Schritte, Körperwörter mit einem Bild erklären.
- **Barrierefreiheit:**
  - Tippflächen mindestens 56–84 px, Grundschrift 20 px, Schriftgröße in 3 Stufen.
  - Jedes Symbol hat ein Wort dabei. Jede Antwort kann man noch einmal anhören.
  - Jede Karte hat einen eigenen Lautsprecher-Knopf: Mädchen, die nicht lesen können, hören erst, was auf der Karte steht.
  - Alles wird vorgelesen: Begrüßung, Anleitung, Antworten, die Frage „Was willst du noch wissen?“ und die Warnung vor dem Löschen.
  - Stimme: im Artefakt die weiche Stimme „rounded“, etwas langsamer. Im Browser wählt Hana eine natürliche Frauenstimme des Geräts, spricht langsamer (0,86) und Satz für Satz, damit es deutlich bleibt. Wie gut die Stimme klingt, hängt von den Stimmen des Geräts ab.
  - Der Mikrofon-Knopf ist immer da. Geht das Mikrofon nicht, sagt Hana das freundlich und öffnet das Schreibfeld. Es gibt keine Sackgasse.
  - Runde, gut lesbare Schrift (Nunito), weiche Farben in Türkis und Lila.
  - Volle Tastaturbedienung, Screenreader-Ansagen in der richtigen Sprache, Schrift von rechts nach links.
  - Hoher Kontrast, reduzierte Bewegung, Windows-Kontrastmodus.
  - Der wechselnde Begrüßungstext lässt sich anhalten.

### Hana einfach: alles auf einer Seite (Dezember 2026)

- **Klappkarten:** Jede Karte öffnet ihre Antwort direkt darunter und liest sie vor. Es ist immer nur eine offen. Oben stehen die sechs wichtigsten Karten: Ich blute zum ersten Mal · Was ist die Periode? · Binde, Tampon & Co. · Wem kann ich es sagen? · Kommt meine Periode bald? · Warum blute ich?
- **„Was ist die Periode?“:** ehrlich und kindgerecht. Die Texte nennen die Scheide und die Gebärmutter und erklären, warum Blut kommt. Sie sagen, dass es bei manchen wenig und bei manchen viel ist und dass der Bauch wehtun kann. Dazu gibt es ein einfaches Bild: 1 Gebärmutter, 2 Scheide.
- **„Binde, Tampon & Co.: Was fängt das Blut auf?“:** Fünf Produkte mit Bild und einem Satz: Binde, Stoffbinde oder Tuch, Periodenunterhose, Tampon, Menstruationstasse. Dazu „Wo bekomme ich das?“ (Laden, Apotheke, oft kostenlos in Schule, Gesundheitsstation oder bei Hilfsorganisationen) und der Tipp für ein Notfall-Täschchen.

### Mit einer Vertrauensperson sprechen, anonym

Der rote Knopf „Jemand hat mich angefasst oder verletzt – oder: Ich fühle mich nicht sicher“ öffnet die Hilfe:

1. Hana sagt: „Ich glaube dir. Es ist nicht deine Schuld.“ Danach hat das Mädchen zwei Wege:
   - **mit einer Person sprechen, der ich vertraue**
   - **erst mit Hana sprechen**
   Ist eine Hilfe-Nummer eingestellt (`?helpline=…`), steht sie groß da, zum Antippen.
2. Sie **wählt selbst**, mit wem sie sprechen will, zum Beispiel die Vertrauenslehrerin, die Schulsozialarbeiterin oder die Schulkrankenschwester. Wichtig: Die Person, die ihr wehtut, kann auch an der Schule sein. Deshalb wählt das Mädchen selbst.
3. Danach wählt sie (freiwillig), worum es geht:
   - angefasst
   - sexuelle Nachrichten oder Worte
   - Angst vor jemandem
   - etwas anderes
   Sie kann noch etwas schreiben (ohne Namen) und „dringend – bitte heute“ antippen.
4. Sie bekommt einen **geheimen Code** aus einem Bild und einer Zahl, zum Beispiel 🐼 854. Mit dem Code geht sie zur gewählten Person, oder sie liest später an jedem Hana-Gerät die Antwort („Ich habe einen Code“).

**Ohne Server, ohne Internet: die Karte für eine erwachsene Person.** Immer möglich, auch in der Handy-App: Sie wählt (freiwillig), was passiert ist, und die Sprache der erwachsenen Person. Hana zeigt eine große Karte in dieser Sprache, zum Beispiel „Bitte hilf mir. Ich habe Angst vor jemandem. Ich möchte dir etwas Wichtiges erzählen. Bitte hör mir ruhig zu und glaub mir.“ Die Karte kann sich auch selbst vorlesen. Nichts wird verschickt oder gespeichert. Sie muss nichts sagen und braucht keine Worte in der Sprache der erwachsenen Person.

Was die Vertrauensperson bekommt:
- eine kurze Meldung aufs Handy, zum Beispiel über ntfy, einen Webhook oder eine Signal- oder E-Mail-Brücke. Darin steht **nur „Eine neue Nachricht wartet auf dich“** (und „dringend“). Kein Code, kein Thema, kein Text: Diese Dienste liegen außerhalb der Schule.
- im **Helfer-Postfach** (`/helfer.html`, mit persönlicher PIN) die Nachricht. **Ende-zu-Ende-verschlüsselt**: Nur ihr eigenes Gerät kann sie öffnen.

Das Postfach enthält kurze Hinweise für das Gespräch (zuhören, glauben, keine falschen Versprechen, Schutzkonzept, § 4 KKG / § 8b SGB VIII, Notruf).

**Ende-zu-Ende-Verschlüsselung (so funktioniert sie):**
- Jede Vertrauensperson erstellt im Helfer-Postfach einmal einen **Schlüssel für ihr Gerät**. Der private Teil bleibt auf dem Gerät und ist technisch nicht auslesbar (WebCrypto, nicht exportierbar).
- Der öffentliche Teil wird in `helpers.json` bei ihr unter `"keys"` eingetragen. Zum Vergleichen zeigt das Postfach sechs **Erkennungsbilder**.
- Das Gerät des Mädchens verschlüsselt Thema, Text und Sprache, bevor etwas verschickt wird (ECDH P-256 mit Einmal-Schlüssel, HKDF-SHA-256, AES-256-GCM). Der Server speichert nur den verschlossenen Umschlag und kann ihn nicht lesen. Er lehnt unverschlüsselte Nachrichten an diese Person ab.
- Mehrere Geräte: mehrere Schlüssel eintragen. Dann wird für jedes Gerät verschlüsselt.
- Übersetzung: Das Postfach übersetzt zuerst **auf dem Gerät**, wenn der Browser das kann. Sonst nur auf Knopfdruck und nach Nachfrage über die Übersetzungs-KI (nicht gespeichert).
- Ehrlich: Die **Antwort** der Vertrauensperson ist nicht Ende-zu-Ende-verschlüsselt. Das Mädchen ruft sie mit ihrem kurzen Code an einem Schulgerät ab, und ein so kurzer Code taugt nicht als Schlüssel. Deshalb: in Antworten keine Namen, keine Details.
- Ohne eingetragenen Schlüssel funktioniert es weiter wie bisher (lesbar für den Server). Beim Start steht dann eine Warnung im Log.
- Verschlüsseln geht nur über HTTPS (oder `localhost`). Tablets müssen Hana also über `https://` öffnen, sonst kommt „Das hat nicht geklappt“.

**Niemand bleibt allein:**
- **„Gelesen“:** Sobald die Vertrauensperson die Nachricht öffnet, sieht das Mädchen mit ihrem Code „Frau Yilmaz hat deine Nachricht gelesen“.
- **Vertretung:** Bleibt eine Nachricht ungelesen (dringend: 4 Stunden, sonst 48 Stunden, einstellbar mit `escalateHours`), bekommt die Vertretung (`"deputy"`) eine Meldung: „Eine Nachricht an Frau Yilmaz ist ungelesen.“ Lesen kann sie den Inhalt nicht. Die Wahl des Mädchens, wer ihre Worte liest, bleibt.

**Datenschutz:**
- Gespeichert werden kein Name, keine Geräte-ID und keine IP-Adresse.
- Nachrichten werden nach `keepDays` Tagen (Standard 14) gelöscht, oder sobald die Vertrauensperson „Erledigt“ tippt.
- Code und PIN sind gegen Raten geschützt: Begrenzung pro Adresse, und zusätzlich für den ganzen Server (viele falsche Codes von überall pausieren die Code-Abfrage).

**Einrichten (pro Schule):**

```bash
cp helpers.example.json helpers.json   # Namen, Rolle, PIN (mind. 6 Ziffern), Benachrichtigungs-Link, Vertretung, Geräteschlüssel eintragen
HANA_HELPERS=helpers.json HANA_HELP_STORE=/sicherer/ort/help-store.json HANA_UI=einfach node server.js
```

- Ohne `HANA_HELP_STORE` bleiben offene Nachrichten nur im Arbeitsspeicher und sind nach einem Neustart weg.
- Ohne `helpers.json` gibt es den Weg „mit einer Person sprechen“ nicht. Hana und die Hilfe-Nummer bleiben.
- Auf den Testseiten (Artefakte) ist das eine **Vorschau** mit Beispielpersonen. Dort steht deutlich: „Diese Nachricht wird nicht wirklich verschickt.“
- **Vor dem Einsatz:**
  - Die Schule braucht ein Schutzkonzept.
  - Die Vertrauenspersonen müssen geschult sein.
  - Es muss feste Antwortzeiten geben, zum Beispiel „dringend“ am selben Schultag.
  - Es muss geklärt sein, wer vertritt.
