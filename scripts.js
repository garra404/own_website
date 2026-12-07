const hamburger = document.getElementById('hamburger');
const navMenu = document.getElementById('nav-menu');
const navLinks = navMenu.querySelectorAll('a');

document.querySelector('.img-logo')
    .addEventListener('contextmenu', e => e.preventDefault());

// Función auxiliar para sincronizar el estado
function toggleMenu(isOpen) {
  hamburger.classList.toggle('active', isOpen);
  navMenu.classList.toggle('active', isOpen);
  document.body.classList.toggle('no-scroll', isOpen);
  
  // Actualiza el atributo accessible
  hamburger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  hamburger.setAttribute('aria-label', isOpen ? 'Cerrar menú de navegación' : 'Abrir menú de navegación');
}

// Evento al hacer clic en el botón hamburger
hamburger.addEventListener('click', () => {
  const isCurrentlyActive = hamburger.classList.contains('active');
  toggleMenu(!isCurrentlyActive);
});

// Evento al hacer clic en cualquier enlace del menú
navLinks.forEach(link => {
  link.addEventListener('click', () => {
    toggleMenu(false);
  });
});

// Evento al hacer clic fuera del header/nav
document.addEventListener('click', (e) => {
  if (!e.target.closest('header') && !e.target.closest('nav')) {
    toggleMenu(false);
  }
});

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const logoImg = document.querySelector('.img-logo');

if (!prefersReducedMotion) {
    logoImg.addEventListener('click', () => {
        logoImg.classList.remove('coin');
        void logoImg.offsetWidth; // fuerza reflow para re-disparar
        logoImg.classList.add('coin');
    });

    // Limpia la clase cuando termina para dejar todo en estado base
    logoImg.addEventListener('animationend', () => {
        logoImg.classList.remove('coin');
    });
}

const avatarFrames = document.querySelectorAll('.avatar-frame');
const MAX_PARALLAX_PHOTO = 4; // la foto central queda casi estática

let ticking = false;

function updateParallax() {
    const viewportCenter = window.innerHeight / 2;

    avatarFrames.forEach(frame => {
        const rect = frame.getBoundingClientRect();
        const frameCenter = rect.top + rect.height / 2;
        const distanceRatio = (frameCenter - viewportCenter) / viewportCenter;
        const clamped = Math.max(-1, Math.min(1, distanceRatio));
        const offset = clamped * MAX_PARALLAX_PHOTO;
        frame.style.setProperty('--parallax-photo', `${offset}px`);
    });
}

function updateStaffEffects() {
    updateParallax();
    ticking = false;
}

function onScroll() {
    if (!ticking) {
        window.requestAnimationFrame(updateStaffEffects);
        ticking = true;
    }
}

if (avatarFrames.length && !prefersReducedMotion) {
    updateStaffEffects();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
}

// ===== Lluvia de emojis: en hover (desktop) o activa mientras la card es visible (touch) =====
// Detecta si el dispositivo tiene un mouse real con hover preciso.
// En tablets/celulares (sin hover real) la lluvia corre mientras la card está en pantalla.
const supportsHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

// Registro de controles (startRain/stopRain) de cada card, para usarlos desde el observer
const rainControls = new Map();

if (avatarFrames.length && !prefersReducedMotion) {
    avatarFrames.forEach(frame => {
        const emojis = frame.querySelectorAll('.falling-emoji');
        let rafId = null;
        let startTime = null;

        function animateRain(timestamp) {
            if (startTime === null) startTime = timestamp;
            const elapsed = timestamp - startTime;
            const frameHeight = frame.offsetHeight;

            emojis.forEach(el => {
                const speed = parseFloat(el.dataset.speed) || 0.2;
                const phase = parseFloat(el.dataset.phase) || 0;
                const emojiSize = el.offsetHeight || 40;
                const cycle = frameHeight + emojiSize * 2;
                const speedPxPerMs = speed * 0.08; // velocidad de caída en hover

                let pos = ((elapsed * speedPxPerMs) + phase * cycle) % cycle;
                if (pos < 0) pos += cycle;

                el.style.transform = `translate(-50%, ${pos - emojiSize}px)`;
            });

            rafId = window.requestAnimationFrame(animateRain);
        }

        function startRain() {
            if (rafId) return; // ya está lloviendo en esta card
            frame.classList.add('is-raining');
            startTime = null;
            rafId = window.requestAnimationFrame(animateRain);
        }

        function stopRain() {
            if (rafId) {
                window.cancelAnimationFrame(rafId);
                rafId = null;
            }
            frame.classList.remove('is-raining');
        }

        // Guarda los controles de esta card para el observer
        rainControls.set(frame, { startRain, stopRain });

        if (supportsHover) {
            // Desktop: lluvia solo mientras el mouse está sobre la card
            frame.addEventListener('mouseenter', startRain);
            frame.addEventListener('mouseleave', stopRain);
            // Soporte básico de teclado/accesibilidad si la card recibe foco
            frame.addEventListener('focus', startRain);
            frame.addEventListener('blur', stopRain);
        }
        // Tablet/celular: la lluvia la controla el IntersectionObserver de abajo
    });

    // Touch: la lluvia corre solo mientras la card está visible (ahorra CPU)
    if (!supportsHover) {
        const rainObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                const ctrl = rainControls.get(entry.target);
                if (!ctrl) return;
                if (entry.isIntersecting) ctrl.startRain();
                else ctrl.stopRain();
            });
        }, { threshold: 0.1 });

        avatarFrames.forEach(frame => rainObserver.observe(frame));
    }
}

// ===== Emoji gigante de las cards de "servicios": aparece al tocar en touch =====
const serviceCards = document.querySelectorAll('.grid-section .card');

if (serviceCards.length && !supportsHover) {
    serviceCards.forEach(card => {
        card.addEventListener('click', (e) => {
            const alreadyOpen = card.classList.contains('is-touched');
            // Cierra el emoji en las demás cards antes de abrir esta
            serviceCards.forEach(c => c.classList.remove('is-touched'));
            if (!alreadyOpen) {
                card.classList.add('is-touched');
            }
        });
    });

    // Toca afuera de las cards para cerrar el emoji abierto
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.grid-section .card')) {
            serviceCards.forEach(c => c.classList.remove('is-touched'));
        }
    });
}

// ===== Aparición de las cards de "servicios" al acercarse =====
// Se revelan cuando su borde superior cruza el 10% inferior del viewport.
// Cada card se observa por separado: en mobile entra una por vez,
// en desktop las que comparten fila entran juntas con un leve escalonado.
if (serviceCards.length && !prefersReducedMotion) {
    const cardObserver = new IntersectionObserver((entries) => {
        // boundingClientRect.top < 0 cubre cards que quedaron arriba (ej: recarga con scroll)
        const toReveal = entries.filter(entry =>
            entry.isIntersecting || entry.boundingClientRect.top < 0
        );

        toReveal.forEach((entry, i) => {
            entry.target.style.transitionDelay = `${i * 120}ms`;
            entry.target.classList.add('is-visible');
            cardObserver.unobserve(entry.target); // se anima una sola vez
        });
    }, {
        threshold: 0,
        rootMargin: '0px 0px -10% 0px'
    });

    serviceCards.forEach(card => cardObserver.observe(card));
}

const heroWords = ['eficiencia', 'rapidez', 'claridad', 'seguridad', 'optimización', 'autonomía'];
const wordRotator = document.getElementById('word-rotator');

if (wordRotator) {
    const TYPE_SPEED = 90;
    const DELETE_SPEED = 55;
    const PAUSE_TIME = 1600;

    let wordIndex = 0;

    if (prefersReducedMotion) {
        setInterval(() => {
            wordIndex = (wordIndex + 1) % heroWords.length;
            wordRotator.textContent = heroWords[wordIndex];
        }, 3000);
    } else {
        function typeWord(word, callback) {
            let charIndex = 0;
            wordRotator.textContent = '';
            (function typeChar() {
                if (charIndex < word.length) {
                    wordRotator.textContent += word.charAt(charIndex);
                    charIndex++;
                    setTimeout(typeChar, TYPE_SPEED);
                } else {
                    callback();
                }
            })();
        }

        function deleteWord(word, callback) {
            let charIndex = word.length;
            (function deleteChar() {
                if (charIndex > 0) {
                    charIndex--;
                    wordRotator.textContent = word.substring(0, charIndex);
                    setTimeout(deleteChar, DELETE_SPEED);
                } else {
                    callback();
                }
            })();
        }

        function cycleWords() {
            const currentWord = heroWords[wordIndex];
            setTimeout(() => {
                deleteWord(currentWord, () => {
                    wordIndex = (wordIndex + 1) % heroWords.length;
                    typeWord(heroWords[wordIndex], () => {
                        cycleWords();
                    });
                });
            }, PAUSE_TIME);
        }

        cycleWords();
    }
}

// ===== Pulso en los h2 al entrar en pantalla =====
if (!prefersReducedMotion) {
    const sectionTitles = document.querySelectorAll('.section-title');

    const titleObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.remove('coin');
                void entry.target.offsetWidth; // fuerza reflow por si re-entra
                entry.target.classList.add('coin');
            }
        });
    }, { threshold: 0,
        rootMargin: '-100px 0px -100px 0px' });

    sectionTitles.forEach(title => {
        title.addEventListener('animationend', () => {
            title.classList.remove('coin');
        });
        titleObserver.observe(title);
    });
}

// ===== Carrusel infinito del portfolio (solo desktop) =====
(function initPortfolioCarousel() {
    const carousel = document.getElementById('portfolio-carousel');
    if (!carousel) return;

    const track = carousel.querySelector('.portfolio-grid');
    const prevBtn = carousel.querySelector('.carousel-btn-prev');
    const nextBtn = carousel.querySelector('.carousel-btn-next');

    const originals = Array.from(track.children);
    const total = originals.length;
    const CLONES = 2; // = cantidad de cards visibles
    if (total <= CLONES) return; // con 2 o menos cards no tiene sentido

    const mq = window.matchMedia('(min-width: 1024px)');
    let position = CLONES;
    let busy = false;
    let fallbackTimer;

    // Rango válido de position: [CLONES, total + CLONES - 1]
    // Fuera de ese rango, saltamos (sin animación) al equivalente cíclico.
    function render(animate) {
        track.style.transition = animate ? '' : 'none';
        track.style.setProperty('--i', position);
        if (!animate) {
            void track.offsetWidth; // fuerza reflow antes de reactivar la transición
            track.style.transition = '';
        }
    }

    function normalize() {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;

        const minPos = CLONES;
        const maxPos = total + CLONES - 1;

        if (position > maxPos) position -= total;
        else if (position < minPos) position += total;

        render(false);
        busy = false;
    }

    // Animación "capas desfasadas": al mover el carrusel, la imagen y el contenido
    // de cada card se despegan en sentidos opuestos y se reacomodan con un rebote.
    // dir = 1 (siguiente) o -1 (anterior): invierte el sentido y el orden del escalonado.
    function playCardAnimation(dir) {
        Array.from(track.children).forEach((card, idx) => {
            card.classList.remove('anim');
            const slot = idx - position; // posición relativa a la ventana visible
            if (slot < -1 || slot > CLONES) return; // solo visibles y vecinas
            const order = dir > 0 ? Math.max(slot, 0) : Math.max(CLONES - 1 - slot, 0);
            card.style.setProperty('--dir', dir);
            card.style.setProperty('--d', `${order * 90}ms`);
            void card.offsetWidth; // fuerza reflow para re-disparar la animación
            card.classList.add('anim');
        });
    }

    // Limpia la clase cuando termina la animación de la capa de contenido (la última en terminar)
    track.addEventListener('animationend', (e) => {
        if (e.target.classList.contains('portfolio-content')) {
            e.target.closest('.portfolio-card')?.classList.remove('anim');
        }
    });

    function move(delta) {
        if (busy) return; // ignora clics mientras anima
        busy = true;

        clearTimeout(fallbackTimer);
        fallbackTimer = null;

        position += delta;
        render(!prefersReducedMotion);
        if (!prefersReducedMotion) playCardAnimation(delta);

        if (prefersReducedMotion) {
            normalize();
        } else {
            // Red de seguridad: si transitionend no llega (tab en background, etc.)
            fallbackTimer = setTimeout(normalize, 800);
        }
    }

    function makeClone(card) {
        const clone = card.cloneNode(true);
        clone.classList.add('is-clone');
        clone.setAttribute('aria-hidden', 'true');

        // Los clones deben ser clickeables (mismo destino que el original),
        // pero NO deben recibir foco de teclado: eso lo maneja el original.
        clone.querySelectorAll('a, button').forEach(el => {
            el.setAttribute('tabindex', '-1');
        });

        // El video clonado queda en su poster: no reproducimos duplicados
        clone.querySelectorAll('video').forEach(v => {
            v.removeAttribute('autoplay');
            v.preload = 'none';
            v.pause?.();
        });

        return clone;
    }

    function activate() {
        if (carousel.classList.contains('is-active')) return;

        track.prepend(...originals.slice(-CLONES).map(makeClone));
        track.append(...originals.slice(0, CLONES).map(makeClone));

        carousel.classList.add('is-active');
        position = CLONES;
        busy = false;
        render(false);
    }

    function deactivate() {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;

        track.querySelectorAll('.is-clone').forEach(c => c.remove());
        track.style.removeProperty('--i');
        track.style.transition = '';
        carousel.classList.remove('is-active');

        position = CLONES;
        busy = false;
    }

    prevBtn.addEventListener('click', () => move(-1));
    nextBtn.addEventListener('click', () => move(1));

    track.addEventListener('transitionend', (e) => {
        if (e.target === track && e.propertyName === 'transform' && busy) {
            normalize();
        }
    });

    mq.addEventListener('change', (e) => (e.matches ? activate() : deactivate()));
    if (mq.matches) activate();
})();