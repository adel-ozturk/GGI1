(function (global) {
  'use strict';

  const BLOCKS = [
    {
      id: 'b1',
      moduleId: 'm1',
      title: 'Block 1 · C-Sprachkern & Bits',
      subtitle: 'Kap. 3 & 4.1/4.6'
    },
    {
      id: 'b2',
      moduleId: 'm2',
      title: 'Block 2 · Zeiger, Arrays & C++ OOP',
      subtitle: 'Kap. 3.3, 4.4–5.4'
    },
    {
      id: 'b3',
      moduleId: 'm3',
      title: 'Block 3 · O-Notation & Sortieren',
      subtitle: 'Kap. 6–7'
    },
    {
      id: 'b4',
      moduleId: 'm4',
      title: 'Block 4 · Listen, Bäume, Graphen & Entwurf',
      subtitle: 'Kap. 8–11 + 9.4'
    }
  ];

  const EPISODES = [
    {
      id: 'ep01',
      num: '01',
      blockId: 'b1',
      core: true,
      title: 'Zweierkomplement & Datentypen (signed vs. unsigned)',
      chapter: 'Kap. 3.1–3.2',
      duration: '~11 Min.',
      examPoints: 4,
      topicIds: ['t1_2'],
      labPreset: { lab: 'bits', preset: 'signedShift' },
      drillCategory: 'bits_control',
      videos: [
        { id: '4qH4unVtJkE', lang: 'EN', label: "Ben Eater · Two's Complement", channel: 'Ben Eater' },
        { id: 'lKTsv6iVxV4', lang: 'EN', label: "Computerphile · Two's Complement", channel: 'Computerphile' },
        { id: 'utqzSGXd4X4', lang: 'DE', label: 'simpleclub · Zweierkomplement', channel: 'Informatik - simpleclub' }
      ],
      summary: [
        'Positive Zahlen nutzen die normale Binärdarstellung (8-Bit `unsigned char`: 0 bis 255).',
        'Negative Zahlen im Zweierkomplement: alle Bits invertieren (Einerkomplement) und +1 addieren.',
        '8-Bit `signed char` deckt −128 (`1000 0000`) bis +127 (`0111 1111`) ab.',
        'Zweierpotenzen bis 128 sicher beherrschen: `128 | 64 | 32 | 16 | 8 | 4 | 2 | 1`.',
        'Ganzzahl-Division in C schneidet Nachkommastellen immer Richtung 0 ab: `-1 / 5 == 0`, `7 / 2 == 3`.'
      ],
      code:
        '// Umrechnung Beispiel: -5 in 8-Bit Zweierkomplement\n' +
        '//  +5   = 0000 0101\n' +
        '//  ~5   = 1111 1010   (alle Bits kippen)\n' +
        '//  ~5+1 = 1111 1011   (= -5)',
      trap: {
        title: 'RWTH-Klausurfalle: unsigned vs. signed & Überlauf',
        text: 'In C-Code-Aufgaben immer zuerst prüfen, ob `unsigned char` (0..255, kein Vorzeichenbit) oder `signed char` (−128..127) verwendet wird. Bei gesetztem MSB (Bit 7 = 1) ist eine `signed`-Zahl negativ.'
      },
      quiz: [
        {
          type: 'mc',
          q: 'Welchen Wertebereich hat ein 8-Bit unsigned char in C?',
          code: null,
          options: ['−128 bis +127', '0 bis 255', '0 bis 127', '−255 bis +255'],
          expected: '0 bis 255',
          expectedIndex: 1,
          acceptedFormats: [],
          placeholder: 'Option wählen',
          explain: 'Bei 8 Bit ohne Vorzeichen gibt es 2^8 = 256 Zustände: 0 (0000 0000) bis 255 (1111 1111).'
        },
        {
          type: 'text',
          q: 'Wie lautet -6 als 8-Bit Zweierkomplement? (8 Bits ohne Leerzeichen)',
          code: null,
          options: null,
          expected: '11111010',
          expectedIndex: null,
          acceptedFormats: ['1111 1010'],
          placeholder: 'Bitfolge ohne Leerzeichen',
          explain: '+6 = 00000110 -> invertieren: 11111001 -> +1 addieren: 11111010.'
        }
      ]
    },
    {
      id: 'ep02',
      num: '02',
      blockId: 'b1',
      core: true,
      title: 'Bitoperatoren (&, |, ^, ~) & Shift-Operatoren (<<, >>)',
      chapter: 'Kap. 3.4',
      duration: '~12 Min.',
      examPoints: 7,
      topicIds: ['t1_5'],
      labPreset: { lab: 'bits', preset: 'signedShift' },
      drillCategory: 'bits_control',
      videos: [
        { id: 'BGeOwlIGRGI', lang: 'EN', label: 'Bro Code · C Bitwise Operators', channel: 'Bro Code' },
        { id: 'WBim3afbYQw', lang: 'EN', label: 'Portfolio Courses · Bitwise Operators', channel: 'Portfolio Courses' },
        { id: '7iMXKEF0Tzk', lang: 'DE', label: 'Dennis Jan Vogt · Bitweise Operatoren', channel: 'Dennis Jan Vogt' }
      ],
      summary: [
        '`&` (AND): ergibt 1 nur wenn beide Bits 1 sind (Maskieren / Löschen).',
        '`|` (OR): ergibt 1 sobald mindestens ein Bit 1 ist (Setzen).',
        '`^` (XOR): ergibt 1 wenn die Bits verschieden sind (Umschalten / Entschlüsseln).',
        '`~` (NOT): kippt jedes Bit (0 <-> 1).',
        '`x << k`: schiebt um `k` Stellen nach links und füllt rechts mit 0 auf (= `x * 2^k` ohne Überlauf).',
        '`x >> k`: logischer Rechtsshift bei `unsigned` füllt links mit 0 auf; arithmetischer Rechtsshift bei negativem `signed` zieht das Vorzeichenbit 1 links nach.'
      ],
      code:
        'unsigned char x = 243, y = 59, z = 109, q = 177;\n' +
        'unsigned char u = x & y;   // 1111 0011 & 0011 1011 = 0011 0011 (51)\n' +
        'unsigned char v = u | z;   // 0011 0011 | 0110 1101 = 0111 1111 (127)\n' +
        'unsigned char w = v ^ q;   // 0111 1111 ^ 1011 0001 = 1100 1110 (206)',
      trap: {
        title: 'RWTH-Klausurfalle: Immer in 4er-Nibbles rechnen',
        text: 'Verwechsle niemals `&` (bitweises UND) mit `&&` (logisches UND). Schreibe 8-Bit-Zahlen sauber als zwei 4-Bit-Blöcke untereinander (etwa `1000 1111` für 143), um Shift-Fehler zu vermeiden.'
      },
      quiz: [
        {
          type: 'number',
          q: 'Probeklausur-Aufgabe: Welchen Dezimalwert ergibt ((243 & 59) | 109) ^ 177 für unsigned char?',
          code: 'unsigned char res = ((243 & 59) | 109) ^ 177;',
          options: null,
          expected: '206',
          expectedIndex: null,
          acceptedFormats: [],
          placeholder: 'Ganze Zahl eingeben',
          explain: '243 & 59 = 51 (0011 0011); 51 | 109 = 127 (0111 1111); 127 ^ 177 = 206 (1100 1110).'
        },
        {
          type: 'number',
          q: 'Die 8-Bit unsigned char Zahl 143 wird logisch um 3 Bit nach rechts geschoben (143 >> 3). Wie lautet der Dezimalwert?',
          code: 'unsigned char x = 143;\nunsigned char y = x >> 3;',
          options: null,
          expected: '17',
          expectedIndex: null,
          acceptedFormats: [],
          placeholder: 'Ganze Zahl eingeben',
          explain: '143 = 1000 1111. Um 3 Bit nach rechts (links mit 0 auffüllen): 0001 0001 = 16 + 1 = 17.'
        }
      ]
    },
    {
      id: 'ep03',
      num: '03',
      blockId: 'b1',
      core: true,
      title: 'C-Präprozessor & #define-Makro-Fallen',
      chapter: 'Kap. 4.6',
      duration: '~8 Min.',
      examPoints: 2,
      topicIds: ['t2_3'],
      labPreset: null,
      drillCategory: 'bits_control',
      videos: [
        { id: 'w3iXBUbq4NY', lang: 'EN', label: 'Jacob Sorber · Preprocessor Macros', channel: 'Jacob Sorber' }
      ],
      summary: [
        'Der Präprozessor läuft vor dem Compiler und führt reine Textersetzung aus — er wertet keine Ausdrücke aus.',
        'Fehlende Klammern um Parameter `(x)` oder den Gesamtausdruck verändern die Operatorbindung bei Punkt-vor-Strich.',
        'Ans Ende einer `#define`-Zeile gehört kein Semikolon, da es sonst mit eingesetzt wird.',
        'In C binden `*` und `/` stärker als `+` und `-`; bei gleicher Priorität wird von links nach rechts ausgewertet.'
      ],
      code:
        '#define DEF(x) x/5*x\n' +
        'printf("%d", DEF((3)+(-1)));\n' +
        '// Textersetzung (NICHT erst 3-1=2 rechnen!):\n' +
        '// (3)+(-1)/5*(3)+(-1)\n' +
        '// = 3 + ((-1)/5)*3 + (-1)\n' +
        '// = 3 + 0*3 - 1 = 2',
      trap: {
        title: 'RWTH-Klausurfalle: Immer zuerst wörtlich einsetzen',
        text: 'Rechne das Argument im Makro-Aufruf niemals vorab aus. Ersetze jedes `x` buchstabengetreu durch den übergebenen Text und werte erst danach nach C-Rangfolge und Ganzzahl-Division aus.'
      },
      quiz: [
        {
          type: 'number',
          q: 'Was gibt printf("%d", DEF((3)+(-1))); bei dem folgenden Makro aus?',
          code: '#define DEF(x) x/5*x\nprintf("%d", DEF((3)+(-1)));',
          options: null,
          expected: '2',
          expectedIndex: null,
          acceptedFormats: [],
          placeholder: 'Ganze Zahl eingeben',
          explain: 'Textersetzung: (3)+(-1)/5*(3)+(-1) = 3 + (0 * 3) + (-1) = 2, da die Integer-Division -1 / 5 = 0 ergibt.'
        },
        {
          type: 'mc',
          q: 'Welchen Wert liefert SQ(2+3) mit #define SQ(x) x*x?',
          code: '#define SQ(x) x*x\nint r = SQ(2+3);',
          options: ['25', '11', '12', 'Kompilierfehler'],
          expected: '11',
          expectedIndex: 1,
          acceptedFormats: [],
          placeholder: 'Option wählen',
          explain: 'Textersetzung: 2+3*2+3 = 2 + 6 + 3 = 11.'
        }
      ]
    },
    {
      id: 'ep04',
      num: '04',
      blockId: 'b1',
      core: true,
      title: 'Kontrollstrukturen, Schleifen & Call-Stack / Call-by-Reference',
      chapter: 'Kap. 3.5 & 4.1',
      duration: '~14 Min.',
      examPoints: 3,
      topicIds: ['t1_6', 't1_7', 't2_1'],
      labPreset: null,
      drillCategory: 'code_output',
      videos: [
        { id: 'LW8Rfh6TzGg', lang: 'EN', label: 'mycodeschool · Call by Reference', channel: 'mycodeschool' }
      ],
      summary: [
        'Call-Stack (LIFO): Jeder Funktionsaufruf legt einen neuen Stack-Frame oben auf; bei `return` wird er wieder abgebaut.',
        'Call-by-Value übergibt eine Kopie — Änderungen in der Funktion berühren das Original nicht.',
        'Call-by-Reference (C: Zeiger, C++: `&`) arbeitet auf der Adresse des Originals und ändert es direkt.',
        'Short-Circuit: Bei `a && b` wird `b` übersprungen, wenn `a` falsch (0) ist; bei `a || b`, wenn `a` wahr (!= 0) ist.',
        'Ohne `break;` fällt ein `switch`-Block in die folgenden `case`-Zweige durch (Fallthrough).'
      ],
      code:
        'int ar[] = {1,1,1, 2,2,2, 3,3,3, 4};\n' +
        'int sum = 7;\n' +
        'for (int i = 0; i < 3; i++) {\n' +
        '  while (ar[i] == ar[i + 1]) ++i;\n' +
        '  sum += i;\n' +
        '}\n' +
        '// Nach Durchlauf 1: ar[0..2]==1 -> i=2, sum=9, dann i++ -> i=3 (Ende)',
      trap: {
        title: 'RWTH-Klausurfalle: Innere Schleife verändert äußere Laufvariable',
        text: 'Achte genau darauf, ob eine innere `while`-Schleife dieselbe Variable `i` hochzählt wie die äußere `for`-Schleife — und vergiss am Ende des Durchlaufs das `i++` im `for`-Kopf nicht.'
      },
      quiz: [
        {
          type: 'number',
          q: 'Welchen Wert hat sum am Ende des folgenden verschachtelten Schleifen-Codes?',
          code:
            'int ar[] = {1,1,1, 2,2,2, 3,3,3, 4};\n' +
            'int sum = 7;\n' +
            'for (int i = 0; i < 3; i++) {\n' +
            '  while (ar[i] == ar[i + 1]) ++i;\n' +
            '  sum += i;\n' +
            '}',
          options: null,
          expected: '9',
          expectedIndex: null,
          acceptedFormats: [],
          placeholder: 'Ganze Zahl eingeben',
          explain: 'i=0: ar[0]==ar[1] -> i=1; ar[1]==ar[2] -> i=2; ar[2]!=ar[3] Stop. sum = 7 + 2 = 9. for-Inkrement setzt i = 3, Bedingung i < 3 ist falsch -> Ende mit sum = 9.'
        },
        {
          type: 'mc',
          q: 'Ein Programm ruft main() -> A() -> B() auf, B kehrt zurück, dann ruft A() -> C() auf. Wie entwickelt sich der Call-Stack?',
          code: null,
          options: [
            'main | main,A | main,A,B | main,A | main,A,C',
            'main | main,A | main,B | main,C',
            'main | A | B | A | C',
            'main,A,B,C'
          ],
          expected: 'main | main,A | main,A,B | main,A | main,A,C',
          expectedIndex: 0,
          acceptedFormats: [],
          placeholder: 'Option wählen',
          explain: 'Der Call-Stack arbeitet nach LIFO: erst wächst er bis [main, A, B], nach return aus B bleibt [main, A], danach wird C aufgelegt zu [main, A, C].'
        }
      ]
    },
    {
      id: 'ep05',
      num: '05',
      blockId: 'b2',
      core: true,
      title: 'Zeiger (Pointer) in C — Adressen & und Dereferenzierung *',
      chapter: 'Kap. 3.3',
      duration: '~12 Min.',
      examPoints: 6,
      topicIds: ['t1_3'],
      labPreset: null,
      drillCategory: 'pointers_memory',
      videos: [
        { id: 'v6c_LhLyMdo', lang: 'EN', label: 'EzEd · Intro to Pointers', channel: 'EzEd Channel' },
        { id: 'yk99Re_nK7I', lang: 'DE', label: 'Studyflix · Pointer in C', channel: 'Studyflix' },
        { id: 'e2oUCDel0ZE', lang: 'DE', label: 'The Morpheus · Pointer', channel: 'The Morpheus Tutorials' }
      ],
      summary: [
        'Ein Pointer speichert eine Speicheradresse und keinen direkten Datenwert.',
        '`&x` liefert die Adresse von `x` (Adressoperator).',
        '`*p` liest oder schreibt den Wert an der Adresse, die in `p` gespeichert ist (Dereferenzierung).',
        '`NULL` (C) bzw. `nullptr` (C++) markiert einen leeren Zeiger — Dereferenzieren führt zum Absturz.',
        'Deklarationsfalle: `int* p, q;` macht nur `p` zum Zeiger, `q` ist ein normaler `int`. Korrekt für zwei Zeiger: `int *p, *q;`.'
      ],
      code:
        'int x = 10;\n' +
        'int *p = &x;\n' +
        '*p = 25;       // ändert x auf 25\n' +
        '// ++*p erhöht den WERT an der Adresse p\n' +
        '// *p++ liefert erst *p, schiebt dann den ZEIGER p weiter',
      trap: {
        title: 'RWTH-Klausurfalle: ++*p vs. *p++',
        text: '`++*p` (oder `(*p)++`) erhöht den Wert an der Zieladresse. `*p++` dagegen liest zuerst `*p` und verschiebt anschließend den Zeiger `p` selbst auf das nächste Array-Element.'
      },
      quiz: [
        {
          type: 'mc',
          q: 'Welchen Datentyp hat q in der Zeile `int* p, q;`?',
          code: 'int* p, q;',
          options: ['int* (Pointer auf int)', 'int (normale Ganzzahl)', 'void*', 'Kompilierfehler'],
          expected: 'int (normale Ganzzahl)',
          expectedIndex: 1,
          acceptedFormats: [],
          placeholder: 'Option wählen',
          explain: 'In C/C++ bindet der Stern `*` an den Variablennamen, nicht an den Basistyp. Nur p ist ein `int*`, q ist ein einfacher `int`.'
        },
        {
          type: 'number',
          q: 'Welcher Wert wird durch printf ausgegeben?',
          code: 'int a = 4;\nint *p = &a;\n(*p)++;\nprintf("%d", a);',
          options: null,
          expected: '5',
          expectedIndex: null,
          acceptedFormats: [],
          placeholder: 'Ganze Zahl eingeben',
          explain: 'p zeigt auf a. `(*p)++` erhöht den Wert an der Adresse von a von 4 auf 5.'
        }
      ]
    },
    {
      id: 'ep06',
      num: '06',
      blockId: 'b2',
      core: true,
      title: "Pointer-Arithmetik, Arrays & C-Strings ('\\0')",
      chapter: 'Kap. 5.1',
      duration: '~15 Min.',
      examPoints: 8,
      topicIds: ['t2_4', 't1_3'],
      labPreset: null,
      drillCategory: 'c_coding',
      videos: [
        { id: 'ocOFKb6V6XE', lang: 'EN', label: 'HuwsTube · Pointer Arithmetic', channel: 'HuwsTube' }
      ],
      summary: [
        'Ein Array-Name `ar` zerfällt in Ausdrücken zu einem Zeiger auf das erste Element: `ar == &ar[0]`.',
        'Pointer-Arithmetik skaliert automatisch: `p + 1` springt um `sizeof(*p)` Bytes weiter (bei `int*` um 4 Bytes).',
        '`ar[i]` ist in C exakt gleichbedeutend mit `*(ar + i)`.',
        "C-Strings enden immer mit dem Nullterminator `'\\0'` (ASCII 0); für N Zeichen braucht das Array mindestens N + 1 Plätze.",
        'In C++ kopiert `for (auto elm : arr)` jedes Element; erst `auto& elm` ändert das Original.'
      ],
      code:
        'int ar[] = {0, 1, 2, 3, 4, 5};\n' +
        'int *ptr = &ar[5];\n' +
        'while (*ptr) {\n' +
        '  ++*ptr;   // erhöht den Wert im Array\n' +
        '  ptr--;    // geht ein int nach links\n' +
        '}',
      trap: {
        title: 'RWTH-Klausurfalle: Nullterminator vergessen',
        text: "Bei C-String- und Codescape-Aufgaben (z. B. XOR-Entschlüsselung) am Zielstring unbedingt `pw_de[i] = '\\0';` setzen, sonst liest `printf(\"%s\")` über das String-Ende hinaus."
      },
      quiz: [
        {
          type: 'text',
          q: 'Alle 6 Array-Elemente von ar[0] bis ar[5] werden nach der while-Schleife ohne Leerzeichen ausgegeben. Wie lautet die Ausgabe?',
          code:
            'int ar[] = {0, 1, 2, 3, 4, 5};\n' +
            'int *ptr = &ar[5];\n' +
            'while (*ptr) {\n' +
            '  ++*ptr;\n' +
            '  ptr--;\n' +
            '}\n' +
            'for (int i = 0; i < 6; i++) printf("%d", ar[i]);',
          options: null,
          expected: '023456',
          expectedIndex: null,
          acceptedFormats: ['0 2 3 4 5 6'],
          placeholder: 'Zeichenfolge ohne Leerzeichen',
          explain: 'ar[5..1] werden um 1 erhöht (6, 5, 4, 3, 2). Bei ar[0] == 0 bricht `while (*ptr)` ab -> 023456.'
        },
        {
          type: 'number',
          q: 'Welchen Wert gibt printf("%d", i); am Ende des folgenden Snippets aus?',
          code:
            'int ar[] = {0,1,2,3,4,5,6,7,8,9,10};\n' +
            'int *p1 = ar, *p2 = &ar[6], i;\n' +
            'for (i = 0; *p1 < *p2; p1++, p2--, i++);\n' +
            'printf("%d", i);',
          options: null,
          expected: '3',
          expectedIndex: null,
          acceptedFormats: [],
          placeholder: 'Ganze Zahl eingeben',
          explain: 'i=0: 0 < 6 (wahr) -> i=1: 1 < 5 (wahr) -> i=2: 2 < 4 (wahr) -> i=3: 3 < 3 (falsch). Schleife endet mit i = 3.'
        }
      ]
    },
    {
      id: 'ep07',
      num: '07',
      blockId: 'b2',
      core: true,
      title: 'Stack vs. Heap, dynamischer Speicher & Struct-Zeiger (->)',
      chapter: 'Kap. 3.3 & 5.2',
      duration: '~16 Min.',
      examPoints: 4,
      topicIds: ['t1_3', 't2_5'],
      labPreset: null,
      drillCategory: 'pointers_memory',
      videos: [
        { id: '_8-ht2AKyH4', lang: 'EN', label: 'mycodeschool · Stack vs. Heap', channel: 'mycodeschool' },
        { id: 'IgqKL9Nr63A', lang: 'EN', label: 'Logic Lambda · Pointers to Structs', channel: 'Logic Lambda' }
      ],
      summary: [
        'Stack: speichert lokale Variablen und Funktionsaufrufe; wird beim Verlassen des Blocks automatisch freigegeben.',
        'Heap: dynamischer Speicher über `malloc`/`free` (C) bzw. `new`/`delete` (C++); lebt bis zur expliziten Freigabe.',
        'Static/Global: globale und `static`-Variablen bleiben über die gesamte Programmlaufzeit erhalten.',
        'Bei Struct-Zeigern ist der Pfeiloperator `p->feld` die Kurzform für `(*p).feld`.',
        'Vergessenes `free`/`delete` verursacht ein Memory Leak; Zugriff nach `free` erzeugt einen Dangling Pointer.'
      ],
      code:
        'struct node {\n' +
        '  int val;\n' +
        '  struct node *next;\n' +
        '};\n' +
        '// Zugriff über Zeiger p:\n' +
        'p->val = 42;       // identisch mit (*p).val = 42;\n' +
        'p->next = NULL;',
      trap: {
        title: 'RWTH-Klausurfalle: Speicher-Heap != Heapsort-Baum',
        text: 'Unterscheide sauber zwischen dem Heap-Speicherbereich (dynamischer RAM für `malloc`/`new`) und der Baum-Datenstruktur Min-Heap aus Heapsort.'
      },
      quiz: [
        {
          type: 'mc',
          q: 'Welche Schreibweise ist äquivalent zu `p->next`, wenn `p` ein Struct-Zeiger ist?',
          code: null,
          options: ['*p.next', '(*p).next', '&p.next', 'p.*next'],
          expected: '(*p).next',
          expectedIndex: 1,
          acceptedFormats: [],
          placeholder: 'Option wählen',
          explain: 'Der Punkt-Operator bindet stärker als `*`. Deshalb muss `(*p)` geklammert werden: `(*p).next` entspricht `p->next`.'
        },
        {
          type: 'mc',
          q: 'Wo liegen lokale Variablen einer C-Funktion ohne `static`-Schlüsselwort?',
          code: null,
          options: ['Im Heap', 'Im Static-/Datensegment', 'Auf dem Stack (Stack-Frame)', 'Im Text-/Codesegment'],
          expected: 'Auf dem Stack (Stack-Frame)',
          expectedIndex: 2,
          acceptedFormats: [],
          placeholder: 'Option wählen',
          explain: 'Lokale automatische Variablen werden im Stack-Frame der Funktion angelegt und beim `return` automatisch abgebaut.'
        }
      ]
    },
    {
      id: 'ep08',
      num: '08',
      blockId: 'b2',
      core: false,
      title: 'C++ Smart Pointer: unique_ptr, shared_ptr & weak_ptr',
      chapter: 'Kap. 3.3',
      duration: '~13 Min.',
      examPoints: 3,
      topicIds: ['t1_4'],
      labPreset: null,
      drillCategory: 'pointers_memory',
      videos: [
        { id: 'UOB7-B2MfwA', lang: 'EN', label: 'The Cherno · Smart Pointers', channel: 'The Cherno' },
        { id: 'e2LMAgoqY_k', lang: 'EN', label: 'CodeBeauty · Smart Pointers', channel: 'CodeBeauty' },
        { id: '3ifir0th_64', lang: 'DE', label: 'Brotcrunsher · unique_ptr', channel: 'Brotcrunsher' }
      ],
      summary: [
        'Smart Pointer aus `<memory>` geben dynamischen Speicher beim Scope-Ende automatisch nach dem RAII-Prinzip frei.',
        '`std::unique_ptr<T>`: exklusiver Besitz — nicht kopierbar, nur verschiebbar per `std::move(p)` (danach ist `p == nullptr`).',
        '`std::shared_ptr<T>`: geteilter Besitz mit Referenzzähler (`use_count()`). Das Objekt wird erst bei Zähler 0 gelöscht.',
        '`std::weak_ptr<T>`: nicht-besitzender Beobachter — erhöht `use_count()` nicht und bricht zyklische Referenzen auf.'
      ],
      code:
        'auto p1 = std::make_shared<int>(42); // use_count == 1\n' +
        'auto p2 = p1;                        // use_count == 2\n' +
        'std::weak_ptr<int> w = p1;           // use_count bleibt 2',
      trap: {
        title: 'RWTH-Klausurfalle: unique_ptr darf nicht kopiert werden',
        text: '`auto b = a;` bei einem `std::unique_ptr` erzeugt einen Compilerfehler. Nur `auto b = std::move(a);` überträgt den Besitz, wonach `a` nicht mehr dereferenziert werden darf.'
      },
      quiz: [
        {
          type: 'mc',
          q: 'Was passiert mit `p1.use_count()`, wenn man einen `std::weak_ptr` auf `p1` erstellt?',
          code: null,
          options: ['Es steigt um 1', 'Es bleibt gleich', 'Es sinkt auf 0', 'Kompilierfehler'],
          expected: 'Es bleibt gleich',
          expectedIndex: 1,
          acceptedFormats: [],
          placeholder: 'Option wählen',
          explain: 'Ein `weak_ptr` hält keinen starken Besitz und verändert `use_count()` nicht — genau dadurch verhindert er zyklische Speicherlecks.'
        }
      ]
    },
    {
      id: 'ep09',
      num: '09',
      blockId: 'b2',
      core: false,
      title: 'C++ Lambda-Funktionen ([=], [&]) & Templates',
      chapter: 'Kap. 4.4–4.5',
      duration: '~10 Min.',
      examPoints: 2,
      topicIds: ['t2_2', 't2_3'],
      labPreset: null,
      drillCategory: 'code_output',
      videos: [
        { id: 'l0BgadhkUL8', lang: 'EN', label: 'Code for yourself · C++ Lambdas', channel: 'Code for yourself' },
        { id: 'mFN8QFxK250', lang: 'DE', label: "Bytes'n'Objects · Lambdas", channel: "Bytes'n'Objects" }
      ],
      summary: [
        'Aufbau eines C++-Lambdas: `[capture](parameter) { body }`.',
        'Wert-Capture (`[x]` / `[=]`) kopiert den Variablenwert zum Definitionszeitpunkt des Lambdas.',
        'Referenz-Capture (`[&x]` / `[&]`) verweist auf die echte Variable und sieht spätere Änderungen beim Aufruf.',
        'Templates (`template<typename T>`) realisieren parametrische Polymorphie zur Compile-Zeit.'
      ],
      code:
        'int x = 10;\n' +
        'auto byVal = [x]() { return x; };   // speichert 10\n' +
        'auto byRef = [&x]() { return x; };  // verweist auf x\n' +
        'x = 20;\n' +
        '// byVal() == 10, byRef() == 20',
      trap: {
        title: 'RWTH-Klausurfalle: Zeitpunkt der Kopie bei Wert-Capture',
        text: 'Bei `[x]` oder `[=]` zählt stets der Wert zum Zeitpunkt der Lambda-Definition — nicht der geänderte Wert beim späteren Aufruf.'
      },
      quiz: [
        {
          type: 'number',
          q: 'Welche Zahl gibt das folgende C++-Fragment aus?',
          code:
            'int a = 3;\n' +
            'auto f = [a](int b) { return a + b; };\n' +
            'a = 10;\n' +
            'printf("%d", f(2));',
          options: null,
          expected: '5',
          expectedIndex: null,
          acceptedFormats: [],
          placeholder: 'Ganze Zahl eingeben',
          explain: 'a wird per Wert `[a]` eingefangen (Kopie mit Wert 3). Späteres `a = 10` ändert die Kopie nicht -> `f(2) = 3 + 2 = 5`.'
        }
      ]
    },
    {
      id: 'ep10',
      num: '10',
      blockId: 'b2',
      core: false,
      title: 'C++ Klassen, Vererbung, virtual & Polymorphie',
      chapter: 'Kap. 5.4',
      duration: '~14 Min.',
      examPoints: 3,
      topicIds: ['t2_6', 't2_7'],
      labPreset: null,
      drillCategory: 'code_output',
      videos: [
        { id: 'iZ3yOvwmMgk', lang: 'EN', label: 'Learn with Karl · Virtual Functions', channel: 'Learn with Karl' },
        { id: 'BuWehV6sD1c', lang: 'EN', label: 'Mike Shah · Dynamic Dispatch', channel: 'Mike Shah' },
        { id: '9dOQdmpPJfs', lang: 'DE', label: 'Pilzschaf · Polymorphismus', channel: 'Pilzschaf' }
      ],
      summary: [
        'Ohne `virtual` gilt statische Bindung: entscheidend ist der statische Typ des Zeigers bzw. der Referenz.',
        'Mit `virtual` gilt dynamische Bindung über die vtable: entscheidend ist der tatsächliche Objekttyp zur Laufzeit.',
        '`override` prüft zur Compile-Zeit, ob wirklich eine virtuelle Methode der Basisklasse überschrieben wird.',
        'Eine abstrakte Klasse enthält mindestens eine rein virtuelle Methode (`virtual void f() = 0;`) und kann nicht direkt instanziiert werden.'
      ],
      code:
        'struct Base { virtual void f() { puts("B"); } };\n' +
        'struct Sub : Base { void f() override { puts("S"); } };\n' +
        'Base* p = new Sub();\n' +
        'p->f();  // mit virtual: "S", ohne virtual: "B"',
      trap: {
        title: 'RWTH-Klausurfalle: Fehlendes virtual ruft die Basisklasse',
        text: 'Steht in der Aufgabe `Base* p = new Sub(); p->f();`, prüfe sofort, ob `f()` in `Base` mit `virtual` deklariert ist. Fehlt `virtual`, wird `Base::f()` aufgerufen.'
      },
      quiz: [
        {
          type: 'mc',
          q: 'Welche Methode wird bei `Base* p = new Sub(); p->f();` aufgerufen, wenn `f()` in `Base` NICHT `virtual` ist?',
          code: null,
          options: ['Sub::f()', 'Base::f()', 'Kompilierfehler', 'Laufzeitfehler'],
          expected: 'Base::f()',
          expectedIndex: 1,
          acceptedFormats: [],
          placeholder: 'Option wählen',
          explain: 'Ohne `virtual` greift statische Bindung über den Zeigertyp `Base*`, sodass `Base::f()` ausgeführt wird.'
        }
      ]
    },
    {
      id: 'ep11',
      num: '11',
      blockId: 'b3',
      core: true,
      title: 'O-Notation & Landau-Symbole (Definition & Beweis mit c, n₀)',
      chapter: 'Kap. 6.1–6.2',
      duration: '~15 Min.',
      examPoints: 5,
      topicIds: ['t3_1'],
      labPreset: null,
      drillCategory: 'complexity',
      videos: [
        { id: 'A03oI0znAoc', lang: 'EN', label: 'Abdul Bari · Asymptotic Notations', channel: 'Abdul Bari' },
        { id: 'BgLTDT03QtU', lang: 'EN', label: 'NeetCode · Big-O Notation', channel: 'NeetCode' },
        { id: 'Y5-Ik85eT68', lang: 'DE', label: 'Mathekrieger · Landau-Symbole', channel: 'Mathekrieger' }
      ],
      summary: [
        'Definition: f(n) ∈ O(g(n)) genau dann, wenn es c > 0 und n₀ gibt, sodass f(n) <= c * g(n) für alle n >= n₀ gilt.',
        'Wachstumsordnung: `O(1) < O(log n) < O(n) < O(n log n) < O(n^2) < O(n^3) < O(2^n) < O(n!)`.',
        'Konstante Faktoren und langsamere Terme entfallen: `5n^2 + 100n + 7 ∈ O(n^2)`.',
        'Rechenregeln: `O(f) + O(g) = O(max(f, g))` (Summenregel) und `O(f) * O(g) = O(f * g)` (Produktregel).'
      ],
      code:
        '// Beweis-Schema für 3n² + 4n ∈ O(n²):\n' +
        '// Für alle n >= 1 gilt: 4n <= 4n²\n' +
        '// => 3n² + 4n <= 3n² + 4n² = 7n²\n' +
        '// Wähle c = 7, n₀ = 1',
      trap: {
        title: 'RWTH-Klausurfalle: Engste obere Schranke angeben',
        text: 'Formal stimmt zwar `n ∈ O(n^2)`, in der Klausur ist aber fast immer die möglichst kleine (engste) obere Schranke gefragt — also `O(n)`.'
      },
      quiz: [
        {
          type: 'mc',
          q: 'Welche Klasse wächst für große n am langsamsten?',
          code: null,
          options: ['O(n)', 'O(n log n)', 'O(log n)', 'O(n²)'],
          expected: 'O(log n)',
          expectedIndex: 2,
          acceptedFormats: [],
          placeholder: 'Option wählen',
          explain: 'Die Standardordnung lautet O(1) < O(log n) < O(n) < O(n log n) < O(n²).'
        },
        {
          type: 'mc',
          q: 'Welche Wahl von (c, n₀) beweist 2n + 5 ∈ O(n)?',
          code: null,
          options: ['c = 1, n₀ = 1', 'c = 3, n₀ = 5', 'c = 2, n₀ = 1', 'c = 0, n₀ = 5'],
          expected: 'c = 3, n₀ = 5',
          expectedIndex: 1,
          acceptedFormats: [],
          placeholder: 'Option wählen',
          explain: 'Für alle n >= 5 gilt 5 <= n, also 2n + 5 <= 2n + n = 3n. Damit erfüllt c = 3, n₀ = 5 die Definition.'
        }
      ]
    },
    {
      id: 'ep12',
      num: '12',
      blockId: 'b3',
      core: true,
      title: 'Laufzeiten von Schleifen & Code-Snippets bestimmen',
      chapter: 'Kap. 6.1–6.2',
      duration: '~8 Min.',
      examPoints: 3,
      topicIds: ['t3_1'],
      labPreset: null,
      drillCategory: 'complexity',
      videos: [
        { id: 'XMUe3zFhM5c', lang: 'EN', label: 'Bro Code · Big O in 6 Min', channel: 'Bro Code' },
        { id: 'U0RXz0llOpY', lang: 'DE', label: 'Laufzeiten bestimmen', channel: 'Algorithmen und Datenstrukturen' }
      ],
      summary: [
        'Dreiecksschleife `for(i=0; i<n; i++) for(j=i+1; j<n; j++)` führt n*(n-1)/2 Schritte aus -> `O(n^2)`.',
        'Verdoppeln oder Halbieren der Laufvariable (`m *= 2` bzw. `n /= 2`) ergibt `O(log n)`.',
        'Basis-Falle: `while (m < N^N) { m = m * N; }` läuft exakt N-mal, weil log_N(N^N) = N.',
        '`maxProduct` (Doppelschleife) braucht `O(n^2)`; `maxProductOpt` (ein Durchlauf mit max1, max2, min1, min2) läuft in `O(n)`.'
      ],
      code:
        'int limit = power(N, N);     // N^N\n' +
        'int m = 1;\n' +
        'while (m < limit) {          // läuft N-mal: 1, N, N², ..., N^(N-1)\n' +
        '  for (int i = 0; i < N; i++) res += i;  // läuft N-mal\n' +
        '  m = m * N;\n' +
        '}\n' +
        '// Gesamt für while + for: N * N = O(N²)',
      trap: {
        title: 'RWTH-Klausurfalle: log_N(N^N) = N',
        text: 'Bei `m *= N` bis `N^N` nicht vorschnell `O(log N)` ankreuzen: Die Potenz `N^N` hebt den Logarithmus zur Basis `N` auf, sodass die äußere Schleife genau `N`-mal läuft.'
      },
      quiz: [
        {
          type: 'mc',
          q: 'Welche engste obere Schranke gilt für die verschachtelte while- und for-Schleife?',
          code:
            'int limit = power(N, N);\n' +
            'int m = 1;\n' +
            'while (m < limit) {\n' +
            '  for (int i = 0; i < N; i++) res += i;\n' +
            '  m = m * N;\n' +
            '}',
          options: ['O(N)', 'O(N log N)', 'O(N²)', 'O(N^N)'],
          expected: 'O(N²)',
          expectedIndex: 2,
          acceptedFormats: [],
          placeholder: 'Option wählen',
          explain: 'm nimmt die Werte N^0, N^1, ..., N^(N-1) an -> N Durchläufe der while-Schleife. Darin läuft for je N-mal -> O(N²).'
        },
        {
          type: 'mc',
          q: 'Welche Laufzeit hat maxProductOpt (bestimmt max1, max2, min1, min2 in einer Schleife)?',
          code: null,
          options: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'],
          expected: 'O(n)',
          expectedIndex: 2,
          acceptedFormats: [],
          placeholder: 'Option wählen',
          explain: 'Ein einziger linearer Durchlauf über alle n Elemente des Arrays ergibt O(n).'
        }
      ]
    },
    {
      id: 'ep13',
      num: '13',
      blockId: 'b3',
      core: false,
      title: 'Binäre Suche & fastpow (Binäre Exponentiation O(log n))',
      chapter: 'Kap. 6.3–6.4',
      duration: '~12 Min.',
      examPoints: 2,
      topicIds: ['t3_2', 't3_3'],
      labPreset: null,
      drillCategory: 'binsearch_fastpow',
      videos: [
        { id: 'lYKB1S9sLTQ', lang: 'EN', label: 'Brodmann38 · Fast Power', channel: 'Brodmann38' },
        { id: 'lot4gypa8Es', lang: 'EN', label: 'Neso Academy · Binary Search', channel: 'Neso Academy' }
      ],
      summary: [
        'Binäre Suche setzt ein sortiertes Array voraus und halbiert den Suchbereich in jedem Schritt -> `O(log n)`.',
        'Schleifenbedingung nach Skript: `while (r >= l)` mit ganzzahliger Mitte `k = (l + r) / 2`.',
        'Naives Potenzieren braucht `O(n)`; `fastpow(b, n)` quadriert rekursiv und halbiert `n` -> `O(log n)`.',
        'Rekursionsregeln: `n == 0 -> 1`; gerade `n -> sqr(fastpow(b, n / 2))`; ungerade `n -> b * fastpow(b, n - 1)`.'
      ],
      code:
        'int fastpow(int b, int n) {\n' +
        '  if (n == 0) return 1;\n' +
        '  if (n % 2 == 0) { int t = fastpow(b, n / 2); return t * t; }\n' +
        '  return b * fastpow(b, n - 1);\n' +
        '}',
      trap: {
        title: 'RWTH-Klausurfalle: Vorbedingung sortiert & abgerundete Mitte',
        text: 'Bei Binärer Suche wird `k = (l + r) / 2` stets abgerundet. Auf einem unsortierten Feld liefert Binäre Suche falsche Ergebnisse.'
      },
      quiz: [
        {
          type: 'mc',
          q: 'Welche Worst-Case-Laufzeit besitzt die rekursive Funktion fastpow(b, n)?',
          code: null,
          options: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'],
          expected: 'O(log n)',
          expectedIndex: 1,
          acceptedFormats: [],
          placeholder: 'Option wählen',
          explain: 'In spätestens zwei rekursiven Schritten wird der Exponent n mindestens halbiert -> O(log n).'
        }
      ]
    },
    {
      id: 'ep14',
      num: '14',
      blockId: 'b3',
      core: true,
      title: 'Insertion Sort & Quicksort (RWTH Kap. 7.2 Hoare/Sedgewick)',
      chapter: 'Kap. 7.1–7.2',
      duration: '~17 Min.',
      examPoints: 6,
      topicIds: ['t3_4', 't3_5'],
      labPreset: { lab: 'quicksort', preset: 'quicksortOpenForum' },
      drillCategory: 'quicksort',
      videos: [
        { id: '7h1s2SojIRw', lang: 'EN', label: 'Abdul Bari · QuickSort', channel: 'Abdul Bari' },
        { id: 'ka24mbzv93w', lang: 'DE', label: 'HappyCoders · Quicksort', channel: 'HappyCoders' },
        { id: 'rpbgRSAqjsc', lang: 'DE', label: 'Programmieren Starten · Insertion Sort', channel: 'Programmieren Starten' }
      ],
      summary: [
        'Insertion Sort erweitert Schritt für Schritt einen sortierten linken Bereich: Best Case `O(n)`, Worst/Avg `O(n^2)`, stabil, in-place.',
        'RWTH-Quicksort (Kap. 7.2): Pivot ist stets das rechte Element `v = A[r]`.',
        'Zeiger starten bei `i = l` und `j = r - 1`: `i` läuft rechts solange `A[i] <= v` (`i < r`); `j` läuft links solange `A[j] >= v` (`j >= l`).',
        'Bei `i < j`: tausche `A[i]` und `A[j]`. Bei `i >= j`: Abbruch und Pivot-Tausch `A[r]` mit `A[i]`. Rückgabe ist `k = i`.',
        'Rekursion immer links zuerst: `quick_sort(A, l, k - 1)` vor `quick_sort(A, k + 1, r)`.'
      ],
      code:
        '// RWTH Quicksort Partition (Kap. 7.2):\n' +
        '// Beispiel [5, 2, 8, 1, 7], l=0, r=4, Pivot v=7:\n' +
        '// i=0(5<=7)->1(2<=7)->2(8>7 STOP), j=3(1<7 STOP)\n' +
        '// i<j -> tausche 8 & 1: [5, 2, 1, 8, 7]\n' +
        '// i=2(1<=7)->3(8>7 STOP), j=3(8>=7)->2(1<7 STOP)\n' +
        '// i>=j -> tausche A[3]=8 & A[4]=7: [5, 2, 1, 7, 8]\n' +
        '// Rückgabe k = 3',
      trap: {
        title: 'KRITISCHE RWTH-Klausurfalle: Nicht Lomuto verwenden',
        text: 'Viele Online-Videos zeigen Lomuto (beide Zeiger laufen von links). In der RWTH-Klausur gilt ausschließlich Hoare/Sedgewick nach Skript Kap. 7.2 (`Pivot = A[r]`, `i` von links, `j` von `r - 1`) — sonst ergeben Folgeaufrufe andere `k`-Indizes.'
      },
      quiz: [
        {
          type: 'text',
          q: 'Insertion Sort auf [36, 31, 5, 92, 6, 85]: Wie lautet das Feld nach 4 Schritten der äußeren Schleife?',
          code: 'A = [36, 31, 5, 92, 6, 85]',
          options: null,
          expected: '5 6 31 36 92 85',
          expectedIndex: null,
          acceptedFormats: ['5, 6, 31, 36, 92, 85'],
          placeholder: 'Werte mit Komma oder Leerzeichen',
          explain: 'Start [36|31,5,92,6,85] -> 1:[31,36|5,92,6,85] -> 2:[5,31,36|92,6,85] -> 3:[5,31,36,92|6,85] -> 4:[5,6,31,36,92|85].'
        },
        {
          type: 'number',
          q: 'Quicksort (RWTH Kap. 7.2): Welchen Index k gibt partition([5, 2, 8, 1, 7], 0, 4) zurück?',
          code: 'A = [5, 2, 8, 1, 7], l = 0, r = 4',
          options: null,
          expected: '3',
          expectedIndex: null,
          acceptedFormats: [],
          placeholder: 'Ganze Zahl eingeben',
          explain: 'Pivot = 7. Tausch 8 <-> 1 ergibt [5, 2, 1, 8, 7]. Zeiger kreuzen sich bei i = 3, j = 2. Pivot-Tausch A[3] <-> A[4] liefert [5, 2, 1, 7, 8] -> k = 3.'
        }
      ]
    },
    {
      id: 'ep15',
      num: '15',
      blockId: 'b3',
      core: true,
      title: 'Min-Heap, Heap-Eigenschaft & Min-Heapsort (1-indiziert)',
      chapter: 'Kap. 7.3',
      duration: '~11 Min.',
      examPoints: 8,
      topicIds: ['t3_6', 't3_7'],
      labPreset: { lab: 'heapsort', preset: 'heapsortKgue7' },
      drillCategory: 'quicksort',
      videos: [
        { id: '2DmK_H7IdTo', lang: 'EN', label: 'Michael Sambol · Heap Sort in 4 Min', channel: 'Michael Sambol' },
        { id: 'JrXAegsSQ0w', lang: 'EN', label: "Amulya's Academy · Min/Max Heap", channel: "Amulya's Academy" },
        { id: '4gW6P5A1gxs', lang: 'EN', label: 'Keerti Purswani · Sorting Cheat Sheet', channel: 'Keerti Purswani' }
      ],
      summary: [
        '1-indiziertes Array `A[1..N]` (`A[0]` bleibt unbenutzt).',
        'Kinder von Knoten `k` liegen an `2k` (links) und `2k + 1` (rechts); Elternknoten ist `floor(k / 2)`.',
        'Min-Heap: Jeder Elternknoten ist `<=` beide Kinder (Minimum steht in `A[1]`).',
        'Max-Heap: Jeder Elternknoten ist `>=` beide Kinder (Maximum steht in `A[1]`).',
        'RWTH-Heapsort (Kap. 7.3): tauscht `A[1]` mit `A[end]`, verkürzt `end--`, und ruft `sink(1)` mit dem kleineren Kind auf -> Ergebnis absteigend sortiert in garantiert `O(n log n)`, in-place, instabil.'
      ],
      code:
        '// Min-Heap [47,71,60,79,93,89,80,81]:\n' +
        '// Schritt 1: 47<->81 -> sink(81) mit 60, dann 80 -> [60,71,80,79,93,89,81 | 47]\n' +
        '// Schritt 2: 60<->81 -> sink(81) mit 71, dann 79 -> [71,79,80,81,93,89 | 60,47]\n' +
        '// Schritt 3: 71<->89 -> sink(89) mit 79, dann 81 -> [79,81,80,89,93 | 71,60,47]',
      trap: {
        title: 'KRITISCHE RWTH-Klausurfalle: Min-Heap sortiert absteigend',
        text: 'Skript Kap. 7.3 nutzt einen 1-indizierten Min-Heap und legt das jeweilige Minimum ans Feldende — das Endergebnis ist daher absteigend sortiert. Beim Prüfen der Heap-Eigenschaft immer bei Index 1 beginnen.'
      },
      quiz: [
        {
          type: 'mc',
          q: 'Welche Heap-Eigenschaft erfüllt das 1-indizierte Feld [16, 22, 38, 38, 36, 52, 67, 58, 59, 59, 43]?',
          code: 'A[1..11] = [16, 22, 38, 38, 36, 52, 67, 58, 59, 59, 43]',
          options: ['Minimum-Heap', 'Maximum-Heap', 'Beide (Min- und Max-Heap)', 'Kein Heap'],
          expected: 'Minimum-Heap',
          expectedIndex: 0,
          acceptedFormats: [],
          placeholder: 'Option wählen',
          explain: 'Alle Eltern <= Kinder: 16 <= (22,38), 22 <= (38,36), 38 <= (52,67), 38 <= (58,59), 36 <= (59,43) -> gültiger Minimum-Heap.'
        },
        {
          type: 'text',
          q: 'Min-Heapsort (Kap. 7.3) auf dem Min-Heap [47, 71, 60, 79, 93, 89, 80, 81]: Wie lautet das Array nach dem 3. Extraktions-Schritt?',
          code: 'A[1..8] = [47, 71, 60, 79, 93, 89, 80, 81]',
          options: null,
          expected: '79 81 80 89 93 71 60 47',
          expectedIndex: null,
          acceptedFormats: ['79, 81, 80, 89, 93, 71, 60, 47'],
          placeholder: 'Werte mit Komma oder Leerzeichen',
          explain: 'Schritt 1: [60,71,80,79,93,89,81|47]. Schritt 2: [71,79,80,81,93,89|60,47]. Schritt 3: [79,81,80,89,93|71,60,47].'
        }
      ]
    },
    {
      id: 'ep16',
      num: '16',
      blockId: 'b4',
      core: true,
      title: 'Verkettete Listen, Stack (LIFO), Queue (FIFO) & Ringpuffer',
      chapter: 'Kap. 8.1–8.3',
      duration: '~14 Min.',
      examPoints: 6,
      topicIds: ['t4_1', 't4_2'],
      labPreset: { lab: 'ringbuffer', preset: 'ringOpsDefault' },
      drillCategory: 'trees_linear',
      videos: [
        { id: 'oyX30WVuEos', lang: 'EN', label: 'Jacob Sorber · Circular Queue in C', channel: 'Jacob Sorber' },
        { id: 'okr-XE8yTO8', lang: 'EN', label: 'mycodeschool · Array Queue', channel: 'mycodeschool' }
      ],
      summary: [
        'Stack (LIFO): `push` und `pop` arbeiten am selben Ende in `O(1)`.',
        'Queue (FIFO): `put` fügt hinten ein, `get` entnimmt vorne — mit Kopf- und Endzeiger beide in `O(1)`.',
        'Ringpuffer (Skript S. 259): zyklische Indizierung per Modulo `(idx + 1) % MAX`.',
        'Verkettete Liste: Einfügen und Löschen am Kopf in `O(1)`, Suchen nach einem Schlüssel in `O(n)`.'
      ],
      code:
        'put(q, 56); put(q, 90);\n' +
        'printf("%d ", get(q));           // 56\n' +
        'put(q, 89); put(q, 80); put(q, 17);\n' +
        'printf("%d ", get(q));           // 90\n' +
        'put(q, 68);\n' +
        'printf("%d ", get(q));           // 89\n' +
        'put(q, 67);\n' +
        'printf("%d %d", get(q), get(q)); // 80 17',
      trap: {
        title: 'RWTH-Klausurfalle: Ringpuffer fasst maximal MAX − 1 Elemente',
        text: 'Beim Ringpuffer nach Skript Kap. 8.3 (S. 259) bleibt ein Feld absichtlich frei, um „leer“ und „voll“ eindeutig zu trennen. Ein Array der Größe `MAX` speichert also höchstens `MAX - 1` Elemente.'
      },
      quiz: [
        {
          type: 'text',
          q: 'Welche fünf Zahlen gibt die Queue-Operationsfolge (FIFO) nacheinander aus?',
          code:
            'put(q, 56); put(q, 90);\n' +
            'printf("%d ", get(q));\n' +
            'put(q, 89); put(q, 80); put(q, 17);\n' +
            'printf("%d ", get(q));\n' +
            'put(q, 68);\n' +
            'printf("%d ", get(q));\n' +
            'put(q, 67);\n' +
            'printf("%d %d", get(q), get(q));',
          options: null,
          expected: '56 90 89 80 17',
          expectedIndex: null,
          acceptedFormats: ['56, 90, 89, 80, 17'],
          placeholder: 'Werte mit Komma oder Leerzeichen',
          explain: 'FIFO liefert stets das älteste verbliebene Element: 56, 90, 89, 80, 17 (68 und 67 bleiben in der Queue).'
        },
        {
          type: 'mc',
          q: 'Welche Laufzeit erreichen `put` und `get` bei einer verketteten Queue mit Kopf- und Endzeiger?',
          code: null,
          options: ['O(1) put, O(1) get', 'O(n) put, O(1) get', 'O(1) put, O(n) get', 'O(log n) put, O(log n) get'],
          expected: 'O(1) put, O(1) get',
          expectedIndex: 0,
          acceptedFormats: [],
          placeholder: 'Option wählen',
          explain: 'Mit direkten Zeigern auf Kopf (`get`) und Ende (`put`) arbeiten beide Operationen in konstanter Zeit O(1).'
        }
      ]
    },
    {
      id: 'ep17',
      num: '17',
      blockId: 'b4',
      core: true,
      title: 'Binäre Suchbäume (BST): Aufbau, Blätter & Pre-/In-/Postorder',
      chapter: 'Kap. 9.1–9.3',
      duration: '~10 Min.',
      examPoints: 4,
      topicIds: ['t4_3', 't4_4'],
      labPreset: { lab: 'avl', data: { keys: [34, 51, 75, 27, 0, 94, 69, 76, 42, 37], avl: false } },
      drillCategory: 'trees_linear',
      videos: [
        { id: 'gm8DUJJhmY4', lang: 'EN', label: 'mycodeschool · Tree Traversals', channel: 'mycodeschool' },
        { id: '4zVdfkpcT6U', lang: 'EN', label: 'Michael Sambol · Post-order (2 Min)', channel: 'Michael Sambol' },
        { id: '5dySuyZf9Qg', lang: 'EN', label: 'Michael Sambol · In-order (3 Min)', channel: 'Michael Sambol' }
      ],
      summary: [
        'BST-Eigenschaft: alle Schlüssel im linken Teilbaum sind kleiner, alle im rechten größer als der Knoten.',
        'Ein Blatt ist ein Knoten ohne Kinder (weder links noch rechts).',
        'Preorder (W-L-R): erst Wurzel, dann links, dann rechts.',
        'Inorder (L-W-R): liefert bei jedem BST exakt die aufsteigend sortierte Folge.',
        'Postorder (L-R-W): erst links, dann rechts, Wurzel zuletzt.'
      ],
      code:
        '// Aufbau aus [34, 51, 75, 27, 0, 94, 69, 76, 42, 37]:\n' +
        '//          34\n' +
        '//        /    \\\n' +
        '//      27      51\n' +
        '//     /       /  \\\n' +
        '//    0      42    75\n' +
        '//          /     /  \\\n' +
        '//         37    69   94\n' +
        '//                    /\n' +
        '//                   76',
      trap: {
        title: 'RWTH-Klausurfalle: Einfügereihenfolge exakt einhalten',
        text: 'Bei „Schlüssel der Reihe nach in BST einfügen“ niemals vorher sortieren — sonst entartet der Baum zur Liste. Erst nach dem kompletten Aufbau wird der gewünschte Durchlauf abgelesen.'
      },
      quiz: [
        {
          type: 'number',
          q: 'Wie viele Blätter besitzt der BST, der durch schrittweises Einfügen von [34, 51, 75, 27, 0, 94, 69, 76, 42, 37] entsteht?',
          code: 'Einfügereihenfolge: 34, 51, 75, 27, 0, 94, 69, 76, 42, 37',
          options: null,
          expected: '4',
          expectedIndex: null,
          acceptedFormats: [],
          placeholder: 'Ganze Zahl eingeben',
          explain: 'Ohne Kinder bleiben genau die Knoten 0, 37, 69 und 76 -> 4 Blätter.'
        },
        {
          type: 'mc',
          q: 'Welcher Durchlauf liefert in jedem Binären Suchbaum die aufsteigend sortierte Folge?',
          code: null,
          options: ['Preorder (W-L-R)', 'Inorder (L-W-R)', 'Postorder (L-R-W)', 'Levelorder'],
          expected: 'Inorder (L-W-R)',
          expectedIndex: 1,
          acceptedFormats: [],
          placeholder: 'Option wählen',
          explain: 'Inorder besucht zuerst alle kleineren Schlüssel links, dann den Knoten selbst, dann alle größeren rechts.'
        }
      ]
    },
    {
      id: 'ep18',
      num: '18',
      blockId: 'b4',
      core: false,
      title: 'AVL-Bäume: Blatthöhe h=1, bf=hL−hR & Rotationen (LL/RR/LR/RL)',
      chapter: 'Kap. 9.4',
      duration: '~16 Min.',
      examPoints: 2,
      topicIds: ['t4_5'],
      labPreset: { lab: 'avl', preset: 'avlMonths' },
      drillCategory: 'trees_linear',
      videos: [
        { id: 'jDM6_TnYIqE', lang: 'EN', label: 'Abdul Bari · AVL Trees & Rotations', channel: 'Abdul Bari' },
        { id: 'JPI-DPizQYk', lang: 'EN', label: 'Michael Sambol · AVL in 9 Min', channel: 'Michael Sambol' }
      ],
      summary: [
        'RWTH-Definition (Kap. 9.4): `h(leer) = 0`, `h(Blatt) = 1`, `bf = hL - hR` (zulässig: -1, 0, +1).',
        'LL-Fall (`bf = +2`, linkes Kind `bf >= 0`): einfache Rechtsrotation.',
        'RR-Fall (`bf = -2`, rechtes Kind `bf <= 0`): einfache Linksrotation.',
        'LR-Fall (`bf = +2`, linkes Kind `bf = -1`): erst Linksrotation um das linke Kind, dann Rechtsrotation um die Wurzel.',
        'RL-Fall (`bf = -2`, rechtes Kind `bf = +1`): erst Rechtsrotation um das rechte Kind, dann Linksrotation um die Wurzel.'
      ],
      code:
        '// Merksatz Balancefaktor RWTH (Kap. 9.4):\n' +
        '// bf = h_links - h_rechts\n' +
        '//   bf > +1  -> linkslastig (LL oder LR)\n' +
        '//   bf < -1  -> rechtslastig (RR oder RL)',
      trap: {
        title: 'RWTH-Klausurfalle: Blatthöhe h = 1 (nicht 0)',
        text: 'Viele Lehrvideos zählen Kanten (`h(Blatt) = 0`). In RWTH Skript Kap. 9.4 gilt verbindlich `h(Blatt) = 1`, `h(leer) = 0` und `bf = hL - hR`.'
      },
      quiz: [
        {
          type: 'mc',
          q: 'Ein Knoten hat bf = +2, sein linkes Kind hat bf = −1. Welche Rotation stellt die AVL-Eigenschaft wieder her?',
          code: null,
          options: [
            'Einfache Rechtsrotation (LL)',
            'Einfache Linksrotation (RR)',
            'LR-Doppelrotation (links, dann rechts)',
            'RL-Doppelrotation (rechts, dann links)'
          ],
          expected: 'LR-Doppelrotation (links, dann rechts)',
          expectedIndex: 2,
          acceptedFormats: [],
          placeholder: 'Option wählen',
          explain: 'Linkslastig (+2) mit rechtslastigem linken Kind (−1) bildet den LR-Knick: zuerst links um das linke Kind, dann rechts um den Knoten.'
        }
      ]
    },
    {
      id: 'ep19',
      num: '19',
      blockId: 'b4',
      core: true,
      title: 'Graphen: Adjazenzmatrix, Tiefensuche (DFS) & Breitensuche (BFS)',
      chapter: 'Kap. 10.1, 10.3–10.4',
      duration: '~15 Min.',
      examPoints: 3,
      topicIds: ['t4_6', 't4_8'],
      labPreset: { lab: 'graph', data: { algo: 'dfs' } },
      drillCategory: 'graphs_design',
      videos: [
        { id: 'pcKY4hjDrxk', lang: 'EN', label: 'Abdul Bari · BFS & DFS', channel: 'Abdul Bari' },
        { id: 'Urx87-NMm6c', lang: 'EN', label: 'Michael Sambol · DFS in 4 Min', channel: 'Michael Sambol' },
        { id: 'KaKbmE0O8rk', lang: 'DE', label: 'Ingo Bartling · DFS, BFS & Dijkstra', channel: 'Ingo Bartling' }
      ],
      summary: [
        'Adjazenzmatrix: `|V| x |V|`-Tabelle; `A[i][j] = 1` (oder Gewicht) für Kante `i -> j`. Bei ungerichteten Graphen symmetrisch.',
        'Adjazenzliste braucht `O(|V| + |E|)` Speicher und lohnt sich bei dünnen Graphen.',
        'DFS (Tiefensuche): geht per Rekursion/Stack maximal tief; bei mehreren Nachbarn den kleinsten Knoten zuerst wählen.',
        'BFS (Breitensuche): arbeitet schichtenweise mit Queue (FIFO) und findet kürzeste Wege in ungewichteten Graphen.'
      ],
      code:
        '// DFS-Ablauf für Klausuren:\n' +
        '// 1. Startknoten besuchen & markieren.\n' +
        '// 2. Unbesuchten Nachbarn mit kleinstem Index/Buchstaben wählen.\n' +
        '// 3. Sackgasse -> Backtrack zum Vorgänger, nächsten Nachbarn prüfen.',
      trap: {
        title: 'RWTH-Klausurfalle: Zeile u -> Spalte v bei gerichteten Graphen',
        text: 'In gerichteten Adjazenzmatrizen bedeutet `A[u][v] = 1` eine Kante von Zeile `u` nach Spalte `v`. Bei ungerichteten Graphen muss die Matrix an der Hauptdiagonale symmetrisch sein.'
      },
      quiz: [
        {
          type: 'mc',
          q: 'Welche Datenstruktur steuert die Breitensuche (BFS) im Graphen?',
          code: null,
          options: ['Stack (LIFO)', 'Queue (FIFO)', 'Binärer Suchbaum', 'Adjazenzmatrix'],
          expected: 'Queue (FIFO)',
          expectedIndex: 1,
          acceptedFormats: [],
          placeholder: 'Option wählen',
          explain: 'BFS arbeitet alle Knoten einer Entfernungsschicht ab, bevor die nächste Schicht beginnt -> Queue (FIFO).'
        },
        {
          type: 'mc',
          q: 'Welchen Speicherbedarf hat eine Adjazenzmatrix für einen Graphen mit |V| Knoten und |E| Kanten?',
          code: null,
          options: ['O(|V|)', 'O(|E|)', 'O(|V| + |E|)', 'O(|V|²)'],
          expected: 'O(|V|²)',
          expectedIndex: 3,
          acceptedFormats: [],
          placeholder: 'Option wählen',
          explain: 'Eine |V| x |V|-Matrix speichert einen Eintrag pro Knotenpaar -> O(|V|²).'
        }
      ]
    },
    {
      id: 'ep20',
      num: '20',
      blockId: 'b4',
      core: true,
      title: 'Dijkstra-Algorithmus (Kürzeste Pfade — BLUE / GREEN / ORANGE)',
      chapter: 'Kap. 10.2',
      duration: '~11 Min.',
      examPoints: 4,
      topicIds: ['t4_7'],
      labPreset: { lab: 'graph', data: { algo: 'dijkstra' } },
      drillCategory: 'graphs_design',
      videos: [
        { id: '_lHSawdgXpI', lang: 'EN', label: 'Michael Sambol · Dijkstra in 3 Min', channel: 'Michael Sambol' },
        { id: 'GazC3A4OQTE', lang: 'EN', label: "Computerphile · Dijkstra's Algorithm", channel: 'Computerphile' }
      ],
      summary: [
        'Bestimmt kürzeste Pfade von einem Startknoten `v0` zu allen anderen Knoten (setzt nicht-negative Kantengewichte voraus).',
        'RWTH-Farben (Kap. 10.2): BLUE = finalisierte Knoten, GREEN = entdeckte Randknoten, ORANGE = aktuelle Baumkanten.',
        'In jedem Schritt: GREEN-Knoten mit minimaler Gesamtdistanz wählen, BLUE färben und ausgehende Kanten relaxieren.',
        'Laufzeit laut Skript (Array-Implementierung): `O(|V|^2)`.'
      ],
      code:
        '// Relaxierung einer Kante (u -> v):\n' +
        '// Aktuell bester Weg nach v: d[v] = 9\n' +
        '// Neuer Weg über u: d[u] + w(u,v) = 4 + 3 = 7\n' +
        '// Da 7 < 9 -> aktualisiere d[v] = 7',
      trap: {
        title: 'RWTH-Klausurfalle: Gesamtdistanz ab Startknoten eintragen',
        text: 'In der Dijkstra-Tabelle steht immer die akkumulierte Distanz vom Startknoten `v0`, niemals nur das Gewicht der letzten Kante.'
      },
      quiz: [
        {
          type: 'mc',
          q: 'Welche Bedingung müssen Kantengewichte für Dijkstra erfüllen?',
          code: null,
          options: [
            'Alle gleich groß',
            'Alle positiv oder 0 (nicht-negativ)',
            'Alle paarweise verschieden',
            'Der Graph muss ein Baum sein'
          ],
          expected: 'Alle positiv oder 0 (nicht-negativ)',
          expectedIndex: 1,
          acceptedFormats: [],
          placeholder: 'Option wählen',
          explain: 'Negative Kanten könnten einen bereits finalisierten BLUE-Knoten nachträglich verkürzen und verletzen die Greedy-Invariante.'
        },
        {
          type: 'mc',
          q: 'Wofür steht BLUE im RWTH-Dijkstra-Algorithmus (Kap. 10.2)?',
          code: null,
          options: [
            'Noch unentdeckte Knoten',
            'Finalisierte Knoten mit endgültig kürzester Distanz',
            'Alle Kanten mit Gewicht 1',
            'Verworfene Zykluskanten'
          ],
          expected: 'Finalisierte Knoten mit endgültig kürzester Distanz',
          expectedIndex: 1,
          acceptedFormats: [],
          placeholder: 'Option wählen',
          explain: 'BLUE markiert endgültig bestimmte Knoten, GREEN die Randkandidaten und ORANGE die aktuellen Kanten des Kürzeste-Wege-Baums.'
        }
      ]
    },
    {
      id: 'ep21',
      num: '21',
      blockId: 'b4',
      core: true,
      title: 'Kruskal-Algorithmus (Minimaler Spannbaum)',
      chapter: 'Kap. 10.5',
      duration: '~6 Min.',
      examPoints: 9,
      topicIds: ['t4_8'],
      labPreset: { lab: 'graph', data: { algo: 'kruskal' } },
      drillCategory: 'graphs_design',
      videos: [
        { id: '71UQH7Pr9kU', lang: 'EN', label: 'Michael Sambol · Kruskal in 2 Min', channel: 'Michael Sambol' }
      ],
      summary: [
        'Ziel: Minimaler Spannbaum (MST), der alle `|V|` Knoten kreisfrei mit minimaler Gewichtssumme verbindet.',
        'Jeder Spannbaum auf `|V|` Knoten hat exakt `|V| - 1` Kanten.',
        'Ablauf (Greedy): alle Kanten aufsteigend nach Gewicht sortieren und jede Kante genau dann aufnehmen, wenn sie keinen Zyklus schließt.',
        'Abbruch sobald `|V| - 1` Kanten aufgenommen wurden — häufige Hochpunkt-Aufgabe in der Klausur.'
      ],
      code:
        '// Checkliste für Kruskal-Tabellen:\n' +
        '// 1. Kanten sauber aufsteigend nach Gewicht sortieren\n' +
        '// 2. Zyklusprüfung: verbindet die Kante zwei getrennte Komponenten?\n' +
        '// 3. Genau |V| - 1 aufgenommene Kanten in korrekter Reihenfolge notieren',
      trap: {
        title: 'RWTH-Klausurfalle: Verworfene Zykluskanten nicht mitzählen',
        text: 'In der Kruskal-Tabelle werden nur die tatsächlich aufgenommenen MST-Kanten nummeriert (Schritt 1 bis `|V| - 1`). Kanten, die einen Zyklus bilden, werden übersprungen.'
      },
      quiz: [
        {
          type: 'number',
          q: 'Wie viele Kanten enthält ein Minimaler Spannbaum (MST) in einem zusammenhängenden Graphen mit 10 Knoten?',
          code: null,
          options: null,
          expected: '9',
          expectedIndex: null,
          acceptedFormats: [],
          placeholder: 'Ganze Zahl eingeben',
          explain: 'Ein Spannbaum auf |V| Knoten hat stets exakt |V| - 1 Kanten -> 10 - 1 = 9.'
        },
        {
          type: 'mc',
          q: 'Wann lehnt der Algorithmus von Kruskal eine betrachtete Kante ab?',
          code: null,
          options: [
            'Ihr Gewicht ist ungerade',
            'Sie verbindet zwei Knoten derselben Komponente (Zyklus)',
            'Sie berührt den Startknoten nicht',
            'Sie hat Gewicht 0'
          ],
          expected: 'Sie verbindet zwei Knoten derselben Komponente (Zyklus)',
          expectedIndex: 1,
          acceptedFormats: [],
          placeholder: 'Option wählen',
          explain: 'Ein Spannbaum ist kreisfrei. Verbindet eine Kante zwei bereits erreichbare Knoten, schließt sie einen Zyklus und wird verworfen.'
        }
      ]
    },
    {
      id: 'ep22',
      num: '22',
      blockId: 'b4',
      core: false,
      title: 'Algorithmenentwurf: Backtracking, Greedy, DP & Branch-and-Bound',
      chapter: 'Kap. 11',
      duration: '~14 Min.',
      examPoints: 2,
      topicIds: ['t4_9'],
      labPreset: null,
      drillCategory: 'graphs_design',
      videos: [
        { id: '3RBNPc0_Q6g', lang: 'EN', label: 'Abdul Bari · Branch and Bound', channel: 'Abdul Bari' },
        { id: 'rvsIQRjepAo', lang: 'EN', label: 'EDUCATA · Greedy, Backtracking & DP', channel: 'EDUCATA' }
      ],
      summary: [
        'Backtracking: systematische Tiefensuche mit Rückschritt bei Sackgassen (z. B. N-Damen, Sudoku).',
        'Greedy: trifft lokal optimale Entscheidungen ohne Rücknahme (optimal z. B. bei Kruskal/Dijkstra, aber nicht für jedes Problem).',
        'Dynamische Programmierung (DP): speichert Ergebnisse überlappender Teilprobleme (Optimalitätsprinzip) für exakte Lösungen.',
        'Branch-and-Bound: beschneidet Suchräume bei Optimierungsproblemen mithilfe von Schranken (Pruning).'
      ],
      code:
        '// Zuordnung der Entwurfsmuster:\n' +
        '// - Alle gültigen Lösungen / N-Damen     -> Backtracking\n' +
        '// - Lokal beste Wahl ohne Rücknahme      -> Greedy\n' +
        '// - Überlappende Teilprobleme + Optimum  -> Dynamische Programmierung\n' +
        '// - Optimierung mit Schranken-Pruning    -> Branch-and-Bound',
      trap: {
        title: 'RWTH-Klausurfalle: Greedy garantiert nicht immer das globale Optimum',
        text: 'Bei Verständnisfragen genau prüfen: Greedy ist schnell, aber nicht allgemein optimal (z. B. 0/1-Rucksack oder Münzsystem {1, 3, 4} für Betrag 6). DP liefert bei optimaler Teilstruktur exakte Optima.'
      },
      quiz: [
        {
          type: 'mc',
          q: 'Welche Entwurfstechnik vermeidet Doppelberechnungen überlappender Teilprobleme durch Zwischenspeicherung?',
          code: null,
          options: ['Greedy', 'Backtracking', 'Dynamische Programmierung', 'Quicksort'],
          expected: 'Dynamische Programmierung',
          expectedIndex: 2,
          acceptedFormats: [],
          placeholder: 'Option wählen',
          explain: 'Dynamische Programmierung (Memoization / Tabulation) speichert gelöste Teilprobleme statt sie wiederholt neu zu berechnen.'
        }
      ]
    }
  ];

  const PLAYLIST = {
    BLOCKS,
    EPISODES
  };

  global.GGI1 = global.GGI1 || {};
  global.GGI1.PLAYLIST = PLAYLIST;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PLAYLIST;
  }
})(typeof window !== 'undefined' ? window : globalThis);
