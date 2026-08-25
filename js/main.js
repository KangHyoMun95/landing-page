/* =========================================================
   ToolBox Studio — main.js
   Điều hướng, hiệu ứng cuộn, form liên hệ và khởi tạo mini game.
   ========================================================= */
(function () {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------
     1. Nhận diện thiết bị cảm ứng (để hiện d-pad của mini game)
     --------------------------------------------------------- */
  function detectTouch() {
    const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    if (isTouch) document.body.classList.add('is-touch');
  }

  /* ---------------------------------------------------------
     2. Header: đổi nền khi cuộn
     --------------------------------------------------------- */
  function initHeader() {
    const header = document.getElementById('header');
    if (!header) return;

    let ticking = false;
    function update() {
      header.classList.toggle('is-scrolled', window.scrollY > 12);
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }, { passive: true });
    update();
  }

  /* ---------------------------------------------------------
     3. Menu mobile
     --------------------------------------------------------- */
  function initNav() {
    const toggle = document.getElementById('navToggle');
    const nav = document.getElementById('primaryNav');
    if (!toggle || !nav) return;

    function close() {
      nav.classList.remove('is-open');
      toggle.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Mở menu');
    }

    toggle.addEventListener('click', function () {
      const willOpen = !nav.classList.contains('is-open');
      nav.classList.toggle('is-open', willOpen);
      toggle.classList.toggle('is-open', willOpen);
      toggle.setAttribute('aria-expanded', String(willOpen));
      toggle.setAttribute('aria-label', willOpen ? 'Đóng menu' : 'Mở menu');
    });

    // Đóng menu sau khi chọn một mục
    nav.addEventListener('click', function (event) {
      if (event.target.closest('.nav__link')) close();
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') close();
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 768) close();
    });
  }

  /* ---------------------------------------------------------
     4. Đánh dấu mục đang xem trên thanh điều hướng
     --------------------------------------------------------- */
  function initScrollSpy() {
    const links = Array.prototype.slice.call(document.querySelectorAll('.nav__link'));
    if (!links.length || !('IntersectionObserver' in window)) return;

    const map = new Map();
    links.forEach(function (link) {
      const id = link.getAttribute('href');
      if (!id || id.charAt(0) !== '#') return;
      const section = document.querySelector(id);
      if (section) map.set(section, link);
    });

    const observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        links.forEach(function (l) { l.classList.remove('is-active'); });
        const active = map.get(entry.target);
        if (active) active.classList.add('is-active');
      });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });

    map.forEach(function (link, section) { observer.observe(section); });
  }

  /* ---------------------------------------------------------
     5. Hiệu ứng xuất hiện khi cuộn tới
     --------------------------------------------------------- */
  function initReveal() {
    const items = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
    if (!items.length) return;

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }

    const observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry, index) {
        if (!entry.isIntersecting) return;
        // Lệch nhẹ thời điểm để các phần tử cùng hàng hiện lần lượt
        const delay = Math.min(index, 5) * 70;
        window.setTimeout(function () {
          entry.target.classList.add('is-visible');
        }, delay);
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    items.forEach(function (el) { observer.observe(el); });
  }

  /* ---------------------------------------------------------
     6. Đếm số ở phần thống kê của hero
     --------------------------------------------------------- */
  function initCounters() {
    const nodes = Array.prototype.slice.call(document.querySelectorAll('[data-count-to]'));
    if (!nodes.length) return;

    nodes.forEach(function (node) {
      const target = parseInt(node.getAttribute('data-count-to'), 10);
      const suffix = node.textContent.indexOf('+') !== -1 ? '+' : '';
      if (!Number.isFinite(target)) return;

      if (prefersReducedMotion) {
        node.textContent = target + suffix;
        return;
      }

      const duration = 1100;
      let startTime = 0;

      function tick(now) {
        if (!startTime) startTime = now;
        const progress = Math.min((now - startTime) / duration, 1);
        // easeOutCubic cho cảm giác dừng mượt
        const eased = 1 - Math.pow(1 - progress, 3);
        node.textContent = Math.round(target * eased) + suffix;
        if (progress < 1) window.requestAnimationFrame(tick);
      }

      if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            observer.unobserve(entry.target);
            window.requestAnimationFrame(tick);
          });
        }, { threshold: 0.5 });
        observer.observe(node);
      } else {
        window.requestAnimationFrame(tick);
      }
    });
  }

  /* ---------------------------------------------------------
     7. Form liên hệ — kiểm tra dữ liệu bằng JS thuần
     --------------------------------------------------------- */
  function initForm() {
    const form = document.getElementById('contactForm');
    if (!form) return;

    const status = document.getElementById('formStatus');
    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

    const rules = {
      name: function (value) {
        if (!value) return 'Vui lòng nhập họ và tên.';
        if (value.length < 2) return 'Tên quá ngắn.';
        return '';
      },
      email: function (value) {
        if (!value) return 'Vui lòng nhập email.';
        if (!EMAIL_RE.test(value)) return 'Email chưa đúng định dạng.';
        return '';
      },
      type: function (value) {
        if (!value) return 'Vui lòng chọn loại dự án.';
        return '';
      },
      message: function (value) {
        if (!value) return 'Vui lòng mô tả ngắn về dự án.';
        if (value.length < 10) return 'Hãy mô tả chi tiết hơn một chút (tối thiểu 10 ký tự).';
        return '';
      }
    };

    function validateField(field) {
      const rule = rules[field.name];
      if (!rule) return true;

      const message = rule(field.value.trim());
      const wrapper = field.closest('.field');
      const errorEl = document.getElementById(field.id + '-error');

      if (wrapper) wrapper.classList.toggle('has-error', Boolean(message));
      if (errorEl) errorEl.textContent = message;
      field.setAttribute('aria-invalid', message ? 'true' : 'false');

      return !message;
    }

    const fields = Array.prototype.slice.call(form.querySelectorAll('[name]'));

    fields.forEach(function (field) {
      field.addEventListener('blur', function () { validateField(field); });
      field.addEventListener('input', function () {
        const wrapper = field.closest('.field');
        if (wrapper && wrapper.classList.contains('has-error')) validateField(field);
      });
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (status) status.textContent = '';

      let firstInvalid = null;
      fields.forEach(function (field) {
        const ok = validateField(field);
        if (!ok && !firstInvalid) firstInvalid = field;
      });

      if (firstInvalid) {
        firstInvalid.focus();
        if (status) status.textContent = 'Vui lòng kiểm tra lại các mục còn thiếu.';
        return;
      }

      // Chưa có backend: chỉ mô phỏng phản hồi để hoàn tất luồng người dùng
      const name = form.elements.name.value.trim();
      if (status) {
        status.textContent = 'Cảm ơn ' + name + '! Chúng tôi sẽ phản hồi trong 24 giờ làm việc.';
      }
      form.reset();
      fields.forEach(function (field) {
        const wrapper = field.closest('.field');
        if (wrapper) wrapper.classList.remove('has-error');
        const errorEl = document.getElementById(field.id + '-error');
        if (errorEl) errorEl.textContent = '';
      });
    });
  }

  /* ---------------------------------------------------------
     8. Năm hiện tại ở chân trang
     --------------------------------------------------------- */
  function initYear() {
    const el = document.getElementById('year');
    if (el) el.textContent = String(new Date().getFullYear());
  }

  /* ---------------------------------------------------------
     9. Mini game rắn săn mồi
     --------------------------------------------------------- */
  function initGame() {
    const canvas = document.getElementById('snakeCanvas');
    if (!canvas || !window.SnakeGame) return;

    window.SnakeGame.init({
      canvas: canvas,
      section: document.getElementById('game'),
      overlay: document.getElementById('gameOverlay'),
      title: document.getElementById('overlayTitle'),
      text: document.getElementById('overlayText'),
      hint: document.getElementById('overlayHint'),
      actionBtn: document.getElementById('primaryActionBtn'),
      pauseBtn: document.getElementById('pauseBtn'),
      score: document.getElementById('scoreValue'),
      best: document.getElementById('bestValue'),
      level: document.getElementById('levelValue'),
      dpad: document.getElementById('dpad')
    });
  }

  /* ---------------------------------------------------------
     Khởi chạy
     --------------------------------------------------------- */
  function boot() {
    detectTouch();
    initHeader();
    initNav();
    initScrollSpy();
    initReveal();
    initCounters();
    initForm();
    initYear();
    initGame();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
}());
