import { useEffect, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Group, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { useGame } from '../state/game';
import { telemetries } from '../game/telemetry';
import { heightAt } from '../world/terrain';
import type { VehicleSpec } from '../vehicles/specs';
import { cabinPoints } from '../model/cockpit';

/** Orqadan kuzatuvchi, kapot, erkin va pauzadagi aylanma kamera. */
export function CameraRig({ target, spec, player = 0, camera: own }: { target: RefObject<Group | null>; spec: VehicleSpec; player?: number; camera?: PerspectiveCamera }) {
  const telemetry = telemetries[player];
  const gl = useThree((s) => s.gl);
  const rig = useRef({
    yaw: 0.6,
    pitch: 0.22,
    zoom: 1,
    idle: 9,
    drag: false,
    heading: new Vector3(0, 0, -1),
    last: new Vector3(),
    ready: false,
  });
  const tmp = useRef({ pos: new Vector3(), fwd: new Vector3(), q: new Quaternion(), want: new Vector3(), look: new Vector3(), move: new Vector3() });

  useEffect(() => {
    const el = gl.domElement;
    const r = rig.current;
    const down = () => (r.drag = true);
    const up = () => (r.drag = false);
    const move = (e: PointerEvent) => {
      if (!r.drag) return;
      r.yaw -= e.movementX * 0.006;
      r.pitch = Math.max(0.02, Math.min(1.2, r.pitch + e.movementY * 0.004));
      r.idle = 0;
    };
    const wheel = (e: WheelEvent) => (r.zoom = Math.max(0.6, Math.min(2.5, r.zoom * (1 + Math.sign(e.deltaY) * 0.08))));
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointermove', move);
    el.addEventListener('wheel', wheel, { passive: true });
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointermove', move);
      el.removeEventListener('wheel', wheel);
    };
  }, [gl]);

  useFrame(({ camera: main }, rawDt) => {
    const camera = own ?? main;
    const group = target.current;
    if (!group) return;
    const dt = Math.min(rawDt, 0.05);
    const r = rig.current;
    const { pos, fwd, q, want, look, move } = tmp.current;
    const game = useGame.getState();
    const mode = player ? game.camera2 : game.camera;
    const paused = game.paused;
    group.getWorldPosition(pos);
    group.getWorldQuaternion(q);
    fwd.set(0, 0, -1).applyQuaternion(q);
    const cam = camera as PerspectiveCamera;
    const bike = spec.kind === 'bike';
    const speed = telemetry.speed;
    let fov = 56;

    if (paused || mode === 'free') {
      r.idle += dt;
      if (r.idle > 2.5) r.yaw += dt * (paused ? 0.28 : 0.12);
      const dist = (paused ? spec.length * 1.25 : spec.length * 1.9) * r.zoom + 0.8;
      want.set(Math.sin(r.yaw) * Math.cos(r.pitch), Math.sin(r.pitch), Math.cos(r.yaw) * Math.cos(r.pitch));
      want.multiplyScalar(dist).add(pos);
      want.y += 0.6;
      want.y = Math.max(want.y, heightAt(want.x, want.z) + 0.35);
      cam.position.copy(want);
      look.copy(pos).y += 0.65;
      fov = 46;
    } else if (mode === 'cockpit' && !bike) {
      want.set(...cabinPoints(spec).eye).applyQuaternion(q).add(pos);
      cam.position.copy(want);
      look.copy(want).addScaledVector(fwd, 10);
      fov = 74 + Math.min(10, speed * 0.04);
    } else if (mode === 'hood' || mode === 'cockpit') {
      want.set(0, bike ? 1.3 : spec.height * 0.88, bike ? -0.35 : -spec.length * 0.1).applyQuaternion(q).add(pos);
      cam.position.copy(want);
      look.copy(want).addScaledVector(fwd, 10).y -= 0.55;
      fov = 68 + Math.min(14, speed * 0.05);
    } else {
      // Drift paytida harakat yo'nalishiga qisman qaraydi.
      move.copy(pos).sub(r.last);
      move.y = 0;
      want.copy(fwd).setY(0).normalize();
      if (speed > 18 && move.lengthSq() > 1e-5 && move.normalize().dot(want) > 0) want.lerp(move, 0.45).normalize();
      r.heading.lerp(want, 1 - Math.exp(-dt * 5)).normalize();
      const dist = (bike ? 4.3 : spec.length * 1.3) + speed * 0.004;
      want.copy(pos).addScaledVector(r.heading, -dist);
      want.y += bike ? 1.7 : 1.55 + spec.height * 0.35;
      want.y = Math.max(want.y, heightAt(want.x, want.z) + 0.6);
      if (!r.ready || cam.position.distanceTo(want) > 30) cam.position.copy(want);
      else {
        // Tezlikda kamera mashinadan orqada qolib ketmasligi uchun avval birga siljiydi.
        cam.position.add(pos).sub(r.last);
        cam.position.lerp(want, 1 - Math.exp(-dt * 9));
      }
      look.copy(pos).addScaledVector(r.heading, 2.2).y += bike ? 0.9 : 0.85;
      fov = 56 + Math.min(17, speed * 0.062);
    }
    r.ready = true;
    r.last.copy(pos);
    if (!paused && telemetry.shake > 0.004) {
      const k = telemetry.shake * 0.22;
      cam.position.x += (Math.random() - 0.5) * k;
      cam.position.y += (Math.random() - 0.5) * k;
      cam.position.z += (Math.random() - 0.5) * k;
      telemetry.shake *= Math.exp(-dt * 6);
    }
    cam.lookAt(look);
    const near = mode === 'cockpit' && !paused && !bike ? 0.08 : 0.3;
    if (cam.near !== near) {
      cam.near = near;
      cam.updateProjectionMatrix();
    }
    if (Math.abs(cam.fov - fov) > 0.05) {
      cam.fov += (fov - cam.fov) * Math.min(1, dt * 5);
      cam.updateProjectionMatrix();
    }
  }, -10);

  return null;
}
