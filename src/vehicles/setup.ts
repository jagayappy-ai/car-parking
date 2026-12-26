/**
 * Tyuningdan fizikaga: mashina jadvali va sozlamalardan haqiqiy ishlaydigan qiymatlar chiqariladi.
 * O'yin fizikasi ham, garajdagi ko'rsatkichlar ham, klass ham aynan shu qiymatlardan hisoblanadi.
 */
import { TIRES, type Tuning, type VehicleSpec } from './specs';

export interface Setup {
  mass: number;
  power: number; // o.k.
  /** Moment ko'paytuvchisi */
  torque: number;
  redline: number;
  /** To'liq uzatma nisbatlari (bosh uzatma bilan) */
  gears: number[];
  reverse: number;
  shiftTime: number;
  topSpeed: number;
  cdA: number;
  downforce: number;
  /** Moment ulushi old o'qda 0..1 */
  split: number;
  gripF: number;
  gripR: number;
  brakeG: number;
  bias: number;
  handbrake: number;
  steerSens: number;
  lock: number; // rad
  springHz: number;
  damping: number;
  diff: number;
  assist: number;
  track: number;
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/** Kuzov to'plami va qanotning havo bosimi/qarshiligi */
const AERO = {
  spoiler: { stock: [0, 0], none: [-0.05, -0.005], lip: [0.06, 0.004], duck: [0.12, 0.01], gt: [0.5, 0.045], swan: [0.62, 0.045], big: [0.8, 0.07] },
  front: { stock: [0, 0], a: [0.06, 0.002], b: [0.14, 0.008], c: [0.32, 0.018] },
  rear: { stock: [0, 0], a: [0.02, 0], b: [0.04, 0.003], c: [0.08, 0.006] },
  sills: { stock: [0, 0], a: [0.02, 0], b: [0.04, 0], c: [0.08, 0.002] },
  hood: { stock: [0, 0], a: [0.03, 0], b: [0.01, 0.006], c: [0.03, 0] },
  diffuser: { stock: [0, 0], a: [0.05, 0], b: [0.12, 0], c: [0.26, 0.006] },
} as const;

export function torqueAt(curve: VehicleSpec['torque'], rpm: number) {
  if (rpm <= curve[0][0]) return curve[0][1];
  for (let i = 1; i < curve.length; i++) {
    const [r1, t1] = curve[i];
    if (rpm <= r1) {
      const [r0, t0] = curve[i - 1];
      return t0 + ((t1 - t0) * (rpm - r0)) / (r1 - r0);
    }
  }
  return curve[curve.length - 1][1];
}

const RAD = 60 / (2 * Math.PI);
const AIR = 0.6; // 0.5 * havo zichligi

export function setupOf(spec: VehicleSpec, tune: Tuning): Setup {
  const tire = TIRES[tune.tires];
  let downforce = spec.downforce;
  let cdA = spec.cdA;
  if (spec.kind === 'car') {
    for (const [d, c] of [AERO.spoiler[tune.spoiler], AERO.front[tune.front], AERO.rear[tune.rear], AERO.sills[tune.sills], AERO.hood[tune.hood], AERO.diffuser[tune.diffuser]]) {
      downforce += d;
      cdA += c;
    }
  }
  const mass = spec.mass * (tune.hood === 'c' ? 0.992 : 1);
  const topSpeed = tune.topSpeed;
  const v = topSpeed / 3.6;

  // Uzatmalar: "tezlanish" past uzatmalarni qisqartiradi, eng yuqorisi tanlangan maksimal tezlikka yetadi
  const n = spec.gears.length;
  const final = spec.final * tune.gearing;
  const gears = spec.gears.map((g, i) => g * final * (1 + (tune.accel - 1) * (1 - i / Math.max(1, n - 1))));
  const reach = (spec.redline * 0.985) / (v / spec.wheelRadius) / RAD;
  if (gears[n - 1] > reach) {
    const k = reach / gears[n - 1];
    // Yuqori uzatmalar silliq cho'ziladi, birinchisi o'z holicha
    for (let i = 0; i < n; i++) gears[i] *= 1 + (k - 1) * (i / Math.max(1, n - 1)) ** 1.5;
  }

  // Quvvat yetmasa havo qarshiligi kamaytiriladi: slayderda tanlangan tezlikka mashina haqiqatan yetsin
  const watts = spec.power * tune.power * 735.5 * 0.86;
  const drag = (watts - mass * 9.81 * 0.013 * v) / (AIR * v ** 3);
  if (drag > 0 && drag < cdA) cdA = Math.max(drag * 0.97, cdA * 0.3);

  const width = 1 + tune.rimWidth / 420;
  const camber = -tune.camber;
  const lean = 1 + 0.02 * Math.min(camber, 3.5) - 0.014 * Math.max(0, camber - 3.5);
  return {
    mass,
    power: spec.power * tune.power,
    torque: tune.power,
    redline: spec.redline,
    gears,
    reverse: spec.reverse * final,
    shiftTime: spec.shiftTime,
    topSpeed,
    cdA,
    downforce: Math.max(0, downforce),
    split: tune.drive === 'FWD' ? 1 : tune.drive === 'AWD' ? 0.35 : 0,
    gripF: spec.grip * tire.front * tune.gripF * width * lean,
    // Orqa shinalar biroz kengroq: tezlikda barqarorlik beradi
    gripR: spec.grip * tire.rear * 1.08 * tune.gripR * width * (1 + (lean - 1) * 0.6),
    brakeG: 1.06 * tune.brakeForce,
    bias: tune.brakeBias,
    handbrake: tune.handbrake,
    steerSens: tune.steerSens,
    lock: (tune.steerAngle * Math.PI) / 180,
    springHz: spec.springHz * Math.sqrt(clamp(tune.stiffness, 0.4, 2.4)),
    damping: tune.damping,
    diff: clamp(tune.diff, 0, 1),
    assist: tune.assist,
    track: spec.track + (spec.kind === 'car' ? ARCH_TRACK[tune.arches] : 0),
  };
}

/** Keng arkada g'ildiraklar tashqariga chiqadi: izi kengayadi (metr) */
export const ARCH_TRACK = { stock: 0, a: 0.05, b: 0.08, c: 0.1 } as const;

/** G'ildirakdagi kuch (N): to'liq gaz, v — m/s */
function driveForce(spec: VehicleSpec, s: Setup, v: number) {
  let best = 0;
  for (const g of s.gears) {
    const rpm = Math.max((v / spec.wheelRadius) * RAD * g, s.redline * 0.42);
    if (rpm > s.redline) continue;
    const f = (torqueAt(spec.torque, rpm) * s.torque * g * 0.88) / spec.wheelRadius / (1.02 + 0.0006 * g * g);
    if (f > best) best = f;
  }
  return best;
}

/** 0 dan `to` km/soatgacha vaqt (soniya): moment, uzatmalar, ushlash va havo qarshiligi bilan. */
export function sprint(spec: VehicleSpec, s: Setup, to = 100) {
  const goal = to / 3.6;
  if (goal > s.topSpeed / 3.6) return Infinity;
  let v = 0;
  let t = 0;
  const dt = 0.02;
  const wb = spec.wheelbase;
  let a = 0;
  let gear = 0;
  let pause = 0;
  while (v < goal && t < 60) {
    // Tezlanganda og'irlik orqaga o'tadi: qaysi o'q tortsa shu tutadi
    const shift = (spec.comHeight * a) / (9.81 * wb);
    const front = clamp(spec.frontWeight - shift, 0.05, 0.95);
    const load = s.mass * 9.81 + s.downforce * v * v;
    const cap = s.split === 1 ? s.gripF * front : s.split === 0 ? s.gripR * (1 - front) : s.gripF * front + s.gripR * (1 - front);
    const next = s.gears.findIndex((g) => (v / spec.wheelRadius) * RAD * g < s.redline * 0.95);
    if (next > gear) {
      gear = next;
      pause = s.shiftTime;
    }
    pause -= dt;
    const f = Math.min(driveForce(spec, s, v) * (pause > 0 ? 0.2 : 1), cap * load * 1.04) - AIR * s.cdA * v * v - s.mass * 0.13;
    a = f / s.mass;
    if (a < 0.02) return Infinity;
    v += a * dt;
    t += dt;
  }
  return v >= goal ? t : Infinity;
}

export type ClassId = 'C' | 'B' | 'A' | 'S';

export interface Stats {
  /** 0..1 */
  speed: number;
  handling: number;
  accel: number;
  brake: number;
  drift: number;
  zeroTo100: number;
  /** yon tutish, g */
  lateral: number;
  brakeG: number;
  power: number;
  rank: number;
  cls: ClassId;
}

/** Garajdagi ko'rsatkichlar: hammasi haqiqiy sozlamadan. */
export function statsOf(spec: VehicleSpec, tune: Tuning): Stats {
  const s = setupOf(spec, tune);
  const zeroTo100 = sprint(spec, s);
  const v = 120 / 3.6;
  const aero = (s.downforce * v * v) / (s.mass * 9.81);
  const lateral = Math.min(s.gripF, s.gripR) * (1 + aero) * 0.96;
  // Tormoz kuchi va shina ushlashi birgalikda belgilaydi (simulyatsiyadagi 100-0 vaqtiga mos)
  const tyre = (s.gripF + s.gripR) / 2;
  const brakeG = (1.28 * s.brakeG * tyre) / Math.hypot(s.brakeG, tyre);
  const speed = clamp((s.topSpeed - 110) / 240, 0.04, 1);
  const accel = clamp(1.16 - Math.log2(zeroTo100 / 2.2) * 0.4, 0.05, 1);
  const agility = clamp(1.25 - s.mass / 4200 - (spec.wheelbase - 2.5) * 0.12 + (tune.steerSens - 1) * 0.12, 0.5, 1.15);
  const handling = clamp((lateral - 0.62) * agility * 1.05, 0.05, 1);
  const brake = clamp((brakeG - 0.45) / 0.95, 0.05, 1);
  const punch = clamp(s.power / s.mass / 0.34, 0.15, 1);
  const layout = tune.drive === 'RWD' ? 1 : tune.drive === 'AWD' ? 0.55 : 0.2;
  const loose = clamp(1 + (s.gripF / s.gripR - 0.92) * 0.9, 0.7, 1.25);
  const angle = clamp(0.72 + (tune.steerAngle - 34) / 70, 0.6, 1.15);
  const drift = spec.kind === 'bike' ? 0.08 : clamp(layout * (0.3 + 0.7 * punch) * loose * angle * (0.8 + 0.26 * s.diff + 0.1 * tune.assist), 0.04, 1);
  const rank = speed * 0.26 + accel * 0.36 + handling * 0.26 + brake * 0.12;
  const cls: ClassId = rank >= 0.76 ? 'S' : rank >= 0.58 ? 'A' : rank >= 0.36 ? 'B' : 'C';
  return { speed, handling, accel, brake, drift, zeroTo100, lateral, brakeG, power: Math.round(s.power), rank, cls };
}
