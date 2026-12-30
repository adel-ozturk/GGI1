'use strict';

(function (root) {
  root.GGI1 = root.GGI1 || {};

  const MOODLE = {
    voCourse: 'https://moodle.rwth-aachen.de/course/view.php?id=61231',
    tuCourse: 'https://moodle.rwth-aachen.de/course/view.php?id=61111',
    examSection: 'https://moodle.rwth-aachen.de/course/view.php?id=61231&section=3',
    gueSection: 'https://moodle.rwth-aachen.de/course/view.php?id=61231&section=4',
    mnistSection: 'https://moodle.rwth-aachen.de/course/view.php?id=61231&section=2',
    openForum: 'https://moodle.rwth-aachen.de/mod/hsuforum/view.php?id=2387634',
    forumQuicksort: 'https://moodle.rwth-aachen.de/mod/hsuforum/discuss.php?d=16537',
    forumCpWeight: 'https://moodle.rwth-aachen.de/mod/hsuforum/discuss.php?d=16535',
    codescapeLti: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2387684',
    vplLti: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2415282',
    slidesFirst: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2429728',
    slidesUpdated: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2474215',
    scriptUpdated: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2474216',
    slidesKap94: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2485838',
    scriptKap94: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2485842'
  };

  const EXT = {
    cppref: 'https://en.cppreference.com/w/',
    cpprefTypes: 'https://en.cppreference.com/w/cpp/language/types',
    cpprefMemory: 'https://en.cppreference.com/w/cpp/memory',
    cpprefOps: 'https://en.cppreference.com/w/c/language/operator_precedence',
    cpprefPrintf: 'https://en.cppreference.com/w/c/io/fprintf',
    cpprefTemplates: 'https://en.cppreference.com/w/cpp/language/function_template',
    cpprefLambda: 'https://en.cppreference.com/w/cpp/language/lambda',
    cpprefRangeFor: 'https://en.cppreference.com/w/cpp/language/range-for',
    cpprefClasses: 'https://en.cppreference.com/w/cpp/language/classes',
    cpprefVirtual: 'https://en.cppreference.com/w/cpp/language/virtual',
    godbolt: 'https://godbolt.org/',
    pythontutor: 'https://pythontutor.com/cpp.html',
    visualgo: 'https://visualgo.net/en',
    visualgoSort: 'https://visualgo.net/en/sorting',
    visualgoHeap: 'https://visualgo.net/en/heap',
    visualgoList: 'https://visualgo.net/en/list',
    visualgoBst: 'https://visualgo.net/en/bst',
    visualgoGraphDs: 'https://visualgo.net/en/graphds',
    visualgoSssp: 'https://visualgo.net/en/sssp',
    visualgoDfsBfs: 'https://visualgo.net/en/dfsbfs',
    visualgoMst: 'https://visualgo.net/en/mst',
    rheinwerk: 'https://openbook.rheinwerk-verlag.de/c_von_a_bis_z/'
  };

  const SYLLABUS = {
    version: '1.0',
    quickLinks: [
      {
        id: 'ql_vo',
        type: 'moodle',
        label: 'Moodle VO-Lernraum',
        url: MOODLE.voCourse,
        note: 'Vorlesung, Globalübung, Videos & Skript'
      },
      {
        id: 'ql_tu',
        type: 'moodle',
        label: 'Moodle Kleingruppen (TU)',
        url: MOODLE.tuCourse,
        note: 'KGÜ 01-12 Aufgabenblätter, VPL & Lösungen'
      },
      {
        id: 'ql_script',
        type: 'slides',
        label: 'Skript der Vorlesung (aktualisiert)',
        url: MOODLE.scriptUpdated,
        note: 'Kommentierte Folien Kap. 1–11 (S. 1–353)'
      },
      {
        id: 'ql_kap94',
        type: 'slides',
        label: 'Skript Kapitel 9.4 (AVL-Bäume)',
        url: MOODLE.scriptKap94,
        note: 'Blatthöhe h = 1, bf = hL − hR, Monatsbaum (S. 354–364)'
      },
      {
        id: 'ql_forum_qs',
        type: 'forum',
        label: 'OpenForum: Quicksort-Variante (d=16537)',
        url: MOODLE.forumQuicksort,
        note: 'Bestätigt: Hoare/Sedgewick aus Kap. 7.2 gilt für die Klausur'
      },
      {
        id: 'ql_exam',
        type: 'moodle',
        label: 'Prüfung & Dynexite-Infos',
        url: MOODLE.examSection,
        note: 'Prüfungsinfos & Übungsklausur'
      },
      {
        id: 'ql_gue',
        type: 'moodle',
        label: 'Globalübung 01–08',
        url: MOODLE.gueSection,
        note: 'Alle Aufzeichnungen, Folien-PDFs & Codebeispiele'
      },
      {
        id: 'ql_forum',
        type: 'forum',
        label: 'OpenForum (anonym)',
        url: MOODLE.openForum,
        note: 'Fragen zu Klausur, Stoff & Organisation'
      },
      {
        id: 'ql_cppref',
        type: 'external',
        label: 'cppreference.com',
        url: EXT.cppref,
        note: 'Offizielle C/C++ Sprachreferenz'
      },
      {
        id: 'ql_godbolt',
        type: 'external',
        label: 'Compiler Explorer (Godbolt)',
        url: EXT.godbolt,
        note: 'C/C++ Code live kompilieren & prüfen'
      },
      {
        id: 'ql_pythontutor',
        type: 'external',
        label: 'Python Tutor (C++ Visualizer)',
        url: EXT.pythontutor,
        note: 'Stack, Heap & Zeiger schrittweise visualisieren'
      },
      {
        id: 'ql_visualgo',
        type: 'external',
        label: 'VisuAlgo',
        url: EXT.visualgo,
        note: 'Interaktive Visualisierung (RWTH-Konventionen beachten!)'
      },
      {
        id: 'ql_rheinwerk',
        type: 'external',
        label: 'Rheinwerk „C von A bis Z“',
        url: EXT.rheinwerk,
        note: 'Empfohlenes OpenBook aus dem RWTH-Lernraum'
      }
    ],
    modules: [
      {
        id: 'm1',
        short: 'Modul 1',
        title: 'C/C++ Sprachkern & Speicher',
        chapters: 'Kap. 1–3',
        slides: 'S. 16–96',
        weight: 'Hoch',
        description:
          'Programmaufbau, Übersetzung, Datentypen, Zahlendarstellung im 2er-Komplement, Zeiger & Smart Pointer, Bit- und Shift-Operatoren sowie Kontrollstrukturen.',
        topics: [
          {
            id: 't1_1',
            moduleId: 'm1',
            chapter: 'Kap. 1–2',
            slides: 'S. 16–46',
            title: 'Rechnermodell, Compiler-Kette & C-Programmaufbau',
            summary:
              'Von-Neumann-Grundmodell, Präprozessor → Compiler → Linker, main(), Temperaturumrechnung, printf/scanf und Debugging-Grundlagen.',
            examFocus: 'hoch',
            drillCategory: 'code_output',
            labId: null,
            videos: [
              {
                id: 'vo_01',
                label: 'Vorlesung 01',
                url: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2440696'
              }
            ],
            resources: [
              { type: 'slides', label: 'Folien zur ersten Vorlesung', url: MOODLE.slidesFirst },
              { type: 'slides', label: 'Skript Kap. 1–2 (aktualisiert)', url: MOODLE.scriptUpdated },
              {
                type: 'moodle',
                label: 'GÜ 01 Video (Einführung & Tools)',
                url: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2447923'
              },
              {
                type: 'slides',
                label: 'GÜ 01 Folien (PDF)',
                url: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2439592'
              },
              {
                type: 'moodle',
                label: 'GÜ 02 Video (Übersetzung & Ausführung)',
                url: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2458620'
              },
              {
                type: 'slides',
                label: 'GÜ 02 Folien (PDF)',
                url: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2387661'
              },
              { type: 'moodle', label: 'Serious Game Codescape', url: MOODLE.codescapeLti },
              { type: 'external', label: 'Rheinwerk „C von A bis Z“', url: EXT.rheinwerk }
            ]
          },
          {
            id: 't1_2',
            moduleId: 'm1',
            chapter: 'Kap. 3.1–3.2',
            slides: 'S. 47–58',
            title: 'Elementare Datentypen, Variablen, Konstanten & 2er-Komplement',
            summary:
              'char, short, int, long, float, double, signed vs. unsigned Wertebereiche, 2er-Komplement, implizite/explizite Typumwandlung, const und typedef.',
            examFocus: 'hoch',
            drillCategory: 'bits_control',
            labId: 'bits',
            videos: [
              {
                id: 'vo_02',
                label: 'Vorlesung 02',
                url: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2443583'
              }
            ],
            resources: [
              { type: 'slides', label: 'Skript Kap. 3.1–3.2 (S. 47–58)', url: MOODLE.scriptUpdated },
              {
                type: 'moodle',
                label: 'GÜ 03 Video (Datentypen, I/O, CPP)',
                url: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2463977'
              },
              {
                type: 'slides',
                label: 'GÜ 03 Folien (PDF)',
                url: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2460623'
              },
              {
                type: 'code',
                label: 'GÜ 03 Codebeispiele',
                url: 'https://moodle.rwth-aachen.de/mod/folder/view.php?id=2463913'
              },
              { type: 'external', label: 'cppreference: Fundamental Types', url: EXT.cpprefTypes }
            ]
          },
          {
            id: 't1_3',
            moduleId: 'm1',
            chapter: 'Kap. 3.3',
            slides: 'S. 59–69',
            title: 'Zeiger (Pointer), Adressen, Dereferenzierung & Speicherlayout',
            summary:
              'Adressoperator (&), Dereferenzierung (*), NULL/nullptr, Deklarationsfalle int* p, q, Zeiger auf Zeiger, Zeigerarithmetik sowie Stack, Heap und Static Storage.',
            examFocus: 'kritisch',
            drillCategory: 'pointers_memory',
            labId: null,
            videos: [
              {
                id: 'vo_03',
                label: 'Vorlesung 03',
                url: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2454631'
              }
            ],
            resources: [
              { type: 'slides', label: 'Skript Kap. 3.3 (S. 59–69)', url: MOODLE.scriptUpdated },
              {
                type: 'moodle',
                label: 'GÜ 06 Video (Arrays, Zeiger, Strings)',
                url: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2479261'
              },
              {
                type: 'slides',
                label: 'GÜ 06 Folien (PDF)',
                url: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2477892'
              },
              {
                type: 'code',
                label: 'GÜ 06 Codebeispiele',
                url: 'https://moodle.rwth-aachen.de/mod/folder/view.php?id=2477897'
              },
              {
                type: 'moodle',
                label: 'GÜ 08 Video (Speicheraufteilung Stack/Heap)',
                url: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2489154'
              },
              {
                type: 'slides',
                label: 'GÜ 08 Folien (PDF)',
                url: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2488106'
              },
              { type: 'external', label: 'Python Tutor C++ Visualizer', url: EXT.pythontutor }
            ]
          },
          {
            id: 't1_4',
            moduleId: 'm1',
            chapter: 'Kap. 3.3',
            slides: 'S. 70–73',
            title: 'C++ Smart Pointer: unique_ptr, shared_ptr & weak_ptr',
            summary:
              'RAII-Speicherverwaltung mit make_unique / make_shared, exklusiver Besitz & std::move, Referenzzähler (use_count) und zyklische Referenzen mit weak_ptr.',
            examFocus: 'sehr hoch',
            drillCategory: 'pointers_memory',
            labId: null,
            videos: [],
            resources: [
              { type: 'slides', label: 'Skript Kap. 3.3 Smart Pointer (S. 70–73)', url: MOODLE.scriptUpdated },
              { type: 'slides', label: 'Folien der Vorlesung (aktualisiert)', url: MOODLE.slidesUpdated },
              { type: 'external', label: 'cppreference: <memory> Smart Pointer', url: EXT.cpprefMemory },
              { type: 'external', label: 'Compiler Explorer (Godbolt)', url: EXT.godbolt }
            ]
          },
          {
            id: 't1_5',
            moduleId: 'm1',
            chapter: 'Kap. 3.4',
            slides: 'S. 74–80',
            title: 'Arithmetische, logische & Bit-Operatoren (signed vs. unsigned >>)',
            summary:
              'Operatorrangfolge, Integer-Division vs. Gleitkommadivision, Prä-/Post-Inkrement, Bitmasken (&, |, ^, ~), Linksshift << sowie arithmetischer vs. logischer Rechtsshift >>.',
            examFocus: 'kritisch',
            drillCategory: 'bits_control',
            labId: 'bits',
            videos: [
              {
                id: 'vo_04',
                label: 'Vorlesung 04',
                url: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2455120'
              }
            ],
            resources: [
              { type: 'slides', label: 'Skript Kap. 3.4 (S. 74–80)', url: MOODLE.scriptUpdated },
              {
                type: 'moodle',
                label: 'GÜ 04 Video (Operatoren & Bits)',
                url: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2468281'
              },
              {
                type: 'slides',
                label: 'GÜ 04 Folien (PDF)',
                url: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2467066'
              },
              {
                type: 'code',
                label: 'GÜ 04 Codebeispiele',
                url: 'https://moodle.rwth-aachen.de/mod/folder/view.php?id=2471337'
              },
              { type: 'external', label: 'cppreference: Operator Precedence', url: EXT.cpprefOps }
            ]
          },
          {
            id: 't1_6',
            moduleId: 'm1',
            chapter: 'Kap. 3.5',
            slides: 'S. 81–90',
            title: 'Verzweigungen: if/else, Dangling-Else, Short-Circuit & switch',
            summary:
              'Wahrheitswerte in C (0 vs. ≠0), Zuweisungsfalle if (a = b), Dangling-Else-Bindung, Short-Circuit-Auswertung bei &&/|| und Fallthrough bei switch ohne break.',
            examFocus: 'sehr hoch',
            drillCategory: 'bits_control',
            labId: null,
            videos: [],
            resources: [
              { type: 'slides', label: 'Skript Kap. 3.5 (S. 81–90)', url: MOODLE.scriptUpdated },
              {
                type: 'moodle',
                label: 'GÜ 05 Video (Kontrollstrukturen)',
                url: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2474200'
              },
              {
                type: 'slides',
                label: 'GÜ 05 Folien (PDF)',
                url: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2472171'
              },
              {
                type: 'code',
                label: 'GÜ 05 Codebeispiele',
                url: 'https://moodle.rwth-aachen.de/mod/folder/view.php?id=2471346'
              },
              { type: 'external', label: 'Rheinwerk „C von A bis Z“', url: EXT.rheinwerk }
            ]
          },
          {
            id: 't1_7',
            moduleId: 'm1',
            chapter: 'Kap. 3.5',
            slides: 'S. 91–96',
            title: 'Schleifen (for, while, do-while), break, continue & Format-I/O',
            summary:
              'Kopf- vs. fußgesteuerte Schleifen, Äquivalenz von for und while, Sprunganweisungen break/continue, leeres Statement (;) und printf/scanf-Formatbezeichner.',
            examFocus: 'hoch',
            drillCategory: 'code_output',
            labId: null,
            videos: [],
            resources: [
              { type: 'slides', label: 'Skript Kap. 3.5 (S. 91–96)', url: MOODLE.scriptUpdated },
              {
                type: 'slides',
                label: 'GÜ 05 Folien (Schleifen & Sprünge)',
                url: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2472171'
              },
              { type: 'external', label: 'cppreference: printf / scanf', url: EXT.cpprefPrintf }
            ]
          }
        ]
      },
      {
        id: 'm2',
        short: 'Modul 2',
        title: 'Funktionen, Strukturen & C++ OOP',
        chapters: 'Kap. 4–5',
        slides: 'S. 97–158',
        weight: 'Sehr hoch',
        description:
          'Funktionen, Gültigkeitsbereiche, Call-by-Value vs. Call-by-Reference, Templates, Lambdas, Präprozessor, Arrays & Structs sowie C++-Klassen, Vererbung und dynamische Polymorphie.',
        topics: [
          {
            id: 't2_1',
            moduleId: 'm2',
            chapter: 'Kap. 4.1–4.2',
            slides: 'S. 97–111',
            title: 'Funktionen, Scope & Parameterübergabe (Value, Zeiger, Referenz)',
            summary:
              'Prototyp vs. Definition, Call-Stack, lokale/globale Variablen & Shadowing, static-Lebensdauer, Call-by-Value vs. Zeigerübergabe (C) vs. Referenzübergabe (& in C++).',
            examFocus: 'kritisch',
            drillCategory: 'pointers_memory',
            labId: null,
            videos: [
              {
                id: 'vo_05',
                label: 'Vorlesung 05',
                url: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2456565'
              }
            ],
            resources: [
              { type: 'slides', label: 'Skript Kap. 4.1–4.2 (S. 97–111)', url: MOODLE.scriptUpdated },
              {
                type: 'moodle',
                label: 'GÜ 07 Video (Funktionen & Scope)',
                url: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2484871'
              },
              {
                type: 'slides',
                label: 'GÜ 07 Folien (PDF)',
                url: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2483374'
              },
              {
                type: 'code',
                label: 'GÜ 07 Codebeispiele (Header & Bibliothek)',
                url: 'https://moodle.rwth-aachen.de/mod/folder/view.php?id=2483414'
              },
              {
                type: 'slides',
                label: 'GÜ 08 Folien (Call-Stack & Parameter)',
                url: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2488106'
              },
              { type: 'external', label: 'Python Tutor C++ Visualizer', url: EXT.pythontutor }
            ]
          },
          {
            id: 't2_2',
            moduleId: 'm2',
            chapter: 'Kap. 4.3–4.4',
            slides: 'S. 112–117',
            title: 'Funktionsüberladung, Polymorphie-Grundlagen & C++ Templates',
            summary:
              'Ad-hoc-Polymorphie (Überladung anhand der Parameterliste, nicht Rückgabetyp), parametrische Polymorphie mit template<typename T> und Instanziierung zur Compile-Zeit.',
            examFocus: 'sehr hoch',
            drillCategory: 'code_output',
            labId: null,
            videos: [],
            resources: [
              { type: 'slides', label: 'Skript Kap. 4.3–4.4 (S. 112–117)', url: MOODLE.scriptUpdated },
              { type: 'external', label: 'cppreference: Function Templates', url: EXT.cpprefTemplates },
              { type: 'external', label: 'Compiler Explorer (Godbolt)', url: EXT.godbolt }
            ]
          },
          {
            id: 't2_3',
            moduleId: 'm2',
            chapter: 'Kap. 4.5–4.6',
            slides: 'S. 118–122',
            title: 'Lambda-Funktionen (Wert-/Referenz-Capture), Präprozessor & Module',
            summary:
              'Anonyme Funktionen [capture](params){body}, Wert-Capture [x]/[=] vs. Referenz-Capture [&x]/[&], #define-Makro-Klammerung, Header-Dateien (.h) und separate Übersetzung.',
            examFocus: 'kritisch',
            drillCategory: 'bits_control',
            labId: null,
            videos: [
              {
                id: 'vo_06',
                label: 'Vorlesung 06',
                url: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2462256'
              }
            ],
            resources: [
              { type: 'slides', label: 'Skript Kap. 4.5–4.6 (S. 118–122)', url: MOODLE.scriptUpdated },
              {
                type: 'slides',
                label: 'GÜ 03 Folien (C-Präprozessor)',
                url: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2460623'
              },
              {
                type: 'code',
                label: 'GÜ 07 Codebeispiele (Modultrennung)',
                url: 'https://moodle.rwth-aachen.de/mod/folder/view.php?id=2483414'
              },
              { type: 'external', label: 'cppreference: Lambda Expressions', url: EXT.cpprefLambda }
            ]
          },
          {
            id: 't2_4',
            moduleId: 'm2',
            chapter: 'Kap. 5.1',
            slides: 'S. 123–132',
            title: 'Arrays, C-Strings, Mehrdimensionale Arrays, enum & Range-for (Folie 129)',
            summary:
              'Array-Zerfall zu Zeiger (sizeof-Falle), Nullterminator \'\\0\' bei Strings, 2D-Matrizen & enum-Indizierung sowie C++ Range-for: Kopie (auto elm) vs. Referenz (auto& elm).',
            examFocus: 'kritisch',
            drillCategory: 'code_output',
            labId: null,
            videos: [
              {
                id: 'vo_07',
                label: 'Vorlesung 07',
                url: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2462906'
              }
            ],
            resources: [
              { type: 'slides', label: 'Skript Kap. 5.1 inkl. Folie 129 (S. 123–132)', url: MOODLE.scriptUpdated },
              {
                type: 'slides',
                label: 'GÜ 06 Folien (Arrays & Strings)',
                url: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2477892'
              },
              {
                type: 'code',
                label: 'GÜ 06 Codebeispiele',
                url: 'https://moodle.rwth-aachen.de/mod/folder/view.php?id=2477897'
              },
              { type: 'external', label: 'cppreference: Range-based for', url: EXT.cpprefRangeFor }
            ]
          },
          {
            id: 't2_5',
            moduleId: 'm2',
            chapter: 'Kap. 5.2–5.3',
            slides: 'S. 133–138',
            title: 'Strukturen (struct), Pfeiloperator (->) & Abstrakte Datentypen',
            summary:
              'Verbunddatentypen mit struct & typedef, Punkt- (.) vs. Pfeiloperator (p->feld ≡ (*p).feld), verschachtelte Structs, Datenkapselung und Trennung von Schnittstelle & Implementierung.',
            examFocus: 'hoch',
            drillCategory: 'pointers_memory',
            labId: null,
            videos: [],
            resources: [
              { type: 'slides', label: 'Skript Kap. 5.2–5.3 (S. 133–138)', url: MOODLE.scriptUpdated },
              {
                type: 'slides',
                label: 'GÜ 08 Folien (Structs im Speicher)',
                url: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2488106'
              },
              { type: 'external', label: 'Rheinwerk „C von A bis Z“', url: EXT.rheinwerk }
            ]
          },
          {
            id: 't2_6',
            moduleId: 'm2',
            chapter: 'Kap. 5.4',
            slides: 'S. 139–149',
            title: 'C++-Klassen: Konstruktor/Destruktor, Kapselung & Vererbung',
            summary:
              'Attribute & Methoden, Konstruktor-/Destruktor-Aufrufreihenfolge, public/private/protected, Initialisierungslisten und Vererbung von Basisklassen.',
            examFocus: 'sehr hoch',
            drillCategory: 'code_output',
            labId: null,
            videos: [
              {
                id: 'vo_08',
                label: 'Vorlesung 08',
                url: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2467286'
              }
            ],
            resources: [
              { type: 'slides', label: 'Skript Kap. 5.4 (S. 139–149)', url: MOODLE.scriptUpdated },
              { type: 'slides', label: 'Folien der Vorlesung (aktualisiert)', url: MOODLE.slidesUpdated },
              { type: 'external', label: 'cppreference: Classes', url: EXT.cpprefClasses }
            ]
          },
          {
            id: 't2_7',
            moduleId: 'm2',
            chapter: 'Kap. 5.4',
            slides: 'S. 150–158',
            title: 'Dynamische Polymorphie (virtual, override), Abstrakte Klassen & Operatoren',
            summary:
              'Statische vs. dynamische Bindung über Basisklassenzeiger, virtual & override, rein virtuelle Methoden (= 0) in abstrakten Klassen und Operatorüberladung (z. B. operator+).',
            examFocus: 'kritisch',
            drillCategory: 'code_output',
            labId: null,
            videos: [],
            resources: [
              { type: 'slides', label: 'Skript Kap. 5.4 (S. 150–158)', url: MOODLE.scriptUpdated },
              { type: 'external', label: 'cppreference: virtual Specifier', url: EXT.cpprefVirtual },
              { type: 'external', label: 'Compiler Explorer (Godbolt)', url: EXT.godbolt }
            ]
          }
        ]
      },
      {
        id: 'm3',
        short: 'Modul 3',
        title: 'Komplexität & Sortieralgorithmen',
        chapters: 'Kap. 6–7',
        slides: 'S. 159–228',
        weight: 'Extrem hoch',
        description:
          'Laufzeitanalyse, formale O-Notation (c & n₀), fastpow, Binäre Suche sowie einfache und schnelle Sortieralgorithmen nach exakter RWTH-Skript-Konvention.',
        topics: [
          {
            id: 't3_1',
            moduleId: 'm3',
            chapter: 'Kap. 6.1–6.2',
            slides: 'S. 159–174',
            title: 'Laufzeitanalyse, O-Notation, Rechenregeln & Beweis für c und n₀',
            summary:
              'Best/Average/Worst Case, formale Definition f(n) ∈ O(g(n)) ⇔ ∃ c > 0, n₀: f(n) ≤ c·g(n) ∀ n ≥ n₀, Wachstumsordnungen und Summen-/Produktregeln.',
            examFocus: 'kritisch',
            drillCategory: 'complexity',
            labId: null,
            videos: [
              {
                id: 'vo_09',
                label: 'Vorlesung 09',
                url: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2468129'
              }
            ],
            resources: [
              { type: 'slides', label: 'Skript Kap. 6.1–6.2 (S. 159–174)', url: MOODLE.scriptUpdated },
              { type: 'slides', label: 'Folien der Vorlesung (aktualisiert)', url: MOODLE.slidesUpdated }
            ]
          },
          {
            id: 't3_2',
            moduleId: 'm3',
            chapter: 'Kap. 6.3',
            slides: 'S. 175–179',
            title: 'Exponentialfunktion: Naives pow O(n) vs. Rekursives fastpow O(log n)',
            summary:
              'Halbierung des Exponenten (gerade: sqr(fastpow(b, n/2)), ungerade: b * fastpow(b, n-1)), Aufrufkette und exakte Anzahl rekursiver Aufrufe/Multiplikationen.',
            examFocus: 'sehr hoch',
            drillCategory: 'binsearch_fastpow',
            labId: null,
            videos: [],
            resources: [
              { type: 'slides', label: 'Skript Kap. 6.3 (S. 175–179)', url: MOODLE.scriptUpdated },
              { type: 'external', label: 'Python Tutor C++ Visualizer', url: EXT.pythontutor }
            ]
          },
          {
            id: 't3_3',
            moduleId: 'm3',
            chapter: 'Kap. 6.4',
            slides: 'S. 180–188',
            title: 'Lineare Suche O(n) vs. Binäre Suche O(log n) & Vergleichszählung',
            summary:
              'Vorbedingung sortiertes Array, Schleifenbedingung while (r >= l), Mittelindex k = (l + r) / 2, Intervallhalbierung und exakte Vergleichsanzahl (wie KGÜ 6.P.c).',
            examFocus: 'kritisch',
            drillCategory: 'binsearch_fastpow',
            labId: null,
            videos: [],
            resources: [
              { type: 'slides', label: 'Skript Kap. 6.4 (S. 180–188)', url: MOODLE.scriptUpdated },
              { type: 'slides', label: 'Folien der Vorlesung (aktualisiert)', url: MOODLE.slidesUpdated }
            ]
          },
          {
            id: 't3_4',
            moduleId: 'm3',
            chapter: 'Kap. 7.1',
            slides: 'S. 189–204',
            title: 'Einfache Sortierverfahren: Selection Sort, Insertion Sort & Bubble Sort',
            summary:
              'Ablauf pro Durchlauf, In-place-Verhalten, Best-/Worst-Case-Laufzeiten O(n) vs. O(n²) und Stabilitätseigenschaften der drei quadratischen Verfahren.',
            examFocus: 'sehr hoch',
            drillCategory: 'complexity',
            labId: null,
            videos: [
              {
                id: 'vo_10',
                label: 'Vorlesung 10',
                url: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2473518'
              }
            ],
            resources: [
              { type: 'slides', label: 'Skript Kap. 7.1 (S. 189–204)', url: MOODLE.scriptUpdated },
              { type: 'external', label: 'VisuAlgo: Sorting', url: EXT.visualgoSort }
            ]
          },
          {
            id: 't3_5',
            moduleId: 'm3',
            chapter: 'Kap. 7.2',
            slides: 'S. 205–214',
            title: 'Quicksort (RWTH-Skript Hoare/Sedgewick: Pivot = A[r], links zuerst)',
            summary:
              'Exakte Klausur-Implementierung: k = r, v = A[k], i = l, j = r − 1, A[i] <= v & A[j] >= v, Tausch bis i >= j, Pivot an Position i, Rekursion quick_sort(l, k−1) VOR quick_sort(k+1, r).',
            examFocus: 'kritisch',
            drillCategory: 'quicksort',
            labId: 'quicksort',
            videos: [],
            resources: [
              {
                type: 'forum',
                label: 'OpenForum: Quicksort-Variante für die Klausur (d=16537)',
                url: MOODLE.forumQuicksort
              },
              { type: 'slides', label: 'Skript Kap. 7.2 Quicksort (S. 205–214)', url: MOODLE.scriptUpdated },
              { type: 'external', label: 'VisuAlgo: Sorting (Hinweis: andere Partitionierung)', url: EXT.visualgoSort }
            ]
          },
          {
            id: 't3_6',
            moduleId: 'm3',
            chapter: 'Kap. 7.3',
            slides: 'S. 215–226',
            title: 'Min-Heapsort (1-indiziert, A[0] unbenutzt, sink, absteigend)',
            summary:
              'Binärer Min-Heap in A[1..N] (A[0] leer), Kind-Indizes 2k & 2k+1, Heap-Aufbau k = N/2..1 mit sink(), Tausch A[1] ↔ A[end] → Ergebnis absteigend in O(n log n) garantiert.',
            examFocus: 'kritisch',
            drillCategory: 'quicksort',
            labId: 'heapsort',
            videos: [
              {
                id: 'vo_11',
                label: 'Vorlesung 11',
                url: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2474214'
              }
            ],
            resources: [
              { type: 'slides', label: 'Skript Kap. 7.3 Heapsort (S. 215–226)', url: MOODLE.scriptUpdated },
              { type: 'external', label: 'VisuAlgo: Binary Heap', url: EXT.visualgoHeap }
            ]
          },
          {
            id: 't3_7',
            moduleId: 'm3',
            chapter: 'Kap. 7.3',
            slides: 'S. 227–228',
            title: 'Untere Schranke Ω(n log n), Stabilität & Counting-/Radix-Sort',
            summary:
              'Informationstheoretische Schranke vergleichsbasierter Sortierer, stabile vs. instabile Verfahren und lineare Spezialverfahren Counting Sort O(n + m) & Radix Sort.',
            examFocus: 'hoch',
            drillCategory: 'complexity',
            labId: null,
            videos: [],
            resources: [
              { type: 'slides', label: 'Skript Kap. 7 Fazit (S. 227–228)', url: MOODLE.scriptUpdated },
              { type: 'external', label: 'VisuAlgo: Radix & Counting Sort', url: EXT.visualgoSort }
            ]
          }
        ]
      },
      {
        id: 'm4',
        short: 'Modul 4',
        title: 'Datenstrukturen, Graphen & Entwurf',
        chapters: 'Kap. 8–11 + 9.4',
        slides: 'S. 229–364',
        weight: 'Extrem hoch',
        description:
          'Verkettete Listen, Stacks, Ringpuffer-Queues, Bäume, BST & AVL-Bäume (Kap. 9.4), Graphen mit Dijkstra (BLUE/GREEN/ORANGE), DFS/BFS, Kruskal sowie Entwurfstechniken.',
        topics: [
          {
            id: 't4_1',
            moduleId: 'm4',
            chapter: 'Kap. 8.1',
            slides: 'S. 229–241',
            title: 'Einfach & doppelt verkettete Listen (Zeiger-Verkettung & Laufzeiten)',
            summary:
              'Knoten-Struct mit next/prev, Einfügen/Löschen am Kopf in O(1) vs. Suchen in O(n), Randfälle (leere Liste, Kopf/Ende) und Vergleich mit Arrays.',
            examFocus: 'sehr hoch',
            drillCategory: 'trees_linear',
            labId: null,
            videos: [],
            resources: [
              { type: 'slides', label: 'Skript Kap. 8.1 Listen (S. 229–241)', url: MOODLE.scriptUpdated },
              { type: 'external', label: 'VisuAlgo: Linked List', url: EXT.visualgoList },
              { type: 'external', label: 'Python Tutor C++ Visualizer', url: EXT.pythontutor }
            ]
          },
          {
            id: 't4_2',
            moduleId: 'm4',
            chapter: 'Kap. 8.2–8.3',
            slides: 'S. 242–260',
            title: 'Stacks (LIFO), Queues (FIFO) & Zyklischer Ringpuffer (S. 259)',
            summary:
              'Push/Pop-Operationen und Klammer-/Aufrufstack-Einsatz; Array-Queue mit zyklischer Modulo-Adressierung (first = 0, last = 1, max. MAX − 1 Elemente, Overflow/Underflow).',
            examFocus: 'kritisch',
            drillCategory: 'trees_linear',
            labId: 'ringbuffer',
            videos: [
              {
                id: 'vo_12',
                label: 'Vorlesung 12',
                url: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2478371'
              }
            ],
            resources: [
              { type: 'slides', label: 'Skript Kap. 8.2–8.3 inkl. Ringpuffer S. 259', url: MOODLE.scriptUpdated },
              { type: 'external', label: 'VisuAlgo: Stack & Queue', url: EXT.visualgoList }
            ]
          },
          {
            id: 't4_3',
            moduleId: 'm4',
            chapter: 'Kap. 9.1–9.2',
            slides: 'S. 261–268',
            title: 'Bäume: Grundbegriffe, Darstellung & Durchläufe (Pre-, In-, Postorder)',
            summary:
              'Wurzel, Blatt, Grad, Tiefe, Höhe, Binärbaum-Knotenstruktur sowie rekursive Durchlaufreihenfolgen Preorder (W-L-R), Inorder (L-W-R) und Postorder (L-R-W).',
            examFocus: 'kritisch',
            drillCategory: 'trees_linear',
            labId: 'avl',
            videos: [
              {
                id: 'vo_13',
                label: 'Vorlesung 13',
                url: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2479139'
              }
            ],
            resources: [
              { type: 'slides', label: 'Skript Kap. 9.1–9.2 (S. 261–268)', url: MOODLE.scriptUpdated },
              { type: 'external', label: 'VisuAlgo: BST & Traversals', url: EXT.visualgoBst }
            ]
          },
          {
            id: 't4_4',
            moduleId: 'm4',
            chapter: 'Kap. 9.3',
            slides: 'S. 269–277',
            title: 'Binäre Suchbäume (BST): Suchen, Einfügen, Löschen & Entartung',
            summary:
              'Suchbaumeigenschaft (links < Schlüssel < rechts), Inorder liefert sortierte Folge, 3 Löschfälle (Blatt, 1 Kind, 2 Kinder) und Entartung zu O(n) bei sortierter Eingabe.',
            examFocus: 'sehr hoch',
            drillCategory: 'trees_linear',
            labId: 'avl',
            videos: [],
            resources: [
              { type: 'slides', label: 'Skript Kap. 9.3 Suchbäume (S. 269–277)', url: MOODLE.scriptUpdated },
              { type: 'external', label: 'VisuAlgo: Binary Search Tree', url: EXT.visualgoBst }
            ]
          },
          {
            id: 't4_5',
            moduleId: 'm4',
            chapter: 'Kap. 9.4',
            slides: 'S. 354–364',
            title: 'AVL-Bäume: Blatthöhe h=1, Balancefaktor bf=hL−hR & Rotationen',
            summary:
              'Höhendefinition h(leer) = 0, h(Blatt) = 1, Balancefaktor bf = hL − hR ∈ {−1, 0, +1}, Einzel- (LL/RR) & Doppelrotationen (LR/RL) sowie der Skript-Monatsbaum JAN..DEZ.',
            examFocus: 'kritisch',
            drillCategory: 'trees_linear',
            labId: 'avl',
            videos: [
              {
                id: 'vo_14',
                label: 'Vorlesung 14',
                url: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2483757'
              }
            ],
            resources: [
              { type: 'slides', label: 'Skript Kapitel 9.4 (AVL-Bäume, PDF)', url: MOODLE.scriptKap94 },
              { type: 'slides', label: 'Folien Kapitel 9.4 (AVL-Bäume, PDF)', url: MOODLE.slidesKap94 },
              { type: 'external', label: 'VisuAlgo: AVL Tree', url: EXT.visualgoBst }
            ]
          },
          {
            id: 't4_6',
            moduleId: 'm4',
            chapter: 'Kap. 10.1 & 10.3',
            slides: 'S. 278–283, 295–300',
            title: 'Graphen: Definitionen, Eigenschaften, Adjazenzmatrix & Adjazenzliste',
            summary:
              'Gerichtete/ungerichtete & gewichtete Graphen, Pfade, Zyklen, Zusammenhang, Knotengrad sowie Speicherbedarf O(|V|²) vs. O(|V|+|E|) und Zugriffszeiten der Repräsentationen.',
            examFocus: 'hoch',
            drillCategory: 'graphs_design',
            labId: 'graph',
            videos: [],
            resources: [
              { type: 'slides', label: 'Skript Kap. 10.1 & 10.3', url: MOODLE.scriptUpdated },
              { type: 'external', label: 'VisuAlgo: Graph Data Structures', url: EXT.visualgoGraphDs }
            ]
          },
          {
            id: 't4_7',
            moduleId: 'm4',
            chapter: 'Kap. 10.2',
            slides: 'S. 284–294',
            title: 'Dijkstra-Algorithmus (BLUE / GREEN / ORANGE) & Kürzeste Pfade',
            summary:
              'Single-Source Shortest Path mit BLUE (finalisiert), GREEN (Randmenge) und ORANGE (aktueller Kürzeste-Wege-Baum), Laufzeit O(|V|²) laut Skript und Verbot negativer Kanten.',
            examFocus: 'kritisch',
            drillCategory: 'graphs_design',
            labId: 'graph',
            videos: [],
            resources: [
              { type: 'slides', label: 'Skript Kap. 10.2 Dijkstra (S. 284–294)', url: MOODLE.scriptUpdated },
              { type: 'external', label: 'VisuAlgo: Single-Source Shortest Path', url: EXT.visualgoSssp }
            ]
          },
          {
            id: 't4_8',
            moduleId: 'm4',
            chapter: 'Kap. 10.4–10.5',
            slides: 'S. 301–316',
            title: 'Graphdurchläufe (DFS / BFS) & Minimale Spannbäume (Kruskal)',
            summary:
              'Tiefensuche (rekursiv/Stack) vs. Breitensuche (Queue, kürzeste ungewichtete Pfade) in O(|V|+|E|); Kruskal-Greedy-Algorithmus zur Bestimmung minimaler Spannbäume ohne Zyklen.',
            examFocus: 'sehr hoch',
            drillCategory: 'graphs_design',
            labId: 'graph',
            videos: [
              {
                id: 'vo_15',
                label: 'Vorlesung 15',
                url: 'https://moodle.rwth-aachen.de/mod/lti/view.php?id=2484082'
              }
            ],
            resources: [
              { type: 'slides', label: 'Skript Kap. 10.4–10.5 (S. 301–316)', url: MOODLE.scriptUpdated },
              { type: 'external', label: 'VisuAlgo: DFS & BFS', url: EXT.visualgoDfsBfs },
              { type: 'external', label: 'VisuAlgo: Minimum Spanning Tree', url: EXT.visualgoMst }
            ]
          },
          {
            id: 't4_9',
            moduleId: 'm4',
            chapter: 'Kap. 11',
            slides: 'S. 317–353',
            title: 'Algorithmenentwurf: Rekursion, Backtracking, Greedy, Heuristiken, DP & B&B',
            summary:
              'Rekursion vs. Iteration, Backtracking (z. B. N-Damen), kombinatorische Optimierung (TSP, Rucksack), Greedy-Heuristiken, Dynamische Programmierung (Optimalitätsprinzip) & Branch-and-Bound.',
            examFocus: 'sehr hoch',
            drillCategory: 'graphs_design',
            labId: null,
            videos: [],
            resources: [
              { type: 'slides', label: 'Skript Kap. 11 (S. 317–353)', url: MOODLE.scriptUpdated },
              { type: 'slides', label: 'Folien der Vorlesung (aktualisiert)', url: MOODLE.slidesUpdated },
              { type: 'moodle', label: 'Programmieraufgabe MNIST (Part 1–4)', url: MOODLE.mnistSection }
            ]
          }
        ]
      }
    ],
    kgues: [
      {
        id: 'kgue_01',
        num: 1,
        moduleId: 'm1',
        status: 'available',
        title: 'Übung 01: Einführung in C & printf',
        tasks:
          '1.V.a Liste Quadratzahlen · 1.V.b printf Format · 1.P.a Fehlerbehebung · 1.P.d durcheinander geraten · 1.N.a Fakultätsfunktion (10 P.) · 1.N.b Buchstabenzähler (10 P.)',
        note: '',
        sectionUrl: 'https://moodle.rwth-aachen.de/course/view.php?id=61111&section=3',
        sheetUrl: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2415284',
        solutionUrl: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2415295',
        codeUrl: 'https://moodle.rwth-aachen.de/mod/folder/view.php?id=2415296'
      },
      {
        id: 'kgue_02',
        num: 2,
        moduleId: 'm1',
        status: 'available',
        title: 'Übung 02: Kontrollstrukturen, Schleifen & Ausdrücke',
        tasks:
          '2.V.a–c printf & Schleifen · 2.P.a eTest Ausdrücke · 2.P.b Buchstabenraten · 2.P.c–d Sterne & Einmaleins · 2.N.a–d eTest, Quersumme, Minimum, Zweierpotenz (je 5 P.)',
        note: '',
        sectionUrl: 'https://moodle.rwth-aachen.de/course/view.php?id=61111&section=4',
        sheetUrl: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2415300',
        solutionUrl: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2415316',
        codeUrl: 'https://moodle.rwth-aachen.de/mod/folder/view.php?id=2415317'
      },
      {
        id: 'kgue_03',
        num: 3,
        moduleId: 'm1',
        status: 'available',
        title: 'Übung 03: Präprozessor, Shift- & Bitoperatoren',
        tasks:
          '3.V.a–c scanf, Präprozessor, Spiegelschrift · 3.P.a–d eTests, Verzweigungen, Caesar-Chiffre · 3.N.a Shiftoperatoren (1 P.) · 3.N.b Bitoperatoren (4 P.) · 3.N.c Hex-Codierung (20 P.)',
        note: '',
        sectionUrl: 'https://moodle.rwth-aachen.de/course/view.php?id=61111&section=5',
        sheetUrl: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2460939',
        solutionUrl: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2460899',
        codeUrl: 'https://moodle.rwth-aachen.de/mod/folder/view.php?id=2460787'
      },
      {
        id: 'kgue_04',
        num: 4,
        moduleId: 'm2',
        status: 'available',
        title: 'Übung 04: Scope, Call-by-Reference, struct & Polymorphie',
        tasks:
          '4.V.a–d Scope, Call-by-Value/Ref, struct, Polymorphie · 4.P.a–d swap, struct Partei, Messreihen · 4.N.a–c Fehlerkorrektur swap, Benutzerverwaltung, Polymorphie',
        note: '',
        sectionUrl: 'https://moodle.rwth-aachen.de/course/view.php?id=61111&section=6',
        sheetUrl: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2415350',
        solutionUrl: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2415364',
        codeUrl: 'https://moodle.rwth-aachen.de/mod/folder/view.php?id=2415365'
      },
      {
        id: 'kgue_05',
        num: 5,
        moduleId: 'm2',
        status: 'available',
        title: 'Übung 05: Zeiger, Lambdas, C++-Klassen & BYTE-Bitops',
        tasks:
          '5.V.a–c Zeiger, Lambda, komplexe Zahlen · 5.P.a–d Referenzen, Wert-Capture, C-Modul · 5.N.a Zeiger/Arrays (5 P.) · 5.N.b Referenz-Capture (4 P.) · 5.N.c C++-Klasse (8 P.) · 5.N.d BYTE-Bitops (7 P.)',
        note: '',
        sectionUrl: 'https://moodle.rwth-aachen.de/course/view.php?id=61111&section=7',
        sheetUrl: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2467876',
        solutionUrl: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2467895',
        codeUrl: 'https://moodle.rwth-aachen.de/mod/folder/view.php?id=2467896'
      },
      {
        id: 'kgue_06',
        num: 6,
        moduleId: 'm3',
        status: 'available',
        title: 'Übung 06: O-Notation, Binäre Suche & fastpow',
        tasks:
          '6.V.a–c Laufzeit & O-Notation eTests · 6.P.a Rechenregeln O-Notation · 6.P.b Beweis für c und n₀ · 6.P.c Binäre Suche · 6.N.d fastpow (10 P.)',
        note: '',
        sectionUrl: 'https://moodle.rwth-aachen.de/course/view.php?id=61111&section=8',
        sheetUrl: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2415372',
        solutionUrl: 'https://moodle.rwth-aachen.de/mod/resource/view.php?id=2415386',
        codeUrl: 'https://moodle.rwth-aachen.de/mod/folder/view.php?id=2415387'
      },
      {
        id: 'kgue_07',
        num: 7,
        moduleId: 'm3',
        status: 'available',
        title: 'Übung 07: Sortieralgorithmen (Quicksort 7.2 & Min-Heapsort)',
        tasks:
          '7.V.a–b Sortieren & Stringvergleich · 7.P.a.1 Quicksort [5,2,8,1,7] · 7.P.a.2 Min-Heapsort [56,27,22,95,79,45,45,96] · 7.P.b Stabilität · 7.P.c Parteidatenbank · 7.N.b Telefonliste (10 P.) · 7.N.c Speicherabbild (4 P.)',
        note: 'Aufgabenblatt, Musterlösung & Quellcode (QuickSort_ausSkript.c) im Moodle-Abschnitt Übung 07',
        sectionUrl: 'https://moodle.rwth-aachen.de/course/view.php?id=61111&section=9',
        sheetUrl: null,
        solutionUrl: null,
        codeUrl: null
      },
      {
        id: 'kgue_08',
        num: 8,
        moduleId: 'm4',
        status: 'upcoming',
        title: 'Übung 08: Lineare Datenstrukturen (Listen, Stacks, Queues)',
        tasks:
          'Verkettete Listen (init, isEmpty, appendLast, insertBefore, Speicherabbild) · Stack (LIFO) & Queue (FIFO)',
        note: 'Vorgriff über Trainer & Labor abgedeckt; aktuelles Blatt folgt in Moodle',
        sectionUrl: 'https://moodle.rwth-aachen.de/course/view.php?id=61111&section=10',
        sheetUrl: null,
        solutionUrl: null,
        codeUrl: null
      },
      {
        id: 'kgue_09',
        num: 9,
        moduleId: 'm4',
        status: 'upcoming',
        title: 'Übung 09: Bäume, BST & AVL-Bäume',
        tasks:
          'Baumdurchläufe (Pre-/In-/Postorder, Laufzeitstack) · Binäre Suchbäume (BST, Blätter) & AVL-Rotationen (Kap. 9.4)',
        note: 'Vorgriff über Trainer & Labor abgedeckt; aktuelles Blatt folgt in Moodle',
        sectionUrl: 'https://moodle.rwth-aachen.de/course/view.php?id=61111&section=11',
        sheetUrl: null,
        solutionUrl: null,
        codeUrl: null
      },
      {
        id: 'kgue_10',
        num: 10,
        moduleId: 'm4',
        status: 'upcoming',
        title: 'Übung 10: Graphen (Adjazenzmatrix, DFS/BFS & Dijkstra)',
        tasks:
          'Grapheigenschaften (Zusammenhang, Zyklenfreiheit, Baum) · Adjazenzmatrix/-liste · DFS, BFS (Queue) & Dijkstra',
        note: 'Vorgriff über Trainer & Labor abgedeckt; aktuelles Blatt folgt in Moodle',
        sectionUrl: 'https://moodle.rwth-aachen.de/course/view.php?id=61111&section=12',
        sheetUrl: null,
        solutionUrl: null,
        codeUrl: null
      },
      {
        id: 'kgue_11',
        num: 11,
        moduleId: 'm4',
        status: 'upcoming',
        title: 'Übung 11: Spannbäume (Kruskal), Speicherabbild & Algorithmenentwurf',
        tasks:
          'Minimaler/Maximaler Spannbaum (Kruskal) · Speicherabbild (Stack/Heap/malloc) · Rekursion vs. Iteration (Stack) & Backtracking',
        note: 'Vorgriff über Trainer & Labor abgedeckt; aktuelles Blatt folgt in Moodle',
        sectionUrl: 'https://moodle.rwth-aachen.de/course/view.php?id=61111&section=13',
        sheetUrl: null,
        solutionUrl: null,
        codeUrl: null
      },
      {
        id: 'kgue_12',
        num: 12,
        moduleId: 'm4',
        status: 'upcoming',
        title: 'Übung 12 (Probeklausur)',
        tasks:
          'Dynexite-Übungsklausur (90 Min., Teil 1 Theorie/Algorithmen + Teil 2 C/C++-Lückencode & Codescape)',
        note: 'Folgt in Moodle',
        sectionUrl: 'https://moodle.rwth-aachen.de/course/view.php?id=61111&section=14',
        sheetUrl: null,
        solutionUrl: null,
        codeUrl: null
      }
    ]
  };

  root.GGI1.SYLLABUS = SYLLABUS;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { SYLLABUS };
  }
})(typeof window !== 'undefined' ? window : globalThis);
