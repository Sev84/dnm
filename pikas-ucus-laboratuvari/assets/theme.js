(() => {
  'use strict';

  const key = 'pikas.ucus.theme.v1';
  const available = new Set(['kirmizi', 'komur', 'gri']);
  const root = document.documentElement;
  let current = 'kirmizi';

  function show(value) {
    current = available.has(value) ? value : 'kirmizi';
    root.dataset.pikasTheme = current;
    document.querySelectorAll('[data-pikas-theme-picker]').forEach((picker) => {
      picker.value = current;
    });
  }

  try {
    show(window.localStorage.getItem(key));
  } catch {
    show('kirmizi');
  }

  function connect() {
    const pickers = document.querySelectorAll('[data-pikas-theme-picker]');
    pickers.forEach((picker) => {
      picker.value = current;
      picker.addEventListener('change', () => {
        show(picker.value);
        try {
          window.localStorage.setItem(key, current);
        } catch {
          // Storage can be unavailable in embedded or private browsing.
        }
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', connect, { once: true });
  } else {
    connect();
  }

  window.addEventListener('storage', (event) => {
    if (event.key === key || event.key === null) show(event.newValue);
  });
})();
