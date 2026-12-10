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

  /* ---- brides: scroll-driven cylindrical carousel ---- */
  var bg = document.querySelector('[data-brides-gallery]');
  if (bg) {
    var bgCards = Array.prototype.slice.call(bg.querySelectorAll('.bg-card'));
    bgCards.slice().forEach(function (card) {
      var cl = card.cloneNode(true);
      cl.classList.add('bg-clone');
      card.parentNode.appendChild(cl);
    });
    bgCards = Array.prototype.slice.call(bg.querySelectorAll('.bg-card'));
    var bgDots = Array.prototype.slice.call(bg.querySelectorAll('.bg-dot'));
    var bgPrev = bg.querySelector('.bg-prev');
    var bgNext = bg.querySelector('.bg-next');
    var bgTotal = bgCards.length;
    var STEP = 360 / bgTotal;
    var manual = 0, manualTarget = 0, progress = 0, frontIndex = 0;

    function bgProgress() {
      var r = bg.getBoundingClientRect();
      var vh = window.innerHeight;
      return Math.max(0, Math.min(1, (vh - r.top) / (vh + r.height)));
    }

    function bgPaint() {
      var w = bg.offsetWidth || 1200;
      var h = window.innerHeight || 800;
      var small = window.innerWidth <= 760;
      var Rx = w * (small ? 0.31 : 0.27);
      var Rz = small ? 90 : 150;
      var base = reduced ? manual : progress * 900 + manual;
      var best = -2, bestI = 0;

      bgCards.forEach(function (card, i) {
        var a = ((base + i * STEP) % 360 + 540) % 360 - 180;   /* -180..180 from the front */
        var u = Math.abs(a) / 60;                              /* 0 front, 1 next, 2 behind it */
        var sgn = a < 0 ? -1 : 1;
        var sc, z, ry, op, bl;
        if (u <= 1) { sc = 1.00 - 0.14 * u; z = -180 * u; ry = 38 * u; op = 1.00 - 0.10 * u; bl = 1.2 * u; }
        else if (u <= 2) { sc = 0.86 - 0.16 * (u - 1); z = -180 - 160 * (u - 1); ry = 38 + 17 * (u - 1); op = 0.90 - 0.25 * (u - 1); bl = 1.2 + 1.2 * (u - 1); }
        else { sc = 0.70 - 0.10 * (u - 2); z = -340 - 130 * (u - 2); ry = 55 + 10 * (u - 2); op = 0.65 - 0.25 * (u - 2); bl = 2.4 + 1.1 * (u - 2); }
        if (u > 3) op = Math.max(0, 0.40 - 0.40 * (u - 3));
        if (u > 3.6) op = 0;
        var cw = bgCards[0].offsetWidth || (small ? 210 : 290);
        var x = sgn * cw * 0.56 * u;
        var y = -(small ? 14 : 22) * Math.pow(u, 1.35);
        if (reduced) { sc = 1; z = 0; ry = 0; op = i === 0 ? 1 : 0; bl = 0; x = 0; y = 0; }
        var blur = reduced ? 0 : bl;
        card.style.transform = 'translate(-50%,-50%) translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,' + z.toFixed(1) + 'px) ' +
          'rotateY(' + (-sgn * ry).toFixed(1) + 'deg) scale(' + sc.toFixed(3) + ')';
        var im0 = card.querySelector('img');
        if (im0 && (!im0.getAttribute('src') || !(im0.complete && im0.naturalWidth))) op = 0;
        card.style.opacity = op.toFixed(2);
        card.style.filter = blur ? 'blur(' + blur.toFixed(2) + 'px)' : 'none';
        card.style.zIndex = String(1000 - Math.round(u * 120));
        card.style.willChange = u < 1.2 ? 'transform, opacity, filter' : 'auto';
        var depth = -u;
        if (depth > best) { best = depth; bestI = i; }
        /* load only cards that are near the front */
        var img = card.querySelector('img');
        if (img && !img.getAttribute('src') && img.getAttribute('data-src') && depth > -0.35) {
          img.setAttribute('src', img.getAttribute('data-src'));
          img.addEventListener('load', function () { bgPaint(); }, { once: true });
        }
      });
      frontIndex = bestI;
      bgCards.forEach(function (card, i) {
        card.classList.toggle('is-front', i === frontIndex);
        card.setAttribute('aria-hidden', i === frontIndex ? 'false' : 'true');
      });
      bgDots.forEach(function (dot, i) {
        dot.classList.toggle('is-on', i === frontIndex % bgDots.length);
        dot.setAttribute('aria-selected', i === frontIndex % bgDots.length ? 'true' : 'false');
      });
    }

    function bgTick() {
      if (Math.abs(manualTarget - manual) > 0.1) {
        manual += (manualTarget - manual) * 0.14;
        bgPaint();
        requestAnimationFrame(bgTick);
      } else if (manual !== manualTarget) {
        manual = manualTarget;
        bgPaint();
      }
    }
    function bgStep(dir) {
      manualTarget += dir * STEP;
      requestAnimationFrame(bgTick);
    }
    function bgAlignTo(i) {
      var current = progress * 900 + manualTarget;
      var want = -i * STEP;
      var diff = ((want - current) % 360 + 540) % 360 - 180;
      manualTarget += diff;
      requestAnimationFrame(bgTick);
    }

    if (bgPrev) bgPrev.addEventListener('click', function () { bgStep(-1); });
    if (bgNext) bgNext.addEventListener('click', function () { bgStep(1); });
    bgDots.forEach(function (dot, i) {
      dot.addEventListener('click', function () { bgAlignTo(i); });
    });

    var bsw = false, bsx = 0;
    bg.addEventListener('pointerdown', function (e) { if (e.button) return; bsx = e.clientX; bsw = true; });
    bg.addEventListener('pointerup', function (e) {
      if (!bsw) return; bsw = false;
      var dx = e.clientX - bsx;
      if (Math.abs(dx) > 44) { manualTarget += dx < 0 ? STEP : -STEP; requestAnimationFrame(bgTick); }
    });

    var bgTicking = false;
    function bgOnScroll() {
      progress = bgProgress();
      bgPaint();
      bgTicking = false;
    }
    window.addEventListener('scroll', function () {
      if (bgTicking) return;
      bgTicking = true;
      requestAnimationFrame(bgOnScroll);
    }, { passive: true });
    window.addEventListener('resize', function () { progress = bgProgress(); bgPaint(); });

    progress = bgProgress();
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
