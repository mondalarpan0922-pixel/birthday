import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { SceneId, TierConfig } from '../../types/experience';
import { AmbientBackdrop } from './AmbientBackdrop';
import { AsciiEnvelopeScene } from './AsciiEnvelopeScene';
import { BirthdayCakeScene } from './BirthdayCakeScene';
import { AsciiFireworks } from './AsciiFireworks';
import { HasifaPortraitScene, PortraitCameraFocus } from './HasifaPortraitScene';

interface ExperienceCanvasProps {
  scene: SceneId;
  tier: TierConfig;
  isLetterOpen: boolean;
  isEnvelopeDissolving: boolean;
  autoCutSignal: number;
  portraitReady: boolean;
  portraitFocus: PortraitCameraFocus;
  onEnvelopeFormed: () => void;
  onFlapOpened: () => void;
  onEnvelopeDissolved: () => void;
  onCakeReady: () => void;
  onCutProgress: (p: number) => void;
  onCakeCut: () => void;
  onPortraitCameraFocus: (focus: PortraitCameraFocus) => void;
  onPortraitRevealComplete: () => void;
}

/**
 * Smooth cross-platform cinematic camera director.
 * Adapts framing mathematically to live viewport aspect ratio so Windows Desktop, Laptops,
 * Android Tablets, and Android Smartphones (portrait & landscape) all stay perfectly framed!
 */
function CameraRig({
  scene,
  portraitFocus,
}: {
  scene: SceneId;
  portraitFocus: PortraitCameraFocus;
}) {
  const { camera, size } = useThree();
  const aspect = size.width / Math.max(1, size.height);
  const isPortraitScreen = aspect < 0.9;
  const isShortLandscape = size.height < 500 && aspect >= 1.3;
  // Exact perspective math for fov = 44° (tan(22°) ≈ 0.4040):
  // Keeps Windows desktop (>= 1.2 aspect) untouched while giving generous balanced margins on iPhones & Android!
  const tanHalfFov = 0.404;
  const isSmallPhone = size.width < 375;
  const envNeededWidth = isPortraitScreen ? (isSmallPhone ? 7.6 : 7.2) : 6.2;
  const letterNeededWidth = isPortraitScreen ? (isSmallPhone ? 6.8 : 6.3) : 5.4;
  const cakeNeededWidth = isPortraitScreen ? (isSmallPhone ? 5.9 : 5.5) : 4.9;
  const envelopeZ = Math.max(7.85, envNeededWidth / (2 * tanHalfFov * Math.max(0.32, aspect)));
  const letterZ = Math.max(7.35, letterNeededWidth / (2 * tanHalfFov * Math.max(0.32, aspect)));
  const cakeZ = Math.max(5.6, cakeNeededWidth / (2 * tanHalfFov * Math.max(0.35, aspect)));
  const narrowPull = aspect < 1.2 ? (1.2 - aspect) * 4.6 : 0;

  const targetPos = useRef(new THREE.Vector3(0, 0.1, 8.2));
  const targetLook = useRef(new THREE.Vector3(0, 0, 0));
  const currentLook = useRef(new THREE.Vector3(0, 0, 0));

  useEffect(() => {
    if (scene === 'intro') {
      targetPos.current.set(0, 0.2, 9.6 + narrowPull);
      targetLook.current.set(0, 0, 0);
    } else if (scene === 'envelope') {
      targetPos.current.set(0, 0.05, envelopeZ);
      // Shift look slightly downward on portrait phones so envelope centers harmoniously above subtitle/button!
      targetLook.current.set(0, isPortraitScreen ? -0.15 : 0.08, 0);
    } else if (scene === 'letter') {
      targetPos.current.set(0, 0.55, letterZ);
      targetLook.current.set(0, isPortraitScreen ? 0.35 : 0.5, 0);
    } else if (scene === 'cake') {
      targetPos.current.set(
        isPortraitScreen ? 0.45 : 1.55,
        isPortraitScreen ? 2.65 : 2.55,
        cakeZ
      );
      targetLook.current.set(isPortraitScreen ? 0.0 : 0.1, isPortraitScreen ? -0.2 : 0.05, 0);
    } else if (scene === 'fireworks') {
      targetPos.current.set(0.25, 1.85, 7.4 + narrowPull * 1.1);
      targetLook.current.set(0, 1.45, -1.5);
    } else if (scene === 'portrait') {
      // Phase 4: Cinematic macro zoom tour into eyes/glasses -> lips/nose -> smooth pull-out!
      if (portraitFocus === 'eyes' && !isShortLandscape) {
        targetPos.current.set(0.18, 1.05, isPortraitScreen ? 4.4 : 3.2);
        targetLook.current.set(0.18, 1.0, 0);
      } else if (portraitFocus === 'lips' && !isShortLandscape) {
        targetPos.current.set(0.14, 0.42, isPortraitScreen ? 4.5 : 3.35);
        targetLook.current.set(0.14, 0.4, 0);
      } else {
        const pZ = isPortraitScreen
          ? Math.max(7.2, 4.15 / (2 * tanHalfFov * Math.max(0.32, aspect)))
          : isShortLandscape
            ? 7.2
            : 6.2 + narrowPull * 0.55;
        targetPos.current.set(isShortLandscape ? 1.45 : 0, isPortraitScreen ? 0.22 : 0.12, pZ);
        targetLook.current.set(isShortLandscape ? 1.45 : 0, isPortraitScreen ? 0.1 : 0.05, 0);
      }
    }
  }, [scene, portraitFocus, narrowPull, isPortraitScreen, isShortLandscape, envelopeZ, letterZ, cakeZ]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    if (scene === 'portrait' && (portraitFocus === 'wide' || portraitFocus === 'final')) {
      const pZ = isPortraitScreen
        ? Math.max(7.2, 4.15 / (2 * tanHalfFov * Math.max(0.32, aspect)))
        : isShortLandscape
          ? 7.2
          : 6.2 + narrowPull * 0.55;
      targetPos.current.z = pZ + Math.sin(t * 0.2) * 0.1;
    }

    const lerpSpeed = scene === 'portrait' ? 1.25 : 1.8;
    camera.position.lerp(targetPos.current, dt * lerpSpeed);
    currentLook.current.lerp(targetLook.current, dt * (lerpSpeed + 0.2));
    camera.lookAt(currentLook.current);
  });

  return null;
}

export function ExperienceCanvas({
  scene,
  tier,
  isLetterOpen,
  isEnvelopeDissolving,
  autoCutSignal,
  portraitFocus,
  onEnvelopeFormed,
  onFlapOpened,
  onEnvelopeDissolved,
  onCakeReady,
  onCutProgress,
  onCakeCut,
  onPortraitCameraFocus,
  onPortraitRevealComplete,
}: ExperienceCanvasProps) {
  const showEnvelope = scene === 'envelope' || scene === 'letter';
  const showCake = scene === 'cake' || scene === 'fireworks';
  const showFireworks = scene === 'fireworks' || scene === 'portrait';
  const showPortrait = scene === 'portrait';

  return (
    <div className="fixed inset-0 w-screen max-w-full h-[100svh] h-[100dvh] touch-none overflow-hidden">
      <Canvas
        shadows={tier.enableShadows}
        dpr={tier.dpr}
        camera={{ position: [0, 0.2, 9.6], fov: 44, near: 0.1, far: 80 }}
        gl={{
          antialias: tier.tier !== 'performance',
          powerPreference: 'high-performance',
          alpha: false,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 0.94,
        }}
        style={{ touchAction: 'none' }}
      >
        <color attach="background" args={['#030306']} />
        <fog attach="fog" args={['#030306', 14, 38]} />

        <CameraRig scene={scene} portraitFocus={portraitFocus} />

        {/* Deep midnight starfield + bokeh lens embers */}
        <AmbientBackdrop dustCount={tier.ambientDustCount} scene={scene} />

        {/* Scenes 1 & 2: Magical Golden ASCII Envelope & Rising Cream Letter */}
        <AsciiEnvelopeScene
          cols={tier.envelopeGridCols}
          rows={tier.envelopeGridRows}
          visible={showEnvelope}
          isLetterOpen={isLetterOpen}
          isDissolving={isEnvelopeDissolving}
          onFormed={onEnvelopeFormed}
          onFlapOpened={onFlapOpened}
          onDissolved={onEnvelopeDissolved}
        />

        {/* Scenes 3 & 4: Realistic 3D Birthday Cake + Real Interactive Knife Cutting */}
        <BirthdayCakeScene
          visible={showCake}
          isFireworksActive={scene === 'fireworks'}
          autoCutSignal={autoCutSignal}
          onReady={onCakeReady}
          onCutProgress={onCutProgress}
          onCakeCut={onCakeCut}
        />

        {/* Grand Multi-Wave ASCII Fireworks Celebration */}
        <AsciiFireworks
          active={showFireworks}
          fadeToPortrait={scene === 'portrait'}
          scale={tier.fireworkScale}
        />

        {/* Scene 6: 5-Phase Kinetic Multilingual Typography Portrait of Hasifa */}
        <HasifaPortraitScene
          visible={showPortrait}
          targetH={tier.portraitTargetH}
          onCameraFocus={onPortraitCameraFocus}
          onRevealComplete={onPortraitRevealComplete}
        />

        {/* Controlled selective bloom — never overexposes envelope, letter, or Hasifa's portrait! */}
        {tier.enableBloom && scene !== 'portrait' && (
          <EffectComposer multisampling={0}>
            <Bloom
              mipmapBlur
              luminanceThreshold={0.86}
              intensity={scene === 'fireworks' ? 0.62 : scene === 'cake' ? 0.42 : 0.26}
              radius={0.58}
            />
            <Vignette eskil={false} offset={0.32} darkness={0.48} />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}
