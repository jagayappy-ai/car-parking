/** Salon: rul (telefon bilan birga aylanadi), asboblar paneli va torpedo. Oldi -Z. */
import { BoxGeometry, CanvasTexture, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, TorusGeometry } from 'three';
import type { VehicleSpec } from '../vehicles/specs';
import { mat } from './parts';

export interface CabinPoints {
  eye: [number, number, number];
  wheel: [number, number, number];
}

/** Haydovchi ko'zi va rul markazi (chap tomonda o'tirgan haydovchi). */
export function cabinPoints(spec: VehicleSpec): CabinPoints {
  if (spec.cab) return spec.cab;
  const half = spec.width / 2;
  const sup = spec.style === 'super';
  const wz = -spec.wheelbase / 2 + (sup ? 0.74 : 0.84);
  return { eye: [-half * 0.4, spec.height * (sup ? 0.82 : 0.84), wz + 0.62], wheel: [-half * 0.4, spec.height * (sup ? 0.6 : 0.64), wz] };
}

export interface CockpitFrame {
  speed: number;
  rpm: number;
  redline: number;
  gear: string;
  steer: number;
}

export interface Cockpit {
  group: Group;
  update: (f: CockpitFrame, gauges: boolean) => void;
  /** GLB modellarda qo'shimcha rul faqat salon kamerasida ko'rinadi. */
  setInside: (on: boolean) => void;
  eye: [number, number, number];
}

const leather = new MeshStandardMaterial({ color: '#16171a', roughness: 0.62, metalness: 0.05 });

function dial(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, value: number, max: number, step: number, label: string) {
  ctx.strokeStyle = '#3a3d42';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#b8b6b0';
  ctx.strokeStyle = '#b8b6b0';
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 2;
  for (let v = 0; v <= max; v += step) {
    const a = ((-225 + (v / max) * 270) * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86);
    ctx.lineTo(cx + Math.cos(a) * r * 0.97, cy + Math.sin(a) * r * 0.97);
    ctx.stroke();
    ctx.fillText(String(label === 'x1000' ? v / 1000 : v), cx + Math.cos(a) * r * 0.66, cy + Math.sin(a) * r * 0.66 + 4);
  }
  const a = ((-225 + Math.min(1, value / max) * 270) * Math.PI) / 180;
  ctx.strokeStyle = '#d0583d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(a) * 6, cy - Math.sin(a) * 6);
  ctx.lineTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9);
  ctx.stroke();
  ctx.fillStyle = '#777b82';
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
}

export function buildCockpit(spec: VehicleSpec, procedural: boolean, dash_ = true): Cockpit | null {
  if (spec.kind === 'bike') return null;
  const { eye, wheel: at } = cabinPoints(spec);
  const group = new Group();

  // Asboblar paneli (canvas)
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const cluster = new Mesh(new PlaneGeometry(0.3, 0.12), new MeshBasicMaterial({ map: texture, toneMapped: false }));

  const mount = new Group();
  mount.position.set(...at);
  mount.rotation.x = -0.42;
  group.add(mount);
  cluster.position.set(0, 0.015, -0.1);
  mount.add(cluster);

  const rotor = new Group();
  mount.add(rotor);
  const rim = new Mesh(new TorusGeometry(0.18, 0.0165, 12, 40), leather);
  rotor.add(rim);
  for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
    const spoke = new Mesh(new BoxGeometry(0.17, 0.024, 0.014), leather);
    spoke.position.set(Math.cos(a - Math.PI / 2) * 0.09, Math.sin(a - Math.PI / 2) * 0.09, 0);
    spoke.rotation.z = a - Math.PI / 2;
    rotor.add(spoke);
  }
  const hub = new Mesh(new CylinderGeometry(0.05, 0.055, 0.035, 24).rotateX(Math.PI / 2), leather);
  rotor.add(hub);
  rotor.add(new Mesh(new CylinderGeometry(0.02, 0.02, 0.004, 16).rotateX(Math.PI / 2), mat.chrome).translateZ(0.019));
  const column = new Mesh(new CylinderGeometry(0.035, 0.045, 0.3, 16).rotateX(Math.PI / 2), leather);
  column.position.z = -0.17;
  mount.add(column);

  if (procedural && dash_) {
    // Torpedo: old oyna ostida butun kenglik bo'ylab
    const half = spec.width / 2;
    const top = at[1] + 0.02;
    const dash = new Mesh(new BoxGeometry(spec.width * 0.84, 0.2, 0.52), mat.trim);
    dash.position.set(0, top - 0.1, at[2] - 0.42);
    dash.castShadow = false;
    group.add(dash);
    const console_ = new Mesh(new BoxGeometry(0.2, 0.3, 0.6), mat.trim);
    console_.position.set(0, at[1] - 0.2, at[2] + 0.15);
    group.add(console_);
    const hood = new Mesh(new BoxGeometry(half * 0.78, 0.1, 0.22), mat.trim);
    hood.position.set(-half * 0.4, top + 0.02, at[2] - 0.3);
    group.add(hood);
  }

  let frames = 0;
  const update: Cockpit['update'] = (f, gauges) => {
    rotor.rotation.z = -f.steer * 1.5;
    if (!gauges || ++frames % 3) return;
    ctx.fillStyle = '#0c0d0f';
    ctx.fillRect(0, 0, 320, 128);
    dial(ctx, 82, 64, 56, f.speed, spec.topSpeed > 280 ? 340 : 280, spec.topSpeed > 280 ? 40 : 40, 'kmh');
    dial(ctx, 238, 64, 56, f.rpm, Math.ceil(f.redline / 1000 + 1) * 1000, 1000, 'x1000');
    ctx.fillStyle = '#e6e4df';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.gear, 160, 58);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = '#8a8d91';
    ctx.fillText(`${Math.round(f.speed)} km/h`, 160, 82);
    texture.needsUpdate = true;
  };

  group.visible = procedural;
  rotor.visible = procedural;
  column.visible = procedural;
  return {
    group,
    update,
    eye,
    setInside(on) {
      if (!procedural) group.visible = on && false;
    },
  };
}
