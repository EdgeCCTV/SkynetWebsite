// ============================================
// SKYNET MONITORING — Main JavaScript
// ============================================

// --- Google Analytics (GA4) — initialized without inline script for strict CSP ---
window.dataLayer = window.dataLayer || [];
window.gtag = function gtag() {
    window.dataLayer.push(arguments);
};
window.gtag('js', new Date());
window.gtag('config', 'G-JDWJHD9QR2');

// --- Promote non-blocking Google Fonts stylesheet without inline onload ---
const googleFonts = document.getElementById('googleFonts');
if (googleFonts && googleFonts.media === 'print') {
    if (googleFonts.sheet) {
        googleFonts.media = 'all';
    } else {
        googleFonts.addEventListener('load', () => {
            googleFonts.media = 'all';
        }, { once: true });
    }
}

document.addEventListener('DOMContentLoaded', () => {

    const prefersReducedMotion = Boolean(
        window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );

    // --- Theme Toggle ---
    const themeToggle = document.getElementById('themeToggle');
    const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
    const root = document.documentElement;

    function readTheme() {
        try {
            return localStorage.getItem('skynet-theme') === 'dark' ? 'dark' : 'light';
        } catch (e) {
            return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
        }
    }

    function syncTheme(theme) {
        const isDark = theme === 'dark';
        if (isDark) {
            root.setAttribute('data-theme', 'dark');
            if (colorSchemeMeta) colorSchemeMeta.content = 'dark';
        } else {
            root.removeAttribute('data-theme');
            if (colorSchemeMeta) colorSchemeMeta.content = 'light';
        }
        if (themeToggle) {
            const title = isDark ? 'Switch to light theme' : 'Switch to dark theme';
            themeToggle.setAttribute('aria-pressed', String(isDark));
            themeToggle.setAttribute('aria-label', 'Dark theme');
            themeToggle.setAttribute('title', title);
        }
    }

    function applyTheme(theme) {
        syncTheme(theme);
        try {
            localStorage.setItem('skynet-theme', theme);
        } catch (e) {
            // Ignore storage errors (e.g. restricted browsing contexts)
        }
    }

    // Sync initial theme (inline <head> script handles pre-paint to prevent FOUC)
    syncTheme(readTheme());

    if (themeToggle) {
        themeToggle.addEventListener('click', () => {
            const isDark = root.getAttribute('data-theme') === 'dark';
            applyTheme(isDark ? 'light' : 'dark');
        });
    }

    window.addEventListener('storage', (e) => {
        if (e.key === 'skynet-theme') {
            syncTheme(e.newValue === 'dark' ? 'dark' : 'light');
        }
    });

    // --- Mobile Menu Toggle ---
    const menuToggle = document.getElementById('menuToggle');
    const navLinks = document.getElementById('navLinks');
    const skipLink = document.querySelector('.skip-link');
    const mainEl = document.querySelector('main');
    const footerEl = document.querySelector('footer');

    function setPageInert(isInert) {
        if (skipLink) skipLink.inert = isInert;
        if (mainEl) mainEl.inert = isInert;
        if (footerEl) footerEl.inert = isInert;
    }

    function closeMobileMenu(returnFocus = false) {
        if (!navLinks || !menuToggle) return;
        navLinks.classList.remove('open');
        menuToggle.classList.remove('active');
        menuToggle.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = '';
        setPageInert(false);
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
            setPageInert(isOpen);
            if (isOpen) {
                const firstLink = navLinks.querySelector('a');
                if (firstLink) firstLink.focus();
            }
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

        // Reset drawer state when resizing past the mobile breakpoint
        if (window.matchMedia) {
            const mobileMedia = window.matchMedia('(max-width: 960px)');
            const onMediaChange = (e) => {
                if (!e.matches && navLinks.classList.contains('open')) {
                    closeMobileMenu(false);
                }
            };
            if (typeof mobileMedia.addEventListener === 'function') {
                mobileMedia.addEventListener('change', onMediaChange);
            }
        }
    }

    // --- Sticky Header ---
    const header = document.getElementById('header');
    const scrollThreshold = 60;

    if (header) {
        function handleHeaderScroll() {
            if (window.scrollY > scrollThreshold) {
                header.classList.add('scrolled');
            } else {
                header.classList.remove('scrolled');
            }
        }

        window.addEventListener('scroll', handleHeaderScroll, { passive: true });
        requestAnimationFrame(handleHeaderScroll);
    }

    // --- Active Nav Link Scrollspy (native CSS + IntersectionObserver fallback) ---
    if (navLinks && navLinks.hasAttribute('data-scrollspy')) {
        const navItems = navLinks.querySelectorAll('a[href^="#"]:not(.nav-cta)');
        const sections = document.querySelectorAll('main section[id]');
        const supportsScrollTargetGroup = Boolean(
            window.CSS && CSS.supports('scroll-target-group: auto')
        );

        if (supportsScrollTargetGroup) {
            const syncAriaCurrent = () => {
                const currentLink = navLinks.querySelector('a[href^="#"]:not(.nav-cta):target-current');
                navItems.forEach(link => {
                    if (link === currentLink) {
                        link.setAttribute('aria-current', 'true');
                    } else {
                        link.removeAttribute('aria-current');
                    }
                });
            };
            requestAnimationFrame(syncAriaCurrent);
            document.addEventListener('scrollend', syncAriaCurrent, { passive: true });
        } else if ('IntersectionObserver' in window && sections.length > 0) {
            const clearActive = () => {
                navItems.forEach(link => {
                    link.classList.remove('active');
                    link.removeAttribute('aria-current');
                });
            };

            const spyObserver = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (!entry.isIntersecting) return;
                    const id = entry.target.getAttribute('id');
                    if (!id || id === 'hero' || id === 'faq') {
                        clearActive();
                        return;
                    }
                    navItems.forEach(link => {
                        const isActive = link.getAttribute('href') === `#${id}`;
                        link.classList.toggle('active', isActive);
                        if (isActive) {
                            link.setAttribute('aria-current', 'true');
                        } else {
                            link.removeAttribute('aria-current');
                        }
                    });
                });
            }, {
                rootMargin: '-45% 0px -50% 0px',
                threshold: 0
            });

            sections.forEach(section => spyObserver.observe(section));
        }
    }

    // --- Progressive Scroll Reveal (content stays visible without JS / IO) ---
    const revealElements = document.querySelectorAll('.reveal');

    if (revealElements.length > 0 && 'IntersectionObserver' in window && !prefersReducedMotion) {
        document.documentElement.classList.add('js-reveal');

        const revealObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight) {
                    entry.target.classList.add('visible');
                    revealObserver.unobserve(entry.target);
                }
            });
        }, {
            threshold: 0.1,
            rootMargin: '0px 0px -20px 0px'
        });

        revealElements.forEach(el => revealObserver.observe(el));
    }

    // --- Contact Form Handling ---
    const contactForm = document.getElementById('contactForm');
    const formStatus = document.getElementById('formStatus');
    const submitBtn = document.getElementById('submitBtn');

    function renderFormErrorFallback(name, email, phone, companyVal, propVal, msgVal) {
        const safeMsg = msgVal.length > 1000 ? msgVal.slice(0, 1000) + '...' : msgVal;
        const subject = encodeURIComponent('Security Assessment Request from ' + name);
        const body = encodeURIComponent(
            `Name: ${name}\nEmail: ${email}\nPhone: ${phone}\nCompany: ${companyVal}\nProperty Type: ${propVal}\nSource: ${window.location.pathname}\nMessage: ${safeMsg}`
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
        // Use JS validation when JS is active while keeping native constraints without JS
        contactForm.noValidate = true;

        if (new URLSearchParams(window.location.search).get('submitted') === '1') {
            formStatus.textContent = 'Thank you! We\'ll be in touch within 24 hours.';
            formStatus.className = 'form-status success';
        }

        const nameInput = document.getElementById('name');
        const companyInput = document.getElementById('company');
        const emailInput = document.getElementById('email');
        const phoneInput = document.getElementById('phone');
        const messageInput = document.getElementById('message');
        const submitLabel = submitBtn.querySelector('.btn-label');
        const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
        const PHONE_DIGITS_RE = /^\D*(?:\d\D*){7,}$/;
        let isSubmitting = false;

        function setFieldError(input, message) {
            if (!input) return;
            const errorEl = document.getElementById(`${input.id}-error`);
            if (message) {
                input.setAttribute('aria-invalid', 'true');
                if (errorEl) errorEl.textContent = message;
            } else {
                input.removeAttribute('aria-invalid');
                if (errorEl) errorEl.textContent = '';
            }
        }

        [nameInput, companyInput, emailInput, phoneInput, messageInput].forEach(input => {
            if (!input) return;
            input.addEventListener('input', () => {
                setFieldError(input, '');
            });
        });

        contactForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (isSubmitting) return;

            const name = nameInput ? nameInput.value.trim() : '';
            const email = emailInput ? emailInput.value.trim() : '';
            const phone = phoneInput ? phoneInput.value.trim() : '';
            const companyVal = companyInput ? companyInput.value.trim() : '';
            const propVal = document.getElementById('property-type')?.value || '';
            const msgVal = messageInput ? messageInput.value.trim() : '';
            const sourcePage = contactForm.querySelector('input[name="source_page"]')?.value || window.location.pathname;
            const honeyVal = contactForm.querySelector('input[name="_honey"]')?.value || '';

            const fieldErrors = [];
            if (nameInput) {
                if (name.length < 2 || name.length > 120) {
                    fieldErrors.push([nameInput, 'Please enter your full name (2–120 characters).']);
                } else {
                    setFieldError(nameInput, '');
                }
            }
            if (companyInput) {
                if (companyVal.length > 160) {
                    fieldErrors.push([companyInput, 'Company name must be 160 characters or fewer.']);
                } else {
                    setFieldError(companyInput, '');
                }
            }
            if (emailInput) {
                if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
                    fieldErrors.push([emailInput, 'Please enter a valid email address.']);
                } else {
                    setFieldError(emailInput, '');
                }
            }
            if (phoneInput) {
                if (phone.length < 7 || phone.length > 40 || !PHONE_DIGITS_RE.test(phone)) {
                    fieldErrors.push([phoneInput, 'Please enter a valid phone number.']);
                } else {
                    setFieldError(phoneInput, '');
                }
            }
            if (messageInput) {
                if (msgVal.length > 4000) {
                    fieldErrors.push([messageInput, 'Message must be 4,000 characters or fewer.']);
                } else {
                    setFieldError(messageInput, '');
                }
            }

            if (fieldErrors.length > 0) {
                fieldErrors.forEach(([field, msg]) => setFieldError(field, msg));
                formStatus.textContent = 'Please fix the highlighted fields above.';
                formStatus.className = 'form-status error';
                fieldErrors[0][0].focus();
                return;
            }

            // Clear stale status and lock submit
            formStatus.textContent = '';
            formStatus.className = 'form-status';
            isSubmitting = true;
            submitBtn.disabled = true;
            submitBtn.setAttribute('aria-busy', 'true');
            if (submitLabel) submitLabel.textContent = 'Sending...';

            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 12000);

            try {
                const endpoint = contactForm.getAttribute('action') || '/api/contact/';
                const response = await fetch(endpoint, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify({
                        name,
                        company: companyVal,
                        email,
                        phone,
                        property_type: propVal,
                        message: msgVal,
                        source_page: sourcePage,
                        _honey: honeyVal
                    }),
                    signal: controller.signal
                });
                const data = await response.json().catch(() => null);

                if (response.ok && data && data.ok === true) {
                    formStatus.textContent = 'Thank you! We\'ll be in touch within 24 hours.';
                    formStatus.className = 'form-status success';
                    contactForm.reset();
                    [nameInput, companyInput, emailInput, phoneInput, messageInput].forEach(input => setFieldError(input, ''));
                    if (typeof window.gtag === 'function') {
                        window.gtag('event', 'generate_lead', {
                            form_location: window.location.pathname,
                            method: 'api_contact'
                        });
                    }
                } else if ([400, 413, 429].includes(response.status) && data && typeof data.error === 'string') {
                    formStatus.textContent = data.error;
                    formStatus.className = 'form-status error';
                } else {
                    throw new Error((data && data.error) || 'Form submission failed');
                }
            } catch (err) {
                renderFormErrorFallback(name, email, phone, companyVal, propVal, msgVal);
            } finally {
                clearTimeout(timeoutId);
                isSubmitting = false;
                submitBtn.disabled = false;
                submitBtn.removeAttribute('aria-busy');
                if (submitLabel) submitLabel.textContent = 'Submit Assessment Request';
            }
        });
    }

    // --- GA4 Click Conversion Events ---
    document.addEventListener('click', (e) => {
        if (typeof window.gtag !== 'function') return;
        const link = e.target.closest('a');
        if (!link) return;
        const href = link.getAttribute('href') || '';
        if (href.startsWith('tel:')) {
            window.gtag('event', 'click_to_call', {
                phone_number: '678-310-7570',
                page_location: window.location.pathname
            });
        } else if (href.toLowerCase().endsWith('.pdf')) {
            window.gtag('event', 'file_download', {
                file_name: 'skynet-monitoring-brochure.pdf',
                page_location: window.location.pathname
            });
        }
    });

});
