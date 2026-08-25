/* =========================================================
   ToolBox Studio — snake.js
   Mini game rắn săn mồi, viết bằng Canvas 2D API thuần.
   Đóng gói trong IIFE, chỉ lộ ra window.SnakeGame.
   ========================================================= */
(function (global) {
  'use strict';

  /* ---------- Hằng số ---------- */
  const COLS = 22;               // số ô theo chiều ngang
  const ROWS = 22;               // số ô theo chiều dọc
  const BASE_STEP_MS = 160;      // thời gian mỗi bước ở cấp 1
  const MIN_STEP_MS = 70;        // tốc độ nhanh nhất
  const SPEED_UP_PER_LEVEL = 9;  // mỗi cấp giảm bao nhiêu ms
  const POINTS_PER_LEVEL = 5;    // bao nhiêu điểm thì lên 1 cấp
  const STORAGE_KEY = 'toolbox.snake.best';
  const SWIPE_THRESHOLD = 24;    // px tối thiểu để tính là một cú vuốt

  const DIRECTIONS = {
    up:    { x: 0,  y: -1 },
    down:  { x: 0,  y: 1  },
    left:  { x: -1, y: 0  },
    right: { x: 1,  y: 0  }
  };

  const KEY_MAP = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    w: 'up', a: 'left', s: 'down', d: 'right'
  };

  /* ---------- Tiện ích ---------- */
  function lerp(a, b, t) { return a + (b - a) * t; }

  function readBest() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      const value = parseInt(raw, 10);
      return Number.isFinite(value) && value > 0 ? value : 0;
    } catch (err) {
      return 0; // localStorage có thể bị chặn — game vẫn chơi bình thường
    }
  }

  function writeBest(value) {
    try {
      global.localStorage.setItem(STORAGE_KEY, String(value));
    } catch (err) {
      /* bỏ qua: không lưu được thì thôi */
    }
  }

  /* =========================================================
     Khởi tạo game
     ========================================================= */
  function init(options) {
    const opts = options || {};
    const canvas = opts.canvas;
    if (!canvas || !canvas.getContext) return null;

    const ctx = canvas.getContext('2d');
    const wrap = canvas.parentElement;
    const section = opts.section || null;

    const ui = {
      overlay:     opts.overlay || null,
      title:       opts.title || null,
      text:        opts.text || null,
      hint:        opts.hint || null,
      actionBtn:   opts.actionBtn || null,
      pauseBtn:    opts.pauseBtn || null,
      score:       opts.score || null,
      best:        opts.best || null,
      level:       opts.level || null,
      dpad:        opts.dpad || null
    };

    /* ---------- Trạng thái ---------- */
    const state = {
      phase: 'idle',        // idle | playing | paused | over
      snake: [],
      prevSnake: [],
      dir: DIRECTIONS.right,
      inputQueue: [],
      food: { x: 0, y: 0 },
      score: 0,
      best: readBest(),
      level: 1,
      stepMs: BASE_STEP_MS,
      acc: 0,               // thời gian tích luỹ giữa hai bước
      pulse: 0,             // pha nhấp nháy của mồi
      lastTime: 0,
      rafId: 0,
      cell: 0,              // kích thước một ô (px CSS)
      size: 0,              // cạnh của canvas (px CSS)
      inView: true
    };

    /* ---------- Canvas & tỉ lệ màn hình ---------- */
    function resize() {
      // Đo trên chính canvas để trừ đi viền của khung bao
      const rect = canvas.getBoundingClientRect();
      const fallback = wrap.getBoundingClientRect();
      const size = Math.max(160, Math.floor(rect.width || fallback.width));
      const dpr = Math.min(global.devicePixelRatio || 1, 2);

      state.size = size;
      state.cell = size / COLS;

      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      draw(state.phase === 'playing' ? state.acc / state.stepMs : 1);
    }

    /* ---------- Vòng đời ván chơi ---------- */
    function reset() {
      const midY = Math.floor(ROWS / 2);
      state.snake = [
        { x: 5, y: midY },
        { x: 4, y: midY },
        { x: 3, y: midY }
      ];
      state.prevSnake = state.snake.map(function (c) { return { x: c.x, y: c.y }; });
      state.dir = DIRECTIONS.right;
      state.inputQueue.length = 0;
      state.score = 0;
      state.level = 1;
      state.stepMs = BASE_STEP_MS;
      state.acc = 0;
      placeFood();
      updateScoreboard(false);
    }

    function start() {
      reset();
      state.phase = 'playing';
      hideOverlay();
      state.lastTime = 0;
      loop();
      canvas.focus({ preventScroll: true });
    }

    function pause() {
      if (state.phase !== 'playing') return;
      state.phase = 'paused';
      stopLoop();
      showOverlay('paused');
    }

    function resume() {
      if (state.phase !== 'paused') return;
      state.phase = 'playing';
      hideOverlay();
      state.lastTime = 0;
      loop();
    }

    function togglePause() {
      if (state.phase === 'playing') pause();
      else if (state.phase === 'paused') resume();
    }

    function gameOver() {
      state.phase = 'over';
      stopLoop();

      let isRecord = false;
      if (state.score > state.best) {
        state.best = state.score;
        writeBest(state.best);
        isRecord = true;
      }
      updateScoreboard(false);
      showOverlay('over', isRecord);
    }

    /* ---------- Logic ---------- */
    function placeFood() {
      const free = [];
      for (let y = 0; y < ROWS; y += 1) {
        for (let x = 0; x < COLS; x += 1) {
          if (!occupied(x, y)) free.push({ x: x, y: y });
        }
      }
      if (!free.length) return; // thắng tuyệt đối: kín bàn cờ
      state.food = free[Math.floor(Math.random() * free.length)];
    }

    function occupied(x, y) {
      return state.snake.some(function (c) { return c.x === x && c.y === y; });
    }

    function takeNextDirection() {
      while (state.inputQueue.length) {
        const name = state.inputQueue.shift();
        const next = DIRECTIONS[name];
        // Bỏ qua nếu quay ngược 180 độ hoặc trùng hướng hiện tại
        if (next.x === -state.dir.x && next.y === -state.dir.y) continue;
        if (next.x === state.dir.x && next.y === state.dir.y) continue;
        state.dir = next;
        return;
      }
    }

    function step() {
      takeNextDirection();

      const head = state.snake[0];
      const nextHead = { x: head.x + state.dir.x, y: head.y + state.dir.y };

      // Đâm tường
      if (nextHead.x < 0 || nextHead.y < 0 || nextHead.x >= COLS || nextHead.y >= ROWS) {
        gameOver();
        return;
      }

      const willGrow = (nextHead.x === state.food.x && nextHead.y === state.food.y);

      // Đâm vào thân (đuôi sẽ rời đi nên không tính, trừ khi đang dài ra)
      const body = willGrow ? state.snake : state.snake.slice(0, -1);
      const hitSelf = body.some(function (c) {
        return c.x === nextHead.x && c.y === nextHead.y;
      });
      if (hitSelf) {
        gameOver();
        return;
      }

      // Lưu vị trí cũ để nội suy khi vẽ
      state.prevSnake = state.snake.map(function (c) { return { x: c.x, y: c.y }; });

      state.snake.unshift(nextHead);
      if (willGrow) {
        state.score += 1;
        updateLevel();
        updateScoreboard(true);
        placeFood();
      } else {
        state.snake.pop();
      }
    }

    function updateLevel() {
      const level = Math.floor(state.score / POINTS_PER_LEVEL) + 1;
      if (level === state.level) return;
      state.level = level;
      state.stepMs = Math.max(MIN_STEP_MS, BASE_STEP_MS - (level - 1) * SPEED_UP_PER_LEVEL);
    }

    /* ---------- Vòng lặp ---------- */
    function loop(timestamp) {
      state.rafId = global.requestAnimationFrame(loop);

      const now = timestamp || 0;
      if (!state.lastTime) state.lastTime = now;
      // Giới hạn delta để không "nhảy" nhiều bước khi tab vừa được kích hoạt lại
      const delta = Math.min(now - state.lastTime, 120);
      state.lastTime = now;

      state.pulse += delta;

      if (state.phase === 'playing') {
        state.acc += delta;
        while (state.acc >= state.stepMs && state.phase === 'playing') {
          state.acc -= state.stepMs;
          step();
        }
      }

      const alpha = state.phase === 'playing'
        ? Math.min(state.acc / state.stepMs, 1)
        : 1;
      draw(alpha);
    }

    function stopLoop() {
      if (!state.rafId) return;
      global.cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }

    /* ---------- Vẽ ---------- */
    function draw(alpha) {
      const size = state.size;
      const cell = state.cell;
      if (!size) return;

      ctx.clearRect(0, 0, size, size);

      // Nền
      ctx.fillStyle = '#070911';
      ctx.fillRect(0, 0, size, size);

      drawGrid(size, cell);
      drawFood(cell);
      drawSnake(cell, alpha);
    }

    function drawGrid(size, cell) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < COLS; i += 1) {
        const p = Math.round(i * cell) + 0.5;
        ctx.moveTo(p, 0); ctx.lineTo(p, size);
        ctx.moveTo(0, p); ctx.lineTo(size, p);
      }
      ctx.stroke();
    }

    function drawFood(cell) {
      const pulse = 0.5 + 0.5 * Math.sin(state.pulse / 260);
      const cx = (state.food.x + 0.5) * cell;
      const cy = (state.food.y + 0.5) * cell;
      const r = cell * (0.27 + pulse * 0.05);

      ctx.save();
      ctx.shadowColor = 'rgba(255, 92, 138, 0.75)';
      ctx.shadowBlur = cell * (0.7 + pulse * 0.5);
      ctx.fillStyle = '#ff5c8a';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Điểm sáng nhỏ cho có khối
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.arc(cx - r * 0.3, cy - r * 0.32, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }

    function drawSnake(cell, alpha) {
      const snake = state.snake;
      const prev = state.prevSnake;
      const gap = cell * 0.1;
      const seg = cell - gap * 2;
      const radius = seg * 0.32;

      for (let i = snake.length - 1; i >= 0; i -= 1) {
        const cur = snake[i];
        const old = prev[i] || prev[prev.length - 1] || cur;

        const x = lerp(old.x, cur.x, alpha) * cell + gap;
        const y = lerp(old.y, cur.y, alpha) * cell + gap;

        // Màu chuyển dần từ xanh neon (đầu) sang tím (đuôi)
        const t = snake.length > 1 ? i / (snake.length - 1) : 0;
        const rr = Math.round(lerp(92, 123, t));
        const gg = Math.round(lerp(242, 108, t));
        const bb = Math.round(lerp(192, 255, t));

        ctx.save();
        if (i === 0) {
          ctx.shadowColor = 'rgba(92, 242, 192, 0.65)';
          ctx.shadowBlur = cell * 0.8;
        }
        ctx.fillStyle = 'rgb(' + rr + ',' + gg + ',' + bb + ')';
        roundRect(x, y, seg, seg, radius);
        ctx.fill();
        ctx.restore();

        if (i === 0) drawEyes(x, y, seg);
      }
    }

    function drawEyes(x, y, seg) {
      const dir = state.dir;
      const eye = seg * 0.13;
      const offset = seg * 0.24;
      const cx = x + seg / 2;
      const cy = y + seg / 2;

      // Hai mắt đặt lệch về phía đang di chuyển
      const fx = dir.x * offset;
      const fy = dir.y * offset;
      const px = -dir.y * offset * 0.75;
      const py = dir.x * offset * 0.75;

      ctx.fillStyle = '#04120d';
      ctx.beginPath();
      ctx.arc(cx + fx + px, cy + fy + py, eye, 0, Math.PI * 2);
      ctx.arc(cx + fx - px, cy + fy - py, eye, 0, Math.PI * 2);
      ctx.fill();
    }

    function roundRect(x, y, w, h, r) {
      const rr = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + w, y, x + w, y + h, rr);
      ctx.arcTo(x + w, y + h, x, y + h, rr);
      ctx.arcTo(x, y + h, x, y, rr);
      ctx.arcTo(x, y, x + w, y, rr);
      ctx.closePath();
    }

    /* ---------- Cập nhật giao diện ---------- */
    function updateScoreboard(bump) {
      if (ui.score) {
        ui.score.textContent = String(state.score);
        if (bump) bumpValue(ui.score);
      }
      if (ui.best) ui.best.textContent = String(state.best);
      if (ui.level) ui.level.textContent = String(state.level);
    }

    function bumpValue(el) {
      el.classList.remove('is-bump');
      void el.offsetWidth;          // ép trình duyệt tính lại để chạy lại animation
      el.classList.add('is-bump');
    }

    function showOverlay(phase, isRecord) {
      if (!ui.overlay) return;

      if (phase === 'paused') {
        setText(ui.title, 'Tạm dừng');
        setText(ui.text, 'Điểm hiện tại: ' + state.score + ' — cấp độ ' + state.level + '.');
        setText(ui.actionBtn, 'Tiếp tục');
        setText(ui.hint, 'Nhấn Space để tiếp tục, R để chơi lại.');
        if (ui.title) ui.title.classList.remove('overlay__title--over');
      } else if (phase === 'over') {
        setText(ui.title, 'Kết thúc!');
        setText(
          ui.text,
          isRecord
            ? 'Kỷ lục mới: ' + state.score + ' điểm. Ấn tượng đấy!'
            : 'Bạn được ' + state.score + ' điểm. Kỷ lục hiện tại là ' + state.best + '.'
        );
        setText(ui.actionBtn, 'Chơi lại');
        setText(ui.hint, 'Mẹo: đi vòng theo mép bàn để giữ khoảng trống ở giữa.');
        if (ui.title) ui.title.classList.add('overlay__title--over');
      } else {
        setText(ui.title, 'Rắn săn mồi');
        setText(ui.text, 'Dùng phím mũi tên hoặc W A S D để di chuyển. Trên điện thoại, vuốt trên khung game.');
        setText(ui.actionBtn, 'Bắt đầu chơi');
        setText(ui.hint, 'Nhấn Space để tạm dừng khi đang chơi.');
        if (ui.title) ui.title.classList.remove('overlay__title--over');
      }

      ui.overlay.classList.remove('is-hidden');
    }

    function hideOverlay() {
      if (ui.overlay) ui.overlay.classList.add('is-hidden');
    }

    function setText(el, value) {
      if (el) el.textContent = value;
    }

    /* ---------- Điều khiển ---------- */
    function queueDirection(name) {
      if (!DIRECTIONS[name]) return;
      if (state.phase === 'idle' || state.phase === 'over') {
        start();
      } else if (state.phase === 'paused') {
        resume();
      }
      if (state.inputQueue.length < 2) state.inputQueue.push(name);
    }

    function onKeyDown(event) {
      if (event.ctrlKey || event.altKey || event.metaKey) return;

      const key = event.key;
      const dirName = KEY_MAP[key] || KEY_MAP[key.toLowerCase()];
      const active = state.phase === 'playing' || state.phase === 'paused';
      const focused = wrap.contains(document.activeElement);

      // Chỉ chiếm phím khi người dùng đang thực sự chơi hoặc đang focus vào khung game
      if (!state.inView && !focused) return;
      if (!active && !focused) return;

      if (dirName) {
        if (state.phase === 'playing' || state.phase === 'paused' || focused) {
          event.preventDefault();
          queueDirection(dirName);
        }
        return;
      }

      if (key === ' ' || key === 'Spacebar') {
        event.preventDefault();
        if (state.phase === 'idle' || state.phase === 'over') start();
        else togglePause();
        return;
      }

      if (key === 'Escape' && state.phase === 'playing') {
        pause();
        return;
      }

      if (key === 'r' || key === 'R') {
        if (active) {
          event.preventDefault();
          start();
        }
      }
    }

    /* Vuốt trên màn hình cảm ứng */
    let touchStart = null;

    function onTouchStart(event) {
      const t = event.changedTouches[0];
      touchStart = { x: t.clientX, y: t.clientY };
    }

    function onTouchEnd(event) {
      if (!touchStart) return;
      const t = event.changedTouches[0];
      const dx = t.clientX - touchStart.x;
      const dy = t.clientY - touchStart.y;
      touchStart = null;

      if (Math.abs(dx) < SWIPE_THRESHOLD && Math.abs(dy) < SWIPE_THRESHOLD) return;

      if (Math.abs(dx) > Math.abs(dy)) queueDirection(dx > 0 ? 'right' : 'left');
      else queueDirection(dy > 0 ? 'down' : 'up');
    }

    function onActionClick() {
      if (state.phase === 'paused') resume();
      else start();
    }

    function onDpadClick(event) {
      const btn = event.target.closest('[data-dir]');
      if (!btn) return;
      queueDirection(btn.getAttribute('data-dir'));
    }

    /* ---------- Gắn sự kiện ---------- */
    if (ui.actionBtn) ui.actionBtn.addEventListener('click', onActionClick);
    if (ui.pauseBtn) {
      ui.pauseBtn.addEventListener('click', function () {
        if (state.phase === 'idle' || state.phase === 'over') start();
        else togglePause();
      });
    }
    if (ui.dpad) ui.dpad.addEventListener('click', onDpadClick);

    canvas.addEventListener('touchstart', onTouchStart, { passive: true });
    canvas.addEventListener('touchend', onTouchEnd, { passive: true });
    document.addEventListener('keydown', onKeyDown);

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) pause();
    });

    if (global.ResizeObserver) {
      new global.ResizeObserver(resize).observe(wrap);
    } else {
      global.addEventListener('resize', resize);
    }

    // Tạm dừng khi khu vực game cuộn ra khỏi màn hình
    if (section && global.IntersectionObserver) {
      new global.IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          state.inView = entry.isIntersecting;
          if (!entry.isIntersecting) pause();
        });
      }, { threshold: 0.25 }).observe(section);
    }

    /* ---------- Khởi động ở trạng thái chờ ---------- */
    reset();
    state.phase = 'idle';
    showOverlay('idle');
    resize();
    draw(1);

    return {
      start: start,
      pause: pause,
      resume: resume,
      toggle: togglePause,
      getState: function () { return state.phase; }
    };
  }

  global.SnakeGame = { init: init };
}(window));
