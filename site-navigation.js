const header = document.querySelector('.site-header');
const toggle = document.querySelector('.menu-toggle');
const menu = document.querySelector('.mobile-nav');
const progress = document.querySelector('.scroll-progress span');
const mobileBook = document.querySelector('.mobile-book');
document.documentElement.classList.add('js-ready');

if (header && toggle && menu) {
  const background = [document.querySelector('main'), document.querySelector('footer'), mobileBook].filter(Boolean);
  let previousOverflow = '';
  let ticking = false;

  function updateScroll() {
    header.classList.toggle('is-scrolled', window.scrollY > 32);
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    if (progress) progress.style.transform = `scaleX(${scrollable > 0 ? Math.min(1, window.scrollY / scrollable) : 0})`;
    if (mobileBook) mobileBook.classList.toggle('is-hidden', window.scrollY < window.innerHeight * .55);
    ticking = false;
  }

  window.addEventListener('scroll', () => {
    if (!ticking) { requestAnimationFrame(updateScroll); ticking = true; }
  }, { passive: true });
  updateScroll();

  function closeMenu(restoreFocus = true) {
    if (toggle.getAttribute('aria-expanded') !== 'true') return;
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Open menu');
    menu.classList.remove('is-open');
    menu.inert = true;
    background.forEach(element => { element.inert = false; });
    header.classList.remove('menu-active');
    document.body.classList.remove('menu-open');
    document.body.style.overflow = previousOverflow;
    if (restoreFocus) toggle.focus();
    updateScroll();
  }

  toggle.addEventListener('click', () => {
    if (toggle.getAttribute('aria-expanded') === 'true') { closeMenu(); return; }
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'Close menu');
    menu.classList.add('is-open');
    menu.inert = false;
    background.forEach(element => { element.inert = true; });
    header.classList.add('menu-active');
    document.body.classList.add('menu-open');
    menu.querySelector('a')?.focus();
  });

  menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => closeMenu(false)));
  window.addEventListener('keydown', event => {
    if (toggle.getAttribute('aria-expanded') !== 'true') return;
    if (event.key === 'Escape') { closeMenu(); return; }
    if (event.key !== 'Tab') return;
    const focusable = [toggle, ...menu.querySelectorAll('a')];
    const index = focusable.indexOf(document.activeElement);
    if (event.shiftKey && index <= 0) { event.preventDefault(); focusable.at(-1).focus(); }
    else if (!event.shiftKey && index === focusable.length - 1) { event.preventDefault(); focusable[0].focus(); }
  });

  const desktop = window.matchMedia('(min-width: 1101px)');
  desktop.addEventListener('change', event => { if (event.matches) closeMenu(false); });
}

// Imported module URLs are not rewritten by the HTML asset fingerprint step.
import('./winter-snow.js?v=20261229-2');
