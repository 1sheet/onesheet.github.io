// ===== OneSheet - App Entry Point =====
window.OS = window.OS || {};

OS.App = (function () {
  'use strict';

  function init() {
    // Initialize UI components
    OS.UI.init();
    OS.Toolbar.init();
    OS.Editor.init();
    OS.FileIO.init();
    OS.Library.init();

    // Populate key dropdown
    populateKeyDropdown();

    // Load or create song
    loadInitialSong();

    // Wire up metadata inputs
    wireMetadata();

    // Wire add measures button
    document.getElementById('add-measures-btn').addEventListener('click', addMeasures);

    // Wire settings button
    document.getElementById('settings-btn').addEventListener('click', OS.UI.openSettings);

    // Click outside chart to deselect
    document.getElementById('chart-area').addEventListener('click', function (e) {
      if (e.target.id === 'chart-area' || e.target.id === 'chart-grid') {
        // Only deselect if we clicked the background, not a measure
        if (!e.target.closest('.measure') && !e.target.closest('.btn-add-measures')) {
          OS.State.deselect();
          OS.Render.render();
        }
      }
    });
  }

  function populateKeyDropdown() {
    var select = document.getElementById('meta-key');
    select.innerHTML = '';
    OS.Theory.ALL_KEYS.forEach(function (key) {
      var option = document.createElement('option');
      option.value = key;
      option.textContent = OS.Theory.formatKeyName(key);
      select.appendChild(option);
    });
  }

  function loadInitialSong() {
    var songs = OS.Storage.loadAllSongs();
    var activeId = OS.Storage.getActiveSongId();
    var song = null;

    if (activeId) {
      for (var i = 0; i < songs.length; i++) {
        if (songs[i].id === activeId) { song = songs[i]; break; }
      }
    }

    if (!song && songs.length > 0) {
      song = songs[0];
    }

    if (!song) {
      song = OS.Data.createSong({ title: 'Untitled' });
      OS.Storage.saveSong(song);
    }

    OS.State.setSong(song);
    OS.Storage.setActiveSongId(song.id);
    OS.Render.renderMetadata();
    OS.Render.render();
  }

  function wireMetadata() {
    var debounceTimer = null;

    function onMetaChange() {
      var song = OS.State.currentSong;
      if (!song) return;

      song.title = document.getElementById('meta-title').value;
      song.arranger = document.getElementById('meta-arranger').value;
      song.bpm = parseInt(document.getElementById('meta-bpm').value, 10) || 120;
      song.key = document.getElementById('meta-key').value;

      var timeParts = document.getElementById('meta-time').value.split('/');
      song.timeSignature = [parseInt(timeParts[0], 10) || 4, parseInt(timeParts[1], 10) || 4];

      OS.Storage.scheduleSave();
    }

    document.getElementById('meta-title').addEventListener('input', onMetaChange);
    document.getElementById('meta-arranger').addEventListener('input', onMetaChange);
    document.getElementById('meta-bpm').addEventListener('input', onMetaChange);
    document.getElementById('meta-key').addEventListener('change', function () {
      onMetaChange();
      OS.Render.render(); // Re-render for hints
    });
    document.getElementById('meta-time').addEventListener('change', function () {
      onMetaChange();
      OS.Render.render();
    });

    // Measures per line slider
    document.getElementById('meta-mpl').addEventListener('input', function (e) {
      var val = parseInt(e.target.value, 10);
      document.getElementById('meta-mpl-value').textContent = val;
      var song = OS.State.currentSong;
      if (song) {
        song.measuresPerLine = val;
        OS.Render.render();
        OS.Storage.scheduleSave();
      }
    });

    // Hints toggle
    document.getElementById('hints-toggle').addEventListener('change', function (e) {
      var song = OS.State.currentSong;
      if (song) {
        song.showHints = e.target.checked;
        OS.Render.render();
        OS.Storage.scheduleSave();
      }
    });
  }

  function addMeasures() {
    var song = OS.State.currentSong;
    if (!song) return;
    if (song.measures.length >= 256) {
      OS.UI.toast('Maximum 256 measures');
      return;
    }

    OS.State.pushUndo();
    var count = song.measuresPerLine; // Add one row's worth
    for (var i = 0; i < count; i++) {
      song.measures.push(OS.Data.createMeasure());
    }
    OS.Render.render();
    OS.Storage.scheduleSave();
  }

  // Start the app when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  return {
    init: init
  };
})();
