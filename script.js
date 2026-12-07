/* ==========================================================
   Кофейня «Аромат» — интерактив
   Плавный скролл (Lenis-like), параллакс, Intersection Observer,
   бургер-меню, header blur, кнопка «Наверх», lightbox, модальное окно
   ========================================================== */
(() => {
    'use strict';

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

    function smoothScrollTo(targetY, duration = 1000) {
        // Уважаем prefers-reduced-motion
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            window.scrollTo(0, targetY);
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
    const heroPalms = document.querySelector('.hero__palms');
    let parallaxTicking = false;

    function updateParallax() {
        if (!heroPalms) return;
        
        const scrollY = window.scrollY;
        const hero = document.getElementById('hero');
        if (!hero) return;
        
        const heroRect = hero.getBoundingClientRect();
        const heroHeight = heroRect.height;
        
        // Параллакс только когда hero в viewport
        if (heroRect.bottom > 0 && heroRect.top < window.innerHeight) {
            const progress = Math.max(0, Math.min(1, 1 - heroRect.top / heroHeight));
            const parallaxY = progress * 120; // Максимальный сдвиг 120px
            
            heroPalms.style.setProperty('--parallax-y', `${parallaxY}px`);
            heroPalms.classList.add('parallax-active');
            
            // Параллакс для фонового изображения
            const heroBg = hero.querySelector('.hero__bg');
            if (heroBg) {
                heroBg.style.transform = `scale(1.15) translateY(${parallaxY * 0.3}px)`;
            }
        } else {
            heroPalms.classList.remove('parallax-active');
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
       HERO PALM LEAVES — RESPECT REDUCED MOTION
       ========================================================== */
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    
    function handleReducedMotionChange(e) {
        if (e.matches) {
            // Останавливаем анимации пальм
            document.querySelectorAll('.hero__palm-track').forEach(track => {
                track.style.animation = 'none';
            });
            document.querySelectorAll('.hero__palm-img').forEach(img => {
                img.style.animation = 'none';
                img.style.opacity = '1';
                img.style.transform = 'none';
            });
            heroPalms?.classList.remove('parallax-active');
        }
    }
    
    reducedMotionQuery.addEventListener('change', handleReducedMotionChange);
    handleReducedMotionChange(reducedMotionQuery);

    /* ==========================================================
       CLEANUP ON UNLOAD
       ========================================================== */
    // Нет необходимости в cleanup для smoothScrollTo

})();