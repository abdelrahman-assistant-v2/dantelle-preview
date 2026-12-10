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

  /* ---- coverflow slideshow (our work) ---- */
  var cf = document.querySelector('.cf');
  if (cf) {
    var cfStage = cf.querySelector('.cf-stage');
    var cfSlides = Array.prototype.slice.call(cf.querySelectorAll('.cf-slide'));
    var cfDots = Array.prototype.slice.call(cf.querySelectorAll('.cf-dot'));
    var cfPrev = cf.querySelector('.cf-prev');
    var cfNext = cf.querySelector('.cf-next');
    var total = cfSlides.length;
    var index = 0;
    var SIDE = 0.62;            /* how far the neighbours sit, in card widths */
    var drag = 0, startX = 0, moved = 0, pointer = null;

    function cardWidth() {
      return cfSlides[0].getBoundingClientRect().width || 1;
    }

    /* offset is the live drag distance; everything else is derived from a
       fractional distance to the active card, so drags and snaps share one path */
    function render(offset) {
      var w = cardWidth();
      var frac = (offset || 0) / (w * SIDE);
      cfSlides.forEach(function (slide, i) {
        var d = i - index;
        if (d > total / 2) d -= total;
        if (d < -total / 2) d += total;
        var dd = d + frac;
        var ad = Math.abs(dd);
        var near = Math.min(ad, 1);
        var far = Math.max(Math.min(ad, 2) - 1, 0);
        var scale = 1 - 0.13 * near - 0.10 * far;
        var blur = 3.4 * near + 4 * far;
        /* neighbours are dimmed, not faded: keeping every card opaque means the
           outgoing and incoming photos never show through each other mid-move */
        var dim = 1 - 0.42 * near - 0.2 * far;
        var op = ad <= 1 ? 1 : Math.max(0, 1 - (ad - 1) / 0.5);
        slide.style.transform =
          'translate(-50%,0) translateX(' + (dd * w * SIDE).toFixed(1) + 'px) scale(' + scale.toFixed(3) + ')';
        slide.style.opacity = op.toFixed(3);
        slide.style.filter = 'blur(' + blur.toFixed(2) + 'px) brightness(' + dim.toFixed(3) + ')';
        slide.style.zIndex = String(Math.round(30 - ad * 10));
        slide.style.pointerEvents = ad < 0.6 ? 'auto' : 'none';
        slide.classList.toggle('is-active', ad < 0.5);
        slide.setAttribute('aria-hidden', ad < 0.5 ? 'false' : 'true');
      });
      cfDots.forEach(function (dot, i) {
        dot.classList.toggle('is-on', i === index);
        dot.setAttribute('aria-selected', i === index ? 'true' : 'false');
      });
    }

    var movingTimer = null;
    function go(next) {
      index = (next + total) % total;
      cf.classList.add('is-moving');
      clearTimeout(movingTimer);
      movingTimer = setTimeout(function () { cf.classList.remove('is-moving'); }, 700);
      render(0);
    }

    if (cfPrev) cfPrev.addEventListener('click', function () { go(index - 1); });
    if (cfNext) cfNext.addEventListener('click', function () { go(index + 1); });
    cfDots.forEach(function (dot) {
      dot.addEventListener('click', function () {
        var i = parseInt(dot.getAttribute('data-i'), 10);
        if (!isNaN(i)) go(i);
      });
    });
    /* a tap on a side photo brings it forward */
    cfSlides.forEach(function (slide, i) {
      slide.addEventListener('click', function () {
        if (moved > 8) return;
        if (i !== index) go(i);
      });
    });

    if (cfStage) {
      cfStage.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1); }
      });

      cfStage.addEventListener('pointerdown', function (e) {
        if (e.button) return;
        pointer = e.pointerId;
        startX = e.clientX;
        drag = 0;
        moved = 0;
        cf.classList.add('is-dragging');
        if (cfStage.setPointerCapture) {
          try { cfStage.setPointerCapture(e.pointerId); } catch (err) {}
        }
      });

      cfStage.addEventListener('pointermove', function (e) {
        if (pointer === null || e.pointerId !== pointer) return;
        drag = e.clientX - startX;
        if (Math.abs(drag) > moved) moved = Math.abs(drag);
        render(drag);
      });

      function endDrag(e) {
        if (pointer === null || (e && e.pointerId !== pointer)) return;
        pointer = null;
        cf.classList.remove('is-dragging');
        var step = drag < -cardWidth() * 0.16 ? 1 : (drag > cardWidth() * 0.16 ? -1 : 0);
        drag = 0;
        if (step) go(index + step); else render(0);
        setTimeout(function () { moved = 0; }, 80);
      }
      cfStage.addEventListener('pointerup', endDrag);
      cfStage.addEventListener('pointercancel', endDrag);
      cfStage.addEventListener('dragstart', function (e) { e.preventDefault(); });

      window.addEventListener('resize', function () { render(0); });
    }

    render(0);
  }

  /* ---- hero collage: a slow parallax as the page scrolls away ---- */
  var collage = document.querySelector('.collage');
  var hero = document.querySelector('.hero');
  if (collage && hero && !reduced && window.matchMedia('(min-width:761px)').matches) {
    var pTicking = false;
    var drift = function () {
      var y = window.scrollY || window.pageYOffset || 0;
      var span = hero.offsetHeight || 700;
      if (y <= span + 200) {
        collage.style.translate = '0 ' + (-(Math.min(y, span) * 0.055)).toFixed(1) + 'px';
      }
      pTicking = false;
    };
    window.addEventListener('scroll', function () {
      if (pTicking) return;
      pTicking = true;
      window.requestAnimationFrame(drift);
    }, { passive: true });
    drift();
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

  /* ---- brides: spatial depth gallery ---- */
  var bg = document.querySelector('[data-brides-gallery]');
  if (bg) {
    var bgCards = Array.prototype.slice.call(bg.querySelectorAll('.bg-card'));
    var bgDots = Array.prototype.slice.call(bg.querySelectorAll('.bg-dot'));
    var bgPrev = bg.querySelector('.bg-prev');
    var bgNext = bg.querySelector('.bg-next');
    var bgStage = bg.querySelector('.bg-stage');
    var bgTotal = bgCards.length;
    var bgIndex = 0;
    /* distance -> depth layer: how far out, how small, how soft */
    var LAYER = [
      { x: 0,  y: 0,  s: 1,    r: 0,   b: 0,   o: 1,   z: 14 },
      { x: 42, y: -5, s: .74,  r: -3,  b: 2.5, o: .92, z: 9 },
      { x: 72, y: 9,  s: .55,  r: -6,  b: 5,   o: .55, z: 6 },
      { x: 95, y: -12, s: .40, r: -8,  b: 7.5, o: .28, z: 3 }
    ];

    function bgPaint() {
      var w = bgStage ? bgStage.offsetWidth : 1200;
      var h = bgStage ? bgStage.offsetHeight : 640;
      var small = window.innerWidth <= 760;
      bgCards.forEach(function (card, i) {
        var d = i - bgIndex;
        if (d > bgTotal / 2) d -= bgTotal;
        if (d < -bgTotal / 2) d += bgTotal;
        var ad = Math.min(Math.abs(d), 3);
        var L = LAYER[ad];
        var sign = d < 0 ? -1 : 1;
        var px = (w * (small ? L.x * 0.62 : L.x) / 100) * sign;
        var py = h * L.y / 100;
        card.style.transform = 'translate(-50%,-50%) translate(' + px.toFixed(0) + 'px,' + py.toFixed(0) + 'px) ' +
          'scale(' + L.s + ') rotate(' + (L.r * sign) + 'deg)';
        card.style.filter = reduced ? 'none' : 'blur(' + L.b + 'px) brightness(' + (1 - 0.10 * ad).toFixed(2) + ')';
        card.style.opacity = L.o;
        card.style.zIndex = String(L.z);
        card.classList.toggle('is-active', d === 0);
        card.setAttribute('aria-hidden', d === 0 ? 'false' : 'true');
      });
      bgDots.forEach(function (dot, i) {
        dot.classList.toggle('is-on', i === bgIndex);
        dot.setAttribute('aria-selected', i === bgIndex ? 'true' : 'false');
      });
    }

    function bgGo(next) {
      bgIndex = (next + bgTotal) % bgTotal;
      bgPaint();
    }

    if (bgPrev) bgPrev.addEventListener('click', function () { bgGo(bgIndex - 1); });
    if (bgNext) bgNext.addEventListener('click', function () { bgGo(bgIndex + 1); });
    bgDots.forEach(function (dot) {
      dot.addEventListener('click', function () {
        var i = parseInt(dot.getAttribute('data-i'), 10);
        if (!isNaN(i)) bgGo(i);
      });
    });
    bgCards.forEach(function (card, i) {
      card.addEventListener('click', function () { if (i !== bgIndex) bgGo(i); });
    });

    if (bgStage) {
      var bsx = 0, bsy = 0, bsw = false;
      bgStage.addEventListener('pointerdown', function (e) { if (e.button) return; bsx = e.clientX; bsy = e.clientY; bsw = true; });
      bgStage.addEventListener('pointerup', function (e) {
        if (!bsw) return; bsw = false;
        var dx = e.clientX - bsx, dy = e.clientY - bsy;
        if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy)) bgGo(bgIndex + (dx < 0 ? 1 : -1));
      });
      bgStage.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') { e.preventDefault(); bgGo(bgIndex - 1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); bgGo(bgIndex + 1); }
      });
    }

    /* a slow depth drift as the section travels through the viewport */
    if (!reduced) {
      var bgTicking = false;
      var bgDrift = function () {
        var r = bg.getBoundingClientRect();
        var vh = window.innerHeight || 800;
        if (r.bottom > -200 && r.top < vh + 200) {
          var p = (r.top + r.height / 2 - vh / 2) / vh;
          p = Math.max(-1, Math.min(1, p));
          bgCards.forEach(function (card, i) {
            var ad = Math.min(Math.abs(i - bgIndex), 3);
            var extra = p * (14 + ad * 10);
            card.style.marginTop = extra.toFixed(1) + 'px';
          });
        }
        bgTicking = false;
      };
      window.addEventListener('scroll', function () {
        if (bgTicking) return;
        bgTicking = true;
        window.requestAnimationFrame(bgDrift);
      }, { passive: true });
      bgDrift();
    }

    window.addEventListener('resize', bgPaint);
    bgPaint();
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
