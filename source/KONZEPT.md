# Hana – anonyme KI-Aufklärung zur Periode für Mädchen weltweit

## 1. Das Problem

- Rund **500 Millionen Frauen und Mädchen** haben keinen ausreichenden Zugang zu Menstruationsprodukten, Wasser und Aufklärung (Weltbank, UNICEF).
- In vielen Regionen wissen Mädchen bei ihrer ersten Periode nicht, was mit ihnen passiert. Manche halten es für eine Krankheit, eine Verletzung oder eine Strafe.
- Weil das Thema tabu ist, fragen sie niemanden. Oft fehlen sie dann tagelang in der Schule, benutzen unhygienische Materialien wie Lumpen, Blätter oder Asche, oder müssen schädliche Bräuche wie die Ausgrenzung in Menstruationshütten (z. B. *Chhaupadi* in Nepal) erdulden.
- Ein eigenes Handy haben die meisten dieser Mädchen nicht.

## 2. Die Lösung

**Hana** ist eine Sprach-App für gemeinsam genutzte Tablets, die an sicheren Orten in der Gemeinde stehen. Ein Mädchen drückt einen großen Knopf, stellt ihre Frage in ihrer eigenen Sprache und bekommt eine warme, einfache und **vorgelesene** Antwort. Dafür muss sie weder lesen noch einen Namen nennen oder ein Konto anlegen.

| Grundsatz | Wie Hana ihn umsetzt |
|---|---|
| **Anonym** | Keine Anmeldung, keine Kamera, kein Standort. Fragen und Antworten werden nirgends gespeichert, weder auf dem Tablet noch auf dem Server. Die KI fragt nie nach persönlichen Daten. |
| **Spurlos** | „Fertig – alles löschen" setzt alles zurück. Nach 90 Sekunden ohne Berührung löscht sich das Gespräch automatisch (mit 10 Sekunden Vorwarnung). |
| **Diskret** | Der Knopf „Verstecken" zeigt sofort einen neutralen Bildschirm mit einer Uhr und löscht dabei das Gespräch. Kommt jemand dazu, sieht er nichts. |
| **Ohne Lesen nutzbar** | Sprache rein, Sprache raus. Dazu Bildkarten (🩸 💧 🌡️ 🏫 🤝 …) für die wichtigsten Fragen. |
| **Jede Sprache** | Die KI versteht und antwortet in Dutzenden Sprachen, darunter Swahili, Hausa, Amharisch, Hindi, Bengali, Urdu, Nepali und Arabisch. |
| **Funktioniert auch offline** | Ohne Internet beantworten die 9 Bildkarten die wichtigsten Fragen (derzeit in 6 Sprachen), weil sie direkt auf dem Gerät gespeichert sind. |
| **Schützt** | Erzählt ein Mädchen von Missbrauch, Zwangsheirat, Beschneidung oder Selbstverletzung, reagiert Hana ruhig, sagt „Es ist nicht deine Schuld" und nennt das kostenlose Kindernotruf-Netz **116 111** (Child Helpline International) sowie vertrauenswürdige Erwachsene. |

## 3. Was Hana einem Mädchen mitgibt

Diese Inhalte sind im System-Prompt (`prompt.js`) und in den Offline-Karten (`public/knowledge.js`) hinterlegt:

1. **Warum blute ich?** Die Gebärmutter baut jeden Monat eine Schleimhaut auf. Wächst kein Baby, löst sie sich und fließt als Blut ab. Du bist nicht verletzt und nicht krank.
2. **Ist das normal?** Die erste Periode kommt meist zwischen 9 und 16 Jahren. Sie dauert 2–7 Tage und kommt alle 3–5 Wochen wieder, am Anfang oft unregelmäßig. Insgesamt sind es nur ein paar Löffel Blut.
3. **Was benutze ich?** Binden oder sauberer, gefalteter Baumwollstoff, alle 4–6 Stunden wechseln. Stoff zuerst kalt waschen, dann mit Seife, und **in der Sonne trocknen**. Niemals Lumpen, Papier, Blätter, Sand oder Asche benutzen.
4. **Hygiene:** Den Intimbereich nur außen mit Wasser waschen, nichts nach innen einführen und keine Chemikalien benutzen. Baden ist erlaubt und gut.
5. **Schmerzen:** Wärmflasche (z. B. eine Flasche mit warmem Wasser in einem Tuch), Bewegung, Wasser trinken, Ruhe. Schmerzmittel nur nach Absprache mit einem Erwachsenen.
6. **Alltag und Mythen:** Schule, Sport, Kochen und Essen sind normal möglich. Ein Mädchen mit Periode ist nicht unrein und muss nicht getrennt von der Familie schlafen.
7. **Gefühle:** Müdigkeit, Traurigkeit und Pickel sind normal und gehen vorbei.
8. **Warnzeichen:** Wenn eine Binde jede Stunde voll ist, die Blutung länger als 8 Tage dauert, die Schmerzen sehr stark sind oder Schwindel, Fieber, schlechter Geruch auftreten, oder wenn mit 16 noch keine Periode da ist, sollte sie zur Gesundheitshelferin gehen.
9. **Schutz:** siehe oben (116 111, vertrauenswürdige Erwachsene).

## 4. Wie Mädchen anonym an Hana kommen

Weil die Mädchen kein eigenes Handy haben, kommt Hana zu ihnen, über mehrere Wege:

1. **Gemeinde-Tablets (Kern des Prototyps).** Günstige Android-Tablets (ca. 80–120 €) im *Kiosk-Modus*, sodass nur Hana läuft. Gute Standorte sind Orte, an denen Mädchen sich ohnehin ungestört aufhalten: Mädchentoiletten in Schulen, Gesundheitsstationen, Frauengruppen, Bibliotheken, Jugendzentren, NGO-Büros und Wasserstellen nur für Frauen. Dazu gehören **Kopfhörer**, damit niemand mithört, und ein Sichtschutz oder eine kleine Kabine.
2. **Mobile Box.** Ein Tablet mit Powerbank und Solarpanel, das von Gesundheitshelferinnen oder Lehrerinnen von Dorf zu Dorf getragen wird.
3. **Kostenlose Telefon-Hotline (nächster Schritt).** Diese Erweiterung ist besonders wichtig, denn **Tasten-Handys gibt es fast in jeder Familie**. Das Mädchen wählt eine Gratisnummer, spricht ihre Frage und hört die Antwort. Technisch ist das ein Sprachanruf (IVR) über Anbieter wie *Africa's Talking* oder *Twilio*, angebunden an denselben Hana-Server. Auf der Rechnung erscheint keine auffällige Nummer.
4. **WhatsApp- oder SMS-Sprachnachrichten** für ältere Mädchen mit Zugang zu einem Smartphone.
5. **Ohne Internet:** Die Bildkarten funktionieren immer. Ein späterer Ausbau kann ein kleines KI-Modell direkt auf dem Tablet bereitstellen.

Werbung dafür, die nicht stigmatisiert: Die App heißt einfach „Hana", es gibt keine Periodensymbole am Gerät und kein Blut im Logo, nur eine Blume. Lehrerinnen und Hebammen erklären den Mädchen den Zugang mündlich.

## 5. Technik (Stand Ende 2026)

```
 Mädchen ──Sprache──▶ Tablet (Web-App / PWA im Kiosk-Modus)
                       │  Spracherkennung (Web Speech API, Gerätesprachen)
                       │  Bildkarten + Offline-Wissen (Service Worker)
                       │  Vorlesen (Sprachsynthese des Geräts)
                       ▼  nur Fragetext, ohne Namen, ohne IDs
                 Hana-Server (Node.js) ── speichert und loggt NICHTS
                       │  Rate-Limit, optionaler Geräteschlüssel
                       ▼
                 Claude (Anthropic), Modell claude-opus-5-5
                 Streaming: der erste Satz wird schon vorgelesen,
                 während der Rest noch kommt
```

- **KI:** Claude Opus 5.5 mit einem sorgfältig formulierten Sicherheits- und Aufklärungs-Prompt. Effort „low" sorgt für schnelle, kurze Antworten. Die serverseitige Fallback-Funktion ist aktiv: Lehnt ein Sicherheitsfilter eine Anfrage ab, übernimmt automatisch ein Ersatzmodell. Der Prompt wird zwischengespeichert (Prompt-Caching), das senkt Kosten und Wartezeit.
- **Kosten:** Eine typische Frage kostet einen Bruchteil eines Cents. Bei Millionen Nutzerinnen lohnt sich ein Gespräch mit Anthropic oder Stiftungen über Förderkontingente.
- **Spracherkennung, Ausbaustufe 2:** Die Spracherkennung des Browsers deckt die großen Sprachen ab. Für kleinere Sprachen (z. B. Tigrinya, Dinka, lokale Dialekte) kann ein eigenes Erkennungsmodell auf dem Server laufen, etwa ein Whisper-Modell oder Metas *MMS* (über 1.000 Sprachen). Gibt es auf dem Gerät keine Stimme für eine Sprache, bleibt die Antwort als Text stehen; ein Vorlese-Modell auf dem Server kann diese Lücke schließen.
- **Datenschutz:** Der Server enthält kein Logging von Inhalten und keine Datenbank. Die Sicherheits-Header erlauben keine Kamera und keinen Standort, und Referrer werden nicht weitergegeben. Der Gesprächsverlauf liegt nur im Arbeitsspeicher des Tablets und verschwindet beim Zurücksetzen.

## 6. Bevor echte Mädchen Hana benutzen – unverzichtbar

1. **Fachliche Prüfung** aller Inhalte durch Gynäkologinnen und Gesundheitsfachkräfte vor Ort.
2. **Kinderschutz-Konzept** mit lokalen Partnern: Welche Hilfsnummern gelten im Land wirklich? Wer reagiert, wenn ein Mädchen in Gefahr ist? (116 111 gibt es nicht überall.)
3. **Kulturelle Anpassung** gemeinsam mit Müttern, Lehrerinnen, Hebammen und religiösen Autoritäten, damit Gemeinden das Projekt mittragen und es nicht ablehnen.
4. **Tests mit Mädchen** in jeder Sprache: Versteht die Spracherkennung ihre Aussprache? Sind die Antworten verständlich?
5. **Rechtliches:** Datenschutz nach den Gesetzen des jeweiligen Landes, Einverständnis der Schule oder Gesundheitsstation, Hinweis an die Eltern über den Standort (ohne Daten einzelner Mädchen).
6. **Wirkung messen, ohne Mädchen zu überwachen:** Nur anonyme Zähler auf dem Gerät (z. B. „Bildkarte X 40-mal geöffnet"), dazu Befragungen von Lehrerinnen zu Schulfehltagen.

## 7. Wie es weitergehen kann

| Phase | Inhalt |
|---|---|
| **Pilot (3–6 Monate)** | 10–20 Tablets an 2–3 Standorten mit einer Partner-NGO, z. B. in Kenia (Swahili) und Nepal (Nepali). Inhalte prüfen, Kinderschutz-Kette einrichten. |
| **Ausbau** | Telefon-Hotline, eigene Spracherkennung für weitere Sprachen, illustrierte Bildkarten statt Emojis, Offline-KI auf dem Tablet. |
| **Skalierung** | Partnerschaften mit UNICEF, UNFPA, WASH-Programmen, Schulministerien und Herstellern wiederverwendbarer Binden (Hana kann sagen, wo es kostenlose Binden gibt). |

Hana ersetzt keine Menschen. Sie ist für das Mädchen da, das sich in dem Moment nicht traut, jemanden zu fragen, und gibt ihr Wissen, Sicherheit und den Mut, sich Hilfe zu holen.
