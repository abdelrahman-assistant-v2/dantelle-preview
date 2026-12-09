/* Dantelle — St. Aldwyn's direction
   Sticky header state, scroll reveal, active nav link. No dependencies. */

(function () {
  'use strict';

  var head = document.querySelector('.site-head');
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav a'));
  var sections = navLinks
    .map(function (a) {
      var id = a.getAttribute('href').slice(1);
      return document.getElementById(id);
    })
    .filter(Boolean);

  /* header: hairline shadow once the page moves */
  function onScroll() {
    if (!head) return;
    head.classList.toggle('is-stuck', window.scrollY > 8);
    markActive();
  }

  /* active section in the nav */
  function markActive() {
    if (!sections.length) return;
    var line = window.scrollY + 160;
    var current = null;
    sections.forEach(function (sec) {
      if (sec.offsetTop <= line) current = sec;
    });
    navLinks.forEach(function (a) {
      var id = a.getAttribute('href').slice(1);
      a.classList.toggle('is-active', !!current && current.id === id);
    });
  }

  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      onScroll();
      ticking = false;
    });
  }, { passive: true });

  /* reveal on first sight */
  var reveals = document.querySelectorAll('.reveal');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reduced || !('IntersectionObserver' in window)) {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
  }
  /* safety sweep: anything already inside the viewport becomes visible even if
     the observer callback lags (tall viewports, prerender, screenshot tools) */
  function revealSweep() {
    reveals.forEach(function (el) {
      if (el.classList.contains('is-in')) return;
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight + 200 && r.bottom > -200) el.classList.add('is-in');
    });
  }
  window.addEventListener('load', revealSweep);
  setTimeout(revealSweep, 400);
  setTimeout(revealSweep, 1200);

  /* smooth anchor scroll that respects the sticky header */
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href');
      if (!id || id === '#') return;
      var target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      var offset = head ? head.getBoundingClientRect().height - 1 : 0;
      var top = target.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top: top, behavior: reduced ? 'auto' : 'smooth' });
      history.replaceState(null, '', id);
    });
  });

  onScroll();
})();
