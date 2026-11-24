'use client';

import { useEffect } from 'react';

export default function SiteBehavior() {
  useEffect(() => {
    const progressBar = document.querySelector<HTMLElement>('[data-scroll-progress]');
    const updateProgress = () => {
      if (!progressBar) return;
      const h = document.documentElement;
      const scrolled = h.scrollTop || document.body.scrollTop;
      const height = h.scrollHeight - h.clientHeight;
      progressBar.style.width = `${height > 0 ? (scrolled / height) * 100 : 0}%`;
    };
    window.addEventListener('scroll', updateProgress, { passive: true });
    updateProgress();

    const heroPhoto = document.querySelector<HTMLElement>('[data-parallax]');
    const onScrollParallax = () => {
      const y = window.scrollY || window.pageYOffset;
      if (heroPhoto && y < 900) {
        heroPhoto.style.transform = `translateY(${y * 0.12}px) scale(1.04)`;
      }
    };
    window.addEventListener('scroll', onScrollParallax, { passive: true });

    const hero = document.querySelector<HTMLElement>('.hero');
    const spotlight = document.querySelector<HTMLElement>('.hero-spotlight');
    const finePointer = window.matchMedia('(pointer:fine)').matches;
    const onHeroMove = (e: MouseEvent) => {
      if (!hero || !spotlight) return;
      const rect = hero.getBoundingClientRect();
      hero.style.setProperty('--mx', `${((e.clientX - rect.left) / rect.width) * 100}%`);
      hero.style.setProperty('--my', `${((e.clientY - rect.top) / rect.height) * 100}%`);
    };
    if (hero && spotlight && finePointer) hero.addEventListener('mousemove', onHeroMove);

    const tiltTarget = document.querySelector<HTMLElement>('[data-tilt]');
    const tiltZone = document.querySelector<HTMLElement>('[data-tilt-zone]');
    const onTiltMove = (e: MouseEvent) => {
      if (!tiltTarget || !tiltZone) return;
      const rect = tiltZone.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;
      tiltTarget.style.transform =
        `perspective(900px) rotateY(${px * 8}deg) rotateX(${py * -8}deg) translateY(-4px)`;
    };
    const resetTilt = () => {
      if (tiltTarget) tiltTarget.style.transform = '';
    };
    if (tiltTarget && tiltZone && finePointer) {
      tiltZone.addEventListener('mousemove', onTiltMove);
      tiltZone.addEventListener('mouseleave', resetTilt);
    }

    const burger = document.querySelector<HTMLElement>('[data-burger]');
    const drawer = document.querySelector<HTMLElement>('[data-drawer]');
    const drawerClose = document.querySelector<HTMLElement>('[data-drawer-close]');
    const closeDrawer = () => drawer?.classList.remove('open');
    const openDrawer = () => drawer?.classList.add('open');
    burger?.addEventListener('click', openDrawer);
    drawer?.addEventListener('click', (e) => {
      if (e.target === drawer) closeDrawer();
    });
    drawerClose?.addEventListener('click', closeDrawer);
    drawer?.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeDrawer));

    const CONSENT_KEY = 'edata_golf_cookie_consent';
    const cookieBanner = document.querySelector<HTMLElement>('[data-cookie-banner]');
    let consent: string | null = null;
    try { consent = localStorage.getItem(CONSENT_KEY); } catch {}
    const cookieTimer = !consent && cookieBanner
      ? window.setTimeout(() => cookieBanner.classList.add('show'), 900)
      : undefined;

    const setConsent = (value: string) => {
      try { localStorage.setItem(CONSENT_KEY, value); } catch {}
      cookieBanner?.classList.remove('show');
    };
    const accept = document.querySelector<HTMLElement>('[data-cookie-accept]');
    const reject = document.querySelector<HTMLElement>('[data-cookie-reject]');
    accept?.addEventListener('click', () => setConsent('accepted'));
    reject?.addEventListener('click', () => setConsent('rejected'));

    const enquiryForm = document.querySelector<HTMLFormElement>('[data-enquiry-form]');
    const successBox = document.querySelector<HTMLElement>('[data-enquiry-success]');
    const onEnquirySubmit = (e: Event) => {
      e.preventDefault();
      if (!enquiryForm) return;
      if (!enquiryForm.checkValidity()) {
        enquiryForm.reportValidity();
        return;
      }
      enquiryForm.style.display = 'none';
      successBox?.classList.add('show');
    };
    enquiryForm?.addEventListener('submit', onEnquirySubmit);

    const revealEls = document.querySelectorAll<HTMLElement>('.reveal');
    const io = 'IntersectionObserver' in window
      ? new IntersectionObserver((entries, observer) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('in');
              observer.unobserve(entry.target);
            }
          });
        }, { threshold: 0.15 })
      : null;
    if (io) revealEls.forEach((el) => io.observe(el));
    else revealEls.forEach((el) => el.classList.add('in'));

    const counters = document.querySelectorAll<HTMLElement>('[data-count]');
    const counted = new WeakSet<Element>();
    const counterObserver = counters.length && 'IntersectionObserver' in window
      ? new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting || counted.has(entry.target)) return;
            counted.add(entry.target);
            const el = entry.target as HTMLElement;
            const target = Number(el.getAttribute('data-count') || 0);
            const prefix = el.getAttribute('data-prefix') || '';
            const suffix = el.getAttribute('data-suffix') || '';
            const decimals = Number(el.getAttribute('data-decimals') || 0);
            const duration = 1400;
            let startTime: number | null = null;
            const step = (ts: number) => {
              if (startTime === null) startTime = ts;
              const progress = Math.min((ts - startTime) / duration, 1);
              const eased = 1 - Math.pow(1 - progress, 3);
              const value = target * eased;
              el.textContent =
                prefix +
                value.toLocaleString(undefined, {
                  minimumFractionDigits: decimals,
                  maximumFractionDigits: decimals,
                }) +
                suffix;
              if (progress < 1) requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
          });
        }, { threshold: 0.4 })
      : null;
    if (counterObserver) counters.forEach((el) => counterObserver.observe(el));

    const header = document.querySelector<HTMLElement>('.site-header');
    const updateHeader = () => {
      if (header) header.style.boxShadow = window.scrollY > 8 ? '0 6px 20px rgba(11,38,56,.08)' : 'none';
    };
    window.addEventListener('scroll', updateHeader, { passive: true });
    updateHeader();

    document.querySelectorAll<HTMLElement>('[data-year]').forEach((el) => {
      el.textContent = String(new Date().getFullYear());
    });

    return () => {
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('scroll', onScrollParallax);
      window.removeEventListener('scroll', updateHeader);
      hero?.removeEventListener('mousemove', onHeroMove);
      tiltZone?.removeEventListener('mousemove', onTiltMove);
      tiltZone?.removeEventListener('mouseleave', resetTilt);
      burger?.removeEventListener('click', openDrawer);
      drawerClose?.removeEventListener('click', closeDrawer);
      enquiryForm?.removeEventListener('submit', onEnquirySubmit);
      if (cookieTimer) window.clearTimeout(cookieTimer);
      io?.disconnect();
      counterObserver?.disconnect();
    };
  }, []);

  return null;
}
