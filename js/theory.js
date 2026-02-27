// ===== OneSheet - Music Theory =====
window.OS = window.OS || {};

OS.Theory = (function () {
  'use strict';

  var NOTES_SHARP = ['C', 'C\u266F', 'D', 'D\u266F', 'E', 'F', 'F\u266F', 'G', 'G\u266F', 'A', 'A\u266F', 'B'];
  var NOTES_FLAT  = ['C', 'D\u266D', 'D', 'E\u266D', 'E', 'F', 'G\u266D', 'G', 'A\u266D', 'A', 'B\u266D', 'B'];

  // Internal note names for lookup (without unicode)
  var NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  var NOTE_NAMES_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

  // Keys that conventionally use flats
  var FLAT_KEYS = ['F', 'Fm', 'Bb', 'Bbm', 'Eb', 'Ebm', 'Ab', 'Abm', 'Db', 'Dbm', 'Gb', 'Gbm',
                   'Dm', 'Gm', 'Cm'];

  // Major scale intervals (semitones from root)
  var MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
  // Natural minor scale intervals
  var MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10];

  // All available keys for the dropdown
  var ALL_KEYS = [
    'C', 'Cm', 'C#', 'C#m',
    'Db', 'Dbm', 'D', 'Dm', 'D#m',
    'Eb', 'Ebm', 'E', 'Em',
    'F', 'Fm', 'F#', 'F#m',
    'Gb', 'Gbm', 'G', 'Gm', 'G#m',
    'Ab', 'Abm', 'A', 'Am', 'A#m',
    'Bb', 'Bbm', 'B', 'Bm'
  ];

  // Convert a note name to its semitone index (0-11)
  function noteToIndex(noteName) {
    // Normalize: strip unicode, handle flats and sharps
    var n = noteName.replace(/\u266D/g, 'b').replace(/\u266F/g, '#');
    var idx = NOTE_NAMES.indexOf(n);
    if (idx >= 0) return idx;
    idx = NOTE_NAMES_FLAT.indexOf(n);
    if (idx >= 0) return idx;
    // Try case insensitive
    for (var i = 0; i < NOTE_NAMES.length; i++) {
      if (NOTE_NAMES[i].toLowerCase() === n.toLowerCase()) return i;
      if (NOTE_NAMES_FLAT[i].toLowerCase() === n.toLowerCase()) return i;
    }
    return 0; // Default to C
  }

  function usesFlats(key) {
    return FLAT_KEYS.indexOf(key) >= 0;
  }

  // Resolve a chord to its actual note name given a key
  function resolveChordName(chord, key) {
    if (!key || !chord || !chord.root) return '';

    var isMinor = key.endsWith('m') && key.length > 1;
    var rootNote = isMinor ? key.slice(0, -1) : key;
    var scale = isMinor ? MINOR_SCALE : MAJOR_SCALE;

    var degree = OS.Data.romanToNumber(chord.root);
    if (degree < 1 || degree > 7) return '';

    var semitones = scale[degree - 1];

    // Apply accidental on the Roman numeral
    if (chord.accidental === 'b') semitones -= 1;
    else if (chord.accidental === '#') semitones += 1;

    // Wrap semitones
    semitones = ((semitones % 12) + 12) % 12;

    var keyIndex = noteToIndex(rootNote);
    var noteIndex = (keyIndex + semitones) % 12;

    var noteNames = usesFlats(key) ? NOTES_FLAT : NOTES_SHARP;
    var noteName = noteNames[noteIndex];

    // Append quality display
    var qualityDisp = OS.Data.qualityToDisplay(chord.quality);
    var altDisp = '';
    if (chord.alterations && chord.alterations.length > 0) {
      altDisp = chord.alterations.map(OS.Data.altToDisplay).join('');
    }

    return noteName + qualityDisp + altDisp;
  }

  // Format a key name with proper unicode symbols
  function formatKeyName(key) {
    return key.replace(/b/g, '\u266D').replace(/#/g, '\u266F');
  }

  return {
    NOTES_SHARP: NOTES_SHARP,
    NOTES_FLAT: NOTES_FLAT,
    ALL_KEYS: ALL_KEYS,
    MAJOR_SCALE: MAJOR_SCALE,
    MINOR_SCALE: MINOR_SCALE,
    noteToIndex: noteToIndex,
    usesFlats: usesFlats,
    resolveChordName: resolveChordName,
    formatKeyName: formatKeyName
  };
})();
