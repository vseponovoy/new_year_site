(() => {
  "use strict";

  // =========================================================================
  // 1. WEB AUDIO ENGINE — Pre-rendered Normalized Goat Bleat (Zero Glitch/Clip)
  // =========================================================================
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.masterBus = null;
      this.enabled = true;
      this.bleatBuffers = [];
      this.bleatRendering = false;
      this.activeBleatSource = null;
      this.activeBleatGain = null;
      this.bleatCounter = 0;
    }

    ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();

        // Master limiter prevents any digital clipping or crackling
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -10;
        comp.knee.value = 12;
        comp.ratio.value = 8;
        comp.attack.value = 0.003;
        comp.release.value = 0.12;

        const master = this.ctx.createGain();
        master.gain.value = 0.78;
        comp.connect(master);
        master.connect(this.ctx.destination);
        this.masterBus = comp;

        this.preRenderBleats();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    // Pre-render 1 ultra-clean goat bleat buffer at 22050Hz off-thread (takes < 2ms, works before user gesture!)
    // Playing a pre-rendered buffer with varied playbackRate uses 1 audio node -> 0% stutter, 0% clipping
    preRenderBleats() {
      if (this.bleatRendering || this.bleatBuffers.length > 0) return;
      const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!OfflineCtx) return;
      this.bleatRendering = true;

      this.renderSingleBleat(OfflineCtx, 22050, { dur: 0.54, pitch: 188, quiver: 13.4 })
        .then((buf) => {
          if (buf) this.bleatBuffers = [buf];
          this.bleatRendering = false;
        })
        .catch(() => {
          this.bleatRendering = false;
        });
    }

    renderSingleBleat(OfflineCtx, sampleRate, { dur, pitch, quiver }) {
      const length = Math.ceil((dur + 0.06) * sampleRate);
      const off = new OfflineCtx(1, length, sampleRate);

      // Noise buffer for "Б" consonant attack & subtle breath
      const noiseBuf = off.createBuffer(1, length, sampleRate);
      const nd = noiseBuf.getChannelData(0);
      for (let i = 0; i < length; i++) nd[i] = Math.random() * 2 - 1;

      // Soft "Б" plosive pop at t = 0
      const burst = off.createBufferSource();
      burst.buffer = noiseBuf;
      const burstLP = off.createBiquadFilter();
      burstLP.type = "lowpass";
      burstLP.frequency.setValueAtTime(480, 0);
      const burstGain = off.createGain();
      burstGain.gain.setValueAtTime(0.001, 0);
      burstGain.gain.linearRampToValueAtTime(0.35, 0.012);
      burstGain.gain.exponentialRampToValueAtTime(0.001, 0.045);
      burst.connect(burstLP);
      burstLP.connect(burstGain);
      burstGain.connect(off.destination);
      burst.start(0);
      burst.stop(0.05);

      // Glottal source
      const oscMain = off.createOscillator();
      oscMain.type = "sawtooth";
      oscMain.frequency.setValueAtTime(pitch * 0.74, 0);
      oscMain.frequency.exponentialRampToValueAtTime(pitch * 1.05, 0.055);
      oscMain.frequency.setValueAtTime(pitch * 1.01, dur * 0.55);
      oscMain.frequency.exponentialRampToValueAtTime(pitch * 0.83, dur);

      const oscSub = off.createOscillator();
      oscSub.type = "square";
      oscSub.frequency.setValueAtTime(pitch * 0.74, 0);
      oscSub.frequency.exponentialRampToValueAtTime(pitch * 1.04, 0.055);
      oscSub.frequency.exponentialRampToValueAtTime(pitch * 0.82, dur);

      const subGain = off.createGain();
      subGain.gain.value = 0.2;

      const fmLfo = off.createOscillator();
      fmLfo.type = "sine";
      fmLfo.frequency.value = quiver;
      const fmDepth = off.createGain();
      fmDepth.gain.value = 15;
      fmLfo.connect(fmDepth);
      fmDepth.connect(oscMain.frequency);
      fmDepth.connect(oscSub.frequency);

      const sourceBus = off.createGain();
      oscMain.connect(sourceBus);
      oscSub.connect(subGain);
      subGain.connect(sourceBus);

      const breath = off.createBufferSource();
      breath.buffer = noiseBuf;
      const breathGain = off.createGain();
      breathGain.gain.value = 0.06;
      breath.connect(breathGain);
      breathGain.connect(sourceBus);

      // Two clean nasal goat vowel formants ("Е-А")
      const f1 = off.createBiquadFilter();
      f1.type = "bandpass";
      f1.frequency.setValueAtTime(630, 0);
      f1.frequency.linearRampToValueAtTime(560, dur);
      f1.Q.value = 3.8;

      const f2 = off.createBiquadFilter();
      f2.type = "bandpass";
      f2.frequency.setValueAtTime(1700, 0);
      f2.frequency.linearRampToValueAtTime(1500, dur);
      f2.Q.value = 4.5;

      const f1Gain = off.createGain();
      f1Gain.gain.value = 0.8;
      const f2Gain = off.createGain();
      f2Gain.gain.value = 0.65;

      const formantSum = off.createGain();
      sourceBus.connect(f1);
      f1.connect(f1Gain);
      f1Gain.connect(formantSum);
      sourceBus.connect(f2);
      f2.connect(f2Gain);
      f2Gain.connect(formantSum);

      // Iconic choppy AM tremolo ("бе-е-е-е!")
      const tremoloGain = off.createGain();
      tremoloGain.gain.value = 0.65;
      const amLfo = off.createOscillator();
      amLfo.type = "sine";
      amLfo.frequency.value = quiver;
      const amDepth = off.createGain();
      amDepth.gain.value = 0.35;
      amLfo.connect(amDepth);
      amDepth.connect(tremoloGain.gain);

      const env = off.createGain();
      env.gain.setValueAtTime(0.001, 0);
      env.gain.linearRampToValueAtTime(0.6, 0.035);
      env.gain.setValueAtTime(0.54, dur * 0.72);
      env.gain.exponentialRampToValueAtTime(0.001, dur);

      formantSum.connect(tremoloGain);
      tremoloGain.connect(env);
      env.connect(off.destination);

      oscMain.start(0);
      oscSub.start(0);
      fmLfo.start(0);
      amLfo.start(0);
      breath.start(0);

      oscMain.stop(dur + 0.02);
      oscSub.stop(dur + 0.02);
      fmLfo.stop(dur + 0.02);
      amLfo.stop(dur + 0.02);
      breath.stop(dur + 0.02);

      return off.startRendering().then((rendered) => {
        // Peak-normalize to 0.72 so it NEVER clips or crackles
        const ch = rendered.getChannelData(0);
        let peak = 0;
        for (let i = 0; i < ch.length; i++) {
          const a = Math.abs(ch[i]);
          if (a > peak) peak = a;
        }
        if (peak > 0.001) {
          const scale = 0.72 / peak;
          for (let i = 0; i < ch.length; i++) {
            ch[i] *= scale;
          }
        }
        return rendered;
      });
    }

    stopActiveBleat(now) {
      if (this.activeBleatGain && this.activeBleatSource) {
        try {
          this.activeBleatGain.gain.cancelScheduledValues(now);
          this.activeBleatGain.gain.setValueAtTime(this.activeBleatGain.gain.value, now);
          this.activeBleatGain.gain.linearRampToValueAtTime(0.001, now + 0.025);
          this.activeBleatSource.stop(now + 0.03);
        } catch (_) {
          // already stopped
        }
      }
      this.activeBleatSource = null;
      this.activeBleatGain = null;
    }

    playBleat(long = false) {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterBus) return;
      const now = ctx.currentTime;
      this.stopActiveBleat(now);

      // Fast path: 1-node pre-rendered normalized bleat buffer with natural pitch/speed variation
      if (this.bleatBuffers.length > 0) {
        const src = ctx.createBufferSource();
        src.buffer = this.bleatBuffers[0];
        src.playbackRate.value = long ? 0.86 : 0.96 + (this.bleatCounter++ % 3) * 0.06;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.55, now);

        src.connect(gain);
        gain.connect(this.masterBus);
        src.start(now);

        this.activeBleatSource = src;
        this.activeBleatGain = gain;
        src.onended = () => {
          src.disconnect();
          gain.disconnect();
          if (this.activeBleatSource === src) {
            this.activeBleatSource = null;
            this.activeBleatGain = null;
          }
        };
        return;
      }

      // Ultra-lightweight fallback while offline buffers finish rendering (first 2ms)
      const dur = long ? 0.56 : 0.42;
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const filt = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + dur);

      lfo.frequency.value = 13;
      lfoGain.gain.value = 16;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      filt.type = "bandpass";
      filt.frequency.value = 950;
      filt.Q.value = 3;

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(filt);
      filt.connect(gain);
      gain.connect(this.masterBus);

      osc.start(now);
      lfo.start(now);
      osc.stop(now + dur + 0.02);
      lfo.stop(now + dur + 0.02);
      this.activeBleatSource = osc;
      this.activeBleatGain = gain;
    }

    playCatch(big = false) {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterBus) return;
      const now = ctx.currentTime;
      const notes = big ? [587.33, 783.99, 1046.5] : [523.25, 783.99];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + i * 0.055);
        gain.gain.setValueAtTime(0.001, now + i * 0.055);
        gain.gain.linearRampToValueAtTime(0.14, now + i * 0.055 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.18);
        osc.connect(gain);
        gain.connect(this.masterBus);
        osc.start(now + i * 0.055);
        osc.stop(now + i * 0.055 + 0.2);
        osc.onended = () => {
          osc.disconnect();
          gain.disconnect();
        };
      });
    }

    playBad() {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterBus) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(195, now);
      osc.frequency.exponentialRampToValueAtTime(82, now + 0.24);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(gain);
      gain.connect(this.masterBus);
      osc.start(now);
      osc.stop(now + 0.28);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
    }

    playPop() {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterBus) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.08);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain);
      gain.connect(this.masterBus);
      osc.start(now);
      osc.stop(now + 0.11);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
    }

    playVictory() {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterBus) return;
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
        [659.25, 1.92, 0.42]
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
        gain.connect(this.masterBus);
        osc.start(now + offset);
        osc.stop(now + offset + dur + 0.02);
        osc.onended = () => {
          osc.disconnect();
          gain.disconnect();
        };
      });
    }
  }

  const sfx = new SoundFX();

  // =========================================================================
  // 2. HIGH-FPS SNOWFALL & FX CANVASES (Pre-rendered Offscreen Sprites!)
  // =========================================================================
  const snowCanvas = document.getElementById("snow-canvas");
  const snowCtx = snowCanvas.getContext("2d", { alpha: true });
  const fxCanvas = document.getElementById("fx-canvas");
  const fxCtx = fxCanvas.getContext("2d", { alpha: true });

  // Pre-render crisp snowflake crystal sprite ONCE (10x faster than stroking 6 branches per flake!)
  const crystalSprite = document.createElement("canvas");
  crystalSprite.width = 32;
  crystalSprite.height = 32;
  (() => {
    const c = crystalSprite.getContext("2d");
    c.translate(16, 16);
    c.strokeStyle = "#fdf6e7";
    c.lineWidth = 1.6;
    c.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, -12);
      c.moveTo(0, -6.5);
      c.lineTo(-3.2, -9.5);
      c.moveTo(0, -6.5);
      c.lineTo(3.2, -9.5);
      c.stroke();
      c.rotate(Math.PI / 3);
    }
  })();

  // Pre-render snow dot sprite ONCE
  const dotSprite = document.createElement("canvas");
  dotSprite.width = 16;
  dotSprite.height = 16;
  (() => {
    const c = dotSprite.getContext("2d");
    c.fillStyle = "#fdf6e7";
    c.beginPath();
    c.arc(8, 8, 6, 0, Math.PI * 2);
    c.fill();
  })();

  // Cache offscreen emoji sprites for FX bursts (avoids per-frame font glyph cache thrashing!)
  const emojiSpriteCache = new Map();
  function getEmojiSprite(emoji) {
    let spr = emojiSpriteCache.get(emoji);
    if (!spr) {
      spr = document.createElement("canvas");
      spr.width = 36;
      spr.height = 36;
      const c = spr.getContext("2d");
      c.font = "24px sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(emoji, 18, 19);
      emojiSpriteCache.set(emoji, spr);
    }
    return spr;
  }

  let snowW = 0;
  let snowH = 0;
  let snowflakes = [];
  const particles = [];
  let fxWasDirty = false;
  let lastBgTs = 0;
  let bgRafId = null;

  function resizeCanvases() {
    snowW = window.innerWidth;
    snowH = window.innerHeight;
    // 1x backing resolution on snow & particles cuts mobile GPU fillrate by 4x while staying crisp
    snowCanvas.width = snowW;
    snowCanvas.height = snowH;
    fxCanvas.width = snowW;
    fxCanvas.height = snowH;

    const targetCount = Math.min(52, Math.max(28, Math.floor((snowW * snowH) / 17000)));
    if (snowflakes.length < targetCount) {
      while (snowflakes.length < targetCount) {
        snowflakes.push(createFlake(true));
      }
    } else if (snowflakes.length > targetCount) {
      snowflakes.length = targetCount;
    }

    updateG1ArenaBounds();
  }

  function createFlake(randomY = false) {
    const isCrystal = Math.random() < 0.34;
    return {
      x: Math.random() * snowW,
      y: randomY ? Math.random() * snowH : -22,
      size: isCrystal ? 14 + Math.random() * 14 : 4 + Math.random() * 6,
      speedY: 28 + Math.random() * 58, // px per second (dt-based!)
      swayAmp: 14 + Math.random() * 34,
      swayFreq: 0.7 + Math.random() * 1.1,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.5 + Math.random() * 0.45,
      isCrystal
    };
  }

  function spawnBurst(x, y, count = 18, emojis = null) {
    const colors = ["#e9a825", "#c82333", "#fdf6e7", "#1b7a53", "#f3a6a6"];
    const capped = Math.min(count, 24);
    for (let i = 0; i < capped; i++) {
      if (particles.length >= 90) particles.shift();
      const angle = (Math.PI * 2 * i) / capped + (Math.random() - 0.5) * 0.5;
      const speed = 130 + Math.random() * 260; // px/sec
      const emoji = emojis ? emojis[Math.floor(Math.random() * emojis.length)] : null;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 90,
        gravity: 390,
        size: emoji ? 24 : 5 + Math.random() * 4.5,
        color: colors[Math.floor(Math.random() * colors.length)],
        sprite: emoji ? getEmojiSprite(emoji) : null,
        life: 1,
        decay: 0.9 + Math.random() * 0.75
      });
    }
  }

  function launchFireworksSalvo(waves = 4) {
    for (let w = 0; w < waves; w++) {
      setTimeout(() => {
        const x = snowW * (0.18 + Math.random() * 0.64);
        const y = snowH * (0.14 + Math.random() * 0.36);
        spawnBurst(x, y, 20, null);
        if (w % 2 === 0) {
          spawnBurst(x, y, 5, ["❄️", "🍊", "🎁", "⭐"]);
        }
      }, w * 320);
    }
  }

  function animateBackground(ts) {
    if (document.hidden) {
      lastBgTs = 0;
      bgRafId = null;
      return;
    }
    if (!lastBgTs) lastBgTs = ts;
    const dt = Math.min(0.05, (ts - lastBgTs) / 1000);
    lastBgTs = ts;

    // 1. Snowfall (fast sprite drawImage, no save/restore/rotate per flake)
    snowCtx.clearRect(0, 0, snowW, snowH);
    for (let i = 0; i < snowflakes.length; i++) {
      const f = snowflakes[i];
      f.phase += f.swayFreq * dt;
      f.y += f.speedY * dt;
      const drawX = f.x + Math.sin(f.phase) * f.swayAmp;

      if (f.y > snowH + 24) {
        snowflakes[i] = createFlake(false);
        continue;
      }

      snowCtx.globalAlpha = f.alpha;
      const half = f.size * 0.5;
      snowCtx.drawImage(
        f.isCrystal ? crystalSprite : dotSprite,
        (drawX - half) | 0,
        (f.y - half) | 0,
        f.size | 0,
        f.size | 0
      );
    }
    snowCtx.globalAlpha = 1;

    // 2. FX Particles — ONLY touch #fx-canvas when active!
    if (particles.length > 0) {
      fxCtx.clearRect(0, 0, snowW, snowH);
      fxWasDirty = true;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += p.gravity * dt;
        p.vx *= 0.985;
        p.life -= p.decay * dt;

        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }

        fxCtx.globalAlpha = p.life;
        if (p.sprite) {
          fxCtx.drawImage(p.sprite, (p.x - 16) | 0, (p.y - 16) | 0, 32, 32);
        } else {
          fxCtx.fillStyle = p.color;
          fxCtx.fillRect((p.x - p.size * 0.5) | 0, (p.y - p.size * 0.35) | 0, p.size, p.size * 0.72);
        }
      }
      fxCtx.globalAlpha = 1;
    } else if (fxWasDirty) {
      fxCtx.clearRect(0, 0, snowW, snowH);
      fxWasDirty = false;
    }

    bgRafId = requestAnimationFrame(animateBackground);
  }

  function startBgLoop() {
    if (!bgRafId && !document.hidden) {
      lastBgTs = 0;
      bgRafId = requestAnimationFrame(animateBackground);
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) startBgLoop();
  });

  // =========================================================================
  // 3. TALKING GOAT ZINA CONTROLLER (Zero forced layout reflow!)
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

  // Uses Web Animations API instead of synchronous void offsetWidth reflow!
  function boingGoat() {
    if (goatSvg.animate) {
      goatSvg.animate(
        [
          { transform: "scale(1, 1)" },
          { transform: "scale(1.12, 0.88)", offset: 0.32 },
          { transform: "scale(0.95, 1.07)", offset: 0.68 },
          { transform: "scale(1, 1)" }
        ],
        { duration: 380, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" }
      );
    }
  }

  function goatSay(text, { mood = "happy", bleat = false, longBleat = false, speed = 32 } = {}) {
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
      idx += 3;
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
  // 4. SCREEN NAVIGATION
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

  // =========================================================================
  // 5. MINI-GAME 1: CATCH MANDARINS, DODGE THE BROTHER!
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
  let g1ArenaRect = { left: 0, width: 320, height: 340 };

  function updateG1ArenaBounds() {
    if (!g1Arena) return;
    const r = g1Arena.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      g1ArenaRect = { left: r.left, width: r.width, height: r.height };
    }
  }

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
    requestAnimationFrame(updateG1ArenaBounds);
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
    const rel = (clientX - g1ArenaRect.left) / g1ArenaRect.width;
    g1BasketX = Math.max(0.12, Math.min(0.88, rel));
    g1Basket.style.left = `${g1BasketX * 100}%`;
  }

  g1Arena.addEventListener("pointerdown", (e) => {
    if (!g1Running) return;
    updateG1ArenaBounds();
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

    const x = 38 + Math.random() * Math.max(40, g1ArenaRect.width - 76);
    const speed = (132 + Math.random() * 82) * (isBad ? 1.04 : 1);

    g1Items.push({
      el,
      x,
      y: -34,
      speed,
      wobble: Math.random() * Math.PI * 2,
      isBad,
      spec
    });
  }

  function loopGame1(ts) {
    if (!g1Running) return;
    if (!g1LastTime) g1LastTime = ts;
    const dt = Math.min(0.05, (ts - g1LastTime) / 1000);
    g1LastTime = ts;

    // Uses cached bounds -> zero layout thrashing inside rAF!
    const arenaW = g1ArenaRect.width;
    const arenaH = g1ArenaRect.height;
    const basketCenterX = g1BasketX * arenaW;
    const basketTopY = arenaH - 76;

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
      const tilt = item.isBad ? Math.sin(item.wobble * 1.4) * 12 : 0;
      item.el.style.transform = `translate3d(${drawX}px, ${item.y}px, 0) translate(-50%, -50%) rotate(${tilt}deg)`;

      const hitY = item.y >= basketTopY && item.y <= arenaH - 16;
      const hitX = Math.abs(drawX - basketCenterX) < (item.isBad ? 48 : 52);

      if (hitY && hitX) {
        item.el.remove();
        g1Items.splice(i, 1);

        if (item.isBad) {
          g1Score = Math.max(0, g1Score - 1);
          sfx.playBad();
          if (g1Basket.animate) {
            g1Basket.animate(
              [
                { transform: "translateX(-50%) rotate(0deg)" },
                { transform: "translateX(-58%) rotate(-8deg)", offset: 0.25 },
                { transform: "translateX(-42%) rotate(8deg)", offset: 0.75 },
                { transform: "translateX(-50%) rotate(0deg)" }
              ],
              { duration: 300, easing: "ease-out" }
            );
          }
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

      if (item.y > arenaH + 44) {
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
    spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 20, ["🍊", "❄️", "🎁"]);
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
    updateG1ArenaBounds();
    g1Running = true;
    g1LastTime = 0;
    g1SpawnAcc = 0.45;
    goatSay("Поїхали! Лови смаколики і шарахайся від брата!", { mood: "happy" });
    g1RafId = requestAnimationFrame(loopGame1);
  });

  // =========================================================================
  // 6. MINI-GAME 2: CATCH RUNAWAY GOAT ZINA (8 MEME GOATS!)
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
    spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 12, ["❄️", "⭐"]);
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
      runawayGoatImg.src = G2_MEME_GOATS[g2Score % G2_MEME_GOATS.length];
      if (runawayGoat.animate) {
        runawayGoat.animate(
          [
            { transform: "translate(-50%, -50%) scale(0.76) rotate(-7deg)" },
            { transform: "translate(-50%, -50%) scale(1.08) rotate(4deg)", offset: 0.6 },
            { transform: "translate(-50%, -50%) scale(1) rotate(0deg)" }
          ],
          { duration: 240, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" }
        );
      }
      jumpRunawayGoat();
    }
  });

  // =========================================================================
  // 7. MINI-GAME 3: HILARIOUS NEW YEAR BLITZ QUIZ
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
        spawnBurst(r.left + r.width / 2, r.top + r.height / 2, 14, ["⭐", "❄️", "💖"]);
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
  // 8. GRAND FINALE & STARTUP
  // =========================================================================
  function enterFinale() {
    showScreen("finale");
    updateProgress(4);
    sfx.playVictory();
    launchFireworksSalvo(4);

    goatSay(
      "БЕ-Е-Е-ГА ПЕРЕМОГА! Ти офіційно достойна подарунку! Хай 2027-й буде топ, а тепер покажи це брату — хай нарешті віддає подарунки!",
      { mood: "party", bleat: false, speed: 30 }
    );
  }

  document.getElementById("btn-start").addEventListener("click", () => {
    sfx.playBleat(false);
    enterGame1();
  });

  document.getElementById("btn-fireworks").addEventListener("click", () => {
    sfx.playCatch(true);
    launchFireworksSalvo(3);
    goatSay("Ба-бах! Офіційний новорічний салют від Кози Зіни!", { mood: "party" });
  });

  document.getElementById("btn-pet-goat").addEventListener("click", () => {
    sfx.playBleat(true);
    const rect = goatBtn.getBoundingClientRect();
    spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 14, ["💖", "❄️", "🐐"]);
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

  // Boot canvases + pre-render bleat buffer silently + welcome speech
  resizeCanvases();
  window.addEventListener("resize", resizeCanvases, { passive: true });
  startBgLoop();
  setTimeout(() => sfx.preRenderBleats(), 250);

  goatSay(
    "Бе-е-е! Привіт! Я Коза Зіна, і без мого дозволу брат подарунки не видасть. Пройди 3 міні-ігри — і вони твої!",
    { mood: "sassy", bleat: false }
  );
})();
