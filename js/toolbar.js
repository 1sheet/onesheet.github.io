// ===== OneSheet - Toolbar =====
window.OS = window.OS || {};

OS.Toolbar = (function () {
  'use strict';

  var QUALITY_BUTTONS = [
    { label: '\u25B37',  value: 'maj7',  title: 'Major 7' },
    { label: '\u20137',  value: 'm7',    title: 'Minor 7' },
    { label: '7',        value: '7',     title: 'Dominant 7' },
    { label: '\u00B0',   value: 'dim',   title: 'Diminished' },
    { label: '\u00B07',  value: 'dim7',  title: 'Diminished 7' },
    { label: '\u00F87',  value: 'hdim7', title: 'Half-diminished 7' },
    { label: '\u2013',   value: 'm',     title: 'Minor' },
    { label: '+',        value: 'aug',   title: 'Augmented' },
    { label: 'sus4',     value: 'sus4',  title: 'Suspended 4' },
    { label: 'sus2',     value: 'sus2',  title: 'Suspended 2' },
    { label: '6',        value: '6',     title: 'Major 6' },
    { label: '\u20136',  value: 'm6',    title: 'Minor 6' },
    { label: '9',        value: '9',     title: 'Dominant 9' },
    { label: '\u20139',  value: 'm9',    title: 'Minor 9' },
    { label: '\u25B39',  value: 'maj9',  title: 'Major 9' },
    { label: '13',       value: '13',    title: 'Dominant 13' }
  ];

  var ALTERATION_BUTTONS = [
    { label: '\u266D5',  value: 'b5',    title: 'Flat 5' },
    { label: '\u266F5',  value: '#5',    title: 'Sharp 5' },
    { label: '\u266D9',  value: 'b9',    title: 'Flat 9' },
    { label: '\u266F9',  value: '#9',    title: 'Sharp 9' },
    { label: '\u266F11', value: '#11',   title: 'Sharp 11' },
    { label: '\u266D13', value: 'b13',   title: 'Flat 13' },
    { label: 'add9',     value: 'add9',  title: 'Add 9' },
    { label: 'add11',    value: 'add11', title: 'Add 11' },
    { label: 'add13',    value: 'add13', title: 'Add 13' }
  ];

  var ACTION_BUTTONS = [
    { label: '\u232B',   action: 'delete',        title: 'Delete chord' },
    { label: 'Clear',    action: 'clear',          title: 'Clear measure' },
    { label: '\u25C0',   action: 'prev',           title: 'Previous' },
    { label: '\u25B6',   action: 'next',           title: 'Next' },
    { label: '+Chord',   action: 'add_chord',      title: 'Add chord to measure' },
    { label: 'Beat+',    action: 'beat_plus',      title: 'Increase beat duration' },
    { label: 'Beat\u2013', action: 'beat_minus',   title: 'Decrease beat duration' },
    { label: '+Bar',     action: 'insert_measure', title: 'Insert measure after' },
    { label: '\u2212Bar', action: 'delete_measure', title: 'Delete measure' },
    { label: '\u2295', action: 'toggle_coda', title: 'Toggle coda start' }
  ];

  function renderButtons() {
    var qualRow = document.getElementById('toolbar-qualities');
    var altRow = document.getElementById('toolbar-alterations');
    var actRow = document.getElementById('toolbar-actions');

    qualRow.innerHTML = '';
    altRow.innerHTML = '';
    actRow.innerHTML = '';

    QUALITY_BUTTONS.forEach(function (btn) {
      var el = createButton(btn.label, btn.title, 'toolbar-btn');
      el.dataset.quality = btn.value;
      el.addEventListener('click', function () {
        OS.Editor.setQuality(btn.value);
        updateActiveStates();
      });
      qualRow.appendChild(el);
    });

    ALTERATION_BUTTONS.forEach(function (btn) {
      var el = createButton(btn.label, btn.title, 'toolbar-btn');
      el.dataset.alteration = btn.value;
      el.addEventListener('click', function () {
        OS.Editor.toggleAlteration(btn.value);
        updateActiveStates();
      });
      altRow.appendChild(el);
    });

    ACTION_BUTTONS.forEach(function (btn) {
      var el = createButton(btn.label, btn.title, 'toolbar-btn toolbar-btn--action');
      el.dataset.action = btn.action;
      el.addEventListener('click', function () {
        handleAction(btn.action);
      });
      actRow.appendChild(el);
    });

    // Section dropdown
    var sectionSelect = document.createElement('select');
    sectionSelect.className = 'toolbar-section-select';
    sectionSelect.title = 'Set section label';
    sectionSelect.id = 'toolbar-section-select';
    var noneOpt = document.createElement('option');
    noneOpt.value = '';
    noneOpt.textContent = 'Section';
    sectionSelect.appendChild(noneOpt);
    OS.Data.SECTION_LABELS.forEach(function (label) {
      var opt = document.createElement('option');
      opt.value = label;
      opt.textContent = label;
      sectionSelect.appendChild(opt);
    });
    sectionSelect.addEventListener('change', function () {
      OS.Editor.setSection(sectionSelect.value);
      sectionSelect.value = '';
      updateActiveStates();
    });
    actRow.appendChild(sectionSelect);
  }

  function createButton(label, title, className) {
    var btn = document.createElement('button');
    btn.className = className;
    btn.textContent = label;
    btn.title = title;
    btn.type = 'button';
    return btn;
  }

  function handleAction(action) {
    switch (action) {
      case 'delete':
        OS.Editor.deleteCurrentChord();
        break;
      case 'clear':
        OS.Editor.clearMeasure();
        break;
      case 'prev':
        OS.Editor.navigatePrev();
        break;
      case 'next':
        OS.Editor.navigateNext();
        break;
      case 'add_chord':
        OS.Editor.addChordViaToolbar();
        break;
      case 'beat_plus':
        OS.Editor.adjustBeat(1);
        break;
      case 'beat_minus':
        OS.Editor.adjustBeat(-1);
        break;
      case 'insert_measure':
        OS.Editor.insertMeasure();
        break;
      case 'delete_measure':
        OS.Editor.deleteMeasure();
        break;
      case 'toggle_coda':
        OS.Editor.toggleCoda();
        break;
    }
    updateActiveStates();
  }

  function updateActiveStates() {
    var chord = OS.State.getSelectedChord();
    var measure = OS.State.getSelectedMeasure();

    // Quality buttons
    var qualBtns = document.querySelectorAll('#toolbar-qualities .toolbar-btn');
    qualBtns.forEach(function (btn) {
      btn.classList.toggle('toolbar-btn--active',
        chord && btn.dataset.quality === chord.quality);
    });

    // Alteration buttons
    var altBtns = document.querySelectorAll('#toolbar-alterations .toolbar-btn');
    altBtns.forEach(function (btn) {
      btn.classList.toggle('toolbar-btn--active',
        chord && chord.alterations && chord.alterations.indexOf(btn.dataset.alteration) >= 0);
    });

    // Coda button active state
    var codaBtn = document.querySelector('.toolbar-btn[data-action="toggle_coda"]');
    if (codaBtn) {
      codaBtn.classList.toggle('toolbar-btn--active', measure && measure.coda === true);
    }

    // Disable toolbar when nothing is selected
    var allBtns = document.querySelectorAll('.toolbar-btn');
    var disabled = OS.State.editMode === 'BROWSE';
    allBtns.forEach(function (btn) {
      btn.classList.toggle('toolbar-btn--disabled', disabled);
    });

    // Also disable section dropdown
    var sectionSelect = document.getElementById('toolbar-section-select');
    if (sectionSelect) {
      sectionSelect.disabled = disabled;
    }
  }

  function init() {
    renderButtons();
    // Listen for state changes to update active states
    OS.State.subscribe(function () {
      updateActiveStates();
    });
  }

  return {
    init: init,
    updateActiveStates: updateActiveStates
  };
})();
