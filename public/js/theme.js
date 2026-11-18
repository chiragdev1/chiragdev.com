// Loaded render-blocking in <head> on purpose: it must set data-theme before first paint
// (no flash), and it's an external file so the site works under `script-src 'self'`.
(function () {
  var KEY = 'theme';
  var root = document.documentElement;
  var media = window.matchMedia('(prefers-color-scheme: dark)');

  function read() {
    try {
      return localStorage.getItem(KEY);
    } catch (e) {
      return null;
    }
  }
  function write(value) {
    try {
      if (value) localStorage.setItem(KEY, value);
      else localStorage.removeItem(KEY);
    } catch (e) {}
  }
  function systemTheme() {
    return media.matches ? 'dark' : 'light';
  }
  function current() {
    return root.getAttribute('data-theme') || systemTheme();
  }

  var saved = read();
  if (saved === 'light' || saved === 'dark') root.setAttribute('data-theme', saved);

  function onClick(btn) {
    var next = current() === 'dark' ? 'light' : 'dark';
    if (next === systemTheme()) {
      // back to what the device wants: forget the choice, so the site follows the OS again
      // (a phone that switches to dark every evening keeps doing so here)
      root.removeAttribute('data-theme');
      write(null);
    } else {
      // differs from the device: remember it, it was a deliberate choice
      root.setAttribute('data-theme', next);
      write(next);
    }
    sync(btn);
  }

  function sync(btn) {
    var dark = current() === 'dark';
    btn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
  }

  document.addEventListener('DOMContentLoaded', function () {
    var btn = document.querySelector('.theme-toggle');
    if (!btn) return;
    btn.hidden = false;
    sync(btn);
    btn.addEventListener('click', function () {
      onClick(btn);
    });
    media.addEventListener('change', function () {
      sync(btn);
    });
  });
})();
