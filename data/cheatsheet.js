'use strict';

(function (root) {
  root.GGI1 = root.GGI1 || {};

  const CHEATSHEET = {
    traps: [
      {
        id: 'trap_01',
        num: 1,
        title: 'Quicksort: Hoare/Sedgewick statt Lomuto (OpenForum bestätigt!)',
        severity: 'kritisch',
        chapter: 'Kap. 7.2 · S. 208–211',
        moduleId: 'm3',
        summary:
          'In RWTH-Dynexite-Aufgaben („Welchen Wert hat k nach dem 3. Aufruf von partition?“) liefert die Lehrbuch-Lomuto-Variante falsche Teilfolgen und falsche k-Werte (z. B. 5, 0, 1 statt 5, 4, 3 beim OpenForum-Array). Es gilt exakt der Skript-Quellcode aus Kap. 7.2.',
        wrongCode:
          '// FALSCH in GGI 1 (Lomuto-Partition):\nint i = l - 1;\nfor (int j = l; j < r; j++) {\n  if (A[j] <= A[r]) swap(A[++i], A[j]);\n}\nswap(A[i + 1], A[r]);\nreturn i + 1; // -> k = 5, 0, 1!',
        rightCode:
          '// RICHTIG (Skript Kap. 7.2 Hoare/Sedgewick):\nint k = r, v = A[k], i = l, j = r - 1;\nwhile (1) {\n  while (i < r && A[i] <= v) i++;\n  while (j >= l && A[j] >= v) j--;\n  if (i >= j) break;\n  exchange(&A[i], &A[j]);\n}\nexchange(&A[i], &A[k]);\nreturn i; // + Rekursion: (l, k-1) ZUERST!',
        rule:
          'Immer Pivot = A[r], i von links (<= v), j von r-1 nach links (>= v), bei i >= j Abbruch, A[i] mit A[r] tauschen, und IMMER zuerst die linke Teilfolge quick_sort(A, l, k-1) abarbeiten.',
        labPreset: { lab: 'quicksort', preset: 'quicksortOpenForum' }
      },
      {
        id: 'trap_02',
        num: 2,
        title: 'Min-Heapsort: 1-indiziert (A[0] unbenutzt) & absteigend sortiert',
        severity: 'kritisch',
        chapter: 'Kap. 7.3 · S. 215–226',
        moduleId: 'm3',
        summary:
          'Anders als viele Standard-Lehrbücher nutzt GGI 1 einen 1-indizierten Min-Heap (A[1..N], A[0] bleibt leer). Durch wiederholtes Tauschen des Minimums A[1] ans Feldende A[end] wird das Array am Schluss ABSTEIGEND sortiert.',
        wrongCode:
          '// FALSCH: 0-indizierter Max-Heap\n// Kinder: 2*k+1, 2*k+2 -> Ergebnis aufsteigend\n// [22, 27, 45, 45, 56, 79, 95, 96]',
        rightCode:
          '// RICHTIG (Skript Kap. 7.3 & KGÜ 7.P.a.2):\n// A[0] unbenutzt, Kinder von k: 2*k und 2*k+1\n// sink() wählt kleineres Kind (bei Gleichheit rechts: A[j] >= A[j+1])\n// Nach Aufbau: [22, 27, 45, 95, 79, 45, 56, 96]\n// Final sortiert (absteigend): [96, 95, 79, 56, 45, 45, 27, 22]',
        rule:
          'A[0] ignorieren, Startindex für Heap-Aufbau ist k = floor(N/2) herunter bis 1, Min-Heap zieht das kleinste Element nach oben und legt es am Ende ab → absteigende Sortierung.',
        labPreset: { lab: 'heapsort', preset: 'heapsortKgue7' }
      },
      {
        id: 'trap_03',
        num: 3,
        title: 'AVL-Baum: Blatthöhe h = 1 & Balancefaktor bf = hL − hR',
        severity: 'kritisch',
        chapter: 'Kap. 9.4 · S. 354–364',
        moduleId: 'm4',
        summary:
          'Viele externe Visualisierer setzen Blatthöhe h = 0 oder bf = hR − hL. In Kap. 9.4 gilt ausdrücklich: leerer Teilbaum h = 0, Blatt h = 1 und bf = hL − hR. Ein umgekehrtes Vorzeichen verwechselt Links- und Rechtsrotation!',
        wrongCode:
          '// FALSCH (abweichende Lehrbuch-Konvention):\n// Blatt h = 0, leer h = -1\n// bf = hR - hL (falsches Vorzeichen!)',
        rightCode:
          '// RICHTIG (Skript Kap. 9.4 S. 357):\n// h(leer) = 0,  h(Blatt) = 1\n// h(v) = 1 + max(hL, hR)\n// bf(v) = hL - hR  (zulässig: -1, 0, +1)\n// bf >= +2 -> linkslastig (LL Rechts- / LR Doppelrotation)\n// bf <= -2 -> rechtslastig (RR Links- / RL Doppelrotation)',
        rule:
          'Blätter haben Höhe 1, leere Kinder Höhe 0. Positiver bf (+2) bedeutet linkslastig (nach rechts drehen), negativer bf (−2) bedeutet rechtslastig (nach links drehen).',
        labPreset: { lab: 'avl', preset: 'avlMonths' }
      },
      {
        id: 'trap_04',
        num: 4,
        title: 'Ringpuffer-Queue: first = 0, last = 1 & maximal MAX − 1 Elemente',
        severity: 'kritisch',
        chapter: 'Kap. 8.3 · S. 258–260',
        moduleId: 'm4',
        summary:
          'In der zyklischen Array-Queue aus S. 259 zeigt first auf den Platz VOR dem ältesten Element und last auf den nächsten freien Platz. Zur Unterscheidung von „voll“ und „leer“ bleibt stets ein Feld ungenutzt.',
        wrongCode:
          '// FALSCH: Annahme Kapazität == MAX oder first == last == 0\nq->first = 0;\nq->last  = 0; // kollidiert mit Überlauf-Prüfung (last == first)!',
        rightCode:
          '// Skript S. 259 (kompakte Darstellung):\nvoid Init(queue* q) { q->first = 0; q->last = 1; }\nvoid Put(T* item, queue* q) {\n  if (q->last == q->first) overflow();\n  else { q->elems[q->last] = item; q->last = (q->last + 1) % MAX; }\n}\n// Defensive C-Version (wie im Labor, korrumpiert first bei Underflow nicht):\nT* Get(queue* q) {\n  int next = (q->first + 1) % MAX;\n  if (next == q->last) { underflow(); return NULL; }\n  q->first = next;\n  return q->elems[q->first];\n}',
        rule:
          'Nach Init gilt first = 0, last = 1; Kapazität ist höchstens MAX − 1. Bei Put prüft man last == first VOR dem Schreiben. Hinweis: Im Skript-Pseudocode wird first vor dem Underflow-Check erhöht — in sauberem C prüft man erst next = (first + 1) % MAX == last, um first im Fehlerfall unverändert zu lassen.',
        labPreset: { lab: 'ringbuffer', preset: 'ringOpsDefault' }
      },
      {
        id: 'trap_05',
        num: 5,
        title: 'Zeiger-Deklarationsfalle: int* p, q; macht nur p zum Zeiger!',
        severity: 'kritisch',
        chapter: 'Kap. 3.3 · S. 61',
        moduleId: 'm1',
        summary:
          'In C und C++ bindet der Stern (*) syntaktisch an den Variablennamen, nicht an den Basistyp. Bei Mehrfachdeklaration in einer Zeile wird nur die erste Variable ein Zeiger.',
        wrongCode:
          'int* p, q;  // p ist int*, aber q ist nur ein normaler int!\nq = &x;     // COMPILERFEHLER: int = int*',
        rightCode:
          'int *p, *q;        // beide sind int-Zeiger\n// oder mit typedef (Skript S. 61):\ntypedef int* intptr;\nintptr p, q;       // beide sind int-Zeiger',
        rule:
          'Stern bei Mehrfachdeklarationen immer vor jeden Zeigernamen schreiben (int *p, *q;), oder besser jede Zeigervariable auf einer eigenen Zeile deklarieren.',
        labPreset: null
      },
      {
        id: 'trap_06',
        num: 6,
        title: 'Präprozessor-Makro ohne Klammern: #define SQR(x) x*x',
        severity: 'kritisch',
        chapter: 'Kap. 4.6 & GÜ 03 · S. 120',
        moduleId: 'm2',
        summary:
          'Der C-Präprozessor ersetzt Makros rein textuell vor dem Kompilieren, ohne Ausdrücke vorher auszuwerten. Fehlende Klammern zerstören die Operatorrangfolge, und Argumente wie i++ werden doppelt ausgewertet.',
        wrongCode:
          '#define SQR(x) x*x\nint r = SQR(2 + 3);     // -> 2 + 3 * 2 + 3 == 11 (statt 25!)\nint s = 100 / SQR(5);   // -> 100 / 5 * 5 == 100 (statt 4!)',
        rightCode:
          '#define SQR(x) ((x) * (x))\nint r = SQR(2 + 3);     // -> ((2 + 3) * (2 + 3)) == 25\nint s = 100 / SQR(5);   // -> 100 / ((5) * (5)) == 4\n// Achtung: SQR(i++) wertet i++ trotzdem zweimal aus!',
        rule:
          'Bei Funktionsmakros JEDES Vorkommen jedes Parameters einzeln einklammern UND den gesamten Makro-Rumpf einklammern: #define SQR(x) ((x) * (x)). Nie Ausdrücke mit Seiteneffekten übergeben.',
        labPreset: null
      },
      {
        id: 'trap_07',
        num: 7,
        title: 'Rechtsshift >>: signed char (arithmetisch) vs. unsigned char (logisch)',
        severity: 'kritisch',
        chapter: 'Kap. 3.4 · S. 77–78',
        moduleId: 'm1',
        summary:
          'Beim Rechtsshift füllt unsigned von links mit 0 auf (logischer Shift), während signed das Vorzeichenbit (MSB) kopiert (arithmetischer Shift), damit negative Zahlen negativ bleiben.',
        wrongCode:
          '// FALSCH gedacht: beide liefern +64\nsigned char b = -128;    // 1000 0000\n// Annahme b >> 1 == +64 ist FALSCH!',
        rightCode:
          '// RICHTIG (Skript S. 78):\nunsigned char a = 128;   // 1000 0000\na >> 1;                  // 0100 0000 == 64  (logisch: 0 nachgezogen)\nsigned char b = -128;    // 1000 0000 (2er-Komplement)\nb >> 1;                  // 1100 0000 == -64 (arithmetisch: MSB=1 kopiert)',
        rule:
          'Vor jedem Rechtsshift >> unbedingt den Typ prüfen: unsigned schiebt 0 von links nach, signed kopiert das höchste Bit (Vorzeichenerhalt, entspricht Abrunden gegen −∞).',
        labPreset: { lab: 'bits', preset: 'signedShift' }
      },
      {
        id: 'trap_08',
        num: 8,
        title: 'C++ Range-for (Folie 129): auto elm kopiert, nur auto& elm ändert!',
        severity: 'kritisch',
        chapter: 'Kap. 5.1 · Folie 129',
        moduleId: 'm2',
        summary:
          'In der bereichsbasierten for-Schleife (und in std::for_each-Lambdas) arbeitet auto elm bzw. int elm auf einer lokalen Kopie. Der ursprüngliche std::vector bleibt vollständig unverändert.',
        wrongCode:
          'vector<int> v = {1, 2, 2, 5, 6, 7};\nfor (auto elm : v) { elm++; } // v bleibt {1, 2, 2, 5, 6, 7}!\nfor_each(v.begin(), v.end(), [](int elm){ elm++; }); // unverändert!',
        rightCode:
          'vector<int> v = {1, 2, 2, 5, 6, 7};\nfor (auto& elm : v) { elm++; } // v ist jetzt {2, 3, 3, 6, 7, 8}!\n// Zum reinen Lesen ohne Kopie:\nfor (const auto& elm : v) { cout << elm; }',
        rule:
          'Fehlt das & in for (auto elm : v) oder im Lambda-Parameter, werden Elemente nur kopiert. Änderungen wirken dann nicht auf den Container zurück.',
        labPreset: null
      },
      {
        id: 'trap_09',
        num: 9,
        title: 'Zuweisung statt Vergleich: if (a = b) kompiliert ohne Fehler!',
        severity: 'hoch',
        chapter: 'Kap. 3.5 · S. 83',
        moduleId: 'm1',
        summary:
          'In C/C++ ist = ein Zuweisungsausdruck, dessen Wert der zugewiesene Wert selbst ist. if (a = b) überschreibt a mit b und prüft anschließend, ob dieser neue Wert ungleich 0 ist.',
        wrongCode:
          'int a = 5, b = 0;\nif (a = b) { ... }  // setzt a = 0! Bedingung ist 0 (false)!\nif (a = 3) { ... }  // setzt a = 3! Bedingung ist 3 (immer true)!',
        rightCode:
          'int a = 5, b = 0;\nif (a == b) { ... } // echter Vergleich, a bleibt 5',
        rule:
          'In jeder if-/while-/for-Bedingung sofort prüfen, ob == (Vergleich) oder = (Zuweisung mit Seiteneffekt!) steht. Code-Ausgabe-Aufgaben verändern damit gezielt Variablenwerte.',
        labPreset: null
      },
      {
        id: 'trap_10',
        num: 10,
        title: 'Dangling-Else & fehlende Blockklammern {} (plus Semikolon-Falle)',
        severity: 'hoch',
        chapter: 'Kap. 3.5 · S. 83–85',
        moduleId: 'm1',
        summary:
          'Einrückung hat in C/C++ keinerlei syntaktische Bedeutung. Ein else bindet IMMER an das nächstgelegene vorherige offene if, und ohne {} gehört nur die einzelne nächste Anweisung zum Zweig oder zur Schleife.',
        wrongCode:
          'if (a > 100)\n  if (b > 50) x++;\nelse x--; // gehört zum INNEREN if (b > 50), NICHT zu if (a > 100)!\n\nfor (int i = 0; i < 5; i++); // leere Schleife wegen ";"\n  sum += i;                  // läuft nur 1x mit i == 5!',
        rightCode:
          'if (a > 100) {\n  if (b > 50) {\n    x++;\n  }\n} else {\n  x--; // jetzt eindeutig am äußeren if\n}',
        rule:
          'Einrückung beim Code-Lesen ignorieren und im Kopf Klammern nach der Dangling-Else-Regel setzen (innerstes ungebundenes if). Außerdem genau auf versteckte Semikola hinter if(...) und for(...) achten.',
        labPreset: null
      },
      {
        id: 'trap_11',
        num: 11,
        title: 'Short-Circuit-Auswertung (&& und ||) überspringt Seiteneffekte',
        severity: 'hoch',
        chapter: 'Kap. 3.4–3.5 · S. 79, 84',
        moduleId: 'm1',
        summary:
          'Logisches && und || werten von links nach rechts abbrechend aus: Steht das Gesamtergebnis nach dem linken Operanden bereits fest, wird der rechte Teilausdruck überhaupt nicht ausgeführt.',
        wrongCode:
          'int a = 0, b = 5;\nif (a != 0 && ++b > 5) { ... }\n// Falle: Viele zählen b auf 6 hoch -> FALSCH, b bleibt 5!\nif (b == 5 || ++a > 0) { ... }\n// a bleibt 0, weil links bereits true ist!',
        rightCode:
          '// Auswertungsreihenfolge strikt links -> rechts:\n// (false && B) -> B wird NICHT ausgewertet (kein ++b)\n// (true  || B) -> B wird NICHT ausgewertet (kein ++a)\n// (true  && B) oder (false || B) -> B WIRD ausgewertet',
        rule:
          'Bei jedem && und || zuerst nur den linken Teil auswerten. Ist er bei && falsch (0) oder bei || wahr (≠0), alle ++, -- und Funktionsaufrufe rechts davon komplett streichen.',
        labPreset: null
      },
      {
        id: 'trap_12',
        num: 12,
        title: 'Smart Pointer: unique_ptr nur per std::move & shared_ptr-Zyklen',
        severity: 'kritisch',
        chapter: 'Kap. 3.3 · S. 70–73',
        moduleId: 'm1',
        summary:
          'Ein unique_ptr darf niemals kopiert werden; ein Besitzwechsel erfordert std::move (danach ist die Quelle nullptr). Bei shared_ptr erhöht Wertübergabe den use_count, und gegenseitige shared_ptr-Verweise verhindern die Freigabe.',
        wrongCode:
          'auto p1 = make_unique<int>(42);\nauto p2 = p1; // COMPILERFEHLER: unique_ptr nicht kopierbar!\n\n// Zyklus A->shared_ptr->B und B->shared_ptr->A:\n// use_count sinkt nie auf 0 -> Memory Leak!',
        rightCode:
          'auto p1 = make_unique<int>(42);\nauto p2 = std::move(p1); // OK: p2 besitzt 42, p1 == nullptr\n\n// shared_ptr per Referenz übergeben (Skript S. 72):\nvoid show(shared_ptr<string>& p); // use_count unverändert\n// Zyklen auflösen: Rückverweis als weak_ptr<T>!',
        rule:
          'unique_ptr = exklusiver Besitz (nur std::move). shared_ptr = Referenzzähler (use_count steigt bei Kopie/Wertübergabe). weak_ptr = beobachtet ohne use_count zu erhöhen und bricht Zyklen.',
        labPreset: null
      },
      {
        id: 'trap_13',
        num: 13,
        title: 'Statische vs. Dynamische Polymorphie: Ohne virtual bindet Basisklasse!',
        severity: 'kritisch',
        chapter: 'Kap. 5.4 · S. 146–151',
        moduleId: 'm2',
        summary:
          'Zeigt ein Basisklassenzeiger (oder eine Referenz) auf ein abgeleitetes Objekt, entscheidet allein das Schlüsselwort virtual in der Basisklasse darüber, ob die abgeleitete Methode aufgerufen wird.',
        wrongCode:
          'class Being { public: void show() { cout << "Base"; } }; // KEIN virtual!\nclass Mammal : public Being { public: void show() { cout << "Mammal"; } };\nBeing* p = new Mammal();\np->show(); // Ausgabe: "Base" (statische Bindung über Zeigertyp!)',
        rightCode:
          'class Being { public: virtual void show() { cout << "Base"; } };\nclass Mammal : public Being { public: void show() override { cout << "Mammal"; } };\nBeing* p = new Mammal();\np->show(); // Ausgabe: "Mammal" (dynamische Polymorphie!)',
        rule:
          'Ohne virtual in der Basisklasse zählt der statische Typ des Zeigers/der Referenz (Being*). Erst virtual aktiviert dynamische Bindung zur Laufzeit. virtual void f() = 0; macht die Klasse abstrakt.',
        labPreset: null
      },
      {
        id: 'trap_14',
        num: 14,
        title: 'Integer-Division 5 / 2 == 2 & sizeof(ptr) statt Array-Größe',
        severity: 'hoch',
        chapter: 'Kap. 3.4 & 5.1 · S. 75, 125',
        moduleId: 'm1',
        summary:
          'Der Divisionsoperator / zwischen zwei Ganzzahlen schneidet Nachkommastellen ab, BEVOR das Ergebnis in ein double gespeichert wird. Zudem zerfällt ein Array als Funktionsparameter zu einem Zeiger, sodass sizeof nur die Zeigergröße liefert.',
        wrongCode:
          'double x = 5 / 2;   // 5/2 == 2 (int), dann x = 2.0 (NICHT 2.5!)\nvoid f(int a[]) {\n  size_t n = sizeof(a) / sizeof(a[0]); // sizeof(int*) = 8 Byte!\n}',
        rightCode:
          'double x = 5.0 / 2; // oder (double)5 / 2 -> 2.5\n// Array-Länge immer im deklarierenden Scope bestimmen\n// und explizit als Parameter mitgeben:\nvoid f(int a[], size_t len) { ... }',
        rule:
          'Integer / Integer bleibt immer Integer (Nachkommastellen entfallen). In Funktionsköpfen ist int a[] identisch zu int* a; sizeof(a) misst dort nur den Zeiger, niemals die Array-Länge.',
        labPreset: null
      },
      {
        id: 'trap_15',
        num: 15,
        title: 'Dijkstra: BLUE / GREEN / ORANGE & Verbot negativer Kantengewichte',
        severity: 'kritisch',
        chapter: 'Kap. 10.2 · S. 284–294',
        moduleId: 'm4',
        summary:
          'In GGI 1 verwaltet Dijkstra die Mengen BLUE (endgültig fixierte Knoten), GREEN (entdeckte Randknoten) und ORANGE (aktueller Kürzeste-Wege-Baum). Einmal blaue Knoten werden nie wieder verbessert, weshalb negative Kanten zu falschen Ergebnissen führen.',
        wrongCode:
          '// FALSCH:\n// 1) Alte ORANGE-Kante zu u bei Distanz-Update stehen lassen\n// 2) Dijkstra auf Graphen mit negativen Kanten anwenden\n//    (z. B. A->B = 4, A->C = 5, C->B = -3: B wird zu früh BLUE!)',
        rightCode:
          '// RICHTIG (Skript Kap. 10.2 S. 290):\n// 1) v = MinDist(GREEN) -> v wechselt GREEN -> BLUE\n// 2) Neuer Nachbar u: u in GREEN, {v, u} in ORANGE\n// 3) u schon in GREEN & kürzer: alte ORANGE-Kante zu u LÖSCHEN,\n//    neue Kante {v, u} in ORANGE einfügen!\n// 4) Vorbedingung: alle Kantengewichte w(e) >= 0',
        rule:
          'BLUE = fertig, GREEN = Kandidaten, ORANGE = genau eine Vorgänger-Kante pro nicht-Startknoten. Bei Relaxation in GREEN alte ORANGE-Kante ersetzen; bei negativen Kanten ist Dijkstra ungültig.',
        labPreset: { lab: 'graph', preset: 'graphDefault' }
      },
      {
        id: 'trap_16',
        num: 16,
        title: 'Laufzeit-Stack (Call-Stack) & Rekursion → Iteration per Stack',
        severity: 'hoch',
        chapter: 'Kap. 4.1, 8.2 & 11.1 · KGÜ 11.P.a',
        moduleId: 'm2',
        summary:
          'Jeder Funktionsaufruf legt einen Stack-Frame (Parameter, Rücksprungadresse, lokale Variablen) per LIFO oben auf. Beim return verschwindet der Frame wieder — bereits beendete Funktionen liegen NICHT mehr auf dem Stack!',
        wrongCode:
          '// FALSCH gedacht bei: main() { f1(); f2(); } (f2 ruft f3):\n// Annahme Stack bei f3: [main, f1, f2, f3] -> FALSCH!\n// f1() ist bereits zurückgekehrt und wurde gepoppt!',
        rightCode:
          '// RICHTIG (LIFO-Call-Stack):\n// Bei f3(): [main, f2, f3]\n// Rekursion -> Iteration (KGÜ 11.P.a TreeTraverse):\n// Offene Geschwister mit Push(cur->pSibling) merken,\n// zuerst zu cur->pFirstSon absteigen, sonst cur = Pop();',
        rule:
          'Immer exakt verfolgen, welche Funktionen bereits zurückgekehrt sind (LIFO-Pop!). Jede Rekursion lässt sich durch einen expliziten Stack (Push/Pop) in eine iterative while-Schleife umwandeln.',
        labPreset: null
      },
      {
        id: 'trap_17',
        num: 17,
        title: 'Stringtabellen `char a[][N]` vs. `char *b[]` & Nullterminator `\'\\0\'`',
        severity: 'kritisch',
        chapter: 'Kap. 5.1 · S. 123–128 (Verständnisfragen & Codescape)',
        moduleId: 'm1',
        summary:
          'Ein 2D-char-Array kopiert alle Strings schreibbar in einen zusammenhängenden Block (sizeof = Zeilen × Spalten). Ein Zeiger-Array speichert nur Zeiger auf Read-Only-Stringliterale (sizeof = Zeilen × 8 Byte auf 64-Bit). Bei selbst erzeugten C-Strings darf `\'\\0\'` am Ende nie fehlen!',
        wrongCode:
          'char *b[2] = {"Hallo", "Welt"};\nb[0][0] = \'h\'; // UNDEFINIERTES VERHALTEN (Read-Only-Literal)!\n\n// Codescape XOR-Decrypt ohne Nullterminator:\nwhile (pw_en[i] != \'\\0\') { pw_de[i] = pw_en[i] ^ key; i++; }\n// FEHLER: pw_de[i] = \'\\0\'; vergessen!',
        rightCode:
          'char a[2][20] = {"Hallo", "Welt"}; // sizeof(a) == 40, schreibbar\nchar *b[2]    = {"Hallo", "Welt"}; // sizeof(b) == 16 (64-Bit), O(1)-Zeigertausch\n\n// Codescape XOR-Decrypt korrekt:\npw_de[i] = \'\\0\'; // zwingend nach der Schleife setzen!',
        rule:
          'char a[R][C]: R*C Byte, schreibbar, Tausch braucht strcpy. char *b[R]: R*sizeof(char*) Byte, Read-Only-Literale, Tausch in O(1) über Zeiger. Jeder C-String der Länge N braucht Platz N + 1 und `\'\\0\'` am Ende.',
        labPreset: null
      },
      {
        id: 'trap_18',
        num: 18,
        title: 'Doppelzeiger `struct queue**` / `struct node**` bei `get(&path)`',
        severity: 'kritisch',
        chapter: 'Kap. 3.3, 8.1 & 8.3 · Codescape & Listen',
        moduleId: 'm4',
        summary:
          'Soll eine C-Funktion einen Zeiger beim Aufrufer verändern (z. B. den Kopfzeiger einer Queue oder verketteten Liste weitersetzen), reicht `struct queue*` nicht — es wird ein Doppelzeiger `struct queue**` benötigt.',
        wrongCode:
          '// FALSCH (Probeklausur Codescape):\nvoid run(struct queue* path) {\n  char* c = get(path); // COMPILERFEHLER: get erwartet struct queue**!\n}',
        rightCode:
          '// RICHTIG (Codescape & push_front):\nchar* get(struct queue** q);\nvoid run(struct queue* path) {\n  while (path) {\n    char* c = get(&path); // Adresse des Kopfzeigers übergeben!\n    switch (*c) { case \'M\': move(); break; ... }\n  }\n}',
        rule:
          'Wenn eine Funktion den Zeiger selbst umbiegen muss (`*head = neu;` oder `get(&path)`), immer die Adresse des Zeigers (`&path` / `&head`) als Doppelzeiger `T**` übergeben.',
        labPreset: null
      },
      {
        id: 'trap_19',
        num: 19,
        title: 'Speicherabbild: Stack vs. Heap (`malloc`) vs. Static Storage',
        severity: 'hoch',
        chapter: 'Kap. 3.3 & 4.1 · KGÜ 10.P.b',
        moduleId: 'm1',
        summary:
          'Bei Speicherabbild-Aufgaben werden die drei Bereiche streng getrennt: globale/`static`-Variablen (und String-Literale) liegen im Static Storage, lokale Variablen & Parameter (auch lokale Zeiger!) auf dem Stack, und nur per `malloc`/`new` angeforderte Blöcke auf dem Heap.',
        wrongCode:
          '// FALSCH gedacht:\n// "int *p = malloc(sizeof(int)); -> p liegt auf dem Heap"\n// NEIN: Der Zeiger p selbst liegt auf dem STACK,\n//       nur das Ziel (*p) liegt auf dem HEAP!',
        rightCode:
          '// Speicherbereiche im Überblick (KGÜ 10.P.b):\n// Static Storage : globale Variablen, static-Variablen, String-Literale\n// Stack (LIFO)   : Parameter, Rücksprungadresse, lokale Variablen & Zeiger\n// Heap (dynamisch): malloc(n * sizeof(T)) / new -> lebt bis free() / delete',
        rule:
          'Immer unterscheiden zwischen der Zeigervariable selbst (liegt dort, wo sie deklariert wurde — meist Stack) und dem dynamischen Speicherblock auf dem Heap, auf den ihre Adresse zeigt.',
        labPreset: null
      },
      {
        id: 'trap_20',
        num: 20,
        title: 'Datei-I/O (`fopen`/`fgets`/`fclose`) & `qsort`-Comparator (GÜ 12)',
        severity: 'hoch',
        chapter: 'Globalübung 12 · Standardbibliothek `<stdio.h>` & `<stdlib.h>`',
        moduleId: 'm2',
        summary:
          'In der Abschluss-Globalübung werden Dateizugriffe und die generische C-Sortierfunktion `qsort` behandelt. Typische Klausurfallen: fehlende `NULL`-Prüfung nach `fopen`, vergessenes `fclose`, sowie falsche Signatur/Casts im `qsort`-Comparator.',
        wrongCode:
          '// FALSCH: qsort-Comparator mit konkreten int*-Parametern\nint cmp(int *a, int *b) { return *a - *b; } // falsche Signatur!\n// UND: *a - *b kann bei großen negativen/positiven ints überlaufen!',
        rightCode:
          '// Datei-I/O Kurzreferenz:\nFILE *fp = fopen("daten.txt", "r");\nif (fp != NULL) {\n  char buf[128];\n  while (fgets(buf, sizeof(buf), fp) != NULL) { ... }\n  fclose(fp);\n}\n// qsort-Comparator (aufsteigend, überlaufsicher):\nint cmp(const void *a, const void *b) {\n  int x = *(const int*)a, y = *(const int*)b;\n  return (x > y) - (x < y); // <0, 0 oder >0\n}',
        rule:
          '`fopen` stets auf `NULL` prüfen und mit `fclose` schließen. Der `qsort`-Comparator hat immer die Signatur `int cmp(const void*, const void*)`, castet erst innen auf den Zieltyp und liefert `<0`, `0` oder `>0`.',
        labPreset: null
      }
    ],
    complexity: [
      {
        id: 'cx_linsearch',
        name: 'Lineare Suche',
        category: 'Suche & Rekursion',
        best: 'O(1)',
        avg: 'O(n)',
        worst: 'O(n)',
        space: 'O(1)',
        stable: '–',
        scriptRef: 'Kap. 6.4 · S. 180–181',
        note: 'Funktioniert auch auf unsortierten Arrays; prüft sequenziell bis Treffer oder Ende.'
      },
      {
        id: 'cx_binsearch',
        name: 'Binäre Suche',
        category: 'Suche & Rekursion',
        best: 'O(1)',
        avg: 'O(log n)',
        worst: 'O(log n)',
        space: 'O(1)',
        stable: '–',
        scriptRef: 'Kap. 6.4 · S. 182–188',
        note: 'Setzt sortiertes Array voraus; iterativ O(1) Speicher, rekursiv O(log n) Stack.'
      },
      {
        id: 'cx_pow',
        name: 'Naives pow(b, n)',
        category: 'Suche & Rekursion',
        best: 'O(n)',
        avg: 'O(n)',
        worst: 'O(n)',
        space: 'O(1)',
        stable: '–',
        scriptRef: 'Kap. 6.3 · S. 175–176',
        note: 'Iterative Multiplikation in n Schritten (5n + 2 Elementaroperationen laut Skript).'
      },
      {
        id: 'cx_fastpow',
        name: 'Rekursives fastpow(b, n)',
        category: 'Suche & Rekursion',
        best: 'O(log n)',
        avg: 'O(log n)',
        worst: 'O(log n)',
        space: 'O(log n)',
        stable: '–',
        scriptRef: 'Kap. 6.3 · S. 177–179',
        note: 'Halbiert den Exponenten n in höchstens 2·log₂(n) Schritten; Rekursionsstack O(log n).'
      },
      {
        id: 'cx_selection',
        name: 'Selection Sort',
        category: 'Sortieren',
        best: 'O(n²)',
        avg: 'O(n²)',
        worst: 'O(n²)',
        space: 'O(1)',
        stable: 'Nein',
        scriptRef: 'Kap. 7.1 · S. 192–195',
        note: 'Immer n(n−1)/2 Vergleiche, aber nur O(n) Vertauschungen; Standardvariante instabil.'
      },
      {
        id: 'cx_insertion',
        name: 'Insertion Sort',
        category: 'Sortieren',
        best: 'O(n)',
        avg: 'O(n²)',
        worst: 'O(n²)',
        space: 'O(1)',
        stable: 'Ja',
        scriptRef: 'Kap. 7.1 · S. 196–199',
        note: 'Sehr schnell bei fast vorsortierten Daten (Best Case O(n)); in-place und stabil.'
      },
      {
        id: 'cx_bubble',
        name: 'Bubble Sort',
        category: 'Sortieren',
        best: 'O(n)',
        avg: 'O(n²)',
        worst: 'O(n²)',
        space: 'O(1)',
        stable: 'Ja',
        scriptRef: 'Kap. 7.1 · S. 200–204',
        note: 'Best Case O(n) nur mit Abbruch-Flag (ohne Flag immer O(n²)); tauscht Nachbarelemente.'
      },
      {
        id: 'cx_quicksort',
        name: 'Quicksort (Kap. 7.2)',
        category: 'Sortieren',
        best: 'O(n log n)',
        avg: 'O(n log n)',
        worst: 'O(n²)',
        space: 'O(log n)',
        stable: 'Nein',
        scriptRef: 'Kap. 7.2 · S. 205–214',
        note: 'Worst Case O(n²) bei bereits sortierter Folge & festem Pivot A[r]; Rekursionsstack bis O(n).'
      },
      {
        id: 'cx_heapsort',
        name: 'Min-Heapsort (Kap. 7.3)',
        category: 'Sortieren',
        best: 'O(n log n)',
        avg: 'O(n log n)',
        worst: 'O(n log n)',
        space: 'O(1)',
        stable: 'Nein',
        scriptRef: 'Kap. 7.3 · S. 215–226',
        note: 'Garantiert O(n log n) im Worst Case und in-place; RWTH-Skript sortiert 1-indiziert absteigend.'
      },
      {
        id: 'cx_counting',
        name: 'Counting Sort',
        category: 'Sortieren',
        best: 'O(n + m)',
        avg: 'O(n + m)',
        worst: 'O(n + m)',
        space: 'O(n + m)',
        stable: 'Ja',
        scriptRef: 'Kap. 7.3 · S. 227–228',
        note: 'Nicht vergleichsbasiert (m = Größe des Schlüsselbereichs); benötigt Hilfsarrays.'
      },
      {
        id: 'cx_radix',
        name: 'Radix Sort',
        category: 'Sortieren',
        best: 'O(k · (n + r))',
        avg: 'O(k · (n + r))',
        worst: 'O(k · (n + r))',
        space: 'O(n + r)',
        stable: 'Ja',
        scriptRef: 'Kap. 7.3 · S. 227–228',
        note: 'Sortiert stabil je Stelle (k Stellen, r Symbole je Stelle); linear bei konstantem k und r.'
      },
      {
        id: 'cx_array',
        name: 'Array (Index-Zugriff / Suche)',
        category: 'Datenstrukturen',
        best: 'O(1)',
        avg: 'O(1) / O(n)',
        worst: 'O(1) / O(n)',
        space: 'O(n)',
        stable: '–',
        scriptRef: 'Kap. 5.1 · S. 123–127',
        note: 'Direktzugriff A[i] in O(1); unsortierte Suche oder Einfügen in der Mitte kostet O(n).'
      },
      {
        id: 'cx_list',
        name: 'Verkettete Liste (Kopf-Insert / Suche)',
        category: 'Datenstrukturen',
        best: 'O(1)',
        avg: 'O(1) / O(n)',
        worst: 'O(1) / O(n)',
        space: 'O(n)',
        stable: '–',
        scriptRef: 'Kap. 8.1 · S. 229–241',
        note: 'Einfügen/Löschen an bekannter Stelle in O(1); Suchen oder Indexzugriff erfordert O(n).'
      },
      {
        id: 'cx_stack_queue',
        name: 'Stack / Queue / Ringpuffer',
        category: 'Datenstrukturen',
        best: 'O(1)',
        avg: 'O(1)',
        worst: 'O(1)',
        space: 'O(n)',
        stable: '–',
        scriptRef: 'Kap. 8.2–8.3 · S. 242–260',
        note: 'Push/Pop sowie Put/Get im Ringpuffer (Modulo-Arithmetik) laufen stets in O(1).'
      },
      {
        id: 'cx_bst',
        name: 'Binärer Suchbaum (BST)',
        category: 'Datenstrukturen',
        best: 'O(1)',
        avg: 'O(log n)',
        worst: 'O(n)',
        space: 'O(n)',
        stable: '–',
        scriptRef: 'Kap. 9.3 · S. 269–277',
        note: 'Ohne Balancierung entartet der BST bei sortierter Einfügereihenfolge zur Liste mit O(n).'
      },
      {
        id: 'cx_avl',
        name: 'AVL-Baum (Kap. 9.4)',
        category: 'Datenstrukturen',
        best: 'O(1)',
        avg: 'O(log n)',
        worst: 'O(log n)',
        space: 'O(n)',
        stable: '–',
        scriptRef: 'Kap. 9.4 · S. 354–364',
        note: 'Garantiert |bf| <= 1 durch Rotationen in O(1) je Ebene → Suchen/Einfügen stets O(log n).'
      },
      {
        id: 'cx_dijkstra',
        name: 'Dijkstra (Kürzeste Pfade)',
        category: 'Graphen',
        best: 'O(|V|²)',
        avg: 'O(|V|²)',
        worst: 'O(|V|²)',
        space: 'O(|V|)',
        stable: '–',
        scriptRef: 'Kap. 10.2 · S. 284–294',
        note: 'Skript-Variante mit linearer MinDist(GREEN)-Suche: O(|V|²); mit Min-Heap O((|V|+|E|) log |V|). Nur w(e) >= 0!'
      },
      {
        id: 'cx_dfs_bfs',
        name: 'DFS & BFS (Graphdurchlauf)',
        category: 'Graphen',
        best: 'O(|V| + |E|)',
        avg: 'O(|V| + |E|)',
        worst: 'O(|V| + |E|)',
        space: 'O(|V|)',
        stable: '–',
        scriptRef: 'Kap. 10.4 · S. 301–308',
        note: 'O(|V| + |E|) bei Adjazenzliste; bei Adjazenzmatrix O(|V|²). DFS nutzt Stack/Rekursion, BFS Queue.'
      },
      {
        id: 'cx_kruskal',
        name: 'Kruskal (Minimaler Spannbaum)',
        category: 'Graphen',
        best: 'O(|E| log |E|)',
        avg: 'O(|E| log |E|)',
        worst: 'O(|E| log |E|)',
        space: 'O(|V| + |E|)',
        stable: '–',
        scriptRef: 'Kap. 10.5 · S. 309–316',
        note: 'Sortieren aller Kanten dominiert; Greedy-Algorithmus, der für ungerichtete Graphen stets optimal ist.'
      }
    ]
  };

  root.GGI1.CHEATSHEET = CHEATSHEET;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CHEATSHEET;
  }
})(typeof window !== 'undefined' ? window : globalThis);
