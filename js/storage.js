// ===== OneSheet - Storage (localStorage) =====
window.OS = window.OS || {};

OS.Storage = (function () {
  'use strict';

  var SONGS_KEY = 'onesheet_songs';
  var ACTIVE_KEY = 'onesheet_active';
  var saveTimer = null;
  var DEBOUNCE_MS = 500;

  function loadAllSongs() {
    try {
      var raw = localStorage.getItem(SONGS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      console.error('Failed to load songs from localStorage:', e);
      return [];
    }
  }

  function saveAllSongs(songs) {
    try {
      localStorage.setItem(SONGS_KEY, JSON.stringify(songs));
    } catch (e) {
      console.error('Failed to save songs:', e);
      OS.UI.toast('Storage full! Export your songs to avoid data loss.');
    }
  }

  function saveSong(song) {
    var songs = loadAllSongs();
    var idx = -1;
    for (var i = 0; i < songs.length; i++) {
      if (songs[i].id === song.id) { idx = i; break; }
    }
    song.updatedAt = Date.now();
    if (idx >= 0) {
      songs[idx] = song;
    } else {
      songs.push(song);
    }
    saveAllSongs(songs);
  }

  function deleteSong(id) {
    var songs = loadAllSongs();
    songs = songs.filter(function (s) { return s.id !== id; });
    saveAllSongs(songs);
  }

  function getActiveSongId() {
    return localStorage.getItem(ACTIVE_KEY);
  }

  function setActiveSongId(id) {
    localStorage.setItem(ACTIVE_KEY, id);
  }

  // Debounced auto-save
  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      if (OS.State.currentSong) {
        saveSong(OS.State.currentSong);
      }
    }, DEBOUNCE_MS);
  }

  return {
    loadAllSongs: loadAllSongs,
    saveAllSongs: saveAllSongs,
    saveSong: saveSong,
    deleteSong: deleteSong,
    getActiveSongId: getActiveSongId,
    setActiveSongId: setActiveSongId,
    scheduleSave: scheduleSave
  };
})();
