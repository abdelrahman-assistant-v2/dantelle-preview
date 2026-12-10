/* Dantelle — St. Aldwyn's direction
   Sticky header state, scroll reveal, active nav link. No dependencies. */

(function () {
  'use strict';

  var head = document.querySelector('.site-head');

  /* mobile nav: the inline row is hidden under 760px, so a MENU button drives it */
  var navToggle = document.querySelector('.nav-toggle');
  var navPanel = document.getElementById('site-nav');
  if (navToggle && navPanel) {
    var setNav = function (open) {
      navPanel.classList.toggle('is-open', open);
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    navToggle.addEventListener('click', function () {
      setNav(!navPanel.classList.contains('is-open'));
    });
    navPanel.addEventListener('click', function (e) {
      if (e.target.closest('a')) setNav(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setNav(false);
    });
  }
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav a'));
  var sections = navLinks
    .map(function (a) {
      var id = a.getAttribute('href').slice(1);
      return document.getElementById(id);
    })
    .filter(Boolean);

  /* header: hairline shadow once the page moves */
  var progressBar = document.querySelector('.scroll-progress');

  function onScroll() {
    if (head) head.classList.toggle('is-stuck', window.scrollY > 8);
    if (progressBar) {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      progressBar.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
    }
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
  /* the seam between sections draws itself in as it passes */
  var stitches = Array.prototype.slice.call(document.querySelectorAll('.stitch'));
  if (stitches.length) {
    if (reduced || !('IntersectionObserver' in window)) {
      stitches.forEach(function (el) { el.classList.add('is-in'); });
    } else {
      var sio = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            sio.unobserve(entry.target);
          }
        });
      }, { threshold: 0.4 });
      stitches.forEach(function (el) { sio.observe(el); });
    }
  }

  /* safety sweep: anything already inside the viewport becomes visible even if
     the observer callback lags (tall viewports, prerender, screenshot tools) */
  function revealSweep() {
    reveals.forEach(function (el) {
      if (el.classList.contains('is-in')) return;
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight + 200 && r.bottom > -200) el.classList.add('is-in');
    });
    stitches.forEach(function (el) {
      if (el.classList.contains('is-in')) return;
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight + 100 && r.bottom > -100) el.classList.add('is-in');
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

  /* ---- scroll-linked drift: the hero posters and the brides columns move at
     their own speeds. Transform only, so nothing in the page flow ever moves. ---- */
  var hero = document.querySelector('.hero');
  var driftCols = Array.prototype.slice.call(document.querySelectorAll('.bw-col'));
  /* the columns' document-space box is cached, so the scroll frame never has to
     force a layout just to find out where they are */
  var colGeom = [];
  function measureCols() {
    var sy = window.scrollY || window.pageYOffset || 0;
    colGeom = driftCols.map(function (col) {
      var r = col.getBoundingClientRect();
      return { top: r.top + sy, height: r.height };
    });
  }
  measureCols();
  window.addEventListener('load', measureCols);
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(measureCols); }
  var posters = Array.prototype.slice.call(document.querySelectorAll('.poster'));
  var wide = window.matchMedia('(min-width:761px)');
  var driftQueued = false;

  function driftFrame() {
    driftQueued = false;
    var vh = window.innerHeight;
    var y = window.scrollY || window.pageYOffset || 0;

    if (hero && posters.length) {
      /* depth, not travel: each poster drifts a short distance on its own speed
         and eases to a stop, so it never leaves its lane inside the hero */
      var span = hero.offsetHeight || 700;
      var t = Math.min(1, Math.max(0, y / span));
      var eased = 1 - Math.pow(1 - t, 2);
      posters.forEach(function (p, i) {
        var amp = [26, 18, 34, 24][i % 4];
        p.style.transform = wide.matches
          ? 'translate3d(0,' + (-(eased * amp)).toFixed(1) + 'px,0)'
          : '';
      });
    }

    driftCols.forEach(function (col, i) {
      var g = colGeom[i];
      if (!g) return;
      var top = g.top - y;
      if (top + g.height < -260 || top > vh + 260) return;
      var p = (top + g.height / 2 - vh / 2) / vh;
      var amp = wide.matches ? [26, -18, 30, -22][i % 4] : [7, -5, 8, -6][i % 4];
      col.style.translate = '0 ' + (p * amp).toFixed(1) + 'px';
    });
  }

  if (!reduced) {
    var queueDrift = function () {
      if (driftQueued) return;
      driftQueued = true;
      window.requestAnimationFrame(driftFrame);
    };
    window.addEventListener('scroll', queueDrift, { passive: true });
    window.addEventListener('resize', function () { measureCols(); queueDrift(); });
    driftFrame();
  }

  /* ---- films: a slideshow, one reel at a time ---- */
  var fs = document.querySelector('[data-films-slider]');
  if (fs) {
    var fsSlides = Array.prototype.slice.call(fs.querySelectorAll('.fs-slide'));
    var fsDots = Array.prototype.slice.call(fs.querySelectorAll('.fs-dot'));
    var fsPrev = fs.querySelector('.fs-prev');
    var fsNext = fs.querySelector('.fs-next');
    var fsTotal = fsSlides.length;
    var fsIndex = 0;
    var fsTimer = null;
    var fsPlaying = false;      /* the visitor pressed play: the slideshow holds still */
    var AUTOPLAY_MS = 6000;

    function loadReel(slide) {
      var v = slide.querySelector('.film-video');
      if (!v || v.getAttribute('src')) return;
      var src = v.getAttribute('data-src');
      if (!src) return;
      v.setAttribute('src', src);
      v.load();
    }

    var fsStageEl = fs.querySelector('.fs-stage');
    var fsSmall = window.matchMedia('(max-width:760px)');

    function paint() {
      var w = fsSlides[0] ? fsSlides[0].offsetWidth : 0;
      var step = w * (fsSmall.matches ? 0.84 : 0.8);
      fsSlides.forEach(function (slide, i) {
        var d = i - fsIndex;
        if (d > fsTotal / 2) d -= fsTotal;
        if (d < -fsTotal / 2) d += fsTotal;
        var ad = Math.abs(d);
        var near = Math.min(ad, 1);
        var far = Math.max(Math.min(ad, 2) - 1, 0);
        var scale = 1 - 0.16 * near - 0.08 * far;
        var blur = 3.6 * near + 4.5 * far;
        var op = ad === 0 ? 1 : (ad === 1 ? 0.62 : Math.max(0, 0.4 - (ad - 1) * 0.3));
        slide.style.transform =
          'translateX(-50%) translateX(' + (d * step).toFixed(1) + 'px) scale(' + scale.toFixed(3) + ')';
        slide.style.filter = reduced ? 'none'
          : 'blur(' + blur.toFixed(2) + 'px) brightness(' + (1 - 0.16 * near).toFixed(2) + ')';
        slide.style.opacity = op.toFixed(2);
        slide.style.zIndex = String(20 - Math.round(ad));
        slide.classList.toggle('is-active', i === fsIndex);
        slide.setAttribute('aria-hidden', i === fsIndex ? 'false' : 'true');
      });
      fsDots.forEach(function (dot, i) {
        dot.classList.toggle('is-on', i === fsIndex);
        dot.setAttribute('aria-selected', i === fsIndex ? 'true' : 'false');
      });
      loadReel(fsSlides[fsIndex]);
      /* a reel that slides out of view stops playing */
      fsSlides.forEach(function (slide, i) {
        if (i === fsIndex) return;
        var v = slide.querySelector('.film-video');
        if (v && !v.paused) v.pause();
        slide.classList.remove('is-playing');
      });
    }

    function stopTimer() {
      if (fsTimer) { clearInterval(fsTimer); fsTimer = null; }
    }
    function startTimer() {
      stopTimer();
      if (reduced || fsPlaying || document.hidden) return;
      fsTimer = setInterval(function () { goTo(fsIndex + 1); }, AUTOPLAY_MS);
    }
    function goTo(next) {
      fsIndex = (next + fsTotal) % fsTotal;
      paint();
      startTimer();
    }

    if (fsPrev) fsPrev.addEventListener('click', function () { goTo(fsIndex - 1); });
    if (fsNext) fsNext.addEventListener('click', function () { goTo(fsIndex + 1); });
    fsDots.forEach(function (dot) {
      dot.addEventListener('click', function () {
        var i = parseInt(dot.getAttribute('data-i'), 10);
        if (!isNaN(i)) goTo(i);
      });
    });

    fsSlides.forEach(function (slide) {
      var video = slide.querySelector('.film-video');
      var btn = slide.querySelector('.film-play');
      if (!video) return;
      var toggle = function () {
        if (video.paused) {
          fsSlides.forEach(function (other) {
            if (other === slide) return;
            var ov = other.querySelector('.film-video');
            if (ov && !ov.paused) ov.pause();
            other.classList.remove('is-playing');
          });
          var p = video.play();
          if (p && p.catch) p.catch(function () {});
          slide.classList.add('is-playing');
          fsPlaying = true;
          stopTimer();
        } else {
          video.pause();
          slide.classList.remove('is-playing');
          fsPlaying = false;
          startTimer();
        }
      };
      if (btn) btn.addEventListener('click', toggle);
      video.addEventListener('click', toggle);
      video.addEventListener('ended', function () {
        slide.classList.remove('is-playing');
        fsPlaying = false;
        startTimer();
      });
    });

    /* swipe / drag between reels */
    var fsStage = fs.querySelector('.fs-stage');
    if (fsStage) {
      var sx = 0, sy = 0, swiping = false;
      fsStage.addEventListener('pointerdown', function (e) {
        if (e.button) return;
        sx = e.clientX; sy = e.clientY; swiping = true;
      });
      fsStage.addEventListener('pointerup', function (e) {
        if (!swiping) return;
        swiping = false;
        var dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy)) goTo(fsIndex + (dx < 0 ? 1 : -1));
      });
      fsStage.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(fsIndex - 1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); goTo(fsIndex + 1); }
      });
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopTimer(); else startTimer();
    });
    window.addEventListener('resize', function () { paint(); });

    paint();
    startTimer();
  }

  /* ---- details: tap to open a crop on touch screens ---- */
  var detItems = Array.prototype.slice.call(document.querySelectorAll('.det-item'));
  if (detItems.length && window.matchMedia('(hover: none)').matches) {
    detItems.forEach(function (item) {
      item.addEventListener('click', function () {
        var wasOpen = item.classList.contains('is-open');
        detItems.forEach(function (o) { o.classList.remove('is-open'); });
        if (wasOpen) return;
        item.classList.add('is-open');
        item.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduced ? 'auto' : 'smooth' });
      });
    });
  }

  onScroll();
})();
