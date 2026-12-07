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
       GALLERY INFINITE SCROLL — дублирование для бесшовного цикла
       ========================================================== */
    function setupGalleryInfiniteScroll() {
        const rows = document.querySelectorAll('.gallery__row');
        
        rows.forEach(row => {
            const track = row.querySelector('.gallery__track');
            if (!track) return;
            
            // Клонируем все изображения для бесшовного цикла
            const images = Array.from(track.querySelectorAll('.gallery__row-img'));
            const trackWidth = track.scrollWidth;
            
            // Дублируем изображения столько раз, чтобы покрыть 2x ширину экрана
            const screenWidth = window.innerWidth;
            const clonesNeeded = Math.ceil((screenWidth * 2) / trackWidth) + 2;
            
            for (let i = 0; i < clonesNeeded; i++) {
                images.forEach(img => {
                    const clone = img.cloneNode(true);
                    clone.setAttribute('aria-hidden', 'true');
                    track.appendChild(clone);
                });
            }
            
            // Настраиваем длительность анимации пропорционально ширине
            const totalWidth = track.scrollWidth / 2; // Половина, так как дублировали
            const duration = Math.max(20, totalWidth / 50); // ~50px/sec
            track.style.animationDuration = `${duration}s`;
        });
    }

    // Запускаем после загрузки изображений
    window.addEventListener('load', setupGalleryInfiniteScroll);
    window.addEventListener('resize', () => {
        // Пересчитываем при ресайзе
        document.querySelectorAll('.gallery__track').forEach(track => {
            track.style.animation = 'none';
            track.offsetHeight; // Force reflow
            setupGalleryInfiniteScroll();
        });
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