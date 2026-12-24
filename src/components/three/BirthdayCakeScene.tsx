import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import gsap from 'gsap';
import { getGlowTexture } from '../../utils/asciiAtlas';
import { audioEngine } from '../../utils/audioEngine';

interface BirthdayCakeSceneProps {
  visible: boolean;
  isFireworksActive: boolean;
  autoCutSignal: number;
  onReady: () => void;
  onCutProgress: (p: number) => void;
  onCakeCut: () => void;
}

const CAKE_RADIUS = 1.62;
const CAKE_HEIGHT = 1.38;
const SLICE_HALF_ANGLE = 0.48; // ~55° gorgeous wedge
// Center angle of the slice points toward the front-right viewer (+Z slightly right)
const SLICE_CENTER_ANGLE = Math.PI * 0.42;

/**
 * Generates a realistic multi-layer cake cross-section texture (sponge, cream, berries, frosting cap).
 */
function createCakeInteriorTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Base warm vanilla-cocoa sponge
  ctx.fillStyle = '#5A3220';
  ctx.fillRect(0, 0, w, h);

  // Layer bands from top (0) to bottom (h)
  const layers = [
    { y: 0, hh: 36, color: '#FFF6E8', type: 'frost' },
    { y: 36, hh: 118, color: '#6E3B25', type: 'sponge' },
    { y: 154, hh: 28, color: '#FFF1DF', type: 'cream' },
    { y: 182, hh: 14, color: '#C84B66', type: 'jam' },
    { y: 196, hh: 114, color: '#683622', type: 'sponge' },
    { y: 310, hh: 28, color: '#FFF1DF', type: 'cream' },
    { y: 338, hh: 14, color: '#C84B66', type: 'jam' },
    { y: 352, hh: 124, color: '#5E301D', type: 'sponge' },
    { y: 476, hh: 36, color: '#FFF2DC', type: 'frost' },
  ];

  for (const l of layers) {
    ctx.fillStyle = l.color;
    ctx.fillRect(0, l.y, w, l.hh);

    if (l.type === 'sponge') {
      // Moist airy crumb grain
      for (let i = 0; i < 2400; i++) {
        const px = Math.random() * w;
        const py = l.y + Math.random() * l.hh;
        const r = Math.random() * 2.4 + 0.5;
        ctx.fillStyle =
          Math.random() > 0.45
            ? `rgba(42, 19, 10, ${0.15 + Math.random() * 0.25})`
            : `rgba(155, 98, 60, ${0.12 + Math.random() * 0.2})`;
        ctx.fillRect(px, py, r, r);
      }
    } else if (l.type === 'cream') {
      // Subtle glossy highlight inside cream filling
      const cg = ctx.createLinearGradient(0, l.y, 0, l.y + l.hh);
      cg.addColorStop(0, 'rgba(255,255,255,0.65)');
      cg.addColorStop(0.5, 'rgba(255,235,205,0.2)');
      cg.addColorStop(1, 'rgba(220,185,145,0.35)');
      ctx.fillStyle = cg;
      ctx.fillRect(0, l.y, w, l.hh);
    } else if (l.type === 'jam') {
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = `rgba(145,25,48,${0.3 + Math.random() * 0.35})`;
        ctx.beginPath();
        ctx.arc(Math.random() * w, l.y + Math.random() * l.hh, Math.random() * 3 + 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Soft outer cream vertical rim along edges
  const sideGrad = ctx.createLinearGradient(0, 0, 26, 0);
  sideGrad.addColorStop(0, '#FFF5E4');
  sideGrad.addColorStop(1, 'rgba(255,245,228,0)');
  ctx.fillStyle = sideGrad;
  ctx.fillRect(0, 0, 28, h);

  const sideGrad2 = ctx.createLinearGradient(w - 26, 0, w, 0);
  sideGrad2.addColorStop(0, 'rgba(255,245,228,0)');
  sideGrad2.addColorStop(1, '#FFF5E4');
  ctx.fillStyle = sideGrad2;
  ctx.fillRect(w - 28, 0, 28, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates silky champagne-ivory outer frosting texture with delicate blush ombre and gold shimmer flecks.
 */
function createOuterFrostingTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0.0, '#FFFBF4');
  g.addColorStop(0.45, '#FDF1DF');
  g.addColorStop(0.78, '#F6D9D5');
  g.addColorStop(1.0, '#EBB6B8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Horizontal palette-knife frosting swirls
  for (let i = 0; i < 45; i++) {
    const y = (i / 45) * h;
    ctx.strokeStyle =
      i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(218,176,145,0.1)';
    ctx.lineWidth = 4 + Math.random() * 5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.33, y + (Math.random() - 0.5) * 8, w * 0.66, y + (Math.random() - 0.5) * 8, w, y);
    ctx.stroke();
  }

  // Subtle gold leaf flecks across the frosting
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h * 0.85 + h * 0.08;
    ctx.fillStyle = `rgba(222, 174, 72, ${0.45 + Math.random() * 0.45})`;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.random() * Math.PI);
    ctx.fillRect(-3, -1.5, 4 + Math.random() * 7, 2 + Math.random() * 4);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates dark luxury marble/obsidian tabletop texture with subtle gold veining.
 */
function createTableTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const rg = ctx.createRadialGradient(size / 2, size / 2, 60, size / 2, size / 2, size / 2);
  rg.addColorStop(0, '#1B1612');
  rg.addColorStop(0.55, '#110E0D');
  rg.addColorStop(1, '#070607');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, size, size);

  // Subtle warm gold marble veins
  for (let v = 0; v < 22; v++) {
    ctx.strokeStyle = `rgba(218, 175, 92, ${0.04 + Math.random() * 0.06})`;
    ctx.lineWidth = 0.8 + Math.random() * 1.8;
    ctx.beginPath();
    let x = Math.random() * size;
    let y = Math.random() * size;
    ctx.moveTo(x, y);
    for (let s = 0; s < 8; s++) {
      x += (Math.random() - 0.5) * 180;
      y += (Math.random() - 0.5) * 180;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a single solid cake sector mesh (curved outer wall + flat top/bottom + two flat cut walls).
 * Using explicit separate geometries ensures crisp layered interior UVs and zero clipping artifacts!
 */
function buildSectorGeometry(
  radius: number,
  height: number,
  startAngle: number,
  endAngle: number,
  radialSegments = 42
): {
  outerGeo: THREE.BufferGeometry;
  topGeo: THREE.BufferGeometry;
  bottomGeo: THREE.BufferGeometry;
  cutWallStartGeo: THREE.BufferGeometry;
  cutWallEndGeo: THREE.BufferGeometry;
} {
  // Curved outer wall
  const outerPos: number[] = [];
  const outerUv: number[] = [];
  const outerIdx: number[] = [];
  const arc = endAngle - startAngle;
  for (let i = 0; i <= radialSegments; i++) {
    const t = i / radialSegments;
    const a = startAngle + t * arc;
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius;
    outerPos.push(x, 0, z, x, height, z);
    const u = (a / (Math.PI * 2));
    outerUv.push(u, 0, u, 1);
  }
  for (let i = 0; i < radialSegments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    // Outward-facing winding: (b - a) × (c - a) = (+Y) × (+tangent) = (+radial outward)
    outerIdx.push(a, b, c, b, d, c);
  }
  const outerGeo = new THREE.BufferGeometry();
  outerGeo.setAttribute('position', new THREE.Float32BufferAttribute(outerPos, 3));
  outerGeo.setAttribute('uv', new THREE.Float32BufferAttribute(outerUv, 2));
  outerGeo.setIndex(outerIdx);
  outerGeo.computeVertexNormals();

  // Top & Bottom flat pie caps
  const buildCap = (y: number, flip: boolean) => {
    const pos: number[] = [0, y, 0];
    const uv: number[] = [0.5, 0.5];
    const idx: number[] = [];
    for (let i = 0; i <= radialSegments; i++) {
      const a = startAngle + (i / radialSegments) * arc;
      const x = Math.cos(a) * radius;
      const z = Math.sin(a) * radius;
      pos.push(x, y, z);
      uv.push(0.5 + (x / radius) * 0.5, 0.5 + (z / radius) * 0.5);
    }
    for (let i = 1; i <= radialSegments; i++) {
      if (flip) idx.push(0, i, i + 1);
      else idx.push(0, i + 1, i);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };

  // Flat vertical interior cut wall from center (0,y,0) to rim at angle
  const buildCutWall = (angle: number, flipNormal: boolean) => {
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const pos = flipNormal
      ? [0, 0, 0, x, 0, z, x, height, z, 0, height, 0]
      : [x, 0, z, 0, 0, 0, 0, height, 0, x, height, z];
    const uv = [0, 0, 1, 0, 1, 1, 0, 1];
    const idx = [0, 1, 2, 0, 2, 3];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };

  return {
    outerGeo,
    topGeo: buildCap(height, false),
    bottomGeo: buildCap(0, true),
    cutWallStartGeo: buildCutWall(startAngle, false),
    cutWallEndGeo: buildCutWall(endAngle, true),
  };
}

/**
 * Animated realistic candle flame sprite + thin candle body.
 */
function Candle({
  position,
  height = 0.62,
  phase = 0,
  glowTex,
}: {
  position: [number, number, number];
  height?: number;
  phase?: number;
  glowTex: THREE.Texture;
}) {
  const flameRef = useRef<THREE.Mesh>(null);
  const haloRef = useRef<THREE.Sprite>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime + phase;
    const flicker = 1 + Math.sin(t * 14) * 0.08 + Math.cos(t * 23.5) * 0.06;
    if (flameRef.current) {
      flameRef.current.scale.set(0.065 * flicker, 0.165 * (0.94 + flicker * 0.12), 0.065 * flicker);
      flameRef.current.rotation.z = Math.sin(t * 8.5) * 0.09;
      flameRef.current.position.x = Math.sin(t * 7.2) * 0.008;
    }
    if (haloRef.current) {
      haloRef.current.scale.setScalar(0.55 + Math.sin(t * 11) * 0.06);
      (haloRef.current.material as THREE.SpriteMaterial).opacity =
        0.58 + Math.sin(t * 16) * 0.12;
    }
  });

  return (
    <group position={position}>
      {/* Gold base holder collar */}
      <mesh position={[0, 0.02, 0]} castShadow>
        <cylinderGeometry args={[0.056, 0.065, 0.04, 16]} />
        <meshStandardMaterial color="#E5B34F" metalness={0.88} roughness={0.22} />
      </mesh>
      {/* Ivory-gold striped wax shaft */}
      <mesh position={[0, height / 2 + 0.02, 0]} castShadow>
        <cylinderGeometry args={[0.036, 0.041, height, 18]} />
        <meshStandardMaterial
          color="#FFF3DA"
          emissive="#FFCF85"
          emissiveIntensity={0.22}
          roughness={0.42}
        />
      </mesh>
      {/* Thin gold spiral ring accents */}
      {[0.25, 0.5, 0.75].map((f, i) => (
        <mesh key={i} position={[0, height * f + 0.02, 0]} rotation={[0.32, i * 0.9, 0]}>
          <torusGeometry args={[0.039, 0.006, 8, 18]} />
          <meshStandardMaterial color="#F5C76A" metalness={0.92} roughness={0.18} />
        </mesh>
      ))}
      {/* Wick */}
      <mesh position={[0, height + 0.045, 0]}>
        <cylinderGeometry args={[0.005, 0.006, 0.055, 8]} />
        <meshStandardMaterial color="#251A14" roughness={0.9} />
      </mesh>
      {/* Flame core */}
      <mesh ref={flameRef} position={[0, height + 0.13, 0]}>
        <sphereGeometry args={[1, 16, 16]} />
        <meshBasicMaterial color="#FFF4C2" />
      </mesh>
      {/* Warm volumetric glow halo */}
      <sprite ref={haloRef} position={[0, height + 0.13, 0]}>
        <spriteMaterial
          map={glowTex}
          color="#FFB648"
          transparent
          opacity={0.62}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>
    </group>
  );
}

export function BirthdayCakeScene({
  visible,
  isFireworksActive,
  autoCutSignal,
  onReady,
  onCutProgress,
  onCakeCut,
}: BirthdayCakeSceneProps) {
  const { gl } = useThree();
  const glowTex = useMemo(() => getGlowTexture(), []);
  const interiorTex = useMemo(() => createCakeInteriorTexture(), []);
  const outerTex = useMemo(() => createOuterFrostingTexture(), []);
  const tableTex = useMemo(() => createTableTexture(), []);

  const rootRef = useRef<THREE.Group>(null);
  const sliceGroupRef = useRef<THREE.Group>(null);
  const knifeRef = useRef<THREE.Group>(null);
  const candleLightRef = useRef<THREE.PointLight>(null);
  const sparkPointsRef = useRef<THREE.Points>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [cutComplete, setCutComplete] = useState(false);
  const cutProgressRef = useRef(0);
  const cutCompleteRef = useRef(false);
  const readySentRef = useRef(false);
  const autoCuttingRef = useRef(false);
  const lastDragPoint = useRef<THREE.Vector3 | null>(null);
  const sparkIndexRef = useRef(0);

  // Intro emergence state
  const introState = useRef({
    rise: 0, // 0 = below/dark, 1 = emerged gracefully
    sliceSlide: 0, // 0 = seated inside cake, 1 = separated showing gorgeous layered interior!
    sliceLift: 0,
    knifePullOut: 0,
    seamGlow: 1,
  });

  // Knife target pose while dragging or idling
  const knifeTarget = useRef({
    pos: new THREE.Vector3(2.35, CAKE_HEIGHT + 0.48, 1.55),
    rot: new THREE.Euler(-0.12, -0.58, 0.25),
  });

  // Build exact mating cake geometries (Main body + Slice wedge)
  const mainStart = SLICE_CENTER_ANGLE + SLICE_HALF_ANGLE;
  const mainEnd = SLICE_CENTER_ANGLE + Math.PI * 2 - SLICE_HALF_ANGLE;
  const sliceStart = SLICE_CENTER_ANGLE - SLICE_HALF_ANGLE;
  const sliceEnd = SLICE_CENTER_ANGLE + SLICE_HALF_ANGLE;

  const mainCake = useMemo(
    () => buildSectorGeometry(CAKE_RADIUS, CAKE_HEIGHT, mainStart, mainEnd, 48),
    [mainStart, mainEnd]
  );
  const sliceCake = useMemo(
    () => buildSectorGeometry(CAKE_RADIUS, CAKE_HEIGHT, sliceStart, sliceEnd, 18),
    [sliceStart, sliceEnd]
  );

  // Dynamic crumb & golden sparkle burst emitted right along the knife blade while cutting!
  const MAX_SPARKS = 140;
  const sparkData = useMemo(() => {
    const positions = new Float32Array(MAX_SPARKS * 3);
    const velocities = new Float32Array(MAX_SPARKS * 3);
    const life = new Float32Array(MAX_SPARKS);
    const colors = new Float32Array(MAX_SPARKS * 3);
    for (let i = 0; i < MAX_SPARKS; i++) {
      positions[i * 3 + 1] = -999;
      life[i] = 0;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return { geo: g, positions, velocities, life, colors };
  }, []);

  const spawnSparksAt = useCallback(
    (worldX: number, worldY: number, worldZ: number, count = 6) => {
      const palette = [
        [1.0, 0.9, 0.56],
        [1.0, 0.96, 0.88],
        [0.95, 0.72, 0.28],
        [1.0, 0.68, 0.78],
      ];
      for (let i = 0; i < count; i++) {
        const idx = sparkIndexRef.current % MAX_SPARKS;
        sparkIndexRef.current++;
        sparkData.positions[idx * 3] = worldX + (Math.random() - 0.5) * 0.16;
        sparkData.positions[idx * 3 + 1] = worldY + (Math.random() - 0.5) * 0.1;
        sparkData.positions[idx * 3 + 2] = worldZ + (Math.random() - 0.5) * 0.16;

        sparkData.velocities[idx * 3] = (Math.random() - 0.5) * 1.4;
        sparkData.velocities[idx * 3 + 1] = 0.6 + Math.random() * 1.8;
        sparkData.velocities[idx * 3 + 2] = (Math.random() - 0.5) * 1.4;

        sparkData.life[idx] = 0.55 + Math.random() * 0.45;
        const c = palette[Math.floor(Math.random() * palette.length)];
        sparkData.colors[idx * 3] = c[0];
        sparkData.colors[idx * 3 + 1] = c[1];
        sparkData.colors[idx * 3 + 2] = c[2];
      }
      sparkData.geo.attributes.position.needsUpdate = true;
      sparkData.geo.attributes.color.needsUpdate = true;
    },
    [sparkData]
  );

  // Decorative piped cream pearls, ganache drips, and fresh berries
  const decorations = useMemo(() => {
    const mainPearls: Array<{ pos: [number, number, number]; isGold: boolean; isTop: boolean }> = [];
    const slicePearls: Array<{ pos: [number, number, number]; isGold: boolean; isTop: boolean }> = [];
    const mainDrips: Array<{ pos: [number, number, number]; len: number }> = [];
    const sliceDrips: Array<{ pos: [number, number, number]; len: number }> = [];
    const mainBerries: Array<{ pos: [number, number, number]; rot: number }> = [];
    const sliceBerries: Array<{ pos: [number, number, number]; rot: number }> = [];

    const pearlCount = 44;
    for (let i = 0; i < pearlCount; i++) {
      const a = (i / pearlCount) * Math.PI * 2;
      const inSlice = a > sliceStart + 0.04 && a < sliceEnd - 0.04;
      const x = Math.cos(a) * (CAKE_RADIUS - 0.04);
      const z = Math.sin(a) * (CAKE_RADIUS - 0.04);
      const bx = Math.cos(a) * (CAKE_RADIUS + 0.03);
      const bz = Math.sin(a) * (CAKE_RADIUS + 0.03);

      const topItem = { pos: [x, CAKE_HEIGHT + 0.055, z] as [number, number, number], isGold: i % 3 === 0, isTop: true };
      const botItem = { pos: [bx, 0.055, bz] as [number, number, number], isGold: i % 2 === 0, isTop: false };
      if (inSlice) {
        slicePearls.push(topItem, botItem);
      } else {
        mainPearls.push(topItem, botItem);
      }
    }

    // Golden-caramel glossy ganache drips around outer rim
    const dripCount = 30;
    for (let i = 0; i < dripCount; i++) {
      const a = (i / dripCount) * Math.PI * 2;
      const len = 0.22 + (Math.sin(i * 2.7) * 0.5 + 0.5) * 0.34;
      const x = Math.cos(a) * (CAKE_RADIUS + 0.015);
      const z = Math.sin(a) * (CAKE_RADIUS + 0.015);
      const inSlice = a > sliceStart + 0.05 && a < sliceEnd - 0.05;
      const item = { pos: [x, CAKE_HEIGHT - len * 0.5, z] as [number, number, number], len };
      if (inSlice) sliceDrips.push(item);
      else mainDrips.push(item);
    }

    // Glossy strawberries on top
    const berryAngles = [0.22, 0.72, 1.32, 1.88, 2.48, 3.05, 3.68, 4.3, 4.92, 5.52, 6.0];
    for (const a of berryAngles) {
      const r = CAKE_RADIUS * 0.64;
      const item = { pos: [Math.cos(a) * r, CAKE_HEIGHT + 0.13, Math.sin(a) * r] as [number, number, number], rot: a };
      if (a > sliceStart + 0.08 && a < sliceEnd - 0.08) sliceBerries.push(item);
      else mainBerries.push(item);
    }

    return { mainPearls, slicePearls, mainDrips, sliceDrips, mainBerries, sliceBerries };
  }, [sliceStart, sliceEnd]);

  // Candle positions (4 on main body, 1 cute candle on the slice wedge!)
  const mainCandles: Array<[number, number, number]> = useMemo(() => {
    const angles = [mainStart + 0.65, mainStart + 1.85, mainStart + 3.05, mainStart + 4.25];
    return angles.map((a) => [Math.cos(a) * 0.72, CAKE_HEIGHT, Math.sin(a) * 0.72]);
  }, [mainStart]);

  const sliceCandlePos: [number, number, number] = useMemo(
    () => [Math.cos(SLICE_CENTER_ANGLE) * 0.68, CAKE_HEIGHT, Math.sin(SLICE_CENTER_ANGLE) * 0.68],
    []
  );

  // Table decorative votives & gold confetti stars
  const tableDecor = useMemo(() => {
    const stars: Array<{ pos: [number, number, number]; rot: number; scale: number }> = [];
    for (let i = 0; i < 42; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 2.4 + Math.random() * 2.5;
      stars.push({
        pos: [Math.cos(a) * r, -0.31, Math.sin(a) * r],
        rot: Math.random() * Math.PI * 2,
        scale: 0.05 + Math.random() * 0.07,
      });
    }
    return stars;
  }, []);

  // Trigger dramatic cake slice separation & firework sync!
  const triggerSliceSeparation = useCallback(() => {
    if (cutCompleteRef.current) return;
    cutCompleteRef.current = true;
    setCutComplete(true);
    setIsDragging(false);
    gl.domElement.style.cursor = 'default';

    onCutProgress(1);
    audioEngine.playCakeCut();
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator && typeof navigator.userActivation?.hasBeenActive === 'boolean' && navigator.userActivation.hasBeenActive) {
      try {
        navigator.vibrate([25, 30, 55]);
      } catch {}
    }

    // Sparkle celebration burst along both cut edges
    for (let k = 0; k < 5; k++) {
      const d = 0.25 + k * 0.3;
      spawnSparksAt(Math.cos(sliceStart) * d, 0.8, Math.sin(sliceStart) * d, 7);
      spawnSparksAt(Math.cos(sliceEnd) * d, 0.8, Math.sin(sliceEnd) * d, 7);
    }

    // Lift knife cleanly away while slice glides forward smoothly to showcase layers!
    const tl = gsap.timeline();
    tl.to(introState.current, {
      seamGlow: 0,
      knifePullOut: 1,
      duration: 0.7,
      ease: 'power2.out',
    });
    tl.to(
      introState.current,
      {
        sliceSlide: 1,
        duration: 1.55,
        ease: 'power3.out',
      },
      0.08
    );
    tl.to(
      introState.current,
      {
        sliceLift: 1,
        duration: 1.2,
        ease: 'power2.out',
      },
      0.12
    );

    // Fire the FIRST MAJOR FIREWORKS WAVE right on separation!
    onCakeCut();
  }, [gl, onCakeCut, onCutProgress, sliceEnd, sliceStart, spawnSparksAt]);

  // Guided auto-cut fallback when user clicks the "Cut the Cake" button (still animates real knife + sparks + separation!)
  useEffect(() => {
    if (!visible || autoCutSignal === 0 || cutCompleteRef.current || autoCuttingRef.current) return;
    autoCuttingRef.current = true;
    const proxy = { p: cutProgressRef.current };
    gsap.to(proxy, {
      p: 1,
      duration: 1.65,
      ease: 'power2.inOut',
      onUpdate: () => {
        cutProgressRef.current = proxy.p;
        onCutProgress(proxy.p);
        // Move knife along the slice seam smoothly
        const cutAngle = proxy.p < 0.5 ? sliceStart : sliceEnd;
        const localT = proxy.p < 0.5 ? proxy.p * 2 : (proxy.p - 0.5) * 2;
        const r = THREE.MathUtils.lerp(CAKE_RADIUS + 0.25, 0.15, localT);
        const y = THREE.MathUtils.lerp(CAKE_HEIGHT + 0.25, 0.32, Math.sin(localT * Math.PI * 0.65));
        const kx = Math.cos(cutAngle) * r;
        const kz = Math.sin(cutAngle) * r;
        knifeTarget.current.pos.set(kx, y, kz);
        knifeTarget.current.rot.set(-0.28 + localT * 0.35, -cutAngle + Math.PI * 0.5, 0.08);
        if (Math.random() < 0.65) {
          spawnSparksAt(kx, Math.max(0.25, y - 0.15), kz, 3);
        }
      },
      onComplete: () => {
        autoCuttingRef.current = false;
        triggerSliceSeparation();
      },
    });
  }, [autoCutSignal, visible, onCutProgress, sliceEnd, sliceStart, spawnSparksAt, triggerSliceSeparation]);

  // Scene entrance animation
  useEffect(() => {
    if (!visible) return;
    if (readySentRef.current) return;

    const tl = gsap.timeline();
    tl.to(introState.current, {
      rise: 1,
      duration: 2.0,
      ease: 'power3.out',
      onComplete: () => {
        readySentRef.current = true;
        onReady();
      },
    });
    return () => {
      tl.kill();
    };
  }, [visible, onReady]);

  // Real pointer drag handlers for cutting the cake!
  const handlePointerDown = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      if (cutCompleteRef.current || autoCuttingRef.current) return;
      e.stopPropagation();
      setIsDragging(true);
      lastDragPoint.current = e.point.clone();
      gl.domElement.style.cursor = 'grabbing';
      if (e.target && 'setPointerCapture' in (e.target as unknown as HTMLElement)) {
        try {
          (e.target as unknown as HTMLElement).setPointerCapture(e.pointerId);
        } catch {}
      }
    },
    [gl]
  );

  const handlePointerMove = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      if (!isDragging || cutCompleteRef.current || autoCuttingRef.current) return;
      e.stopPropagation();

      const pt = e.point;
      // Move knife smoothly toward pointer with a realistic downward slicing pitch over the cake
      const distXZ = Math.hypot(pt.x, pt.z);
      const isOverCake = distXZ < CAKE_RADIUS + 0.55;

      const desiredY = isOverCake
        ? THREE.MathUtils.clamp(pt.y, 0.25, CAKE_HEIGHT + 0.45)
        : THREE.MathUtils.clamp(pt.y + 0.2, 0.6, CAKE_HEIGHT + 0.85);

      knifeTarget.current.pos.set(pt.x, desiredY, pt.z);

      // Angle knife along drag direction
      if (lastDragPoint.current) {
        const moveVec = pt.clone().sub(lastDragPoint.current);
        const moveDist = moveVec.length();

        if (moveDist > 0.015) {
          const dragAngle = Math.atan2(moveVec.z, moveVec.x);
          knifeTarget.current.rot.set(
            isOverCake ? 0.28 : -0.1,
            -dragAngle + Math.PI * 0.5,
            isOverCake ? 0.05 : 0.2
          );
        }

        // Accumulate real cutting progress whenever blade slices through the cake region!
        if (isOverCake && moveDist > 0.008) {
          // Bonus speed if slicing directly near either seam or downward across the wedge
          const pAngle = Math.atan2(pt.z, pt.x);
          const normAngle = pAngle < 0 ? pAngle + Math.PI * 2 : pAngle;
          const nearSeam =
            Math.abs(normAngle - sliceStart) < 0.55 ||
            Math.abs(normAngle - sliceEnd) < 0.55 ||
            Math.abs(normAngle - SLICE_CENTER_ANGLE) < 0.72;

          const increment = moveDist * (nearSeam ? 0.36 : 0.22);
          cutProgressRef.current = Math.min(1, cutProgressRef.current + increment);
          onCutProgress(cutProgressRef.current);

          // Spawn realistic frosting & gold crumbs along the blade
          spawnSparksAt(pt.x, Math.min(CAKE_HEIGHT + 0.05, Math.max(0.2, desiredY - 0.12)), pt.z, 4);

          if (cutProgressRef.current >= 0.92) {
            triggerSliceSeparation();
          }
        }
        lastDragPoint.current.copy(pt);
      } else {
        lastDragPoint.current = pt.clone();
      }
    },
    [isDragging, onCutProgress, sliceEnd, sliceStart, spawnSparksAt, triggerSliceSeparation]
  );

  const handlePointerUp = useCallback(() => {
    if (!isDragging) return;
    setIsDragging(false);
    lastDragPoint.current = null;
    gl.domElement.style.cursor = 'default';
  }, [gl, isDragging]);

  useFrame((state, delta) => {
    if (!visible) return;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const s = introState.current;

    // Emerge smoothly from darkness
    if (rootRef.current) {
      rootRef.current.position.y = THREE.MathUtils.lerp(-3.8, -0.78, s.rise);
      // Slight gentle pull-back during fireworks so cake crowns the lower foreground beautifully!
      const targetZ = isFireworksActive ? -1.45 : 0;
      rootRef.current.position.z = THREE.MathUtils.lerp(
        rootRef.current.position.z,
        targetZ,
        dt * 1.4
      );
      rootRef.current.scale.setScalar(0.88 + 0.12 * s.rise);
    }

    // Candlelight organic flicker
    if (candleLightRef.current) {
      candleLightRef.current.intensity =
        (3.8 + Math.sin(t * 11) * 0.45 + Math.cos(t * 19) * 0.25) * s.rise;
    }

    // Separate cake slice gracefully along its bisector ray!
    if (sliceGroupRef.current) {
      const slideDist = s.sliceSlide * 1.38;
      sliceGroupRef.current.position.x = Math.cos(SLICE_CENTER_ANGLE) * slideDist;
      sliceGroupRef.current.position.z = Math.sin(SLICE_CENTER_ANGLE) * slideDist;
      sliceGroupRef.current.position.y = Math.sin(s.sliceLift * Math.PI) * 0.14 + s.sliceLift * 0.03;
      // Rotate slightly toward the viewer so the gorgeous multi-layer sponge & cream interior shines!
      sliceGroupRef.current.rotation.y = s.sliceSlide * 0.28;
    }

    // Smoothly track knife position & subtle inviting hover bob before user grabs it
    if (knifeRef.current) {
      if (!isDragging && !autoCuttingRef.current && !cutCompleteRef.current) {
        const hover = Math.sin(t * 2.2) * 0.08;
        knifeTarget.current.pos.set(
          Math.cos(sliceStart) * (CAKE_RADIUS + 0.72) + 0.35,
          CAKE_HEIGHT + 0.56 + hover,
          Math.sin(sliceStart) * (CAKE_RADIUS + 0.72) + 0.35
        );
        knifeTarget.current.rot.set(-0.22, -sliceStart + Math.PI * 0.42, 0.28);
      } else if (cutCompleteRef.current) {
        knifeTarget.current.pos.set(
          3.15,
          CAKE_HEIGHT + 1.05 + s.knifePullOut * 0.45,
          1.35
        );
        knifeTarget.current.rot.set(-0.15, -0.8, 0.55);
      }

      knifeRef.current.position.lerp(knifeTarget.current.pos, Math.min(1, dt * 11));
      knifeRef.current.rotation.x = THREE.MathUtils.lerp(knifeRef.current.rotation.x, knifeTarget.current.rot.x, dt * 10);
      knifeRef.current.rotation.y = THREE.MathUtils.lerp(knifeRef.current.rotation.y, knifeTarget.current.rot.y, dt * 10);
      knifeRef.current.rotation.z = THREE.MathUtils.lerp(knifeRef.current.rotation.z, knifeTarget.current.rot.z, dt * 10);
    }

    // Update crumb/sparkle physics
    if (sparkPointsRef.current) {
      let dirty = false;
      for (let i = 0; i < MAX_SPARKS; i++) {
        if (sparkData.life[i] > 0) {
          sparkData.life[i] -= dt;
          sparkData.velocities[i * 3 + 1] -= 4.2 * dt; // gravity
          sparkData.positions[i * 3] += sparkData.velocities[i * 3] * dt;
          sparkData.positions[i * 3 + 1] += sparkData.velocities[i * 3 + 1] * dt;
          sparkData.positions[i * 3 + 2] += sparkData.velocities[i * 3 + 2] * dt;
          if (sparkData.life[i] <= 0) {
            sparkData.positions[i * 3 + 1] = -999;
          }
          dirty = true;
        }
      }
      if (dirty) {
        sparkData.geo.attributes.position.needsUpdate = true;
      }
    }
  });

  // Remove unused seam line buffer helper now replaced by blooming gold seam ribbons

  if (!visible) return null;

  return (
    <group ref={rootRef} position={[0, -0.78, 0]}>
      {/* Warm cinematic candlelight & studio rim lighting */}
      <pointLight
        ref={candleLightRef}
        position={[0, CAKE_HEIGHT + 1.15, 0.3]}
        color="#FFCF7C"
        intensity={3.8}
        distance={10}
        castShadow
      />
      <directionalLight
        position={[4.5, 6.2, 4.2]}
        intensity={1.35}
        color="#FFF1D8"
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <spotLight
        position={[-4.5, 5.5, -2.5]}
        intensity={1.6}
        angle={0.55}
        penumbra={0.85}
        color="#C9A8FF"
      />
      <ambientLight intensity={0.34} color="#FFEBD0" />

      {/* Invisible wide interactive drag plane for smooth mouse & touch cake slicing */}
      {!cutComplete && (
        <mesh
          position={[0, CAKE_HEIGHT * 0.65, 0.5]}
          rotation={[-Math.PI * 0.18, 0, 0]}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <planeGeometry args={[9.5, 6.5]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Luxury Dark Obsidian & Gold Veined Round Celebration Table */}
      <group position={[0, -0.34, 0]}>
        <mesh receiveShadow>
          <cylinderGeometry args={[5.4, 5.2, 0.18, 72]} />
          <meshStandardMaterial
            map={tableTex}
            roughness={0.28}
            metalness={0.38}
          />
        </mesh>
        {/* Brushed gold rim molding around table edge */}
        <mesh position={[0, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[5.41, 0.032, 12, 96]} />
          <meshStandardMaterial color="#D9A13B" metalness={0.92} roughness={0.22} />
        </mesh>
        {/* Table scattered metallic gold confetti stars */}
        {tableDecor.map((s, i) => (
          <mesh
            key={i}
            position={[s.pos[0], 0.1, s.pos[2]]}
            rotation={[-Math.PI / 2, 0, s.rot]}
          >
            <circleGeometry args={[s.scale, 5]} />
            <meshStandardMaterial
              color="#F5C76A"
              metalness={0.92}
              roughness={0.18}
              emissive="#A66D12"
              emissiveIntensity={0.35}
            />
          </mesh>
        ))}
        {/* Two small glowing votive tealights on the table sides */}
        {[-3.1, 3.05].map((vx, i) => (
          <group key={i} position={[vx, 0.12, -0.9 + i * 0.4]}>
            <mesh>
              <cylinderGeometry args={[0.16, 0.13, 0.24, 20]} />
              <meshPhysicalMaterial
                color="#FFEAC2"
                transparent
                opacity={0.48}
                roughness={0.15}
                transmission={0.5}
              />
            </mesh>
            <sprite position={[0, 0.15, 0]} scale={[0.7, 0.7, 0.7]}>
              <spriteMaterial
                map={glowTex}
                color="#FFB64A"
                transparent
                opacity={0.72}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </sprite>
          </group>
        ))}
      </group>

      {/* Ornate White Marble & Brushed Gold Pedestal Cake Stand */}
      <group position={[0, -0.25, 0]}>
        <mesh position={[0, 0.21, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.08, 1.98, 0.1, 64]} />
          <meshStandardMaterial color="#FAF4EA" roughness={0.22} metalness={0.08} />
        </mesh>
        <mesh position={[0, 0.21, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[2.08, 0.025, 12, 84]} />
          <meshStandardMaterial color="#E5B34F" metalness={0.94} roughness={0.2} />
        </mesh>
        {/* Stand stem */}
        <mesh position={[0, 0.06, 0]} castShadow>
          <cylinderGeometry args={[0.58, 0.85, 0.24, 36]} />
          <meshStandardMaterial color="#E5B34F" metalness={0.86} roughness={0.26} />
        </mesh>
      </group>

      {/* ==================== MAIN CAKE BODY (~305° Sector) ==================== */}
      <group position={[0, 0, 0]}>
        {/* Outer frosting */}
        <mesh geometry={mainCake.outerGeo} castShadow receiveShadow>
          <meshStandardMaterial map={outerTex} roughness={0.46} metalness={0.04} />
        </mesh>
        {/* Top cap */}
        <mesh geometry={mainCake.topGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#FFF9EE" roughness={0.42} metalness={0.03} />
        </mesh>
        {/* Bottom cap */}
        <mesh geometry={mainCake.bottomGeo}>
          <meshStandardMaterial color="#F5E6D2" roughness={0.6} />
        </mesh>
        {/* EXPOSED REALISTIC MULTI-LAYER INTERIOR CUT WALLS */}
        <mesh geometry={mainCake.cutWallStartGeo} receiveShadow>
          <meshStandardMaterial map={interiorTex} roughness={0.84} metalness={0.02} />
        </mesh>
        <mesh geometry={mainCake.cutWallEndGeo} receiveShadow>
          <meshStandardMaterial map={interiorTex} roughness={0.84} metalness={0.02} />
        </mesh>
        {/* Piped cream pearls & gold spheres */}
        {decorations.mainPearls.map((p, i) => (
          <mesh key={i} position={p.pos} castShadow>
            <sphereGeometry args={[p.isGold ? 0.062 : 0.088, 12, 12]} />
            <meshStandardMaterial
              color={p.isGold ? '#F2C15A' : '#FFF7E8'}
              metalness={p.isGold ? 0.92 : 0.04}
              roughness={p.isGold ? 0.2 : 0.45}
            />
          </mesh>
        ))}
        {/* Glossy chocolate-gold ganache drips */}
        {decorations.mainDrips.map((d, i) => (
          <mesh key={i} position={d.pos}>
            <capsuleGeometry args={[0.055, d.len, 6, 10]} />
            <meshStandardMaterial color="#C88E34" metalness={0.65} roughness={0.22} />
          </mesh>
        ))}
        {/* Fresh glossy berries */}
        {decorations.mainBerries.map((b, i) => (
          <group key={i} position={b.pos} rotation={[0.18, b.rot, 0.1]}>
            <mesh castShadow>
              <coneGeometry args={[0.12, 0.24, 14]} />
              <meshStandardMaterial color="#B81D38" roughness={0.26} metalness={0.08} />
            </mesh>
            <mesh position={[0, -0.1, 0]}>
              <sphereGeometry args={[0.115, 12, 12]} />
              <meshStandardMaterial color="#C92240" roughness={0.24} />
            </mesh>
          </group>
        ))}
        {/* Glowing Candles on Main Cake */}
        {mainCandles.map((pos, i) => (
          <Candle key={i} position={pos} height={0.58 + (i % 2) * 0.1} phase={i * 1.7} glowTex={glowTex} />
        ))}
      </group>

      {/* ==================== SEPARABLE CAKE SLICE (~55° Wedge) ==================== */}
      <group ref={sliceGroupRef} position={[0, 0, 0]}>
        <mesh geometry={sliceCake.outerGeo} castShadow receiveShadow>
          <meshStandardMaterial map={outerTex} roughness={0.46} metalness={0.04} />
        </mesh>
        <mesh geometry={sliceCake.topGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#FFF9EE" roughness={0.42} metalness={0.03} />
        </mesh>
        <mesh geometry={sliceCake.bottomGeo}>
          <meshStandardMaterial color="#F5E6D2" roughness={0.6} />
        </mesh>
        {/* EXPOSED REALISTIC MULTI-LAYER INTERIOR CUT WALLS */}
        <mesh geometry={sliceCake.cutWallStartGeo} receiveShadow>
          <meshStandardMaterial map={interiorTex} roughness={0.84} metalness={0.02} />
        </mesh>
        <mesh geometry={sliceCake.cutWallEndGeo} receiveShadow>
          <meshStandardMaterial map={interiorTex} roughness={0.84} metalness={0.02} />
        </mesh>
        {decorations.slicePearls.map((p, i) => (
          <mesh key={i} position={p.pos} castShadow>
            <sphereGeometry args={[p.isGold ? 0.062 : 0.088, 12, 12]} />
            <meshStandardMaterial
              color={p.isGold ? '#F2C15A' : '#FFF7E8'}
              metalness={p.isGold ? 0.92 : 0.04}
              roughness={p.isGold ? 0.2 : 0.45}
            />
          </mesh>
        ))}
        {decorations.sliceDrips.map((d, i) => (
          <mesh key={i} position={d.pos}>
            <capsuleGeometry args={[0.055, d.len, 6, 10]} />
            <meshStandardMaterial color="#C88E34" metalness={0.65} roughness={0.22} />
          </mesh>
        ))}
        {decorations.sliceBerries.map((b, i) => (
          <group key={i} position={b.pos} rotation={[0.18, b.rot, 0.1]}>
            <mesh castShadow>
              <coneGeometry args={[0.12, 0.24, 14]} />
              <meshStandardMaterial color="#B81D38" roughness={0.26} />
            </mesh>
            <mesh position={[0, -0.1, 0]}>
              <sphereGeometry args={[0.115, 12, 12]} />
              <meshStandardMaterial color="#C92240" roughness={0.24} />
            </mesh>
          </group>
        ))}
        {/* Cute individual birthday candle right on the slice! */}
        <Candle position={sliceCandlePos} height={0.56} phase={3.3} glowTex={glowTex} />
      </group>

      {/* Glowing golden cut-line guide ribbons across the slice seam before separation */}
      {!cutComplete && (
        <group>
          {[sliceStart, sliceEnd].map((ang, idx) => (
            <group key={idx} rotation={[0, -ang, 0]}>
              {/* Top surface glowing cut line */}
              <mesh position={[CAKE_RADIUS * 0.5, CAKE_HEIGHT + 0.018, 0]}>
                <boxGeometry args={[CAKE_RADIUS + 0.04, 0.018, 0.032]} />
                <meshBasicMaterial color="#FFE694" transparent opacity={0.95} />
              </mesh>
              {/* Front vertical edge glowing guide */}
              <mesh position={[CAKE_RADIUS + 0.025, CAKE_HEIGHT * 0.5, 0]}>
                <boxGeometry args={[0.026, CAKE_HEIGHT + 0.02, 0.028]} />
                <meshBasicMaterial color="#FFE694" transparent opacity={0.85} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* Realistic 3D Interactive Birthday Cake Knife */}
      <group
        ref={knifeRef}
        onPointerOver={() => {
          if (!cutCompleteRef.current) gl.domElement.style.cursor = 'grab';
        }}
        onPointerOut={() => {
          if (!isDragging) gl.domElement.style.cursor = 'default';
        }}
        onPointerDown={handlePointerDown}
      >
        {/* Polished stainless steel blade */}
        <mesh position={[0, 0, -0.82]} castShadow>
          <boxGeometry args={[0.025, 0.26, 1.52]} />
          <meshStandardMaterial color="#EEF2F6" metalness={0.96} roughness={0.14} />
        </mesh>
        {/* Gleaming bevel tip */}
        <mesh position={[0, 0.02, -1.66]} rotation={[Math.PI / 2, 0, 0]} scale={[0.12, 1, 0.72]}>
          <coneGeometry args={[0.18, 0.34, 4]} />
          <meshStandardMaterial color="#FFFFFF" metalness={0.98} roughness={0.1} />
        </mesh>
        {/* Golden glowing cutting edge indicator */}
        {!cutComplete && (
          <mesh position={[0, -0.135, -0.85]}>
            <boxGeometry args={[0.032, 0.018, 1.48]} />
            <meshBasicMaterial color="#FFE082" transparent opacity={0.85} />
          </mesh>
        )}
        {/* Gold bolster collar */}
        <mesh position={[0, 0, -0.02]} castShadow>
          <boxGeometry args={[0.11, 0.24, 0.16]} />
          <meshStandardMaterial color="#E5B34F" metalness={0.92} roughness={0.2} />
        </mesh>
        {/* Sculpted rosewood/dark walnut handle */}
        <mesh position={[0, 0.01, 0.56]} castShadow>
          <boxGeometry args={[0.1, 0.18, 1.02]} />
          <meshStandardMaterial color="#3B2318" roughness={0.42} metalness={0.08} />
        </mesh>
        {/* Gold rivets on handle */}
        {[0.28, 0.56, 0.84].map((rz, i) => (
          <mesh key={i} position={[0, 0.01, rz]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.022, 0.022, 0.11, 10]} />
            <meshStandardMaterial color="#F5C76A" metalness={0.95} roughness={0.18} />
          </mesh>
        ))}
      </group>

      {/* Real-time frosting crumb & golden sparkle burst points */}
      <points ref={sparkPointsRef} geometry={sparkData.geo} frustumCulled={false}>
        <pointsMaterial
          size={0.16}
          map={glowTex}
          vertexColors
          transparent
          opacity={0.95}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>
    </group>
  );
}
