import type { Group } from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const cache = new Map<string, Promise<Group | null>>();

async function load(url: string): Promise<Group | null> {
  const res = await fetch(url);
  // SPA rewrite mavjud bo'lmagan faylga HTML qaytarishi mumkin.
  if (!res.ok || res.headers.get('content-type')?.includes('text/html')) return null;
  const buffer = await res.arrayBuffer();
  if (buffer.byteLength < 12 || new DataView(buffer).getUint32(0, true) !== 0x46546c67) return null; // "glTF"
  const loader = new GLTFLoader();
  const draco = new DRACOLoader().setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  loader.setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.parseAsync(buffer, '/models/');
  draco.dispose();
  return gltf.scene;
}

/** Model bo'lmasa yoki buzuq bo'lsa null qaytadi — o'rniga vaqtinchalik model chiziladi. */
export function loadModel(file: string) {
  let task = cache.get(file);
  if (!task) {
    task = load(`/models/${file}`).catch((error) => {
      console.warn(`Model yuklanmadi: ${file}`, error);
      return null;
    });
    cache.set(file, task);
  }
  return task;
}
