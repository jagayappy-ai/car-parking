/**
 * Sahnani ekranga chiqarish: avval MSAA'li chiziqli buferga, keyin bitta o'tishda rang (ACES) va yengil vinyetka.
 * Bitta yoki ikkita (bo'lingan ekran) kamera. Hamma joyda bir xil bufer turi ishlatilgani uchun shaderlar bir marta yig'iladi.
 */
import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { ACESFilmicToneMapping, HalfFloatType, ShaderMaterial, Vector2, WebGLRenderTarget, type Camera, type Object3D, type PerspectiveCamera, type Scene, type WebGLRenderer } from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { telemetries } from '../game/telemetry';
import { sharedShadow, viewFollowers } from './views';

interface Props {
  /** Ikki kamera berilsa ekran chap va o'ngga bo'linadi */
  cameras?: [PerspectiveCamera, PerspectiveCamera];
  samples?: number;
  /** Past grafika: oraliq bufersiz to'g'ridan-to'g'ri ekranga */
  direct?: boolean;
  vignette?: number;
  /** Shaderlar tayyor bo'lguncha chizilmaydi */
  hold?: { current: boolean };
}

export function Screen({ cameras, samples = 4, direct = false, vignette = 0.32, hold }: Props) {
  const target = useMemo(() => new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples }), [samples]);
  const quad = useMemo(
    () =>
      new FullScreenQuad(
        new ShaderMaterial({
          uniforms: { map: { value: null }, uVignette: { value: 0 } },
          vertexShader: 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
          fragmentShader: /* glsl */ `
            uniform sampler2D map;
            uniform float uVignette;
            varying vec2 vUv;
            void main() {
              vec3 c = texture2D(map, vUv).rgb;
              vec2 d = (vUv - 0.5) * vec2(1.05, 0.95);
              c *= 1.0 - uVignette * smoothstep(0.12, 0.62, dot(d, d) * 1.5);
              gl_FragColor = vec4(c, 1.0);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }`,
          depthTest: false,
          depthWrite: false,
        }),
      ),
    [],
  );
  const px = useMemo(() => new Vector2(), []);
  useEffect(() => () => target.dispose(), [target]);
  useEffect(() => () => quad.dispose(), [quad]);

  // Ustuvorlik > 0: R3F o'zining avtomatik chizishini o'chiradi, chizishni shu yer boshqaradi.
  useFrame(({ gl, scene, camera, size }) => {
    if (hold?.current) return;
    gl.toneMapping = ACESFilmicToneMapping;
    gl.getDrawingBufferSize(px);
    if (!direct) {
      if (target.width !== px.x || target.height !== px.y) target.setSize(px.x, px.y);
      gl.setRenderTarget(target);
    }
    if (cameras) {
      // Oraliq buferda o'lcham piksel bilan, ekranda CSS birligida beriladi
      const w = direct ? size.width : px.x;
      const h = direct ? size.height : px.y;
      const half = Math.floor(w / 2);
      const [a, b] = [telemetries[0].position, telemetries[1].position];
      sharedShadow.on = !sharedShadow.off && a.distanceTo(b) < 24;
      sharedShadow.x = (a.x + b.x) / 2;
      sharedShadow.y = (a.y + b.y) / 2;
      sharedShadow.z = (a.z + b.z) / 2;
      cameras.forEach((cam, i) => {
        const x = i * half;
        const width = i ? w - half : half;
        if (direct) {
          gl.setViewport(x, 0, width, h);
          gl.setScissor(x, 0, width, h);
          gl.setScissorTest(true);
        } else {
          target.viewport.set(x, 0, width, h);
          target.scissor.set(x, 0, width, h);
          target.scissorTest = true;
          gl.setRenderTarget(target);
        }
        cam.aspect = width / h;
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
        viewFollowers.forEach((follow) => follow(cam));
        gl.shadowMap.autoUpdate = !(sharedShadow.on && i > 0);
        gl.render(scene, cam);
      });
      gl.shadowMap.autoUpdate = true;
      if (direct) {
        gl.setScissorTest(false);
        gl.setViewport(0, 0, w, h);
      } else {
        target.viewport.set(0, 0, w, h);
        target.scissor.set(0, 0, w, h);
        target.scissorTest = false;
      }
    } else {
      sharedShadow.on = false;
      gl.render(scene, camera);
    }
    if (!direct) {
      gl.setRenderTarget(null);
      const m = quad.material as ShaderMaterial;
      m.uniforms.map.value = target.texture;
      m.uniforms.uVignette.value = cameras ? 0 : vignette;
      quad.render(gl);
    }
  }, 1);
  return null;
}

let probe: WebGLRenderTarget | undefined;

/** Yangi model shaderlarini orqa fonda yig'adi: ekranga chiqqanda o'yin to'xtab qolmaydi. */
export async function warmUp(gl: WebGLRenderer, object: Object3D, camera: Camera, scene: Scene, direct = false) {
  probe ??= new WebGLRenderTarget(4, 4, { type: HalfFloatType });
  const keep = gl.getRenderTarget();
  if (!direct) gl.setRenderTarget(probe);
  let done: Promise<unknown>;
  try {
    done = gl.compileAsync(object, camera, scene);
  } finally {
    gl.setRenderTarget(keep);
  }
  await Promise.race([done.catch(() => undefined), new Promise((r) => setTimeout(r, 9000))]);
}
