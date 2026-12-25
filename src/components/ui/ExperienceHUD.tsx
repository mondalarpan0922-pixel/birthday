import { useEffect, useState } from 'react';
import {
  Volume2,
  VolumeX,
  RotateCcw,
  Sparkles,
  ArrowRight,
  Maximize2,
  Minimize2,
  Download,
} from 'lucide-react';
import { PerformanceTier, SceneId, TierConfig } from '../../types/experience';
import { MusicStatus } from '../../utils/audioEngine';

interface ExperienceHUDProps {
  scene: SceneId;
  loadingProgress: number;
  isLoaded: boolean;
  muted: boolean;
  musicStatus: MusicStatus;
  audioError: string | null;
  isFullscreen: boolean;
  canInstall: boolean;
  tier: TierConfig;
  envelopeFormed: boolean;
  flapOpened: boolean;
  isEnvelopeDissolving: boolean;
  cakeReady: boolean;
  cutProgress: number;
  portraitComplete: boolean;
  onStart: () => void;
  onOpenLetter: () => void;
  onContinueFromLetter: () => void;
  onTriggerAutoCut: () => void;
  onGoToPortrait: () => void;
  onReplay: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onInstallApp: () => void;
  onChangeTier: (tier: PerformanceTier) => void;
}

const LETTER_LINE_1 = 'Happy Birthday Hasifa';
const LETTER_LINE_2 = 'Many Many Happy Returns of the Day!';

const SCENE_ORDER: SceneId[] = ['envelope', 'letter', 'cake', 'fireworks', 'portrait'];

export function ExperienceHUD({
  scene,
  loadingProgress,
  isLoaded,
  muted,
  musicStatus,
  audioError,
  isFullscreen,
  canInstall,
  tier,
  envelopeFormed,
  flapOpened,
  isEnvelopeDissolving,
  cakeReady,
  cutProgress,
  portraitComplete,
  onStart,
  onOpenLetter,
  onContinueFromLetter,
  onTriggerAutoCut,
  onGoToPortrait,
  onReplay,
  onToggleMute,
  onToggleFullscreen,
  onInstallApp,
  onChangeTier,
}: ExperienceHUDProps) {
  // Smooth character-by-character reveal for the exact birthday letter message
  const [revealedCount, setRevealedCount] = useState(0);
  const totalChars = LETTER_LINE_1.length + LETTER_LINE_2.length;

  useEffect(() => {
    if (!flapOpened || isEnvelopeDissolving) {
      if (!flapOpened) setRevealedCount(0);
      return;
    }
    const timer = window.setInterval(() => {
      setRevealedCount((prev) => {
        if (prev >= totalChars) {
          window.clearInterval(timer);
          return prev;
        }
        return prev + 1;
      });
    }, 52);
    return () => window.clearInterval(timer);
  }, [flapOpened, isEnvelopeDissolving, totalChars]);

  const line1Shown = LETTER_LINE_1.slice(0, Math.min(revealedCount, LETTER_LINE_1.length));
  const line2Shown =
    revealedCount > LETTER_LINE_1.length
      ? LETTER_LINE_2.slice(0, revealedCount - LETTER_LINE_1.length)
      : '';

  const showLetterOverlay = scene === 'letter' && flapOpened && !isEnvelopeDissolving;
  const activeStepIdx = SCENE_ORDER.indexOf(scene);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between safe-hud-padding sm:p-7">
      {/* ==================== TOP BAR: Minimal Brand, Install, Fullscreen & Audio Toggle ==================== */}
      <div className="flex items-center justify-between w-full gap-2">
        {/* Subtle progress dots once experience starts */}
        <div className="flex items-center gap-2.5 min-h-[40px]">
          {scene !== 'intro' && (
            <>
              <span className="hidden sm:inline font-display text-[11px] tracking-[0.34em] text-gold-200/70 uppercase mr-2">
                Hasifa
              </span>
              <div className="flex items-center gap-1.5 sm:gap-2" aria-label="Experience progress">
                {SCENE_ORDER.map((id, idx) => (
                  <span
                    key={id}
                    className={`h-1.5 rounded-full transition-all duration-700 ${
                      idx === activeStepIdx
                        ? 'w-5 sm:w-6 bg-gold-200 shadow-[0_0_12px_rgba(245,199,106,0.9)]'
                        : idx < activeStepIdx
                          ? 'w-1.5 bg-gold-300/70'
                          : 'w-1.5 bg-gold-200/20'
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        {/* Right Utility Controls (Touch-friendly ≥40px targets) */}
        <div className="flex items-center gap-2">
          {canInstall && (
            <button
              type="button"
              onClick={onInstallApp}
              aria-label="Install Hasifa Birthday app"
              className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-gold-300/45 bg-gold-400/12 px-3 py-2 min-h-[40px] text-gold-100 backdrop-blur-md transition hover:border-gold-200/80 hover:bg-gold-400/22"
            >
              <Download className="h-4 w-4" />
              <span className="hidden md:inline font-mono text-[10px] tracking-[0.18em] uppercase">
                Install
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            title={isFullscreen ? 'Exit fullscreen (F)' : 'Fullscreen (F)'}
            className="pointer-events-auto flex items-center justify-center rounded-full border border-gold-300/35 bg-black/50 p-2 min-w-[40px] min-h-[40px] text-gold-100/90 backdrop-blur-md transition hover:border-gold-200/75 hover:bg-gold-400/15"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute music' : 'Mute music'}
            title={muted ? 'Unmute (M)' : 'Mute (M)'}
            className={`pointer-events-auto flex items-center gap-2 rounded-full border px-3 py-2 min-h-[40px] backdrop-blur-md transition ${
              musicStatus === 'error'
                ? 'border-rose-400/60 bg-rose-950/60 text-rose-100'
                : 'border-gold-300/35 bg-black/50 text-gold-100/90 hover:border-gold-200/75 hover:bg-gold-400/15'
            }`}
          >
            {muted || musicStatus === 'error' ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className={`h-4 w-4 ${musicStatus === 'loading' ? 'animate-pulse' : ''}`} />
            )}
            <span className="hidden sm:inline font-mono text-[10px] tracking-[0.2em] uppercase">
              {musicStatus === 'error'
                ? 'Audio Error'
                : musicStatus === 'loading'
                  ? 'Loading…'
                  : muted || musicStatus === 'paused'
                    ? 'Music Off'
                    : 'Music On'}
            </span>
          </button>
        </div>
      </div>

      {/* Subtle audio notice ONLY if browser blocked or failed playback */}
      {audioError && (
        <div className="pointer-events-auto fixed top-16 right-4 sm:right-7 z-30 max-w-xs rounded-xl border border-gold-300/40 bg-[#120d06]/92 px-3.5 py-2 text-xs font-serif text-gold-100 shadow-lg backdrop-blur-md">
          {audioError}
        </div>
      )}

      {/* ==================== CENTER STAGE OVERLAYS ==================== */}
      <div className="flex-1 flex flex-col items-center justify-center relative">
        {/* LOADING + INTRO SCREEN */}
        {scene === 'intro' && (
          <div className="flex flex-col items-center text-center max-w-xl px-4 animate-float-gentle">
            <p className="font-mono text-[10px] sm:text-[11px] tracking-[0.32em] sm:tracking-[0.42em] text-gold-300/75 uppercase mb-3 sm:mb-4">
              {isLoaded ? 'A Celestial Surprise For' : `Preparing Experience · ${loadingProgress}%`}
            </p>
            <h1 className="font-display text-4xl min-[375px]:text-5xl sm:text-7xl lg:text-8xl tracking-[0.18em] sm:tracking-[0.24em] font-medium gold-text gold-glow mb-7 sm:mb-9 pl-[0.18em] sm:pl-[0.24em]">
              HASIFA
            </h1>

            {!isLoaded ? (
              <div className="w-56 h-[2px] bg-gold-200/15 overflow-hidden rounded-full">
                <div
                  className="h-full bg-gradient-to-r from-gold-500 via-gold-200 to-gold-400 transition-all duration-300"
                  style={{ width: `${loadingProgress}%` }}
                />
              </div>
            ) : (
              <div className="flex flex-col items-center gap-5">
                <button
                  type="button"
                  onClick={onStart}
                  className="pointer-events-auto luxury-btn min-h-[46px]"
                >
                  <Sparkles className="h-4 w-4 text-gold-200" />
                  <span>Start</span>
                </button>

                {/* Cross-platform Adaptive Quality Selector */}
                <div
                  className="pointer-events-auto flex items-center gap-1 rounded-full border border-gold-300/20 bg-black/45 p-1 backdrop-blur-sm"
                  role="group"
                  aria-label="Rendering quality"
                >
                  {(['high', 'balanced', 'performance'] as PerformanceTier[]).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => onChangeTier(opt)}
                      className={`rounded-full px-3 py-1 font-mono text-[9px] sm:text-[10px] tracking-[0.14em] uppercase transition ${
                        tier.tier === opt
                          ? 'bg-gold-300/25 text-gold-100 border border-gold-300/45'
                          : 'text-gold-200/50 hover:text-gold-100/80 border border-transparent'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                <p className="hidden sm:block font-mono text-[9px] tracking-[0.22em] text-gold-200/40 uppercase">
                  Enter to Start · M Music · F Fullscreen
                </p>
              </div>
            )}
          </div>
        )}

        {/* SCENE 2: EXACT BIRTHDAY LETTER MESSAGE (Razor-sharp, readable, glowing card reveal) */}
        {showLetterOverlay && (
          <div className="flex flex-col items-center justify-center text-center px-4 sm:px-6 max-w-lg w-full -translate-y-2 sm:-translate-y-6">
            <div className="relative w-full rounded-xl px-5 py-6 min-[375px]:px-6 min-[375px]:py-7 sm:px-11 sm:py-10 bg-[#140E08]/95 border border-[#E5B856]/75 shadow-[0_18px_55px_rgba(0,0,0,0.85)]">
              <div className="absolute inset-1.5 sm:inset-2 rounded-lg border border-[#E5B856]/30 pointer-events-none" />
              <h2 className="font-script text-3xl min-[375px]:text-4xl sm:text-5xl lg:text-6xl leading-tight text-[#F6D789] mb-3 sm:mb-4 min-h-[1.25em] drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]">
                {line1Shown}
              </h2>
              <p className="font-serif italic text-lg min-[375px]:text-xl sm:text-2xl lg:text-[26px] text-[#FFFDF7] tracking-wide leading-relaxed min-h-[1.6em] drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]">
                {line2Shown}
                {revealedCount < totalChars && (
                  <span className="inline-block w-[2px] h-4 sm:h-5 bg-[#F6D789] ml-1 align-middle animate-pulse" />
                )}
              </p>
            </div>

            {revealedCount >= Math.floor(totalChars * 0.65) && (
              <button
                type="button"
                onClick={onContinueFromLetter}
                className="pointer-events-auto luxury-btn mt-5 sm:mt-8"
              >
                <span>Continue</span>
                <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
            )}
          </div>
        )}

        {/* FIREWORKS CELEBRATION HEADLINE */}
        {scene === 'fireworks' && (
          <div className="flex flex-col items-center text-center -translate-y-24 sm:-translate-y-32 px-4 pointer-events-none">
            <h2 className="font-display text-3xl sm:text-5xl md:text-6xl tracking-[0.18em] gold-text celebration-glow uppercase">
              Happy Birthday Hasifa!
            </h2>
            <p className="font-serif italic text-lg sm:text-xl text-gold-100/85 mt-3 tracking-wider drop-shadow-[0_2px_14px_rgba(0,0,0,0.85)]">
              Make a wish — your grand surprise is gathering…
            </p>
          </div>
        )}
      </div>

      {/* ==================== BOTTOM CONTROLS & INSTRUCTIONS ==================== */}
      <div className="flex flex-col items-center justify-end text-center min-h-[82px] sm:min-h-[104px] pb-1 sm:pb-2">
        {/* Scene 1: Open Letter button after golden ASCII envelope forms */}
        {scene === 'envelope' && envelopeFormed && !isEnvelopeDissolving && (
          <div className="flex flex-col items-center gap-2 sm:gap-3">
            <p className="font-serif italic text-sm min-[375px]:text-[15px] sm:text-lg text-gold-100/80 tracking-wide">
              A golden envelope awaits you
            </p>
            <button
              type="button"
              onClick={onOpenLetter}
              className="pointer-events-auto luxury-btn"
            >
              <span>Open Letter</span>
            </button>
          </div>
        )}

        {/* Scene 3 & 4: Interactive Cake Cutting Instructions & Progress */}
        {scene === 'cake' && cakeReady && (
          <div className="flex flex-col items-center gap-2 sm:gap-2.5 max-w-[92vw] sm:max-w-md px-4 py-3 sm:px-6 sm:py-3.5 rounded-2xl bg-[#050406]/78 backdrop-blur-sm border border-gold-300/25 shadow-[0_10px_32px_rgba(0,0,0,0.65)]">
            <h3 className="font-display text-sm min-[375px]:text-base sm:text-xl tracking-[0.12em] sm:tracking-[0.18em] text-[#F5D78A] drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]">
              Let&apos;s Cut the Birthday Cake!
            </h3>
            <p className="font-serif italic text-[13px] min-[375px]:text-sm sm:text-base text-[#FFF5E2]/92 leading-snug">
              Drag the gleaming knife across the glowing golden line to slice the cake
            </p>

            {/* Real-time slice progress bar */}
            <div className="relative w-44 sm:w-56 h-1.5 rounded-full bg-gold-200/15 overflow-hidden border border-gold-300/20">
              <div
                className="h-full bg-gradient-to-r from-gold-400 via-gold-200 to-pink-300 transition-all duration-100"
                style={{ width: `${Math.round(cutProgress * 100)}%` }}
              />
            </div>

            {/* Subtle animated drag hint + accessible Cut the Cake button */}
            <div className="flex items-center gap-4 mt-0.5 sm:mt-1">
              <div className="hidden sm:flex items-center gap-2 font-mono text-[10px] tracking-[0.2em] text-gold-200/65 uppercase">
                <span className="inline-block w-2 h-2 rounded-full bg-gold-200 animate-drag-hint" />
                <span>Slide &amp; Slice</span>
              </div>
              <button
                type="button"
                onClick={onTriggerAutoCut}
                className="pointer-events-auto luxury-btn"
              >
                <span>Cut the Cake</span>
              </button>
            </div>
          </div>
        )}

        {/* Fireworks transition button so users can also jump early to Portrait */}
        {scene === 'fireworks' && (
          <button
            type="button"
            onClick={onGoToPortrait}
            className="pointer-events-auto luxury-btn py-2.5 px-6 text-[11px]"
          >
            <span>See Final Surprise</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}

        {/* Scene 5: Frameless birthday typography — bottom on portrait/desktop, right side on short landscape phones! */}
        {scene === 'portrait' && (
          <div className="flex flex-col items-center gap-1 sm:gap-1.5 max-w-2xl px-3 sm:px-4 pb-0.5 sm:pb-1 [@media(max-height:500px)]:ml-auto [@media(max-height:500px)]:mr-4 [@media(max-height:500px)]:items-end [@media(max-height:500px)]:text-right [@media(max-height:500px)]:max-w-[46vw] [@media(max-height:500px)]:pb-5">
            <h2 className="font-display text-lg min-[375px]:text-xl sm:text-3xl lg:text-[36px] [@media(max-height:500px)]:text-xl tracking-[0.1em] sm:tracking-[0.16em] text-[#F5D78A] drop-shadow-[0_2px_16px_rgba(0,0,0,0.95)] leading-tight">
              HAPPY BIRTHDAY HASIFA <span className="text-rose-400">❤️</span>
            </h2>
            <p className="font-serif italic text-[13px] min-[375px]:text-sm sm:text-lg [@media(max-height:500px)]:text-sm text-[#F5EFE0]/92 leading-snug max-w-xl drop-shadow-[0_2px_14px_rgba(0,0,0,0.95)]">
              May your life always be filled with happiness, love, laughter and endless beautiful memories.
            </p>
            {portraitComplete && (
              <button
                type="button"
                onClick={onReplay}
                className="pointer-events-auto luxury-btn mt-1.5 sm:mt-2.5"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Replay</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
