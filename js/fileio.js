// ===== OneSheet - File I/O =====
window.OS = window.OS || {};

OS.FileIO = (function () {
  'use strict';

  // --- Text format serialization ---
  function songToText(song) {
    var lines = [];

    // Frontmatter
    lines.push('---');
    lines.push('title: ' + song.title);
    if (song.arranger) lines.push('author: ' + song.arranger);
    lines.push('bpm: ' + song.bpm);
    lines.push('time: ' + song.timeSignature.join('/'));
    lines.push('key: ' + song.key);
    lines.push('---');
    lines.push('');

    // Measures
    var mpl = song.measuresPerLine;
    var totalB = OS.Data.totalBeats(song.timeSignature);

    for (var i = 0; i < song.measures.length; i += mpl) {
      // Check if any measure in this row starts a section or coda
      for (var k = i; k < Math.min(i + mpl, song.measures.length); k++) {
        if (song.measures[k].coda) {
          lines.push('');
          lines.push('[Coda]');
        }
        if (song.measures[k].section) {
          lines.push('');
          lines.push('[' + song.measures[k].section + ']');
        }
      }
      var row = [];
      for (var j = i; j < Math.min(i + mpl, song.measures.length); j++) {
        var measure = song.measures[j];
        if (measure.chords.length === 0) {
          row.push('  ');
        } else {
          var chordStrs = [];
          var allEven = areBeatsEven(measure, totalB);

          measure.chords.forEach(function (chord) {
            var s = OS.Data.chordToTextString(chord);
            if (!allEven) {
              s += ':' + chord.beats;
            }
            chordStrs.push(s);
          });

          row.push(' ' + chordStrs.join(' ') + ' ');
        }
      }
      lines.push('|' + row.join('|') + '|');
    }

    return lines.join('\n') + '\n';
  }

  function areBeatsEven(measure, totalBeats) {
    var n = measure.chords.length;
    if (n === 0) return true;
    var expected = Math.floor(totalBeats / n);
    var remainder = totalBeats % n;
    for (var i = 0; i < n; i++) {
      var exp = expected + (i < remainder ? 1 : 0);
      if (measure.chords[i].beats !== exp) return false;
    }
    return true;
  }

  // --- Text format parsing ---
  function textToSong(text) {
    var lines = text.split(/\r?\n/);
    var song = OS.Data.createSong({ measures: [] });

    // Parse frontmatter
    var inFrontmatter = false;
    var bodyStart = 0;

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (line === '---') {
        if (!inFrontmatter) {
          inFrontmatter = true;
          continue;
        } else {
          inFrontmatter = false;
          bodyStart = i + 1;
          break;
        }
      }
      if (inFrontmatter) {
        var colonIdx = line.indexOf(':');
        if (colonIdx > 0) {
          var key = line.substring(0, colonIdx).trim().toLowerCase();
          var val = line.substring(colonIdx + 1).trim();
          switch (key) {
            case 'title': song.title = val; break;
            case 'author':
            case 'arranger': song.arranger = val; break;
            case 'bpm': song.bpm = parseInt(val, 10) || 120; break;
            case 'time':
              var parts = val.split('/');
              if (parts.length === 2) {
                song.timeSignature = [parseInt(parts[0], 10) || 4, parseInt(parts[1], 10) || 4];
              }
              break;
            case 'key': song.key = val; break;
          }
        }
      }
    }

    // Parse body (measure lines)
    var totalB = OS.Data.totalBeats(song.timeSignature);
    var maxMpl = 0;
    var pendingSection = '';
    var pendingCoda = false;

    for (var b = bodyStart; b < lines.length; b++) {
      var line2 = lines[b].trim();
      if (!line2) continue;

      // Check for section markers like [A], [Intro], [Coda]
      var bracketMatch = line2.match(/^\[(.+)\]$/);
      if (bracketMatch) {
        var marker = bracketMatch[1];
        if (marker.toLowerCase() === 'coda') {
          pendingCoda = true;
        } else {
          pendingSection = marker;
        }
        continue;
      }

      if (line2.charAt(0) !== '|') continue;

      // Split by pipes
      var segments = line2.split('|');
      var measuresInLine = 0;

      for (var s = 0; s < segments.length; s++) {
        var seg = segments[s].trim();
        if (!seg) continue;

        var measure = OS.Data.createMeasure();

        // Apply pending section/coda to first measure in this line
        if (pendingSection && measuresInLine === 0) {
          measure.section = pendingSection;
          pendingSection = '';
        }
        if (pendingCoda && measuresInLine === 0) {
          measure.coda = true;
          pendingCoda = false;
        }

        // Split segment into chord tokens
        var tokens = seg.split(/\s+/).filter(function (t) { return t.length > 0; });

        tokens.forEach(function (token) {
          var chord = OS.Data.parseChordString(token);
          if (chord) {
            measure.chords.push(chord);
          }
        });

        // If no explicit beats were set, redistribute evenly
        var hasExplicitBeats = tokens.some(function (t) { return t.indexOf(':') > 0; });
        if (!hasExplicitBeats && measure.chords.length > 0) {
          OS.Data.redistributeBeats(measure, totalB);
        }

        song.measures.push(measure);
        measuresInLine++;
      }

      if (measuresInLine > maxMpl) maxMpl = measuresInLine;
    }

    // Set measures per line from the text
    if (maxMpl > 0) song.measuresPerLine = maxMpl;

    // If no measures were parsed, add defaults
    if (song.measures.length === 0) {
      for (var d = 0; d < 32; d++) {
        song.measures.push(OS.Data.createMeasure());
      }
    }

    return song;
  }

  // --- JSON format ---
  function songToJSON(song) {
    return JSON.stringify({ onesheet: 1, song: song }, null, 2);
  }

  function jsonToSong(jsonStr) {
    var data = JSON.parse(jsonStr);
    if (data.onesheet && data.song) {
      return data.song;
    }
    // Try parsing as a raw song object
    if (data.measures) {
      return data;
    }
    throw new Error('Invalid OneSheet JSON format');
  }

  // --- File download ---
  function downloadFile(content, filename, mimeType) {
    var blob = new Blob([content], { type: mimeType });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function exportText() {
    var song = OS.State.currentSong;
    if (!song) return;
    var text = songToText(song);
    var filename = sanitizeFilename(song.title) + '.txt';
    downloadFile(text, filename, 'text/plain');
    OS.UI.toast('Exported as text');
  }

  function exportJSON() {
    var song = OS.State.currentSong;
    if (!song) return;
    var json = songToJSON(song);
    var filename = sanitizeFilename(song.title) + '.onesheet.json';
    downloadFile(json, filename, 'application/json');
    OS.UI.toast('Exported as JSON');
  }

  function sanitizeFilename(name) {
    return (name || 'untitled').replace(/[^a-zA-Z0-9_\-\s]/g, '').replace(/\s+/g, '_').substring(0, 50);
  }

  // --- File upload ---
  function importFile(file) {
    var reader = new FileReader();
    reader.onload = function (e) {
      var content = e.target.result;
      try {
        var song;
        if (file.name.endsWith('.json') || content.trim().charAt(0) === '{') {
          song = jsonToSong(content);
        } else {
          song = textToSong(content);
        }
        // Give the imported song a new ID
        song.id = OS.Data.generateId();
        song.createdAt = Date.now();
        song.updatedAt = Date.now();

        OS.State.setSong(song);
        OS.Storage.saveSong(song);
        OS.Storage.setActiveSongId(song.id);
        OS.Render.renderMetadata();
        OS.Render.render();
        OS.Library.refresh();
        OS.UI.toast('Imported: ' + song.title);
      } catch (err) {
        console.error('Import error:', err);
        OS.UI.toast('Failed to import file: ' + err.message);
      }
    };
    reader.readAsText(file);
  }

  function init() {
    document.getElementById('export-text-btn').addEventListener('click', function () {
      exportText();
      OS.UI.closeSettings();
    });

    document.getElementById('export-json-btn').addEventListener('click', function () {
      exportJSON();
      OS.UI.closeSettings();
    });

    document.getElementById('import-btn').addEventListener('click', function () {
      document.getElementById('import-file').click();
    });

    document.getElementById('import-file').addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) {
        importFile(e.target.files[0]);
        e.target.value = ''; // Reset so same file can be imported again
      }
    });
  }

  return {
    songToText: songToText,
    textToSong: textToSong,
    songToJSON: songToJSON,
    jsonToSong: jsonToSong,
    exportText: exportText,
    exportJSON: exportJSON,
    importFile: importFile,
    init: init
  };
})();
