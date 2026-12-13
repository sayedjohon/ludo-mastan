/**
 * LudoAAAFX — Self-Contained Zero-Dependency AAA Audio SFX, VoiceQueue & Canvas 2D VFX Engine
 * Designed for Bangla Ludo (Supercell / Clash-of-Clans tactile polish + Dhallywood flair).
 *
 * Exposes `window.LudoAAAFX = { SoundAndVoiceEngine, VoiceQueue, VFXEngine, createEngine }`.
 */
(function (global) {
  'use strict';

  // ---------------------------------------------------------------------------
  // Utility Helpers
  // ---------------------------------------------------------------------------
  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function easeOutCubic(t) {
    var inv = 1 - t;
    return 1 - inv * inv * inv;
  }

  function easeOutBack(t) {
    var c1 = 1.70158;
    var c3 = c1 + 1;
    var x = t - 1;
    return 1 + c3 * x * x * x + c1 * x * x;
  }

  function extractPoint(pt) {
    if (!pt) return { x: 0, y: 0 };
    if (Array.isArray(pt)) {
      return { x: Number(pt[0]) || 0, y: Number(pt[1]) || 0 };
    }
    return {
      x: Number(pt.x !== undefined ? pt.x : pt.gx) || 0,
      y: Number(pt.y !== undefined ? pt.y : pt.gy) || 0
    };
  }

  function resolveColorDef(colorDef) {
    if (!colorDef) {
      return { main: '#ff5252', light: '#ff9e80', dark: '#b71c1c', glow: '#ffd740' };
    }
    if (typeof colorDef === 'string') {
      return { main: colorDef, light: '#ffffff', dark: '#1a1a2e', glow: colorDef };
    }
    var main = colorDef.main || colorDef.primary || colorDef.fill || colorDef.color || '#ff5252';
    return {
      main: main,
      light: colorDef.light || colorDef.highlight || '#ffffff',
      dark: colorDef.dark || colorDef.stroke || colorDef.border || '#1a1a2e',
      glow: colorDef.glow || colorDef.accent || main
    };
  }

  // ---------------------------------------------------------------------------
  // 1. VoiceQueue — Strict Non-Overlapping FIFO Audio Queue with Priority & Safety Timeout
  // ---------------------------------------------------------------------------
  class VoiceQueue {
    /**
     * @param {Object} [options]
     * @param {number} [options.safetyTimeoutMs=6000] Max time a clip can hold the queue before forced release.
     * @param {number} [options.defaultGapMs=120] Default breathing gap between normal clips.
     * @param {number} [options.highPriorityGapMs=180] Crisp gap between high-priority KO exchange clips.
     * @param {number} [options.volume=1.0] Master voice volume (0..1).
     * @param {Function} [options.onDuckStart] Invoked when voiceover begins playing.
     * @param {Function} [options.onDuckEnd] Invoked when voiceover finishes and queue becomes idle.
     */
    constructor(options) {
      var opts = options || {};
      this.safetyTimeoutMs = typeof opts.safetyTimeoutMs === 'number' ? opts.safetyTimeoutMs : 9500;
      this.defaultGapMs = typeof opts.defaultGapMs === 'number' ? opts.defaultGapMs : 90;
      this.highPriorityGapMs = typeof opts.highPriorityGapMs === 'number' ? opts.highPriorityGapMs : 130;
      this.volume = typeof opts.volume === 'number' ? clamp(opts.volume, 0, 1) : 1.0;
      this.muted = false;

      this._onDuckStart = typeof opts.onDuckStart === 'function' ? opts.onDuckStart : null;
      this._onDuckEnd = typeof opts.onDuckEnd === 'function' ? opts.onDuckEnd : null;

      this._queue = [];
      this._current = null;
      this._audioEl = null;
      this._sharedAudio = (typeof Audio !== 'undefined') ? new Audio() : null;
      if (this._sharedAudio) {
        this._sharedAudio.preload = 'auto';
        this._sharedAudio.playsInline = true;
      }
      this._unlocked = false;
      this._safetyTimer = null;
      this._gapTimer = null;
      this._isPlaying = false;
      this._isDucked = false;
      this._seqId = 0;
      this._activeBlobUrl = null;
    }

    /**
     * Enqueue a voice clip (data URI or URL). Never overlaps with any other clip.
     * @param {string} src Audio URL or data: URI
     * @param {Object} [options]
     * @param {'normal'|'high'} [options.priority='normal']
     * @param {number} [options.gapMs] Gap in ms after this clip finishes before the next plays
     * @param {number} [options.volume=1.0] Relative clip volume multiplier
     * @param {string} [options.tag] Optional label (e.g. 'attacker', 'victim')
     * @param {Function} [options.onStart]
     * @param {Function} [options.onEnd]
     * @returns {number|null} Enqueued item ID or null if invalid src
     */
    enqueue(src, options) {
      if (!src || typeof src !== 'string') return null;
      var opts = options || {};
      var priority = opts.priority === 'high' ? 'high' : 'normal';
      var gapMs = typeof opts.gapMs === 'number'
        ? Math.max(0, opts.gapMs)
        : (priority === 'high' ? this.highPriorityGapMs : this.defaultGapMs);

      var item = {
        id: ++this._seqId,
        src: src,
        priority: priority,
        gapMs: gapMs,
        volume: typeof opts.volume === 'number' ? clamp(opts.volume, 0, 1) : 1.0,
        tag: opts.tag || '',
        onStart: typeof opts.onStart === 'function' ? opts.onStart : null,
        onEnd: typeof opts.onEnd === 'function' ? opts.onEnd : null
      };

      if (priority === 'high') {
        // Keep paired KO victim queued behind KO attacker, otherwise flush stale backlog (latest-wins!)
        if (item.tag !== 'ko-victim') {
          this._queue.length = 0;
          if (this._isPlaying || this._gapTimer) {
            this._teardownCurrent(true);
            this._clearGapTimer();
          }
        }
        this._queue.push(item);
        if (!this._isPlaying && !this._gapTimer) {
          this._pump();
        }
        return item.id;
      } else {
        // Normal-priority chatter NEVER stacks in queue; drop if busy!
        if (this._isPlaying || this._gapTimer || this._queue.length > 0) {
          return null;
        }
        this._queue.push(item);
      }

      if (!this._isPlaying && !this._gapTimer) {
        this._pump();
      }
      return item.id;
    }

    /**
     * Convenience helper for KO voice exchanges:
     * attacker voice -> crisp 180ms gap -> victim voice, strictly non-overlapping.
     * @param {string} attackerSrc
     * @param {string} victimSrc
     * @param {Object} [options]
     */
    enqueueKOExchange(attackerSrc, victimSrc, options) {
      this.clear();
      var opts = options || {};
      var gapMs = typeof opts.gapMs === 'number' ? opts.gapMs : 140;
      if (attackerSrc) {
        this.enqueue(attackerSrc, {
          priority: 'high',
          gapMs: gapMs,
          volume: opts.volume,
          tag: 'ko-attacker',
          onStart: opts.onAttackerStart,
          onEnd: opts.onAttackerEnd
        });
      }
      if (victimSrc) {
        this.enqueue(victimSrc, {
          priority: 'high',
          gapMs: this.defaultGapMs,
          volume: opts.volume,
          tag: 'ko-victim',
          onStart: opts.onVictimStart,
          onEnd: opts.onVictimEnd
        });
      }
    }

    setVolume(vol) {
      this.volume = clamp(Number(vol) || 0, 0, 1);
      if (this._audioEl && this._current) {
        this._audioEl.volume = this.muted ? 0 : clamp(this.volume * this._current.volume, 0, 1);
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this._audioEl && this._current) {
        this._audioEl.volume = this.muted ? 0 : clamp(this.volume * this._current.volume, 0, 1);
      }
    }

    unlock() {
      if (this._unlocked || typeof Audio === 'undefined') return;
      var self = this;
      try {
        var a = (!this._isPlaying && this._sharedAudio) ? this._sharedAudio : new Audio();
        a.volume = 0;
        a.playsInline = true;
        a.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
        var p = a.play();
        if (p && typeof p.then === 'function') {
          p.then(function () {
            self._unlocked = true;
            try { if (a !== self._sharedAudio || !self._isPlaying) a.pause(); } catch (_) {}
          }).catch(function () {
            self._unlocked = false;
          });
        } else {
          this._unlocked = true;
        }
      } catch (_) {}
    }

    isPlaying() {
      return this._isPlaying;
    }

    getQueueLength() {
      return this._queue.length;
    }

    clear() {
      this._queue.length = 0;
      this._clearGapTimer();
      this._teardownCurrent(true);
      this._setDucked(false);
    }

    _setDucked(ducked) {
      if (this._isDucked === ducked) return;
      this._isDucked = ducked;
      if (ducked && this._onDuckStart) {
        this._onDuckStart();
      } else if (!ducked && this._onDuckEnd) {
        this._onDuckEnd();
      }
    }

    _clearSafetyTimer() {
      if (this._safetyTimer !== null) {
        clearTimeout(this._safetyTimer);
        this._safetyTimer = null;
      }
    }

    _clearGapTimer() {
      if (this._gapTimer !== null) {
        clearTimeout(this._gapTimer);
        this._gapTimer = null;
      }
    }

    _teardownCurrent(aborted) {
      this._clearSafetyTimer();
      var prev = this._current;
      var audio = this._audioEl;
      var blobUrl = this._activeBlobUrl;
      this._current = null;
      this._audioEl = null;
      this._activeBlobUrl = null;
      this._isPlaying = false;

      if (blobUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        try { URL.revokeObjectURL(blobUrl); } catch (_) {}
      }

      if (audio) {
        try {
          audio.onended = null;
          audio.onerror = null;
          audio.onabort = null;
          audio.pause();
          try { audio.currentTime = 0; } catch (_) {}
        } catch (_) {
          // Ignore media element cleanup errors
        }
      }

      if (prev && prev.onEnd) {
        try {
          prev.onEnd({ aborted: Boolean(aborted), item: prev });
        } catch (_) {
          // Isolate callback errors
        }
      }
    }

    _pump() {
      if (this._isPlaying || this._gapTimer) return;
      if (this._queue.length === 0) {
        this._setDucked(false);
        return;
      }

      var next = this._queue.shift();
      this._playItem(next);
    }

    _playItem(item) {
      var self = this;

      // Headless / non-browser fallback: never deadlock
      if (typeof Audio === 'undefined') {
        if (item.onStart) {
          try { item.onStart({ item: item }); } catch (_) {}
        }
        if (item.onEnd) {
          try { item.onEnd({ aborted: false, item: item }); } catch (_) {}
        }
        this._scheduleNext(item.gapMs);
        return;
      }

      this._current = item;
      this._isPlaying = true;

      var audio = this._sharedAudio || new Audio();
      audio.preload = 'auto';
      audio.playsInline = true;
      audio.src = item.src;
      audio.volume = this.muted ? 0 : clamp(this.volume * item.volume, 0, 1);
      this._audioEl = audio;

      var settled = false;
      var triedBlobFallback = false;
      function finish(aborted) {
        if (settled) return;
        settled = true;
        var gap = item.gapMs;
        self._teardownCurrent(aborted);
        if (self._queue.length === 0) {
          self._setDucked(false);
        } else {
          self._scheduleNext(gap);
        }
      }

      function tryBlobFallback() {
        if (triedBlobFallback || settled || typeof fetch !== 'function' || typeof URL === 'undefined') {
          finish(true);
          return;
        }
        triedBlobFallback = true;
        fetch(item.src).then(function (r) {
          if (!r || !r.ok) throw new Error('fetch failed');
          return r.blob();
        }).then(function (blob) {
          if (settled) return;
          var blobUrl = URL.createObjectURL(blob);
          self._activeBlobUrl = blobUrl;
          audio.src = blobUrl;
          var p = audio.play();
          if (p && typeof p.catch === 'function') {
            p.catch(function () { finish(true); });
          }
        }).catch(function () {
          finish(true);
        });
      }

      audio.onended = function () { finish(false); };
      audio.onerror = function () { tryBlobFallback(); };
      audio.onabort = function () { finish(true); };

      // 6-second safety watchdog so autoplay blocks or stalled streams never deadlock the queue
      this._safetyTimer = setTimeout(function () {
        finish(true);
      }, this.safetyTimeoutMs);

      this._setDucked(true);
      if (item.onStart) {
        try { item.onStart({ item: item }); } catch (_) {}
      }

      try {
        var playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(function () {
            // Autoplay blocked or unsupported source — allow retry on next gesture and release queue
            self._unlocked = false;
            finish(true);
          });
        }
      } catch (_) {
        finish(true);
      }
    }

    _scheduleNext(gapMs) {
      var self = this;
      this._clearGapTimer();
      if (this._queue.length === 0) {
        this._setDucked(false);
        return;
      }
      var delay = Math.max(0, gapMs || 0);
      if (delay === 0) {
        this._pump();
        return;
      }
      this._gapTimer = setTimeout(function () {
        self._gapTimer = null;
        self._pump();
      }, delay);
    }
  }

  // ---------------------------------------------------------------------------
  // 2. SoundAndVoiceEngine — Procedural Supercell-Grade Web Audio SFX + VoiceQueue
  // ---------------------------------------------------------------------------
  class SoundAndVoiceEngine {
    /**
     * @param {Object} [options]
     * @param {number} [options.sfxVolume=0.85]
     * @param {number} [options.voiceVolume=1.0]
     * @param {number} [options.duckRatio=0.35] SFX gain multiplier while voiceover plays
     * @param {number} [options.voiceSafetyTimeoutMs=6000]
     */
    constructor(options) {
      var opts = options || {};
      this.sfxVolume = typeof opts.sfxVolume === 'number' ? clamp(opts.sfxVolume, 0, 1) : 0.85;
      this.voiceVolume = typeof opts.voiceVolume === 'number' ? clamp(opts.voiceVolume, 0, 1) : 1.0;
      this.duckRatio = typeof opts.duckRatio === 'number' ? clamp(opts.duckRatio, 0.05, 1) : 0.35;
      this.muted = false;
      this._isDucked = false;

      this._ctx = null;
      this._masterCompressor = null;
      this._masterGain = null;
      this._sfxBus = null;
      this._noiseBuffer = null;

      var self = this;
      this.voiceQueue = new VoiceQueue({
        safetyTimeoutMs: opts.voiceSafetyTimeoutMs || 9500,
        volume: this.voiceVolume,
        onDuckStart: function () { self._applyDucking(true); },
        onDuckEnd: function () { self._applyDucking(false); }
      });
    }

    /**
     * Lazily initializes and unlocks the Web Audio API context.
     * Safe to call on first user click/touch.
     * @returns {AudioContext|null}
     */
    unlock() {
      if (this.voiceQueue && typeof this.voiceQueue.unlock === 'function') this.voiceQueue.unlock();
      var ctx = this._ensureContext();
      if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        try {
          ctx.resume().catch(function () {});
        } catch (_) {}
      }
      return ctx;
    }

    _ensureContext() {
      if (this._ctx) {
        if (this._ctx.state === 'suspended' && typeof this._ctx.resume === 'function') {
          try {
            this._ctx.resume().catch(function () {});
          } catch (_) {}
        }
        return this._ctx;
      }

      var AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;

      try {
        var ctx = new AudioCtx();
        var comp = ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-10, ctx.currentTime);
        comp.knee.setValueAtTime(14, ctx.currentTime);
        comp.ratio.setValueAtTime(6, ctx.currentTime);
        comp.attack.setValueAtTime(0.003, ctx.currentTime);
        comp.release.setValueAtTime(0.16, ctx.currentTime);

        var masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(this.muted ? 0 : 1.0, ctx.currentTime);

        var sfxBus = ctx.createGain();
        var targetSfx = this.sfxVolume * (this._isDucked ? this.duckRatio : 1.0);
        sfxBus.gain.setValueAtTime(targetSfx, ctx.currentTime);

        sfxBus.connect(comp);
        comp.connect(masterGain);
        masterGain.connect(ctx.destination);

        this._ctx = ctx;
        this._masterCompressor = comp;
        this._masterGain = masterGain;
        this._sfxBus = sfxBus;
        this._noiseBuffer = this._createNoiseBuffer(ctx, 2.0);
        return ctx;
      } catch (_) {
        return null;
      }
    }

    _createNoiseBuffer(ctx, durationSec) {
      var length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
      var buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    _applyDucking(ducked) {
      this._isDucked = Boolean(ducked);
      if (!this._ctx || !this._sfxBus) return;
      var now = this._ctx.currentTime;
      var target = this.sfxVolume * (this._isDucked ? this.duckRatio : 1.0);
      var timeConstant = this._isDucked ? 0.045 : 0.14;
      try {
        this._sfxBus.gain.cancelScheduledValues(now);
        this._sfxBus.gain.setTargetAtTime(target, now, timeConstant);
      } catch (_) {
        this._sfxBus.gain.value = target;
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      this.voiceQueue.setMuted(this.muted);
      if (this._ctx && this._masterGain) {
        var now = this._ctx.currentTime;
        this._masterGain.gain.cancelScheduledValues(now);
        this._masterGain.gain.setTargetAtTime(this.muted ? 0 : 1.0, now, 0.02);
      }
    }

    isMuted() {
      return this.muted;
    }

    setSfxVolume(vol) {
      this.sfxVolume = clamp(Number(vol) || 0, 0, 1);
      this._applyDucking(this._isDucked);
    }

    setVoiceVolume(vol) {
      this.voiceVolume = clamp(Number(vol) || 0, 0, 1);
      this.voiceQueue.setVolume(this.voiceVolume);
    }

    // Convenience proxy methods for voice playback
    playVoice(src, options) {
      return this.voiceQueue.enqueue(src, options);
    }

    playKOExchange(attackerSrc, victimSrc, options) {
      return this.voiceQueue.enqueueKOExchange(attackerSrc, victimSrc, options);
    }

    // -------------------------------------------------------------------------
    // Internal Synthesis Primitives
    // -------------------------------------------------------------------------
    _playTone(opts) {
      var ctx = this._ctx;
      if (!ctx || !this._sfxBus) return;

      var t0 = opts.time !== undefined ? opts.time : ctx.currentTime;
      var dur = Math.max(0.015, opts.duration || 0.15);
      var attack = Math.min(dur * 0.4, opts.attack !== undefined ? opts.attack : 0.006);
      var peak = opts.gain !== undefined ? opts.gain : 0.25;

      var osc = ctx.createOscillator();
      osc.type = opts.type || 'sine';
      osc.frequency.setValueAtTime(Math.max(20, opts.freq || 440), t0);
      if (opts.endFreq !== undefined) {
        var targetFreq = Math.max(20, opts.endFreq);
        if (opts.linearPitch) {
          osc.frequency.linearRampToValueAtTime(targetFreq, t0 + (opts.pitchDur || dur));
        } else {
          osc.frequency.exponentialRampToValueAtTime(targetFreq, t0 + (opts.pitchDur || dur));
        }
      }
      if (opts.detune) {
        osc.detune.setValueAtTime(opts.detune, t0);
      }

      var env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(peak, t0 + attack);
      if (opts.hold && opts.hold > 0) {
        env.gain.setValueAtTime(peak, t0 + attack + opts.hold);
      }
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      var lastNode = osc;
      if (opts.filterType) {
        var flt = ctx.createBiquadFilter();
        flt.type = opts.filterType;
        flt.frequency.setValueAtTime(opts.filterFreq || 1200, t0);
        if (opts.filterEndFreq !== undefined) {
          flt.frequency.exponentialRampToValueAtTime(Math.max(40, opts.filterEndFreq), t0 + dur);
        }
        if (opts.filterQ !== undefined) {
          flt.Q.setValueAtTime(opts.filterQ, t0);
        }
        lastNode.connect(flt);
        lastNode = flt;
      }

      lastNode.connect(env);
      env.connect(this._sfxBus);

      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    }

    _playNoise(opts) {
      var ctx = this._ctx;
      if (!ctx || !this._sfxBus || !this._noiseBuffer) return;

      var t0 = opts.time !== undefined ? opts.time : ctx.currentTime;
      var dur = Math.max(0.01, opts.duration || 0.08);
      var attack = Math.min(dur * 0.4, opts.attack !== undefined ? opts.attack : 0.003);
      var peak = opts.gain !== undefined ? opts.gain : 0.2;

      var src = ctx.createBufferSource();
      src.buffer = this._noiseBuffer;
      var maxOffset = Math.max(0, this._noiseBuffer.duration - dur - 0.05);
      var offset = maxOffset > 0 ? Math.random() * maxOffset : 0;

      var flt = ctx.createBiquadFilter();
      flt.type = opts.filterType || 'bandpass';
      flt.frequency.setValueAtTime(opts.filterFreq || 1500, t0);
      if (opts.filterEndFreq !== undefined) {
        flt.frequency.exponentialRampToValueAtTime(Math.max(40, opts.filterEndFreq), t0 + dur);
      }
      flt.Q.setValueAtTime(opts.filterQ !== undefined ? opts.filterQ : 1.5, t0);

      var env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(peak, t0 + attack);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      src.connect(flt);
      flt.connect(env);
      env.connect(this._sfxBus);

      src.start(t0, offset, dur + 0.02);
    }

    _playBrassNote(freq, t0, dur, peakGain, brightness) {
      var ctx = this._ensureContext();
      if (!ctx || !this._sfxBus || this.muted) return;
      var bright = brightness || 2200;
      var detunes = [-7, 0, 7];
      var atk = Math.min(0.035, dur * 0.2);
      var hold = dur * 0.35;
      var relStart = t0 + Math.max(atk, atk + hold);
      var endT = t0 + Math.max(dur, atk + 0.02);

      var flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(bright, t0);
      flt.frequency.exponentialRampToValueAtTime(Math.max(280, bright * 0.35), endT);
      flt.Q.setValueAtTime(1.8, t0);

      var env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(Math.max(0.0002, peakGain), t0 + atk);
      if (relStart > t0 + atk) {
        env.gain.setValueAtTime(Math.max(0.0002, peakGain), relStart);
      }
      env.gain.exponentialRampToValueAtTime(0.0001, endT);

      flt.connect(env);
      env.connect(this._sfxBus);

      for (var i = 0; i < detunes.length; i++) {
        var osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t0);
        osc.detune.setValueAtTime(detunes[i], t0);
        osc.connect(flt);
        osc.start(t0);
        osc.stop(endT + 0.02);
      }
    }

    // -------------------------------------------------------------------------
    // Public Procedural SFX Library (12 AAA Sounds)
    // -------------------------------------------------------------------------

    /**
     * Crisp wooden/tactile Clash-of-Clans style UI pop.
     */
    playUiClick() {
      var ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      var t = ctx.currentTime;

      // Tactile wooden pop body
      this._playTone({
        type: 'triangle',
        freq: 560,
        endFreq: 210,
        pitchDur: 0.036,
        time: t,
        duration: 0.055,
        attack: 0.002,
        gain: 0.32
      });

      // Crisp woody click transient
      this._playTone({
        type: 'sine',
        freq: 1420,
        endFreq: 760,
        pitchDur: 0.018,
        time: t,
        duration: 0.024,
        attack: 0.001,
        gain: 0.16
      });

      this._playNoise({
        time: t,
        duration: 0.018,
        attack: 0.001,
        gain: 0.12,
        filterType: 'bandpass',
        filterFreq: 2400,
        filterQ: 3.2
      });
    }

    /**
     * Epic cinematic brass + dhol swell for match start / lobby launch.
     */
    playLobbyStart() {
      var ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      var t = ctx.currentTime;

      // Dhol double-hit intro (Boom - Da-Boom!)
      var dholHits = [
        { dt: 0.0, f0: 115, f1: 54, g: 0.48, dur: 0.26 },
        { dt: 0.18, f0: 195, f1: 110, g: 0.32, dur: 0.14 },
        { dt: 0.30, f0: 122, f1: 48, g: 0.56, dur: 0.38 }
      ];
      for (var i = 0; i < dholHits.length; i++) {
        var h = dholHits[i];
        this._playTone({
          type: 'sine',
          freq: h.f0,
          endFreq: h.f1,
          pitchDur: h.dur * 0.65,
          time: t + h.dt,
          duration: h.dur,
          attack: 0.004,
          gain: h.g
        });
        this._playNoise({
          time: t + h.dt,
          duration: 0.045,
          attack: 0.002,
          gain: h.g * 0.32,
          filterType: 'bandpass',
          filterFreq: 950,
          filterQ: 1.4
        });
      }

      // Cinematic brass swell (D3 - A3 - D4 - F#4)
      var chord = [146.83, 220.0, 293.66, 369.99];
      for (var c = 0; c < chord.length; c++) {
        this._playTone({
          type: 'sawtooth',
          freq: chord[c],
          detune: (c % 2 === 0 ? -5 : 5),
          time: t + 0.08,
          duration: 1.18,
          attack: 0.34,
          hold: 0.25,
          gain: 0.12,
          filterType: 'lowpass',
          filterFreq: 260,
          filterEndFreq: 2600,
          filterQ: 1.6
        });
      }

      // Shimmering cymbal wash crest
      this._playNoise({
        time: t + 0.28,
        duration: 0.95,
        attack: 0.18,
        gain: 0.11,
        filterType: 'highpass',
        filterFreq: 4200,
        filterEndFreq: 2600,
        filterQ: 0.8
      });
    }

    /**
     * Realistic multi-hit plastic dice cup rattle.
     */
    playDiceCupShake() {
      var ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      var t = ctx.currentTime;

      var style = Math.floor(Math.random() * 3);
      var hits = style === 0 ? 6 : (style === 1 ? 5 : 7);
      var pitchShift = style === 0 ? 1.0 : (style === 1 ? 0.84 : 1.18);
      var cursor = 0;
      for (var i = 0; i < hits; i++) {
        var intensity = 0.72 + Math.random() * 0.28;
        var baseFreq = (1550 + Math.random() * 1450) * pitchShift;

        // Hollow plastic rattle burst
        this._playNoise({
          time: t + cursor,
          duration: 0.028 + Math.random() * 0.015,
          attack: 0.002,
          gain: 0.22 * intensity,
          filterType: 'bandpass',
          filterFreq: baseFreq,
          filterQ: 4.5
        });

        // Sharp acrylic die clack
        this._playTone({
          type: 'triangle',
          freq: baseFreq * 1.15,
          endFreq: baseFreq * 0.62,
          pitchDur: 0.018,
          time: t + cursor,
          duration: 0.024,
          attack: 0.001,
          gain: 0.12 * intensity
        });

        cursor += 0.036 + Math.random() * 0.026;
      }
    }

    /**
     * Tactile wooden board thud when dice lands, with extra golden shimmer if val === 6.
     * @param {number} val Rolled dice value (1..6)
     */
    playDiceLand(val) {
      var ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      var t = ctx.currentTime;

      // Natural pitch variation per board landing so dice never sound identical
      var landJitter = 0.90 + Math.random() * 0.22;
      this._playTone({
        type: 'sine',
        freq: 162 * landJitter,
        endFreq: 56 * landJitter,
        pitchDur: 0.075,
        time: t,
        duration: 0.11,
        attack: 0.002,
        gain: 0.42
      });

      this._playNoise({
        time: t,
        duration: 0.026,
        attack: 0.001,
        gain: 0.22,
        filterType: 'bandpass',
        filterFreq: 1850 * landJitter,
        filterQ: 2.8
      });
      this._playTone({
        type: 'triangle',
        freq: 960 * landJitter,
        endFreq: 510 * landJitter,
        pitchDur: 0.016,
        time: t + 0.045,
        duration: 0.024,
        attack: 0.001,
        gain: 0.14
      });

      // 4 distinct celebratory Chokka (6) SFX fanfares so rolling a 6 always feels fresh!
      if (val === 6) {
        var variant = Math.floor(Math.random() * 4);
        var scales = [
          [1046.5, 1318.51, 1567.98, 2093.0],   // Classic golden C6 arpeggio
          [880.0, 1108.73, 1318.51, 1760.0],    // Warm festive A5 chime
          [587.33, 880.0, 1174.66, 1760.0],     // Heroic brass D5-A5-D6 punch
          [783.99, 987.77, 1174.66, 1567.98, 1975.53] // Playful kalimba G5 trill
        ];
        var sparkleNotes = scales[variant];
        var waveType = variant === 2 ? 'sawtooth' : (variant === 3 ? 'triangle' : 'sine');
        var stepGap = variant === 3 ? 0.036 : 0.046;
        for (var i = 0; i < sparkleNotes.length; i++) {
          var st = t + 0.035 + i * stepGap;
          this._playTone({
            type: waveType,
            freq: sparkleNotes[i],
            time: st,
            duration: variant === 2 ? 0.24 : 0.30,
            attack: 0.004,
            gain: variant === 2 ? 0.08 : 0.14,
            filterType: variant === 2 ? 'lowpass' : undefined,
            filterFreq: variant === 2 ? 2400 : undefined
          });
          this._playTone({
            type: 'triangle',
            freq: sparkleNotes[i] * 2,
            time: st,
            duration: 0.16,
            attack: 0.003,
            gain: 0.055
          });
        }
        // Subtle tabla/dholka accent on variants 1 & 2
        if (variant === 1 || variant === 2) {
          this._playTone({ type: 'sine', freq: 240, endFreq: 115, pitchDur: 0.09, time: t + 0.06, duration: 0.13, attack: 0.002, gain: 0.24 });
        }
      }
    }

    /**
     * Bouncy pitched marimba/woodblock hop tailored to the character's acoustic personality.
     * @param {number} stepIdx Zero-based hop index in the current move
     * @param {Object} [profile] { pitchMult, timbre, bassBoost }
     */
    playCharacterHop(stepIdx, profile) {
      var ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      var t = ctx.currentTime;

      var prof = profile || {};
      var pitchMult = clamp((typeof prof.pitchMult === 'number' ? prof.pitchMult : 1.0) * (0.96 + Math.random() * 0.08), 0.5, 2.0);
      var timbre = String(prof.timbre || 'warm').toLowerCase();
      var rawBass = typeof prof.bassBoost === 'number' ? prof.bassBoost : 0;
      var bassAmt = rawBass > 1 ? clamp(rawBass / 12, 0, 1) : clamp(rawBass, 0, 1);

      // Cheerful pentatonic climb across steps
      var scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
      var idx = Math.abs(Math.floor(stepIdx || 0)) % scale.length;
      var freq = scale[idx] * pitchMult;

      // Map timbre to oscillator shape & overtone signature
      var bodyType = 'triangle';
      var overtoneRatio = 3.98; // classic marimba 4th partial
      var overtoneGain = 0.09;
      var filterFreq = 2600;

      if (timbre === 'bright' || timbre === 'bouncy') {
        bodyType = 'sine';
        overtoneRatio = 3.0;
        overtoneGain = 0.12;
        filterFreq = 4200;
      } else if (timbre === 'woody' || timbre === 'woodblock') {
        bodyType = 'triangle';
        overtoneRatio = 2.76;
        overtoneGain = 0.14;
        filterFreq = 2200;
      } else if (timbre === 'metallic' || timbre === 'crisp') {
        bodyType = 'triangle';
        overtoneRatio = 2.41;
        overtoneGain = 0.15;
        filterFreq = 4800;
      } else if (timbre === 'reedy' || timbre === 'comic') {
        bodyType = 'sawtooth';
        overtoneRatio = 2.0;
        overtoneGain = 0.08;
        filterFreq = 1900;
      } else if (timbre === 'deep' || timbre === 'heavy') {
        bodyType = 'triangle';
        overtoneRatio = 2.0;
        overtoneGain = 0.07;
        filterFreq = 1400;
      }

      // Main marimba/woodblock bounce with snappy pitch-up "boing" attack
      this._playTone({
        type: bodyType,
        freq: freq * 1.16,
        endFreq: freq,
        pitchDur: 0.024,
        time: t,
        duration: 0.125,
        attack: 0.002,
        gain: 0.28,
        filterType: 'lowpass',
        filterFreq: filterFreq
      });

      // Harmonic wood/marimba knock overtone
      this._playTone({
        type: 'sine',
        freq: Math.min(7500, freq * overtoneRatio),
        time: t,
        duration: 0.042,
        attack: 0.001,
        gain: overtoneGain
      });

      // Optional bassBoost sub-body thump for heavier characters
      if (bassAmt > 0.02) {
        this._playTone({
          type: 'sine',
          freq: Math.max(55, freq * 0.25),
          endFreq: Math.max(42, freq * 0.15),
          pitchDur: 0.06,
          time: t,
          duration: 0.095,
          attack: 0.002,
          gain: 0.26 * bassAmt
        });
      }
    }

    /**
     * Warm golden harp/bell shimmer when landing on a star / safe stop.
     */
    playSafeStop() {
      var ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      var t = ctx.currentTime;

      var safeScales = [
        [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66],
        [440.0, 554.37, 659.25, 880.0, 1108.73],
        [349.23, 440.0, 523.25, 698.46, 880.0, 1046.5]
      ];
      var notes = safeScales[Math.floor(Math.random() * safeScales.length)];
      for (var i = 0; i < notes.length; i++) {
        var nt = t + i * 0.038;
        this._playTone({
          type: 'triangle',
          freq: notes[i],
          time: nt,
          duration: 0.42,
          attack: 0.005,
          gain: 0.14
        });
        this._playTone({
          type: 'sine',
          freq: notes[i] * 2,
          time: nt,
          duration: 0.28,
          attack: 0.004,
          gain: 0.06
        });
      }
    }

    /**
     * Heavy metallic iron-chain clank + resonant shield hum for Jora (double-token) lock.
     */
    playJoraLock() {
      var ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      var t = ctx.currentTime;

      // Two staggered iron-chain metallic clanks
      var clanks = [0.0, 0.085];
      var partials = [415, 678, 1135, 1870];
      for (var c = 0; c < clanks.length; c++) {
        var ct = t + clanks[c];
        var scale = c === 0 ? 0.85 : 1.05;
        for (var p = 0; p < partials.length; p++) {
          this._playTone({
            type: 'square',
            freq: partials[p] * scale,
            endFreq: partials[p] * scale * 0.96,
            time: ct,
            duration: 0.14 - p * 0.02,
            attack: 0.001,
            gain: 0.075 / (p + 1),
            filterType: 'bandpass',
            filterFreq: partials[p] * scale,
            filterQ: 5.5
          });
        }
        this._playNoise({
          time: ct,
          duration: 0.055,
          attack: 0.001,
          gain: 0.22,
          filterType: 'bandpass',
          filterFreq: 2600,
          filterQ: 3.0
        });
      }

      // Heavy lock-in thud
      this._playTone({
        type: 'sine',
        freq: 140,
        endFreq: 52,
        pitchDur: 0.12,
        time: t + 0.085,
        duration: 0.22,
        attack: 0.003,
        gain: 0.36
      });

      // Resonant armored shield hum
      var humFreqs = [110, 165, 220];
      for (var h = 0; h < humFreqs.length; h++) {
        this._playTone({
          type: 'sawtooth',
          freq: humFreqs[h],
          time: t + 0.1,
          duration: 0.62,
          attack: 0.08,
          gain: 0.085 / (h + 1),
          filterType: 'lowpass',
          filterFreq: 680,
          filterEndFreq: 220,
          filterQ: 2.5
        });
      }
    }

    /**
     * Crisp warm marimba turn-ready chime when a human player's turn begins.
     */
    playTurnChime() {
      var ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      var t = ctx.currentTime;
      this._playTone({ type: 'sine', freq: 523.25, time: t, duration: 0.14, attack: 0.004, gain: 0.11 });
      this._playTone({ type: 'triangle', freq: 783.99, time: t + 0.055, duration: 0.22, attack: 0.004, gain: 0.13 });
    }

    /**
     * Celebratory tactile pop + sparkle when a token emerges from the home yard on a 6!
     */
    playTokenEmerge() {
      var ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      var t = ctx.currentTime;
      this._playTone({ type: 'sine', freq: 290, freqEnd: 680, time: t, duration: 0.16, attack: 0.005, gain: 0.19 });
      this._playTone({ type: 'triangle', freq: 880, time: t + 0.07, duration: 0.22, attack: 0.004, gain: 0.12 });
      this._playTone({ type: 'sine', freq: 1174.66, time: t + 0.13, duration: 0.28, attack: 0.004, gain: 0.10 });
    }

    /**
     * Bright arcade power-up chord when stacking 2+ bonus rolls (e.g. Six + Cut!).
     */
    playBonusStack() {
      var ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      var t = ctx.currentTime;
      var chord = [523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < chord.length; i++) {
        this._playTone({ type: 'triangle', freq: chord[i], time: t + i * 0.045, duration: 0.34, attack: 0.005, gain: 0.14 });
      }
    }

    /**
     * Snappy UI card pop sound when the 2v2 / Jora choice popup opens.
     */
    playChoicePopup() {
      var ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      var t = ctx.currentTime;
      this._playTone({ type: 'sine', freq: 440, freqEnd: 660, time: t, duration: 0.09, attack: 0.003, gain: 0.12 });
      this._playTone({ type: 'triangle', freq: 880, time: t + 0.04, duration: 0.11, attack: 0.003, gain: 0.07 });
    }

    /**
     * Crystalline shield clink when landing peacefully on a mixed-player safe stoppage.
     */
    playShieldClink() {
      var ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      var t = ctx.currentTime;
      this._playTone({ type: 'sine', freq: 1046.5, time: t, duration: 0.28, attack: 0.003, gain: 0.13 });
      this._playTone({ type: 'triangle', freq: 1567.98, time: t + 0.04, duration: 0.32, attack: 0.003, gain: 0.09 });
    }

    /**
     * Rising tension sparkle chime when entering the home stretch.
     */
    playHomeStretch() {
      var ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      var t = ctx.currentTime;

      var notes = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66]; // D5 E5 F#5 A5 B5 D6
      var cursor = 0;
      for (var i = 0; i < notes.length; i++) {
        this._playTone({
          type: 'sine',
          freq: notes[i],
          time: t + cursor,
          duration: 0.36,
          attack: 0.004,
          gain: 0.15
        });
        this._playTone({
          type: 'triangle',
          freq: notes[i] * 2.0,
          time: t + cursor,
          duration: 0.22,
          attack: 0.003,
          gain: 0.055
        });
        cursor += Math.max(0.036, 0.068 - i * 0.006);
      }

      // Airy rising tension shimmer
      this._playNoise({
        time: t,
        duration: 0.45,
        attack: 0.16,
        gain: 0.075,
        filterType: 'bandpass',
        filterFreq: 1600,
        filterEndFreq: 5200,
        filterQ: 2.2
      });
    }

    /**
     * Triumphant sitar/marimba ascending fanfare when a token reaches Home (Paka!).
     */
    playPaka() {
      var ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      var t = ctx.currentTime;

      // Ascending celebratory phrase (C5 -> E5 -> G5 -> A5 -> C6)
      var melody = [
        { f: 523.25, dt: 0.00, dur: 0.18 },
        { f: 659.25, dt: 0.09, dur: 0.18 },
        { f: 783.99, dt: 0.18, dur: 0.20 },
        { f: 880.00, dt: 0.27, dur: 0.22 },
        { f: 1046.50, dt: 0.37, dur: 0.65 }
      ];

      for (var i = 0; i < melody.length; i++) {
        var m = melody[i];
        var nt = t + m.dt;

        // Marimba bright percussive body
        this._playTone({
          type: 'triangle',
          freq: m.f,
          time: nt,
          duration: m.dur,
          attack: 0.003,
          gain: 0.22
        });

        // Sitar-inspired resonant buzzy pluck with slight upward meend glide
        this._playTone({
          type: 'sawtooth',
          freq: m.f * 0.96,
          endFreq: m.f,
          pitchDur: 0.035,
          time: nt,
          duration: m.dur * 1.15,
          attack: 0.004,
          gain: 0.11,
          filterType: 'bandpass',
          filterFreq: Math.min(3600, m.f * 2.4),
          filterQ: 3.8
        });
      }

      // Final triumphant chord bloom
      var bloom = [523.25, 659.25, 783.99, 1046.5];
      for (var b = 0; b < bloom.length; b++) {
        this._playTone({
          type: 'sine',
          freq: bloom[b],
          time: t + 0.37,
          duration: 0.72,
          attack: 0.015,
          gain: 0.11
        });
      }
    }

    /**
     * Cinematic multi-layered KO punch:
     * Sub-bass drop + whip crack + shatter + 3-hit dramatic Dhallywood brass sting!
     * @param {boolean} [isDouble=false] Extra-massive layering for Jora / double KO
     */
    playMegaStrike(isDouble) {
      var ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      var t = ctx.currentTime;
      var boost = isDouble ? 1.2 : 1.0;

      // Layer 1: Massive sub-bass impact drop
      this._playTone({
        type: 'sine',
        freq: isDouble ? 150 : 130,
        endFreq: 30,
        pitchDur: 0.38,
        time: t,
        duration: 0.46,
        attack: 0.003,
        gain: clamp(0.65 * boost, 0, 0.85)
      });

      // Layer 2: Razor-sharp whip crack
      this._playNoise({
        time: t,
        duration: 0.065,
        attack: 0.002,
        gain: 0.34,
        filterType: 'bandpass',
        filterFreq: 700,
        filterEndFreq: 4800,
        filterQ: 2.0
      });
      this._playNoise({
        time: t + 0.045,
        duration: 0.025,
        attack: 0.001,
        gain: 0.44,
        filterType: 'highpass',
        filterFreq: 2600,
        filterQ: 1.2
      });

      // Layer 3: Crystalline / armor shatter burst
      var shards = isDouble ? 10 : 7;
      for (var s = 0; s < shards; s++) {
        var st = t + 0.03 + Math.random() * 0.14;
        var sf = 2100 + Math.random() * 4200;
        this._playTone({
          type: 'triangle',
          freq: sf,
          endFreq: sf * 0.72,
          time: st,
          duration: 0.06 + Math.random() * 0.08,
          attack: 0.001,
          gain: 0.085
        });
      }
      this._playNoise({
        time: t + 0.035,
        duration: 0.16,
        attack: 0.002,
        gain: 0.24,
        filterType: 'bandpass',
        filterFreq: 3200,
        filterEndFreq: 1400,
        filterQ: 1.5
      });

      // Layer 4: 3-hit dramatic Dhallywood brass sting! (DUM! DUM! DAAAAM!)
      var stings = [
        { dt: 0.14, freqs: [196.0, 293.66, 392.0], dur: 0.13, gain: 0.26 },
        { dt: 0.29, freqs: [185.0, 277.18, 369.99], dur: 0.14, gain: 0.28 },
        { dt: 0.45, freqs: [174.61, 261.63, 349.23, 523.25], dur: 0.52, gain: 0.34 }
      ];
      for (var k = 0; k < stings.length; k++) {
        var stg = stings[k];
        for (var f = 0; f < stg.freqs.length; f++) {
          this._playBrassNote(stg.freqs[f], t + stg.dt, stg.dur, stg.gain * boost * 0.55, isDouble ? 3000 : 2400);
        }
        // Timpani/dhol punch under each brass hit
        this._playTone({
          type: 'sine',
          freq: 110,
          endFreq: 48,
          pitchDur: 0.1,
          time: t + stg.dt,
          duration: 0.16,
          attack: 0.003,
          gain: 0.28
        });
      }
    }

    /**
     * Comedic wah-wah-waaah brass slide for three consecutive 6s cancellation.
     */
    playThreeSixCancel() {
      var ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      var t = ctx.currentTime;

      var steps = [
        { f: 466.16, endF: 452.0, dt: 0.00, dur: 0.22 }, // Bb4
        { f: 440.00, endF: 426.0, dt: 0.24, dur: 0.22 }, // A4
        { f: 415.30, endF: 402.0, dt: 0.48, dur: 0.22 }, // Ab4
        { f: 392.00, endF: 332.0, dt: 0.72, dur: 0.62 }  // G4 -> droop
      ];

      for (var i = 0; i < steps.length; i++) {
        var st = steps[i];
        var nt = t + st.dt;
        var isLast = i === steps.length - 1;

        var osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(st.f, nt);
        osc.frequency.exponentialRampToValueAtTime(st.endF, nt + st.dur);

        // Comedic wobble LFO on final waaah
        if (isLast) {
          var lfo = ctx.createOscillator();
          var lfoGain = ctx.createGain();
          lfo.frequency.setValueAtTime(6.2, nt);
          lfoGain.gain.setValueAtTime(9.5, nt);
          lfo.connect(lfoGain);
          lfoGain.connect(osc.frequency);
          lfo.start(nt);
          lfo.stop(nt + st.dur + 0.05);
        }

        // Muted trombone "wah" filter
        var flt = ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.Q.setValueAtTime(3.6, nt);
        flt.frequency.setValueAtTime(520, nt);
        flt.frequency.linearRampToValueAtTime(1450, nt + st.dur * 0.35);
        flt.frequency.exponentialRampToValueAtTime(420, nt + st.dur);

        var env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, nt);
        env.gain.linearRampToValueAtTime(0.32, nt + 0.03);
        env.gain.setValueAtTime(0.28, nt + st.dur * 0.75);
        env.gain.exponentialRampToValueAtTime(0.0001, nt + st.dur);

        osc.connect(flt);
        flt.connect(env);
        env.connect(this._sfxBus);

        osc.start(nt);
        osc.stop(nt + st.dur + 0.04);
      }
    }

    /**
     * Full celebratory chord fanfare + firework pops for Victory!
     */
    playVictoryFanfare() {
      var ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      var t = ctx.currentTime;

      // Celebratory dhol roll
      for (var r = 0; r < 5; r++) {
        this._playTone({
          type: 'sine',
          freq: 118 + r * 8,
          endFreq: 56,
          pitchDur: 0.08,
          time: t + r * 0.085,
          duration: 0.12,
          attack: 0.002,
          gain: 0.24 + r * 0.03
        });
      }

      // Heroic fanfare melody (C5 -> E5 -> G5 -> C6)
      var fanfare = [
        { f: 523.25, dt: 0.00, dur: 0.16 },
        { f: 659.25, dt: 0.15, dur: 0.16 },
        { f: 783.99, dt: 0.30, dur: 0.22 },
        { f: 1046.50, dt: 0.52, dur: 1.05 }
      ];
      for (var i = 0; i < fanfare.length; i++) {
        var note = fanfare[i];
        this._playBrassNote(note.f, t + note.dt, note.dur, 0.24, 3000);
        this._playTone({
          type: 'triangle',
          freq: note.f * 2,
          time: t + note.dt,
          duration: note.dur * 0.8,
          attack: 0.005,
          gain: 0.09
        });
      }

      // Grand C major 9th chord swell
      var grandChord = [261.63, 329.63, 392.0, 523.25, 587.33];
      for (var c = 0; c < grandChord.length; c++) {
        this._playBrassNote(grandChord[c], t + 0.52, 1.25, 0.16, 2600);
      }

      // Staggered celebratory firework whistles + crackle pops
      var fireworks = [0.78, 1.12, 1.48, 1.82];
      for (var fw = 0; fw < fireworks.length; fw++) {
        var ft = t + fireworks[fw];
        // Quick rising whistle
        this._playTone({
          type: 'sine',
          freq: 720 + fw * 90,
          endFreq: 2100 + fw * 140,
          time: ft - 0.14,
          duration: 0.13,
          attack: 0.01,
          gain: 0.06
        });
        // Pop burst
        this._playTone({
          type: 'sine',
          freq: 170,
          endFreq: 48,
          pitchDur: 0.07,
          time: ft,
          duration: 0.11,
          attack: 0.002,
          gain: 0.28
        });
        this._playNoise({
          time: ft,
          duration: 0.24,
          attack: 0.003,
          gain: 0.2,
          filterType: 'bandpass',
          filterFreq: 2800 + fw * 350,
          filterEndFreq: 1100,
          filterQ: 1.4
        });
        // Sparkle crackles
        for (var sp = 0; sp < 4; sp++) {
          this._playTone({
            type: 'sine',
            freq: 2400 + Math.random() * 2600,
            time: ft + 0.04 + Math.random() * 0.18,
            duration: 0.05,
            attack: 0.001,
            gain: 0.06
          });
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 3. VFXEngine — Pooled Lightweight Canvas 2D Particle & Board FX System
  // ---------------------------------------------------------------------------
  class VFXEngine {
    /**
     * @param {Object} [options]
     * @param {number} [options.maxParticles=220]
     * @param {number} [options.maxShockwaves=24]
     * @param {number} [options.maxFloatingTexts=24]
     * @param {number} [options.maxTrajectories=12]
     */
    constructor(options) {
      var opts = options || {};
      var maxParticles = opts.maxParticles || 220;
      var maxShockwaves = opts.maxShockwaves || 24;
      var maxTexts = opts.maxFloatingTexts || 24;
      var maxTraj = opts.maxTrajectories || 12;

      this._particles = [];
      for (var i = 0; i < maxParticles; i++) {
        this._particles.push({
          active: false,
          kind: 'dot', // 'dust' | 'star' | 'sparkle' | 'fire' | 'smoke'
          x: 0, y: 0,
          vx: 0, vy: 0,
          gravity: 0,
          drag: 0.94,
          size: 4,
          endSize: 0,
          rotation: 0,
          vRot: 0,
          age: 0,
          life: 0.5,
          color: '#ffffff',
          secondaryColor: '#ffd700',
          alpha: 1
        });
      }

      this._shockwaves = [];
      for (var s = 0; s < maxShockwaves; s++) {
        this._shockwaves.push({
          active: false,
          gx: 0, gy: 0,
          color: '#ffd700',
          maxRadius: 2.0,
          isPixelRadius: false,
          age: 0,
          life: 0.45,
          lineWidth: 5
        });
      }

      this._texts = [];
      for (var t = 0; t < maxTexts; t++) {
        this._texts.push({
          active: false,
          gx: 0, gy: 0,
          text: '',
          color: '#ffeb3b',
          age: 0,
          life: 1.15,
          riseCells: 1.35
        });
      }

      this._trajectories = [];
      for (var k = 0; k < maxTraj; k++) {
        this._trajectories.push({
          active: false,
          fromX: 0, fromY: 0,
          toX: 0, toY: 0,
          arcHeight: 3.2,
          colorDef: null,
          age: 0,
          life: 0.72,
          spinRate: 18,
          emitAcc: 0,
          onArrive: null
        });
      }

      this._flash = {
        active: false,
        color: '#ffffff',
        alpha: 0,
        initialAlpha: 0,
        age: 0,
        life: 0.24
      };
    }

    _acquire(pool) {
      var oldest = pool[0];
      var maxAgeRatio = -1;
      for (var i = 0; i < pool.length; i++) {
        if (!pool[i].active) return pool[i];
        var ratio = pool[i].life > 0 ? pool[i].age / pool[i].life : 1;
        if (ratio > maxAgeRatio) {
          maxAgeRatio = ratio;
          oldest = pool[i];
        }
      }
      return oldest;
    }

    // -------------------------------------------------------------------------
    // Public Spawners
    // -------------------------------------------------------------------------

    /**
     * Spawns an expanding dual-ring shockwave at grid coordinates (gx, gy).
     * @param {number} gx
     * @param {number} gy
     * @param {string} [color='#ffd740']
     * @param {number} [maxRadius=2.0] Grid-cell units if <= 12, or pixels if > 12
     */
    spawnShockwave(gx, gy, color, maxRadius) {
      var sw = this._acquire(this._shockwaves);
      var r = typeof maxRadius === 'number' && maxRadius > 0 ? maxRadius : 2.0;
      sw.active = true;
      sw.gx = Number(gx) || 0;
      sw.gy = Number(gy) || 0;
      sw.color = color || '#ffd740';
      sw.maxRadius = r;
      sw.isPixelRadius = r > 12;
      sw.age = 0;
      sw.life = 0.46;
      sw.lineWidth = 5;
    }

    /**
     * Spawns crisp, high-contrast team-colored & gold-rimmed landing sparkles and ring around (gx, gy).
     * @param {number} gx
     * @param {number} gy
     * @param {string} [color='#d97706']
     */
    spawnDustPuff(gx, gy, color) {
      var count = 10;
      var x0 = Number(gx) || 0;
      var y0 = Number(gy) || 0;
      var baseColor = color || '#d97706';

      // Crisp team-colored landing ring
      this.spawnShockwave(x0, y0, baseColor, 0.88);

      for (var i = 0; i < count; i++) {
        var p = this._acquire(this._particles);
        var angle = (i / count) * Math.PI * 2 + randRange(-0.2, 0.2);
        var speed = randRange(0.95, 2.05);
        p.active = true;
        p.kind = 'sparkle';
        p.x = x0 + Math.cos(angle) * 0.12;
        p.y = y0 + Math.sin(angle) * 0.12;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed - 0.12;
        p.gravity = -0.25;
        p.drag = 0.87;
        p.size = randRange(0.11, 0.17);
        p.endSize = randRange(0.03, 0.06);
        p.rotation = randRange(0, Math.PI * 2);
        p.vRot = randRange(-3.5, 3.5);
        p.age = 0;
        p.life = randRange(0.28, 0.42);
        p.color = i % 2 === 0 ? baseColor : '#f59e0b';
        p.secondaryColor = '#fbbf24';
        p.alpha = 0.96;
      }
    }

    /**
     * Spawns spinning stars and bright sparkles bursting from (gx, gy).
     * @param {number} gx
     * @param {number} gy
     * @param {string} [color='#ffd740']
     * @param {number} [count=14]
     */
    spawnStarBurst(gx, gy, color, count) {
      var n = Math.max(1, Math.min(48, Math.floor(count || 14)));
      var x0 = Number(gx) || 0;
      var y0 = Number(gy) || 0;
      var baseColor = color || '#ffd740';

      for (var i = 0; i < n; i++) {
        var p = this._acquire(this._particles);
        var angle = (i / n) * Math.PI * 2 + randRange(-0.22, 0.22);
        var speed = randRange(1.4, 3.8);
        var isStar = i % 2 === 0;
        p.active = true;
        p.kind = isStar ? 'star' : 'sparkle';
        p.x = x0;
        p.y = y0;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed - randRange(0.3, 1.0);
        p.gravity = 3.2;
        p.drag = 0.93;
        p.size = isStar ? randRange(0.16, 0.28) : randRange(0.08, 0.16);
        p.endSize = 0.02;
        p.rotation = randRange(0, Math.PI * 2);
        p.vRot = randRange(-8, 8);
        p.age = 0;
        p.life = randRange(0.45, 0.78);
        p.color = i % 3 === 0 ? '#ffffff' : baseColor;
        p.secondaryColor = '#fff8e1';
        p.alpha = 1.0;
      }
    }

    /**
     * Spawns bouncy comic-style floating pop text on the board (supports Bangla & English).
     * @param {number} gx
     * @param {number} gy
     * @param {string} text
     * @param {string} [color='#ffeb3b']
     */
    spawnFloatingText(gx, gy, text, color) {
      if (text === undefined || text === null || text === '') return;
      var ft = this._acquire(this._texts);
      ft.active = true;
      ft.gx = Number(gx) || 0;
      ft.gy = Number(gy) || 0;
      ft.text = String(text);
      ft.color = color || '#ffeb3b';
      ft.age = 0;
      ft.life = 1.15;
      ft.riseCells = 1.35;
    }

    /**
     * Launches a knocked-out token spinning in a fiery, smoky arc back to its yard!
     * @param {{x:number,y:number}|number[]} fromXY Starting grid coordinates
     * @param {{x:number,y:number}|number[]} toXY Destination yard grid coordinates
     * @param {string|Object} colorDef Token color string or palette object
     * @param {Function} [onArrive] Optional callback invoked upon yard impact
     */
    spawnKOTrajectory(fromXY, toXY, colorDef, onArrive) {
      var p0 = extractPoint(fromXY);
      var p1 = extractPoint(toXY);
      var col = resolveColorDef(colorDef);
      var dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);

      var tr = this._acquire(this._trajectories);
      tr.active = true;
      tr.fromX = p0.x;
      tr.fromY = p0.y;
      tr.toX = p1.x;
      tr.toY = p1.y;
      tr.arcHeight = clamp(2.0 + dist * 0.25, 2.2, 5.0);
      tr.colorDef = col;
      tr.age = 0;
      tr.life = clamp(0.58 + dist * 0.025, 0.62, 0.92);
      tr.spinRate = (Math.random() < 0.5 ? -1 : 1) * randRange(16, 22);
      tr.emitAcc = 0;
      tr.onArrive = typeof onArrive === 'function' ? onArrive : null;

      // Immediate launch burst
      this.spawnShockwave(p0.x, p0.y, '#ff6d00', 2.2);
      this.spawnStarBurst(p0.x, p0.y, '#ffab00', 12);
    }

    /**
     * Triggers a full-screen tinted impact flash that fades smoothly.
     * @param {string} [color='#ffffff']
     * @param {number} [alpha=0.35]
     */
    triggerFlash(color, alpha) {
      var a = clamp(typeof alpha === 'number' ? alpha : 0.35, 0, 0.95);
      this._flash.active = a > 0.005;
      this._flash.color = color || '#ffffff';
      this._flash.alpha = a;
      this._flash.initialAlpha = a;
      this._flash.age = 0;
      this._flash.life = 0.24;
    }

    clear() {
      for (var i = 0; i < this._particles.length; i++) this._particles[i].active = false;
      for (var s = 0; s < this._shockwaves.length; s++) this._shockwaves[s].active = false;
      for (var t = 0; t < this._texts.length; t++) this._texts[t].active = false;
      for (var k = 0; k < this._trajectories.length; k++) this._trajectories[k].active = false;
      this._flash.active = false;
      this._flash.alpha = 0;
    }

    hasActiveEffects() {
      if (this._flash.active) return true;
      for (var i = 0; i < this._particles.length; i++) if (this._particles[i].active) return true;
      for (var s = 0; s < this._shockwaves.length; s++) if (this._shockwaves[s].active) return true;
      for (var t = 0; t < this._texts.length; t++) if (this._texts[t].active) return true;
      for (var k = 0; k < this._trajectories.length; k++) if (this._trajectories[k].active) return true;
      return false;
    }

    _emitFireAndSmoke(gx, gy) {
      // Fiery ember
      var fire = this._acquire(this._particles);
      fire.active = true;
      fire.kind = 'fire';
      fire.x = gx + randRange(-0.12, 0.12);
      fire.y = gy + randRange(-0.12, 0.12);
      fire.vx = randRange(-0.85, 0.85);
      fire.vy = randRange(-1.1, 0.4);
      fire.gravity = -1.2;
      fire.drag = 0.9;
      fire.size = randRange(0.14, 0.24);
      fire.endSize = 0.02;
      fire.rotation = 0;
      fire.vRot = 0;
      fire.age = 0;
      fire.life = randRange(0.22, 0.36);
      fire.color = Math.random() < 0.45 ? '#ffeb3b' : '#ff6d00';
      fire.secondaryColor = '#d50000';
      fire.alpha = 0.95;

      // Billowing dark smoke trail
      var smoke = this._acquire(this._particles);
      smoke.active = true;
      smoke.kind = 'smoke';
      smoke.x = gx + randRange(-0.1, 0.1);
      smoke.y = gy + randRange(-0.1, 0.1);
      smoke.vx = randRange(-0.45, 0.45);
      smoke.vy = randRange(-0.7, -0.1);
      smoke.gravity = -0.6;
      smoke.drag = 0.92;
      smoke.size = randRange(0.14, 0.22);
      smoke.endSize = randRange(0.36, 0.52);
      smoke.rotation = 0;
      smoke.vRot = 0;
      smoke.age = 0;
      smoke.life = randRange(0.36, 0.54);
      smoke.color = '#37474f';
      smoke.alpha = 0.55;
    }

    // -------------------------------------------------------------------------
    // Main Per-Frame Update & Draw
    // -------------------------------------------------------------------------

    /**
     * Advances simulation by `dt` (seconds, or auto-normalized if ms) and draws all VFX onto `ctx`.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} cell Pixel size of one grid cell
     * @param {number} dt Delta time in seconds (e.g. 0.0167)
     */
    updateAndDraw(ctx, cell, dt) {
      var step = typeof dt === 'number' && dt > 0 ? dt : 1 / 60;
      if (step > 1.0) step = step / 1000; // auto-normalize if caller passed ms
      step = clamp(step, 0.001, 0.05);

      var c = typeof cell === 'number' && cell > 0 ? cell : 40;

      // 1. Update & draw shockwaves (base layer — no transform, skip save/restore)
      for (var s = 0; s < this._shockwaves.length; s++) {
        var sw = this._shockwaves[s];
        if (!sw.active) continue;
        sw.age += step;
        if (sw.age >= sw.life) {
          sw.active = false;
          continue;
        }
        if (ctx) {
          var prog = sw.age / sw.life;
          var eased = easeOutCubic(prog);
          var maxR = sw.isPixelRadius ? sw.maxRadius : sw.maxRadius * c;
          var radius = Math.max(1, maxR * eased);
          var alpha = 1 - prog;
          var px = sw.gx * c;
          var py = sw.gy * c;

          ctx.globalAlpha = alpha * 0.9;
          ctx.strokeStyle = sw.color;
          ctx.lineWidth = Math.max(1, sw.lineWidth * (1 - prog * 0.78) * (c / 40));
          ctx.beginPath();
          ctx.arc(px, py, radius, 0, Math.PI * 2);
          ctx.stroke();

          // Crisp inner white energy ring
          ctx.globalAlpha = alpha * 0.55;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(0.8, sw.lineWidth * 0.35 * (1 - prog) * (c / 40));
          ctx.beginPath();
          ctx.arc(px, py, radius * 0.84, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      if (ctx) ctx.globalAlpha = 1;

      // 2. Update & draw particles (dust, smoke, fire, sparkles, stars)
      var dragScale = step * 60;
      for (var i = 0; i < this._particles.length; i++) {
        var p = this._particles[i];
        if (!p.active) continue;
        p.age += step;
        if (p.age >= p.life) {
          p.active = false;
          continue;
        }

        var dFactor = Math.pow(p.drag, dragScale);
        p.vx *= dFactor;
        p.vy = p.vy * dFactor + p.gravity * step;
        p.x += p.vx * step;
        p.y += p.vy * step;
        p.rotation += p.vRot * step;

        if (ctx) {
          var tNorm = p.age / p.life;
          var curSize = Math.max(0.5, lerp(p.size, p.endSize, tNorm) * c);
          var curAlpha = p.alpha * (1 - tNorm * tNorm);
          var px2 = p.x * c;
          var py2 = p.y * c;

          ctx.globalAlpha = clamp(curAlpha, 0, 1);

          if (p.kind === 'dust' || p.kind === 'smoke') {
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(px2, py2, curSize, 0, Math.PI * 2);
            ctx.fill();
          } else if (p.kind === 'fire') {
            ctx.fillStyle = tNorm < 0.45 ? p.color : p.secondaryColor;
            ctx.beginPath();
            ctx.arc(px2, py2, curSize, 0, Math.PI * 2);
            ctx.fill();
          } else if (p.kind === 'sparkle') {
            ctx.save();
            ctx.translate(px2, py2);
            ctx.rotate(p.rotation);
            ctx.fillStyle = p.color;
            this._drawFourPointStar(ctx, curSize);
            ctx.strokeStyle = p.secondaryColor || '#fbbf24';
            ctx.lineWidth = Math.max(1, curSize * 0.16);
            ctx.stroke();
            ctx.restore();
          } else {
            // 5-point spinning star
            ctx.save();
            ctx.translate(px2, py2);
            ctx.rotate(p.rotation);
            ctx.fillStyle = p.color;
            this._drawFivePointStar(ctx, curSize);
            ctx.restore();
          }
        }
      }
      if (ctx) ctx.globalAlpha = 1;

      // 3. Update & draw KO fiery flying trajectories
      for (var k = 0; k < this._trajectories.length; k++) {
        var tr = this._trajectories[k];
        if (!tr.active) continue;
        tr.age += step;

        if (tr.age >= tr.life) {
          tr.active = false;
          this.spawnDustPuff(tr.toX, tr.toY, tr.colorDef && tr.colorDef.main);
          this.spawnShockwave(tr.toX, tr.toY, tr.colorDef.main, 1.35);
          if (tr.onArrive) {
            try { tr.onArrive(); } catch (_) {}
          }
          continue;
        }

        var u = tr.age / tr.life;
        var curX = lerp(tr.fromX, tr.toX, u);
        var curY = lerp(tr.fromY, tr.toY, u) - Math.sin(u * Math.PI) * tr.arcHeight;
        var scale = 1.0 + Math.sin(u * Math.PI) * 0.45;

        // Emit continuous fiery & smoky trail along the arc
        tr.emitAcc += step;
        while (tr.emitAcc >= 0.018) {
          tr.emitAcc -= 0.018;
          this._emitFireAndSmoke(curX, curY);
        }

        if (ctx) {
          var tx = curX * c;
          var ty = curY * c;
          var tokenR = c * 0.34 * scale;

          ctx.save();
          ctx.translate(tx, ty);
          ctx.rotate(tr.age * tr.spinRate);

          // Fiery outer aura
          ctx.globalAlpha = 0.72;
          ctx.fillStyle = '#ff6d00';
          ctx.beginPath();
          ctx.arc(0, 0, tokenR * 1.45, 0, Math.PI * 2);
          ctx.fill();

          // Token body
          ctx.globalAlpha = 1.0;
          ctx.fillStyle = tr.colorDef.main;
          ctx.strokeStyle = tr.colorDef.dark;
          ctx.lineWidth = Math.max(1.5, c * 0.06);
          ctx.beginPath();
          ctx.arc(0, 0, tokenR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Glossy inner highlight ring
          ctx.fillStyle = tr.colorDef.light;
          ctx.globalAlpha = 0.75;
          ctx.beginPath();
          ctx.arc(-tokenR * 0.28, -tokenR * 0.28, tokenR * 0.34, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
        }
      }

      // 4. Update & draw floating comic pop texts
      for (var f = 0; f < this._texts.length; f++) {
        var ft = this._texts[f];
        if (!ft.active) continue;
        ft.age += step;
        if (ft.age >= ft.life) {
          ft.active = false;
          continue;
        }

        if (ctx) {
          var tu = ft.age / ft.life;
          var popScale = tu < 0.16 ? easeOutBack(tu / 0.16) : 1.0;
          var fadeAlpha = tu > 0.7 ? 1 - (tu - 0.7) / 0.3 : 1.0;
          var rise = easeOutCubic(tu) * ft.riseCells * c;
          var fx = ft.gx * c;
          var fy = ft.gy * c - rise;
          var fontSize = Math.max(14, Math.round(c * 0.58));

          var sprite = this._getTextSprite(ft.text, ft.color, fontSize);
          if (sprite) {
            ctx.save();
            ctx.translate(fx, fy);
            ctx.scale(popScale, popScale);
            ctx.globalAlpha = clamp(fadeAlpha, 0, 1);
            ctx.drawImage(sprite.canvas, -sprite.w * 0.5, -sprite.h * 0.5, sprite.w, sprite.h);
            ctx.restore();
          } else {
            ctx.save();
            ctx.translate(fx, fy);
            ctx.scale(popScale, popScale);
            ctx.globalAlpha = clamp(fadeAlpha, 0, 1);
            ctx.font = '900 ' + fontSize + 'px "Noto Sans Bengali", "Hind Siliguri", "Fredoka", "Trebuchet MS", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
            ctx.fillText(ft.text, 0, Math.max(2, fontSize * 0.12));
            ctx.lineJoin = 'round';
            ctx.lineWidth = Math.max(3, fontSize * 0.22);
            ctx.strokeStyle = '#1b1226';
            ctx.strokeText(ft.text, 0, 0);
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, 0, 0);
            ctx.restore();
          }
        }
      }

      // 5. Update & draw screen flash overlay
      if (this._flash.active) {
        this._flash.age += step;
        if (this._flash.age >= this._flash.life) {
          this._flash.active = false;
          this._flash.alpha = 0;
        } else {
          var flProg = this._flash.age / this._flash.life;
          this._flash.alpha = this._flash.initialAlpha * (1 - flProg) * (1 - flProg);
          if (ctx && ctx.canvas) {
            ctx.save();
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalAlpha = clamp(this._flash.alpha, 0, 1);
            ctx.fillStyle = this._flash.color;
            ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
            ctx.restore();
          }
        }
      }
    }

    _getTextSprite(text, color, fontSize) {
      if (typeof document === 'undefined') return null;
      if (!this._textCache) this._textCache = new Map();
      var key = text + '|' + color + '|' + fontSize;
      var cached = this._textCache.get(key);
      if (cached) return cached;
      if (this._textCache.size >= 24) this._textCache.clear();

      var c = document.createElement('canvas');
      var g = c.getContext('2d');
      var font = '900 ' + fontSize + 'px "Noto Sans Bengali", "Hind Siliguri", "Fredoka", "Trebuchet MS", system-ui, sans-serif';
      g.font = font;
      var w = Math.ceil(g.measureText(text).width + fontSize * 1.1);
      var h = Math.ceil(fontSize * 1.9);
      var dpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? Math.min(window.devicePixelRatio, 2) : 1;
      c.width = Math.max(2, Math.ceil(w * dpr));
      c.height = Math.max(2, Math.ceil(h * dpr));
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.font = font;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      var cx = w * 0.5;
      var cy = h * 0.48;
      g.fillStyle = 'rgba(0, 0, 0, 0.55)';
      g.fillText(text, cx, cy + Math.max(2, fontSize * 0.12));
      g.lineJoin = 'round';
      g.lineWidth = Math.max(3, fontSize * 0.22);
      g.strokeStyle = '#1b1226';
      g.strokeText(text, cx, cy);
      g.fillStyle = color;
      g.fillText(text, cx, cy);

      var entry = { canvas: c, w: w, h: h };
      this._textCache.set(key, entry);
      return entry;
    }

    _drawFourPointStar(ctx, r) {
      if (!VFXEngine._fourStarUnit) {
        var u4 = new Float32Array(16);
        for (var k = 0; k < 8; k++) {
          var rad4 = k % 2 === 0 ? 1 : 0.34;
          var ang4 = (k * Math.PI) / 4;
          u4[k * 2] = Math.cos(ang4) * rad4;
          u4[k * 2 + 1] = Math.sin(ang4) * rad4;
        }
        VFXEngine._fourStarUnit = u4;
      }
      var pts = VFXEngine._fourStarUnit;
      ctx.beginPath();
      ctx.moveTo(pts[0] * r, pts[1] * r);
      for (var i = 2; i < 16; i += 2) {
        ctx.lineTo(pts[i] * r, pts[i + 1] * r);
      }
      ctx.closePath();
      ctx.fill();
    }

    _drawFivePointStar(ctx, r) {
      if (!VFXEngine._fiveStarUnit) {
        var u5 = new Float32Array(20);
        for (var k = 0; k < 10; k++) {
          var rad5 = k % 2 === 0 ? 1 : 0.45;
          var ang5 = (k * Math.PI) / 5 - Math.PI / 2;
          u5[k * 2] = Math.cos(ang5) * rad5;
          u5[k * 2 + 1] = Math.sin(ang5) * rad5;
        }
        VFXEngine._fiveStarUnit = u5;
      }
      var pts = VFXEngine._fiveStarUnit;
      ctx.beginPath();
      ctx.moveTo(pts[0] * r, pts[1] * r);
      for (var i = 2; i < 20; i += 2) {
        ctx.lineTo(pts[i] * r, pts[i + 1] * r);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  // ---------------------------------------------------------------------------
  // Factory Helper & Global Export
  // ---------------------------------------------------------------------------
  function createEngine(options) {
    var opts = options || {};
    return {
      sound: new SoundAndVoiceEngine(opts.sound),
      vfx: new VFXEngine(opts.vfx)
    };
  }

  var LudoAAAFX = {
    SoundAndVoiceEngine: SoundAndVoiceEngine,
    VoiceQueue: VoiceQueue,
    VFXEngine: VFXEngine,
    createEngine: createEngine
  };

  global.LudoAAAFX = LudoAAAFX;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LudoAAAFX;
  }
})(typeof window !== 'undefined' ? window : globalThis);
