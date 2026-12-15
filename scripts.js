/* ==========================================================================
   Scripts principales
   ========================================================================== */
(() => {
  'use strict';

  // ---------------------------------------------------------------------------
  // Utilidades compartidas
  // ---------------------------------------------------------------------------
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const supportsHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /** Fuerza un reflow para reiniciar animaciones CSS. */
  const reflow = (el) => void el.offsetWidth;

  /** Reinicia una animación CSS basada en una clase. */
  const restartAnimation = (el, className) => {
    el.classList.remove(className);
    reflow(el);
    el.classList.add(className);
  };

  // ---------------------------------------------------------------------------
  // Menú de navegación
  // ---------------------------------------------------------------------------
  const initNavMenu = () => {
    const hamburger = document.getElementById('hamburger');
    const navMenu = document.getElementById('nav-menu');
    if (!hamburger || !navMenu) return;

    const navLinks = navMenu.querySelectorAll('a');

    const toggleMenu = (isOpen) => {
      hamburger.classList.toggle('active', isOpen);
      navMenu.classList.toggle('active', isOpen);
      document.body.classList.toggle('no-scroll', isOpen);

      hamburger.setAttribute('aria-expanded', String(isOpen));
      hamburger.setAttribute(
        'aria-label',
        isOpen ? 'Cerrar menú de navegación' : 'Abrir menú de navegación'
      );
    };

    hamburger.addEventListener('click', () => {
      toggleMenu(!hamburger.classList.contains('active'));
    });

    navLinks.forEach((link) => {
      link.addEventListener('click', () => toggleMenu(false));
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('header') && !e.target.closest('nav')) {
        toggleMenu(false);
      }
    });
  };

  // ---------------------------------------------------------------------------
  // Logo: bloqueo de menú contextual + animación "coin" + modo noche
  // ---------------------------------------------------------------------------
  const THEME_KEY = 'theme';

  const initLogo = () => {
    const logoImg = document.querySelector('.img-logo');
    if (!logoImg) return;

    const root = document.documentElement;
    const isDark = () => root.getAttribute('data-theme') === 'dark';

    let fadeTimer;
    const setTheme = (theme) => {
      // Fundido breve de colores (ver .theme-fading en el CSS)
      if (!prefersReducedMotion) {
        root.classList.add('theme-fading');
        clearTimeout(fadeTimer);
        fadeTimer = setTimeout(() => root.classList.remove('theme-fading'), 400);
      }

      root.setAttribute('data-theme', theme);
      logoImg.setAttribute('aria-pressed', String(theme === 'dark'));

      try {
        localStorage.setItem(THEME_KEY, theme);
      } catch (e) {
        /* Storage bloqueado (modo privado, etc.): el tema funciona igual, pero no se recuerda */
      }
    };

    const toggleTheme = () => {
      // Si el mouse está encima, se suspende la previsualización del hover hasta que salga
      if (logoImg.matches(':hover')) logoImg.classList.add('is-switched');
      setTheme(isDark() ? 'light' : 'dark');
      if (!prefersReducedMotion) restartAnimation(logoImg, 'coin');
    };

    // El tema inicial ya lo aplicó el script del <head>; acá solo se sincroniza el estado accesible
    logoImg.setAttribute('aria-pressed', String(isDark()));

    logoImg.addEventListener('contextmenu', (e) => e.preventDefault());
    logoImg.addEventListener('click', toggleTheme);
    logoImg.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleTheme();
      }
    });
    logoImg.addEventListener('mouseleave', () => logoImg.classList.remove('is-switched'));
    logoImg.addEventListener('animationend', () => logoImg.classList.remove('coin'));
  };

  // ---------------------------------------------------------------------------
  // Parallax de avatares
  // ---------------------------------------------------------------------------
  const initAvatarParallax = () => {
    const avatarFrames = document.querySelectorAll('.avatar-frame');
    if (!avatarFrames.length || prefersReducedMotion) return;

    const MAX_PARALLAX_PHOTO = 4;
    let ticking = false;

    const update = () => {
      const viewportCenter = window.innerHeight / 2;

      avatarFrames.forEach((frame) => {
        const rect = frame.getBoundingClientRect();
        const frameCenter = rect.top + rect.height / 2;
        const distanceRatio = (frameCenter - viewportCenter) / viewportCenter;
        const clamped = Math.max(-1, Math.min(1, distanceRatio));
        frame.style.setProperty('--parallax-photo', `${clamped * MAX_PARALLAX_PHOTO}px`);
      });

      ticking = false;
    };

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
  };

  // ---------------------------------------------------------------------------
  // Lluvia de emojis en las avatar-cards
  // ---------------------------------------------------------------------------
  const initEmojiRain = () => {
    const avatarFrames = document.querySelectorAll('.avatar-frame');
    if (!avatarFrames.length || prefersReducedMotion) return;

    const rainControls = new Map();

    avatarFrames.forEach((frame) => {
      const emojis = frame.querySelectorAll('.falling-emoji');
      if (!emojis.length) return;

      let rafId = null;
      let startTime = null;

      const animate = (timestamp) => {
        if (startTime === null) startTime = timestamp;
        const elapsed = timestamp - startTime;
        const frameHeight = frame.offsetHeight;

        emojis.forEach((el) => {
          const speed = parseFloat(el.dataset.speed) || 0.2;
          const phase = parseFloat(el.dataset.phase) || 0;
          const emojiSize = el.offsetHeight || 40;
          const cycle = frameHeight + emojiSize * 2;
          const speedPxPerMs = speed * 0.08;

          let pos = ((elapsed * speedPxPerMs) + phase * cycle) % cycle;
          if (pos < 0) pos += cycle;

          el.style.transform = `translate(-50%, ${pos - emojiSize}px)`;
        });

        rafId = window.requestAnimationFrame(animate);
      };

      const startRain = () => {
        if (rafId) return;
        frame.classList.add('is-raining');
        startTime = null;
        rafId = window.requestAnimationFrame(animate);
      };

      const stopRain = () => {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        frame.classList.remove('is-raining');
      };

      rainControls.set(frame, { startRain, stopRain });

      if (supportsHover) {
        frame.addEventListener('mouseenter', startRain);
        frame.addEventListener('mouseleave', stopRain);
        frame.addEventListener('focus', startRain);
        frame.addEventListener('blur', stopRain);
      }
    });

    if (!supportsHover) {
      const rainObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const ctrl = rainControls.get(entry.target);
            if (!ctrl) return;
            entry.isIntersecting ? ctrl.startRain() : ctrl.stopRain();
          });
        },
        { threshold: 0.1 }
      );

      avatarFrames.forEach((frame) => rainObserver.observe(frame));
    }
  };

  // ---------------------------------------------------------------------------
  // Cards de servicios: emoji gigante al tocar (touch) + aparición al scroll
  // ---------------------------------------------------------------------------
  const initServiceCards = () => {
    const serviceCards = document.querySelectorAll('.grid-section .card');
    if (!serviceCards.length) return;

    if (!supportsHover) {
      serviceCards.forEach((card) => {
        card.addEventListener('click', () => {
          const alreadyOpen = card.classList.contains('is-touched');
          serviceCards.forEach((c) => c.classList.remove('is-touched'));
          if (!alreadyOpen) card.classList.add('is-touched');
        });
      });

      document.addEventListener('click', (e) => {
        if (!e.target.closest('.grid-section .card')) {
          serviceCards.forEach((c) => c.classList.remove('is-touched'));
        }
      });
    }

    if (prefersReducedMotion) return;

    const revealTargets = Array.from(
      document.querySelectorAll('.grid-section .card-title, .grid-section .card-box')
    );
    if (!revealTargets.length) return;

    const STEP_MS = 110;

    const cardObserver = new IntersectionObserver(
      (entries) => {
        const toReveal = entries
          .filter((entry) => entry.isIntersecting || entry.boundingClientRect.top < 0)
          .sort((a, b) => revealTargets.indexOf(a.target) - revealTargets.indexOf(b.target));

        toReveal.forEach((entry, i) => {
          entry.target.style.transitionDelay = `${i * STEP_MS}ms`;
          entry.target.classList.add('is-visible');
          cardObserver.unobserve(entry.target);
        });
      },
      { threshold: 0, rootMargin: '0px 0px -10% 0px' }
    );

    revealTargets.forEach((el) => cardObserver.observe(el));
  };

  // ---------------------------------------------------------------------------
  // Rotador de palabras del hero
  // ---------------------------------------------------------------------------
  const initWordRotator = () => {
    const wordRotator = document.getElementById('word-rotator');
    if (!wordRotator) return;

    const words = ['eficiencia', 'rapidez', 'claridad', 'seguridad', 'optimización', 'autonomía'];
    let wordIndex = 0;

    // Con "reduced motion": solo cambia el texto, sin typewriter
    if (prefersReducedMotion) {
      setInterval(() => {
        wordIndex = (wordIndex + 1) % words.length;
        wordRotator.textContent = words[wordIndex];
      }, 3000);
      return;
    }

    const TYPE_SPEED = 90;
    const DELETE_SPEED = 55;
    const PAUSE_TIME = 1600;

    const typeWord = (word, onDone) => {
      let charIndex = 0;
      wordRotator.textContent = '';
      const step = () => {
        if (charIndex < word.length) {
          wordRotator.textContent += word.charAt(charIndex++);
          setTimeout(step, TYPE_SPEED);
        } else {
          onDone();
        }
      };
      step();
    };

    const deleteWord = (word, onDone) => {
      let charIndex = word.length;
      const step = () => {
        if (charIndex > 0) {
          charIndex--;
          wordRotator.textContent = word.substring(0, charIndex);
          setTimeout(step, DELETE_SPEED);
        } else {
          onDone();
        }
      };
      step();
    };

    const cycle = () => {
      const current = words[wordIndex];
      setTimeout(() => {
        deleteWord(current, () => {
          wordIndex = (wordIndex + 1) % words.length;
          typeWord(words[wordIndex], cycle);
        });
      }, PAUSE_TIME);
    };

    cycle();
  };

  // ---------------------------------------------------------------------------
  // Pulso en los h2 de sección al entrar en pantalla
  // ---------------------------------------------------------------------------
  const initSectionTitlePulse = () => {
    if (prefersReducedMotion) return;

    const titles = document.querySelectorAll('.section-title');
    if (!titles.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) restartAnimation(entry.target, 'coin');
        });
      },
      { threshold: 0, rootMargin: '-100px 0px -100px 0px' }
    );

    titles.forEach((title) => {
      title.addEventListener('animationend', () => title.classList.remove('coin'));
      observer.observe(title);
    });
  };

  // ---------------------------------------------------------------------------
  // Carrusel infinito del portfolio (solo desktop)
  // ---------------------------------------------------------------------------
  const initPortfolioCarousel = () => {
    const carousel = document.getElementById('portfolio-carousel');
    if (!carousel) return;

    const track = carousel.querySelector('.portfolio-grid');
    const prevBtn = carousel.querySelector('.carousel-btn-prev');
    const nextBtn = carousel.querySelector('.carousel-btn-next');
    if (!track || !prevBtn || !nextBtn) return;

    const originals = Array.from(track.children);
    const total = originals.length;
    const CLONES = 2;
    if (total <= CLONES) return;

    const mq = window.matchMedia('(min-width: 1024px)');
    let position = CLONES;
    let busy = false;
    let fallbackTimer;

    const render = (animate) => {
      if (!animate) {
        track.style.transition = 'none';
        track.style.setProperty('--i', position);
        reflow(track);
        track.style.transition = '';
      } else {
        track.style.setProperty('--i', position);
      }
    };

    const normalize = () => {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;

      const minPos = CLONES;
      const maxPos = total + CLONES - 1;

      if (position > maxPos) position -= total;
      else if (position < minPos) position += total;

      render(false);
      busy = false;
    };

    const playCardAnimation = (dir) => {
      Array.from(track.children).forEach((card, idx) => {
        card.classList.remove('anim');
        const slot = idx - position;
        if (slot < -1 || slot > CLONES) return;
        const order = dir > 0 ? Math.max(slot, 0) : Math.max(CLONES - 1 - slot, 0);
        card.style.setProperty('--dir', dir);
        card.style.setProperty('--d', `${order * 90}ms`);
        reflow(card);
        card.classList.add('anim');
      });
    };

    const move = (delta) => {
      if (busy) return;
      busy = true;

      clearTimeout(fallbackTimer);
      fallbackTimer = null;

      position += delta;
      render(!prefersReducedMotion);
      if (!prefersReducedMotion) playCardAnimation(delta);

      if (prefersReducedMotion) {
        normalize();
      } else {
        fallbackTimer = setTimeout(normalize, 800);
      }
    };

    const makeClone = (card) => {
      const clone = card.cloneNode(true);
      clone.classList.add('is-clone');
      clone.setAttribute('aria-hidden', 'true');

      clone.querySelectorAll('a, button').forEach((el) => el.setAttribute('tabindex', '-1'));

      clone.querySelectorAll('video').forEach((v) => {
        v.removeAttribute('autoplay');
        v.preload = 'none';
        v.pause?.();
      });

      return clone;
    };

    const activate = () => {
      if (carousel.classList.contains('is-active')) return;

      track.prepend(...originals.slice(-CLONES).map(makeClone));
      track.append(...originals.slice(0, CLONES).map(makeClone));

      carousel.classList.add('is-active');
      position = CLONES;
      busy = false;
      render(false);
    };

    const deactivate = () => {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;

      track.querySelectorAll('.is-clone').forEach((c) => c.remove());
      track.style.removeProperty('--i');
      track.style.transition = '';
      carousel.classList.remove('is-active');

      position = CLONES;
      busy = false;
    };

    prevBtn.addEventListener('click', () => move(-1));
    nextBtn.addEventListener('click', () => move(1));

    track.addEventListener('transitionend', (e) => {
      if (e.target === track && e.propertyName === 'transform' && busy) normalize();
    });

    track.addEventListener('animationend', (e) => {
      if (e.target.classList.contains('portfolio-content')) {
        e.target.closest('.portfolio-card')?.classList.remove('anim');
      }
    });

    mq.addEventListener('change', (e) => (e.matches ? activate() : deactivate()));
    if (mq.matches) activate();
  };

  // ---------------------------------------------------------------------------
  // Bootstrap
  // ---------------------------------------------------------------------------
  const init = () => {
    initNavMenu();
    initLogo();
    initAvatarParallax();
    initEmojiRain();
    initServiceCards();
    initWordRotator();
    initSectionTitlePulse();
    initPortfolioCarousel();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

  // ---------------------------------------------------------------------------
  // Formulario
  // ---------------------------------------------------------------------------

const contactForm = document.getElementById('contact-form');
const formStatus = document.getElementById('form-status');

if (contactForm && formStatus) {
    const GOOGLE_FORM_ACTION = 'https://docs.google.com/forms/d/e/1FAIpQLScQUIg4RMJE8AsbEAFnf5h0aNjVa304AgzUlGUPR1_jxFl8yA/formResponse';
    const ENTRY_MAP = {
        name: 'entry.1302348350',
        email: 'entry.929357324',
        phone: 'entry.187575745',
        company: 'entry.1669346793',
        message: 'entry.1218969782'
    };

    const showStatus = (text) => {
              formStatus.textContent = text;
              // Reinicia la animación aunque ya se haya reproducido antes
              formStatus.classList.remove('is-animated');
              void formStatus.offsetWidth;
              formStatus.classList.add('is-animated');
          };

    contactForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        if (!contactForm.checkValidity()) {
            contactForm.reportValidity();
            return;
        }

        if (contactForm.website && contactForm.website.value.trim() !== '') {
            contactForm.reset();
            showStatus('¡Listo! Recibimos tu mensaje, te responderemos a la brevedad.');
            return;
        }

        const submitBtn = contactForm.querySelector('.contact-submit');
        submitBtn.disabled = true;
        formStatus.textContent = 'Enviando mensaje...';

        const payload = new URLSearchParams();
        payload.append(ENTRY_MAP.name, contactForm.name.value.trim());
        payload.append(ENTRY_MAP.email, contactForm.email.value.trim());
        payload.append(ENTRY_MAP.phone, contactForm.phone.value.trim());
        payload.append(ENTRY_MAP.company, contactForm.company.value.trim());
        payload.append(ENTRY_MAP.message, contactForm.message.value.trim());

        try {
            await fetch(GOOGLE_FORM_ACTION, {
                method: 'POST',
                mode: 'no-cors',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: payload.toString()
            });

            contactForm.reset();
            showStatus('¡Listo! Recibimos tu mensaje, te responderemos a la brevedad.');
            submitBtn.textContent = '¡Enviado!';
            submitBtn.classList.add('is-sent');
        } catch (err) {
            showStatus('Te pedimos disculpas: no pudimos recibir tu respuesta. Contactanos al email: garra404ok@gmail.com.');
            submitBtn.disabled = false;
        }
    });
}