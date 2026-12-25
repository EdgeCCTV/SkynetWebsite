// ============================================
// SKYNET MONITORING — Main JavaScript
// ============================================

document.addEventListener('DOMContentLoaded', () => {

    // --- Theme Toggle ---
    const themeToggle = document.getElementById('themeToggle');
    const root = document.documentElement;

    function readTheme() {
        try {
            return localStorage.getItem('skynet-theme') || 'light';
        } catch (e) {
            return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
        }
    }

    function applyTheme(theme) {
        if (theme === 'dark') {
            root.setAttribute('data-theme', 'dark');
            root.style.colorScheme = 'dark';
        } else {
            root.removeAttribute('data-theme');
            root.style.colorScheme = 'light';
        }
        try {
            localStorage.setItem('skynet-theme', theme);
        } catch (e) {
            // Ignore storage errors (e.g. restricted browsing contexts)
        }
    }

    // Sync initial theme (inline <head> script handles pre-paint to prevent FOUC)
    if (readTheme() === 'dark') {
        root.setAttribute('data-theme', 'dark');
        root.style.colorScheme = 'dark';
    } else {
        root.removeAttribute('data-theme');
        root.style.colorScheme = 'light';
    }

    if (themeToggle) {
        themeToggle.addEventListener('click', () => {
            const isDark = root.getAttribute('data-theme') === 'dark';
            applyTheme(isDark ? 'light' : 'dark');
        });
    }

    // --- Mobile Menu Toggle ---
    const menuToggle = document.getElementById('menuToggle');
    const navLinks = document.getElementById('navLinks');

    function closeMobileMenu(returnFocus = false) {
        if (!navLinks || !menuToggle) return;
        navLinks.classList.remove('open');
        menuToggle.classList.remove('active');
        menuToggle.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = '';
        if (returnFocus) {
            menuToggle.focus();
        }
    }

    if (menuToggle && navLinks) {
        menuToggle.addEventListener('click', () => {
            const isOpen = navLinks.classList.toggle('open');
            menuToggle.classList.toggle('active');
            menuToggle.setAttribute('aria-expanded', String(isOpen));
            document.body.style.overflow = isOpen ? 'hidden' : '';
        });

        // Close mobile menu on link click
        navLinks.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => closeMobileMenu(false));
        });

        // Close mobile menu on Escape and return focus to toggle button
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && navLinks.classList.contains('open')) {
                closeMobileMenu(true);
            }
        });
    }

    // --- Sticky Header ---
    const header = document.getElementById('header');
    const scrollThreshold = 60;

    function handleHeaderScroll() {
        if (window.scrollY > scrollThreshold) {
            header.classList.add('scrolled');
        } else {
            header.classList.remove('scrolled');
        }
    }

    window.addEventListener('scroll', handleHeaderScroll, { passive: true });
    handleHeaderScroll(); // initial check

    // --- Active Nav Link on Scroll ---
    const sections = document.querySelectorAll('section[id]');
    const navItems = navLinks.querySelectorAll('a[href^="#"]');

    function highlightNav() {
        const scrollPos = window.scrollY + 120;

        sections.forEach(section => {
            const top = section.offsetTop;
            const height = section.offsetHeight;
            const id = section.getAttribute('id');

            if (scrollPos >= top && scrollPos < top + height) {
                navItems.forEach(link => {
                    link.classList.remove('active');
                    if (link.getAttribute('href') === `#${id}`) {
                        link.classList.add('active');
                    }
                });
            }
        });
    }

    window.addEventListener('scroll', highlightNav, { passive: true });

    // --- Scroll Reveal (Intersection Observer) ---
    const revealElements = document.querySelectorAll('.reveal');

    const revealObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                // Stagger the animation for siblings
                const siblings = entry.target.parentElement.querySelectorAll('.reveal');
                let delay = 0;
                siblings.forEach((sib, i) => {
                    if (sib === entry.target) delay = i * 80;
                });

                setTimeout(() => {
                    entry.target.classList.add('visible');
                }, delay);

                revealObserver.unobserve(entry.target);
            }
        });
    }, {
        threshold: 0.1,
        rootMargin: '0px 0px -20px 0px'
    });

    revealElements.forEach(el => revealObserver.observe(el));

    // --- Contact Form Handling ---
    const contactForm = document.getElementById('contactForm');
    const formStatus = document.getElementById('formStatus');
    const submitBtn = document.getElementById('submitBtn');

    function renderFormErrorFallback(name, email, phone, companyVal, propVal, msgVal) {
        const subject = encodeURIComponent('Security Assessment Request from ' + name);
        const body = encodeURIComponent(
            `Name: ${name}\nEmail: ${email}\nPhone: ${phone}\nCompany: ${companyVal}\nProperty Type: ${propVal}\nSource: ${window.location.pathname}\nMessage: ${msgVal}`
        );
        const mailtoHref = `mailto:sales@skynetmonitoring.com?subject=${subject}&body=${body}`;

        formStatus.textContent = '';
        formStatus.className = 'form-status error';
        formStatus.appendChild(document.createTextNode('We could not submit your request automatically. Please email us directly at '));

        const mailLink = document.createElement('a');
        mailLink.href = mailtoHref;
        mailLink.textContent = 'sales@skynetmonitoring.com';
        formStatus.appendChild(mailLink);

        formStatus.appendChild(document.createTextNode(' or call '));

        const phoneLink = document.createElement('a');
        phoneLink.href = 'tel:+16783107570';
        phoneLink.textContent = '(678) 310-7570';
        formStatus.appendChild(phoneLink);

        formStatus.appendChild(document.createTextNode('. Your form entries were kept above.'));
    }

    if (contactForm && formStatus && submitBtn) {
        contactForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            // Basic validation
            const name = document.getElementById('name').value.trim();
            const email = document.getElementById('email').value.trim();
            const phone = document.getElementById('phone').value.trim();

            if (!name || !email || !phone) {
                formStatus.textContent = 'Please fill in all required fields.';
                formStatus.className = 'form-status error';
                return;
            }

            // Submit via FormSubmit AJAX endpoint
            submitBtn.disabled = true;
            submitBtn.textContent = 'Sending...';

            try {
                const ajaxUrl = contactForm.action.includes('/ajax/')
                    ? contactForm.action
                    : contactForm.action.replace('https://formsubmit.co/', 'https://formsubmit.co/ajax/');
                const formData = new FormData(contactForm);
                const response = await fetch(ajaxUrl, {
                    method: 'POST',
                    body: formData,
                    headers: { 'Accept': 'application/json' }
                });
                const data = await response.json().catch(() => ({}));

                if (response.ok && data.success !== 'false' && data.success !== false) {
                    formStatus.textContent = 'Thank you! We\'ll be in touch within 24 hours.';
                    formStatus.className = 'form-status success';
                    contactForm.reset();
                    if (typeof gtag === 'function') {
                        gtag('event', 'generate_lead', {
                            form_location: window.location.pathname,
                            method: 'formsubmit'
                        });
                    }
                } else {
                    throw new Error(data.message || 'Form submission failed');
                }
            } catch (err) {
                const companyVal = document.getElementById('company')?.value.trim() || '';
                const propVal = document.getElementById('property-type')?.value || '';
                const msgVal = document.getElementById('message')?.value.trim() || '';
                renderFormErrorFallback(name, email, phone, companyVal, propVal, msgVal);
            }

            submitBtn.disabled = false;
            submitBtn.innerHTML = `Submit Assessment Request
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>`;
        });
    }

    // --- GA4 Click Conversion Events ---
    document.addEventListener('click', (e) => {
        if (typeof gtag !== 'function') return;
        const link = e.target.closest('a');
        if (!link) return;
        const href = link.getAttribute('href') || '';
        if (href.startsWith('tel:')) {
            gtag('event', 'click_to_call', {
                phone_number: '678-310-7570',
                page_location: window.location.pathname
            });
        } else if (href.toLowerCase().endsWith('.pdf')) {
            gtag('event', 'file_download', {
                file_name: 'skynet-monitoring-brochure.pdf',
                page_location: window.location.pathname
            });
        }
    });

    // --- Animate stat numbers ---
    const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function animateCounter(element, target) {
        if (prefersReducedMotion || !/^(?:<|Up to )?\d+(?:\.\d+)?(?:\+|%|s)?$/i.test(target)) {
            element.textContent = target;
            return;
        }

        const duration = 1500;
        const hasPercent = target.includes('%');
        const hasPlus = target.includes('+');
        const hasSuffix = /s$/i.test(target);
        const prefixMatch = target.match(/^(Up to |<)/i);
        const prefix = prefixMatch ? prefixMatch[1] : '';

        const numericStr = target.replace(/[^0-9.]/g, '');
        const numericVal = parseFloat(numericStr);

        if (isNaN(numericVal)) {
            element.textContent = target;
            return;
        }

        const hasDecimal = numericStr.includes('.');
        const startTime = performance.now();

        function update(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic

            let current = eased * numericVal;
            let display;

            if (hasDecimal) {
                display = current.toFixed(1);
            } else {
                display = Math.floor(current).toString();
            }

            let suffix = '';
            if (hasPercent) suffix = '%';
            if (hasPlus) suffix = '+';
            if (hasSuffix && !hasPercent && !hasPlus) suffix = 's';

            element.textContent = prefix + display + suffix;

            if (progress < 1) {
                requestAnimationFrame(update);
            } else {
                element.textContent = target; // ensure exact final value
            }
        }

        requestAnimationFrame(update);
    }

    // Observe stat cards for counter animation
    const statElements = document.querySelectorAll('.stat-card .stat-figure, .hero-stat .stat-figure');

    statElements.forEach(el => {
        // Store original value and set to placeholder
        el.dataset.target = el.textContent.trim();
    });

    const statObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const target = entry.target.dataset.target;
                if (target) {
                    animateCounter(entry.target, target);
                }
                statObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.3 });

    statElements.forEach(el => statObserver.observe(el));

});
