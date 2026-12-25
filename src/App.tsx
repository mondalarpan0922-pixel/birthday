import { Component, ErrorInfo, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { PerformanceTier, SceneId, TierConfig } from './types/experience';
import { buildTierConfig, detectTierConfig } from './utils/deviceTier';
import { audioEngine, AudioSnapshot } from './utils/audioEngine';
import { usePWAInstall } from './hooks/usePWAInstall';
import { ExperienceCanvas } from './components/three/ExperienceCanvas';
import { PortraitCameraFocus } from './components/three/HasifaPortraitScene';
import { ExperienceHUD } from './components/ui/ExperienceHUD';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class CanvasErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('3D Experience error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 flex flex-col items-center justify-center bg-[#030306] text-gold-100 p-6 text-center">
          <h1 className="font-display text-3xl tracking-[0.2em] gold-text mb-4">
            HASIFA
          </h1>
          <p className="font-serif text-lg max-w-md text-gold-100/80 mb-6">
            Your device had trouble starting the 3D scene ({this.state.message}). Please refresh or try a modern browser with WebGL enabled.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="luxury-btn"
          >
            Reload Experience
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [tier, setTier] = useState<TierConfig>(() => detectTierConfig());
  const { canInstall, promptInstall } = usePWAInstall();
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Incrementing key cleanly resets all 3D states on Replay Experience
  const [sessionKey, setSessionKey] = useState(0);
  const [scene, setScene] = useState<SceneId>('intro');
  const [loadingProgress, setLoadingProgress] = useState(12);
  const [isLoaded, setIsLoaded] = useState(false);
  const [audioSnap, setAudioSnap] = useState<AudioSnapshot>({
    status: 'idle',
    muted: false,
    errorMessage: null,
  });

  // Subscribe cleanly to singleton audio engine state & preload audio track
  useEffect(() => {
    audioEngine.preload();
    return audioEngine.subscribe(setAudioSnap);
  }, []);

  // Scene progression flags
  const [envelopeFormed, setEnvelopeFormed] = useState(false);
  const [isLetterOpen, setIsLetterOpen] = useState(false);
  const [flapOpened, setFlapOpened] = useState(false);
  const [isEnvelopeDissolving, setIsEnvelopeDissolving] = useState(false);
  const [cakeReady, setCakeReady] = useState(false);
  const [cutProgress, setCutProgress] = useState(0);
  const [autoCutSignal, setAutoCutSignal] = useState(0);
  const [portraitFocus, setPortraitFocus] = useState<PortraitCameraFocus>('wide');
  const [portraitComplete, setPortraitComplete] = useState(false);

  const fireworksTimerRef = useRef<number | null>(null);

  // Preload exact portrait image + fonts before revealing Start Experience
  useEffect(() => {
    let active = true;
    const progressTimer = window.setInterval(() => {
      setLoadingProgress((p) => (p < 88 ? p + 12 : p));
    }, 180);

    const portraitImg = new Image();
    portraitImg.src = '/hasifa.jpg';

    const finishLoading = () => {
      if (!active) return;
      window.clearInterval(progressTimer);
      setLoadingProgress(100);
      window.setTimeout(() => {
        if (active) setIsLoaded(true);
      }, 280);
    };

    const waitFonts = document.fonts ? document.fonts.ready : Promise.resolve();
    const waitImg = new Promise<void>((resolve) => {
      if (portraitImg.complete) resolve();
      else {
        portraitImg.onload = () => resolve();
        portraitImg.onerror = () => resolve();
      }
    });

    Promise.all([waitFonts, waitImg]).then(() => {
      window.setTimeout(finishLoading, 380);
    });

    return () => {
      active = false;
      window.clearInterval(progressTimer);
    };
  }, []);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (fireworksTimerRef.current !== null) {
        window.clearTimeout(fireworksTimerRef.current);
      }
      audioEngine.dispose();
    };
  }, []);

  const handleStart = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playMagicIntro();
    setScene('envelope');
  }, []);

  const handleToggleMute = useCallback(() => {
    audioEngine.toggleMute();
  }, []);

  const handleEnvelopeFormed = useCallback(() => {
    setEnvelopeFormed(true);
  }, []);

  const handleOpenLetter = useCallback(() => {
    audioEngine.unlock();
    setIsLetterOpen(true);
    setScene('letter');
  }, []);

  const handleFlapOpened = useCallback(() => {
    setFlapOpened(true);
  }, []);

  const handleContinueFromLetter = useCallback(() => {
    audioEngine.unlock();
    setIsEnvelopeDissolving(true);
  }, []);

  const handleEnvelopeDissolved = useCallback(() => {
    setScene('cake');
  }, []);

  const handleCakeReady = useCallback(() => {
    setCakeReady(true);
  }, []);

  const handleTriggerAutoCut = useCallback(() => {
    audioEngine.unlock();
    setAutoCutSignal((s) => s + 1);
  }, []);

  const handleCakeCut = useCallback(() => {
    // Synchronized instantly with Wave 1 fireworks!
    setScene('fireworks');
    if (fireworksTimerRef.current !== null) {
      window.clearTimeout(fireworksTimerRef.current);
    }
    // Smoothly transition into the grand Hasifa portrait reveal after the firework waves!
    fireworksTimerRef.current = window.setTimeout(() => {
      setScene('portrait');
    }, 6400);
  }, []);

  const handleGoToPortrait = useCallback(() => {
    if (fireworksTimerRef.current !== null) {
      window.clearTimeout(fireworksTimerRef.current);
      fireworksTimerRef.current = null;
    }
    setScene('portrait');
  }, []);

  const handlePortraitRevealComplete = useCallback(() => {
    setPortraitComplete(true);
  }, []);

  const handleReplay = useCallback(() => {
    audioEngine.unlock();
    if (fireworksTimerRef.current !== null) {
      window.clearTimeout(fireworksTimerRef.current);
      fireworksTimerRef.current = null;
    }
    setEnvelopeFormed(false);
    setIsLetterOpen(false);
    setFlapOpened(false);
    setIsEnvelopeDissolving(false);
    setCakeReady(false);
    setCutProgress(0);
    setAutoCutSignal(0);
    setPortraitFocus('wide');
    setPortraitComplete(false);
    setSessionKey((k) => k + 1);
    setScene('envelope');
    audioEngine.playMagicIntro();
  }, []);

  const handleChangeTier = useCallback((nextTier: PerformanceTier) => {
    setTier(buildTierConfig(nextTier));
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Windows keyboard accessibility: M (mute), F (fullscreen), Enter/Space (advance), R (replay)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();
      if (key === 'm') {
        e.preventDefault();
        handleToggleMute();
      } else if (key === 'f') {
        e.preventDefault();
        handleToggleFullscreen();
      } else if (key === 'r' && scene === 'portrait' && portraitComplete) {
        e.preventDefault();
        handleReplay();
      } else if (key === 'enter' || key === ' ') {
        if (e.target instanceof HTMLButtonElement) return; // let native button click handle it
        if (scene === 'intro' && isLoaded) {
          e.preventDefault();
          handleStart();
        } else if (scene === 'envelope' && envelopeFormed) {
          e.preventDefault();
          handleOpenLetter();
        } else if (scene === 'letter' && flapOpened && !isEnvelopeDissolving) {
          e.preventDefault();
          handleContinueFromLetter();
        } else if (scene === 'cake' && cakeReady) {
          e.preventDefault();
          handleTriggerAutoCut();
        } else if (scene === 'fireworks') {
          e.preventDefault();
          handleGoToPortrait();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    scene,
    isLoaded,
    envelopeFormed,
    flapOpened,
    isEnvelopeDissolving,
    cakeReady,
    portraitComplete,
    handleToggleMute,
    handleToggleFullscreen,
    handleReplay,
    handleStart,
    handleOpenLetter,
    handleContinueFromLetter,
    handleTriggerAutoCut,
    handleGoToPortrait,
  ]);

  return (
    <main className="relative w-screen max-w-full h-[100svh] h-[100dvh] overflow-hidden bg-[#030306] select-none touch-none">
      <CanvasErrorBoundary>
        <ExperienceCanvas
          key={sessionKey}
          scene={scene}
          tier={tier}
          isLetterOpen={isLetterOpen}
          isEnvelopeDissolving={isEnvelopeDissolving}
          autoCutSignal={autoCutSignal}
          portraitReady={portraitComplete}
          portraitFocus={portraitFocus}
          onEnvelopeFormed={handleEnvelopeFormed}
          onFlapOpened={handleFlapOpened}
          onEnvelopeDissolved={handleEnvelopeDissolved}
          onCakeReady={handleCakeReady}
          onCutProgress={setCutProgress}
          onCakeCut={handleCakeCut}
          onPortraitCameraFocus={setPortraitFocus}
          onPortraitRevealComplete={handlePortraitRevealComplete}
        />
      </CanvasErrorBoundary>

      <ExperienceHUD
        scene={scene}
        loadingProgress={loadingProgress}
        isLoaded={isLoaded}
        muted={audioSnap.muted}
        musicStatus={audioSnap.status}
        audioError={audioSnap.errorMessage}
        isFullscreen={isFullscreen}
        canInstall={canInstall}
        tier={tier}
        envelopeFormed={envelopeFormed}
        flapOpened={flapOpened}
        isEnvelopeDissolving={isEnvelopeDissolving}
        cakeReady={cakeReady}
        cutProgress={cutProgress}
        portraitComplete={portraitComplete}
        onStart={handleStart}
        onOpenLetter={handleOpenLetter}
        onContinueFromLetter={handleContinueFromLetter}
        onTriggerAutoCut={handleTriggerAutoCut}
        onGoToPortrait={handleGoToPortrait}
        onReplay={handleReplay}
        onToggleMute={handleToggleMute}
        onToggleFullscreen={handleToggleFullscreen}
        onInstallApp={promptInstall}
        onChangeTier={handleChangeTier}
      />
    </main>
  );
}
