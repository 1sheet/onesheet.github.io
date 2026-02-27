// ===== OneSheet - UI Utilities =====
window.OS = window.OS || {};

OS.UI = (function () {
  'use strict';

  // --- Toast notifications ---
  function toast(message, duration) {
    duration = duration || 2500;
    var container = document.getElementById('toast-container');
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    container.appendChild(el);

    // Trigger animation
    requestAnimationFrame(function () {
      el.classList.add('toast--visible');
    });

    setTimeout(function () {
      el.classList.remove('toast--visible');
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 300);
    }, duration);
  }

  // --- Confirm dialog ---
  var confirmCallback = null;

  function confirm(message, onConfirm, confirmLabel) {
    var modal = document.getElementById('confirm-modal');
    var msgEl = document.getElementById('confirm-message');
    var okBtn = document.getElementById('confirm-ok');

    msgEl.textContent = message;
    okBtn.textContent = confirmLabel || 'Delete';
    confirmCallback = onConfirm;
    modal.classList.add('modal--open');
    modal.setAttribute('aria-hidden', 'false');
  }

  function initConfirmModal() {
    var modal = document.getElementById('confirm-modal');
    var cancelBtn = document.getElementById('confirm-cancel');
    var okBtn = document.getElementById('confirm-ok');
    var backdrop = modal.querySelector('.modal-backdrop');

    function close() {
      modal.classList.remove('modal--open');
      modal.setAttribute('aria-hidden', 'true');
      confirmCallback = null;
    }

    cancelBtn.addEventListener('click', close);
    backdrop.addEventListener('click', close);

    okBtn.addEventListener('click', function () {
      if (confirmCallback) confirmCallback();
      close();
    });
  }

  // --- Settings modal ---
  function openSettings() {
    var modal = document.getElementById('settings-modal');
    modal.classList.add('modal--open');
    modal.setAttribute('aria-hidden', 'false');
  }

  function closeSettings() {
    var modal = document.getElementById('settings-modal');
    modal.classList.remove('modal--open');
    modal.setAttribute('aria-hidden', 'true');
  }

  function initSettingsModal() {
    var modal = document.getElementById('settings-modal');
    var closeBtn = modal.querySelector('.modal-close');
    var backdrop = modal.querySelector('.modal-backdrop');

    closeBtn.addEventListener('click', closeSettings);
    backdrop.addEventListener('click', closeSettings);
  }

  // --- Theme toggle ---
  var THEME_KEY = 'onesheet_theme';

  var SUN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<circle cx="12" cy="12" r="5"/>' +
    '<line x1="12" y1="1" x2="12" y2="3"/>' +
    '<line x1="12" y1="21" x2="12" y2="23"/>' +
    '<line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>' +
    '<line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>' +
    '<line x1="1" y1="12" x2="3" y2="12"/>' +
    '<line x1="21" y1="12" x2="23" y2="12"/>' +
    '<line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>' +
    '<line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>' +
    '</svg>';

  var MOON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>' +
    '</svg>';

  function initTheme() {
    var saved = localStorage.getItem(THEME_KEY);
    if (saved) {
      document.documentElement.setAttribute('data-theme', saved);
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      document.documentElement.setAttribute('data-theme', 'dark');
    }
    updateThemeIcon();

    document.getElementById('theme-toggle').addEventListener('click', toggleTheme);

    // Listen for system theme changes (only if no manual override)
    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) {
        if (!localStorage.getItem(THEME_KEY)) {
          document.documentElement.setAttribute('data-theme', e.matches ? 'dark' : 'light');
          updateThemeIcon();
        }
      });
    }
  }

  function toggleTheme() {
    var btn = document.getElementById('theme-toggle');
    var html = document.documentElement;

    // Enable smooth color transitions
    html.classList.add('theme-transitioning');

    // Trigger spin animation: reset first then apply
    btn.classList.remove('theme-spin');
    void btn.offsetWidth;
    btn.classList.add('theme-spin');

    // Switch theme colors immediately (backgrounds start transitioning)
    var current = html.getAttribute('data-theme');
    var next = current === 'dark' ? 'light' : 'dark';
    html.setAttribute('data-theme', next);
    localStorage.setItem(THEME_KEY, next);

    // Swap the icon at the midpoint of the spin so it changes while rotating
    setTimeout(function () {
      updateThemeIcon();
    }, 200);

    // Clean up after transitions finish
    setTimeout(function () {
      html.classList.remove('theme-transitioning');
      btn.classList.remove('theme-spin');
    }, 550);
  }

  function updateThemeIcon() {
    var btn = document.getElementById('theme-toggle');
    if (!btn) return;
    var isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    btn.innerHTML = isDark ? SUN_SVG : MOON_SVG;
  }

  // --- Init all UI ---
  function init() {
    initConfirmModal();
    initSettingsModal();
    initTheme();
  }

  return {
    toast: toast,
    confirm: confirm,
    openSettings: openSettings,
    closeSettings: closeSettings,
    init: init
  };
})();
