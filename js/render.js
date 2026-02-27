// ===== OneSheet - Render =====
window.OS = window.OS || {};

OS.Render = (function () {
  'use strict';

  function render() {
    var grid = document.getElementById('chart-grid');
    var song = OS.State.currentSong;
    if (!song) return;

    var mpl = song.measuresPerLine;
    grid.style.setProperty('--measures-per-line', mpl);
    grid.innerHTML = '';

    // Find coda start index (first measure with coda=true)
    var codaStartIdx = -1;
    for (var c = 0; c < song.measures.length; c++) {
      if (song.measures[c].coda) {
        codaStartIdx = c;
        break;
      }
    }

    // Main chart: measures before coda (or all if no coda)
    var mainEnd = codaStartIdx >= 0 ? codaStartIdx : song.measures.length;

    renderMeasureRange(grid, song, 0, mainEnd, mpl, true);

    // Coda section
    if (codaStartIdx >= 0) {
      var codaHeader = document.createElement('div');
      codaHeader.className = 'coda-header';
      codaHeader.style.gridColumn = '1 / -1';
      codaHeader.textContent = '\u2295 Coda';
      grid.appendChild(codaHeader);

      renderMeasureRange(grid, song, codaStartIdx, song.measures.length, mpl, false);
    }

    updateSelection();
  }

  function renderMeasureRange(grid, song, startIdx, endIdx, mpl, showTimeSig) {
    var posInRow = 0;

    for (var i = startIdx; i < endIdx; i++) {
      var measure = song.measures[i];

      // Section break: pad current row with fillers and start new row
      if (measure.section && posInRow > 0) {
        while (posInRow < mpl) {
          var filler = document.createElement('div');
          filler.className = 'measure measure--filler';
          grid.appendChild(filler);
          posInRow++;
        }
        posInRow = 0;
      }

      var el = buildMeasureElement(measure, i, song);

      // Left barline on first measure of each row
      if (posInRow === 0) el.classList.add('measure--row-start');

      // Add time signature to first measure of this range
      if (i === startIdx && showTimeSig) {
        var ts = document.createElement('div');
        ts.className = 'chart-time-sig';
        var top = document.createElement('span');
        top.textContent = song.timeSignature[0];
        var bot = document.createElement('span');
        bot.textContent = song.timeSignature[1];
        ts.appendChild(top);
        ts.appendChild(bot);
        el.appendChild(ts);
      }

      grid.appendChild(el);
      posInRow++;
      if (posInRow >= mpl) posInRow = 0;
    }

    // Pad final row with fillers
    if (posInRow > 0) {
      while (posInRow < mpl) {
        var filler = document.createElement('div');
        filler.className = 'measure measure--filler';
        grid.appendChild(filler);
        posInRow++;
      }
    }
  }

  function buildMeasureElement(measure, index, song) {
    var div = document.createElement('div');
    div.className = 'measure';
    div.dataset.index = index;
    div.tabIndex = 0;

    // Coda marker on this measure
    if (measure.coda) {
      div.classList.add('measure--coda');
    }

    // Section label above the measure
    if (measure.section) {
      var label = document.createElement('div');
      label.className = 'measure-section-label';
      label.textContent = measure.section;
      div.appendChild(label);
    }

    var inner = document.createElement('div');
    inner.className = 'measure-inner';

    if (measure.chords.length === 0) {
      // Empty measure placeholder
      var empty = document.createElement('span');
      empty.className = 'measure-empty';
      // Show beat slashes for visual reference
      var totalB = OS.Data.totalBeats(song.timeSignature);
      var slashes = [];
      for (var b = 0; b < totalB; b++) slashes.push('/');
      empty.textContent = slashes.join(' ');
      inner.appendChild(empty);
    } else {
      measure.chords.forEach(function (chord, ci) {
        inner.appendChild(buildChordSlot(chord, ci, song));
      });
    }

    div.appendChild(inner);
    return div;
  }

  function buildChordSlot(chord, chordIndex, song) {
    var slot = document.createElement('div');
    slot.className = 'chord-slot';
    slot.dataset.chordIndex = chordIndex;
    slot.style.flex = chord.beats;

    // Hint (actual chord name)
    if (song.showHints && song.key) {
      var hint = document.createElement('span');
      hint.className = 'chord-hint';
      hint.textContent = OS.Theory.resolveChordName(chord, song.key);
      slot.appendChild(hint);
    }

    // Display
    var display = document.createElement('span');
    display.className = 'chord-display';
    display.textContent = OS.Data.chordToDisplayString(chord);
    slot.appendChild(display);

    return slot;
  }

  function updateSelection() {
    var grid = document.getElementById('chart-grid');
    if (!grid) return;

    // Clear all selections
    var measures = grid.querySelectorAll('.measure');
    measures.forEach(function (m) {
      m.classList.remove('measure--selected');
    });

    var slots = grid.querySelectorAll('.chord-slot');
    slots.forEach(function (s) {
      s.classList.remove('chord-slot--selected', 'chord-slot--editing');
    });

    // Apply current selection
    if (OS.State.selectedMeasureIndex !== null) {
      var measureEl = grid.querySelector('.measure[data-index="' + OS.State.selectedMeasureIndex + '"]');
      if (measureEl) {
        measureEl.classList.add('measure--selected');

        if (OS.State.selectedChordIndex !== null) {
          var slotEl = measureEl.querySelector('.chord-slot[data-chord-index="' + OS.State.selectedChordIndex + '"]');
          if (slotEl) {
            if (OS.State.editMode === 'CHORD_EDITING') {
              slotEl.classList.add('chord-slot--editing');
            } else {
              slotEl.classList.add('chord-slot--selected');
            }
          }
        }
      }
    }

    // Show input buffer ghost if editing
    removeInputGhost();
    if (OS.State.editMode === 'CHORD_EDITING' && OS.State.inputBuffer) {
      showInputGhost();
    }
  }

  function showInputGhost() {
    if (OS.State.selectedMeasureIndex === null) return;
    var grid = document.getElementById('chart-grid');
    var measureEl = grid.querySelector('.measure[data-index="' + OS.State.selectedMeasureIndex + '"]');
    if (!measureEl) return;

    var ghost = document.createElement('span');
    ghost.className = 'chord-input-ghost';
    ghost.id = 'input-ghost';
    ghost.textContent = OS.State.inputBuffer;
    measureEl.appendChild(ghost);
  }

  function removeInputGhost() {
    var existing = document.getElementById('input-ghost');
    if (existing) existing.parentNode.removeChild(existing);
  }

  // Update metadata fields from song
  function renderMetadata() {
    var song = OS.State.currentSong;
    if (!song) return;

    document.getElementById('meta-title').value = song.title;
    document.getElementById('meta-arranger').value = song.arranger;
    document.getElementById('meta-bpm').value = song.bpm;
    document.getElementById('meta-key').value = song.key;
    document.getElementById('meta-time').value = song.timeSignature.join('/');
    document.getElementById('meta-mpl').value = song.measuresPerLine;
    document.getElementById('meta-mpl-value').textContent = song.measuresPerLine;
    document.getElementById('hints-toggle').checked = song.showHints;
  }

  return {
    render: render,
    updateSelection: updateSelection,
    renderMetadata: renderMetadata
  };
})();
