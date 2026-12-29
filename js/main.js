/* =========================================================
   Bosco Studio · interacciones
   - Lo esencial (WhatsApp, cartas, nav) funciona sin GSAP.
   - Las animaciones respetan prefers-reduced-motion.
   ========================================================= */
(() => {
  const root = document.documentElement;
  const $ = (s, ctx = document) => ctx.querySelector(s);
  const $$ = (s, ctx = document) => Array.from(ctx.querySelectorAll(s));

  const WA_NUMBER = '5491133941716';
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

  /* ---------- Hero en mobile: la primera pantalla termina en el título ----------
     Se suma aire arriba del ojo hasta que "Una forma diferente de mirar." quede
     justo al pie de la pantalla; los textos de abajo aparecen al scrollear.
     Se mide con el alto inicial (barra del navegador visible, como svh) y solo se
     recalcula si cambia el ancho: así la barra de URL al scrollear no hace saltar
     el layout. offsetTop ignora el transform de la intro. */
  const heroBox = $('[data-hero]');
  const heroTitle = $('.hero__title');
  const mobileHero = window.matchMedia('(max-width: 899.98px)');
  let foldW = 0;
  const fitHeroFold = (force) => {
    if (!heroBox || !heroTitle) return;
    if (!force && window.innerWidth === foldW) return;
    foldW = window.innerWidth;
    heroBox.style.setProperty('--fold-pad', '0px');
    heroBox.style.setProperty('--fold-gap', '0px');
    if (!mobileHero.matches) return;
    const titleBottom = heroTitle.offsetTop + heroTitle.offsetHeight;
    const room = Math.max(0, window.innerHeight - titleBottom - 28); // 28 px de aire bajo "mirar."
    // El aire sobrante se reparte: 60% sobre el ojo y 40% entre el ojo y el texto.
    heroBox.style.setProperty('--fold-pad', `${Math.round(room * 0.6)}px`);
    heroBox.style.setProperty('--fold-gap', `${Math.round(room * 0.4)}px`);
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  };
  fitHeroFold(true);
  window.addEventListener('resize', () => fitHeroFold(false));
  mobileHero.addEventListener('change', () => fitHeroFold(true));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fitHeroFold(true));

  /* ---------- Logo: recarga limpia desde arriba ---------- */
  const brand = $('.brand');
  if (brand) brand.addEventListener('click', (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // dejar abrir en pestaña nueva
    e.preventDefault();
    history.scrollRestoration = 'manual'; // que el navegador no restaure la posición
    window.scrollTo(0, 0);
    location.assign(location.pathname + location.search); // sin #hash
  });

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
  const pupilState = { scale: 1 }; // dilatación de la pupila (la pupila viene pintada en el logo; la hace el shader)
  const heroEye = createEye({
    el: $('[data-eye]'), globe: $('[data-eye-globe]'), canvas: $('[data-eye-canvas]'),
    ring: $('[data-eye-ring]'), pupil: pupilState,
    K: 0.6, R1: 0.29, max: 0.2, tilt: 35, glTilt: 40,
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
    const pupil = pupilState;
    $$('[data-dilate]').forEach((target) => {
      target.addEventListener('pointerenter', () => gsap.to(pupil, { scale: 1.15, duration: 0.3, ease: 'power3.out', overwrite: 'auto' }));
      target.addEventListener('pointerleave', () => gsap.to(pupil, { scale: 1, duration: 0.2, ease: 'power3.out', overwrite: 'auto' }));
    });
  }

  // Click: el logo da una vuelta entera. Clicks seguidos suman vueltas
  // (el destino se acumula, así siempre termina derecha).
  const spinners = $$('[data-eye-ring]');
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
  $$('.section-title[data-reveal]').forEach((title) => {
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

  /* ---------- Gráfico de publicidad: la línea se dibuja al entrar ---------- */
  /* Gráfico: un recorte barre de izquierda a derecha y revela línea y área juntas;
     cada punto aparece justo cuando el barrido llega a su x. */
  const chart = $('.chart');
  const reveal = chart && $('.chart__reveal', chart);
  if (reveal) {
    const dots = $$('.chart__dot', chart).map((el) => ({ el, x: parseFloat(el.style.getPropertyValue('--x')) }));
    const sweep = { x: -10 };
    const apply = () => {
      reveal.setAttribute('width', sweep.x + 10);
      dots.forEach((d) => d.el.classList.toggle('is-on', sweep.x >= d.x));
    };
    apply();
    // Arranca con el gráfico bien a la vista y después del fundido de entrada de la
    // tarjeta (data-reveal, 0,8 s); así no se "gasta" mientras todavía es transparente
    // ni durante el scroll suave de los links del menú.
    gsap.to(sweep, {
      x: 610, duration: 2.2, delay: 0.6, ease: 'power2.inOut', onUpdate: apply,
      scrollTrigger: { trigger: chart, start: 'center 75%', once: true },
    });
  }

  /* ---------- Reveals de sección ---------- */
  ScrollTrigger.batch('[data-reveal]', {
    start: 'top 88%',
    once: true,
    onEnter: (els) => gsap.to(els, {
      opacity: 1, y: 0, duration: 0.8, ease: EASE, stagger: 0.07, overwrite: true,
    }),
  });

  // Recalcular posiciones cuando cargan las fuentes (cambian alturas).
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  }
})();
