(() => {
  'use strict';

  function init() {
    const get = id => document.getElementById(id);
    const video = get('welcomeVideo');
    const playButton = get('guidePlay');
    const soundButton = get('guideSound');
    const enter = get('goLab');
    const lab = get('laboratuvar');
    const labTitle = get('experimentTitle');
    const toggle = get('helpToggle');
    const menu = get('helpMenu');
    const watch = get('helpWatch');
    const practice = get('helpPractice');
    const close = get('helpClose');
    if (![video, playButton, soundButton, enter, lab, labTitle, toggle, menu, watch, practice, close].every(Boolean)) return;

    const status = get('videoStatus');
    const expand = get('guideExpand');
    const player = video.closest('.tutorial-player');
    const progress = get('videoProgress');
    const clock = get('videoClock') || get('videoTime') || document.querySelector('[data-video-time]');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let request = 0;
    let waitingForVisiblePage = false;
    let automaticPlayback = false;

    function label(button, value) {
      const target = button.querySelector('[data-label]');
      if (target || !button.children.length) {
        const textElement = target || button;
        if (textElement.textContent !== value) textElement.textContent = value;
      } else {
        const existingText = Array.from(button.childNodes).find(child => child.nodeType === Node.TEXT_NODE && child.textContent.trim());
        if (existingText) existingText.textContent = value;
        button.setAttribute('aria-label', value);
      }
    }

    function announce(value = '') {
      if (status && status.textContent !== value) {
        status.textContent = value;
        status.hidden = !value;
      }
    }

    function formatTime(seconds) {
      const total = Math.max(0, Math.floor(seconds));
      return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
    }

    function updateTime() {
      const durationKnown = Number.isFinite(video.duration) && video.duration > 0;
      if (progress) {
        if (durationKnown) {
          progress.max = video.duration;
          progress.value = Math.min(video.duration, Math.max(0, video.currentTime || 0));
        } else {
          progress.removeAttribute('value');
        }
      }
      if (!clock) return;
      const elapsed = formatTime(video.currentTime || 0);
      const time = Number.isFinite(video.duration) ? elapsed + ' / ' + formatTime(Math.round(video.duration)) : elapsed;
      if (clock.textContent !== time) clock.textContent = time;
    }

    function reflect() {
      label(playButton, video.ended ? 'Tekrar oynat' : video.paused ? 'Videoyu oynat' : 'Duraklat');
      const silent = video.muted || video.volume === 0;
      label(soundButton, silent ? 'Sesi aç' : 'Sesi kapat');
      soundButton.setAttribute('aria-pressed', String(!silent));
      updateTime();
    }

    function enableTurkishCaptions() {
      for (const track of Array.from(video.textTracks)) {
        if (['captions', 'subtitles'].includes(track.kind) && /^tr(?:-|$)/i.test(track.language)) {
          track.mode = 'showing';
          return;
        }
      }
    }

    function pauseIntro() {
      request++;
      waitingForVisiblePage = false;
      automaticPlayback = false;
      video.pause();
      reflect();
    }

    function playIntro({automatic = false, fromStart = false} = {}) {
      const current = ++request;
      waitingForVisiblePage = false;
      automaticPlayback = automatic;
      if (fromStart || video.ended) video.currentTime = 0;
      announce();
      const failed = error => {
        if (current !== request || (error && error.name === 'AbortError')) return;
        automaticPlayback = false;
        announce(video.error ? 'Video yüklenemedi. Laboratuvara geçebilir veya etkileşimli rehberi açabilirsiniz.' :
          'Oynatmak için videonun üzerindeki oynat düğmesine dokunun.');
        reflect();
      };
      try {
        const started = video.play();
        if (started && typeof started.catch === 'function') started.catch(failed);
      } catch (error) {
        failed(error);
      }
      reflect();
    }

    function silentOpening(fromStart = false) {
      request++;
      video.loop = false;
      video.playsInline = true;
      video.controls = true;
      video.defaultMuted = true;
      video.muted = true;
      video.autoplay = !reduced.matches;
      enableTurkishCaptions();
      if (fromStart) video.currentTime = 0;
      if (reduced.matches) {
        pauseIntro();
        announce('Videoyu oynat düğmesinden başlatabilirsiniz.');
      } else if (document.hidden) {
        video.pause();
        waitingForVisiblePage = true;
      } else {
        playIntro({automatic: true});
      }
      reflect();
    }

    function focusAt(element) {
      if (!element.matches('button, a[href], input, video[controls], [tabindex]')) element.setAttribute('tabindex', '-1');
      element.focus({preventScroll: true});
    }

    function scrollTo(element) {
      element.scrollIntoView({behavior: reduced.matches ? 'instant' : 'smooth', block: 'start', inline: 'nearest'});
    }

    const dimmedSiblings = [];
    let expandedMode = '';
    let originalPlayerRole = null, originalModal = null, originalLabel = null;

    function reflectExpand() {
      if (!expand) return;
      const isExpanded = Boolean(expandedMode);
      label(expand, isExpanded ? 'Küçült' : 'Büyüt');
      expand.setAttribute('aria-expanded', String(isExpanded));
    }

    function restoreAttr(element, key, previous) {
      if (previous === null) element.removeAttribute(key);
      else element.setAttribute(key, previous);
    }

    function exitExpanded(restoreFocus = true) {
      if (!expandedMode) return;
      if (expandedMode === 'fallback' && player) {
        player.classList.remove('player-expanded');
        document.documentElement.classList.remove('pikas-player-expanded');
        restoreAttr(player, 'role', originalPlayerRole);
        restoreAttr(player, 'aria-modal', originalModal);
        restoreAttr(player, 'aria-label', originalLabel);
        for (const el of dimmedSiblings.splice(0)) el.inert = false;
      }
      expandedMode = '';
      reflectExpand();
      if (restoreFocus && expand && expand.isConnected) focusAt(expand);
    }

    function fallbackExpand() {
      if (!player) { announce('Bu tarayıcı tam ekran oynatmayı desteklemiyor.'); return; }
      expandedMode = 'fallback';
      originalPlayerRole = player.getAttribute('role');
      originalModal = player.getAttribute('aria-modal');
      originalLabel = player.getAttribute('aria-label');
      player.setAttribute('role', 'dialog');
      player.setAttribute('aria-modal', 'true');
      if (!player.hasAttribute('aria-label') && !player.hasAttribute('aria-labelledby')) player.setAttribute('aria-label', 'Büyütülmüş kullanım videosu');
      player.classList.add('player-expanded');
      document.documentElement.classList.add('pikas-player-expanded');
      for (let ancestor = player; ancestor && ancestor !== document.body; ancestor = ancestor.parentElement) {
        for (const sibling of ancestor.parentElement.children) {
          if (sibling !== ancestor && sibling instanceof HTMLElement && !sibling.inert) {
            sibling.inert = true; dimmedSiblings.push(sibling);
          }
        }
      }
      reflectExpand();
      focusAt(expand && player.contains(expand) ? expand : video);
    }

    function iosOrFallback() {
      if (typeof video.webkitEnterFullscreen === 'function') {
        try { video.webkitEnterFullscreen(); expandedMode = 'ios'; reflectExpand(); return; }
        catch { /* A browser can expose native fullscreen but still reject this video. */ }
      }
      fallbackExpand();
    }

    if (expand) {
      reflectExpand();
      expand.addEventListener('click', () => {
        if (expandedMode === 'fallback') { exitExpanded(); return; }
        if (expandedMode === 'ios') { video.webkitExitFullscreen?.(); return; }
        if (document.fullscreenElement === video) { document.exitFullscreen().catch(() => {}); return; }
        if (typeof video.requestFullscreen !== 'function' || document.fullscreenEnabled === false) {
          iosOrFallback(); return;
        }
        try {
          const pending = video.requestFullscreen();
          if (pending && typeof pending.catch === 'function') pending.catch(iosOrFallback);
        } catch { iosOrFallback(); }
      });
      document.addEventListener('fullscreenchange', () => {
        if (document.fullscreenElement === video) { expandedMode = 'native'; reflectExpand(); }
        else if (expandedMode === 'native') exitExpanded();
      });
      video.addEventListener('webkitbeginfullscreen', () => { expandedMode = 'ios'; reflectExpand(); });
      video.addEventListener('webkitendfullscreen', () => { if (expandedMode === 'ios') exitExpanded(); });
      document.addEventListener('keydown', event => {
        if (expandedMode !== 'fallback') return;
        if (event.key === 'Escape') { event.preventDefault(); exitExpanded(); return; }
        if (event.key !== 'Tab') return;
        const visible = Array.from(player.querySelectorAll('button, video[controls], a[href], input, [tabindex="0"]'))
          .filter(el => !el.disabled && !el.hidden && el.getClientRects().length);
        if (!visible.length) return;
        if (event.shiftKey && document.activeElement === visible[0]) {
          event.preventDefault(); focusAt(visible[visible.length - 1]);
        } else if (!event.shiftKey && document.activeElement === visible[visible.length - 1]) {
          event.preventDefault(); focusAt(visible[0]);
        }
      });
    }

    function closeMenu(restore) {
      if (menu.hidden) return;
      menu.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      if (restore) focusAt(toggle);
    }

    function openMenu() {
      menu.hidden = false;
      toggle.setAttribute('aria-expanded', 'true');
      focusAt(watch);
    }

    toggle.setAttribute('aria-controls', menu.id);
    toggle.setAttribute('aria-expanded', 'false');
    menu.hidden = true;

    playButton.addEventListener('click', () => {
      if (video.paused || video.ended) playIntro();
      else { pauseIntro(); announce(); }
    });
    soundButton.addEventListener('click', () => {
      const unmute = video.muted || video.volume === 0;
      if (unmute && video.volume === 0) video.volume = 1;
      video.muted = !unmute;
      if (unmute && (video.paused || video.ended)) playIntro();
      else { automaticPlayback = false; announce(); }
      reflect();
    });

    video.addEventListener('volumechange', () => {
      if (video.muted || video.volume === 0) enableTurkishCaptions();
      reflect();
    });
    video.addEventListener('loadedmetadata', () => {
      if (video.muted) enableTurkishCaptions();
      reflect();
    });
    const stopAudioAnalysis = () => {
      const stop = document.querySelector('[data-mic-action="stop"]');
      if (stop && !stop.disabled) stop.click();
    };
    document.addEventListener('click', event => {
      const control = event.target.closest?.('button,a');
      if (!control) return;
      if (control.matches('[data-mic-action="mic"],a[href="#canli-ses"]')) pauseIntro();
      if (control === practice || control === watch || control === enter) stopAudioAnalysis();
    }, true);
    video.addEventListener('play', () => { stopAudioAnalysis(); announce(); reflect(); });
    video.addEventListener('pause', reflect);
    video.addEventListener('ended', () => {
      automaticPlayback = false;
      announce('Video tamamlandı. Laboratuvarda aynı adımları deneyebilirsiniz.');
      reflect();
    });
    video.addEventListener('error', () => {
      automaticPlayback = false;
      announce('Video yüklenemedi. Laboratuvara geçebilir veya etkileşimli rehberi açabilirsiniz.');
      reflect();
    });
    video.addEventListener('durationchange', updateTime);
    video.addEventListener('timeupdate', updateTime);

    enter.addEventListener('click', event => {
      event.preventDefault();
      closeMenu(false); pauseIntro(); announce();
      focusAt(labTitle); scrollTo(lab);
    });
    toggle.addEventListener('click', () => menu.hidden ? openMenu() : closeMenu(true));
    close.addEventListener('click', () => closeMenu(true));
    watch.addEventListener('click', () => {
      closeMenu(false);
      focusAt(video); scrollTo(video);
      if (video.volume === 0) video.volume = 1;
      video.muted = false;
      playIntro({fromStart: true});
    });
    practice.addEventListener('click', () => {
      closeMenu(false); pauseIntro(); announce();
      const guide = window.PikasRehber;
      if (!guide || !guide.start({
        returnFocus: toggle,
        audioBase: 'rehber/ses/',
        onEnd: () => focusAt(toggle)
      })) {
        focusAt(toggle);
        announce('Etkileşimli rehber açılamadı. Sayfadaki faz düğmelerini ve sürgüyü kullanabilirsiniz.');
      }
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !menu.hidden) {
        event.preventDefault(); closeMenu(true);
      }
    });
    document.addEventListener('click', event => {
      if (!menu.hidden && !menu.contains(event.target) && !toggle.contains(event.target)) closeMenu(false);
    });
    document.addEventListener('focusin', event => {
      if (!menu.hidden && !menu.contains(event.target) && !toggle.contains(event.target)) closeMenu(false);
    });
    reduced.addEventListener('change', () => {
      if (reduced.matches && (automaticPlayback || waitingForVisiblePage)) {
        video.autoplay = false; pauseIntro();
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && waitingForVisiblePage && !reduced.matches) playIntro({automatic: true});
    });
    window.addEventListener('pagehide', () => { closeMenu(false); exitExpanded(false); pauseIntro(); });
    window.addEventListener('pageshow', event => { if (event.persisted) silentOpening(true); });
    silentOpening();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once: true});
  else init();
})();
