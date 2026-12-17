# Tarkov Bingo

Multiplayer-Bingo für Escape from Tarkov: Lobbys mit Code, bis zu 8 Spieler, bis zu 4 Teams, Modi Normal / Gemeinsam / Lockout, Boards 3×3 bis 7×7, synchroner Timer, Board-Codes (Seed) zum Wiederholen, private Notizen und „arbeite dran“-Markierungen, OBS-Overlay. Sprachen: Deutsch, Englisch, Französisch.

**Live:** https://entas-dev.github.io/tarkov-bingo/

## Aufbau
- `index.html` + `js/app.js` – Spielseite
- `overlay.html` + `js/overlay.js` – OBS-Browserquelle (`?room=CODE&view=board|compact&lang=de`)
- `js/tasks.js` – **die fixe Aufgabenliste** (Maps, Level, skalierte Werte)
- `js/engine.js` – Board-Generator, Board-Codes, Auswertung (ohne DOM, testbar)
- `js/i18n.js` – UI-Texte DE/EN/FR
- `items.html` + `js/items.js` – Item-Finder: Loose Loot je Map (Daten `data/map-loot.json`, neu erzeugen mit `python3 tools/update_loot.py`)
- `tools/stamp.py` – vor jedem Commit ausführen (Versions-Stempel gegen alte Browser-Caches)
- `firebase-rules.json` – Sicherheitsregeln für die Realtime Database

## Firebase
Realtime Database (europe-west1) + anonyme Anmeldung. Die Regeln aus `firebase-rules.json` in der Firebase-Konsole unter *Realtime Database → Regeln* einfügen.
