// ===== OneSheet - Song Library =====
window.OS = window.OS || {};

OS.Library = (function () {
  'use strict';

  var isOpen = false;

  function open() {
    isOpen = true;
    var panel = document.getElementById('library-panel');
    var overlay = document.getElementById('library-overlay');
    panel.classList.add('library-panel--open');
    panel.setAttribute('aria-hidden', 'false');
    overlay.classList.add('overlay--visible');
    overlay.setAttribute('aria-hidden', 'false');
    refresh();
  }

  function close() {
    isOpen = false;
    var panel = document.getElementById('library-panel');
    var overlay = document.getElementById('library-overlay');
    panel.classList.remove('library-panel--open');
    panel.setAttribute('aria-hidden', 'true');
    overlay.classList.remove('overlay--visible');
    overlay.setAttribute('aria-hidden', 'true');
  }

  function toggle() {
    if (isOpen) close(); else open();
  }

  function refresh() {
    var list = document.getElementById('library-list');
    var search = document.getElementById('library-search').value.toLowerCase().trim();
    var songs = OS.Storage.loadAllSongs();
    var activeSongId = OS.State.currentSong ? OS.State.currentSong.id : null;

    // Filter
    if (search) {
      songs = songs.filter(function (s) {
        return s.title.toLowerCase().indexOf(search) >= 0 ||
               String(s.bpm).indexOf(search) >= 0;
      });
    }

    // Sort by updatedAt descending
    songs.sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });

    list.innerHTML = '';

    if (songs.length === 0) {
      var empty = document.createElement('li');
      empty.className = 'library-item';
      empty.style.color = 'var(--color-text-muted)';
      empty.style.textAlign = 'center';
      empty.textContent = search ? 'No songs match your search' : 'No songs yet';
      list.appendChild(empty);
      return;
    }

    songs.forEach(function (song) {
      var li = document.createElement('li');
      li.className = 'library-item';
      if (song.id === activeSongId) li.classList.add('library-item--active');

      var titleDiv = document.createElement('div');
      titleDiv.className = 'library-item-title';
      titleDiv.textContent = song.title || 'Untitled';

      var metaDiv = document.createElement('div');
      metaDiv.className = 'library-item-meta';
      var metaParts = [];
      if (song.bpm) metaParts.push(song.bpm + ' BPM');
      if (song.key) metaParts.push(song.key);
      if (song.timeSignature) metaParts.push(song.timeSignature.join('/'));
      if (song.arranger) metaParts.push(song.arranger);
      metaDiv.textContent = metaParts.join('  \u00B7  ');

      li.appendChild(titleDiv);
      li.appendChild(metaDiv);

      li.addEventListener('click', function () {
        loadSong(song.id);
        close();
      });

      list.appendChild(li);
    });
  }

  function loadSong(songId) {
    // Save current song first
    if (OS.State.currentSong) {
      OS.Storage.saveSong(OS.State.currentSong);
    }

    var songs = OS.Storage.loadAllSongs();
    var song = null;
    for (var i = 0; i < songs.length; i++) {
      if (songs[i].id === songId) { song = songs[i]; break; }
    }

    if (song) {
      OS.State.setSong(song);
      OS.Storage.setActiveSongId(song.id);
      OS.Render.renderMetadata();
      OS.Render.render();
    }
  }

  function createNewSong() {
    // Save current song first
    if (OS.State.currentSong) {
      OS.Storage.saveSong(OS.State.currentSong);
    }

    var song = OS.Data.createSong();
    OS.State.setSong(song);
    OS.Storage.saveSong(song);
    OS.Storage.setActiveSongId(song.id);
    OS.Render.renderMetadata();
    OS.Render.render();
    refresh();
    close();
    OS.UI.toast('New song created');
  }

  function duplicateCurrentSong() {
    var current = OS.State.currentSong;
    if (!current) return;

    OS.Storage.saveSong(current);
    var copy = OS.Data.cloneSong(current);
    OS.State.setSong(copy);
    OS.Storage.saveSong(copy);
    OS.Storage.setActiveSongId(copy.id);
    OS.Render.renderMetadata();
    OS.Render.render();
    refresh();
    OS.UI.toast('Song duplicated');
  }

  function deleteCurrentSong() {
    var current = OS.State.currentSong;
    if (!current) return;

    OS.UI.confirm('Delete "' + current.title + '"? This cannot be undone.', function () {
      OS.Storage.deleteSong(current.id);

      // Load another song or create new
      var songs = OS.Storage.loadAllSongs();
      if (songs.length > 0) {
        OS.State.setSong(songs[0]);
        OS.Storage.setActiveSongId(songs[0].id);
      } else {
        var newSong = OS.Data.createSong();
        OS.State.setSong(newSong);
        OS.Storage.saveSong(newSong);
        OS.Storage.setActiveSongId(newSong.id);
      }
      OS.Render.renderMetadata();
      OS.Render.render();
      refresh();
      OS.UI.toast('Song deleted');
    }, 'Delete');
  }

  function init() {
    document.getElementById('library-toggle').addEventListener('click', toggle);
    document.getElementById('library-close').addEventListener('click', close);
    document.getElementById('library-overlay').addEventListener('click', close);
    document.getElementById('new-song-btn').addEventListener('click', createNewSong);
    document.getElementById('library-search').addEventListener('input', refresh);
    document.getElementById('duplicate-song-btn').addEventListener('click', function () {
      duplicateCurrentSong();
      OS.UI.closeSettings();
    });
    document.getElementById('delete-song-btn').addEventListener('click', function () {
      deleteCurrentSong();
      OS.UI.closeSettings();
    });
  }

  return {
    init: init,
    open: open,
    close: close,
    toggle: toggle,
    refresh: refresh,
    loadSong: loadSong,
    createNewSong: createNewSong,
    duplicateCurrentSong: duplicateCurrentSong,
    deleteCurrentSong: deleteCurrentSong
  };
})();
