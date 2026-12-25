import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import gsap from 'gsap';
import {
  ATLAS_COLS,
  ATLAS_ROWS,
  HASIFA_MULTILINGUAL_LIBRARY,
  buildMultilingualHasifaPortrait,
  createMultilingualWordAtlas,
  ensureMultilingualFontsLoaded,
} from '../../utils/multilingualHasifaPortrait';
import { audioEngine } from '../../utils/audioEngine';

export type PortraitCameraFocus = 'wide' | 'eyes' | 'lips' | 'final';

interface HasifaPortraitSceneProps {
  visible: boolean;
  targetH: number;
  onCameraFocus: (focus: PortraitCameraFocus) => void;
  onRevealComplete: () => void;
}

// Exact 3:4 aspect ratio matching public/hasifa.jpg (960 x 1280)
const PORTRAIT_W = 3.6;
const PORTRAIT_H = 4.8;

/**
 * Scene 6: 5-Phase Kinetic Multilingual Typography Portrait Animation of HASIFA.
 * ZERO "I LOVE YOU" phrases, ZERO normal photograph underneath, ZERO rectangular frame!
 *
 * Phase 1 (Word Explosion): Large & mid-size multilingual HASIFA words fly, rotate, scale & float
 *   across the dark canvas in gold, champagne, ivory, rose-pink & subtle purple.
 * Phase 2 (Typography Transformation): Words shrink and spiral tightly inward toward the center.
 * Phase 3 (Face Reconstruction): Organic 7-stage reveal (hair -> outline -> glasses -> eyes -> nose -> lips).
 * Phase 4 (Cinematic Macro Zoom): Smooth camera zoom into eyes/glasses -> glide to lips/nose -> smooth pull-out.
 * Phase 5 (Final Reveal): Complete sharp frameless multilingual portrait rests peacefully while
 *   delicate gold, pink & purple names float gently around the outer darkness.
 */
export function HasifaPortraitScene({
  visible,
  targetH,
  onCameraFocus,
  onRevealComplete,
}: HasifaPortraitSceneProps) {
  const { gl } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const portraitMatRef = useRef<THREE.ShaderMaterial>(null);
  const heroSwirlMatRef = useRef<THREE.ShaderMaterial>(null);
  const denseSwirlMatRef = useRef<THREE.ShaderMaterial>(null);
  const driftMatRef = useRef<THREE.ShaderMaterial>(null);

  const [portraitTex, setPortraitTex] = useState<THREE.CanvasTexture | null>(null);
  const [revealMaskTex, setRevealMaskTex] = useState<THREE.CanvasTexture | null>(null);
  const [wordAtlasTex, setWordAtlasTex] = useState<THREE.CanvasTexture | null>(null);
  const startedRef = useRef(false);

  const animState = useRef({
    explode: 0, // Phase 1: dramatic large words burst outward & scale in
    converge: 0, // Phase 2: words shrink & spiral inward into the face
    reveal: 0, // Phase 3: 7-stage GPU reveal mask of full portrait
    swirlFade: 1, // smoothly dissolves swirling particles as sharp canvas locks in
    driftOpacity: 0, // Phase 5: subtle outer floating words
  });

  // Precompute all 14 Unicode script fonts + high-res transparent-edged portrait canvas ONCE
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
  }, [visible, portraitTex, targetH, gl]);

  // Helper palette: golden, champagne, ivory, rose-pink & subtle purple
  const buildWordColor = (seed: number): [number, number, number] => {
    const pick = seed % 1;
    if (pick < 0.42) return [0.95, 0.78, 0.36]; // metallic gold
    if (pick < 0.64) return [0.98, 0.89, 0.66]; // champagne
    if (pick < 0.76) return [1.0, 0.96, 0.88]; // warm ivory
    if (pick < 0.9) return [0.96, 0.54, 0.72]; // rose pink
    return [0.74, 0.56, 0.94]; // subtle amethyst purple
  };

  // PHASE 1 & 2 HERO LARGE WORDS: Bold dramatic multilingual HASIFA words sweeping across the frame
  const heroGeo = useMemo(() => {
    const count = 42;
    const pos = new Float32Array(count * 3);
    const scatter = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const wordIdx = new Float32Array(count);
    const seed = new Float32Array(count);
    const size = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const rad = 1.6 + Math.random() * 4.4;
      // Wide dramatic explosion positions spanning the entire black cinema screen
      scatter[i * 3] = Math.cos(ang) * rad * 1.35;
      scatter[i * 3 + 1] = Math.sin(ang) * rad * 0.78;
      scatter[i * 3 + 2] = -0.8 + Math.random() * 3.4;

      // Target tightly inside the portrait center as they shrink during Phase 2
      const tr = Math.pow(Math.random(), 0.75);
      pos[i * 3] = Math.cos(ang) * tr * (PORTRAIT_W * 0.38);
      pos[i * 3 + 1] = Math.sin(ang) * tr * (PORTRAIT_H * 0.38);
      pos[i * 3 + 2] = (Math.random() - 0.5) * 0.4;

      const c = buildWordColor((i * 0.37) % 1);
      colors[i * 3] = c[0];
      colors[i * 3 + 1] = c[1];
      colors[i * 3 + 2] = c[2];

      wordIdx[i] = i % HASIFA_MULTILINGUAL_LIBRARY.length;
      seed[i] = Math.random() * Math.PI * 2;
      size[i] = 95 + Math.random() * 80; // HUGE dramatic kinetic typography!
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aScatter', new THREE.BufferAttribute(scatter, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('aWord', new THREE.BufferAttribute(wordIdx, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    return g;
  }, []);

  // PHASE 2 & 3 DENSE MULTILINGUAL STREAM: Hundreds of smaller words converging into her face
  const denseGeo = useMemo(() => {
    const count = 320;
    const pos = new Float32Array(count * 3);
    const scatter = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const wordIdx = new Float32Array(count);
    const seed = new Float32Array(count);
    const size = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const r = Math.pow(Math.random(), 0.68);
      const a = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r * (PORTRAIT_W * 0.44);
      pos[i * 3 + 1] = Math.sin(a) * r * (PORTRAIT_H * 0.44);
      pos[i * 3 + 2] = (Math.random() - 0.5) * 0.45;

      const sAng = Math.random() * Math.PI * 2;
      const dist = 2.8 + Math.random() * 5.6;
      scatter[i * 3] = Math.cos(sAng) * dist * 1.25;
      scatter[i * 3 + 1] = Math.sin(sAng) * dist * 0.85;
      scatter[i * 3 + 2] = (Math.random() - 0.5) * 4.0 + 0.5;

      const c = buildWordColor((i * 0.618) % 1);
      colors[i * 3] = c[0];
      colors[i * 3 + 1] = c[1];
      colors[i * 3 + 2] = c[2];

      wordIdx[i] = i % HASIFA_MULTILINGUAL_LIBRARY.length;
      seed[i] = Math.random() * Math.PI * 2;
      size[i] = 32 + Math.random() * 28;
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aScatter', new THREE.BufferAttribute(scatter, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('aWord', new THREE.BufferAttribute(wordIdx, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    return g;
  }, []);

  // PHASE 5 FLOATING OUTER NAMES: Golden, pink & subtle purple names floating gracefully around her!
  const driftGeo = useMemo(() => {
    const count = 76;
    const pos = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const wordIdx = new Float32Array(count);
    const seed = new Float32Array(count);
    const size = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rx = PORTRAIT_W * (0.48 + Math.random() * 0.65);
      const ry = PORTRAIT_H * (0.42 + Math.random() * 0.28);
      pos[i * 3] = Math.cos(ang) * rx;
      pos[i * 3 + 1] = Math.sin(ang) * ry;
      pos[i * 3 + 2] = -0.35 + (Math.random() - 0.5) * 1.5;

      const c = buildWordColor((i * 0.43 + 0.1) % 1);
      colors[i * 3] = c[0];
      colors[i * 3 + 1] = c[1];
      colors[i * 3 + 2] = c[2];

      wordIdx[i] = i % HASIFA_MULTILINGUAL_LIBRARY.length;
      seed[i] = Math.random() * Math.PI * 2;
      size[i] = 30 + Math.random() * 28;
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('aWord', new THREE.BufferAttribute(wordIdx, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    return g;
  }, []);

  // Explicit GPU cleanup on unmount/replay
  useEffect(() => {
    return () => {
      portraitTex?.dispose();
      revealMaskTex?.dispose();
      wordAtlasTex?.dispose();
    };
  }, [portraitTex, revealMaskTex, wordAtlasTex]);

  useEffect(() => {
    return () => {
      heroGeo.dispose();
      denseGeo.dispose();
      driftGeo.dispose();
    };
  }, [heroGeo, denseGeo, driftGeo]);

  // Choreographed 5-Phase Kinetic Typography Movie Timeline!
  useEffect(() => {
    if (!visible || !portraitTex || !revealMaskTex || !wordAtlasTex || startedRef.current) return;
    startedRef.current = true;

    audioEngine.playPortraitReveal();
    onCameraFocus('wide');

    const tl = gsap.timeline();

    // PHASE 1: Dramatic Word Explosion across dark screen (0 -> 2.1s)
    tl.to(animState.current, {
      explode: 1,
      duration: 1.55,
      ease: 'power2.out',
    });

    // PHASE 2: Typography Transformation — large & dense words shrink and spiral inward (1.6 -> 4.3s)
    tl.to(
      animState.current,
      {
        converge: 1,
        duration: 2.65,
        ease: 'power3.inOut',
      },
      1.6
    );

    // PHASE 3: Face Reconstruction — hair -> outline -> glasses -> eyes -> nose -> lips -> full! (2.6 -> 6.0s)
    tl.to(
      animState.current,
      {
        reveal: 1.38,
        duration: 3.4,
        ease: 'power1.inOut',
      },
      2.6
    );

    // Clear kinetic overlay words cleanly so face details stand 100% razor-sharp!
    tl.to(
      animState.current,
      {
        swirlFade: 0,
        duration: 1.25,
        ease: 'power2.inOut',
      },
      4.55
    );

    // Bring in gentle golden, pink & purple ambient outer words
    tl.to(
      animState.current,
      {
        driftOpacity: 1,
        duration: 1.6,
        ease: 'power2.out',
      },
      4.9
    );

    // PHASE 4: Cinematic Macro Zoom Tour (shows eyes/glasses -> lips/nose -> smooth pull-out!)
    tl.call(() => onCameraFocus('eyes'), [], 6.0);
    tl.call(() => onCameraFocus('lips'), [], 8.0);
    // PHASE 5: Pull smoothly back to serene Final Reveal & show Replay button!
    tl.call(
      () => {
        onCameraFocus('final');
        onRevealComplete();
      },
      [],
      9.85
    );

    return () => {
      tl.kill();
    };
  }, [visible, portraitTex, revealMaskTex, wordAtlasTex, onCameraFocus, onRevealComplete]);

  const wordFragShader = `
    uniform sampler2D uAtlas;
    uniform float uFade;
    varying float vWord;
    varying float vAlpha;
    varying vec3 vColor;

    void main() {
      if (uFade < 0.01 || vAlpha < 0.01) discard;
      vec2 uv = gl_PointCoord;
      // Fit 3:1 landscape word sprite neatly inside square point sprite (zero distortion!)
      uv.y = (uv.y - 0.5) * 3.0 + 0.5;
      if (uv.y < 0.0 || uv.y > 1.0) discard;

      float col = mod(vWord, ${ATLAS_COLS}.0);
      float row = floor(vWord / ${ATLAS_COLS}.0);
      vec2 atlasUV = vec2(
        (col + uv.x) / ${ATLAS_COLS}.0,
        (${ATLAS_ROWS}.0 - 1.0 - row + (1.0 - uv.y)) / ${ATLAS_ROWS}.0
      );
      float a = texture2D(uAtlas, atlasUV).a;
      if (a < 0.08) discard;
      gl_FragColor = vec4(vColor, a * vAlpha * uFade);
    }
  `;

  const portraitUniforms = useMemo(
    () => ({
      uTex: { value: portraitTex },
      uMask: { value: revealMaskTex },
      uReveal: { value: 0 },
    }),
    [portraitTex, revealMaskTex]
  );

  const heroUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAtlas: { value: wordAtlasTex },
      uExplode: { value: 0 },
      uConverge: { value: 0 },
      uFade: { value: 1 },
    }),
    [wordAtlasTex]
  );

  const denseUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAtlas: { value: wordAtlasTex },
      uExplode: { value: 0 },
      uConverge: { value: 0 },
      uFade: { value: 1 },
    }),
    [wordAtlasTex]
  );

  const driftUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAtlas: { value: wordAtlasTex },
      uFade: { value: 0 },
    }),
    [wordAtlasTex]
  );

  useEffect(() => {
    if (portraitMatRef.current) {
      portraitMatRef.current.uniforms.uTex.value = portraitTex;
      portraitMatRef.current.uniforms.uMask.value = revealMaskTex;
    }
    if (heroSwirlMatRef.current) heroSwirlMatRef.current.uniforms.uAtlas.value = wordAtlasTex;
    if (denseSwirlMatRef.current) denseSwirlMatRef.current.uniforms.uAtlas.value = wordAtlasTex;
    if (driftMatRef.current) driftMatRef.current.uniforms.uAtlas.value = wordAtlasTex;
  }, [portraitTex, revealMaskTex, wordAtlasTex]);

  useFrame((state) => {
    if (!visible) return;
    const t = state.clock.elapsedTime;
    const s = animState.current;

    if (portraitMatRef.current) {
      portraitMatRef.current.uniforms.uReveal.value = s.reveal;
    }
    if (heroSwirlMatRef.current) {
      heroSwirlMatRef.current.uniforms.uTime.value = t;
      heroSwirlMatRef.current.uniforms.uExplode.value = s.explode;
      heroSwirlMatRef.current.uniforms.uConverge.value = s.converge;
      heroSwirlMatRef.current.uniforms.uFade.value = s.swirlFade;
    }
    if (denseSwirlMatRef.current) {
      denseSwirlMatRef.current.uniforms.uTime.value = t;
      denseSwirlMatRef.current.uniforms.uExplode.value = s.explode;
      denseSwirlMatRef.current.uniforms.uConverge.value = s.converge;
      denseSwirlMatRef.current.uniforms.uFade.value = s.swirlFade;
    }
    if (driftMatRef.current) {
      driftMatRef.current.uniforms.uTime.value = t;
      driftMatRef.current.uniforms.uFade.value = s.driftOpacity * 0.65;
    }
    if (groupRef.current) {
      const px = state.pointer.x * 0.022;
      const py = state.pointer.y * 0.014;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, px, 0.04);
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, -py, 0.04);
    }
  });

  if (!visible || !portraitTex || !revealMaskTex || !wordAtlasTex) return null;

  const kineticVertShader = `
    attribute vec3 aScatter;
    attribute vec3 aColor;
    attribute float aWord;
    attribute float aSeed;
    attribute float aSize;

    uniform float uTime;
    uniform float uExplode;
    uniform float uConverge;

    varying float vWord;
    varying float vAlpha;
    varying vec3 vColor;

    void main() {
      // Phase 1: float/burst into wide dark canvas
      vec3 start = aScatter * (0.35 + 0.65 * uExplode);
      start.x += sin(uTime * 0.9 + aSeed) * (1.0 - uConverge) * 0.35;
      start.y += cos(uTime * 0.75 + aSeed * 1.4) * (1.0 - uConverge) * 0.28;

      // Phase 2: spiral tightly inward toward the exact facial silhouette
      float delay = fract(aSeed * 0.29) * 0.26;
      float p = clamp((uConverge - delay) / 0.74, 0.0, 1.0);
      float ease = 1.0 - pow(1.0 - p, 3.0);

      vec3 cur = mix(start, position, ease);
      vec4 mv = modelViewMatrix * vec4(cur, 1.0);
      gl_Position = projectionMatrix * mv;

      // Shrink smoothly from bold dramatic explosion words -> tight delicate portrait glyphs!
      float scaleFactor = mix(1.0, 0.36, ease);
      gl_PointSize = clamp(aSize * scaleFactor * (6.2 / max(-mv.z, 1.0)), 14.0, 155.0);

      vWord = aWord;
      vColor = aColor;
      vAlpha = clamp(uExplode * 1.2, 0.0, 0.92);
    }
  `;

  return (
    <group ref={groupRef} position={[0, 0.38, 0]}>
      {/* ==================== FRAMELESS TRANSPARENT 14-SCRIPT "HASIFA" PORTRAIT ==================== */}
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

      {/* ==================== PHASE 1 & 2: LARGE HERO MULTILINGUAL WORD EXPLOSION ==================== */}
      <points geometry={heroGeo} frustumCulled={false}>
        <shaderMaterial
          ref={heroSwirlMatRef}
          transparent
          depthWrite={false}
          blending={THREE.NormalBlending}
          uniforms={heroUniforms}
          vertexShader={kineticVertShader}
          fragmentShader={wordFragShader}
        />
      </points>

      {/* ==================== PHASE 2 & 3: DENSE CONVERGING MULTILINGUAL WORDS ==================== */}
      <points geometry={denseGeo} frustumCulled={false}>
        <shaderMaterial
          ref={denseSwirlMatRef}
          transparent
          depthWrite={false}
          blending={THREE.NormalBlending}
          uniforms={denseUniforms}
          vertexShader={kineticVertShader}
          fragmentShader={wordFragShader}
        />
      </points>

      {/* ==================== PHASE 5: GENTLE GOLD, PINK & PURPLE OUTER NAMES ==================== */}
      <points geometry={driftGeo} frustumCulled={false}>
        <shaderMaterial
          ref={driftMatRef}
          transparent
          depthWrite={false}
          blending={THREE.NormalBlending}
          uniforms={driftUniforms}
          vertexShader={`
            attribute vec3 aColor;
            attribute float aWord;
            attribute float aSeed;
            attribute float aSize;
            uniform float uTime;
            varying float vWord;
            varying float vAlpha;
            varying vec3 vColor;

            void main() {
              vec3 pos = position;
              pos.y += sin(uTime * 0.36 + aSeed) * 0.22;
              pos.x += cos(uTime * 0.30 + aSeed * 1.4) * 0.18;
              vec4 mv = modelViewMatrix * vec4(pos, 1.0);
              gl_Position = projectionMatrix * mv;
              gl_PointSize = clamp(aSize * (6.2 / max(-mv.z, 1.0)), 22.0, 68.0);
              vWord = aWord;
              vColor = aColor;
              vAlpha = 0.32 + 0.5 * (sin(uTime * 0.9 + aSeed) * 0.5 + 0.5);
            }
          `}
          fragmentShader={wordFragShader}
        />
      </points>
    </group>
  );
}
