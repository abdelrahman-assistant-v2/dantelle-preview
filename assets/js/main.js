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

  /* ---- brides: scroll-driven vertical helix ---- */
  var bg = document.querySelector('[data-brides-gallery]');
  if (bg) {
    var bgCards = Array.prototype.slice.call(bg.querySelectorAll('.bg-card'));
    for (var bgClonePass = 0; bgClonePass < 2; bgClonePass++) {
      bgCards.slice(0, 6).forEach(function (card) {
        var cl = card.cloneNode(true);
        cl.classList.add('bg-clone');
        card.parentNode.appendChild(cl);
      });
    }
    bgCards = Array.prototype.slice.call(bg.querySelectorAll('.bg-card'));
    var bgDots = Array.prototype.slice.call(bg.querySelectorAll('.bg-dot'));
    var bgPrev = bg.querySelector('.bg-prev');
    var bgNext = bg.querySelector('.bg-next');
    var bgNav = bg.querySelector('.bg-nav');
    var bgCardsEl = bg.querySelector('.bg-cards');
    var bgCaption = bg.querySelector('.bg-caption');
    var bgCapNum = bg.querySelector('[data-bg-num]');
    var bgCapTxt = bg.querySelector('[data-bg-cap]');
    var bgGlow = bg.querySelector('.bg-glow');
    var bgTotal = bgCards.length;
    var STEP = 360 / bgTotal;
    var manual = 0, manualTarget = 0, progress = 0, frontIndex = 0;

    function bgProgress() {
      var r = bg.getBoundingClientRect();
      var vh = window.innerHeight;
      var span = Math.max(1, r.height - vh);
      return Math.max(0, Math.min(1, (-r.top) / span));
    }

    function bgPaint() {
      var small = window.innerWidth <= 760;
      var vh = window.innerHeight || 800;
      var r = bg.getBoundingClientRect();
      var anchor = (vh - (small ? 108 : 128)) * 0.5 - r.top;
      var cw = bgCards[0].offsetWidth || (small ? 200 : 280);
      var ch = bgCards[0].offsetHeight || (small ? 300 : 400);
      var Rx = cw * (small ? 0.86 : 0.92);
      var Ry = ch * (small ? 0.60 : 0.58);
      if (bgCardsEl) bgCardsEl.style.perspectiveOrigin = '50% ' + anchor.toFixed(0) + 'px';
      var spin = reduced ? manual : progress * 9 + manual;
      var bestAbs = 99;

      bgCards.forEach(function (card, i) {
        var raw = i + spin;
        var s = ((raw % bgTotal) + bgTotal) % bgTotal;
        var rel = s > bgTotal / 2 ? s - bgTotal : s;
        var th = rel * 26;
        var rad = th * Math.PI / 180;
        var c = Math.cos(rad);
        var ramp = Math.min(1, Math.max(0, (Math.abs(rel) - 0.30) / 3.6));
        var x = Rx * Math.sin(rad) * ramp;
        var y = Ry * c * ramp;
        var sc = (1 - 0.42 * ramp) * (0.58 + 0.42 * (c + 1) / 2);
        var op = 1 - 0.72 * ramp;
        var bl = ramp * (small ? 4.2 : 5.0);
        if (reduced) {
          sc = 1; op = i === 0 ? 1 : 0; bl = 0; x = 0; y = 0; ramp = 0;
        }
        card.style.transform = 'translate(-50%,-50%) translate3d(' + x.toFixed(1) + 'px,' + (anchor + y).toFixed(1) + 'px,0) ' +
          'rotate(' + (th * 0.55).toFixed(1) + 'deg) scale(' + sc.toFixed(3) + ')';
        card.style.opacity = op.toFixed(2);
        card.style.filter = bl > 0.05 ? 'blur(' + bl.toFixed(2) + 'px)' : 'none';
        card.style.zIndex = String(1000 + Math.round((1 - ramp) * 300 + c * 40));
        card.style.visibility = Math.abs(rel) > 4.6 ? 'hidden' : 'visible';
        card.style.willChange = Math.abs(rel) < 3 ? 'transform, opacity, filter' : 'auto';
        var img = card.querySelector('img');
        if (img && !img.getAttribute('src') && img.getAttribute('data-src') && Math.abs(rel) < 4) {
          img.setAttribute('src', img.getAttribute('data-src'));
          img.addEventListener('load', function () { bgPaint(); }, { once: true });
        }
        if (Math.abs(rel) < bestAbs) { bestAbs = Math.abs(rel); frontIndex = i; }
      });

      bgCards.forEach(function (card, i) {
        card.classList.toggle('is-front', i === frontIndex);
        card.setAttribute('aria-hidden', i === frontIndex ? 'false' : 'true');
      });
      bgDots.forEach(function (dot, i) {
        dot.classList.toggle('is-on', i === frontIndex % bgDots.length);
        dot.setAttribute('aria-selected', i === frontIndex % bgDots.length ? 'true' : 'false');
      });
      if (bgNav) bgNav.style.transform = 'translateY(' + (vh - r.top - (small ? 54 : 66)).toFixed(1) + 'px)';
      if (bgCaption) {
        bgCaption.style.transform = 'translateX(-50%) translateY(' + (vh - r.top - (small ? 104 : 118)).toFixed(1) + 'px)';
        var fcard = bgCards[frontIndex];
        var fn = fcard && fcard.querySelector('.bg-num');
        var fc = fcard && fcard.querySelector('.bg-cap');
        if (bgCapNum && fn) bgCapNum.textContent = fn.textContent;
        if (bgCapTxt && fc) bgCapTxt.textContent = fc.textContent;
      }
      if (bgGlow) bgGlow.style.transform = 'translate(-50%,-50%) translateY(' + anchor.toFixed(1) + 'px)';
    }

    function bgTick() {
      if (Math.abs(manualTarget - manual) > 0.01) {
        manual += (manualTarget - manual) * 0.16;
        bgPaint();
        requestAnimationFrame(bgTick);
      } else if (manual !== manualTarget) {
        manual = manualTarget;
        bgPaint();
      }
    }
    function bgStep(dir) {
      manualTarget += dir;
      requestAnimationFrame(bgTick);
    }
    function bgAlignTo(i) {
      var current = progress * 9 + manualTarget;
      var want = Math.round(current) + i - ((Math.round(current) % bgTotal) + bgTotal) % bgTotal;
      var diff = want - current;
      manualTarget += diff;
      requestAnimationFrame(bgTick);
    }

    if (bgPrev) bgPrev.addEventListener('click', function () { bgStep(-1); });
    if (bgNext) bgNext.addEventListener('click', function () { bgStep(1); });
    bgDots.forEach(function (dot, i) {
      dot.addEventListener('click', function () { bgAlignTo(i); });
    });

    var bsw = false, bsy = 0;
    bg.addEventListener('pointerdown', function (e) { if (e.button) return; bsy = e.clientY; bsw = true; });
    bg.addEventListener('pointerup', function (e) {
      if (!bsw) return; bsw = false;
      var dy = e.clientY - bsy;
      if (Math.abs(dy) > 44) { manualTarget += dy < 0 ? 1 : -1; requestAnimationFrame(bgTick); }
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
