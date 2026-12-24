import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getAsciiAtlas, getGlowTexture } from '../../utils/asciiAtlas';
import { audioEngine } from '../../utils/audioEngine';

interface AsciiFireworksProps {
  active: boolean;
  fadeToPortrait: boolean;
  scale: number;
}

type BurstStyle = 'willow' | 'peony' | 'star';

interface FireworkParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  drag: number;
  gravity: number;
  charIdx: number;
  color: THREE.Color;
  size: number;
  style: BurstStyle;
  isTrail: boolean;
  trailDelay: number;
}

interface FlashGlow {
  x: number;
  y: number;
  z: number;
  color: THREE.Color;
  age: number;
  life: number;
  maxScale: number;
}

/**
 * Multi-wave ASCII Fireworks Celebration directly inspired by Reference Video 2!
 * Features:
 * - Slim rising trails of glowing letters ("rise").
 * - Peony concentric rings (pink, magenta, violet/purple, warm white, champagne) where every letter drags smaller trailing copies.
 * - Cascading golden Willow bursts sinking slowly downward like glowing hair in water.
 * - Crackle star bursts and radial volumetric light flashes.
 */
export function AsciiFireworks({ active, fadeToPortrait, scale }: AsciiFireworksProps) {
  const atlas = useMemo(() => getAsciiAtlas(), []);
  const glowTex = useMemo(() => getGlowTexture(), []);
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const flashMatRef = useRef<THREE.ShaderMaterial>(null);

  const MAX_POINTS = Math.floor(3800 * scale);
  const MAX_FLASHES = 20;

  const stateRef = useRef<{
    elapsed: number;
    launched: Set<number>;
    particles: FireworkParticle[];
    flashes: FlashGlow[];
    opacity: number;
    lastContinuousWave: number;
  }>({
    elapsed: 0,
    launched: new Set(),
    particles: [],
    flashes: [],
    opacity: 1,
    lastContinuousWave: 0,
  });

  // Pre-allocate GPU buffers
  const buffers = useMemo(() => {
    const pos = new Float32Array(MAX_POINTS * 3);
    const col = new Float32Array(MAX_POINTS * 3);
    const charArr = new Float32Array(MAX_POINTS);
    const sizeArr = new Float32Array(MAX_POINTS);
    const alphaArr = new Float32Array(MAX_POINTS);

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aChar', new THREE.BufferAttribute(charArr, 1));
    g.setAttribute('aSize', new THREE.BufferAttribute(sizeArr, 1));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(alphaArr, 1));

    const fPos = new Float32Array(MAX_FLASHES * 3);
    const fCol = new Float32Array(MAX_FLASHES * 3);
    const fSize = new Float32Array(MAX_FLASHES);
    const fAlpha = new Float32Array(MAX_FLASHES);
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    fg.setAttribute('aColor', new THREE.BufferAttribute(fCol, 3));
    fg.setAttribute('aSize', new THREE.BufferAttribute(fSize, 1));
    fg.setAttribute('aAlpha', new THREE.BufferAttribute(fAlpha, 1));

    return { geo: g, pos, col, charArr, sizeArr, alphaArr, fGeo: fg, fPos, fCol, fSize, fAlpha };
  }, [MAX_POINTS]);

  // Helper to spawn a single iconic ASCII firework burst + trailing glyph copies!
  const spawnBurst = useCallback(
    (
      cx: number,
      cy: number,
      cz: number,
      style: BurstStyle,
      primaryHex: string,
      secondaryHex: string,
      word: string,
      radiusScale = 1
    ) => {
      const s = stateRef.current;
      const c1 = new THREE.Color(primaryHex);
      const c2 = new THREE.Color(secondaryHex);

      // Soft volumetric radial flash at explosion center (like Video 2)
      if (s.flashes.length < MAX_FLASHES) {
        s.flashes.push({
          x: cx,
          y: cy,
          z: cz - 0.15,
          color: c1.clone().lerp(new THREE.Color('#FFF8E6'), 0.35),
          age: 0,
          life: style === 'willow' ? 2.4 : 1.4,
          maxScale: style === 'willow' ? 6.4 : 4.8,
        });
      }

      audioEngine.playFireworkBoom(style === 'willow' ? 1.05 : 0.78);

      const trailCount = style === 'star' ? 2 : style === 'willow' ? 6 : 5;

      if (style === 'willow') {
        // Golden cascading willow strands sinking slowly downward!
        const strands = Math.floor(42 * scale);
        for (let i = 0; i < strands; i++) {
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.acos(2 * Math.random() - 1);
          const speed = (2.2 + Math.random() * 2.1) * radiusScale;
          const vx = Math.sin(phi) * Math.cos(theta) * speed;
          const vy = Math.cos(phi) * speed * 0.88 + 0.55;
          const vz = Math.sin(phi) * Math.sin(theta) * speed * 0.45;
          const ch = word[i % word.length] || '*';
          const charIdx = atlas.getCharIndex(ch);
          const col = c1.clone().lerp(c2, Math.random() * 0.55);

          for (let j = 0; j < trailCount; j++) {
            s.particles.push({
              x: cx,
              y: cy,
              z: cz,
              vx,
              vy,
              vz,
              age: -j * 0.045,
              life: 2.8 + Math.random() * 0.9,
              drag: 1.55,
              gravity: 1.45,
              charIdx: j === 0 ? charIdx : atlas.getCharIndex(j > 3 ? '·' : ch),
              color: col,
              size: (24 - j * 2.5) * radiusScale,
              style,
              isTrail: j > 0,
              trailDelay: j * 0.045,
            });
          }
        }
      } else if (style === 'peony') {
        // Iconic concentric rings of glowing letters (exact Video 2 effect!)
        const rings = [
          { count: Math.floor(26 * scale), speed: 3.1 * radiusScale, tint: c1 },
          { count: Math.floor(18 * scale), speed: 1.95 * radiusScale, tint: c2 },
        ];
        for (const ring of rings) {
          for (let i = 0; i < ring.count; i++) {
            const ang = (i / ring.count) * Math.PI * 2 + Math.random() * 0.08;
            const speed = ring.speed * (0.94 + Math.random() * 0.12);
            const vx = Math.cos(ang) * speed;
            const vy = Math.sin(ang) * speed;
            const vz = (Math.random() - 0.5) * 0.65;
            const ch = word[i % word.length] || '✦';
            const charIdx = atlas.getCharIndex(ch);

            for (let j = 0; j < trailCount; j++) {
              s.particles.push({
                x: cx,
                y: cy,
                z: cz,
                vx,
                vy,
                vz,
                age: -j * 0.055,
                life: 1.95 + Math.random() * 0.45,
                drag: 2.05,
                gravity: 0.78,
                charIdx,
                color: ring.tint,
                size: (26 - j * 3.1) * radiusScale,
                style,
                isTrail: j > 0,
                trailDelay: j * 0.055,
              });
            }
          }
        }
      } else {
        // Small sparkling crackle * bursts
        const count = Math.floor(28 * scale);
        for (let i = 0; i < count; i++) {
          const ang = Math.random() * Math.PI * 2;
          const speed = (1.1 + Math.random() * 1.9) * radiusScale;
          const charIdx = atlas.getCharIndex(i % 2 === 0 ? '✦' : '*');
          s.particles.push({
            x: cx,
            y: cy,
            z: cz,
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed + 0.2,
            vz: (Math.random() - 0.5) * 0.5,
            age: 0,
            life: 1.0 + Math.random() * 0.5,
            drag: 2.4,
            gravity: 0.9,
            charIdx,
            color: i % 2 === 0 ? c1 : c2,
            size: 20,
            style,
            isTrail: false,
            trailDelay: 0,
          });
        }
      }

      // Trim oldest if exceeding GPU budget
      if (s.particles.length > MAX_POINTS) {
        s.particles.splice(0, s.particles.length - MAX_POINTS);
      }
    },
    [MAX_POINTS, atlas, scale]
  );

  // Rising slim trail of letters before burst
  const spawnRisingShell = useCallback(
    (startX: number, targetY: number, z: number, colorHex: string) => {
      const s = stateRef.current;
      const word = 'rise';
      const c = new THREE.Color(colorHex);
      audioEngine.playFireworkLaunch();
      for (let i = 0; i < 16; i++) {
        const ch = word[i % word.length];
        s.particles.push({
          x: startX + Math.sin(i * 0.7) * 0.08,
          y: -2.4,
          z,
          vx: Math.sin(i * 0.4) * 0.12,
          vy: (targetY + 2.4) * 1.95,
          vz: 0,
          age: -i * 0.028,
          life: 0.58,
          drag: 1.0,
          gravity: 0.5,
          charIdx: atlas.getCharIndex(ch),
          color: c,
          size: 17 - i * 0.4,
          style: 'star',
          isTrail: true,
          trailDelay: 0,
        });
      }
    },
    [atlas]
  );

  // Choreographed multi-wave timeline matching the celebration climax!
  const waves = useMemo(
    () => [
      // Wave 1: SYNCHRONIZED EXACTLY WITH THE CAKE CUT MOMENT (0.0s!)
      { t: 0.0, x: 0.0, y: 2.35, z: -2.6, style: 'willow' as BurstStyle, c1: '#FFE28A', c2: '#E89B2D', w: 'HAPPY', r: 1.15 },
      { t: 0.22, x: -2.85, y: 1.95, z: -3.2, style: 'peony' as BurstStyle, c1: '#FF7EB9', c2: '#FFE5B4', w: 'HASIFA', r: 0.92 },
      { t: 0.42, x: 2.95, y: 2.05, z: -3.1, style: 'peony' as BurstStyle, c1: '#C58BFF', c2: '#FFF6D8', w: 'BIRTHDAY', r: 0.95 },

      // Wave 2: Rising rockets + vibrant pink/purple/gold peonies
      { t: 1.45, x: -1.6, y: 2.9, z: -3.5, style: 'peony' as BurstStyle, c1: '#FF6BB5', c2: '#FFD76E', w: 'WISHES', r: 1.0 },
      { t: 1.9, x: 1.85, y: 2.65, z: -3.4, style: 'willow' as BurstStyle, c1: '#FFF0C2', c2: '#E6A73C', w: 'HASIFA', r: 1.08 },
      { t: 2.35, x: 0.1, y: 3.15, z: -3.8, style: 'peony' as BurstStyle, c1: '#FFFFFF', c2: '#E09AFF', w: 'LOVEJOY', r: 1.05 },

      // Wave 3: Grand shimmering finale barrage!
      { t: 3.35, x: -3.2, y: 2.4, z: -3.1, style: 'willow' as BurstStyle, c1: '#FFE182', c2: '#FF86C4', w: 'GOLDEN', r: 1.0 },
      { t: 3.6, x: 3.15, y: 2.55, z: -3.2, style: 'willow' as BurstStyle, c1: '#FFE79A', c2: '#C792FF', w: 'SPARKLE', r: 1.02 },
      { t: 3.9, x: -0.9, y: 2.8, z: -2.9, style: 'star' as BurstStyle, c1: '#FFFFFF', c2: '#FFE499', w: '✦*', r: 1.15 },
      { t: 4.15, x: 0.85, y: 2.95, z: -2.9, style: 'star' as BurstStyle, c1: '#FFB3DC', c2: '#FFFFFF', w: '✦*', r: 1.15 },
      { t: 4.45, x: 0.0, y: 2.5, z: -2.6, style: 'willow' as BurstStyle, c1: '#FFF4CC', c2: '#E8A534', w: 'HASIFA', r: 1.28 },
    ],
    []
  );

  useEffect(() => {
    if (!active) {
      stateRef.current.elapsed = 0;
      stateRef.current.launched.clear();
      stateRef.current.particles = [];
      stateRef.current.flashes = [];
      stateRef.current.opacity = 1;
      stateRef.current.lastContinuousWave = 0;
    }
  }, [active]);

  const uniforms = useMemo(
    () => ({
      uAtlas: { value: atlas.texture },
      uCols: { value: atlas.cols },
      uRows: { value: atlas.rows },
      uOpacity: { value: 1 },
    }),
    [atlas]
  );

  const flashUniforms = useMemo(
    () => ({
      uTex: { value: glowTex },
      uOpacity: { value: 1 },
    }),
    [glowTex]
  );

  useFrame((_, delta) => {
    if (!active) return;
    const dt = Math.min(delta, 0.045);
    const s = stateRef.current;
    s.elapsed += dt;

    // Smoothly clear fireworks out almost completely so Hasifa's portrait stays crisp & unobstructed
    const targetOpacity = fadeToPortrait ? 0.04 : 1.0;
    s.opacity = THREE.MathUtils.lerp(s.opacity, targetOpacity, dt * 1.8);

    // Fire choreographed waves
    if (!fadeToPortrait) {
      waves.forEach((w, idx) => {
        if (!s.launched.has(idx) && s.elapsed >= w.t) {
          s.launched.add(idx);
          spawnBurst(w.x, w.y, w.z, w.style, w.c1, w.c2, w.w, w.r);
        }
        // Launch rising rocket trail slightly before wave
        const riseKey = 1000 + idx;
        if (!s.launched.has(riseKey) && w.t >= 0.6 && s.elapsed >= w.t - 0.56) {
          s.launched.add(riseKey);
          spawnRisingShell(w.x, w.y, w.z, w.c1);
        }
      });

      // Keep gentle ambient celebratory bursts going if user lingers
      if (s.elapsed > 5.8 && s.elapsed - s.lastContinuousWave > 1.75) {
        s.lastContinuousWave = s.elapsed;
        const rx = (Math.random() - 0.5) * 6.5;
        const ry = 1.8 + Math.random() * 1.65;
        const rz = -3.0 - Math.random() * 1.2;
        const styles: BurstStyle[] = ['willow', 'peony', 'star'];
        const pick = styles[Math.floor(Math.random() * styles.length)];
        const palettes = [
          ['#FFE28A', '#E59D2E'],
          ['#FF77B7', '#FFF0C2'],
          ['#C68BFF', '#FFE7B5'],
          ['#FFFFFF', '#FFD882'],
        ];
        const pal = palettes[Math.floor(Math.random() * palettes.length)];
        spawnBurst(rx, ry, rz, pick, pal[0], pal[1], 'HASIFA', 0.92 + Math.random() * 0.22);
      }
    }

    // Advance physics for all ASCII particles
    const alive: FireworkParticle[] = [];
    for (let i = 0; i < s.particles.length; i++) {
      const p = s.particles[i];
      p.age += dt;
      if (p.age < 0) {
        alive.push(p);
        continue;
      }
      if (p.age > p.life) continue;

      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp;
      p.vy = p.vy * damp - p.gravity * dt * 0.42;
      p.vz *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      alive.push(p);
    }
    s.particles = alive;

    // Upload to GPU buffers
    const count = Math.min(s.particles.length, MAX_POINTS);
    for (let i = 0; i < MAX_POINTS; i++) {
      if (i < count) {
        const p = s.particles[i];
        if (p.age < 0) {
          buffers.alphaArr[i] = 0;
          continue;
        }
        const t = p.age / p.life;
        // Bright flash-in, graceful silky fade-out
        let a = t < 0.08 ? t / 0.08 : Math.pow(1 - t, p.style === 'willow' ? 1.5 : 1.7);
        if (p.isTrail) a *= 0.68;
        // Subtle crackle twinkle
        if (p.style === 'star' && Math.sin(s.elapsed * 32 + i * 2.1) > 0.35) {
          a *= 1.35;
        }

        buffers.pos[i * 3] = p.x;
        buffers.pos[i * 3 + 1] = p.y;
        buffers.pos[i * 3 + 2] = p.z;
        buffers.col[i * 3] = p.color.r;
        buffers.col[i * 3 + 1] = p.color.g;
        buffers.col[i * 3 + 2] = p.color.b;
        buffers.charArr[i] = p.charIdx;
        buffers.sizeArr[i] = p.size * (1 - t * 0.25);
        buffers.alphaArr[i] = THREE.MathUtils.clamp(a, 0, 1);
      } else {
        buffers.alphaArr[i] = 0;
      }
    }
    buffers.geo.attributes.position.needsUpdate = true;
    buffers.geo.attributes.aColor.needsUpdate = true;
    buffers.geo.attributes.aChar.needsUpdate = true;
    buffers.geo.attributes.aSize.needsUpdate = true;
    buffers.geo.attributes.aAlpha.needsUpdate = true;

    // Advance volumetric flash glows
    const liveFlashes: FlashGlow[] = [];
    for (const f of s.flashes) {
      f.age += dt;
      if (f.age < f.life) liveFlashes.push(f);
    }
    s.flashes = liveFlashes;
    for (let i = 0; i < MAX_FLASHES; i++) {
      if (i < s.flashes.length) {
        const f = s.flashes[i];
        const t = f.age / f.life;
        buffers.fPos[i * 3] = f.x;
        buffers.fPos[i * 3 + 1] = f.y;
        buffers.fPos[i * 3 + 2] = f.z;
        buffers.fCol[i * 3] = f.color.r;
        buffers.fCol[i * 3 + 1] = f.color.g;
        buffers.fCol[i * 3 + 2] = f.color.b;
        buffers.fSize[i] = f.maxScale * (0.4 + Math.min(t * 2.2, 1) * 0.8);
        buffers.fAlpha[i] = Math.pow(1 - t, 2.2) * 0.42;
      } else {
        buffers.fAlpha[i] = 0;
      }
    }
    buffers.fGeo.attributes.position.needsUpdate = true;
    buffers.fGeo.attributes.aColor.needsUpdate = true;
    buffers.fGeo.attributes.aSize.needsUpdate = true;
    buffers.fGeo.attributes.aAlpha.needsUpdate = true;

    if (matRef.current) matRef.current.uniforms.uOpacity.value = s.opacity;
    if (flashMatRef.current) flashMatRef.current.uniforms.uOpacity.value = s.opacity;
  });

  if (!active) return null;

  return (
    <group>
      {/* Volumetric burst glow flashes illuminating the midnight air */}
      <points geometry={buffers.fGeo} frustumCulled={false}>
        <shaderMaterial
          ref={flashMatRef}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          uniforms={flashUniforms}
          vertexShader={`
            attribute vec3 aColor;
            attribute float aSize;
            attribute float aAlpha;
            varying vec3 vColor;
            varying float vAlpha;
            void main() {
              vec4 mv = modelViewMatrix * vec4(position, 1.0);
              gl_Position = projectionMatrix * mv;
              gl_PointSize = clamp(aSize * (160.0 / max(-mv.z, 1.0)), 0.0, 420.0);
              vColor = aColor;
              vAlpha = aAlpha;
            }
          `}
          fragmentShader={`
            uniform sampler2D uTex;
            uniform float uOpacity;
            varying vec3 vColor;
            varying float vAlpha;
            void main() {
              vec4 t = texture2D(uTex, gl_PointCoord);
              gl_FragColor = vec4(vColor, t.a * vAlpha * uOpacity);
            }
          `}
        />
      </points>

      {/* Crisp ASCII glyph fireworks with trailing copies */}
      <points geometry={buffers.geo} frustumCulled={false}>
        <shaderMaterial
          ref={matRef}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          uniforms={uniforms}
          vertexShader={`
            attribute vec3 aColor;
            attribute float aChar;
            attribute float aSize;
            attribute float aAlpha;
            varying vec3 vColor;
            varying float vChar;
            varying float vAlpha;
            void main() {
              vec4 mv = modelViewMatrix * vec4(position, 1.0);
              gl_Position = projectionMatrix * mv;
              gl_PointSize = clamp(aSize * (11.5 / max(-mv.z, 1.0)), 0.0, 56.0);
              vColor = aColor;
              vChar = aChar;
              vAlpha = aAlpha;
            }
          `}
          fragmentShader={`
            uniform sampler2D uAtlas;
            uniform float uCols;
            uniform float uRows;
            uniform float uOpacity;
            varying vec3 vColor;
            varying float vChar;
            varying float vAlpha;
            void main() {
              if (vAlpha < 0.01) discard;
              float col = mod(vChar, uCols);
              float row = floor(vChar / uCols);
              vec2 uv = vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y);
              vec2 atlasUV = (vec2(col, uRows - 1.0 - row) + uv) / vec2(uCols, uRows);
              float g = texture2D(uAtlas, atlasUV).a;
              if (g < 0.05) discard;
              gl_FragColor = vec4(vColor * 1.4, g * vAlpha * uOpacity);
            }
          `}
        />
      </points>
    </group>
  );
}
