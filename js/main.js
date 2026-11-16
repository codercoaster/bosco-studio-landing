/* =========================================================
   Bosco Studio · interacciones
   - Lo esencial (WhatsApp, cartas, nav) funciona sin GSAP.
   - Las animaciones respetan prefers-reduced-motion.
   ========================================================= */
(() => {
  const root = document.documentElement;
  const $ = (s, ctx = document) => ctx.querySelector(s);
  const $$ = (s, ctx = document) => Array.from(ctx.querySelectorAll(s));

  const WA_NUMBER = '5491138318534';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;

  /* ---------- WhatsApp con mensaje precargado ---------- */
  $$('[data-wa]').forEach((a) => {
    a.href = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(a.dataset.wa)}`;
  });

  /* ---------- Anclas con scroll suave ----------
     En JS y no con scroll-behavior: smooth en el CSS: ese CSS hace que los
     saltos de medición de ScrollTrigger.refresh() se animen, y los start/end
     quedan corridos (el ojo del hero no volvía a su lugar).
     scrollIntoView respeta scroll-padding-top y scroll-margin-top del CSS. */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const id = decodeURIComponent(a.hash.slice(1));
    const target = id && document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    if (location.hash !== a.hash) history.pushState(null, '', a.hash);
  });

  /* ---------- Logo: recarga limpia desde arriba ---------- */
  const brand = $('.brand');
  if (brand) brand.addEventListener('click', (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // dejar abrir en pestaña nueva
    e.preventDefault();
    history.scrollRestoration = 'manual'; // que el navegador no restaure la posición
    window.scrollTo(0, 0);
    location.assign(location.pathname + location.search); // sin #hash
  });

  /* ---------- Portfolio: pestañas (patrón ARIA tabs) ---------- */
  $$('[data-tabs]').forEach((box) => {
    const tabs = $$('[role="tab"]', box);
    const list = $('[role="tablist"]', box);

    // Capa "activa" duplicada y recortada a la pestaña elegida (ver .tabs__clip)
    let clip = null;
    let current = null;
    if (list && 'clipPath' in document.documentElement.style) {
      clip = document.createElement('div');
      clip.className = 'tabs__clip';
      clip.setAttribute('aria-hidden', 'true');
      tabs.forEach((t) => {
        const s = document.createElement('span');
        s.className = 'tab';
        s.textContent = t.textContent;
        clip.appendChild(s);
      });
      list.appendChild(clip);
      list.classList.add('has-clip');
    }
    const placeClip = (tab, animate) => {
      if (!clip || !tab) return;
      const W = clip.offsetWidth;
      const H = clip.offsetHeight;
      const x = tab.offsetLeft;
      const y = tab.offsetTop;
      const w = tab.offsetWidth;
      const h = tab.offsetHeight;
      if (!animate) clip.style.transition = 'none';
      clip.style.clipPath = `inset(${y}px ${W - x - w}px ${H - y - h}px ${x}px round .75rem .75rem 0 0)`;
      if (!animate) { clip.offsetWidth; clip.style.transition = ''; } // fuerza el estilo antes de restaurar
    };
    if (clip && 'ResizeObserver' in window) new ResizeObserver(() => placeClip(current, false)).observe(list);
    if (clip && document.fonts && document.fonts.ready) document.fonts.ready.then(() => placeClip(current, false));

    const panelOf = (t) => document.getElementById(t.getAttribute('aria-controls'));
    const LEAVE_MS = 140; // = transición de .panel.is-leaving (styles.css)
    let swapTimer = 0;
    const swap = (tab) => {
      clearTimeout(swapTimer);
      swapTimer = 0;
      tabs.forEach((t) => {
        const p = panelOf(t);
        p.classList.remove('is-leaving');
        p.hidden = t !== tab;
      });
      // El alto de la página cambia: recalcular los disparadores de scroll.
      if (window.ScrollTrigger) requestAnimationFrame(() => window.ScrollTrigger.refresh());
    };

    const select = (tab, focus, initial) => {
      // Teclado (o carga inicial): cambio instantáneo, sin animar
      const instant = Boolean(focus || initial);
      box.toggleAttribute('data-instant', instant);
      const prev = current;
      current = tab;
      // La pestaña y el indicador cambian ya: el recorte viaja mientras sale el panel viejo
      placeClip(tab, !instant);
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
      });
      if (focus) tab.focus();

      if (instant || !prev || prev === tab) { swap(tab); return; }
      // Clic durante la salida: el panel viejo sigue saliendo y al terminar entra la última elegida
      if (swapTimer) return;
      panelOf(prev).classList.add('is-leaving');
      swapTimer = setTimeout(() => swap(current), LEAVE_MS);
    };
    // Sin JS se ven los tres paneles uno debajo del otro; con JS, solo el activo.
    select(tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0], false, true);
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('keydown', (e) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (step) { e.preventDefault(); select(tabs[(i + step + tabs.length) % tabs.length], true); }
        if (e.key === 'Home') { e.preventDefault(); select(tabs[0], true); }
        if (e.key === 'End') { e.preventDefault(); select(tabs[tabs.length - 1], true); }
      });
    });
  });

  /* ---------- Videos livianos: el iframe de YouTube se carga recién al tocar ---------- */
  $$('[data-yt]').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      // La miniatura queda de fondo mientras carga YouTube: sin flash negro.
      const player = document.createElement('div');
      player.className = 'video video--playing';
      const thumb = $('img', link);
      const play = $('.video__play', link);
      if (thumb) player.appendChild(thumb.cloneNode());
      if (play) player.appendChild(play.cloneNode(true));
      const iframe = document.createElement('iframe');
      iframe.src = `https://www.youtube-nocookie.com/embed/${link.dataset.yt}?autoplay=1&rel=0`;
      iframe.title = link.textContent.trim() || 'Video de YouTube';
      iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      iframe.allowFullscreen = true;
      iframe.className = 'video__frame';
      iframe.addEventListener('load', () => player.classList.add('is-loaded'), { once: true });
      player.appendChild(iframe);
      link.replaceWith(player);
      iframe.focus();
    });
  });

  /* ---------- Agenda: el calendario de Google se abre en un modal ----------
     Sin <dialog> (o sin JS) el botón abre Google en otra pestaña. */
  const agendaModal = $('[data-agenda-modal]');
  if (agendaModal && typeof agendaModal.showModal === 'function') {
    const body = $('[data-agenda-body]', agendaModal);
    $$('[data-agenda-open]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        if (!body.firstChild) {
          const iframe = document.createElement('iframe');
          iframe.src = link.href;
          iframe.title = 'Agenda de Google Calendar para reservar una asesoría gratuita';
          iframe.addEventListener('load', () => body.classList.add('is-loaded'), { once: true });
          body.appendChild(iframe);
        }
        agendaModal.showModal();
        root.classList.add('is-modal-open');
      });
    });
    $('[data-agenda-close]', agendaModal).addEventListener('click', () => agendaModal.close());
    // Click en el fondo oscuro (fuera de la caja) cierra
    agendaModal.addEventListener('click', (e) => { if (e.target === agendaModal) agendaModal.close(); });
    agendaModal.addEventListener('close', () => root.classList.remove('is-modal-open'));
  }

  /* ---------- Arrastrar carruseles con el mouse ----------
     En touch el scroll nativo ya lo hace. align: dónde encaja cada ítem al
     soltar, igual que su scroll-snap-align ('start' o 'center'). */
  const enableDragPan = (rail, align = 'center') => {
    const behavior = reduceMotion ? 'auto' : 'smooth';
    const maxScroll = () => Math.max(0, rail.scrollWidth - rail.clientWidth);
    const snapPoints = () => {
      const box = rail.getBoundingClientRect();
      const base = box.left + rail.clientLeft - rail.scrollLeft;
      const padStart = parseFloat(getComputedStyle(rail).scrollPaddingLeft) || 0;
      return [...rail.children].map((li) => {
        const r = li.getBoundingClientRect();
        return align === 'start'
          ? r.left - base - padStart
          : r.left - base + r.width / 2 - rail.clientWidth / 2;
      });
    };
    const settle = (target) => {
      const max = maxScroll();
      const nearest = snapPoints().reduce((a, b) => (Math.abs(b - target) < Math.abs(a - target) ? b : a), Infinity);
      const left = Math.min(max, Math.max(0, nearest));
      let done = false;
      const restore = () => { if (!done) { done = true; rail.style.scrollSnapType = ''; } };
      if ('onscrollend' in window && Math.abs(left - rail.scrollLeft) > 1) {
        rail.addEventListener('scrollend', restore, { once: true });
      }
      setTimeout(restore, reduceMotion ? 0 : 800); // respaldo si scrollend no llega
      rail.scrollTo({ left, behavior });
    };
    let pan = null;
    let suppressClick = false;
    rail.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || maxScroll() < 2) return;
      pan = { x: e.clientX, start: rail.scrollLeft, moved: false, lastX: e.clientX, lastT: e.timeStamp, v: 0 };
    });
    rail.addEventListener('pointermove', (e) => {
      if (!pan) return;
      const dx = e.clientX - pan.x;
      if (!pan.moved) {
        if (Math.abs(dx) < 6) return; // umbral: un click quieto sigue siendo click
        pan.moved = true;
        try { rail.setPointerCapture(e.pointerId); } catch (_) { /* puntero ya liberado */ }
        rail.classList.add('is-panning');
        rail.style.scrollSnapType = 'none';
      }
      const dt = Math.max(1, e.timeStamp - pan.lastT);
      pan.v = 0.8 * ((e.clientX - pan.lastX) / dt) + 0.2 * pan.v; // px/ms suavizado
      pan.lastX = e.clientX;
      pan.lastT = e.timeStamp;
      rail.scrollLeft = pan.start - dx;
    });
    const endPan = (e) => {
      if (!pan) return;
      const { moved, v, lastT } = pan;
      pan = null;
      if (!moved) return;
      rail.classList.remove('is-panning');
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 0);
      // Inercia: proyectar según la velocidad del flick (si el mouse se quedó quieto, sin impulso)
      const fling = e.timeStamp - lastT > 80 ? 0 : -v * 220;
      settle(rail.scrollLeft + fling);
    };
    rail.addEventListener('pointerup', endPan);
    rail.addEventListener('pointercancel', endPan);
    // Un arrastre no debe abrir el video ni girar la carta que quedó debajo del cursor
    rail.addEventListener('click', (e) => {
      if (suppressClick) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
    rail.addEventListener('dragstart', (e) => e.preventDefault());
  };

  /* ---------- Portfolio: carruseles con barra de progreso arrastrable ----------
     Sin JS se scrollean igual con dedo/trackpad; la barra solo aparece con JS. */
  $$('[data-rail]').forEach((rail) => {
    const wrap = rail.parentElement;
    const controls = $('[data-rail-controls]', wrap);
    const scrub = $('[data-rail-scrub]', wrap);
    const thumb = $('[data-rail-thumb]', wrap);
    if (!controls || !scrub || !thumb) return;

    const maxScroll = () => Math.max(0, rail.scrollWidth - rail.clientWidth);
    const geom = () => {
      const trackW = scrub.clientWidth;
      const thumbW = Math.max(40, trackW * (rail.clientWidth / rail.scrollWidth));
      return { trackW, thumbW, room: Math.max(1, trackW - thumbW) };
    };

    const update = () => {
      const max = maxScroll();
      // Todo entra: la fila se vuelve invisible pero conserva su alto (las 3 pestañas miden igual)
      controls.classList.toggle('is-static', max < 2);
      if (max < 2) return;
      const { thumbW, room } = geom();
      const progress = Math.min(1, Math.max(0, rail.scrollLeft / max));
      thumb.style.setProperty('--thumb-w', `${thumbW}px`);
      thumb.style.setProperty('--thumb-x', `${progress * room}px`);
      scrub.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
    };
    let ticking = false;
    const schedule = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { ticking = false; update(); });
    };

    const behavior = reduceMotion ? 'auto' : 'smooth';
    const go = (dir) => rail.scrollBy({ left: dir * rail.clientWidth * 0.85, behavior });

    // Arrastrar la barra mueve el carrusel en vivo (scrub)
    let drag = null;
    scrub.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const { thumbW, room } = geom();
      const box = scrub.getBoundingClientRect();
      const thumbX = (rail.scrollLeft / (maxScroll() || 1)) * room;
      let grab = e.clientX - box.left - thumbX;
      // Tocar la pista fuera del thumb: saltar para centrarlo bajo el dedo
      if (grab < 0 || grab > thumbW) grab = thumbW / 2;
      drag = { left: box.left, grab, room };
      scrub.setPointerCapture(e.pointerId);
      scrub.classList.add('is-dragging');
      rail.style.scrollSnapType = 'none'; // el snap pelearía con el arrastre
      move(e);
    });
    const move = (e) => {
      if (!drag) return;
      const x = Math.min(drag.room, Math.max(0, e.clientX - drag.left - drag.grab));
      rail.scrollLeft = (x / drag.room) * maxScroll();
    };
    const end = () => {
      if (!drag) return;
      drag = null;
      scrub.classList.remove('is-dragging');
      rail.style.scrollSnapType = ''; // al restaurarlo, se acomoda a la tarjeta más cercana
    };
    scrub.addEventListener('pointermove', move);
    scrub.addEventListener('pointerup', end);
    scrub.addEventListener('pointercancel', end);

    scrub.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (step) { e.preventDefault(); go(step); }
      if (e.key === 'Home') { e.preventDefault(); rail.scrollTo({ left: 0, behavior }); }
      if (e.key === 'End') { e.preventDefault(); rail.scrollTo({ left: maxScroll(), behavior }); }
    });

    enableDragPan(rail, 'center');

    rail.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    // El panel arranca oculto (pestañas) y las imágenes cargan tarde: re-medir al cambiar de tamaño
    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver(schedule);
      ro.observe(rail);
      [...rail.children].forEach((li) => ro.observe(li));
    }
    controls.hidden = false;
    update();
  });

  /* ---------- Planes: carrusel con puntos ----------
     El CSS lo vuelve carrusel en <1280px; arriba es grilla y los puntos se ocultan. */
  $$('.plans .combos__grid').forEach((grid) => {
    const cards = [...grid.children];
    if (cards.length < 2) return;
    const dots = document.createElement('div');
    dots.className = 'combos__dots';
    dots.setAttribute('aria-hidden', 'true'); // ayuda visual: el contenido ya es accesible
    const behavior = reduceMotion ? 'auto' : 'smooth';
    const btns = cards.map((card) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'combos__dot';
      b.tabIndex = -1;
      b.addEventListener('click', () => {
        const left = card.offsetLeft - (grid.clientWidth - card.offsetWidth) / 2;
        grid.scrollTo({ left, behavior });
      });
      dots.appendChild(b);
      return b;
    });
    grid.after(dots);

    let active = -1;
    const update = () => {
      // Todo entra: sin puntos (conservan su alto para que la sección no salte)
      dots.classList.toggle('is-static', grid.scrollWidth - grid.clientWidth < 2);
      const mid = grid.scrollLeft + grid.clientWidth / 2;
      let best = 0;
      let bestD = Infinity;
      cards.forEach((c, i) => {
        const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
        if (d < bestD) { bestD = d; best = i; }
      });
      if (best === active) return;
      active = best;
      btns.forEach((b, i) => b.classList.toggle('is-active', i === best));
    };
    let ticking = false;
    grid.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { ticking = false; update(); });
    }, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(update).observe(grid);
    update();

    enableDragPan(grid, 'center');
  });

  /* ---------- Cartas: girar al tocar ---------- */
  const sinsSection = $('[data-sins]');
  $$('[data-card]').forEach((card) => {
    card.addEventListener('click', () => {
      const flipped = card.getAttribute('aria-pressed') === 'true';
      card.setAttribute('aria-pressed', String(!flipped));
      if (sinsSection) {
        sinsSection.classList.add('has-flipped');
        sinsSection.classList.remove('is-hinting');
      }
    });
  });

  // Amago de giro la primera vez que las cartas entran en vista. Es una
  // transición (no keyframes): si se toca la carta a mitad del amago, el giro
  // sigue desde el ángulo en que está en vez de saltar a 0°.
  const sinsTrack = $('[data-sins-track]');
  if (sinsTrack) enableDragPan(sinsTrack, 'start');
  const peek = (card) => {
    // Dos amagos: va a −28° y vuelve (640 ms cada tramo, ver .card__inner)
    [[400, true], [1040, false], [2600, true], [3240, false]].forEach(([t, on]) => {
      setTimeout(() => {
        if (on && sinsSection.classList.contains('has-flipped')) return;
        card.classList.toggle('is-peeking', on);
      }, t);
    });
  };
  if (sinsSection && sinsTrack && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      if (!sinsSection.classList.contains('has-flipped')) {
        sinsSection.classList.add('is-hinting');
        const first = $('li:first-child [data-card]', sinsTrack);
        if (first && !reduceMotion) peek(first);
      }
      io.disconnect();
    }, { threshold: 0.4 });
    io.observe(sinsTrack);
  }

  /* ---------- Nav sólida al scrollear ---------- */
  const nav = $('[data-nav]');
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      nav.classList.toggle('is-scrolled', y > 8);
      ticking = false;
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Nav: subrayar la sección en la que estás ----------
     La sección activa es la que cruza la mitad de la pantalla. */
  const navLinks = $$('.nav__links a[href^="#"]');
  if ('IntersectionObserver' in window && navLinks.length) {
    const linkFor = new Map();
    navLinks.forEach((a) => {
      const section = document.getElementById(a.getAttribute('href').slice(1));
      if (section) linkFor.set(section, a);
    });
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const a = linkFor.get(entry.target);
        a.classList.toggle('is-active', entry.isIntersecting);
        if (entry.isIntersecting) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
    }, { rootMargin: '-50% 0px -50% 0px' });
    linkFor.forEach((_, section) => spy.observe(section));
  }

  /* ---------- Sin GSAP (CDN caído o tardío): mostrar todo y salir ----------
     Si el respaldo de 2,5 s del <head> ya sacó .js, todo está visible: animar
     ahora haría desaparecer y volver a entrar el ojo y los títulos. */
  if (!window.gsap || !window.ScrollTrigger || !root.classList.contains('js')) {
    root.classList.remove('js');
    return;
  }

  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);

  // Movimiento reducido: solo fundidos de opacidad, sin desplazamientos ni giros.
  if (reduceMotion) {
    gsap.to('[data-eye], [data-hero-item]', { opacity: 1, duration: 0.4, ease: 'power1.out', stagger: 0.05 });
    ScrollTrigger.batch('[data-reveal]', {
      start: 'top 92%',
      once: true,
      onEnter: (els) => gsap.to(els, { opacity: 1, duration: 0.4, ease: 'power1.out' }),
    });
    return;
  }

  const EASE = 'expo.out'; // equivalente a cubic-bezier(.16, 1, .3, 1)

  /* ---------- Intro del hero ---------- */
  gsap.timeline({ defaults: { ease: EASE } })
    .fromTo('[data-eye]', { scale: 0.94, opacity: 0 }, { scale: 1, opacity: 1, duration: 1.2 }) // arranca oculto desde el CSS
    .from('[data-eye-ring]', { rotate: -20, duration: 1.8 }, 0)
    .to('[data-hero-item]', { opacity: 1, y: 0, duration: 0.9, stagger: 0.08 }, 0.15);

  /* ---------- Ojos que miran ----------
     La mirada es un estado { nx, ny } en [-1, 1] que se anima con quickTo y se
     aplica en cada tick mientras el ojo está visible:
     - con WebGL (js/eye-gl.js) la pintura se proyecta sobre una esfera que gira:
       lo del centro casi no se deforma y lo del borde se aplasta, y se lee como
       una bola de verdad;
     - sin WebGL, el globo CSS se traslada y se inclina en 3D (un plano: peor,
       pero el iris al menos se escorza). */
  function createEye({ el, globe, canvas, ring, pupil, K, R1, max, tilt, glTilt, still = false }) {
    const gaze = { nx: 0, ny: 0 };
    const qnx = gsap.quickTo(gaze, 'nx', { duration: 0.5, ease: 'power3.out' });
    const qny = gsap.quickTo(gaze, 'ny', { duration: 0.5, ease: 'power3.out' });
    const DEG = Math.PI / 180;
    let sphere = null;
    let visible = false;

    const apply = () => {
      const { nx, ny } = gaze;
      if (sphere) {
        sphere.render({
          yaw: nx * glTilt * DEG,
          pitch: ny * glTilt * DEG,
          spin: ring ? gsap.getProperty(ring, 'rotation') * DEG : 0,
          dilate: pupil ? gsap.getProperty(pupil, 'scale') : 1,
        });
      } else {
        const d = el.offsetWidth * max;
        gsap.set(globe, { x: nx * d, y: ny * d, rotationY: nx * tilt, rotationX: -ny * tilt });
      }
    };
    const move = (nx, ny) => { qnx(nx); qny(ny); };

    // WebGL en cuanto la imagen está decodificada; si falla, sigue el ojo CSS.
    const img = $('img', globe);
    if (canvas && img && window.createSphereEye) {
      const start = () => {
        sphere = window.createSphereEye(canvas, { img, K, R1 });
        if (!sphere) return;
        el.classList.add('is-gl');
        gsap.set(globe, { clearProps: 'transform' });
        canvas.addEventListener('eye:lost', () => { sphere = null; el.classList.remove('is-gl'); });
        apply();
      };
      (img.complete ? Promise.resolve() : new Promise((res) => img.addEventListener('load', res, { once: true })))
        .then(() => img.decode().catch(() => {}))
        .then(start);
    }
    const lookAt = (x, y) => {
      if (!visible) return;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = x - cx;
      const dy = y - cy;
      // Cada eje contra el espacio real hasta el borde de la pantalla en esa
      // dirección: el ojo llega al máximo en los cuatro bordes, esté donde esté.
      const floor = r.width * 0.25;
      const rx = Math.max(dx >= 0 ? window.innerWidth - cx : cx, floor);
      const ry = Math.max(dy >= 0 ? window.innerHeight - cy : cy, floor);
      let nx = dx / rx;
      let ny = dy / ry;
      const m = Math.min(1, Math.hypot(nx, ny));
      if (!m) return move(0, 0);
      const s = Math.pow(m, 0.6) / Math.hypot(nx, ny); // responde rápido cerca del ojo
      move(nx * s, ny * s);
    };

    // Ojo quieto: un solo render (start) y eye-gl.js re-renderiza en resize.
    if (still) return { lookAt: () => {} };

    // Visibilidad con IntersectionObserver y no con ScrollTrigger: cada
    // ScrollTrigger.refresh() (p. ej. al cambiar de pestaña) podía dejar el
    // onToggle desincronizado y el ojo quedaba congelado al volver al hero.
    const setVisible = (on) => {
      if (on === visible) return;
      visible = on;
      if (visible) gsap.ticker.add(apply); else gsap.ticker.remove(apply);
    };
    new IntersectionObserver(([e]) => setVisible(e.isIntersecting)).observe(el);

    // Arrastre táctil, tipo trackball: arrastrar medio ojo = giro máximo.
    // Al soltar, se queda ~2 s donde quedó y después vuelve a mirar al frente.
    let dragging = false;
    let returnCall = null;
    let origin = { nx: 0, ny: 0 };
    const dragStart = () => {
      dragging = true;
      if (returnCall) { returnCall.kill(); returnCall = null; }
      origin = { nx: gaze.nx, ny: gaze.ny };
    };
    const dragTo = (dx, dy) => {
      const half = el.offsetWidth / 2 || 1;
      let nx = origin.nx + dx / half;
      let ny = origin.ny + dy / half;
      const m = Math.hypot(nx, ny);
      if (m > 1) { nx /= m; ny /= m; }
      move(nx, ny);
    };
    const dragEnd = () => {
      if (!dragging) return;
      dragging = false;
      returnCall = gsap.delayedCall(2, () => { returnCall = null; move(0, 0); });
    };

    return { lookAt, dragStart, dragTo, dragEnd };
  }

  // CSS (respaldo) — hero: zoom ×1,6 → sobra un 30% por lado. Inclinado 35°, el
  // lado de atrás del recorrido mide 0,8 × cos 35° ≈ 0,66, la perspectiva lo
  // acerca (×1,2 ≈ 0,79); menos el recorrido 0,2 queda ≈ 0,59 > 0,5: no asoma.
  // Ojo chico: la imagen tiene zoom ×2,4, le sobra margen.
  // WebGL — K: radio de pintura (unidades de imagen) por 90° en el centro; R1: radio
  // del iris en la imagen (hasta ahí rígido, afuera las escenas se estiran para que
  // la pintura llegue a 135° y no asome el fondo al girar). glTilt: giro máximo de
  // la esfera. A 40° el centro de la pupila llega a sin 40° ≈ 0,64 del radio.
  const heroEye = createEye({
    el: $('[data-eye]'), globe: $('[data-eye-globe]'), canvas: $('[data-eye-canvas]'),
    ring: $('[data-eye-ring]'), pupil: $('[data-eye-pupil]'),
    K: 0.6, R1: 0.22, max: 0.2, tilt: 35, glTilt: 40,
  });
  createEye({
    el: $('[data-mini-eye]'), globe: $('[data-mini-globe]'), canvas: $('[data-mini-canvas]'),
    K: 0.6, R1: 0.22, max: 0.2, tilt: 35, glTilt: 40, still: true,
  });

  // El ojo del cierre se abre al entrar en pantalla: arranca cerrado, los
  // párpados se separan y el ojo se asienta con un leve acercamiento.
  const miniLids = $$('[data-mini-lid]');
  gsap.set(miniLids, { scaleY: 1 });
  gsap.timeline({
    defaults: { ease: EASE },
    scrollTrigger: { trigger: '[data-mini-eye]', start: 'top 85%', once: true },
  })
    .to(miniLids, { scaleY: 0, duration: 0.9, delay: 0.15 })
    .from('[data-mini-eye]', { scale: 0.9, duration: 1.1 }, '<');

  if (finePointer) {
    window.addEventListener('pointermove', (e) => {
      heroEye.lookAt(e.clientX, e.clientY);
    }, { passive: true });
  } else {
    // Un toque en la pantalla atrae la mirada (salvo sobre el ojo: ahí se arrastra).
    window.addEventListener('touchstart', (e) => {
      if (e.target.closest && e.target.closest('[data-eye]')) return;
      const t = e.touches[0];
      heroEye.lookAt(t.clientX, t.clientY);
    }, { passive: true });
  }

  // Arrastrar el ojo con el dedo lo orienta. Un tap quieto sigue siendo click (giro).
  const heroEl = $('[data-eye]');
  let eyeDrag = null;
  let eyeDragged = false;
  heroEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    eyeDrag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    eyeDragged = false;
    try { heroEl.setPointerCapture(e.pointerId); } catch (_) { /* puntero ya liberado */ }
    heroEye.dragStart();
  });
  heroEl.addEventListener('pointermove', (e) => {
    if (!eyeDrag || e.pointerId !== eyeDrag.id) return;
    const dx = e.clientX - eyeDrag.x;
    const dy = e.clientY - eyeDrag.y;
    if (!eyeDragged && Math.hypot(dx, dy) < 6) return; // umbral: un tap quieto sigue siendo tap
    eyeDragged = true;
    heroEye.dragTo(dx, dy);
  });
  const endEyeDrag = (e) => {
    if (!eyeDrag || e.pointerId !== eyeDrag.id) return;
    eyeDrag = null;
    heroEye.dragEnd();
  };
  heroEl.addEventListener('pointerup', endEyeDrag);
  heroEl.addEventListener('pointercancel', endEyeDrag);

  /* ---------- La pupila se dilata al mirar los botones de cotizar ----------
     Detalle poco frecuente, solo con mouse. Entra en 300 ms y vuelve más rápido. */
  if (finePointer) {
    const pupil = $('[data-eye-pupil]');
    $$('[data-dilate]').forEach((target) => {
      target.addEventListener('pointerenter', () => gsap.to(pupil, { scale: 1.15, duration: 0.3, ease: 'power3.out', overwrite: 'auto' }));
      target.addEventListener('pointerleave', () => gsap.to(pupil, { scale: 1, duration: 0.2, ease: 'power3.out', overwrite: 'auto' }));
    });
  }

  // Click: la rueda (con pupila y brillo) da una vuelta entera. Clicks seguidos suman vueltas
  // (el destino se acumula, así siempre termina derecha).
  const spinners = $$('[data-eye-ring], [data-eye-pupil], [data-eye-glint]'); // en WebGL el shader gira el brillo con la rueda
  let spinTo = 0;
  $('[data-eye]').addEventListener('click', () => {
    if (eyeDragged) { eyeDragged = false; return; } // venía de un arrastre: no gira
    spinTo += 360;
    gsap.to(spinners, { rotation: spinTo, duration: 1.4, ease: 'expo.out', overwrite: 'auto' });
  });

  const hero = $('[data-hero]');
  // Parallax: el ojo baja hasta un 12% de su alto, pero nunca más que el hueco
  // libre sobre la marquesina (si no, se mete debajo y se ve cortado). offsetTop
  // ignora transforms, así que la medida no depende del parallax actual.
  const eyeWrap = $('.hero__eye-wrap');
  const marquee = $('.marquee', hero);
  const eyeRoom = () => {
    const max = eyeWrap.offsetHeight * 0.12;
    if (!marquee) return max;
    const gap = marquee.offsetTop - (eyeWrap.offsetTop + eyeWrap.offsetHeight) - 16;
    return Math.max(0, Math.min(max, gap));
  };
  // Sin tween: la posición sale directo del progreso del scroll (hueco × progreso).
  // Un tween con invalidateOnRefresh tomaba como "inicio" la posición que tenía
  // al recalcular (p. ej. al cambiar de pestaña más abajo) y al volver arriba el
  // ojo no regresaba a su lugar. Así, en el top el progreso es 0 → y = 0.
  let room = 0;
  const setEyeY = gsap.quickTo(eyeWrap, 'y', { duration: 0.6, ease: 'power3.out' });
  ScrollTrigger.create({
    trigger: hero,
    start: 'top top',
    end: 'bottom top',
    onRefresh: (self) => { room = eyeRoom(); setEyeY(room * self.progress, room * self.progress); },
    onUpdate: (self) => setEyeY(room * self.progress),
  });

  /* ---------- Nav clara sobre secciones oscuras ---------- */
  $$('[data-dark]').forEach((section) => {
    ScrollTrigger.create({
      trigger: section,
      start: () => `top ${nav.offsetHeight / 2}`,
      end: () => `bottom ${nav.offsetHeight / 2}`,
      toggleClass: { targets: nav, className: 'is-dark' },
    });
  });

  /* ---------- Títulos: cada línea sube detrás de una máscara ----------
     El clip-path viaja con la línea: recortar por abajo lo mismo que se
     desplaza equivale a una ventana fija por la que asoma el texto. Se arma
     en el mismo tick en que se saca data-reveal, así no hay un frame visible. */
  $$('.section-title[data-reveal], .closing__title[data-reveal]').forEach((title) => {
    title.innerHTML = title.innerHTML
      .split(/<br\s*\/?>/i)
      .map((part) => `<span class="line">${part.trim()}</span>`)
      .join('');
    title.removeAttribute('data-reveal');
    const lines = $$('.line', title);
    gsap.set(lines, { clipPath: 'inset(0% 0% 100% 0%)', yPercent: 100 });
    ScrollTrigger.create({
      trigger: title,
      start: 'top 88%',
      once: true,
      onEnter: () => gsap.to(lines, {
        clipPath: 'inset(0% 0% 0% 0%)',
        yPercent: 0,
        duration: 0.9,
        delay: 0.06, // después del eyebrow
        ease: EASE,
        stagger: 0.09,
        clearProps: 'clipPath,transform',
      }),
    });
  });

  /* ---------- Reveals de sección ---------- */
  ScrollTrigger.batch('[data-reveal]', {
    start: 'top 88%',
    once: true,
    onEnter: (els) => gsap.to(els, {
      opacity: 1, y: 0, duration: 0.8, ease: EASE, stagger: 0.07, overwrite: true,
    }),
  });

  /* ---------- Contadores ---------- */
  $$('[data-count]').forEach((el) => {
    const end = Number(el.dataset.count);
    const state = { v: 0 };
    el.textContent = '0';
    ScrollTrigger.create({
      trigger: el,
      start: 'top 90%',
      once: true,
      onEnter: () => gsap.to(state, {
        v: end,
        duration: 1.4,
        ease: 'power3.out',
        onUpdate: () => { el.textContent = Math.round(state.v); },
      }),
    });
  });

  // Recalcular posiciones cuando cargan las fuentes (cambian alturas).
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  }
})();
