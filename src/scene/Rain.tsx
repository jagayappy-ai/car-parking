/** Yomg'ir tomchilari: kamera atrofidagi hajmda GPU'da harakatlanadigan chiziqlar. */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferAttribute, BufferGeometry, LineSegments, ShaderMaterial, Vector3, type Camera } from 'three';
import { viewFollowers } from './views';
import { weather } from '../world/weather';

export function Rain({ count }: { count: number }) {
  const mesh = useRef<LineSegments>(null);
  const { geometry, material } = useMemo(() => {
    const seed = new Float32Array(count * 6);
    const tip = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const x = Math.random();
      const y = Math.random();
      const z = Math.random();
      seed.set([x, y, z, x, y, z], i * 6);
      tip[i * 2 + 1] = 1;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(count * 6), 3));
    g.setAttribute('seed', new BufferAttribute(seed, 3));
    g.setAttribute('tip', new BufferAttribute(tip, 1));
    const m = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uCam: { value: new Vector3() }, uTime: { value: 0 }, uWet: { value: 0 }, uVel: { value: new Vector3() } },
      vertexShader: /* glsl */ `
        attribute vec3 seed;
        attribute float tip;
        uniform vec3 uCam;
        uniform float uTime;
        uniform vec3 uVel;
        varying float vA;
        void main() {
          const float R = 24.0;
          const float H = 20.0;
          float speed = 15.0 + seed.x * seed.z * 7.0;
          vec3 wind = vec3(2.5, 0.0, 1.0);
          float y = mod(seed.y * H - uTime * speed, H);
          vec2 xz = uCam.xz + mod(seed.xz * 2.0 * R + wind.xz * uTime - uCam.xz + R, 2.0 * R) - R;
          vec3 base = vec3(xz.x, uCam.y - 6.0 + y, xz.y);
          vec3 fall = vec3(wind.x - uVel.x, -speed - uVel.y, wind.z - uVel.z);
          vec3 p = base - normalize(fall) * 0.55 * tip;
          vA = (1.0 - length(xz - uCam.xz) / R) * (1.0 - 0.6 * tip);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uWet;
        varying float vA;
        void main() {
          gl_FragColor = vec4(0.78, 0.83, 0.9, vA * 0.34 * uWet);
        }`,
    });
    return { geometry: g, material: m };
  }, [count]);

  useEffect(() => {
    const follow = (cam: Camera) => material.uniforms.uCam.value.copy(cam.position);
    viewFollowers.add(follow);
    return () => void viewFollowers.delete(follow);
  }, [material]);

  useFrame(({ camera, clock }) => {
    const m = mesh.current;
    if (!m) return;
    m.visible = weather.wet > 0.03;
    material.uniforms.uCam.value.copy(camera.position);
    material.uniforms.uTime.value = clock.elapsedTime;
    material.uniforms.uWet.value = weather.wet;
  });

  return <lineSegments ref={mesh} geometry={geometry} material={material} frustumCulled={false} renderOrder={5} />;
}
