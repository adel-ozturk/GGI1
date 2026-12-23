# GGI 1 Lern- und Klausurtrainer

Kleine Web-App zum Lernen und Üben für Grundgebiete der Informatik 1 (GGI 1). Läuft komplett im Browser mit HTML, CSS und Vanilla JS, ohne Build-Schritt und offline als PWA.

## Was drin ist

- Lernplan mit 4 Modulen (Kapitel 1 bis 11 + 9.4 AVL), dreistufigem Status (`Offen`, `Verstanden`, `Klausursicher`), Markierungen, Notizen und Links zu Vorlesung, Übungen und Referenzseiten.
- Fünf interaktive Algorithmen-Labore nach den Konventionen aus dem Skript:
  - Quicksort (Kap. 7.2, Hoare/Sedgewick mit Pivot `A[r]` und linker Teilfolge zuerst, inkl. Vergleich zu Lomuto)
  - Min-Heapsort (Kap. 7.3, 1-indiziert mit leerem `A[0]`, absteigende Sortierung, Array + SVG-Baum)
  - BST und AVL-Bäume (Kap. 9.4, Blatthöhe `h = 1`, `bf = hL - hR`, Monatsbaum-Beispiel und Traversierungen)
  - Graphen (Kap. 10, Dijkstra mit `BLUE`/`GREEN`/`ORANGE`, DFS, BFS und Kruskal)
  - 8-Bit-Arithmetik (2er-Komplement, arithmetischer vs. logischer Shift) und Ringpuffer-Queue (`first = 0`, `last = 1`)
- Aufgabentrainer mit zufällig erzeugten Aufgaben in 8 Kategorien (inkl. C/C++ Code-Ausgabe), automatischer Fehler-Queue, Sprung ins passende Labor und 90-Minuten-Simulation.
- Übersicht der 15 häufigsten Fehlerquellen (Falsch vs. Richtig) und abdeckbare Komplexitätstabelle zum Abfragen.
- Hell- und Dunkelmodus, Fokus-Timer (25 oder 90 Minuten), Tastaturkürzel, JSON-Backup und optionaler Sync über ein privates GitHub Gist.

## Lokal starten

Am besten über einen lokalen HTTP-Server öffnen, damit der Service Worker greift:

```powershell
npx --yes serve .
```

Alternativ direkt mit Node ohne Zusatzpakete:

```powershell
node -e "const http=require('http'),fs=require('fs'),p=require('path'),m={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.woff2':'font/woff2'};http.createServer((q,s)=>{const f=p.join(process.cwd(),q.url==='/'?'index.html':q.url.split('?')[0]);fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);return s.end('Not found');}s.writeHead(200,{'Content-Type':m[p.extname(f)]||'application/octet-stream'});s.end(d);});}).listen(4173,'127.0.0.1',()=>console.log('http://127.0.0.1:4173'));"
```

Oder einfach den Ordner in VS Code öffnen und `index.html` mit Live Server starten.

## Tests

Für die Algorithmen und Aufgabengeneratoren gibt es Node-Tests (Node 20+):

```powershell
node --test tests/algos.test.js tests/quizzes.test.js
```

## Sync und Datenschutz

Alle Lernstände, Notizen und eigene Klausurtermine bleiben lokal im Browser (`localStorage`). Wenn der optionale GitHub-Gist-Sync genutzt wird, landet das Token ebenfalls nur lokal im Browser und nie im Repository.
