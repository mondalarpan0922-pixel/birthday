import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import gsap from 'gsap';
import { getAsciiAtlas, getGlowTexture } from '../../utils/asciiAtlas';
import { audioEngine } from '../../utils/audioEngine';

interface AsciiEnvelopeSceneProps {
  cols: number;
  rows: number;
  visible: boolean;
  isLetterOpen: boolean;
  isDissolving: boolean;
  onFormed: () => void;
  onFlapOpened: () => void;
  onDissolved: () => void;
}

/**
 * Scene 1 & 2: Crisp, Unmistakable Luxury 3D Golden Envelope + Sparse Decorative ASCII Accents.
 * Clarity-first architecture:
 * - Primary subject: Real sculpted 3D matte obsidian/charcoal-gold envelope panels with sharp metallic gold borders,
 *   visible triangular folds, interior lining, and a rich crimson ruby wax seal with a sculpted gold heart.
 * - Secondary decoration (~65-70% fewer particles than before): Restrained, crisp, small golden ASCII characters
 *   aligned strictly along borders, fold creases, and a soft floating perimeter aura — ZERO overexposure or blobbing.
 */
export function AsciiEnvelopeScene({
  cols,
  rows,
  visible,
  isLetterOpen,
  isDissolving,
  onFormed,
  onFlapOpened,
  onDissolved,
}: AsciiEnvelopeSceneProps) {
  const atlas = useMemo(() => getAsciiAtlas(), []);
  const glowTex = useMemo(() => getGlowTexture(), []);
  const groupRef = useRef<THREE.Group>(null);
  const envelopeSolidRef = useRef<THREE.Group>(null);
  const flapPivotRef = useRef<THREE.Group>(null);
  const sealGroupRef = useRef<THREE.Group>(null);
  const letterRef = useRef<THREE.Group>(null);
  const letterGlowMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const asciiMatRef = useRef<THREE.ShaderMaterial>(null);
  const haloMatRef = useRef<THREE.ShaderMaterial>(null);

  // Envelope dimensions
  const ENV_W = 5.0;
  const ENV_H = 3.15;
  const HALF_W = ENV_W / 2;
  const HALF_H = ENV_H / 2;
  const FLAP_H = ENV_H * 0.56;

  // Animation timeline state
  const animState = useRef({
    assemble: 0, // 0 = gentle scattered particles, 1 = gathered on envelope edges
    solidOpacity: 0, // 0 -> 1 solid crisp 3D envelope materializes cleanly
    dissolve: 0,
    sealFade: 1,
    flapAngle: 0,
    letterLift: 0,
  });

  const formedRef = useRef(false);
  const openStartedRef = useRef(false);
  const dissolveStartedRef = useRef(false);

  // Subtle satin-textured matte obsidian-gold envelope body texture so folds & corners pop clearly
  const envSurfaceTex = useMemo(() => {
    const w = 512;
    const h = 384;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#221B11');
    g.addColorStop(0.5, '#19130C');
    g.addColorStop(1, '#120E09');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Subtle fine paper linen texture
    for (let i = 0; i < 3500; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      ctx.fillStyle = `rgba(218, 175, 86, ${Math.random() * 0.045})`;
      ctx.fillRect(x, y, 2, 1);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, []);

  // Warm cream paper texture for the rising letter
  const paperTexture = useMemo(() => {
    const w = 1024;
    const h = 768;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#FCF8EE');
    g.addColorStop(0.5, '#F5ECDA');
    g.addColorStop(1, '#EADBBF');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 3200; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      ctx.fillStyle = `rgba(170, 134, 70, ${Math.random() * 0.025})`;
      ctx.fillRect(x, y, 2, 1);
    }

    ctx.strokeStyle = 'rgba(182, 132, 42, 0.85)';
    ctx.lineWidth = 4;
    ctx.strokeRect(32, 32, w - 64, h - 64);

    ctx.strokeStyle = 'rgba(182, 132, 42, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(46, 46, w - 92, h - 92);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, []);

  // Build crisp 3D triangular envelope fold shapes
  const shapes = useMemo(() => {
    // Bottom triangular flap pointing up to center
    const bottomTri = new THREE.Shape();
    bottomTri.moveTo(-HALF_W, -HALF_H);
    bottomTri.lineTo(HALF_W, -HALF_H);
    bottomTri.lineTo(0, 0.08);
    bottomTri.closePath();

    // Left triangular pocket fold
    const leftTri = new THREE.Shape();
    leftTri.moveTo(-HALF_W, -HALF_H);
    leftTri.lineTo(-HALF_W, HALF_H);
    leftTri.lineTo(0.02, 0.02);
    leftTri.closePath();

    // Right triangular pocket fold
    const rightTri = new THREE.Shape();
    rightTri.moveTo(HALF_W, -HALF_H);
    rightTri.lineTo(0.02, 0.02);
    rightTri.lineTo(HALF_W, HALF_H);
    rightTri.closePath();

    // Top hinged flap (local origin at top edge y=0, tip points down to -FLAP_H)
    const topFlap = new THREE.Shape();
    topFlap.moveTo(-HALF_W, 0);
    topFlap.lineTo(HALF_W, 0);
    topFlap.lineTo(0, -FLAP_H);
    topFlap.closePath();

    // Heart emblem sculpted on the crimson wax seal
    const heart = new THREE.Shape();
    heart.moveTo(0, -0.09);
    heart.bezierCurveTo(-0.14, -0.01, -0.14, 0.13, 0, 0.055);
    heart.bezierCurveTo(0.14, 0.13, 0.14, -0.01, 0, -0.09);

    return {
      bottomGeo: new THREE.ShapeGeometry(bottomTri),
      leftGeo: new THREE.ShapeGeometry(leftTri),
      rightGeo: new THREE.ShapeGeometry(rightTri),
      topFlapGeo: new THREE.ShapeGeometry(topFlap),
      heartGeo: new THREE.ShapeGeometry(heart),
    };
  }, [HALF_W, HALF_H, FLAP_H]);

  // Subtle metallic gold outline strips (visible crisp lines outlining every fold & corner!)
  const outlineGeo = useMemo(() => {
    const pts = [
      // Outer rectangle
      new THREE.Vector3(-HALF_W, -HALF_H, 0.06),
      new THREE.Vector3(HALF_W, -HALF_H, 0.06),
      new THREE.Vector3(HALF_W, -HALF_H, 0.06),
      new THREE.Vector3(HALF_W, HALF_H, 0.06),
      new THREE.Vector3(HALF_W, HALF_H, 0.06),
      new THREE.Vector3(-HALF_W, HALF_H, 0.06),
      new THREE.Vector3(-HALF_W, HALF_H, 0.06),
      new THREE.Vector3(-HALF_W, -HALF_H, 0.06),
      // Lower diagonal creases
      new THREE.Vector3(-HALF_W, -HALF_H, 0.07),
      new THREE.Vector3(0, 0.08, 0.07),
      new THREE.Vector3(HALF_W, -HALF_H, 0.07),
      new THREE.Vector3(0, 0.08, 0.07),
    ];
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [HALF_W, HALF_H]);

  const flapOutlineGeo = useMemo(() => {
    const pts = [
      new THREE.Vector3(-HALF_W, 0, 0.015),
      new THREE.Vector3(0, -FLAP_H, 0.015),
      new THREE.Vector3(0, -FLAP_H, 0.015),
      new THREE.Vector3(HALF_W, 0, 0.015),
      new THREE.Vector3(-HALF_W, 0, 0.015),
      new THREE.Vector3(HALF_W, 0, 0.015),
    ];
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [HALF_W, FLAP_H]);

  // RESTRAINED, carefully positioned ASCII particles (~68% reduction! Strictly edges, creases & subtle border!)
  const asciiGeo = useMemo(() => {
    const pos: number[] = [];
    const scatter: number[] = [];
    const colArr: number[] = [];
    const charArr: number[] = [];
    const seedArr: number[] = [];
    const sizeArr: number[] = [];

    const goldBright = new THREE.Color('#F2CF78');
    const goldMid = new THREE.Color('#C9973A');
    const goldDim = new THREE.Color('#9A722A');
    const symbols = ['·', ':', '-', '+', '=', '*', 'H', 'A', 'S', 'I', 'F'];

    const addPt = (x: number, y: number, z: number, color: THREE.Color, size: number) => {
      pos.push(x, y, z);
      const ang = Math.random() * Math.PI * 2;
      const rad = 2.2 + Math.random() * 5.2;
      scatter.push(
        Math.cos(ang) * rad * 1.1,
        (Math.random() - 0.5) * 5.2,
        (Math.random() - 0.5) * 3.0
      );
      colArr.push(color.r, color.g, color.b);
      charArr.push(atlas.getCharIndex(symbols[Math.floor(Math.random() * symbols.length)]));
      seedArr.push(Math.random() * Math.PI * 2);
      sizeArr.push(size);
    };

    const stepEdge = Math.max(24, Math.floor(cols * 0.45));
    // Trace outer crisp border with sparse golden ASCII dots/glyphs
    for (let i = 0; i <= stepEdge; i++) {
      const t = i / stepEdge;
      const x = -HALF_W + t * ENV_W;
      addPt(x, HALF_H + 0.06, 0.09, i % 2 === 0 ? goldBright : goldMid, 12.5);
      addPt(x, -HALF_H - 0.06, 0.09, i % 2 === 0 ? goldBright : goldMid, 12.5);
    }
    const stepSide = Math.max(16, Math.floor(rows * 0.4));
    for (let i = 1; i < stepSide; i++) {
      const t = i / stepSide;
      const y = -HALF_H + t * ENV_H;
      addPt(-HALF_W - 0.06, y, 0.09, goldMid, 12);
      addPt(HALF_W + 0.06, y, 0.09, goldMid, 12);
    }

    // Subtle delicate diagonal crease accents
    const diagCount = 16;
    for (let i = 1; i < diagCount; i++) {
      const t = i / diagCount;
      // Left & right lower folds
      addPt(THREE.MathUtils.lerp(-HALF_W, 0, t), THREE.MathUtils.lerp(-HALF_H, 0.08, t), 0.1, goldDim, 10.5);
      addPt(THREE.MathUtils.lerp(HALF_W, 0, t), THREE.MathUtils.lerp(-HALF_H, 0.08, t), 0.1, goldDim, 10.5);
    }

    // Delicate inner shimmer accents (very sparse so solid envelope texture shines cleanly!)
    for (let i = 0; i < 95; i++) {
      const rx = (Math.random() - 0.5) * (ENV_W - 0.5);
      const ry = (Math.random() - 0.5) * (ENV_H - 0.5);
      addPt(rx, ry, 0.085, Math.random() > 0.65 ? goldMid : goldDim, 9.5);
    }

    // Tasteful floating ASCII sparkles around the outer envelope perimeter
    for (let i = 0; i < 90; i++) {
      const side = i % 4;
      const t = Math.random();
      let bx = 0;
      let by = 0;
      const pad = 0.3 + Math.random() * 0.85;
      if (side === 0) {
        bx = -HALF_W + t * ENV_W;
        by = HALF_H + pad;
      } else if (side === 1) {
        bx = -HALF_W + t * ENV_W;
        by = -HALF_H - pad;
      } else if (side === 2) {
        bx = -HALF_W - pad;
        by = -HALF_H + t * ENV_H;
      } else {
        bx = HALF_W + pad;
        by = -HALF_H + t * ENV_H;
      }
      addPt(bx, by, (Math.random() - 0.5) * 0.7, goldBright, 11 + Math.random() * 4);
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aScatter', new THREE.Float32BufferAttribute(scatter, 3));
    g.setAttribute('aColor', new THREE.Float32BufferAttribute(colArr, 3));
    g.setAttribute('aChar', new THREE.Float32BufferAttribute(charArr, 1));
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seedArr, 1));
    g.setAttribute('aSize', new THREE.Float32BufferAttribute(sizeArr, 1));
    return g;
  }, [atlas, cols, rows, ENV_W, ENV_H, HALF_W, HALF_H]);

  // Small count of delicate golden halo motes around envelope
  const haloGeo = useMemo(() => {
    const count = 48;
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rx = HALF_W + 0.5 + Math.random() * 1.4;
      const ry = HALF_H + 0.4 + Math.random() * 1.2;
      pos[i * 3] = Math.cos(ang) * rx;
      pos[i * 3 + 1] = Math.sin(ang) * ry;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 1.8;
      seed[i] = Math.random() * 100;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    return g;
  }, [HALF_W, HALF_H]);

  const asciiUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAtlas: { value: atlas.texture },
      uCols: { value: atlas.cols },
      uRows: { value: atlas.rows },
      uAssemble: { value: 0 },
      uDissolve: { value: 0 },
    }),
    [atlas]
  );

  const haloUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uTex: { value: glowTex },
      uOpacity: { value: 0 },
    }),
    [glowTex]
  );

  // Assemble timeline: particles fly in softly -> crisp 3D envelope materializes cleanly -> particles settle!
  useEffect(() => {
    if (!visible || formedRef.current) return;

    const tl = gsap.timeline();
    tl.to(animState.current, {
      assemble: 1,
      duration: 2.6,
      ease: 'power2.out',
    });
    tl.to(
      animState.current,
      {
        solidOpacity: 1,
        duration: 1.5,
        ease: 'power2.inOut',
        onComplete: () => {
          formedRef.current = true;
          onFormed();
        },
      },
      1.1
    );

    return () => {
      tl.kill();
    };
  }, [visible, onFormed]);

  // Open flap + raise letter cleanly
  useEffect(() => {
    if (!isLetterOpen || openStartedRef.current) return;
    openStartedRef.current = true;

    audioEngine.playEnvelopeOpen();

    const tl = gsap.timeline();
    tl.to(animState.current, {
      sealFade: 0,
      duration: 0.55,
      ease: 'power2.in',
    });
    tl.to(
      animState.current,
      {
        flapAngle: -Math.PI * 0.85,
        duration: 1.35,
        ease: 'power3.inOut',
      },
      0.18
    );
    tl.call(() => audioEngine.playPaperSlide(), [], 0.9);
    tl.to(
      animState.current,
      {
        letterLift: 1,
        duration: 1.45,
        ease: 'power3.out',
        onComplete: () => onFlapOpened(),
      },
      0.95
    );

    return () => {
      tl.kill();
    };
  }, [isLetterOpen, onFlapOpened]);

  // Dissolve smoothly to transition to the cake scene
  useEffect(() => {
    if (!isDissolving || dissolveStartedRef.current) return;
    dissolveStartedRef.current = true;

    audioEngine.playDissolveWhoosh();

    const tl = gsap.timeline();
    tl.to(animState.current, {
      solidOpacity: 0,
      dissolve: 1,
      duration: 1.75,
      ease: 'power2.inOut',
      onComplete: () => onDissolved(),
    });

    return () => {
      tl.kill();
    };
  }, [isDissolving, onDissolved]);

  useFrame((state) => {
    if (!visible) return;
    const t = state.clock.elapsedTime;
    const s = animState.current;

    if (asciiMatRef.current) {
      asciiMatRef.current.uniforms.uTime.value = t;
      asciiMatRef.current.uniforms.uAssemble.value = s.assemble;
      asciiMatRef.current.uniforms.uDissolve.value = s.dissolve;
    }
    if (haloMatRef.current) {
      haloMatRef.current.uniforms.uTime.value = t;
      haloMatRef.current.uniforms.uOpacity.value = s.assemble * (1 - s.dissolve) * 0.42;
    }

    if (groupRef.current) {
      const px = state.pointer.x * 0.14;
      const py = state.pointer.y * 0.07;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        px + Math.sin(t * 0.42) * 0.045,
        0.04
      );
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        -py + Math.cos(t * 0.34) * 0.02,
        0.04
      );
      groupRef.current.position.y =
        Math.sin(t * 0.85) * 0.05 + (isLetterOpen ? -0.32 : 0.34);
    }

    if (envelopeSolidRef.current) {
      envelopeSolidRef.current.scale.setScalar(0.92 + 0.08 * s.solidOpacity);
      envelopeSolidRef.current.traverse((child) => {
        if ((child as THREE.Mesh).isMesh || (child as THREE.LineSegments).isLineSegments) {
          const mat = (child as THREE.Mesh).material as THREE.Material & {
            opacity?: number;
            userData: { baseOpacity?: number };
          };
          if (mat && mat.transparent) {
            if (mat.userData.baseOpacity === undefined) {
              mat.userData.baseOpacity = mat.opacity ?? 1;
            }
            const isSealChild = sealGroupRef.current?.children.includes(child);
            mat.opacity =
              mat.userData.baseOpacity * s.solidOpacity * (isSealChild ? s.sealFade : 1);
          }
        }
      });
    }

    if (flapPivotRef.current) {
      flapPivotRef.current.rotation.x = s.flapAngle;
    }

    if (letterRef.current) {
      const lift = s.letterLift;
      letterRef.current.visible = lift > 0.02 && s.dissolve < 0.78;
      letterRef.current.position.set(
        0,
        -0.2 + lift * 1.48,
        lift < 0.32 ? 0.01 : THREE.MathUtils.lerp(0.01, 0.48, (lift - 0.32) / 0.68)
      );
      letterRef.current.scale.setScalar(
        THREE.MathUtils.clamp(0.84 + lift * 0.2, 0.84, 1.06) * (1 - s.dissolve * 0.45)
      );
      letterRef.current.rotation.x = (1 - Math.min(lift, 1)) * 0.06;
    }

    if (letterGlowMatRef.current) {
      letterGlowMatRef.current.opacity = 0.16 * (1 - s.dissolve);
    }
  });

  if (!visible) return null;

  return (
    <group ref={groupRef} position={[0, 0.18, 0]}>
      {/* Controlled studio lighting so envelope corners, flap & gold borders read sharply */}
      <directionalLight position={[3.2, 4.5, 5.2]} intensity={1.7} color="#FFF1D4" />
      <directionalLight position={[-3.5, -1.5, 3.0]} intensity={0.6} color="#E6B962" />
      <ambientLight intensity={0.48} color="#FFE9C2" />

      {/* ==================== PRIMARY SUBJECT: CRISP 3D LUXURY ENVELOPE ==================== */}
      <group ref={envelopeSolidRef}>
        {/* Envelope deep interior back wall */}
        <mesh position={[0, 0, -0.04]} receiveShadow>
          <boxGeometry args={[ENV_W, ENV_H, 0.05]} />
          <meshStandardMaterial
            map={envSurfaceTex}
            color="#261D12"
            roughness={0.72}
            metalness={0.18}
            transparent
            opacity={1}
          />
        </mesh>

        {/* Warm dark-gold interior liner visible once the flap hinges open */}
        <mesh position={[0, 0.02, -0.008]}>
          <planeGeometry args={[ENV_W - 0.16, ENV_H - 0.16]} />
          <meshStandardMaterial
            color="#3D2B12"
            roughness={0.62}
            metalness={0.32}
            transparent
            opacity={1}
          />
        </mesh>

        {/* Left & Right side pocket triangles (slightly darker shade for clear 3D fold depth!) */}
        <mesh geometry={shapes.leftGeo} position={[0, 0, 0.03]}>
          <meshStandardMaterial
            map={envSurfaceTex}
            color="#2F2314"
            roughness={0.64}
            metalness={0.28}
            transparent
            opacity={1}
          />
        </mesh>
        <mesh geometry={shapes.rightGeo} position={[0, 0, 0.03]}>
          <meshStandardMaterial
            map={envSurfaceTex}
            color="#2F2314"
            roughness={0.64}
            metalness={0.28}
            transparent
            opacity={1}
          />
        </mesh>

        {/* Bottom triangular fold (warm satin tone so creases stand out immediately!) */}
        <mesh geometry={shapes.bottomGeo} position={[0, 0, 0.045]}>
          <meshStandardMaterial
            map={envSurfaceTex}
            color="#3A2B18"
            roughness={0.58}
            metalness={0.32}
            transparent
            opacity={1}
          />
        </mesh>

        {/* Crisp metallic gold edge outlines around rectangle + diagonal fold creases */}
        <lineSegments geometry={outlineGeo}>
          <lineBasicMaterial color="#E6B856" transparent opacity={0.95} />
        </lineSegments>

        {/* Raised metallic gold frame trim bars so edges stay bold at any resolution */}
        {[
          { p: [0, HALF_H, 0.062] as [number, number, number], s: [ENV_W + 0.05, 0.045, 0.025] as [number, number, number] },
          { p: [0, -HALF_H, 0.062] as [number, number, number], s: [ENV_W + 0.05, 0.045, 0.025] as [number, number, number] },
          { p: [-HALF_W, 0, 0.062] as [number, number, number], s: [0.045, ENV_H + 0.05, 0.025] as [number, number, number] },
          { p: [HALF_W, 0, 0.062] as [number, number, number], s: [0.045, ENV_H + 0.05, 0.025] as [number, number, number] },
        ].map((bar, i) => (
          <mesh key={i} position={bar.p}>
            <boxGeometry args={bar.s} />
            <meshStandardMaterial
              color="#E8BA57"
              metalness={0.88}
              roughness={0.28}
              transparent
              opacity={0.95}
            />
          </mesh>
        ))}

        {/* Hinged Top Triangular Flap */}
        <group ref={flapPivotRef} position={[0, HALF_H, 0.068]}>
          <mesh geometry={shapes.topFlapGeo}>
            <meshStandardMaterial
              map={envSurfaceTex}
              color="#43311A"
              roughness={0.55}
              metalness={0.35}
              side={THREE.DoubleSide}
              transparent
              opacity={1}
            />
          </mesh>
          <lineSegments geometry={flapOutlineGeo}>
            <lineBasicMaterial color="#F2CC74" transparent opacity={0.98} />
          </lineSegments>
        </group>

        {/* Rich Crimson Ruby Wax Seal with Sculpted Gold Heart */}
        <group ref={sealGroupRef} position={[0, -0.02, 0.095]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.38, 0.41, 0.06, 36]} />
            <meshStandardMaterial
              color="#9E1E24"
              roughness={0.38}
              metalness={0.18}
              transparent
              opacity={1}
            />
          </mesh>
          {/* Torus lies in XY plane by default — frames the circular wax seal cleanly around the heart! */}
          <mesh position={[0, 0, 0.032]}>
            <torusGeometry args={[0.33, 0.028, 12, 36]} />
            <meshStandardMaterial
              color="#781318"
              roughness={0.45}
              transparent
              opacity={1}
            />
          </mesh>
          {/* Delicate warm gold/cream heart centered inside seal */}
          <mesh geometry={shapes.heartGeo} position={[0, -0.005, 0.042]}>
            <meshStandardMaterial
              color="#FCE6BE"
              roughness={0.3}
              metalness={0.3}
              transparent
              opacity={1}
            />
          </mesh>
        </group>
      </group>

      {/* ==================== DECORATIVE SPARSE GOLDEN ASCII ACCENTS ==================== */}
      <points geometry={asciiGeo} frustumCulled={false}>
        <shaderMaterial
          ref={asciiMatRef}
          transparent
          depthWrite={false}
          blending={THREE.NormalBlending}
          uniforms={asciiUniforms}
          vertexShader={`
            attribute vec3 aScatter;
            attribute vec3 aColor;
            attribute float aChar;
            attribute float aSeed;
            attribute float aSize;

            uniform float uTime;
            uniform float uAssemble;
            uniform float uDissolve;

            varying vec3 vColor;
            varying float vChar;
            varying float vAlpha;

            void main() {
              float delay = fract(aSeed * 0.31) * 0.3;
              float p = clamp((uAssemble - delay) / 0.7, 0.0, 1.0);
              float ease = 1.0 - pow(1.0 - p, 3.0);

              vec3 gathered = mix(aScatter, position, ease);
              if (ease < 0.999) {
                gathered.x += sin(uTime * 1.1 + aSeed) * (1.0 - ease) * 0.25;
                gathered.y += cos(uTime * 1.0 + aSeed * 1.2) * (1.0 - ease) * 0.25;
              }
              gathered.y += sin(uTime * 0.9 + aSeed) * 0.015 * ease;

              float dp = clamp((uDissolve - fract(aSeed * 0.23) * 0.25) / 0.75, 0.0, 1.0);
              float de = dp * dp;
              vec3 explodeDir = normalize(vec3(position.x + sin(aSeed) * 0.6, position.y - 0.5 + cos(aSeed) * 0.6, 0.8));
              vec3 finalPos = gathered + explodeDir * de * 7.0;

              vec4 mvPos = modelViewMatrix * vec4(finalPos, 1.0);
              gl_Position = projectionMatrix * mvPos;
              float dist = max(-mvPos.z, 1.0);
              // Crisp small glyphs — never oversized glowing blobs!
              gl_PointSize = clamp(aSize * (6.2 / dist), 5.0, 16.0);

              float shimmer = 0.7 + 0.3 * sin(uTime * 2.1 + aSeed * 4.0);
              vAlpha = (0.35 + 0.5 * ease) * shimmer * (1.0 - de) * 0.78;
              vColor = aColor;
              vChar = aChar;
            }
          `}
          fragmentShader={`
            uniform sampler2D uAtlas;
            uniform float uCols;
            uniform float uRows;
            varying vec3 vColor;
            varying float vChar;
            varying float vAlpha;

            void main() {
              float col = mod(vChar, uCols);
              float row = floor(vChar / uCols);
              vec2 uv = vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y);
              vec2 atlasUV = (vec2(col, uRows - 1.0 - row) + uv) / vec2(uCols, uRows);
              float glyph = texture2D(uAtlas, atlasUV).a;
              if (glyph < 0.08 || vAlpha < 0.02) discard;
              gl_FragColor = vec4(vColor, glyph * vAlpha);
            }
          `}
        />
      </points>

      {/* Restrained delicate floating specks around the envelope */}
      <points geometry={haloGeo} frustumCulled={false}>
        <shaderMaterial
          ref={haloMatRef}
          transparent
          depthWrite={false}
          blending={THREE.NormalBlending}
          uniforms={haloUniforms}
          vertexShader={`
            attribute float aSeed;
            uniform float uTime;
            varying float vAlpha;
            void main() {
              vec3 pos = position;
              pos.y += sin(uTime * 0.65 + aSeed) * 0.2;
              pos.x += cos(uTime * 0.5 + aSeed * 1.4) * 0.16;
              vec4 mv = modelViewMatrix * vec4(pos, 1.0);
              gl_Position = projectionMatrix * mv;
              gl_PointSize = clamp(14.0 * (4.5 / max(-mv.z, 1.0)), 4.0, 14.0);
              vAlpha = 0.25 + 0.75 * (sin(uTime * 1.3 + aSeed) * 0.5 + 0.5);
            }
          `}
          fragmentShader={`
            uniform sampler2D uTex;
            uniform float uOpacity;
            varying float vAlpha;
            void main() {
              vec4 t = texture2D(uTex, gl_PointCoord);
              gl_FragColor = vec4(vec3(0.92, 0.74, 0.36), t.a * vAlpha * uOpacity);
            }
          `}
        />
      </points>

      {/* Rising 3D Cream Letter Card */}
      <group ref={letterRef} visible={false}>
        <mesh position={[0, 0, -0.025]}>
          <planeGeometry args={[4.3, 3.0]} />
          <meshBasicMaterial
            ref={letterGlowMatRef}
            color="#D9A13B"
            transparent
            opacity={0.16}
            depthWrite={false}
          />
        </mesh>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[4.05, 2.78, 0.04]} />
          <meshStandardMaterial
            map={paperTexture}
            roughness={0.85}
            metalness={0.04}
          />
        </mesh>
        <lineSegments>
          <edgesGeometry args={[new THREE.BoxGeometry(4.08, 2.81, 0.045)]} />
          <lineBasicMaterial color="#D9A13B" transparent opacity={0.9} />
        </lineSegments>
      </group>
    </group>
  );
}
