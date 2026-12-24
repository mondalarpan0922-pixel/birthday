import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getAsciiAtlas, getGlowTexture } from '../../utils/asciiAtlas';
import { SceneId } from '../../types/experience';

interface AmbientBackdropProps {
  dustCount: number;
  scene: SceneId;
}

export function AmbientBackdrop({ dustCount, scene }: AmbientBackdropProps) {
  const atlas = useMemo(() => getAsciiAtlas(), []);
  const glowTex = useMemo(() => getGlowTexture(), []);
  const starMatRef = useRef<THREE.ShaderMaterial>(null);
  const bokehMatRef = useRef<THREE.ShaderMaterial>(null);

  const starGeo = useMemo(() => {
    const count = Math.floor(dustCount * 1.15);
    const positions = new Float32Array(count * 3);
    const charIndices = new Float32Array(count);
    const seeds = new Float32Array(count);
    const sizes = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    const palette = [
      new THREE.Color('#FFE8B0'),
      new THREE.Color('#F5C76A'),
      new THREE.Color('#FFF8EA'),
      new THREE.Color('#C9A5FF'),
      new THREE.Color('#FFB8D8'),
    ];

    for (let i = 0; i < count; i++) {
      // Wide spherical backdrop shell
      const r = 10 + Math.random() * 26;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) * 0.72 + 1.0;
      positions[i * 3 + 2] = -Math.abs(r * Math.sin(phi) * Math.sin(theta)) - 4;

      charIndices[i] = Math.floor(Math.random() * 14) + 1; // subtle glyphs: · : - = + * #
      seeds[i] = Math.random() * Math.PI * 2;
      sizes[i] = 10 + Math.random() * 18;

      const c =
        Math.random() < 0.75
          ? palette[Math.floor(Math.random() * 3)]
          : palette[3 + Math.floor(Math.random() * 2)];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('aChar', new THREE.BufferAttribute(charIndices, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    g.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    g.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    return g;
  }, [dustCount]);

  // Foreground blurred bokeh embers ("lens embers" like reference video 2)
  const bokehGeo = useMemo(() => {
    const count = Math.max(24, Math.floor(dustCount * 0.08));
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 14;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 9;
      positions[i * 3 + 2] = 1.5 + Math.random() * 5.2;
      seeds[i] = Math.random() * 100;
      sizes[i] = 36 + Math.random() * 90;
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    g.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    return g;
  }, [dustCount]);

  const starUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAtlas: { value: atlas.texture },
      uCols: { value: atlas.cols },
      uRows: { value: atlas.rows },
      uIntensity: { value: 0.7 },
    }),
    [atlas]
  );

  const bokehUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uTex: { value: glowTex },
      uIntensity: { value: 0.25 },
    }),
    [glowTex]
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    if (starMatRef.current) {
      starMatRef.current.uniforms.uTime.value = t;
      const targetIntensity =
        scene === 'fireworks' ? 0.95 : scene === 'portrait' ? 0.85 : 0.65;
      starMatRef.current.uniforms.uIntensity.value = THREE.MathUtils.lerp(
        starMatRef.current.uniforms.uIntensity.value,
        targetIntensity,
        dt * 1.8
      );
    }
    if (bokehMatRef.current) {
      bokehMatRef.current.uniforms.uTime.value = t;
      const targetB =
        scene === 'fireworks'
          ? 0.28
          : scene === 'portrait'
            ? 0.06
            : scene === 'envelope'
              ? 0.12
              : 0.1;
      bokehMatRef.current.uniforms.uIntensity.value = THREE.MathUtils.lerp(
        bokehMatRef.current.uniforms.uIntensity.value,
        targetB,
        dt * 1.5
      );
    }
  });

  return (
    <group>
      {/* Distant ASCII starfield */}
      <points geometry={starGeo} frustumCulled={false}>
        <shaderMaterial
          ref={starMatRef}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          uniforms={starUniforms}
          vertexShader={`
            attribute float aChar;
            attribute float aSeed;
            attribute float aSize;
            attribute vec3 aColor;
            uniform float uTime;
            varying float vChar;
            varying float vAlpha;
            varying vec3 vColor;

            void main() {
              vec3 pos = position;
              pos.y += sin(uTime * 0.22 + aSeed) * 0.35;
              pos.x += cos(uTime * 0.16 + aSeed * 1.3) * 0.28;
              vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
              gl_Position = projectionMatrix * mvPos;
              float dist = max(-mvPos.z, 1.0);
              gl_PointSize = clamp(aSize * (18.0 / dist), 4.0, 26.0);
              float twinkle = 0.45 + 0.55 * sin(uTime * (0.7 + fract(aSeed) * 1.5) + aSeed * 5.0);
              vAlpha = twinkle;
              vChar = aChar;
              vColor = aColor;
            }
          `}
          fragmentShader={`
            uniform sampler2D uAtlas;
            uniform float uCols;
            uniform float uRows;
            uniform float uIntensity;
            varying float vChar;
            varying float vAlpha;
            varying vec3 vColor;

            void main() {
              float col = mod(vChar, uCols);
              float row = floor(vChar / uCols);
              vec2 uv = vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y);
              vec2 atlasUV = (vec2(col, uRows - 1.0 - row) + uv) / vec2(uCols, uRows);
              float g = texture2D(uAtlas, atlasUV).a;
              if (g < 0.06) discard;
              gl_FragColor = vec4(vColor * (0.9 + 0.5 * vAlpha), g * vAlpha * uIntensity * 0.72);
            }
          `}
        />
      </points>

      {/* Soft warm blurred lens embers drifting slowly past camera */}
      <points geometry={bokehGeo} frustumCulled={false}>
        <shaderMaterial
          ref={bokehMatRef}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          uniforms={bokehUniforms}
          vertexShader={`
            attribute float aSeed;
            attribute float aSize;
            uniform float uTime;
            varying float vAlpha;
            varying vec3 vTint;

            void main() {
              vec3 pos = position;
              pos.x += sin(uTime * 0.19 + aSeed) * 1.1;
              pos.y = mod(pos.y + uTime * (0.14 + fract(aSeed * 0.37) * 0.18) + 4.5, 9.0) - 4.5;
              vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
              gl_Position = projectionMatrix * mvPos;
              gl_PointSize = clamp(aSize * (5.5 / max(-mvPos.z, 1.2)), 14.0, 110.0);
              vAlpha = 0.25 + 0.75 * smoothstep(0.0, 1.0, sin(uTime * 0.55 + aSeed) * 0.5 + 0.5);
              float pick = fract(aSeed * 0.73);
              vTint = pick < 0.65 ? vec3(1.0, 0.76, 0.32) : pick < 0.85 ? vec3(1.0, 0.94, 0.78) : vec3(0.95, 0.56, 0.74);
            }
          `}
          fragmentShader={`
            uniform sampler2D uTex;
            uniform float uIntensity;
            varying float vAlpha;
            varying vec3 vTint;

            void main() {
              vec4 tex = texture2D(uTex, gl_PointCoord);
              float a = tex.a * vAlpha * uIntensity * 0.42;
              if (a < 0.008) discard;
              gl_FragColor = vec4(vTint, a);
            }
          `}
        />
      </points>
    </group>
  );
}
