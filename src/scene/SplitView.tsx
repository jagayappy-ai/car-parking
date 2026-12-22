import { useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { ACESFilmicToneMapping, type PerspectiveCamera } from 'three';
import { viewFollowers } from './views';

/** Ekranni ikkiga bo'lib, chapda 1-o'yinchi, o'ngda 2-o'yinchi kamerasidan chizadi. */
export function SplitView({ cameras }: { cameras: [PerspectiveCamera, PerspectiveCamera] }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => () => gl.setScissorTest(false), [gl]);

  // Ustuvorlik > 0: R3F o'zining avtomatik chizishini o'chiradi, chizishni shu yer boshqaradi.
  useFrame(({ gl, scene, size }) => {
    const { width, height } = size;
    const half = Math.floor(width / 2);
    gl.toneMapping = ACESFilmicToneMapping;
    gl.setScissorTest(true);
    cameras.forEach((cam, i) => {
      const x = i * half;
      const w = i ? width - half : half;
      gl.setViewport(x, 0, w, height);
      gl.setScissor(x, 0, w, height);
      cam.aspect = w / height;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      viewFollowers.forEach((follow) => follow(cam));
      gl.render(scene, cam);
    });
    gl.setScissorTest(false);
    gl.setViewport(0, 0, width, height);
  }, 1);

  return null;
}
