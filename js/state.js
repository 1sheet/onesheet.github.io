// ===== OneSheet - State Management =====
window.OS = window.OS || {};

OS.State = (function () {
  'use strict';

  var currentSong = null;
  var selectedMeasureIndex = null;
  var selectedChordIndex = null;
  var editMode = 'BROWSE'; // 'BROWSE' | 'MEASURE_SELECTED' | 'CHORD_EDITING'
  var inputBuffer = '';
  var undoStack = [];
  var redoStack = [];
  var MAX_UNDO = 100;

  // Listeners for state changes
  var listeners = [];

  function subscribe(fn) {
    listeners.push(fn);
  }

  function notify(eventType) {
    listeners.forEach(function (fn) { fn(eventType); });
  }

  // --- Undo/Redo ---
  function pushUndo() {
    if (!currentSong) return;
    undoStack.push(JSON.stringify(currentSong));
    redoStack = [];
    if (undoStack.length > MAX_UNDO) undoStack.shift();
  }

  function undo() {
    if (undoStack.length === 0) return false;
    redoStack.push(JSON.stringify(currentSong));
    currentSong = JSON.parse(undoStack.pop());
    notify('undo');
    return true;
  }

  function redo() {
    if (redoStack.length === 0) return false;
    undoStack.push(JSON.stringify(currentSong));
    currentSong = JSON.parse(redoStack.pop());
    notify('redo');
    return true;
  }

  // --- Song management ---
  function setSong(song) {
    currentSong = song;
    selectedMeasureIndex = null;
    selectedChordIndex = null;
    editMode = 'BROWSE';
    inputBuffer = '';
    undoStack = [];
    redoStack = [];
    notify('songLoaded');
  }

  function selectMeasure(index) {
    if (index !== null && (!currentSong || index < 0 || index >= currentSong.measures.length)) return;
    selectedMeasureIndex = index;
    selectedChordIndex = null;
    editMode = index !== null ? 'MEASURE_SELECTED' : 'BROWSE';
    inputBuffer = '';
    notify('selectionChanged');
  }

  function selectChord(measureIndex, chordIndex) {
    selectedMeasureIndex = measureIndex;
    selectedChordIndex = chordIndex;
    editMode = 'CHORD_EDITING';
    inputBuffer = '';
    notify('selectionChanged');
  }

  function deselect() {
    selectedMeasureIndex = null;
    selectedChordIndex = null;
    editMode = 'BROWSE';
    inputBuffer = '';
    notify('selectionChanged');
  }

  function getSelectedMeasure() {
    if (selectedMeasureIndex === null || !currentSong) return null;
    return currentSong.measures[selectedMeasureIndex] || null;
  }

  function getSelectedChord() {
    var measure = getSelectedMeasure();
    if (!measure || selectedChordIndex === null) return null;
    return measure.chords[selectedChordIndex] || null;
  }

  return {
    get currentSong() { return currentSong; },
    set currentSong(s) { currentSong = s; },
    get selectedMeasureIndex() { return selectedMeasureIndex; },
    set selectedMeasureIndex(v) { selectedMeasureIndex = v; },
    get selectedChordIndex() { return selectedChordIndex; },
    set selectedChordIndex(v) { selectedChordIndex = v; },
    get editMode() { return editMode; },
    set editMode(v) { editMode = v; },
    get inputBuffer() { return inputBuffer; },
    set inputBuffer(v) { inputBuffer = v; },

    subscribe: subscribe,
    notify: notify,
    pushUndo: pushUndo,
    undo: undo,
    redo: redo,
    setSong: setSong,
    selectMeasure: selectMeasure,
    selectChord: selectChord,
    deselect: deselect,
    getSelectedMeasure: getSelectedMeasure,
    getSelectedChord: getSelectedChord
  };
})();
