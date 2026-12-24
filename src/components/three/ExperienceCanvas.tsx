import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { SceneId, TierConfig } from '../../types/experience';
import { AmbientBackdrop } from './AmbientBackdrop';
import { AsciiEnvelopeScene } from './AsciiEnvelopeScene';
import { BirthdayCakeScene } from './BirthdayCakeScene';
import { AsciiFireworks } from './AsciiFireworks';
import { HasifaPortraitScene } from './HasifaPortraitScene';

interface ExperienceCanvasProps {
  scene: SceneId;
  tier: TierConfig;
  isLetterOpen: boolean;
  isEnvelopeDissolving: boolean;
  autoCutSignal: number;
  portraitReady: boolean;
  onEnvelopeFormed: () => void;
  onFlapOpened: () => void;
  onEnvelopeDissolved: () => void;
  onCakeReady: () => void;
  onCutProgress: (p: number) => void;
  onCakeCut: () => void;
  onPortraitRevealComplete: () => void;
}

/**
 * Smooth cinematic camera director that smoothly glides between all five interconnected scenes.
 */
function CameraRig({ scene, isMobile }: { scene: SceneId; isMobile: boolean }) {
  const { camera } = useThree();
  const targetPos = useRef(new THREE.Vector3(0, 0.1, isMobile ? 10.5 : 8.2));
  const targetLook = useRef(new THREE.Vector3(0, 0, 0));
  const currentLook = useRef(new THREE.Vector3(0, 0, 0));

  useEffect(() => {
    const mobilePull = isMobile ? 2.4 : 0;
    if (scene === 'intro') {
      targetPos.current.set(0, 0.2, 9.6 + mobilePull);
      targetLook.current.set(0, 0, 0);
    } else if (scene === 'envelope') {
      targetPos.current.set(0, 0.05, 7.85 + mobilePull);
      targetLook.current.set(0, 0.08, 0);
    } else if (scene === 'letter') {
      targetPos.current.set(0, 0.55, 7.35 + mobilePull);
      targetLook.current.set(0, 0.5, 0);
    } else if (scene === 'cake') {
      targetPos.current.set(1.55, 2.55, 5.55 + mobilePull * 0.9);
      targetLook.current.set(0.1, 0.05, 0);
    } else if (scene === 'fireworks') {
      targetPos.current.set(0.35, 1.85, 7.4 + mobilePull * 0.85);
      targetLook.current.set(0, 1.45, -1.5);
    } else if (scene === 'portrait') {
      // Full-screen frameless organic portrait occupying ~82% of viewport height directly in darkness!
      targetPos.current.set(0, 0.12, 6.2 + mobilePull * 0.72);
      targetLook.current.set(0, 0.05, 0);
    }
  }, [scene, isMobile]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    // Very subtle calm breathing zoom on the frameless full-screen portrait
    if (scene === 'portrait') {
      const mobilePull = isMobile ? 2.4 : 0;
      targetPos.current.z = 6.2 + mobilePull * 0.72 + Math.sin(t * 0.2) * 0.12;
    }

    camera.position.lerp(targetPos.current, dt * 1.65);
    currentLook.current.lerp(targetLook.current, dt * 1.9);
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
  onEnvelopeFormed,
  onFlapOpened,
  onEnvelopeDissolved,
  onCakeReady,
  onCutProgress,
  onCakeCut,
  onPortraitRevealComplete,
}: ExperienceCanvasProps) {
  const showEnvelope = scene === 'envelope' || scene === 'letter';
  const showCake = scene === 'cake' || scene === 'fireworks';
  const showFireworks = scene === 'fireworks' || scene === 'portrait';
  const showPortrait = scene === 'portrait';

  return (
    <div className="fixed inset-0 w-full h-full touch-none">
      <Canvas
        shadows
        dpr={tier.dpr}
        camera={{ position: [0, 0.2, 9.6], fov: 44, near: 0.1, far: 80 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          alpha: false,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 0.94,
        }}
        style={{ touchAction: 'none' }}
      >
        <color attach="background" args={['#030306']} />
        <fog attach="fog" args={['#030306', 14, 38]} />

        <CameraRig scene={scene} isMobile={tier.isMobile} />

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

        {/* Scene 5: Grand Hasifa Portrait ASCII + Exact Photo Reveal */}
        <HasifaPortraitScene
          visible={showPortrait}
          sampleW={tier.portraitSampleW}
          sampleH={tier.portraitSampleH}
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
