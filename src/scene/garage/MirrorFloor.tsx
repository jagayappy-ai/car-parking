/** Plitka pol: tekislikdagi aks (mashina va xona) plitkaning g'adir-budirligiga qarab xiralashadi. */
import { useEffect, useMemo } from 'react';
import {
  HalfFloatType,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type Camera,
  type Scene,
  type WebGLRenderer,
} from 'three';
import { ROOM } from './room';

const load = (name: string, srgb: boolean) => {
  const t = new TextureLoader().load(`/tex/garage/${name}.webp`);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = SRGBColorSpace;
  return t;
};

/** Muhit xaritasi olinayotganda aks hisoblanmaydi */
export const mirror = { off: false };

/** resolution 0 — aks chizilmaydi (past grafika) */
export function MirrorFloor({ resolution }: { resolution: number }) {
  const floor = useMemo(() => {
    const matrix = new Matrix4();
    const uniforms = { uMirror: { value: null as unknown }, uMirrorMatrix: { value: matrix }, uMirrorOn: { value: resolution > 0 ? 1 : 0 } };
    const material = new MeshStandardMaterial({
      map: load('tile_d', true),
      normalMap: load('tile_n', false),
      roughnessMap: load('tile_a', false),
      normalScale: new Vector2(0.8, 0.8),
      color: '#a9a7a3',
      roughness: 0.85,
      metalness: 0,
      envMapIntensity: 0.5,
    });
    for (const t of [material.map!, material.normalMap!, material.roughnessMap!]) t.repeat.set((ROOM.W * 2) / 2.4, (ROOM.D * 2) / 2.4);
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform mat4 uMirrorMatrix;\nvarying vec4 vMirror;\nvarying vec2 vFloor;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 floorWorld = modelMatrix * vec4(position, 1.0);\nvMirror = uMirrorMatrix * floorWorld;\nvFloor = floorWorld.xz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uMirror;\nuniform float uMirrorOn;\nvarying vec4 vMirror;\nvarying vec2 vFloor;')
        .replace(
          '#include <opaque_fragment>',
          /* glsl */ `
          // Devor yaqinida yumshoq soya
          vec2 edge = vec2(${ROOM.W.toFixed(1)}, ${ROOM.D.toFixed(1)}) - abs(vFloor);
          outgoingLight *= 0.55 + 0.45 * smoothstep(0.0, 1.4, min(edge.x, edge.y));
          if (uMirrorOn > 0.5) {
            vec2 muv = vMirror.xy / vMirror.w + (normalize(normal) - normalize(vNormal)).xy * 0.05;
            float rough = clamp(roughnessFactor, 0.0, 1.0);
            vec3 mirror = textureLod(uMirror, muv, 1.0 + rough * 3.6).rgb;
            float facing = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);
            float fresnel = 0.09 + 0.62 * pow(1.0 - facing, 3.0);
            outgoingLight += mirror * fresnel * (1.0 - rough * 0.6);
          }
          #include <opaque_fragment>`,
        );
    };
    const mesh = new Mesh(new PlaneGeometry(ROOM.W * 2, ROOM.D * 2).rotateX(-Math.PI / 2), material);
    mesh.receiveShadow = true;

    if (resolution > 0) {
      const target = new WebGLRenderTarget(resolution, Math.round(resolution * 0.56), { generateMipmaps: true, minFilter: LinearMipmapLinearFilter, type: HalfFloatType, samples: 0 });
      uniforms.uMirror.value = target.texture;
      const cam = new PerspectiveCamera();
      const plane = new Plane();
      const clip = new Vector4();
      const q = new Vector4();
      const eye = new Vector3();
      const aim = new Vector3();
      let busy = false;
      mesh.onBeforeRender = (renderer: WebGLRenderer, scene: Scene, camera: Camera) => {
        if (busy || mirror.off) return;
        const main = camera as PerspectiveCamera;
        eye.setFromMatrixPosition(main.matrixWorld);
        if (eye.y < 0.02) return;
        // Kamera pol tekisligiga nisbatan ko'zgudagi joyiga qo'yiladi
        aim.set(0, 0, -1).applyMatrix4(new Matrix4().extractRotation(main.matrixWorld)).add(eye);
        cam.position.set(eye.x, -eye.y, eye.z);
        cam.up.set(0, 1, 0).applyMatrix4(new Matrix4().extractRotation(main.matrixWorld));
        cam.up.y *= -1;
        cam.lookAt(aim.x, -aim.y, aim.z);
        cam.far = main.far;
        cam.updateMatrixWorld();
        cam.projectionMatrix.copy(main.projectionMatrix);
        matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
        // Yaqin tekislik polga to'g'rilanadi: pol ostidagi narsa aksda chiqmaydi
        plane.setFromNormalAndCoplanarPoint(new Vector3(0, 1, 0), new Vector3(0, 0.001, 0)).applyMatrix4(cam.matrixWorldInverse);
        clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
        const p = cam.projectionMatrix;
        q.set((Math.sign(clip.x) + p.elements[8]) / p.elements[0], (Math.sign(clip.y) + p.elements[9]) / p.elements[5], -1, (1 + p.elements[10]) / p.elements[14]);
        clip.multiplyScalar(2 / clip.dot(q));
        p.elements[2] = clip.x;
        p.elements[6] = clip.y;
        p.elements[10] = clip.z + 1;
        p.elements[14] = clip.w;
        busy = true;
        mesh.visible = false;
        const keep = renderer.getRenderTarget();
        const auto = renderer.shadowMap.autoUpdate;
        renderer.shadowMap.autoUpdate = false;
        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(scene, cam);
        renderer.setRenderTarget(keep);
        renderer.shadowMap.autoUpdate = auto;
        mesh.visible = true;
        busy = false;
      };
      mesh.userData.dispose = () => target.dispose();
    }
    return mesh;
  }, [resolution]);

  useEffect(
    () => () => {
      (floor.userData.dispose as (() => void) | undefined)?.();
      floor.geometry.dispose();
      (floor.material as MeshStandardMaterial).dispose();
    },
    [floor],
  );
  return <primitive object={floor} />;
}
