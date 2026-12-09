/* ==========================================================
   Кофейня «Аромат» — интерактив
   Плавный скролл (Lenis-like), параллакс, Intersection Observer,
   бургер-меню, header blur, кнопка «Наверх», lightbox, модальное окно
   ========================================================== */
(() => {
    'use strict';

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let motionAllowed = !reducedMotionQuery.matches;
    let requestAboutReveal = null;

    /* ==========================================================
       SMOOTH ANCHOR SCROLL — плавный скролл к якорям
       ========================================================== */
    function initSmoothAnchorScroll() {
        const headerHeight = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--header-height')) || 68;
        
        document.querySelectorAll('a[href^="#"]').forEach(anchor => {
            anchor.addEventListener('click', (e) => {
                const href = anchor.getAttribute('href');
                if (href === '#') return;
                
                const target = document.querySelector(href);
                if (!target) return;
                
                e.preventDefault();
                
                const targetPosition = target.getBoundingClientRect().top + window.scrollY - headerHeight - 12;
                
                smoothScrollTo(targetPosition, 1000);
                
                // Закрываем мобильное меню если открыто
                const menu = document.getElementById('nav-menu');
                const burger = document.getElementById('nav-burger');
                if (menu.classList.contains('nav__menu--open')) {
                    menu.classList.remove('nav__menu--open');
                    burger.setAttribute('aria-expanded', 'false');
                    burger.setAttribute('aria-label', 'Открыть меню');
                }
            });
        });
    }

    function smoothScrollTo(targetY, duration = 1000, onComplete) {
        // Уважаем prefers-reduced-motion
        if (!motionAllowed) {
            window.scrollTo(0, targetY);
            if (onComplete) onComplete();
            return;
        }
        
        const startY = window.scrollY;
        const distance = targetY - startY;
        const startTime = performance.now();
        
        const animate = (currentTime) => {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            // Ease out cubic для естественного замедления
            const ease = 1 - Math.pow(1 - progress, 3);
            window.scrollTo(0, startY + distance * ease);
            
            if (progress < 1) {
                requestAnimationFrame(animate);
            } else if (onComplete) {
                onComplete();
            }
        };
        
        requestAnimationFrame(animate);
    }

    // Инициализируем
    initSmoothAnchorScroll();

    // smoothScrollTo будет доступна глобально для других использования
    window.smoothScrollTo = smoothScrollTo;

    /* ==========================================================
       PARALLAX FOR HERO PALM LEAVES
       ========================================================== */
    const heroLeaves = document.querySelector('.hero__leaves');
    let parallaxTicking = false;

    function updateParallax() {
        if (!heroLeaves) return;
        
        const scrollY = window.scrollY;
        const hero = document.getElementById('hero');
        if (!hero) return;
        
        const heroRect = hero.getBoundingClientRect();
        const heroHeight = heroRect.height;
        
        // Параллакс только когда hero в viewport
        if (heroRect.bottom > 0 && heroRect.top < window.innerHeight) {
            const progress = Math.max(0, Math.min(1, 1 - heroRect.top / heroHeight));
            const parallaxY = progress * 120; // Максимальный сдвиг 120px
            
            heroLeaves.style.setProperty('--parallax-y', `${parallaxY}px`);
            heroLeaves.classList.add('parallax-active');
            
            // Параллакс для фонового изображения
            const heroBg = hero.querySelector('.hero__bg');
            if (heroBg) {
                heroBg.style.transform = `scale(1.15) translateY(${parallaxY * 0.3}px)`;
            }
        } else {
            heroLeaves.classList.remove('parallax-active');
        }
        
        parallaxTicking = false;
    }

    function requestParallax() {
        if (!parallaxTicking) {
            requestAnimationFrame(updateParallax);
            parallaxTicking = true;
        }
    }

    // Слушаем скролл для параллакса
    window.addEventListener('scroll', requestParallax, { passive: true });
    requestParallax(); // Initial

    /* ==========================================================
       HEADER: blur-эффект + кнопка «Наверх»
       ========================================================== */
    const header = document.getElementById('header');
    const toTop = document.getElementById('to-top');

    const onScrollHeader = () => {
        const scrolled = window.scrollY > 40;
        header.classList.toggle('header--scrolled', scrolled);
        toTop.classList.toggle('to-top--visible', window.scrollY > 400);
    };

    window.addEventListener('scroll', onScrollHeader, { passive: true });
    onScrollHeader();

    toTop.addEventListener('click', () => {
        smoothScrollTo(0, 800);
    });

    /* ==========================================================
       БУРГЕР-МЕНЮ (мобильная навигация)
       ========================================================== */
    const burger = document.getElementById('nav-burger');
    const menu = document.getElementById('nav-menu');

    const closeMenu = () => {
        menu.classList.remove('nav__menu--open');
        burger.setAttribute('aria-expanded', 'false');
        burger.setAttribute('aria-label', 'Открыть меню');
    };

    burger.addEventListener('click', () => {
        const isOpen = burger.getAttribute('aria-expanded') === 'true';
        if (isOpen) {
            closeMenu();
        } else {
            menu.classList.add('nav__menu--open');
            burger.setAttribute('aria-expanded', 'true');
            burger.setAttribute('aria-label', 'Закрыть меню');
        }
    });

    // Закрываем меню при клике по ссылке или по Escape
    menu.addEventListener('click', (e) => {
        if (e.target.closest('.nav__link')) closeMenu();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeMenu();
            closeModal();
            closeLightbox();
        }
    });

    /* ==========================================================
       GALLERY INFINITE SCROLL — бесшовные ленты от края до края
       ========================================================== */
    const gallerySpeed = () => (window.innerWidth < 768 ? 70 : 55); // px/сек

    function buildGalleryRow(row) {
        const track = row.querySelector('.gallery__track');
        if (!track) return;

        // Базовый набор фото запоминаем один раз
        if (!track.gallerySources) {
            const set = track.querySelector('.gallery__set');
            const imgs = Array.from((set || track).querySelectorAll('.gallery__row-img'));
            track.gallerySources = imgs.map(img => ({
                src: img.getAttribute('src'),
                alt: img.getAttribute('alt') || ''
            }));
        }
        const sources = track.gallerySources;
        if (!sources.length) return;

        // Раскладываем фото прямо в трек: соседние элементы идут вплотную
        const addImages = (count) => {
            const frag = document.createDocumentFragment();
            for (let i = 0; i < count; i++) {
                const { src, alt } = sources[i % sources.length];
                const img = document.createElement('img');
                img.className = 'gallery__row-img';
                img.src = src;
                img.alt = alt;
                img.loading = 'lazy';
                img.draggable = false;
                frag.appendChild(img);
            }
            track.appendChild(frag);
        };

        // Пробные фото, чтобы измерить шаг ленты (ширина фото минус нахлёст)
        track.textContent = '';
        addImages(sources.length);
        const probe = track.querySelectorAll('.gallery__row-img');
        const step = probe.length > 1
            ? probe[1].getBoundingClientRect().left - probe[0].getBoundingClientRect().left
            : (probe[0] ? probe[0].getBoundingClientRect().width : 0);
        if (!step) return;

        // Один цикл должен быть не уже экрана, иначе на стыке будет разрыв
        const minCycle = window.innerWidth + step;
        const groups = Math.max(1, Math.ceil(minCycle / (step * sources.length)));
        const cycleImages = groups * sources.length;

        // Ровно один цикл + его точная копия
        track.textContent = '';
        addImages(cycleImages);
        addImages(cycleImages);

        const cycle = cycleImages * step;
        track.style.setProperty('--gallery-cycle', `${cycle}px`);
        track.style.animationDuration = `${Math.max(12, cycle / gallerySpeed())}s`;
    }

    function setupGalleryInfiniteScroll() {
        document.querySelectorAll('.gallery__row').forEach(buildGalleryRow);
    }

    // Сначала после загрузки страницы...
    window.addEventListener('load', setupGalleryInfiniteScroll);
    // ...и сразу, если скрипт подключён в конце body
    if (document.readyState === 'complete') setupGalleryInfiniteScroll();

    // Ресайз: пересобираем ленты (ширины фото зависят от брейкпоинта)
    let galleryResizeTimeout;
    window.addEventListener('resize', () => {
        clearTimeout(galleryResizeTimeout);
        galleryResizeTimeout = setTimeout(setupGalleryInfiniteScroll, 150);
    });

    /* ==========================================================
       REVEAL-АНИМАЦИЯ ПРИ СКРОЛЛЕ (Intersection Observer)
       ========================================================== */
    const revealEls = document.querySelectorAll('.reveal');

    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('reveal--visible');
                    observer.unobserve(entry.target);
                }
            });
        }, { 
            threshold: 0.1, 
            rootMargin: '0px 0px -50px 0px' 
        });

        revealEls.forEach((el) => observer.observe(el));
    } else {
        // Fallback для старых браузеров
        revealEls.forEach((el) => el.classList.add('reveal--visible'));
    }

    /* ==========================================================
       STAGGERED REVEAL ДЛЯ ГРИДОВ
       ========================================================== */
    const staggerContainers = document.querySelectorAll('.services__grid, .menu__grid, .products__grid, .about__features');
    
    staggerContainers.forEach(container => {
        const items = container.querySelectorAll('.reveal');
        items.forEach((item, index) => {
            item.classList.add('reveal-stagger');
            item.style.transitionDelay = `${index * 100}ms`;
        });
    });

    /* ==========================================================
       LIGHTBOX ГАЛЕРЕИ (для секции Products если нужно)
       ========================================================== */
    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightbox-img');

    const openLightbox = (src) => {
        lightboxImg.src = src;
        lightbox.hidden = false;
        document.body.style.overflow = 'hidden';
        lightbox.querySelector('[data-lightbox-close]').focus();
    };

    const closeLightbox = () => {
        if (lightbox.hidden) return;
        lightbox.hidden = true;
        document.body.style.overflow = '';
    };

    // Lightbox для gallery section (если добавим кликабельные изображения)
    document.querySelectorAll('[data-lightbox]').forEach((item) => {
        item.addEventListener('click', () => openLightbox(item.dataset.lightbox));
    });
    
    lightbox.addEventListener('click', (e) => {
        if (e.target === lightbox || e.target.hasAttribute('data-lightbox-close')) closeLightbox();
    });

    /* ==========================================================
       МОДАЛЬНОЕ ОКНО «БЫСТРАЯ СВЯЗЬ»
       ========================================================== */
    const modal = document.getElementById('modal');
    const form = document.getElementById('contact-form');
    const status = document.getElementById('form-status');

    const openModal = () => {
        modal.hidden = false;
        document.body.style.overflow = 'hidden';
        form.elements.name.focus();
    };

    const closeModal = () => {
        if (modal.hidden) return;
        modal.hidden = true;
        document.body.style.overflow = '';
        status.textContent = '';
        form.reset();
    };

    document.querySelectorAll('[data-modal-close]').forEach((el) => {
        el.addEventListener('click', closeModal);
    });

    // Открытие модалки с кнопок «Забронировать» / «Купить»
    document.querySelectorAll('.nav__link--cta').forEach((link) => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            openModal();
        });
    });
    document.querySelectorAll('.product-card__buy').forEach((btn) => {
        btn.addEventListener('click', openModal);
    });

    /* ==========================================================
       ВАЛИДАЦИЯ И ОТПРАВКА ФОРМЫ
       ========================================================== */
    form.addEventListener('submit', (e) => {
        e.preventDefault();

        if (!form.checkValidity()) {
            form.reportValidity();
            return;
        }

        // Демо-обработка: здесь мог бы быть запрос к backend/API
        status.textContent = 'Спасибо! Мы перезвоним вам в течение 15 минут. ☕';
        status.style.color = 'var(--color-rainforest)';

        setTimeout(() => {
            closeModal();
        }, 2200);
    });

    /* ==========================================================
       ПАРАЛЛАКС-ФОНЫ ДЛЯ LOCATION (fallback на scroll)
       ========================================================== */
    const locationSection = document.querySelector('.location');
    const supportsFixedBg = CSS.supports && CSS.supports('background-attachment', 'fixed');

    if (!supportsFixedBg && window.matchMedia('(min-width: 768px)').matches && locationSection) {
        const onParallax = () => {
            const rect = locationSection.getBoundingClientRect();
            if (rect.bottom > 0 && rect.top < window.innerHeight) {
                const offset = rect.top * 0.35;
                locationSection.style.backgroundPosition = `center ${offset}px`;
            }
        };
        window.addEventListener('scroll', onParallax, { passive: true });
        onParallax();
    }

    /* ==========================================================
       HERO → ABOUT: ЛИСТ-МАСКА ИЗ ЛЕВОГО НИЖНЕГО УГЛА HERO
       ========================================================== */
    function initHeroAboutReveal() {
        const hero = document.getElementById('hero');
        const about = document.getElementById('about');
        if (!hero || !about) return;
        if (!(CSS.supports && CSS.supports('clip-path', 'polygon(0 0, 100% 0, 100% 100%)'))) return;

        const aboutGrid = about.querySelector('.about__grid');
        const heroLeaf = document.querySelector('.hero__leaf--bottom-left');
        const headerHeight = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--header-height')) || 70;

        // Лист-занавес поверх страницы: растёт из нижнего левого листа Hero.
        const overlay = document.createElement('div');
        overlay.className = 'leaf-reveal';
        overlay.setAttribute('aria-hidden', 'true');
        document.body.appendChild(overlay);

        // Копия настоящего нижнего левого листа — именно она увеличивается
        // на весь экран в начале анимации, а затем растворяется в занавесе.
        const growLeaf = heroLeaf ? document.createElement('img') : null;
        if (growLeaf) {
            growLeaf.className = 'leaf-grow';
            growLeaf.src = heroLeaf.currentSrc || heroLeaf.src;
            growLeaf.alt = '';
            growLeaf.setAttribute('aria-hidden', 'true');
            document.body.appendChild(growLeaf);
        }

        // Силуэт листа пальмы (нормализованный, центр в 0,0), повёрнут на 45°.
        function buildLeaf() {
            const segments = 16;
            const maxWidth = 0.4;
            const points = [];

            // Правая кромка: от кончика к черешку
            for (let i = 0; i <= segments; i++) {
                const t = i / segments;
                const width = maxWidth * Math.sin(Math.PI * Math.pow(t, 0.82));
                const notch = i % 2 === 0 ? 1 : 0.9;
                points.push([0.5 + width * notch, t]);
            }
            // Левая кромка: от черешка обратно к кончику
            for (let i = segments - 1; i >= 0; i--) {
                const t = i / segments;
                const width = maxWidth * Math.sin(Math.PI * Math.pow(t, 0.82));
                const notch = i % 2 === 0 ? 1 : 0.9;
                points.push([0.5 - width * notch, t]);
            }

            // Поворот на 45°, как у листа в левом нижнем углу Hero.
            const angle = (45 * Math.PI) / 180;
            const cos = Math.cos(angle);
            const sin = Math.sin(angle);
            const rotated = points.map(([x, y]) => {
                const dx = x - 0.5;
                const dy = y - 0.5;
                return [
                    0.5 + dx * cos - dy * sin,
                    0.5 + dx * sin + dy * cos
                ];
            });

            // Центрируем силуэт, чтобы лист рос во все стороны от своего центра.
            const stem = rotated[segments];
            const anchored = rotated.map(([x, y]) => [x - stem[0], y - stem[1]]);
            const xs = anchored.map(([x]) => x);
            const ys = anchored.map(([, y]) => y);
            const span = Math.max(...xs, ...ys) || 1;
            const normalized = anchored.map(([x, y]) => [x / span, y / span]);
            const count = normalized.length;
            const centerX = normalized.reduce((sum, [x]) => sum + x, 0) / count;
            const centerY = normalized.reduce((sum, [, y]) => sum + y, 0) / count;

            return normalized.map(([x, y]) => [x - centerX, y - centerY]);
        }

        const LEAF_POINTS = buildLeaf();
        let revealTicking = false;

        function documentTop(el) {
            let top = 0;
            let node = el;
            while (node) {
                top += node.offsetTop;
                node = node.offsetParent;
            }
            return top;
        }

        function smoothstep(value) {
            const t = Math.max(0, Math.min(1, value));
            return t * t * (3 - 2 * t);
        }

        function hideOverlay() {
            overlay.style.display = 'none';
            overlay.style.opacity = '0';
            overlay.style.clipPath = 'polygon(0% 0%, 0% 0%, 0% 0%)';
            if (growLeaf) {
                growLeaf.style.display = 'none';
                growLeaf.style.opacity = '0';
            }
            if (aboutGrid) aboutGrid.style.opacity = '1';
        }

        function renderReveal() {
            revealTicking = false;

            if (!motionAllowed) {
                document.documentElement.classList.remove('scroll-effects-on');
                hideOverlay();
                return;
            }

            const endScroll = Math.max(1, documentTop(about) - headerHeight);
            const raw = Math.max(0, Math.min(1, window.scrollY / endScroll));
            const progress = smoothstep(raw);

            // Hero закрепляем только после начала скролла — при загрузке раскладка обычная.
            document.documentElement.classList.toggle('scroll-effects-on', window.scrollY > 0);

            // ===== ЭТАП 1: лист увеличивается на весь экран =====
            // Этап 2 (зелёный фон) и этап 3 (переход к About) пока НЕ реализованы.
            // +80px — чтобы после примагничивания ровно на endScroll лист
            // не пропадал из-за погрешности округления.
            if (window.scrollY <= 0 || window.scrollY > endScroll + 80) {
                hideOverlay();
                return;
            }

            if (!heroLeaf || !growLeaf) {
                hideOverlay();
                return;
            }

            const vw = window.innerWidth;
            const vh = window.innerHeight;
            const leafRect = heroLeaf.getBoundingClientRect();
            const cx = leafRect.left + leafRect.width / 2;
            const cy = leafRect.top + leafRect.height / 2;
            const size = Math.max(leafRect.width, leafRect.height);

            // Насколько увеличить лист, чтобы его габарит накрыл весь экран.
            const maxDist = Math.max(
                Math.hypot(cx, cy),
                Math.hypot(vw - cx, cy),
                Math.hypot(cx, vh - cy),
                Math.hypot(vw - cx, vh - cy)
            );
            const coverScale = (maxDist / Math.max(1, size * 0.5)) * 1.6;

            // ===== ЭТАП 1 (0–0.55): лист вырастает на весь экран =====
            const scale = 1 + (coverScale - 1) * smoothstep(progress / 0.55);

            // Плавное появление клона в начале, чтобы не было рывка.
            const appear = smoothstep(progress / 0.02);
            // ===== ЭТАП 2б (0.74–0.86): лист плавно истаивает =====
            // Зелёный фон к этому моменту уже полностью под листом,
            // поэтому лист мягко растворяется, оставляя ровный зелёный экран.
            const leafFade = 1 - smoothstep((progress - 0.74) / 0.12);

            const w = heroLeaf.offsetWidth || leafRect.width;
            const h = heroLeaf.offsetHeight || leafRect.height;
            // Когда лист полностью растворился — убираем его из отрисовки,
            // чтобы он не мог «зависнуть» поверх фона.
            growLeaf.style.display = leafFade > 0.001 ? 'block' : 'none';
            growLeaf.style.width = `${w}px`;
            growLeaf.style.height = `${h}px`;
            growLeaf.style.left = `${cx - w / 2}px`;
            growLeaf.style.top = `${cy - h / 2}px`;
            growLeaf.style.transform = `rotate(45deg) scale(${scale})`;
            growLeaf.style.opacity = Math.min(appear, leafFade).toFixed(3);

            // ===== ЭТАП 2 (0.58–0.72): фон становится зелёным =====
            // Между этапами (0.55–0.58) лист уже вырос и стоит на месте —
            // это пауза, чтобы этапы читались последовательно.
            // Зелёный слой лежит ПОД листом и заполняет просветы между
            // его перьями, пока сам лист ещё полностью виден.
            const green = smoothstep((progress - 0.58) / 0.14);
            if (green > 0.001) {
                overlay.style.display = 'block';
                overlay.style.clipPath = 'none';
                overlay.style.opacity = green.toFixed(3);
            } else {
                overlay.style.display = 'none';
                overlay.style.opacity = '0';
            }

            // ===== ЭТАП 3 (0.9–1): проявляется About =====
            // Фон уже ровный зелёный; контент About лежит выше зелёного
            // слоя и плавно проявляется на нём. Фон About того же цвета,
            // поэтому после снятия слоя перехода не видно.
            if (aboutGrid) {
                aboutGrid.style.opacity = smoothstep((progress - 0.9) / 0.1).toFixed(3);
            }
        }

        function requestReveal() {
            if (revealTicking) return;
            revealTicking = true;
            requestAnimationFrame(renderReveal);
        }

        requestAboutReveal = requestReveal;

        window.addEventListener('scroll', requestReveal, { passive: true });
        window.addEventListener('resize', requestReveal);
        requestReveal();
    }

    /* ==========================================================
       SNAP SCROLL — примагничивание к началам секций
       ========================================================== */
    function initSnapScroll() {
        let snapping = false;
        let cooldownUntil = 0;
        const isTouch = window.matchMedia('(pointer: coarse)').matches;
        const headerHeight = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--header-height')) || 70;

        function documentTop(el) {
            // offsetTop не зависит от position: sticky (в отличие от rect.top)
            let top = 0;
            let node = el;
            while (node) {
                top += node.offsetTop;
                node = node.offsetParent;
            }
            return top;
        }

        function getSnapTargets() {
            const vh = window.innerHeight || document.documentElement.clientHeight;
            const max = Math.max(0, document.documentElement.scrollHeight - vh);
            const targets = [0];

            document.querySelectorAll('main > section, footer').forEach((el) => {
                // Hero закреплён (sticky), и его offsetTop «плывёт» при скролле.
                // Верх страницы уже добавлен отдельной точкой 0.
                if (el.id === 'hero') return;

                const top = documentTop(el);
                const height = el.offsetHeight;
                const start = Math.max(0, Math.min(top - headerHeight, max));

                targets.push(start);

                // Высокие секции (например, About) не должны пролистываться
                // целиком: добавляем остановки так, чтобы контент читался,
                // а последняя остановка совпадала с низом секции.
                if (height > vh * 1.15) {
                    const end = Math.min(top + height - vh, max);
                    const span = end - start;

                    if (span > 60) {
                        const steps = Math.ceil(span / (vh * 0.8));
                        for (let i = 1; i < steps; i++) {
                            targets.push(start + (span * i) / steps);
                        }
                        targets.push(end);
                    }
                }
            });

            targets.push(max);

            const sorted = [...new Set(targets.map((y) => Math.round(y)))]
                .map((y) => Math.max(0, Math.min(y, max)))
                .sort((a, b) => a - b);

            // Убираем слишком близкие точки, чтобы не «дробить» жест
            return sorted.filter((y, index) => index === 0 || y - sorted[index - 1] > 50);
        }

        function isOverlayOpen() {
            if (document.body.style.overflow === 'hidden') return true;
            return !!document.querySelector('.nav__menu--open');
        }

        function nextTarget(y, direction) {
            const targets = getSnapTargets();
            if (direction > 0) {
                for (const target of targets) {
                    if (target > y + 20) return target;
                }
                return targets[targets.length - 1];
            }

            for (let i = targets.length - 1; i >= 0; i--) {
                if (targets[i] < y - 20) return targets[i];
            }
            return targets[0];
        }

        function nearestTarget(y) {
            const targets = getSnapTargets();
            let nearest = targets[0];
            let distance = Math.abs(nearest - y);

            targets.forEach((target) => {
                const d = Math.abs(target - y);
                if (d < distance) {
                    nearest = target;
                    distance = d;
                }
            });

            return { target: nearest, distance };
        }

        function snapTo(target) {
            if (snapping) return;
            const distance = Math.abs(target - window.scrollY);
            if (distance < 6) return;

            snapping = true;
            // Короткие переходы не должны «висеть» почти секунду
            const duration = Math.max(340, Math.min(880, distance * 0.9));
            smoothScrollTo(target, duration, () => {
                snapping = false;
                cooldownUntil = performance.now() + 140;
            });
        }

        window.addEventListener('wheel', (event) => {
            if (!motionAllowed || event.ctrlKey) return;
            if (isOverlayOpen()) return;

            const targetEl = event.target instanceof Element ? event.target : null;
            if (targetEl && targetEl.closest('.modal, .lightbox')) return;

            // Горизонтальный скролл не перехватываем
            if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
            if (Math.abs(event.deltaY) < 2) return;

            event.preventDefault();

            if (snapping || performance.now() < cooldownUntil) return;

            const direction = event.deltaY > 0 ? 1 : -1;
            snapTo(nextTarget(window.scrollY, direction));
        }, { passive: false });

        if (isTouch) {
            let touchPending = false;
            let touchTimer = 0;

            window.addEventListener('touchend', () => {
                if (!motionAllowed || isOverlayOpen()) return;
                touchPending = true;
            }, { passive: true });

            // Ждём, пока закончится инерция нативного touch-скролла
            window.addEventListener('scroll', () => {
                if (!touchPending || snapping || !motionAllowed) return;

                clearTimeout(touchTimer);
                touchTimer = setTimeout(() => {
                    if (!touchPending) return;
                    touchPending = false;

                    const { target, distance } = nearestTarget(window.scrollY);
                    if (distance > 16) snapTo(target);
                }, 170);
            }, { passive: true });
        }
    }

    /* ==========================================================
       VELOCITY SKEW — наклон контента по скорости скролла
       ========================================================== */
    function initVelocitySkew() {
        const root = document.documentElement;
        let lastY = window.scrollY;
        let lastTime = performance.now();
        let currentSkew = 0;
        let lastWritten = '';
        let maxSkew = window.innerWidth < 768 ? 2.2 : 4;

        window.addEventListener('resize', () => {
            maxSkew = window.innerWidth < 768 ? 2.2 : 4;
        });

        function frame(now) {
            const y = window.scrollY;
            const dt = Math.max(12, now - lastTime);

            if (!motionAllowed) {
                if (lastWritten !== '0deg') {
                    root.style.setProperty('--scroll-skew', '0deg');
                    lastWritten = '0deg';
                }
                lastY = y;
                lastTime = now;
                requestAnimationFrame(frame);
                return;
            }

            const velocity = (y - lastY) / dt; // px за миллисекунду
            const target = Math.max(-maxSkew, Math.min(maxSkew, velocity * 0.75));
            currentSkew += (target - currentSkew) * 0.18;

            if (Math.abs(currentSkew) < 0.01) currentSkew = 0;
            const value = `${currentSkew.toFixed(3)}deg`;
            if (value !== lastWritten) {
                root.style.setProperty('--scroll-skew', value);
                lastWritten = value;
            }

            lastY = y;
            lastTime = now;
            requestAnimationFrame(frame);
        }

        requestAnimationFrame(frame);
    }

    initHeroAboutReveal();
    initSnapScroll();
    initVelocitySkew();

    /* ==========================================================
       HERO PALM LEAVES — RESPECT REDUCED MOTION
       ========================================================== */
    function handleReducedMotionChange(e) {
        motionAllowed = !e.matches;

        if (e.matches) {
            // Останавливаем анимации листьев
            document.querySelectorAll('.hero__leaf').forEach(leaf => {
                leaf.style.animation = 'none';
                leaf.style.opacity = '0.95';
            });
            heroLeaves?.classList.remove('parallax-active');

            // Возвращаем обычный поток и полностью показываем About
            document.documentElement.classList.remove('scroll-effects-on');
            document.documentElement.style.setProperty('--scroll-skew', '0deg');

            const about = document.getElementById('about');
            if (about) {
                const grid = about.querySelector('.about__grid');
                if (grid) grid.style.opacity = '1';
            }
        }

        // Пересчитываем/скрываем лист-занавес в обоих состояниях
        if (requestAboutReveal) requestAboutReveal();
    }
    
    reducedMotionQuery.addEventListener('change', handleReducedMotionChange);
    handleReducedMotionChange(reducedMotionQuery);

    /* ==========================================================
       CLEANUP ON UNLOAD
       ========================================================== */
    // Нет необходимости в cleanup для smoothScrollTo

})();