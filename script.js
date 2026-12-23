(() => {
  "use strict";

  // =========================================================================
  // 1. WEB AUDIO SYNTHESIZER — Authentic Comical Goat "БЕ-Е-Е-Е!" & SFX
  // =========================================================================
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.noiseBuffer = null;
    }

    ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      if (!this.noiseBuffer && this.ctx) {
        const length = Math.floor(this.ctx.sampleRate * 0.6);
        const buf = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buf;
      }
      return this.ctx;
    }

    // Realistic vocal-formant goat bleat ("Б-е-е-е-е!") with AM/FM quiver
    playBleat(long = false) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const dur = long ? 0.68 : 0.48 + Math.random() * 0.12;
      const basePitch = 175 + Math.random() * 35; // 175..210 Hz natural goat vocal cord pitch
      const quiverRate = 12.5 + Math.random() * 2.5; // iconic rapid "е-е-е-е" bleat quiver

      // 1) "Б" consonant plosive burst at t = 0
      if (this.noiseBuffer) {
        const burst = ctx.createBufferSource();
        burst.buffer = this.noiseBuffer;
        const burstLP = ctx.createBiquadFilter();
        burstLP.type = "lowpass";
        burstLP.frequency.setValueAtTime(520, now);
        const burstGain = ctx.createGain();
        burstGain.gain.setValueAtTime(0.001, now);
        burstGain.gain.linearRampToValueAtTime(0.24, now + 0.012);
        burstGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        burst.connect(burstLP);
        burstLP.connect(burstGain);
        burstGain.connect(ctx.destination);
        burst.start(now);
        burst.stop(now + 0.05);
      }

      // 2) Glottal buzz source (sawtooth + subtle sub-pulse + slight breath noise)
      const oscMain = ctx.createOscillator();
      oscMain.type = "sawtooth";
      oscMain.frequency.setValueAtTime(basePitch * 0.72, now);
      oscMain.frequency.exponentialRampToValueAtTime(basePitch * 1.06, now + 0.055);
      oscMain.frequency.setValueAtTime(basePitch * 1.02, now + dur * 0.55);
      oscMain.frequency.exponentialRampToValueAtTime(basePitch * 0.82, now + dur);

      const oscSub = ctx.createOscillator();
      oscSub.type = "square";
      oscSub.frequency.setValueAtTime(basePitch * 0.72, now);
      oscSub.frequency.exponentialRampToValueAtTime(basePitch * 1.05, now + 0.055);
      oscSub.frequency.exponentialRampToValueAtTime(basePitch * 0.81, now + dur);

      const oscSubGain = ctx.createGain();
      oscSubGain.gain.value = 0.22;

      // FM vibrato on both oscillators
      const fmLfo = ctx.createOscillator();
      fmLfo.type = "sine";
      fmLfo.frequency.setValueAtTime(quiverRate, now);
      const fmDepth = ctx.createGain();
      fmDepth.gain.setValueAtTime(16, now);
      fmLfo.connect(fmDepth);
      fmDepth.connect(oscMain.frequency);
      fmDepth.connect(oscSub.frequency);

      const sourceBus = ctx.createGain();
      sourceBus.gain.value = 1;
      oscMain.connect(sourceBus);
      oscSub.connect(oscSubGain);
      oscSubGain.connect(sourceBus);

      // Slight breathy rasp
      let breath = null;
      if (this.noiseBuffer) {
        breath = ctx.createBufferSource();
        breath.buffer = this.noiseBuffer;
        const breathGain = ctx.createGain();
        breathGain.gain.value = 0.09;
        breath.connect(breathGain);
        breathGain.connect(sourceBus);
      }

      // 3) Parallel vocal tract formants for nasal "Е / Е-А" goat vowel
      const f1 = ctx.createBiquadFilter();
      f1.type = "bandpass";
      f1.frequency.setValueAtTime(620, now);
      f1.frequency.linearRampToValueAtTime(560, now + dur);
      f1.Q.value = 4.2;

      const f2 = ctx.createBiquadFilter();
      f2.type = "bandpass";
      f2.frequency.setValueAtTime(1720, now);
      f2.frequency.linearRampToValueAtTime(1520, now + dur);
      f2.Q.value = 5.0;

      const f3 = ctx.createBiquadFilter();
      f3.type = "bandpass";
      f3.frequency.setValueAtTime(2550, now);
      f3.Q.value = 6.0;

      const f1Gain = ctx.createGain();
      f1Gain.gain.value = 1.15;
      const f2Gain = ctx.createGain();
      f2Gain.gain.value = 0.95;
      const f3Gain = ctx.createGain();
      f3Gain.gain.value = 0.35;

      const formantSum = ctx.createGain();
      sourceBus.connect(f1);
      f1.connect(f1Gain);
      f1Gain.connect(formantSum);

      sourceBus.connect(f2);
      f2.connect(f2Gain);
      f2Gain.connect(formantSum);

      sourceBus.connect(f3);
      f3.connect(f3Gain);
      f3Gain.connect(formantSum);

      // 4) Strong AM tremolo (the unmistakable rapid "бе-е-е-е-е!" chopping)
      const tremoloGain = ctx.createGain();
      tremoloGain.gain.setValueAtTime(0.68, now);
      const amLfo = ctx.createOscillator();
      amLfo.type = "sine";
      amLfo.frequency.setValueAtTime(quiverRate, now);
      const amDepth = ctx.createGain();
      amDepth.gain.setValueAtTime(0.38, now);
      amLfo.connect(amDepth);
      amDepth.connect(tremoloGain.gain);

      // 5) Envelope
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.36, now + 0.035);
      env.gain.setValueAtTime(0.32, now + dur * 0.72);
      env.gain.exponentialRampToValueAtTime(0.001, now + dur);

      formantSum.connect(tremoloGain);
      tremoloGain.connect(env);
      env.connect(ctx.destination);

      oscMain.start(now);
      oscSub.start(now);
      fmLfo.start(now);
      amLfo.start(now);
      if (breath) breath.start(now);

      const stopAt = now + dur + 0.03;
      oscMain.stop(stopAt);
      oscSub.stop(stopAt);
      fmLfo.stop(stopAt);
      amLfo.stop(stopAt);
      if (breath) breath.stop(stopAt);
    }

    playCatch(big = false) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const notes = big ? [587.33, 783.99, 1046.5] : [523.25, 783.99];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + i * 0.055);
        gain.gain.setValueAtTime(0.001, now + i * 0.055);
        gain.gain.linearRampToValueAtTime(0.14, now + i * 0.055 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.055);
        osc.stop(now + i * 0.055 + 0.22);
      });
    }

    playBad() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(195, now);
      osc.frequency.exponentialRampToValueAtTime(82, now + 0.26);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    }

    playPop() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.09);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    playVictory() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const melody = [
        [659.25, 0.0, 0.14],
        [659.25, 0.16, 0.14],
        [659.25, 0.32, 0.26],
        [659.25, 0.62, 0.14],
        [659.25, 0.78, 0.14],
        [659.25, 0.94, 0.26],
        [659.25, 1.24, 0.14],
        [783.99, 1.40, 0.14],
        [523.25, 1.56, 0.18],
        [587.33, 1.76, 0.12],
        [659.25, 1.92, 0.45]
      ];
      melody.forEach(([freq, offset, dur]) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + offset);
        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.linearRampToValueAtTime(0.15, now + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + dur + 0.02);
      });
    }
  }

  const sfx = new SoundFX();

  // =========================================================================
  // 2. SNOWFALL CANVAS
  // =========================================================================
  const snowCanvas = document.getElementById("snow-canvas");
  const snowCtx = snowCanvas.getContext("2d");
  const fxCanvas = document.getElementById("fx-canvas");
  const fxCtx = fxCanvas.getContext("2d");

  let snowW = 0;
  let snowH = 0;
  let snowflakes = [];
  const particles = [];

  function resizeCanvases() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    snowW = window.innerWidth;
    snowH = window.innerHeight;
    snowCanvas.width = snowW * dpr;
    snowCanvas.height = snowH * dpr;
    snowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    fxCanvas.width = snowW * dpr;
    fxCanvas.height = snowH * dpr;
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const targetCount = Math.min(90, Math.max(46, Math.floor((snowW * snowH) / 9800)));
    if (snowflakes.length < targetCount) {
      while (snowflakes.length < targetCount) {
        snowflakes.push(createFlake(true));
      }
    } else if (snowflakes.length > targetCount) {
      snowflakes.length = targetCount;
    }
  }

  function createFlake(randomY = false) {
    const isCrystal = Math.random() < 0.32;
    return {
      x: Math.random() * snowW,
      y: randomY ? Math.random() * snowH : -20,
      r: isCrystal ? 7 + Math.random() * 7 : 1.8 + Math.random() * 3.6,
      speedY: 0.45 + Math.random() * 1.1,
      swayAmp: 0.35 + Math.random() * 0.85,
      swayFreq: 0.008 + Math.random() * 0.014,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.48 + Math.random() * 0.48,
      isCrystal,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.025
    };
  }

  function drawSnowflakeCrystal(ctx, x, y, r, rot, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.strokeStyle = `rgba(253, 246, 231, ${alpha})`;
    ctx.lineWidth = 1.3;
    ctx.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r);
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(-r * 0.26, -r * 0.78);
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(r * 0.26, -r * 0.78);
      ctx.stroke();
      ctx.rotate(Math.PI / 3);
    }
    ctx.restore();
  }

  // =========================================================================
  // 3. CONFETTI & FIREWORKS FX
  // =========================================================================
  function spawnBurst(x, y, count = 20, emojis = null) {
    const colors = ["#e9a825", "#c82333", "#fdf6e7", "#1b7a53", "#f3a6a6"];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = 2.2 + Math.random() * 5.2;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.4,
        gravity: 0.11,
        size: emojis ? 17 + Math.random() * 7 : 4 + Math.random() * 4.5,
        color: colors[Math.floor(Math.random() * colors.length)],
        emoji: emojis ? emojis[Math.floor(Math.random() * emojis.length)] : null,
        life: 1,
        decay: 0.014 + Math.random() * 0.014,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.16
      });
    }
  }

  function launchFireworksSalvo(waves = 4) {
    for (let w = 0; w < waves; w++) {
      setTimeout(() => {
        const x = snowW * (0.18 + Math.random() * 0.64);
        const y = snowH * (0.14 + Math.random() * 0.36);
        spawnBurst(x, y, 26, null);
        if (w % 2 === 0) {
          spawnBurst(x, y, 6, ["❄️", "🍊", "🎁", "⭐"]);
        }
      }, w * 320);
    }
  }

  function animateBackground() {
    snowCtx.clearRect(0, 0, snowW, snowH);
    for (let i = 0; i < snowflakes.length; i++) {
      const f = snowflakes[i];
      f.phase += f.swayFreq;
      f.y += f.speedY;
      f.x += Math.sin(f.phase) * f.swayAmp;
      f.rot += f.rotSpeed;

      if (f.y > snowH + 22) {
        snowflakes[i] = createFlake(false);
        continue;
      }
      if (f.x < -20) f.x = snowW + 20;
      if (f.x > snowW + 20) f.x = -20;

      if (f.isCrystal) {
        drawSnowflakeCrystal(snowCtx, f.x, f.y, f.r, f.rot, f.alpha);
      } else {
        snowCtx.beginPath();
        snowCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        snowCtx.fillStyle = `rgba(253, 246, 231, ${f.alpha})`;
        snowCtx.fill();
      }
    }

    fxCtx.clearRect(0, 0, snowW, snowH);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.vx *= 0.985;
      p.life -= p.decay;
      p.rot += p.rotSpeed;

      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }

      fxCtx.save();
      fxCtx.globalAlpha = Math.max(0, p.life);
      fxCtx.translate(p.x, p.y);
      fxCtx.rotate(p.rot);
      if (p.emoji) {
        fxCtx.font = `${p.size}px sans-serif`;
        fxCtx.textAlign = "center";
        fxCtx.textBaseline = "middle";
        fxCtx.fillText(p.emoji, 0, 0);
      } else {
        fxCtx.fillStyle = p.color;
        fxCtx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.72);
      }
      fxCtx.restore();
    }

    requestAnimationFrame(animateBackground);
  }

  resizeCanvases();
  window.addEventListener("resize", resizeCanvases);
  requestAnimationFrame(animateBackground);

  // =========================================================================
  // 4. TALKING GOAT ZINA CONTROLLER
  // =========================================================================
  const goatSvg = document.getElementById("goat-svg");
  const goatBtn = document.getElementById("goat-btn");
  const speechTextEl = document.getElementById("speech-text");
  const soundToggleBtn = document.getElementById("sound-toggle");
  const progressBoxes = document.querySelectorAll(".stamp-steps .step-box");

  let speechTimer = null;
  let currentScreen = "intro";

  function setGoatMood(mood) {
    goatSvg.classList.remove("mood-happy", "mood-sassy", "mood-shocked", "mood-party");
    goatSvg.classList.add(`mood-${mood}`);
  }

  function boingGoat() {
    goatSvg.classList.remove("boing");
    void goatSvg.offsetWidth;
    goatSvg.classList.add("boing");
  }

  function goatSay(text, { mood = "happy", bleat = false, longBleat = false, speed = 18 } = {}) {
    if (speechTimer) {
      clearInterval(speechTimer);
      speechTimer = null;
    }
    setGoatMood(mood);
    boingGoat();
    if (bleat) sfx.playBleat(longBleat);

    goatSvg.classList.add("talking");
    speechTextEl.textContent = "";

    const chars = Array.from(text);
    let idx = 0;
    speechTimer = setInterval(() => {
      idx += 2;
      speechTextEl.textContent = chars.slice(0, idx).join("");
      if (idx >= chars.length) {
        clearInterval(speechTimer);
        speechTimer = null;
        goatSvg.classList.remove("talking");
      }
    }, speed);
  }

  const goatEasterEggs = [
    "Бе-е-е! Ну шо ти мене тицяєш, я тобі не кнопка ліфта! 😂",
    "Тихіше, на рогах гірлянда з АТБ, ще перегорить!",
    "Я — Коза Зіна, офіційна директорка 2027 року. Прошу любити і годувати мандаринами!",
    "Кажуть, твій брат подарунок уже сховав... але без мого підпису не віддасть!",
    "Бе-е-е-е! А за вушком приємно, давай ще!",
    "Увага! Зафіксовано перевищення норми класності сестри на 200%!"
  ];
  let eggIdx = 0;

  goatBtn.addEventListener("click", () => {
    const rect = goatBtn.getBoundingClientRect();
    spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 10, ["❄️", "⭐", "💖"]);
    goatSay(goatEasterEggs[eggIdx % goatEasterEggs.length], {
      mood: currentScreen === "finale" ? "party" : "happy",
      bleat: true
    });
    eggIdx++;
  });

  soundToggleBtn.addEventListener("click", () => {
    sfx.enabled = !sfx.enabled;
    soundToggleBtn.textContent = sfx.enabled ? "🔊" : "🔇";
    if (sfx.enabled) sfx.playBleat(false);
  });

  // =========================================================================
  // 5. SCREEN NAVIGATION
  // =========================================================================
  const screens = {
    intro: document.getElementById("screen-intro"),
    game1: document.getElementById("screen-game1"),
    game2: document.getElementById("screen-game2"),
    game3: document.getElementById("screen-game3"),
    finale: document.getElementById("screen-finale")
  };

  function updateProgress(stage) {
    progressBoxes.forEach((box) => {
      const step = Number(box.dataset.step);
      box.classList.remove("active", "done");
      if (step < stage) {
        box.classList.add("done");
        box.textContent = "✓";
      } else if (step === stage) {
        box.classList.add("active");
        box.textContent = String(step);
      } else {
        box.textContent = String(step);
      }
    });
  }

  function showScreen(name) {
    Object.entries(screens).forEach(([key, el]) => {
      el.classList.toggle("active", key === name);
    });
    currentScreen = name;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  goatSay(
    "Бе-е-е! Привіт! Я Коза Зіна, і без мого дозволу брат подарунки не видасть. Пройди 3 міні-ігри — і вони твої!",
    { mood: "sassy", bleat: false }
  );

  document.getElementById("btn-start").addEventListener("click", () => {
    sfx.playBleat(false);
    enterGame1();
  });

  // =========================================================================
  // 6. MINI-GAME 1: CATCH MANDARINS, DODGE THE BROTHER!
  // =========================================================================
  const g1Arena = document.getElementById("g1-arena");
  const g1Overlay = document.getElementById("g1-overlay");
  const g1ItemsLayer = document.getElementById("g1-items");
  const g1Basket = document.getElementById("g1-basket");
  const g1ScoreEl = document.getElementById("g1-score");
  const g1BarEl = document.getElementById("g1-bar");
  const btnG1Start = document.getElementById("btn-g1-start");

  const G1_GOAL = 12;
  let g1Running = false;
  let g1Score = 0;
  let g1BasketX = 0.5;
  let g1Items = [];
  let g1LastTime = 0;
  let g1SpawnAcc = 0;
  let g1RafId = null;

  const G1_GOOD = [
    { emoji: "🍊", pts: 1, big: false },
    { emoji: "❄️", pts: 1, big: false },
    { emoji: "🍪", pts: 1, big: false },
    { emoji: "🎁", pts: 2, big: true }
  ];

  const G1_BROTHERS = [
    {
      img: "assets/brother1.webp",
      tag: "БРАТ!",
      msg: "Бе-е-е! Ти зловила брата в кошик! Викидай швидше, він усі мандарини з'їсть!"
    },
    {
      img: "assets/brother2.webp",
      tag: "О НІ, БРАТ!",
      msg: "Ой-йой! Брат у кошику! Зараз почне просити подати пульт! (-1 бал)"
    },
    {
      img: "assets/brother1.webp",
      tag: "НЕ ЛОВИ!",
      msg: "Не тягни брата додому в кошику — в тебе вже один є!"
    },
    {
      img: "assets/brother2.webp",
      tag: "БРАТ!",
      msg: "А-а-а, брат впав прямо на печиво! Ухиляйся від нього!"
    }
  ];

  // Preload brother stickers so they never flicker on first spawn
  ["assets/brother1.webp", "assets/brother2.webp"].forEach((src) => {
    const preload = new Image();
    preload.src = src;
  });

  function enterGame1() {
    stopGame1();
    showScreen("game1");
    updateProgress(1);
    g1Score = 0;
    g1ScoreEl.textContent = "0";
    g1BarEl.style.width = "0%";
    g1ItemsLayer.innerHTML = "";
    g1Overlay.classList.remove("hidden");
    g1BasketX = 0.5;
    g1Basket.style.left = "50%";
    goatSay(
      "Раунд 1! Лови мандарини, сніжинки й подарунки. Головне — НЕ лови брата, бо з нього толку в кошику нуль!",
      { mood: "happy" }
    );
  }

  function stopGame1() {
    g1Running = false;
    if (g1RafId) {
      cancelAnimationFrame(g1RafId);
      g1RafId = null;
    }
    g1Items = [];
    g1ItemsLayer.innerHTML = "";
  }

  function moveBasketFromClientX(clientX) {
    const rect = g1Arena.getBoundingClientRect();
    const rel = (clientX - rect.left) / rect.width;
    g1BasketX = Math.max(0.12, Math.min(0.88, rel));
    g1Basket.style.left = `${g1BasketX * 100}%`;
  }

  g1Arena.addEventListener("pointerdown", (e) => {
    if (!g1Running) return;
    moveBasketFromClientX(e.clientX);
  });
  g1Arena.addEventListener("pointermove", (e) => {
    if (!g1Running) return;
    if (e.pointerType === "mouse" || e.buttons > 0 || e.pointerType === "touch") {
      moveBasketFromClientX(e.clientX);
    }
  });
  g1Arena.addEventListener(
    "touchmove",
    (e) => {
      if (!g1Running) return;
      e.preventDefault();
      if (e.touches[0]) moveBasketFromClientX(e.touches[0].clientX);
    },
    { passive: false }
  );

  function addArenaPopup(arena, xPx, yPx, text, cls) {
    const el = document.createElement("div");
    el.className = `float-pop ${cls}`;
    el.textContent = text;
    el.style.left = `${xPx}px`;
    el.style.top = `${yPx}px`;
    arena.appendChild(el);
    setTimeout(() => el.remove(), 860);
  }

  function spawnG1Item() {
    const rect = g1Arena.getBoundingClientRect();
    const isBad = Math.random() < 0.3;
    const spec = isBad
      ? G1_BROTHERS[Math.floor(Math.random() * G1_BROTHERS.length)]
      : G1_GOOD[Math.floor(Math.random() * G1_GOOD.length)];

    const el = document.createElement("div");
    if (isBad) {
      el.className = "fall-item brother-item";
      const img = document.createElement("img");
      img.src = spec.img;
      img.alt = "Брат";
      const tag = document.createElement("span");
      tag.className = "brother-tag";
      tag.textContent = spec.tag;
      el.appendChild(img);
      el.appendChild(tag);
    } else {
      el.className = "fall-item";
      el.textContent = spec.emoji;
    }
    g1ItemsLayer.appendChild(el);

    const x = 38 + Math.random() * Math.max(40, rect.width - 76);
    const speed = (132 + Math.random() * 82) * (isBad ? 1.04 : 1);

    g1Items.push({
      el,
      x,
      y: -34,
      speed,
      wobble: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 28,
      isBad,
      spec
    });
  }

  function loopGame1(ts) {
    if (!g1Running) return;
    if (!g1LastTime) g1LastTime = ts;
    const dt = Math.min(0.05, (ts - g1LastTime) / 1000);
    g1LastTime = ts;

    const rect = g1Arena.getBoundingClientRect();
    const basketCenterX = g1BasketX * rect.width;
    const basketTopY = rect.height - 76;

    g1SpawnAcc += dt;
    if (g1SpawnAcc >= 0.64) {
      g1SpawnAcc = 0;
      spawnG1Item();
    }

    for (let i = g1Items.length - 1; i >= 0; i--) {
      const item = g1Items[i];
      item.y += item.speed * dt;
      item.wobble += dt * 3.4;
      const drawX = item.x + Math.sin(item.wobble) * 10;
      const tilt = item.isBad ? Math.sin(item.wobble * 1.4) * 14 : 0;
      item.el.style.transform = `translate(${drawX}px, ${item.y}px) translate(-50%, -50%) rotate(${tilt}deg)`;

      const hitY = item.y >= basketTopY && item.y <= rect.height - 16;
      const hitX = Math.abs(drawX - basketCenterX) < (item.isBad ? 48 : 52);

      if (hitY && hitX) {
        item.el.remove();
        g1Items.splice(i, 1);

        if (item.isBad) {
          g1Score = Math.max(0, g1Score - 1);
          sfx.playBad();
          g1Basket.classList.remove("shake");
          void g1Basket.offsetWidth;
          g1Basket.classList.add("shake");
          addArenaPopup(g1Arena, drawX, basketTopY, "БРАТ! -1", "bad");
          goatSay(item.spec.msg, { mood: "shocked", bleat: true });
        } else {
          g1Score = Math.min(G1_GOAL, g1Score + item.spec.pts);
          sfx.playCatch(item.spec.big);
          g1Basket.classList.add("pop");
          setTimeout(() => g1Basket.classList.remove("pop"), 110);
          addArenaPopup(
            g1Arena,
            drawX,
            basketTopY,
            item.spec.big ? "+2 🎁" : "+1",
            "good"
          );

          if (g1Score === 4) {
            goatSay("Ого, спритно! Ухиляйся від брата, він летить підступно!", { mood: "happy" });
          } else if (g1Score === 8) {
            goatSay("Ще трохи — і повний кошик! Брат уже нервує!", { mood: "happy" });
          }
        }

        g1ScoreEl.textContent = String(g1Score);
        g1BarEl.style.width = `${(g1Score / G1_GOAL) * 100}%`;

        if (g1Score >= G1_GOAL) {
          winGame1();
          return;
        }
        continue;
      }

      if (item.y > rect.height + 44) {
        item.el.remove();
        g1Items.splice(i, 1);
      }
    }

    g1RafId = requestAnimationFrame(loopGame1);
  }

  function winGame1() {
    stopGame1();
    sfx.playCatch(true);
    const rect = g1Arena.getBoundingClientRect();
    spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 24, ["🍊", "❄️", "🎁"]);
    goatSay("Бе-е-е! Кошик повний, а брат залишився ні з чим! Готуйся до Раунду 2!", {
      mood: "happy",
      bleat: true,
      longBleat: true
    });
    setTimeout(() => {
      enterGame2();
    }, 1550);
  }

  btnG1Start.addEventListener("click", () => {
    sfx.playPop();
    g1Overlay.classList.add("hidden");
    g1Running = true;
    g1LastTime = 0;
    g1SpawnAcc = 0.45;
    goatSay("Поїхали! Лови смаколики і шарахайся від брата!", { mood: "happy" });
    g1RafId = requestAnimationFrame(loopGame1);
  });

  // =========================================================================
  // 7. MINI-GAME 2: CATCH RUNAWAY GOAT ZINA
  // =========================================================================
  const g2Arena = document.getElementById("g2-arena");
  const g2Overlay = document.getElementById("g2-overlay");
  const g2ScoreEl = document.getElementById("g2-score");
  const g2BarEl = document.getElementById("g2-bar");
  const btnG2Start = document.getElementById("btn-g2-start");
  const runawayGoat = document.getElementById("runaway-goat");
  const runawayGoatImg = document.getElementById("runaway-goat-img");
  const runawayTaunt = document.getElementById("runaway-taunt");

  const G2_GOAL = 8;
  let g2Running = false;
  let g2Score = 0;
  let g2Timer = null;

  const G2_MEME_GOATS = [
    "assets/goat-meme-1.jpg",
    "assets/goat-meme-2.jpg",
    "assets/goat-meme-3.jpg",
    "assets/goat-meme-4.jpg",
    "assets/goat-meme-5.jpg",
    "assets/goat-meme-6.jpg",
    "assets/goat-meme-7.jpg",
    "assets/goat-meme-8.jpg"
  ];

  // Preload meme goat photos so swaps are instant on every tap
  G2_MEME_GOATS.forEach((src) => {
    const pre = new Image();
    pre.src = src;
  });

  const g2Taunts = [
    "Бе-е-е!",
    "Не зловиш!",
    "Я турбо-Зіна!",
    "Слизько!",
    "Хоп-хоп!",
    "Сюди давай!",
    "Мимо!"
  ];

  const g2CatchLines = [
    "Ой! Попалась! Але в мене ще повні копитця сил!",
    "Ай, за бороду не смикай, це мій стиль!",
    "Бе-е-е! Та в тебе реакція краща, ніж на знижки в магазині!",
    "Ти що, професійно ловиш кіз по зимі?!",
    "Ей, я символ 2027 року, тримай дистанцію!",
    "Хух, Зіна вже захекалась... де моє какао?!",
    "Ще один тиць — і я піднімаю білий прапор!",
    "ВСЕ, ЗДАЮСЬ! Ти реально найспритніша!"
  ];

  function enterGame2() {
    stopGame2();
    showScreen("game2");
    updateProgress(2);
    g2Score = 0;
    g2ScoreEl.textContent = "0";
    g2BarEl.style.width = "0%";
    g2Overlay.classList.remove("hidden");
    runawayGoat.classList.add("hidden");
    goatSay(
      "Раунд 2! Думаєш, мене легко впіймати? Спробуй тицьнути по мені 8 разів, поки я гасаю по снігу!",
      { mood: "sassy" }
    );
  }

  function stopGame2() {
    g2Running = false;
    if (g2Timer) {
      clearTimeout(g2Timer);
      g2Timer = null;
    }
  }

  function jumpRunawayGoat() {
    if (!g2Running) return;
    const padX = 16;
    const padTop = 24;
    const padBot = 18;
    const nextLeft = padX + Math.random() * (100 - padX * 2);
    const nextTop = padTop + Math.random() * (100 - padTop - padBot);

    runawayGoat.style.left = `${nextLeft}%`;
    runawayGoat.style.top = `${nextTop}%`;
    runawayTaunt.textContent = g2Taunts[Math.floor(Math.random() * g2Taunts.length)];

    const delay = Math.max(820, 1460 - g2Score * 75);
    if (g2Timer) clearTimeout(g2Timer);
    g2Timer = setTimeout(jumpRunawayGoat, delay);
  }

  btnG2Start.addEventListener("click", () => {
    sfx.playBleat(false);
    g2Overlay.classList.add("hidden");
    runawayGoatImg.src = G2_MEME_GOATS[0];
    runawayGoat.classList.remove("hidden");
    g2Running = true;
    jumpRunawayGoat();
    goatSay("Доганяй Зіну! Бе-е-е-хе-хе!", { mood: "sassy" });
  });

  runawayGoat.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (!g2Running) return;

    g2Score++;
    g2ScoreEl.textContent = String(g2Score);
    g2BarEl.style.width = `${(g2Score / G2_GOAL) * 100}%`;

    const rect = runawayGoat.getBoundingClientRect();
    const arenaRect = g2Arena.getBoundingClientRect();
    spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 14, ["❄️", "⭐"]);
    addArenaPopup(
      g2Arena,
      rect.left - arenaRect.left + rect.width / 2,
      rect.top - arenaRect.top,
      "ЄСТЬ!",
      "good"
    );

    sfx.playBleat(g2Score === G2_GOAL);
    const line = g2CatchLines[Math.min(g2Score - 1, g2CatchLines.length - 1)];
    goatSay(line, { mood: g2Score === G2_GOAL ? "happy" : "shocked", bleat: false });

    if (g2Score >= G2_GOAL) {
      stopGame2();
      runawayGoat.classList.add("hidden");
      setTimeout(() => {
        enterGame3();
      }, 1500);
    } else {
      // Swap to the next hilarious meme goat picture on every catch!
      runawayGoatImg.src = G2_MEME_GOATS[g2Score % G2_MEME_GOATS.length];
      runawayGoat.classList.remove("swap-pop");
      void runawayGoat.offsetWidth;
      runawayGoat.classList.add("swap-pop");
      jumpRunawayGoat();
    }
  });

  // =========================================================================
  // 8. MINI-GAME 3: HILARIOUS NEW YEAR BLITZ QUIZ
  // =========================================================================
  const g3StepEl = document.getElementById("g3-step");
  const g3BarEl = document.getElementById("g3-bar");
  const quizQuestionEl = document.getElementById("quiz-question");
  const quizOptionsEl = document.getElementById("quiz-options");
  const quizFeedbackEl = document.getElementById("quiz-feedback");

  const quizData = [
    {
      q: "1. Скільки мандаринок можна з'їсти за один новорічний вечір?",
      options: [
        {
          text: "Максимум одну, і то щоб красиво сфоткати",
          ok: false,
          reply: "Бе-е-е! Зіна не вірить таким казкам! Давай чесно!"
        },
        {
          text: "Поки не закінчиться весь пакет (і ще парочку з холодильника)",
          ok: true,
          reply: "Оце по-нашому! Організм вимагає вітаміну С — зараховано!"
        },
        {
          text: "Скільки завгодно, головне щоб брат чистив",
          ok: true,
          reply: "Мудра тактика! Хай брат хоч десь відпрацьовує! Зараховано!"
        }
      ]
    },
    {
      q: "2. Головна вимога до 2027 року Кози?",
      options: [
        {
          text: "Щоб грошей вистачало на все «ой, хочу!» і ще лишалось",
          ok: true,
          reply: "Записала у фінансовий план на 2027-й! Підтримую двома копитами!"
        },
        {
          text: "Щоб брат не бісив (ну хоча б по парних днях)",
          ok: true,
          reply: "Ха! Складний запит, але Зіна внесе це в офіційний контракт!"
        },
        {
          text: "Щоб кожен день був привід сміятись і кайфувати",
          ok: true,
          reply: "Ідеально! Бронюю тобі саме такий 2027 рік!"
        }
      ]
    },
    {
      q: "3. Останнє питання: хто офіційно найкраща сестра у цьому всесвіті?",
      options: [
        {
          text: "Звісно ж я, тут без інтриги",
          ok: true,
          reply: "100% правда! Іспит складено блискуче!"
        },
        {
          text: "Теж я, просто ще скромна й красива",
          ok: true,
          reply: "Мега-правильна відповідь! Відкриваю фінальний вердикт!"
        },
        {
          text: "Хм, може не я...",
          trick: true,
          transformedText: "Окей-окей, точно Я! 👑",
          ok: true,
          reply: "Отож бо! Навіть кнопка відмовилась брехати!"
        }
      ]
    }
  ];

  let quizIndex = 0;
  let quizLocked = false;

  function enterGame3() {
    showScreen("game3");
    updateProgress(3);
    quizIndex = 0;
    quizLocked = false;
    goatSay(
      "Останній раунд! 3 чесні питання. Тільки не хитруй — у кози очі бачать на 320 градусів!",
      { mood: "sassy" }
    );
    renderQuizQuestion();
  }

  function renderQuizQuestion() {
    const item = quizData[quizIndex];
    g3StepEl.textContent = String(quizIndex + 1);
    g3BarEl.style.width = `${(quizIndex / quizData.length) * 100}%`;
    quizQuestionEl.textContent = item.q;
    quizFeedbackEl.textContent = "";
    quizOptionsEl.innerHTML = "";
    quizLocked = false;

    item.options.forEach((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quiz-opt-btn";
      btn.textContent = opt.text;
      let trickedOnce = false;

      btn.addEventListener("click", () => {
        if (quizLocked) return;

        if (opt.trick && !trickedOnce) {
          trickedOnce = true;
          sfx.playBleat(false);
          btn.classList.add("nope");
          setTimeout(() => btn.classList.remove("nope"), 360);
          btn.textContent = opt.transformedText;
          quizFeedbackEl.textContent = "Зіна забороняє скромничати! Кнопку виправлено — тисни ще раз!";
          goatSay("Ану без цієї скромності! Я полагодила кнопку, тисни!", { mood: "sassy" });
          return;
        }

        if (!opt.ok) {
          sfx.playBad();
          btn.classList.add("nope");
          setTimeout(() => btn.classList.remove("nope"), 380);
          quizFeedbackEl.textContent = opt.reply;
          goatSay(opt.reply, { mood: "sassy" });
          return;
        }

        quizLocked = true;
        btn.classList.add("correct");
        sfx.playCatch(true);
        const r = btn.getBoundingClientRect();
        spawnBurst(r.left + r.width / 2, r.top + r.height / 2, 16, ["⭐", "❄️", "💖"]);
        quizFeedbackEl.textContent = opt.reply;
        goatSay(opt.reply, { mood: "happy", bleat: quizIndex === quizData.length - 1, longBleat: true });

        g3BarEl.style.width = `${((quizIndex + 1) / quizData.length) * 100}%`;

        setTimeout(() => {
          quizIndex++;
          if (quizIndex < quizData.length) {
            renderQuizQuestion();
          } else {
            enterFinale();
          }
        }, 1450);
      });

      quizOptionsEl.appendChild(btn);
    });
  }

  // =========================================================================
  // 9. GRAND FINALE
  // =========================================================================
  function enterFinale() {
    showScreen("finale");
    updateProgress(4);
    sfx.playVictory();
    launchFireworksSalvo(5);

    goatSay(
      "БЕ-Е-Е-ГА ПЕРЕМОГА! Ти офіційно достойна подарунку! Хай 2027-й буде топ, а тепер покажи це брату — хай нарешті віддає подарунки!",
      { mood: "party", bleat: false, speed: 18 }
    );
  }

  document.getElementById("btn-fireworks").addEventListener("click", () => {
    sfx.playCatch(true);
    launchFireworksSalvo(4);
    goatSay("Ба-бах! Офіційний новорічний салют від Кози Зіни!", { mood: "party" });
  });

  document.getElementById("btn-pet-goat").addEventListener("click", () => {
    sfx.playBleat(true);
    const rect = goatBtn.getBoundingClientRect();
    spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 18, ["💖", "❄️", "🐐"]);
    const loveLines = [
      "Бе-е-е, оце кайф! Тепер іди забирай подарунки у брата, поки він не втік!",
      "За вушком найкраще! Хай 2027-й буде ще солодшим за новорічні мандарини!",
      "Дякую, сестро! Зіна офіційно переходить на твій бік у всіх спорах із братом!"
    ];
    goatSay(loveLines[Math.floor(Math.random() * loveLines.length)], { mood: "party" });
  });

  document.getElementById("btn-replay").addEventListener("click", () => {
    sfx.playBleat(false);
    stopGame1();
    stopGame2();
    showScreen("intro");
    updateProgress(0);
    goatSay(
      "Ще разок поганяти Зіну і поухилятися від брата? Тисни кнопку, я готова!",
      { mood: "happy" }
    );
  });
})();
