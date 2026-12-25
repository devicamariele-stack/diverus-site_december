(function () {
  'use strict';

  // ─── CONFIG ───
  var SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbzGmh2Aiyu4nnxz7KBP9C3mwKvC_NT1W_OxoebtXpwcvHiIfXFu7umeHxt5saO-HW3--g/exec';
  var MIN_INTERVAL_MS = 30000;

  // ─── NAV SCROLL ───
  var nav = document.getElementById('nav');
  var ticking = false;
  window.addEventListener('scroll', function () {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(function () {
        nav.classList.toggle('scrolled', window.scrollY > 60);
        ticking = false;
      });
    }
  });

  // ─── MOBILE NAV ───
  var toggle = document.getElementById('navToggle');
  var links = document.getElementById('navLinks');
  if (toggle && links) {
    toggle.addEventListener('click', function () {
      toggle.classList.toggle('active');
      links.classList.toggle('active');
    });
    links.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        toggle.classList.remove('active');
        links.classList.remove('active');
      });
    });
  }

  // ─── SCROLL REVEAL + COUNTER ───
  if ('IntersectionObserver' in window) {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) entry.target.classList.add('visible');
      });
    }, { threshold: 0.15 });
    document.querySelectorAll('.reveal, .reveal-left, .reveal-right, .reveal-stagger')
      .forEach(function (el) { revealObserver.observe(el); });

    var countObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          var el = entry.target;
          var target = parseInt(el.dataset.count, 10);
          var suffix = el.dataset.suffix || '';
          if (!el.dataset.done) {
            el.dataset.done = 'true';
            animateCounter(el, target, suffix);
          }
        }
      });
    }, { threshold: 0.5 });
    function animateCounter(el, target, suffix) {
      var duration = 1800, steps = 60, increment = target / steps, current = 0;
      var timer = setInterval(function () {
        current += increment;
        if (current >= target) { el.textContent = target + suffix; clearInterval(timer); }
        else { el.textContent = Math.round(current) + suffix; }
      }, duration / steps);
    }
    document.querySelectorAll('[data-count]').forEach(function (el) { countObserver.observe(el); });
  } else {
    document.querySelectorAll('.reveal, .reveal-left, .reveal-right, .reveal-stagger').forEach(function (el) { el.classList.add('visible'); });
  }

  // ─── CAROUSEL ───
  (function () {
    var track = document.querySelector('.carousel-track');
    if (!track) return;
    var origSlides = Array.prototype.slice.call(track.children);
    var prevBtn = document.querySelector('.carousel-btn.prev');
    var nextBtn = document.querySelector('.carousel-btn.next');
    var dotsWrap = document.querySelector('.carousel-dots');
    if (!origSlides.length) return;

    var perView = window.innerWidth <= 768 ? 1 : window.innerWidth <= 1024 ? 2 : 3;
    var total = origSlides.length;
    var idx = 0;

    origSlides.forEach(function (s) { track.appendChild(s.cloneNode(true)); });
    origSlides.forEach(function (s) { track.insertBefore(s.cloneNode(true), track.firstChild); });

    var offset = total;

    function slideW() {
      var s = track.querySelector('.carousel-slide');
      return s ? s.offsetWidth + 16 : 0;
    }
    function setPosition(withTransition) {
      track.style.transition = withTransition ? 'transform .5s cubic-bezier(.4,0,.2,1)' : 'none';
      track.style.transform = 'translateX(-' + ((idx + offset) * slideW()) + 'px)';
    }
    function goTo(i, anim) {
      idx = i;
      if (idx < 0) idx = total - 1;
      if (idx >= total) idx = 0;
      setPosition(anim !== false);
    }
    setPosition(false);

    function goNext() {
      idx++;
      setPosition(true);
      if (idx >= total) {
        track.addEventListener('transitionend', function handler() {
          idx = idx - total; setPosition(false);
          track.removeEventListener('transitionend', handler);
        });
      }
    }
    function goPrev() {
      idx--;
      setPosition(true);
      if (idx < 0) {
        track.addEventListener('transitionend', function handler() {
          idx = idx + total; setPosition(false);
          track.removeEventListener('transitionend', handler);
        });
      }
    }
    if (prevBtn) prevBtn.addEventListener('click', function () { goPrev(); updateDots(); });
    if (nextBtn) nextBtn.addEventListener('click', function () { goNext(); updateDots(); });

    if (dotsWrap) {
      for (var i = 0; i < total; i++) {
        var d = document.createElement('button');
        d.className = 'carousel-dot' + (i === 0 ? ' active' : '');
        d.setAttribute('aria-label', 'Slide ' + (i + 1));
        (function (n) {
          d.addEventListener('click', function () { goTo(n, true); updateDots(); });
        })(i);
        dotsWrap.appendChild(d);
      }
    }
    function updateDots() {
      if (!dotsWrap) return;
      var dots = dotsWrap.querySelectorAll('.carousel-dot');
      dots.forEach(function (dot, n) { dot.classList.toggle('active', n === ((idx % total) + total) % total); });
    }

    var startX, dragging = false, dragOff = 0;
    track.addEventListener('mousedown', function (e) { startX = e.clientX; dragging = true; track.style.transition = 'none'; track.classList.add('dragging'); });
    track.addEventListener('mousemove', function (e) { if (!dragging) return; dragOff = e.clientX - startX; track.style.transform = 'translateX(-' + ((idx + offset) * slideW() - dragOff) + 'px)'; });
    track.addEventListener('mouseup', finishDrag);
    track.addEventListener('mouseleave', function () { if (dragging) finishDrag(); });
    track.addEventListener('touchstart', function (e) { startX = e.touches[0].clientX; dragging = true; track.style.transition = 'none'; track.classList.add('dragging'); }, { passive: true });
    track.addEventListener('touchmove', function (e) { if (!dragging) return; dragOff = e.touches[0].clientX - startX; track.style.transform = 'translateX(-' + ((idx + offset) * slideW() - dragOff) + 'px)'; }, { passive: true });
    track.addEventListener('touchend', finishDrag);

    function finishDrag() {
      track.classList.remove('dragging');
      dragging = false;
      if (Math.abs(dragOff) > 60) { dragOff < 0 ? goNext() : goPrev(); updateDots(); }
      else { setPosition(true); }
      dragOff = 0;
    }

    var autoTimer = setInterval(function () { goNext(); updateDots(); }, 4000);
    track.addEventListener('mouseenter', function () { clearInterval(autoTimer); });
    track.addEventListener('mouseleave', function () { autoTimer = setInterval(function () { goNext(); updateDots(); }, 4000); });

    window.addEventListener('resize', function () {
      perView = window.innerWidth <= 768 ? 1 : window.innerWidth <= 1024 ? 2 : 3;
      setPosition(false);
    });
  })();

  // ─── FORM ───
  var form = document.getElementById('contactForm');
  if (!form) return;
  var submitBtn = document.getElementById('formSubmit');
  var statusEl = document.getElementById('formStatus');
  var modal = document.getElementById('successModal');
  var modalClose = document.getElementById('modalClose');
  var lastFocused = null;

  var reName = /^[А-Яа-яЁёA-Za-z][А-Яа-яЁёA-Za-z \-]{1,49}$/;
  var reEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function phoneDigits(v) { return String(v || '').replace(/[^0-9]/g, ''); }
  function showError(id, msg) {
    var el = document.getElementById(id);
    if (el) { el.textContent = msg; el.classList.add('visible'); var g = el.closest('.form-group'); if (g) g.classList.add('error'); }
  }
  function clearAllErrors() {
    document.querySelectorAll('.validation-msg').forEach(function (el) {
      el.classList.remove('visible');
      var g = el.closest('.form-group'); if (g) g.classList.remove('error');
    });
  }
  function setStatus(text, kind) {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.classList.remove('error', 'ok');
    if (kind) statusEl.classList.add(kind);
  }
  function rateLimited() {
    var k = 'rl_' + (phoneDigits(document.getElementById('formPhone').value).slice(0, 11) || 'anon');
    var t = sessionStorage.getItem(k);
    return t && (Date.now() - Number(t)) < MIN_INTERVAL_MS;
  }
  function setRateLimit() {
    sessionStorage.setItem('rl_' + (phoneDigits(document.getElementById('formPhone').value).slice(0, 11) || 'anon'), String(Date.now()));
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (submitBtn.disabled) return;
    clearAllErrors();
    setStatus('');

    var honey = form.querySelector('[name="company"]').value;
    if (honey) { form.reset(); return; }

    var name = document.getElementById('formName').value.trim();
    var email = document.getElementById('formEmail').value.trim();
    var phone = document.getElementById('formPhone').value.trim();
    var message = document.getElementById('formMessage').value.trim();
    var consent = document.getElementById('formConsent').checked;

    var valid = true;
    if (!reName.test(name)) { showError('nameError', 'Имя: 2–50 символов, только буквы'); valid = false; }
    if (email && (!reEmail.test(email) || email.length > 100)) { showError('emailError', 'Email: некорректный формат'); valid = false; }
    var d = phoneDigits(phone);
    if (!(d.length === 11 && (d.charAt(0) === '7' || d.charAt(0) === '8'))) { showError('phoneError', 'Телефон: 11 цифр, начиная с +7 или 8'); valid = false; }
    if (message.length > 1000) { showError('messageError', 'Сообщение: максимум 1000 символов'); valid = false; }
    if (!consent) { showError('consentError', 'Необходимо согласие на обработку данных'); valid = false; }
    if (!valid) return;
    if (rateLimited()) { showError('consentError', 'Слишком часто. Попробуйте через минуту.'); return; }

    submitBtn.classList.add('loading');
    submitBtn.disabled = true;

    var payload = JSON.stringify({
      name: name, phone: phone, email: email, message: message, consent: true
    });

    fetch(SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: payload,
      mode: 'no-cors'
    }).then(function () {
      setRateLimit();
      form.reset();
      clearAllErrors();
      setStatus('Заявка отправлена', 'ok');
      openModal();
    }).catch(function () {
      setStatus('Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.', 'error');
    }).finally(function () {
      submitBtn.classList.remove('loading');
      submitBtn.disabled = false;
    });
  });

  // ─── MODAL ───
  function focusables() {
    return modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
  }
  function openModal() {
    lastFocused = document.activeElement;
    modal.hidden = false;
    modal.classList.add('active');
    var c = modal.querySelector('.modal-box');
    if (c) c.focus();
  }
  function closeModal() {
    modal.classList.remove('active');
    modal.hidden = true;
    if (lastFocused) lastFocused.focus();
  }
  if (modalClose) modalClose.addEventListener('click', closeModal);
  if (modal) {
    modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
    modal.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var f = focusables();
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modal && !modal.hidden) closeModal();
  });

  // ─── SMOOTH ANCHOR ───
  document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
    anchor.addEventListener('click', function (e) {
      var target = document.querySelector(this.getAttribute('href'));
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });
})();