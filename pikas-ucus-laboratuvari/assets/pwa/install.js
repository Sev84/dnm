(() => {
  'use strict';
  const manifest = document.querySelector('link[rel~="manifest"]');
  const root = manifest ? new URL('./', manifest.href) : null;
  if (!root || root.origin !== location.origin || !window.isSecureContext) return;
  const appMode = matchMedia('(display-mode: standalone)');
  let installEvent;
  let panel;
  let trigger;

  function installed() {
    return appMode.matches || navigator.standalone === true;
  }

  function updateButtons() {
    for (const button of document.querySelectorAll('[data-pikas-install]')) {
      button.hidden = installed();
    }
  }
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installEvent = event;
    updateButtons();
  });
  window.addEventListener('appinstalled', () => {
    installEvent = null;
    for (const button of document.querySelectorAll('[data-pikas-install]')) button.hidden = true;
    if (panel?.open) panel.close();
  });
  appMode.addEventListener?.('change', updateButtons);

  function showHelp() {
    if (panel?.open) return;
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent)
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const android = /Android/.test(navigator.userAgent);
    const macSafari = /Macintosh/.test(navigator.userAgent)
      && /Safari/.test(navigator.userAgent) && !/Chrome|Chromium|Edg|OPR/.test(navigator.userAgent);
    let message;
    if (ios) {
      message = 'Safari’de Paylaş menüsünden “Ana Ekrana Ekle”yi, ardından “Ekle”yi seçin. “Web Uygulaması Olarak Aç” seçeneği görünürse açık bırakın.';
    } else if (android) {
      message = 'Tarayıcınızın menüsünde “Uygulamayı yükle” veya “Ana ekrana ekle” seçeneğini arayın. Bu seçenek görünmüyorsa sayfayı Chrome’da açabilirsiniz.';
    } else if (macSafari) {
      message = 'Safari’nin Dosya menüsünde “Dock’a Ekle” seçeneğini arayın. Seçenek görünmüyorsa bu sayfayı yer işaretlerinize kaydedebilirsiniz.';
    } else {
      message = 'Tarayıcı menüsünde uygulamayı yükleme seçeneğini veya adres çubuğundaki yükleme simgesini arayın. Tarayıcınız bu seçeneği sunmuyorsa sayfayı yer işaretlerinize kaydedebilirsiniz.';
    }
    const dialog = document.createElement('dialog');
    dialog.className = 'pk-install-help';
    dialog.setAttribute('aria-labelledby', 'pk-install-title');
    const heading = document.createElement('h2');
    heading.id = 'pk-install-title';
    heading.textContent = 'PİKAS’ı cihaza ekle';
    const info = document.createElement('p');
    info.textContent = message;
    dialog.append(heading, info);
    if (window.top !== window.self) {
      const link = document.createElement('a');
      link.href = root.href;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = 'PİKAS’ı yeni sekmede aç';
      const line = document.createElement('p');
      line.append(link);
      dialog.append(line);
    }
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Kapat';
    close.addEventListener('click', () => dialog.close());
    dialog.append(close);
    dialog.addEventListener('click', event => {
      const rect = dialog.getBoundingClientRect();
      if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close();
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      panel = null;
      if (trigger && !trigger.hidden) trigger.focus();
    }, {once: true});
    if (typeof dialog.showModal !== 'function') {
      window.alert(message);
      return;
    }
    panel = dialog;
    document.body.append(dialog);
    dialog.showModal();
    close.focus();
  }

  document.addEventListener('click', async event => {
    const button = event.target.closest?.('[data-pikas-install]');
    if (!button || installed()) return;
    trigger = button;
    if (!installEvent) {
      showHelp();
      return;
    }
    const prompt = installEvent;
    installEvent = null;
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } catch {
      showHelp();
    }
  });

  updateButtons();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register(new URL('sw.js', root), {scope: root.href, updateViaCache: 'none'})
      .catch(() => { /* The lab continues to work over the network. */ });
  }
})();
