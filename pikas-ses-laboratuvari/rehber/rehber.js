(function () {
  'use strict';

  const lessons = [
    {
      kind: 'chart', title: 'Toplam dalgayı bulun',
      text: 'Yeşil, düz çizgi iki dalganın toplamıdır. Bir periyodu soldan sağa izleyin. Devam etmek için grafiğe dokunun.',
      selectors: ['#chart'], audio: 1
    },
    {
      kind: 'preset', title: 'Aynı fazı deneyin',
      text: 'Aydınlatılan “Aynı faz · 0°” düğmesine dokunun. Tepeler üst üste gelir. Toplamın tek dalgaya göre RMS oranı 2,000 olur.',
      selectors: ['[data-deg="0"]'], audio: 2
    },
    {
      kind: 'preset', title: 'Çeyrek tur kaydırın',
      text: '“Çeyrek tur · 90°” düğmesine dokunun. İkinci dalga çeyrek periyot kayar. RMS oranı yaklaşık 1,414 olur.',
      selectors: ['[data-deg="90"]'], audio: 3
    },
    {
      kind: 'preset', title: 'Karşı fazı deneyin',
      text: '“Karşı faz · 180°” düğmesine dokunun. Eşit genlikli dalgalarda bir tepe diğerinin çukuruna denk gelir. Modelde toplam sıfırdır.',
      selectors: ['[data-deg="180"]'], audio: 4
    },
    {
      kind: 'slider', title: 'Fazı kendiniz değiştirin',
      text: 'Faz sürgüsünü yeni bir değere çekip bırakın. Klavyede ok tuşlarını kullanabilirsiniz. Örnek gösterim sürgüyü 180°’den 120°’ye taşır.',
      selectors: ['#phase'], audio: 5
    },
    {
      kind: 'table', title: 'Tablodaki kontrolü okuyun',
      text: 'Tek dalga kontrolünün RMS oranı 1,000’dir. Son satırda seçtiğiniz fazın sonucunu bulun. İndirme seçeneklerine geçmek için tabloya dokunun.',
      selectors: ['#rows'], audio: 6
    },
    {
      kind: 'download', title: 'CSV serisini seçin',
      text: 'İlk düğme rapordaki sabit koşulları, ikincisi seçili fazın serisini indirir. İndirmek için bir düğmeye dokunun. İndirmeden bitirmek için “Bitir”i seçin.',
      selectors: ['#records', '#current']
    }
  ];

  let active = null;
  const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (n, low, high) => Math.max(low, Math.min(n, Math.max(low, high)));

  function node(tag, className, value) {
    const result = document.createElement(tag);
    result.className = className;
    if (value !== undefined) result.textContent = value;
    return result;
  }

  function control(className, label) {
    const button = node('button', 'pkr-button ' + className, label);
    button.type = 'button';
    return button;
  }

  function targetsFor(lesson) {
    return lesson.selectors.map(selector => {
      const element = document.querySelector(selector);
      return lesson.kind === 'table' && element ? element.closest('table') || element : element;
    }).filter(Boolean);
  }

  function bounds(elements) {
    const rects = elements.map(item => item.getBoundingClientRect());
    return {
      left: Math.min(...rects.map(r => r.left)),
      right: Math.max(...rects.map(r => r.right)),
      top: Math.min(...rects.map(r => r.top)),
      bottom: Math.max(...rects.map(r => r.bottom))
    };
  }

  function visibleScreen() {
    const vp = window.visualViewport;
    const left = vp ? vp.offsetLeft : 0, top = vp ? vp.offsetTop : 0;
    const width = vp ? vp.width : document.documentElement.clientWidth;
    const height = vp ? vp.height : window.innerHeight;
    return {left, top, width, height, right: left + width, bottom: top + height};
  }

  function rect(element, x, y, w, h) {
    Object.assign(element.style, {left: x + 'px', top: y + 'px', width: Math.max(0, w) + 'px', height: Math.max(0, h) + 'px'});
  }

  function launch(options = {}) {
    if (!document.body || !lessons.every(item => targetsFor(item).length === item.selectors.length)) return false;
    if (active) return true;
    const prior = options.returnFocus instanceof HTMLElement ? options.returnFocus : document.activeElement;
    const root = node('div', 'pkr-root');
    const shades = ['top', 'bottom', 'left', 'right'].map(side => node('div', 'pkr-shade pkr-' + side));
    const outline = node('div', 'pkr-outline');
    const mark = node('div', 'pkr-touch'); mark.setAttribute('aria-hidden', 'true');
    shades.forEach(item => item.setAttribute('aria-hidden', 'true'));
    outline.setAttribute('aria-hidden', 'true');
    const card = node('section', 'pkr-card');
    card.setAttribute('aria-label', 'Etkileşimli laboratuvar rehberi');
    const bar = node('div', 'pkr-bar');
    const stepLabel = node('span', 'pkr-count');
    const close = control('pkr-leave', 'Kapat'); close.setAttribute('aria-label', 'Rehberi kapat');
    bar.append(stepLabel, close);
    const title = node('h2', 'pkr-title'); title.tabIndex = -1;
    const desc = node('p', 'pkr-desc');
    const feedback = node('p', 'pkr-feedback'); feedback.setAttribute('role', 'status');
    const aux = node('div', 'pkr-actions');
    const demo = control('pkr-demo', 'Örnek göster');
    const voice = control('pkr-voice', 'Sesli anlatım'); voice.setAttribute('aria-pressed', 'false');
    aux.append(demo, voice);
    const nav = node('div', 'pkr-nav');
    const back = control('pkr-back', 'Geri');
    const next = control('pkr-next', 'İleri');
    nav.append(back, next);
    card.append(bar, title, desc, feedback, aux, nav);
    root.append(...shades, outline, mark, card);
    document.body.append(root);
    let index = 0, elements = [], originalTab = [], highlighted = [];
    let layoutFrame = 0, demoFrame = 0, advanceTimer = 0, voiceOn = false, audio = null;
    let dragStart = null, sliderChanged = false, playingSample = false;
    const listeners = new AbortController();
    const decoration = new ResizeObserver(() => scheduleLayout());
    decoration.observe(card);
    const signal = listeners.signal;
    const listen = (target, type, callback, args = {}) => target.addEventListener(type, callback, {...args, signal});

    function clearMedia() {
      if (audio) { audio.pause(); audio = null; }
    }
    function narrate() {
      clearMedia();
      const key = lessons[index].audio;
      if (!voiceOn || !key || !options.audioBase) return;
      const base = String(options.audioBase).replace(/\/?$/, '/');
      const player = new Audio(base + String(key).padStart(2, '0') + '.mp3');
      audio = player;
      player.play().catch(() => {
        if (audio !== player) return;
        voiceOn = false; voice.setAttribute('aria-pressed', 'false');
        feedback.textContent = 'Ses kaydı açılamadı. Bu adımı ekrandan takip edebilirsiniz.';
        scheduleLayout();
      });
    }
    function cleanTarget() {
      highlighted.forEach(el => el.classList.remove('pkr-target'));
      originalTab.forEach(([el, attr]) => attr === null ? el.removeAttribute('tabindex') : el.setAttribute('tabindex', attr));
      highlighted = []; originalTab = [];
    }
    function cancelDemo() {
      if (demoFrame) cancelAnimationFrame(demoFrame);
      demoFrame = 0; playingSample = false;
      mark.classList.remove('pkr-animating', 'pkr-pressed');
      card.removeAttribute('aria-busy');
    }
    function clearTimers() {
      window.clearTimeout(advanceTimer);
      advanceTimer = 0;
      cancelDemo();
    }
    function closeGuide(reason = 'closed') {
      if (!active) return;
      active = null;
      clearTimers(); clearMedia(); cleanTarget(); decoration.disconnect(); listeners.abort();
      if (layoutFrame) cancelAnimationFrame(layoutFrame);
      root.remove();
      const restore = prior && prior.isConnected && prior !== document.body && prior.getClientRects().length ? prior : document.querySelector('[data-pikas-guide], #guideLaunch, #phase');
      if (restore && restore.isConnected) restore.focus({preventScroll: true});
      if (typeof options.onEnd === 'function') options.onEnd({reason, step: index + 1});
    }
    function focusTargetCoordinates() {
      const target = bounds(elements);
      const screen = visibleScreen();
      const pad = lessons[index].kind === 'slider' ? 7 : 4;
      return {
        left: clamp(target.left - pad, screen.left, screen.right),
        right: clamp(target.right + pad, screen.left, screen.right),
        top: clamp(target.top - pad, screen.top, screen.bottom),
        bottom: clamp(target.bottom + pad, screen.top, screen.bottom)
      };
    }
    function pointerAt(x, y) {
      mark.style.left = x + 'px'; mark.style.top = y + 'px';
    }
    function alignPointer() {
      if (!elements.length) return;
      const el = elements[0], r = el.getBoundingClientRect(), kind = lessons[index].kind;
      let x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2;
      if (kind === 'slider') {
        const offset = 9;
        const frac = (Number(el.value) - Number(el.min)) / (Number(el.max) - Number(el.min));
        x = r.left + offset + frac * (r.width - 2 * offset);
      } else if (kind === 'chart') {
        x = r.left + r.width * .58; y = r.top + r.height * .55;
      } else if (kind === 'table') {
        x = r.right - 23; y = r.bottom - 19;
      } else if (kind === 'preset' || kind === 'download') {
        x = r.right - 10; y = r.bottom - 7;
      }
      pointerAt(x, y);
    }
    function layout() {
      layoutFrame = 0;
      if (!active || !elements.length) return;
      const s = visibleScreen(), hole = focusTargetCoordinates();
      const margin = 10, gap = 13;
      card.style.maxHeight = Math.max(105, s.height * (s.height < 490 ? .49 : .53)) + 'px';
      card.style.maxWidth = Math.max(160, s.width - 2 * margin) + 'px';
      const cardHeight = card.offsetHeight, cardWidth = card.offsetWidth;
      rect(shades[0], s.left, s.top, s.width, hole.top - s.top);
      rect(shades[1], s.left, hole.bottom, s.width, s.bottom - hole.bottom);
      rect(shades[2], s.left, hole.top, hole.left - s.left, hole.bottom - hole.top);
      rect(shades[3], hole.right, hole.top, s.right - hole.right, hole.bottom - hole.top);
      rect(outline, hole.left, hole.top, hole.right - hole.left, hole.bottom - hole.top);
      let x, y;
      if (hole.right + gap + cardWidth <= s.right - margin) {
        x = hole.right + gap; y = clamp((hole.top + hole.bottom - cardHeight) / 2, s.top + margin, s.bottom - margin - cardHeight);
      } else if (hole.left - gap - cardWidth >= s.left + margin) {
        x = hole.left - gap - cardWidth; y = clamp((hole.top + hole.bottom - cardHeight) / 2, s.top + margin, s.bottom - margin - cardHeight);
      } else {
        x = clamp((hole.left + hole.right - cardWidth) / 2, s.left + margin, s.right - margin - cardWidth);
        const below = s.bottom - hole.bottom, above = hole.top - s.top;
        y = below >= cardHeight + gap + margin || below >= above ? hole.bottom + gap : hole.top - gap - cardHeight;
        y = clamp(y, s.top + margin, s.bottom - margin - cardHeight);
      }
      card.style.left = x + 'px'; card.style.top = y + 'px';
      alignPointer();
    }
    function scheduleLayout() {
      if (!layoutFrame && active) layoutFrame = requestAnimationFrame(layout);
    }
    function reveal() {
      layout();
      const r = bounds(elements), s = visibleScreen();
      const cent = (r.top + r.bottom) / 2;
      const enoughSideSpace = s.right - r.right > card.offsetWidth + 26 || r.left - s.left > card.offsetWidth + 26;
      const available = enoughSideSpace ? s.height : Math.max(0, s.height - card.offsetHeight - 16);
      const intended = s.top + available / 2;
      const intersects = r.top >= s.top + 8 && r.bottom <= s.bottom - 8;
      const cardBox = card.getBoundingClientRect();
      const cardOverlaps = cardBox.left < r.right && cardBox.right > r.left && cardBox.top < r.bottom && cardBox.bottom > r.top;
      if (!intersects || cardOverlaps) {
        window.scrollBy({top: cent - intended, behavior: reduceMotion() ? 'instant' : 'smooth'});
      }
    }
    function show(newIndex) {
      if (!active) return;
      clearTimers(); cleanTarget(); clearMedia();
      index = newIndex;
      const lesson = lessons[index]; elements = targetsFor(lesson);
      if (!elements.length) {closeGuide('unavailable'); return;}
      for (const el of elements) {
        el.classList.add('pkr-target'); highlighted.push(el);
        if (!el.matches('button,a[href],input,[tabindex]')) {
          originalTab.push([el, el.getAttribute('tabindex')]); el.tabIndex = 0;
        }
      }
      dragStart = null; sliderChanged = false;
      stepLabel.textContent = 'Etkileşimli rehber · ' + (index + 1) + '/' + lessons.length;
      title.textContent = lesson.title; title.setAttribute('aria-label', (index + 1) + '. adım. ' + lesson.title);
      desc.textContent = lesson.text;
      feedback.textContent = '';
      back.disabled = index === 0;
      next.textContent = index === lessons.length - 1 ? 'Bitir' : 'İleri';
      demo.hidden = !['preset', 'slider', 'download'].includes(lesson.kind);
      demo.textContent = lesson.kind === 'download' ? 'Dokunuşu göster' : 'Örnek göster';
      voice.hidden = !options.audioBase || !lesson.audio;
      aux.hidden = demo.hidden && voice.hidden;
      card.scrollTop = 0;
      title.focus({preventScroll: true});
      reveal(); narrate();
    }
    function advance() {
      if (index < lessons.length - 1) show(index + 1);
      else closeGuide('completed');
    }
    function afterInteraction(message, delay = 520) {
      if (advanceTimer) return;
      feedback.textContent = message;
      const step = index;
      advanceTimer = window.setTimeout(() => {
        advanceTimer = 0;
        if (active && step === index) advance();
      }, reduceMotion() ? 260 : delay);
    }
    function sliderTo(value) {
      const slider = elements[0];
      slider.value = String(Math.round(value));
      slider.dispatchEvent(new Event('input', {bubbles: true}));
      alignPointer();
    }
    function sample() {
      clearTimers();
      const kind = lessons[index].kind;
      if (kind === 'preset') {
        elements[0].click(); return;
      }
      if (kind === 'download') {
        mark.classList.add('pkr-pressed');
        feedback.textContent = 'İlk düğme raporun sabit serisini indirir. İkinci düğme ekrandaki fazı kullanır.';
        const first = elements[0], second = elements[1];
        if (!reduceMotion()) {
          let start;
          function move(now) {
            if (!start) start = now;
            const progress = Math.min(1, (now - start) / 850);
            const a = first.getBoundingClientRect(), b = second.getBoundingClientRect();
            pointerAt(a.right - 10 + (b.right - a.right) * progress, a.bottom - 7 + (b.bottom - a.bottom) * progress);
            if (progress < 1) demoFrame = requestAnimationFrame(move);
            else demoFrame = 0;
          }
          demoFrame = requestAnimationFrame(move);
        }
        return;
      }
      if (kind !== 'slider') return;
      playingSample = true;
      mark.classList.add('pkr-animating');
      sliderTo(180);
      if (reduceMotion()) {finishSlider(); return;}
      let start, lastUpdate = -1;
      function draw(time) {
        if (!playingSample) return;
        if (!start) start = time;
        const fraction = Math.min(1, (time - start) / 1450);
        const degree = Math.round(180 - 60 * fraction);
        if (degree !== lastUpdate) {sliderTo(degree); lastUpdate = degree;}
        if (fraction < 1) demoFrame = requestAnimationFrame(draw);
        else finishSlider();
      }
      demoFrame = requestAnimationFrame(draw);
    }
    function finishSlider() {
      sliderTo(120); cancelDemo();
      // Keep the sample visible until the learner advances or drags the actual control.
      feedback.textContent = '120° seçildi. Toplamın tek dalgaya RMS oranı 1,000. Şimdi sürgüyü siz hareket ettirebilir veya ileri geçebilirsiniz.';
    }
    function focusOrder() {
      return [...elements, close, demo, voice, back, next].filter(el => !el.hidden && !el.disabled && el.getClientRects().length);
    }

    listen(close, 'click', () => closeGuide());
    listen(back, 'click', () => index > 0 && show(index - 1));
    listen(next, 'click', advance);
    listen(demo, 'click', sample);
    listen(voice, 'click', () => {
      voiceOn = !voiceOn; voice.setAttribute('aria-pressed', String(voiceOn));
      if (voiceOn) narrate(); else clearMedia();
    });
    function inTarget(event) {
      return elements.some(el => el === event.target || el.contains(event.target));
    }
    listen(document, 'click', event => {
      if (!active || !inTarget(event)) return;
      const lesson = lessons[index];
      if (lesson.kind === 'preset') afterInteraction(elements[0].getAttribute('data-deg') + '° seçildi.');
      if (lesson.kind === 'chart' || lesson.kind === 'table') advance();
      if (lesson.kind === 'download') afterInteraction('CSV indirme komutu verildi.', 750);
    });
    listen(document, 'pointerdown', event => {
      if (lessons[index].kind !== 'slider' || !inTarget(event)) return;
      clearTimers(); dragStart = Number(elements[0].value); sliderChanged = false;
    }, {capture: true});
    listen(document, 'input', event => {
      if (lessons[index].kind !== 'slider' || !inTarget(event) || playingSample) return;
      sliderChanged = true; alignPointer();
    });
    listen(document, 'change', event => {
      if (lessons[index].kind !== 'slider' || !inTarget(event) || playingSample) return;
      // Let keyboard users choose further integer steps before proceeding manually.
      if (dragStart !== null && sliderChanged) afterInteraction(elements[0].value + '° seçildi.');
      else feedback.textContent = elements[0].value + '° seçildi. Oklarla devam edin veya “İleri”yi seçin.';
    });
    listen(document, 'pointerup', () => {
      if (lessons[index].kind !== 'slider' || dragStart === null) return;
      if (sliderChanged && Number(elements[0].value) !== dragStart) afterInteraction(elements[0].value + '° seçildi.');
      dragStart = null;
    });
    listen(document, 'pointercancel', () => {dragStart = null; sliderChanged = false;});
    listen(document, 'keydown', event => {
      if (event.key === 'Escape') {event.preventDefault(); closeGuide(); return;}
      const kind = lessons[index].kind;
      if ((kind === 'chart' || kind === 'table') && inTarget(event) && ['Enter',' '].includes(event.key)) {
        event.preventDefault(); advance(); return;
      }
      if (kind === 'slider' && inTarget(event) && playingSample) cancelDemo();
      if (event.key === 'Tab') {
        const items = focusOrder(), now = items.indexOf(document.activeElement);
        const index = now < 0 ? (event.shiftKey ? items.length - 1 : 0) : (now + (event.shiftKey ? -1 : 1) + items.length) % items.length;
        event.preventDefault(); items[index].focus({preventScroll:true});
      }
    }, {capture: true});
    listen(window, 'scroll', scheduleLayout, {capture:true, passive:true});
    listen(window, 'resize', scheduleLayout, {passive:true});
    if (window.visualViewport) {
      listen(window.visualViewport,'resize',scheduleLayout,{passive:true});
      listen(window.visualViewport,'scroll',scheduleLayout,{passive:true});
    }
    active = {stop:closeGuide}; show(0); return true;
  }

  window.PikasRehber = {start:launch, stop:() => {if (active) active.stop();}};
})();
