import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import gsap from 'gsap';
import {
  HASIFA_MULTILINGUAL_LIBRARY,
  buildMultilingualHasifaPortrait,
  createMultilingualWordAtlas,
  ensureMultilingualFontsLoaded,
} from '../../utils/multilingualHasifaPortrait';
import { audioEngine } from '../../utils/audioEngine';

interface HasifaPortraitSceneProps {
  visible: boolean;
  sampleW: number;
  sampleH: number;
  onRevealComplete: () => void;
}

// Exact 3:4 aspect ratio matching public/hasifa.jpg (960 x 1280)
// Scaled large & immersive (~82% of viewport height) floating DIRECTLY in midnight darkness!
const PORTRAIT_W = 3.6;
const PORTRAIT_H = 4.8;

/**
 * Scene 5: FRAMELESS, BORDERLESS, FULL-SCREEN Multilingual Typographic Portrait of HASIFA.
 * - ZERO rectangular frame, ZERO gold borders, ZERO box/card container!
 * - Organic wispy hair & silhouette edges dissolve seamlessly into deep midnight darkness.
 * - 100% constructed from verified multilingual transliterations of her name HASIFA:
 *   English, Bengali, Hindi, Arabic, Urdu, Japanese, Korean, Chinese, Russian & Greek.
 * - 7-stage formation: Hair -> Face Outline -> Glasses -> Eyes -> Nose -> Lips -> Complete Portrait.
 * - Once formed, facial details remain rock-steady while delicate outer words float gently away.
 */
export function HasifaPortraitScene({
  visible,
  sampleW,
  onRevealComplete,
}: HasifaPortraitSceneProps) {
  const { gl } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const portraitMatRef = useRef<THREE.ShaderMaterial>(null);
  const swirlMatRef = useRef<THREE.ShaderMaterial>(null);
  const driftMatRef = useRef<THREE.ShaderMaterial>(null);

  const [portraitTex, setPortraitTex] = useState<THREE.CanvasTexture | null>(null);
  const [revealMaskTex, setRevealMaskTex] = useState<THREE.CanvasTexture | null>(null);
  const [wordAtlasTex, setWordAtlasTex] = useState<THREE.CanvasTexture | null>(null);
  const startedRef = useRef(false);

  const animState = useRef({
    reveal: 0, // 0 -> 1.38 smooth 7-stage GPU reveal
    swirlAssemble: 0,
    swirlFade: 1,
    driftOpacity: 0,
  });

  // Precompute all script fonts + transparent-edged organic multilingual portrait canvas
  useEffect(() => {
    if (!visible || portraitTex) return;
    let cancelled = false;

    const loadAll = async () => {
      await ensureMultilingualFontsLoaded();
      if (cancelled) return;

      const atlas = createMultilingualWordAtlas();
      setWordAtlasTex(atlas);

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = '/hasifa.jpg';
      img.onload = () => {
        if (cancelled) return;

        const isCompact = sampleW < 120;
        const targetH = isCompact ? 1560 : 2160;
        const assets = buildMultilingualHasifaPortrait(img, targetH);

        const pTex = new THREE.CanvasTexture(assets.portraitCanvas);
        pTex.colorSpace = THREE.SRGBColorSpace;
        pTex.minFilter = THREE.LinearMipmapLinearFilter;
        pTex.magFilter = THREE.LinearFilter;
        pTex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
        pTex.generateMipmaps = true;
        pTex.needsUpdate = true;

        const rTex = new THREE.CanvasTexture(assets.revealMaskCanvas);
        rTex.minFilter = THREE.LinearFilter;
        rTex.magFilter = THREE.LinearFilter;
        rTex.needsUpdate = true;

        setPortraitTex(pTex);
        setRevealMaskTex(rTex);
      };
    };

    loadAll();
    return () => {
      cancelled = true;
    };
  }, [visible, portraitTex, sampleW, gl]);

  // Swirling 3D multilingual "HASIFA" words flying inward during formation
  const swirlGeo = useMemo(() => {
    const count = 280;
    const pos = new Float32Array(count * 3);
    const scatter = new Float32Array(count * 3);
    const wordIdx = new Float32Array(count);
    const seed = new Float32Array(count);
    const size = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Cluster organically in an oval silhouette (never a rectangle!)
      const r = Math.pow(Math.random(), 0.7);
      const a = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r * (PORTRAIT_W * 0.44);
      pos[i * 3 + 1] = Math.sin(a) * r * (PORTRAIT_H * 0.44);
      pos[i * 3 + 2] = (Math.random() - 0.5) * 0.5;

      const sAng = Math.random() * Math.PI * 2;
      const dist = 3.2 + Math.random() * 5.2;
      scatter[i * 3] = Math.cos(sAng) * dist * 1.15;
      scatter[i * 3 + 1] = Math.sin(sAng) * dist * 0.85;
      scatter[i * 3 + 2] = (Math.random() - 0.5) * 3.8 + 0.6;

      wordIdx[i] = i % HASIFA_MULTILINGUAL_LIBRARY.length;
      seed[i] = Math.random() * Math.PI * 2;
      size[i] = 36 + Math.random() * 28;
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aScatter', new THREE.BufferAttribute(scatter, 3));
    g.setAttribute('aWord', new THREE.BufferAttribute(wordIdx, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    return g;
  }, []);

  // Organic wispy multilingual words drifting naturally OUTWARD from her hair & outer edges
  // (NEVER crossing over her eyes, nose, lips, glasses, or face!)
  const driftGeo = useMemo(() => {
    const count = 68;
    const pos = new Float32Array(count * 3);
    const wordIdx = new Float32Array(count);
    const seed = new Float32Array(count);
    const size = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Distribute organically around an irregular outer halo encircling her head & hair
      const ang = Math.random() * Math.PI * 2;
      const rx = PORTRAIT_W * (0.44 + Math.random() * 0.65);
      const ry = PORTRAIT_H * (0.42 + Math.random() * 0.28);
      pos[i * 3] = Math.cos(ang) * rx;
      pos[i * 3 + 1] = Math.sin(ang) * ry;
      pos[i * 3 + 2] = -0.35 + (Math.random() - 0.5) * 1.6;
      wordIdx[i] = i % HASIFA_MULTILINGUAL_LIBRARY.length;
      seed[i] = Math.random() * Math.PI * 2;
      size[i] = 32 + Math.random() * 26;
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aWord', new THREE.BufferAttribute(wordIdx, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    return g;
  }, []);

  // Choreographed 7-stage formation reveal
  useEffect(() => {
    if (!visible || !portraitTex || !revealMaskTex || !wordAtlasTex || startedRef.current) return;
    startedRef.current = true;

    audioEngine.playPortraitReveal();

    const tl = gsap.timeline();
    tl.to(animState.current, {
      swirlAssemble: 1,
      duration: 2.3,
      ease: 'power2.out',
    });
    // Hair -> Face outline -> Glasses -> Eyes -> Nose -> Lips -> Full dissolving portrait
    tl.to(
      animState.current,
      {
        reveal: 1.38,
        duration: 4.3,
        ease: 'power1.inOut',
      },
      0.55
    );
    tl.to(
      animState.current,
      {
        driftOpacity: 1,
        duration: 1.8,
        ease: 'power2.out',
      },
      2.2
    );
    tl.to(
      animState.current,
      {
        swirlFade: 0,
        duration: 1.5,
        ease: 'power2.inOut',
        onComplete: () => onRevealComplete(),
      },
      3.55
    );

    return () => {
      tl.kill();
    };
  }, [visible, portraitTex, revealMaskTex, wordAtlasTex, onRevealComplete]);

  const portraitUniforms = useMemo(
    () => ({
      uTex: { value: portraitTex },
      uMask: { value: revealMaskTex },
      uReveal: { value: 0 },
    }),
    [portraitTex, revealMaskTex]
  );

  const swirlUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAtlas: { value: wordAtlasTex },
      uAssemble: { value: 0 },
      uFade: { value: 1 },
    }),
    [wordAtlasTex]
  );

  const driftUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAtlas: { value: wordAtlasTex },
      uOpacity: { value: 0 },
    }),
    [wordAtlasTex]
  );

  useEffect(() => {
    if (portraitMatRef.current) {
      portraitMatRef.current.uniforms.uTex.value = portraitTex;
      portraitMatRef.current.uniforms.uMask.value = revealMaskTex;
    }
    if (swirlMatRef.current) swirlMatRef.current.uniforms.uAtlas.value = wordAtlasTex;
    if (driftMatRef.current) driftMatRef.current.uniforms.uAtlas.value = wordAtlasTex;
  }, [portraitTex, revealMaskTex, wordAtlasTex]);

  useFrame((state) => {
    if (!visible) return;
    const t = state.clock.elapsedTime;
    const s = animState.current;

    if (portraitMatRef.current) {
      portraitMatRef.current.uniforms.uReveal.value = s.reveal;
    }
    if (swirlMatRef.current) {
      swirlMatRef.current.uniforms.uTime.value = t;
      swirlMatRef.current.uniforms.uAssemble.value = s.swirlAssemble;
      swirlMatRef.current.uniforms.uFade.value = s.swirlFade;
    }
    if (driftMatRef.current) {
      driftMatRef.current.uniforms.uTime.value = t;
      driftMatRef.current.uniforms.uOpacity.value = s.driftOpacity;
    }
    // Keep completed portrait calm, steady, and unmistakably recognizable!
    if (groupRef.current) {
      const px = state.pointer.x * 0.022;
      const py = state.pointer.y * 0.014;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        px,
        0.04
      );
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        -py,
        0.04
      );
    }
  });

  if (!visible || !portraitTex || !revealMaskTex || !wordAtlasTex) return null;

  return (
    // Raised gracefully so the full-height organic dissolving portrait commands ~82% of viewport height
    // with ZERO frame, ZERO border, ZERO box, floating directly inside deep midnight black!
    <group ref={groupRef} position={[0, 0.38, 0]}>
      {/* ==================== 1. FRAMELESS TRANSPARENT MULTILINGUAL "HASIFA" PORTRAIT ==================== */}
      <mesh position={[0, 0, 0]}>
        <planeGeometry args={[PORTRAIT_W, PORTRAIT_H]} />
        <shaderMaterial
          ref={portraitMatRef}
          transparent
          depthWrite={false}
          toneMapped={false}
          uniforms={portraitUniforms}
          vertexShader={`
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            uniform sampler2D uTex;
            uniform sampler2D uMask;
            uniform float uReveal;
            varying vec2 vUv;

            void main() {
              vec4 tex = texture2D(uTex, vUv);
              if (tex.a < 0.01) discard;

              float order = texture2D(uMask, vUv).r;
              float vis = smoothstep(order - 0.16, order + 0.06, uReveal);
              float finalAlpha = tex.a * vis;
              if (finalAlpha < 0.01) discard;

              gl_FragColor = vec4(tex.rgb, finalAlpha);
            }
          `}
        />
      </mesh>

      {/* ==================== 2. SWIRLING 3D MULTILINGUAL FORMATION WORDS ==================== */}
      <points geometry={swirlGeo} frustumCulled={false}>
        <shaderMaterial
          ref={swirlMatRef}
          transparent
          depthWrite={false}
          blending={THREE.NormalBlending}
          uniforms={swirlUniforms}
          vertexShader={`
            attribute vec3 aScatter;
            attribute float aWord;
            attribute float aSeed;
            attribute float aSize;

            uniform float uTime;
            uniform float uAssemble;

            varying float vWord;
            varying float vAlpha;

            void main() {
              float delay = fract(aSeed * 0.27) * 0.3;
              float p = clamp((uAssemble - delay) / 0.7, 0.0, 1.0);
              float ease = 1.0 - pow(1.0 - p, 3.0);

              vec3 cur = mix(aScatter, position, ease);
              cur.x += sin(uTime * 1.1 + aSeed) * (1.0 - ease) * 0.28;
              cur.y += cos(uTime * 1.0 + aSeed * 1.3) * (1.0 - ease) * 0.24;

              vec4 mv = modelViewMatrix * vec4(cur, 1.0);
              gl_Position = projectionMatrix * mv;
              gl_PointSize = clamp(aSize * (6.2 / max(-mv.z, 1.0)), 18.0, 88.0);

              vWord = aWord;
              vAlpha = 0.25 + 0.65 * ease;
            }
          `}
          fragmentShader={`
            uniform sampler2D uAtlas;
            uniform float uFade;
            varying float vWord;
            varying float vAlpha;

            void main() {
              if (uFade < 0.01) discard;
              vec2 uv = gl_PointCoord;
              uv.y = (uv.y - 0.5) * 2.66 + 0.5;
              if (uv.y < 0.0 || uv.y > 1.0) discard;

              float col = mod(vWord, 2.0);
              float row = floor(vWord / 2.0);
              vec2 atlasUV = vec2(
                (col + uv.x) / 2.0,
                (5.0 - 1.0 - row + (1.0 - uv.y)) / 5.0
              );
              float a = texture2D(uAtlas, atlasUV).a;
              if (a < 0.08) discard;
              gl_FragColor = vec4(vec3(0.92, 0.76, 0.40), a * vAlpha * uFade * 0.76);
            }
          `}
        />
      </points>

      {/* ==================== 3. ORGANIC DISSOLVING NAMES DRIFTING INTO DARKNESS ==================== */}
      <points geometry={driftGeo} frustumCulled={false}>
        <shaderMaterial
          ref={driftMatRef}
          transparent
          depthWrite={false}
          blending={THREE.NormalBlending}
          uniforms={driftUniforms}
          vertexShader={`
            attribute float aWord;
            attribute float aSeed;
            attribute float aSize;
            uniform float uTime;
            varying float vWord;
            varying float vAlpha;

            void main() {
              vec3 pos = position;
              pos.y += sin(uTime * 0.36 + aSeed) * 0.22;
              pos.x += cos(uTime * 0.30 + aSeed * 1.4) * 0.18;
              vec4 mv = modelViewMatrix * vec4(pos, 1.0);
              gl_Position = projectionMatrix * mv;
              gl_PointSize = clamp(aSize * (6.2 / max(-mv.z, 1.0)), 22.0, 68.0);
              vWord = aWord;
              vAlpha = 0.28 + 0.46 * (sin(uTime * 0.9 + aSeed) * 0.5 + 0.5);
            }
          `}
          fragmentShader={`
            uniform sampler2D uAtlas;
            uniform float uOpacity;
            varying float vWord;
            varying float vAlpha;

            void main() {
              if (uOpacity < 0.01) discard;
              vec2 uv = gl_PointCoord;
              uv.y = (uv.y - 0.5) * 2.66 + 0.5;
              if (uv.y < 0.0 || uv.y > 1.0) discard;

              float col = mod(vWord, 2.0);
              float row = floor(vWord / 2.0);
              vec2 atlasUV = vec2(
                (col + uv.x) / 2.0,
                (5.0 - 1.0 - row + (1.0 - uv.y)) / 5.0
              );
              float a = texture2D(uAtlas, atlasUV).a;
              if (a < 0.08) discard;
              gl_FragColor = vec4(vec3(0.86, 0.69, 0.36), a * vAlpha * uOpacity * 0.62);
            }
          `}
        />
      </points>
    </group>
  );
}
