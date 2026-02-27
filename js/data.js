// ===== OneSheet - Data Model =====
window.OS = window.OS || {};

OS.Data = (function () {
  'use strict';

  // --- Quality display mapping ---
  var QUALITY_DISPLAY = {
    '': '',
    'm': '\u2013',         // –
    '7': '7',
    'maj7': '\u25B37',    // △7
    'm7': '\u20137',      // –7
    'dim': '\u00B0',      // °
    'dim7': '\u00B07',    // °7
    'hdim7': '\u00F87',   // ø7
    'aug': '+',
    '6': '6',
    'm6': '\u20136',      // –6
    'sus4': 'sus4',
    'sus2': 'sus2',
    '9': '9',
    'm9': '\u20139',      // –9
    'maj9': '\u25B39',    // △9
    '13': '13',
    'm13': '\u201313',    // –13
    'maj13': '\u25B313'   // △13
  };

  // Reverse mapping: display -> internal code
  var DISPLAY_TO_QUALITY = {};
  Object.keys(QUALITY_DISPLAY).forEach(function (k) {
    if (k) DISPLAY_TO_QUALITY[QUALITY_DISPLAY[k]] = k;
  });

  // --- Alteration display mapping ---
  var ALT_DISPLAY = {
    'b5': '\u266D5',      // ♭5
    '#5': '\u266F5',      // ♯5
    'b9': '\u266D9',      // ♭9
    '#9': '\u266F9',      // ♯9
    '#11': '\u266F11',    // ♯11
    'b13': '\u266D13',    // ♭13
    'add9': 'add9',
    'add11': 'add11',
    'add13': 'add13'
  };

  // --- Quality codes ordered for parsing (longest first) ---
  var QUALITY_PARSE_ORDER = [
    'hdim7', 'maj13', 'maj7', 'maj9', 'dim7', 'sus4', 'sus2',
    'aug', 'dim', 'm13', 'm7', 'm9', 'm6', '13', 'm', '9', '7', '6'
  ];

  // --- Alteration codes ordered for parsing (longest first) ---
  var ALT_PARSE_ORDER = [
    'add13', 'add11', 'add9', 'b13', '#11', '#9', 'b9', '#5', 'b5'
  ];

  // --- Roman numeral regex (longest first) ---
  var ROMAN_UPPER = ['VII', 'VI', 'V', 'IV', 'III', 'II', 'I'];
  var ROMAN_LOWER = ['vii', 'vi', 'v', 'iv', 'iii', 'ii', 'i'];
  var ROMAN_ALL = ROMAN_UPPER.concat(ROMAN_LOWER);

  // --- ID generation ---
  function generateId() {
    var arr = new Uint8Array(4);
    crypto.getRandomValues(arr);
    return Array.from(arr, function (b) {
      return b.toString(16).padStart(2, '0');
    }).join('');
  }

  // --- Factory functions ---
  function createSong(overrides) {
    var now = Date.now();
    var song = {
      id: generateId(),
      title: 'Untitled',
      arranger: '',
      bpm: 120,
      timeSignature: [4, 4],
      key: 'C',
      measuresPerLine: 4,
      showHints: false,
      measures: [],
      createdAt: now,
      updatedAt: now
    };
    if (overrides) {
      Object.keys(overrides).forEach(function (k) {
        song[k] = overrides[k];
      });
    }
    // Ensure at least some measures
    if (song.measures.length === 0) {
      for (var i = 0; i < 32; i++) {
        song.measures.push(createMeasure());
      }
    }
    return song;
  }

  // Section labels
  var SECTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'Intro', 'Outro', 'Bridge', 'Verse', 'Chorus'];

  function createMeasure(chords) {
    return { chords: chords ? chords.slice() : [], section: '', coda: false };
  }

  function createChord(root, quality, alterations, beats) {
    return {
      root: root || 'I',
      accidental: '',
      quality: quality || '',
      alterations: alterations ? alterations.slice() : [],
      beats: beats || 4
    };
  }

  function cloneSong(song) {
    var copy = JSON.parse(JSON.stringify(song));
    copy.id = generateId();
    copy.title = song.title + ' (copy)';
    copy.createdAt = Date.now();
    copy.updatedAt = Date.now();
    return copy;
  }

  function totalBeats(timeSignature) {
    return timeSignature[0];
  }

  // --- Display string generation ---
  function qualityToDisplay(quality) {
    return QUALITY_DISPLAY[quality] !== undefined ? QUALITY_DISPLAY[quality] : quality;
  }

  function altToDisplay(alt) {
    return ALT_DISPLAY[alt] || alt;
  }

  function chordToDisplayString(chord) {
    var s = '';
    if (chord.accidental === 'b') s += '\u266D';      // ♭
    else if (chord.accidental === '#') s += '\u266F';  // ♯
    s += chord.root;
    s += qualityToDisplay(chord.quality);
    if (chord.alterations && chord.alterations.length > 0) {
      s += chord.alterations.map(altToDisplay).join('');
    }
    return s;
  }

  // --- Chord string for text file export (plain ASCII, typeable) ---
  function chordToTextString(chord) {
    var s = '';
    if (chord.accidental) s += chord.accidental; // 'b' or '#'
    s += chord.root;
    if (chord.quality) s += chord.quality;        // e.g. 'm7', 'maj7', 'hdim7'
    if (chord.alterations && chord.alterations.length > 0) {
      chord.alterations.forEach(function (a) {
        s += '(' + a + ')';                       // e.g. (b5), (#9)
      });
    }
    return s;
  }

  // --- Chord string parsing ---
  // Normalize display symbols back to internal codes
  function normalizeChordStr(str) {
    return str
      .replace(/\u25B3/g, 'maj')   // △ -> maj
      .replace(/\u00F8/g, 'hdim')  // ø -> hdim
      .replace(/\u00B0/g, 'dim')   // ° -> dim
      .replace(/\u266D/g, 'b')     // ♭ -> b
      .replace(/\u266F/g, '#')     // ♯ -> #
      .replace(/\u2013/g, 'm');    // – -> m (en-dash for minor)
  }

  function parseChordString(str) {
    if (!str || !str.trim()) return null;
    str = str.trim();

    // Extract beat suffix e.g. ":2"
    var beats = null;
    var colonIdx = str.lastIndexOf(':');
    if (colonIdx > 0) {
      var beatStr = str.substring(colonIdx + 1);
      var parsed = parseInt(beatStr, 10);
      if (!isNaN(parsed) && parsed > 0) {
        beats = parsed;
        str = str.substring(0, colonIdx);
      }
    }

    // Normalize display symbols
    str = normalizeChordStr(str);

    // Extract accidental prefix
    var accidental = '';
    if (str.charAt(0) === 'b' || str.charAt(0) === '#') {
      // Check if this is an accidental (followed by a Roman numeral)
      var rest = str.substring(1);
      var hasRoman = ROMAN_ALL.some(function (r) { return rest.indexOf(r) === 0; });
      if (hasRoman) {
        accidental = str.charAt(0);
        str = rest;
      }
    }

    // Extract Roman numeral root
    var root = '';
    for (var i = 0; i < ROMAN_ALL.length; i++) {
      if (str.indexOf(ROMAN_ALL[i]) === 0) {
        root = ROMAN_ALL[i];
        str = str.substring(root.length);
        break;
      }
    }
    if (!root) return null;

    // Remove parentheses if present
    str = str.replace(/[()]/g, '');

    // Parse quality (longest match first)
    var quality = '';
    for (var q = 0; q < QUALITY_PARSE_ORDER.length; q++) {
      if (str.indexOf(QUALITY_PARSE_ORDER[q]) === 0) {
        quality = QUALITY_PARSE_ORDER[q];
        str = str.substring(quality.length);
        break;
      }
    }

    // Parse alterations
    var alterations = [];
    var safety = 20;
    while (str.length > 0 && safety-- > 0) {
      var matched = false;
      // Remove leading commas or whitespace
      str = str.replace(/^[,\s]+/, '');
      for (var a = 0; a < ALT_PARSE_ORDER.length; a++) {
        if (str.indexOf(ALT_PARSE_ORDER[a]) === 0) {
          alterations.push(ALT_PARSE_ORDER[a]);
          str = str.substring(ALT_PARSE_ORDER[a].length);
          matched = true;
          break;
        }
      }
      if (!matched) break;
    }

    return {
      root: root,
      accidental: accidental,
      quality: quality,
      alterations: alterations,
      beats: beats || 4
    };
  }

  // --- Redistribute beats evenly in a measure ---
  function redistributeBeats(measure, totalB) {
    var n = measure.chords.length;
    if (n === 0) return;
    var base = Math.floor(totalB / n);
    var remainder = totalB % n;
    measure.chords.forEach(function (chord, i) {
      chord.beats = base + (i < remainder ? 1 : 0);
    });
  }

  // --- Roman numeral to degree ---
  var ROMAN_TO_NUM = {
    'I': 1, 'II': 2, 'III': 3, 'IV': 4, 'V': 5, 'VI': 6, 'VII': 7,
    'i': 1, 'ii': 2, 'iii': 3, 'iv': 4, 'v': 5, 'vi': 6, 'vii': 7
  };

  function romanToNumber(roman) {
    return ROMAN_TO_NUM[roman] || 1;
  }

  return {
    QUALITY_DISPLAY: QUALITY_DISPLAY,
    QUALITY_PARSE_ORDER: QUALITY_PARSE_ORDER,
    ALT_DISPLAY: ALT_DISPLAY,
    ALT_PARSE_ORDER: ALT_PARSE_ORDER,
    ROMAN_ALL: ROMAN_ALL,
    ROMAN_UPPER: ROMAN_UPPER,
    ROMAN_LOWER: ROMAN_LOWER,
    ROMAN_TO_NUM: ROMAN_TO_NUM,
    SECTION_LABELS: SECTION_LABELS,
    generateId: generateId,
    createSong: createSong,
    createMeasure: createMeasure,
    createChord: createChord,
    cloneSong: cloneSong,
    totalBeats: totalBeats,
    qualityToDisplay: qualityToDisplay,
    altToDisplay: altToDisplay,
    chordToDisplayString: chordToDisplayString,
    chordToTextString: chordToTextString,
    normalizeChordStr: normalizeChordStr,
    parseChordString: parseChordString,
    redistributeBeats: redistributeBeats,
    romanToNumber: romanToNumber
  };
})();
