/**
 * Cross-platform Dual Audio Engine for HASIFA's Magical Birthday Experience.
 *
 * Architecture:
 * 1. BACKGROUND MUSIC -> Single singleton HTMLAudioElement playing /audio/birthday-music.wav
 *    (looping 15.58s celesta & harp arrangement of "Happy Birthday").
 *    Guarantees 100% native hardware media playback on Android Chrome, Android Edge,
 *    Installed PWA, iOS Safari, Windows Chrome & Edge with zero setTimeout throttling!
 *
 * 2. INTERACTIVE SFX -> Single singleton Web Audio API AudioContext
 *    (magical intro chime, envelope opening, paper slide, dissolve whoosh,
 *     cake cutting chime, firework launch/boom, portrait reveal chord swell).
 */

export type MusicStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export interface AudioSnapshot {
  status: MusicStatus;
  muted: boolean;
  errorMessage: string | null;
}

type StatusListener = (snapshot: AudioSnapshot) => void;

const MUSIC_URL = '/audio/birthday-music.wav';
const MUSIC_TARGET_VOLUME = 0.78;

function devLog(...args: unknown[]): void {
  if (import.meta.env.DEV) {
    console.info('[HasifaAudio]', ...args);
  }
}

class CrossPlatformAudioEngine {
  private musicEl: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;

  private status: MusicStatus = 'idle';
  private muted = false;
  private userWantsMusic = false;
  private wasPlayingBeforeHide = false;
  private errorMessage: string | null = null;
  private listeners = new Set<StatusListener>();
  private lifecycleBound = false;

  private emit(): void {
    const snap: AudioSnapshot = {
      status: this.status,
      muted: this.muted,
      errorMessage: this.errorMessage,
    };
    this.listeners.forEach((cb) => cb(snap));
  }

  public subscribe(listener: StatusListener): () => void {
    this.listeners.add(listener);
    listener({
      status: this.status,
      muted: this.muted,
      errorMessage: this.errorMessage,
    });
    return () => {
      this.listeners.delete(listener);
    };
  }

  private enablePlaybackAudioSession(): void {
    try {
      const nav = navigator as unknown as {
        audioSession?: { type: string };
      };
      if (nav.audioSession && nav.audioSession.type !== 'playback') {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // Safe no-op on browsers without audioSession API
    }
  }

  /**
   * Creates or returns the single singleton HTMLAudioElement for background music.
   */
  private getMusicElement(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (this.musicEl) return this.musicEl;

    const audio = new Audio();
    audio.src = MUSIC_URL;
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = MUSIC_TARGET_VOLUME;
    audio.muted = this.muted;
    // Required attribute on mobile WebKit/Chrome to keep playback inline
    audio.setAttribute('playsinline', 'true');
    audio.setAttribute('webkit-playsinline', 'true');

    audio.addEventListener('waiting', () => {
      if (this.userWantsMusic && !this.muted && this.status !== 'playing') {
        this.status = 'loading';
        this.emit();
      }
    });

    audio.addEventListener('canplaythrough', () => {
      devLog('music canplaythrough readyState=', audio.readyState);
    });

    audio.addEventListener('playing', () => {
      this.status = this.muted ? 'paused' : 'playing';
      this.errorMessage = null;
      devLog('music playing OK');
      this.emit();
    });

    audio.addEventListener('pause', () => {
      if (!this.wasPlayingBeforeHide) {
        this.status = this.muted ? 'paused' : this.userWantsMusic ? 'paused' : 'idle';
        this.emit();
      }
    });

    audio.addEventListener('error', () => {
      // Ignore synthetic errors caused when src is intentionally cleared during teardown
      if (!audio.getAttribute('src')) return;
      const code = audio.error?.code;
      devLog('music HTMLAudioElement error code=', code);
      this.status = 'error';
      this.errorMessage = 'Background music could not load. Tap the music button to retry.';
      this.emit();
    });

    this.musicEl = audio;
    this.bindLifecycle();
    return audio;
  }

  /**
   * Creates or returns the single singleton Web Audio API context for interactive SFX.
   */
  private getSfxContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return null;

      this.ctx = new AC();
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.muted ? 0 : 0.65;
      this.sfxGain.connect(this.ctx.destination);
      devLog('AudioContext created state=', this.ctx.state);
    }
    return this.ctx;
  }

  private bindLifecycle(): void {
    if (this.lifecycleBound || typeof document === 'undefined') return;
    this.lifecycleBound = true;

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        if (this.musicEl && !this.musicEl.paused && !this.muted) {
          this.wasPlayingBeforeHide = true;
          this.musicEl.pause();
          devLog('paused on visibility hidden');
        }
      } else if (document.visibilityState === 'visible') {
        if (this.wasPlayingBeforeHide && this.userWantsMusic && !this.muted) {
          this.wasPlayingBeforeHide = false;
          this.playMusicDirect();
          if (this.ctx && this.ctx.state !== 'running') {
            this.ctx.resume().catch(() => {});
          }
          devLog('resumed on visibility visible');
        }
      }
    });

    window.addEventListener('pagehide', () => {
      if (this.musicEl && !this.musicEl.paused) {
        this.wasPlayingBeforeHide = true;
        this.musicEl.pause();
      }
    });
  }

  /**
   * Starts the singleton HTMLAudioElement safely and handles autoplay/network rejections cleanly.
   */
  private playMusicDirect(): void {
    const audio = this.getMusicElement();
    if (!audio) {
      this.status = 'error';
      this.errorMessage = 'Audio is unavailable on this browser.';
      this.emit();
      return;
    }

    audio.muted = this.muted;
    audio.volume = MUSIC_TARGET_VOLUME;

    if (audio.paused) {
      this.status = 'loading';
      this.errorMessage = null;
      this.emit();

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            this.status = this.muted ? 'paused' : 'playing';
            this.errorMessage = null;
            devLog('play() promise resolved');
            this.emit();
          })
          .catch((err: unknown) => {
            const msg = err instanceof Error ? err.message : String(err);
            devLog('play() rejected:', msg);
            // Do not aggressively force retry loops when browser denies playback!
            this.status = 'paused';
            this.errorMessage = 'Tap the music button to enable sound on your phone.';
            this.emit();
          });
      }
    } else {
      this.status = this.muted ? 'paused' : 'playing';
      this.errorMessage = null;
      this.emit();
    }
  }

  /**
   * Preloads audio asset silently without starting playback (safe before user interaction).
   */
  public preload(): void {
    const audio = this.getMusicElement();
    if (audio && audio.readyState === 0) {
      try {
        audio.load();
      } catch {
        // Non-fatal
      }
    }
  }

  /**
   * MUST be called directly inside a user click or touch handler ("Start Experience", etc.).
   * Unlocks BOTH HTMLAudioElement background music AND Web Audio API SFX immediately.
   */
  public unlock(): void {
    this.enablePlaybackAudioSession();
    this.userWantsMusic = true;

    // 1. Unlock Web Audio API SFX synchronously inside gesture
    const ctx = this.getSfxContext();
    if (ctx) {
      try {
        const silent = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
      } catch {
        // Safe fallback
      }
      if (ctx.state !== 'running') {
        ctx.resume().catch(() => {});
      }
      if (this.sfxGain) {
        this.sfxGain.gain.value = this.muted ? 0 : 0.65;
      }
      devLog('unlock() AudioContext state=', ctx.state);
    }

    // 2. Start or resume HTMLAudioElement background music directly inside gesture
    if (!this.muted) {
      this.playMusicDirect();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /**
   * Reliable Music ON / OFF toggle for Windows & Android.
   * Starts playback if stopped, resumes if suspended, pauses if playing.
   */
  public toggleMute(): boolean {
    this.enablePlaybackAudioSession();
    const audio = this.getMusicElement();

    // If audio previously errored or paused while not muted, tapping retries cleanly!
    const shouldTurnOn =
      this.muted || this.status === 'error' || this.status === 'idle' || Boolean(audio?.paused);

    if (shouldTurnOn) {
      this.muted = false;
      this.userWantsMusic = true;
      this.errorMessage = null;

      // Resume Web Audio SFX
      const ctx = this.getSfxContext();
      if (ctx) {
        if (ctx.state !== 'running') ctx.resume().catch(() => {});
        if (this.sfxGain) this.sfxGain.gain.value = 0.65;
      }

      this.playMusicDirect();
    } else {
      this.muted = true;
      this.wasPlayingBeforeHide = false;
      if (audio && !audio.paused) {
        audio.pause();
        audio.muted = true;
      }
      if (this.sfxGain) this.sfxGain.gain.value = 0;
      this.status = 'paused';
      this.errorMessage = null;
      this.emit();
    }

    return this.muted;
  }

  // ==================== WEB AUDIO PROCEDURAL SFX ====================

  private createNoiseBuffer(ctx: AudioContext, duration: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public playMagicIntro(): void {
    const ctx = this.getSfxContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const run = () => {
      const now = ctx.currentTime;
      const chord = [261.63, 329.63, 392.0, 493.88, 587.33, 783.99];
      chord.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const t = now + i * 0.1;
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.11, t + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.0);
        osc.connect(gain);
        gain.connect(this.sfxGain!);
        osc.start(t);
        osc.stop(t + 2.1);
      });
    };
    if (ctx.state === 'running') run();
    else ctx.resume().then(run).catch(() => {});
  }

  public playEnvelopeOpen(): void {
    const ctx = this.getSfxContext();
    if (!ctx || !this.sfxGain || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.55);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.45);
    filter.Q.value = 1.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);

    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + 0.08 + i * 0.07;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 1.1);
    });
  }

  public playPaperSlide(): void {
    const ctx = this.getSfxContext();
    if (!ctx || !this.sfxGain || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.85);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.linearRampToValueAtTime(900, now + 0.8);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.14);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.55);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.82);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
  }

  public playDissolveWhoosh(): void {
    const ctx = this.getSfxContext();
    if (!ctx || !this.sfxGain || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 1.3);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(3200, now + 0.65);
    filter.frequency.exponentialRampToValueAtTime(600, now + 1.25);
    filter.Q.value = 1.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.45);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.28);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
  }

  public playCakeCut(): void {
    const ctx = this.getSfxContext();
    if (!ctx || !this.sfxGain || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.35);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, now);
    lp.frequency.exponentialRampToValueAtTime(350, now + 0.32);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    noise.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    noise.start(now);

    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const cg = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(f, t);
      cg.gain.setValueAtTime(0.0001, t);
      cg.gain.linearRampToValueAtTime(0.12, t + 0.02);
      cg.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      osc.connect(cg);
      cg.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 1.15);
    });
  }

  public playFireworkLaunch(): void {
    const ctx = this.getSfxContext();
    if (!ctx || !this.sfxGain || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(1500 + Math.random() * 400, now + 0.55);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.04, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.65);
  }

  public playFireworkBoom(intensity = 1): void {
    const ctx = this.getSfxContext();
    if (!ctx || !this.sfxGain || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115 + Math.random() * 35, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.42);
    sg.gain.setValueAtTime(0.32 * intensity, now);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.52);

    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 1.15);
    const bp = ctx.createBiquadFilter();
    bp.type = 'lowpass';
    bp.frequency.setValueAtTime(2200, now);
    bp.frequency.exponentialRampToValueAtTime(320, now + 1.05);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.28 * intensity, now);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 1.12);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(this.sfxGain);
    noise.start(now);

    for (let i = 0; i < 4; i++) {
      const t = now + 0.14 + Math.random() * 0.45;
      const spark = ctx.createBufferSource();
      spark.buffer = this.createNoiseBuffer(ctx, 0.06);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 3400 + Math.random() * 1600;
      const spg = ctx.createGain();
      spg.gain.setValueAtTime(0.07 * intensity, t);
      spg.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
      spark.connect(hp);
      hp.connect(spg);
      spg.connect(this.sfxGain);
      spark.start(t);
    }
  }

  public playPortraitReveal(): void {
    const ctx = this.getSfxContext();
    if (!ctx || !this.sfxGain || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const freqs = [174.61, 261.63, 329.63, 440.0, 523.25, 659.25];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i < 2 ? 'sine' : 'triangle';
      const t = now + i * 0.14;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 1.2);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 5.2);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 5.4);
    });
  }

  public dispose(): void {
    // Pause gracefully without destroying singleton src (React StrictMode mounts -> unmounts -> remounts in dev!)
    if (this.musicEl) {
      this.musicEl.pause();
    }
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
    this.status = 'idle';
  }
}

export const audioEngine = new CrossPlatformAudioEngine();
