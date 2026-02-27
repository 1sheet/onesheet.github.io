// ===== OneSheet - Editor =====
window.OS = window.OS || {};

OS.Editor = (function () {
  'use strict';

  // --- Click handling ---
  function handleMeasureClick(e) {
    var measureEl = e.target.closest('.measure');
    if (!measureEl) return;

    var measureIdx = parseInt(measureEl.dataset.index, 10);
    var song = OS.State.currentSong;
    if (!song || measureIdx < 0 || measureIdx >= song.measures.length) return;

    // Check if a chord slot was clicked
    var slotEl = e.target.closest('.chord-slot');
    if (slotEl) {
      var chordIdx = parseInt(slotEl.dataset.chordIndex, 10);
      OS.State.selectChord(measureIdx, chordIdx);
    } else {
      // Clicked on measure but not on a chord
      var measure = song.measures[measureIdx];
      if (measure.chords.length > 0) {
        OS.State.selectMeasure(measureIdx);
      } else {
        // Empty measure: start editing with a new chord
        OS.State.pushUndo();
        var totalB = OS.Data.totalBeats(song.timeSignature);
        measure.chords.push(OS.Data.createChord('I', '', [], totalB));
        OS.State.selectChord(measureIdx, 0);
        OS.Storage.scheduleSave();
      }
    }
    OS.Render.render();
  }

  // --- Keyboard handling ---
  function handleKeyDown(e) {
    var song = OS.State.currentSong;
    if (!song) return;

    // Don't intercept when typing in input fields
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') {
      return;
    }

    // Undo/redo
    if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
      e.preventDefault();
      if (e.shiftKey) {
        OS.State.redo();
      } else {
        OS.State.undo();
      }
      OS.Render.render();
      OS.Storage.scheduleSave();
      return;
    }

    var mode = OS.State.editMode;

    if (mode === 'BROWSE') {
      handleBrowseKey(e, song);
    } else if (mode === 'MEASURE_SELECTED') {
      handleMeasureSelectedKey(e, song);
    } else if (mode === 'CHORD_EDITING') {
      handleChordEditingKey(e, song);
    }
  }

  function handleBrowseKey(e, song) {
    // In browse mode, start navigation with arrow keys
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' ||
        e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      OS.State.selectMeasure(0);
      OS.Render.render();
    }
  }

  function handleMeasureSelectedKey(e, song) {
    var idx = OS.State.selectedMeasureIndex;

    switch (e.key) {
      case 'ArrowRight':
      case 'Tab':
        e.preventDefault();
        if (idx < song.measures.length - 1) {
          OS.State.selectMeasure(idx + 1);
        }
        break;

      case 'ArrowLeft':
        e.preventDefault();
        if (idx > 0) {
          OS.State.selectMeasure(idx - 1);
        }
        break;

      case 'ArrowDown':
        e.preventDefault();
        var nextRow = idx + song.measuresPerLine;
        if (nextRow < song.measures.length) {
          OS.State.selectMeasure(nextRow);
        }
        break;

      case 'ArrowUp':
        e.preventDefault();
        var prevRow = idx - song.measuresPerLine;
        if (prevRow >= 0) {
          OS.State.selectMeasure(prevRow);
        }
        break;

      case 'Enter':
        e.preventDefault();
        enterEditing(song, idx);
        break;

      case 'Escape':
        e.preventDefault();
        OS.State.deselect();
        break;

      case 'Delete':
      case 'Backspace':
        e.preventDefault();
        deleteLastChordInMeasure(song, idx);
        break;

      default:
        // If it's a Roman numeral character, start chord input
        if (isRomanChar(e.key)) {
          e.preventDefault();
          enterEditing(song, idx);
          OS.State.inputBuffer = e.key.toUpperCase();
          applyInputBuffer(song);
        } else if (e.key === 'b' || e.key === '#') {
          // Accidental start
          e.preventDefault();
          enterEditing(song, idx);
          OS.State.inputBuffer = e.key;
        }
        break;
    }
    OS.Render.render();
  }

  function handleChordEditingKey(e, song) {
    var mIdx = OS.State.selectedMeasureIndex;
    var cIdx = OS.State.selectedChordIndex;
    var measure = song.measures[mIdx];

    switch (e.key) {
      case 'Escape':
        e.preventDefault();
        OS.State.inputBuffer = '';
        OS.State.selectMeasure(mIdx);
        break;

      case 'Enter':
        e.preventDefault();
        commitInput();
        // Move to next measure
        if (mIdx < song.measures.length - 1) {
          var nextMeasure = song.measures[mIdx + 1];
          if (nextMeasure.chords.length > 0) {
            OS.State.selectChord(mIdx + 1, 0);
          } else {
            OS.State.selectMeasure(mIdx + 1);
          }
        } else {
          OS.State.selectMeasure(mIdx);
        }
        break;

      case ' ':
        e.preventDefault();
        commitInput();
        // Add next chord in same measure
        addChordToMeasure(song, mIdx);
        break;

      case 'Tab':
        e.preventDefault();
        commitInput();
        if (e.shiftKey) {
          // Previous chord or measure
          if (cIdx > 0) {
            OS.State.selectChord(mIdx, cIdx - 1);
          } else if (mIdx > 0) {
            var prevM = song.measures[mIdx - 1];
            if (prevM.chords.length > 0) {
              OS.State.selectChord(mIdx - 1, prevM.chords.length - 1);
            } else {
              OS.State.selectMeasure(mIdx - 1);
            }
          }
        } else {
          // Next chord or measure
          if (measure && cIdx < measure.chords.length - 1) {
            OS.State.selectChord(mIdx, cIdx + 1);
          } else if (mIdx < song.measures.length - 1) {
            var nextM2 = song.measures[mIdx + 1];
            if (nextM2.chords.length > 0) {
              OS.State.selectChord(mIdx + 1, 0);
            } else {
              OS.State.selectMeasure(mIdx + 1);
            }
          }
        }
        break;

      case 'Delete':
      case 'Backspace':
        e.preventDefault();
        if (OS.State.inputBuffer.length > 0) {
          OS.State.inputBuffer = OS.State.inputBuffer.slice(0, -1);
          if (OS.State.inputBuffer.length === 0 && measure && measure.chords[cIdx]) {
            // Buffer emptied: delete the chord
            OS.State.pushUndo();
            measure.chords.splice(cIdx, 1);
            OS.Data.redistributeBeats(measure, OS.Data.totalBeats(song.timeSignature));
            if (measure.chords.length === 0) {
              OS.State.selectMeasure(mIdx);
            } else {
              var newIdx = Math.min(cIdx, measure.chords.length - 1);
              OS.State.selectChord(mIdx, newIdx);
            }
            OS.Storage.scheduleSave();
          } else if (OS.State.inputBuffer.length > 0) {
            // Re-apply the shortened buffer
            applyInputBuffer(song);
          }
        } else if (measure && measure.chords[cIdx]) {
          // Delete current chord
          OS.State.pushUndo();
          measure.chords.splice(cIdx, 1);
          OS.Data.redistributeBeats(measure, OS.Data.totalBeats(song.timeSignature));
          if (measure.chords.length === 0) {
            OS.State.selectMeasure(mIdx);
          } else {
            var newIdx2 = Math.min(cIdx, measure.chords.length - 1);
            OS.State.selectChord(mIdx, newIdx2);
          }
          OS.Storage.scheduleSave();
        }
        break;

      default:
        if (isRomanChar(e.key) || e.key === 'b' || e.key === '#') {
          e.preventDefault();
          var ch = isRomanChar(e.key) ? e.key.toUpperCase() : e.key;
          OS.State.inputBuffer += ch;
          applyInputBuffer(song);
        }
        break;
    }
    OS.Render.render();
  }

  // --- Helper functions ---
  function isRomanChar(ch) {
    return 'IiVv'.indexOf(ch) >= 0;
  }

  function enterEditing(song, measureIdx) {
    var measure = song.measures[measureIdx];
    OS.State.pushUndo();
    if (measure.chords.length === 0) {
      var totalB = OS.Data.totalBeats(song.timeSignature);
      measure.chords.push(OS.Data.createChord('I', '', [], totalB));
      OS.State.selectChord(measureIdx, 0);
    } else {
      OS.State.selectChord(measureIdx, 0);
    }
    OS.State.inputBuffer = '';
  }

  function addChordToMeasure(song, measureIdx) {
    var measure = song.measures[measureIdx];
    var totalB = OS.Data.totalBeats(song.timeSignature);

    if (measure.chords.length >= totalB) {
      // Can't add more chords than beats
      OS.UI.toast('Maximum chords for this time signature');
      return;
    }

    OS.State.pushUndo();
    measure.chords.push(OS.Data.createChord('I', '', [], 1));
    OS.Data.redistributeBeats(measure, totalB);
    OS.State.selectChord(measureIdx, measure.chords.length - 1);
    OS.Storage.scheduleSave();
  }

  function commitInput() {
    OS.State.inputBuffer = '';
  }

  function applyInputBuffer(song) {
    var buffer = OS.State.inputBuffer;
    if (!buffer) return;

    var mIdx = OS.State.selectedMeasureIndex;
    var cIdx = OS.State.selectedChordIndex;
    if (mIdx === null || cIdx === null) return;

    var measure = song.measures[mIdx];
    if (!measure || !measure.chords[cIdx]) return;

    var parsed = OS.Data.parseChordString(buffer);
    if (parsed) {
      var chord = measure.chords[cIdx];
      chord.root = parsed.root;
      chord.accidental = parsed.accidental;
      chord.quality = parsed.quality;
      chord.alterations = parsed.alterations;
      OS.Storage.scheduleSave();
    }
  }

  function deleteLastChordInMeasure(song, measureIdx) {
    var measure = song.measures[measureIdx];
    if (measure.chords.length === 0) return;

    OS.State.pushUndo();
    measure.chords.pop();
    OS.Data.redistributeBeats(measure, OS.Data.totalBeats(song.timeSignature));
    OS.Storage.scheduleSave();
  }

  // --- Public API for toolbar to call ---
  function setQuality(quality) {
    var chord = OS.State.getSelectedChord();
    if (!chord) return;

    OS.State.pushUndo();
    // Toggle: if already set, clear it
    chord.quality = (chord.quality === quality) ? '' : quality;
    OS.Render.render();
    OS.Storage.scheduleSave();
  }

  function toggleAlteration(alt) {
    var chord = OS.State.getSelectedChord();
    if (!chord) return;

    OS.State.pushUndo();
    var idx = chord.alterations.indexOf(alt);
    if (idx >= 0) {
      chord.alterations.splice(idx, 1);
    } else {
      chord.alterations.push(alt);
    }
    OS.Render.render();
    OS.Storage.scheduleSave();
  }

  function adjustBeat(delta) {
    var song = OS.State.currentSong;
    var chord = OS.State.getSelectedChord();
    if (!chord || !song) return;

    var mIdx = OS.State.selectedMeasureIndex;
    var cIdx = OS.State.selectedChordIndex;
    var measure = song.measures[mIdx];
    if (!measure || measure.chords.length < 2) return;

    // Find neighbor to steal/give beats
    var neighborIdx = (delta > 0) ? cIdx + 1 : cIdx - 1;
    if (neighborIdx < 0) neighborIdx = cIdx + 1;
    if (neighborIdx >= measure.chords.length) neighborIdx = cIdx - 1;
    if (neighborIdx < 0 || neighborIdx >= measure.chords.length) return;

    var neighbor = measure.chords[neighborIdx];
    if (delta > 0 && neighbor.beats <= 1) return;
    if (delta < 0 && chord.beats <= 1) return;

    OS.State.pushUndo();
    chord.beats += delta;
    neighbor.beats -= delta;
    OS.Render.render();
    OS.Storage.scheduleSave();
  }

  function deleteCurrentChord() {
    var song = OS.State.currentSong;
    if (!song) return;

    var mIdx = OS.State.selectedMeasureIndex;
    var cIdx = OS.State.selectedChordIndex;
    if (mIdx === null) return;

    var measure = song.measures[mIdx];
    if (!measure) return;

    if (cIdx !== null && measure.chords[cIdx]) {
      OS.State.pushUndo();
      measure.chords.splice(cIdx, 1);
      OS.Data.redistributeBeats(measure, OS.Data.totalBeats(song.timeSignature));
      if (measure.chords.length === 0) {
        OS.State.selectMeasure(mIdx);
      } else {
        OS.State.selectChord(mIdx, Math.min(cIdx, measure.chords.length - 1));
      }
    } else if (measure.chords.length > 0) {
      OS.State.pushUndo();
      measure.chords.pop();
      OS.Data.redistributeBeats(measure, OS.Data.totalBeats(song.timeSignature));
    }
    OS.Render.render();
    OS.Storage.scheduleSave();
  }

  function clearMeasure() {
    var song = OS.State.currentSong;
    var mIdx = OS.State.selectedMeasureIndex;
    if (!song || mIdx === null) return;

    var measure = song.measures[mIdx];
    if (!measure || measure.chords.length === 0) return;

    OS.State.pushUndo();
    measure.chords = [];
    OS.State.selectMeasure(mIdx);
    OS.Render.render();
    OS.Storage.scheduleSave();
  }

  function navigatePrev() {
    var mIdx = OS.State.selectedMeasureIndex;
    var cIdx = OS.State.selectedChordIndex;
    var song = OS.State.currentSong;
    if (!song || mIdx === null) return;

    if (cIdx !== null && cIdx > 0) {
      OS.State.selectChord(mIdx, cIdx - 1);
    } else if (mIdx > 0) {
      var prevM = song.measures[mIdx - 1];
      if (prevM.chords.length > 0) {
        OS.State.selectChord(mIdx - 1, prevM.chords.length - 1);
      } else {
        OS.State.selectMeasure(mIdx - 1);
      }
    }
    OS.Render.render();
  }

  function navigateNext() {
    var mIdx = OS.State.selectedMeasureIndex;
    var cIdx = OS.State.selectedChordIndex;
    var song = OS.State.currentSong;
    if (!song || mIdx === null) return;

    var measure = song.measures[mIdx];
    if (cIdx !== null && measure && cIdx < measure.chords.length - 1) {
      OS.State.selectChord(mIdx, cIdx + 1);
    } else if (mIdx < song.measures.length - 1) {
      var nextM = song.measures[mIdx + 1];
      if (nextM.chords.length > 0) {
        OS.State.selectChord(mIdx + 1, 0);
      } else {
        OS.State.selectMeasure(mIdx + 1);
      }
    }
    OS.Render.render();
  }

  function insertMeasure() {
    var song = OS.State.currentSong;
    if (!song) return;

    var mIdx = OS.State.selectedMeasureIndex;
    if (mIdx === null) {
      // No selection: append to end
      mIdx = song.measures.length - 1;
    }

    if (song.measures.length >= 256) {
      OS.UI.toast('Maximum 256 measures');
      return;
    }

    OS.State.pushUndo();
    song.measures.splice(mIdx + 1, 0, OS.Data.createMeasure());
    OS.State.selectMeasure(mIdx + 1);
    OS.Render.render();
    OS.Storage.scheduleSave();
  }

  function deleteMeasure() {
    var song = OS.State.currentSong;
    if (!song) return;

    var mIdx = OS.State.selectedMeasureIndex;
    if (mIdx === null) {
      OS.UI.toast('Select a measure first');
      return;
    }

    // Must keep at least 1 measure
    if (song.measures.length <= 1) {
      OS.UI.toast('Cannot delete the last measure');
      return;
    }

    OS.State.pushUndo();
    song.measures.splice(mIdx, 1);

    // Adjust selection
    var newIdx = Math.min(mIdx, song.measures.length - 1);
    OS.State.selectMeasure(newIdx);
    OS.Render.render();
    OS.Storage.scheduleSave();
  }

  function setSection(label) {
    var song = OS.State.currentSong;
    var mIdx = OS.State.selectedMeasureIndex;
    if (!song || mIdx === null) return;

    var measure = song.measures[mIdx];
    if (!measure) return;

    OS.State.pushUndo();
    // Toggle off if same label
    measure.section = (measure.section === label) ? '' : label;
    OS.Render.render();
    OS.Storage.scheduleSave();
  }

  function toggleCoda() {
    var song = OS.State.currentSong;
    var mIdx = OS.State.selectedMeasureIndex;
    if (!song || mIdx === null) return;

    var measure = song.measures[mIdx];
    if (!measure) return;

    OS.State.pushUndo();

    if (measure.coda) {
      // Remove coda from this measure
      measure.coda = false;
    } else {
      // Clear coda from any other measure first
      song.measures.forEach(function (m) { m.coda = false; });
      measure.coda = true;
    }
    OS.Render.render();
    OS.Storage.scheduleSave();
  }

  function init() {
    var grid = document.getElementById('chart-grid');
    grid.addEventListener('click', handleMeasureClick);
    document.addEventListener('keydown', handleKeyDown);
  }

  function addChordViaToolbar() {
    var song = OS.State.currentSong;
    if (!song) return;
    var mIdx = OS.State.selectedMeasureIndex;
    if (mIdx === null) return;

    commitInput();
    addChordToMeasure(song, mIdx);
    OS.Render.render();
  }

  return {
    init: init,
    setQuality: setQuality,
    toggleAlteration: toggleAlteration,
    adjustBeat: adjustBeat,
    deleteCurrentChord: deleteCurrentChord,
    clearMeasure: clearMeasure,
    navigatePrev: navigatePrev,
    navigateNext: navigateNext,
    insertMeasure: insertMeasure,
    deleteMeasure: deleteMeasure,
    setSection: setSection,
    toggleCoda: toggleCoda,
    addChordViaToolbar: addChordViaToolbar
  };
})();
