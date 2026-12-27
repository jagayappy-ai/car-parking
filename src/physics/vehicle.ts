import { Quaternion, Vector3 } from 'three';
import type { Ray, RigidBody, World } from '@dimforge/rapier3d-compat';
import { TIRES, type Tuning, type VehicleSpec } from '../vehicles/specs';
import { setupOf, torqueAt, type Setup } from '../vehicles/setup';
import { weather } from '../world/weather';

/**
 * Raycast osmali, o'z shinasi modeli bilan transport fizikasi.
 * Lokal o'qlar: oldinga -Z, o'ngga +X, yuqoriga +Y. Kuzov markazi (origin) yer sathida.
 */

export interface DriveInput {
  steer: number; // -1..1, musbat = o'ngga
  throttle: number; // 0..1
  brake: number; // 0..1
  hand: boolean;
}

export type SurfaceFn = (x: number, z: number) => { grip: number; asphalt: boolean };

export interface Wheel {
  local: Vector3; // osma biriktirilgan nuqta
  front: boolean;
  left: boolean;
  drive: number; // motor kuchidagi ulush
  k: number;
  load: number;
  compression: number;
  grounded: boolean;
  asphalt: boolean;
  contact: Vector3;
  normal: Vector3;
  spin: number;
  omega: number;
  slip: number; // 0..1, tutun va izlar uchun
  steer: number;
  /** Hisob-kitob oraliq qiymatlari (bir kadr ichida) */
  fMax: number;
  fDrive: number;
  driveF: number;
  wantF: number;
  vLong: number;
  vLat: number;
  grip: number;
  wf: Vector3;
  wr: Vector3;
}

export const GRAVITY = 9.81;
const WORLD_UP = new Vector3(0, 1, 0);
const EXCLUDE = 4 | 8; // dinamik jismlar va sensorlar
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const approach = (v: number, target: number, step: number) => v + clamp(target - v, -step, step);

export class VehiclePhysics {
  readonly spec: VehicleSpec;
  readonly tune: Tuning;
  /** Tyuningdan hisoblangan haqiqiy qiymatlar */
  readonly s: Setup;
  readonly wheels: Wheel[] = [];
  readonly rest = 0.26;
  readonly sag: number;
  readonly ride: number;
  readonly hz: number;
  readonly com: Vector3;
  readonly inertia: Vector3;

  gear = 1;
  rpm: number;
  throttle = 0; // haqiqatda qo'llanayotgan gaz (ovoz uchun)
  braking = false;
  speed = 0; // km/soat
  forwardSpeed = 0; // m/s
  slipAngle = 0;
  drifting = false;
  screech = 0;
  grounded = 0;
  lean = 0; // faqat mototsikl
  boost = 0;
  absActive = false;
  private prevSpeed = 0;
  private accLong = 0;
  private accLat = 0;
  protected shiftTimer = 0;
  protected steerAngle = 0;

  protected q = new Quaternion();
  protected pos = new Vector3();
  protected up = new Vector3();
  protected fwd = new Vector3();
  protected right = new Vector3();
  protected vel = new Vector3();
  protected ang = new Vector3();
  protected comW = new Vector3();
  protected a = new Vector3();
  private b = new Vector3();
  private c = new Vector3();
  private wf = new Vector3();

  constructor(spec: VehicleSpec & { raise?: number }, tune: Tuning) {
    this.spec = spec;
    this.tune = tune;
    this.rpm = spec.idle;
    const s = (this.s = setupOf(spec, tune));
    // Katta shina kuzovni ko'taradi
    this.ride = tune.rideHeight / 100 + (spec.raise ?? 0);
    this.hz = s.springHz;
    const omega = 2 * Math.PI * this.hz;
    this.sag = GRAVITY / (omega * omega);

    const { width, height, length, wheelbase } = spec;
    const mass = s.mass;
    const bike = spec.kind === 'bike';
    const axleF = spec.axleZ ?? -wheelbase / 2;
    this.com = new Vector3(0, spec.comHeight, axleF + wheelbase * (1 - spec.frontWeight));
    this.inertia = bike
      ? new Vector3(90, 110, 40)
      : new Vector3(
          (mass / 12) * (height * height + length * length),
          (mass / 12) * (width * width + length * length) * 0.95,
          (mass / 12) * (width * width + height * height) * 1.2,
        );

    const y = spec.wheelRadius + this.rest - this.sag - this.ride;
    const sides = bike ? [0] : [-1, 1];
    for (const front of [true, false]) {
      for (const side of sides) {
        const axleShare = front ? spec.frontWeight : 1 - spec.frontWeight;
        const wheelMass = (mass * axleShare) / sides.length;
        const driveShare = front ? s.split : 1 - s.split;
        this.wheels.push({
          local: new Vector3((side * s.track) / 2, y, front ? axleF : axleF + wheelbase),
          front,
          left: side < 0,
          drive: driveShare / sides.length,
          k: wheelMass * omega * omega,
          load: 0,
          compression: this.sag,
          grounded: false,
          asphalt: true,
          contact: new Vector3(),
          normal: new Vector3(0, 1, 0),
          spin: 0,
          omega: 0,
          slip: 0,
          steer: 0,
          fMax: 0,
          fDrive: 0,
          driveF: 0,
          wantF: 0,
          vLong: 0,
          vLat: 0,
          grip: 1,
          wf: new Vector3(),
          wr: new Vector3(),
        });
      }
    }
  }

  shift(dir: number) {
    if (this.tune.gearbox !== 'manual' || dir === 0) return;
    const next = clamp(this.gear + Math.sign(dir), -1, this.spec.gears.length);
    // Motorni haddan tashqari aylantirib yuboradigan pastga o'tishga ruxsat yo'q.
    if (next > 0 && this.roadRpm(next) > this.redline * 1.05) return;
    if (next !== this.gear) {
      this.gear = next;
      this.shiftTimer = this.spec.shiftTime;
    }
  }

  /** R / N / D tugmalari. Harakat yo'nalishiga teskari uzatma qo'shilmaydi. */
  select(position: 'R' | 'N' | 'D') {
    const v = this.forwardSpeed;
    if ((position === 'R' && v > 2) || (position === 'D' && v < -2)) return;
    const next = position === 'R' ? -1 : position === 'N' ? 0 : Math.max(1, this.gear);
    if (next !== this.gear) {
      this.gear = next;
      this.shiftTimer = this.spec.shiftTime;
    }
  }

  get gearLabel() {
    if (this.gear < 0) return 'R';
    if (this.gear === 0) return 'N';
    return String(this.gear);
  }

  get redline() {
    return this.s.redline;
  }

  private ratio(gear: number) {
    if (gear === 0) return 0;
    return gear < 0 ? this.s.reverse : this.s.gears[gear - 1];
  }

  private roadRpm(gear: number) {
    return (Math.abs(this.forwardSpeed) / this.spec.wheelRadius) * (60 / (2 * Math.PI)) * this.ratio(gear);
  }

  /** Pedallarni uzatmaga moslaydi va g'ildiraklarga boradigan kuchni (N) qaytaradi. */
  private powertrain(dt: number, input: DriveInput) {
    const { spec, tune } = this;
    const v = this.forwardSpeed;
    const auto = tune.gearbox === 'auto';
    const gas = input.throttle;
    const brake = input.brake;

    if (auto) {
      if (this.gear > 0 && this.shiftTimer <= 0 && this.grounded > 0) {
        const rpm = this.roadRpm(this.gear);
        if (rpm > this.redline * 0.93 && this.gear < spec.gears.length) {
          this.gear++;
          this.shiftTimer = spec.shiftTime;
        } else if (this.gear > 1 && this.roadRpm(this.gear - 1) < this.redline * (gas > 0.5 ? 0.7 : 0.48)) {
          this.gear--;
          this.shiftTimer = spec.shiftTime;
        }
      }
    }
    this.shiftTimer -= dt;

    const redline = this.redline;
    const road = this.roadRpm(this.gear);
    let target = road;
    if (this.gear === 0) target = spec.idle + gas * (redline - spec.idle);
    else {
      const launch = redline * 0.48;
      if (road < launch) target = Math.max(road, spec.idle + gas * (launch - spec.idle));
      if (this.wheels.some((w) => w.drive > 0 && w.slip > 0.7 && w.grounded) && gas > 0.5) {
        target = Math.min(redline * 0.97, target + (redline - target) * 0.5);
      }
    }
    this.rpm = clamp(this.rpm + (target - this.rpm) * Math.min(1, dt * 14), spec.idle, redline + 50);
    const wanted = spec.turbo ? clamp((this.rpm - 2300) / 2400, 0, 1) * gas : 0;
    this.boost += (wanted - this.boost) * Math.min(1, dt * (wanted > this.boost ? 3.2 : 4));
    this.throttle = gas;
    this.braking = brake > 0.1;

    let force = 0;
    if (this.gear !== 0) {
      const dir = this.gear < 0 ? -1 : 1;
      const torque = torqueAt(spec.torque, this.rpm) * this.s.torque;
      // Aylanuvchi qismlar inersiyasi past uzatmalarda tezlanishni kamaytiradi.
      const inertiaLoss = 1.02 + 0.0006 * this.ratio(this.gear) ** 2;
      force = ((torque * this.ratio(this.gear) * 0.88) / spec.wheelRadius / inertiaLoss) * gas * dir;
      // Mototsiklning old g'ildiragi ko'tarilib ketmasin.
      if (spec.kind === 'bike') force = clamp(force, -this.s.mass * 9.3, this.s.mass * 9.3);
      const limit = this.gear < 0 ? 40 : this.s.topSpeed;
      force *= clamp((limit - Math.abs(v) * 3.6) / 3, 0, 1);
      if (road > redline) force = 0;
      if (this.shiftTimer > 0) force *= 0.2;
      // Motor bilan tormozlash
      if (gas < 0.05 && Math.abs(v) > 1.5) {
        force = -Math.sign(v) * ((0.07 * spec.torque[3][1] * this.ratio(this.gear)) / spec.wheelRadius) * (this.rpm / redline);
      }
    }
    return { force, brake };
  }

  protected readBody(body: RigidBody) {
    const t = body.translation();
    const r = body.rotation();
    const v = body.linvel();
    const w = body.angvel();
    const c = body.worldCom();
    this.pos.set(t.x, t.y, t.z);
    this.q.set(r.x, r.y, r.z, r.w);
    this.up.set(0, 1, 0).applyQuaternion(this.q);
    this.fwd.set(0, 0, -1).applyQuaternion(this.q);
    this.right.set(1, 0, 0).applyQuaternion(this.q);
    this.vel.set(v.x, v.y, v.z);
    this.ang.set(w.x, w.y, w.z);
    this.comW.set(c.x, c.y, c.z);
    this.forwardSpeed = this.vel.dot(this.fwd);
    const side = this.vel.dot(this.right);
    this.speed = Math.hypot(this.vel.x, this.vel.z) * 3.6;
    this.slipAngle = this.forwardSpeed > 2.5 ? Math.atan2(side, this.forwardSpeed) : 0;
  }

  /** Rulni hisoblaydi (radian, musbat = o'ngga). */
  protected steering(dt: number, input: DriveInput) {
    const v = Math.max(3, this.forwardSpeed);
    const tire = TIRES[this.tune.tires];
    // Tezlik oshgani sari to'liq rul tutish chegarasidan ko'p oshib ketmaydigan burchakka qisqaradi.
    const lock = this.s.lock;
    const limit = Math.min(lock, Math.atan((this.spec.wheelbase * 11 * this.s.gripF) / (v * v)) + tire.peak);
    let target = clamp(input.steer * this.s.steerSens, -1, 1) * limit;
    const beta = this.slipAngle;
    // Yordamchi kontr-rul: faqat oddiy burilishdagidan katta sirpanishda, silliq qo'shiladi.
    target += Math.sign(beta) * clamp(Math.abs(beta) - 0.1, 0, 0.65) * 1.15 * Math.min(1.1, this.help);
    target = clamp(target, -lock - 0.1, lock + 0.1);
    this.steerAngle = approach(this.steerAngle, target, dt * 3.6 * clamp(this.s.steerSens, 0.6, 1.6));
    return this.steerAngle;
  }

  /** Drift yordami: 0 — yordam yo'q, 1 — odatdagi, 1.6 — kuchli */
  protected get help() {
    return this.s.assist / 0.6;
  }

  step(dt: number, world: World, body: RigidBody, ray: Ray, input: DriveInput, surface: SurfaceFn) {
    this.readBody(body);
    const { spec, tune, s: set } = this;
    const tire = TIRES[tune.tires];
    const { force: engineForce, brake } = this.powertrain(dt, input);
    const steer = this.steering(dt, input);
    const perAxle = this.wheels.length / 2;
    const bike = spec.kind === 'bike';

    // 1) Osma
    this.grounded = 0;
    for (const w of this.wheels) {
      const hard = this.a.copy(w.local).applyQuaternion(this.q).add(this.pos);
      ray.origin = { x: hard.x, y: hard.y, z: hard.z };
      ray.dir = { x: -this.up.x, y: -this.up.y, z: -this.up.z };
      const reach = this.rest + spec.wheelRadius;
      const hit = world.castRayAndGetNormal(ray, reach, true, EXCLUDE, undefined, undefined, body);
      if (hit) {
        const toi = hit.timeOfImpact;
        w.grounded = true;
        w.compression = clamp(reach - toi, 0, this.rest);
        w.contact.copy(hard).addScaledVector(this.up, -toi);
        w.normal.set(hit.normal.x, hit.normal.y, hit.normal.z);
        if (w.normal.dot(this.up) < 0) w.normal.copy(this.up);
        this.grounded++;
      } else {
        w.grounded = false;
        w.compression = 0;
      }
    }

    for (const w of this.wheels) {
      if (!w.grounded) {
        w.load = 0;
        continue;
      }
      const r = this.b.copy(w.contact).sub(this.comW);
      const pointVel = this.c.copy(this.ang).cross(r).add(this.vel);
      const vn = pointVel.dot(w.normal);
      const wheelMass = w.k / (2 * Math.PI * this.hz) ** 2;
      const critical = 2 * Math.sqrt(w.k * wheelMass);
      let f = w.k * w.compression - (vn < 0 ? 0.55 : 0.75) * set.damping * critical * vn;
      if (perAxle === 2) {
        const other = this.wheels.find((o) => o.front === w.front && o !== w)!;
        if (other.grounded) f += (w.compression - other.compression) * w.k * 0.6; // stabilizator
      }
      if (w.compression > 0.19) f += (w.compression - 0.19) * w.k * 4; // cheklagich
      w.load = clamp(f, 0, wheelMass * GRAVITY * 5);
      this.impulse(body, this.a.copy(w.normal).multiplyScalar(w.load * dt), w.contact);
    }

    // 2) Shinalar — Pacejka uslubidagi yon kuch, og'irlik ko'chishi, ho'l yo'l
    const wet = weather.wet;
    const hT = spec.comHeight;
    const accLong = (this.forwardSpeed - this.prevSpeed) / Math.max(dt, 1e-3);
    this.prevSpeed = this.forwardSpeed;
    this.accLong += (clamp(accLong, -25, 25) - this.accLong) * Math.min(1, dt * 7);
    this.accLat += (clamp(this.ang.dot(this.up) * this.forwardSpeed, -25, 25) - this.accLat) * Math.min(1, dt * 7);
    const m = set.mass * GRAVITY;
    const transferLong = clamp((set.mass * this.accLong * hT) / spec.wheelbase, -m * 0.3, m * 0.3) * 0.5;
    const transferLat = bike ? 0 : clamp((set.mass * this.accLat * hT) / set.track, -m * 0.4, m * 0.4) * 0.5;
    const nominal = m / this.wheels.length;
    const brakeTotal = brake * m * set.brakeG;
    const parked = input.throttle < 0.05 && input.brake < 0.05 && this.speed < 2;
    const peak = tire.peak * (1 + 0.28 * wet);
    const C = 2 - (2 / Math.PI) * Math.asin(clamp(tire.slide, 0.5, 0.99));
    const B = 1.98 / peak;
    const E = -0.4;
    this.screech = 0;
    this.absActive = false;

    // 2a) Har g'ildirak uchun tutish chegarasi va tezliklar
    this.wheels.forEach((w) => {
      w.steer = w.front ? steer : 0;
      w.fMax = w.fDrive = w.driveF = w.wantF = 0;
      if (!w.grounded) {
        w.slip = 0;
        w.omega *= 0.98;
        if (w.drive > 0 && this.throttle > 0.1) w.omega = (this.rpm / Math.max(1, this.ratio(this.gear))) * 0.105;
        w.spin += w.omega * dt;
        return;
      }
      const surf = surface(w.contact.x, w.contact.z);
      w.asphalt = surf.asphalt;
      const camber = Math.abs(tune.camber) * (w.front ? 1 : 0.6);
      const surfGrip = surf.grip * (surf.asphalt ? 1 - tire.wet * wet : (1 - 0.22 * wet) * tire.dirt);
      w.grip = surfGrip * (w.front ? set.gripF : set.gripR);
      let load = clamp(w.load + (w.front ? -transferLong : transferLong) / perAxle + (w.left ? -1 : 1) * transferLat * (w.front ? spec.frontWeight : 1 - spec.frontWeight), w.load * 0.15, w.load * 2.4);
      load = Math.min(load, m);
      // Mototsiklda gaz berilganda og'irlik orqa g'ildirakka o'tadi.
      if (bike && !w.front) load = Math.max(load, m * 0.8 * this.throttle);
      // Yuklama sezgirligi: ko'p yuklangan shina nisbatan kamroq tutadi.
      w.fMax = w.grip * load * clamp(1 - 0.07 * (load / nominal - 1), 0.85, 1.1);
      w.fDrive = w.fMax * 1.12 * (1 - 0.018 * camber); // bo'ylama tutish yon tutishdan biroz yuqori, qiyalik uni kamaytiradi

      this.wf.copy(this.fwd).applyAxisAngle(this.up, -w.steer);
      this.wf.addScaledVector(w.normal, -this.wf.dot(w.normal)).normalize();
      w.wf.copy(this.wf);
      w.wr.crossVectors(this.wf, w.normal);
      const r = this.b.copy(w.contact).sub(this.comW);
      const pointVel = this.c.copy(this.ang).cross(r).add(this.vel);
      w.vLong = pointVel.dot(this.wf);
      w.vLat = pointVel.dot(w.wr);
    });

    // 2b) Differensial: harakatlantiruvchi kuchni juft g'ildirak orasida taqsimlaydi
    for (let k = 0; k < this.wheels.length; k += bike ? 1 : 2) {
      const a = this.wheels[k];
      const b2 = bike ? undefined : this.wheels[k + 1];
      if (a.drive <= 0) continue;
      if (!b2) {
        a.wantF = a.driveF = engineForce * a.drive;
        continue;
      }
      // To'liq yuritma: sirpanish boshlangach (yoki qo'l tormozida) kuch orqa o'qqa o'tadi, old g'ildiraklar rulga qoladi
      const slide = set.split > 0 && set.split < 1 ? clamp((Math.abs(this.slipAngle) - 0.06) / 0.14 + (input.hand ? 1 : 0), 0, 1) * clamp(set.assist / 0.6, 0, 1) : 0;
      const share = a.front ? 1 - 0.88 * slide : 1 + (0.88 * slide * set.split) / (1 - set.split);
      const T = engineForce * (a.drive + b2.drive) * share;
      const sign = Math.sign(T) || 1;
      const half = Math.abs(T) / 2;
      const capA = a.grounded ? a.fDrive * 0.93 : 0;
      const capB = b2.grounded ? b2.fDrive * 0.93 : 0;
      // Ochiq differensial kuchsiz g'ildirak qadar tortadi, qulflangani qolganini kuchlisiga beradi
      const weakA = capA <= capB;
      const tw = Math.min(half, weakA ? capA : capB);
      const ts = tw + (Math.min(half * 2 - tw, weakA ? capB : capA) - tw) * set.diff;
      const ta = weakA ? tw : ts;
      const tb = weakA ? ts : tw;
      a.wantF = half * sign;
      b2.wantF = half * sign;
      a.driveF = ta * sign;
      b2.driveF = tb * sign;
    }

    // 2c) Kuchlarni qo'llash
    const biasF = clamp(tune.brakeBias, 0.3, 0.85);
    this.wheels.forEach((w) => {
      if (!w.grounded) return;
      const bikeWheel = bike;
      const { fMax, fDrive, vLong, vLat } = w;
      const mLong = set.mass / this.wheels.length;
      const dir = Math.sign(vLong);
      const drive = w.driveF;

      let brakeF = brakeTotal * ((w.front ? biasF : 1 - biasF) / perAxle);
      let lockedBrake = false;
      const cap = fDrive * 0.95;
      if (brakeF > cap) {
        if (tune.abs) {
          brakeF = cap;
          if (input.brake > 0.7 && this.speed > 20) this.absActive = true;
        } else if (Math.abs(vLong) > 2.5) lockedBrake = true;
      }
      let resist = brakeF + (nominal * 0.015) * (1 + tune.rimWidth / 600);
      if (parked) resist += fMax;
      let fx = drive - dir * Math.min(resist, (Math.abs(vLong) * mLong) / dt * 0.8);

      let latScale = 1;
      const locked = input.hand && !w.front;
      let spinning = false;
      if (locked) {
        fx = -dir * Math.min(fMax * 0.7 * set.handbrake, (Math.abs(vLong) * mLong) / dt);
        latScale = bike ? 0.5 : clamp(0.42 / set.handbrake ** 0.8, 0.24, 0.8);
      } else if (lockedBrake) {
        fx = -dir * Math.min(fDrive * 0.8, (Math.abs(vLong) * mLong) / dt);
        latScale = 0.42;
      } else if (Math.abs(w.wantF) > fDrive) {
        spinning = true;
        fx = Math.sign(w.wantF) * fDrive * 0.93;
        latScale = tire.spin;
      } else {
        fx = clamp(fx, -fDrive, fDrive);
        latScale = Math.sqrt(Math.max(0.3, 1 - (fx / Math.max(1, fDrive)) ** 2 * 0.62));
      }
      // Mototsikl gaz ostida ham qiyalikda ushlab turadi (drift shinasi bundan mustasno).
      if (bikeWheel && !locked) latScale = Math.max(latScale, tune.tires === 'drift' ? 0.45 : 0.82);
      // Ataylab drift: rul keskin burilib, gaz to'liq bosilsa orqa yuritmada dum chiqadi.
      const flick = clamp((Math.abs(input.steer) - 0.55) / 0.4, 0, 1);
      if (!w.front && !bike && w.drive > 0 && this.throttle > 0.6 && this.speed > 25 && this.forwardSpeed > 0) {
        latScale *= 1 - flick * (set.split >= 1 ? 0.14 : 0.3) * (1 + 0.2 * set.diff);
      }
      // Orqa yuritmada gaz bosib turilsa drift saqlanadi.
      if (!w.front && drive > 0 && this.throttle > 0.5 && Math.abs(this.slipAngle) > 0.2) latScale *= 0.86 - 0.14 * clamp(this.s.assist, 0, 1);
      // Payvandlangan/LSD differensial past tezlikda burilishni qiyinlashtiradi.
      if (!bike && w.drive > 0 && this.speed < 70) {
        latScale *= 1 - 0.22 * set.diff ** 1.5 * Math.abs(input.steer) * (1 - this.speed / 70);
      }

      const slip = Math.atan2(Math.abs(vLat), Math.max(Math.abs(vLong), 2));
      const x = B * slip;
      const shape = Math.sin(C * Math.atan(x - E * (x - Math.atan(x))));
      // Bitta g'ildirakka to'g'ri keladigan effektiv massa: past tezlikda tebranishning oldini oladi.
      const lever = w.local.z - this.com.z;
      const mLat = 1 / (1 / set.mass + (lever * lever) / this.inertia.y) / perAxle;
      const fy = -Math.sign(vLat) * Math.min(fMax * latScale * shape, ((Math.abs(vLat) * mLat) / dt) * 0.75);

      // Kuchlarni massa markaziga yaqinroq balandlikda qo'yamiz — ag'darilib ketmaydi.
      const h = spec.comHeight + this.ride;
      this.applyPoint.copy(w.contact).addScaledVector(this.up, h * (bike ? 0.85 : 0.35));
      this.impulse(body, this.a.copy(w.wf).multiplyScalar(fx * dt), this.applyPoint);
      this.applyPoint.copy(w.contact).addScaledVector(this.up, h * (bike ? 1 : 0.68));
      this.impulse(body, this.a.copy(w.wr).multiplyScalar(fy * dt), this.applyPoint);

      // Ko'rinish: aylanish va sirpanish
      w.omega = locked || lockedBrake ? 0 : vLong / spec.wheelRadius + (spinning ? Math.sign(drive || w.wantF) * 35 : 0);
      w.spin += w.omega * dt;
      const moving = Math.hypot(vLong, vLat);
      let s = clamp((slip - peak * 1.35) / 0.3, 0, 1) * clamp((moving - 3) / 5, 0, 1);
      if (spinning) s = Math.max(s, 0.85);
      if ((locked || lockedBrake) && moving > 3) s = Math.max(s, 0.9);
      w.slip = s;
      if (w.asphalt) this.screech = Math.max(this.screech, s);

    });

    // 3) Havo qarshiligi va bosuvchi kuch
    const v = this.vel.length();
    this.a.copy(this.vel).multiplyScalar(-0.6 * set.cdA * v * dt);
    this.a.addScaledVector(this.up, -set.downforce * v * v * dt * (this.grounded ? 1 : 0));
    body.applyImpulse(this.a, true);

    this.stabilize(dt, body, input);
    this.drifting = this.grounded >= 2 && this.forwardSpeed > 4 && this.speed > 22 && Math.abs(this.slipAngle) > 0.21;
  }

  private applyPoint = new Vector3();
  private lastSlip = 0;

  protected impulse(body: RigidBody, impulse: Vector3, point: Vector3) {
    body.applyImpulseAtPoint(impulse, point, true);
  }

  protected stabilize(dt: number, body: RigidBody, input: DriveInput) {
    const yaw = this.ang.dot(this.up);
    const beta = Math.abs(this.slipAngle);
    // Butunlay aylanib ketishdan saqlaydigan yumshoq so'ndirish.
    let damping = 0;
    const help = this.help;
    if (beta > 0.75) damping = (beta - 0.75) * 5 * help;
    if (Math.abs(input.steer) < 0.08 && !input.hand) damping += 0.9 * Math.min(1, 0.35 + help * 0.65);
    if (damping > 0 && this.grounded > 1) {
      body.applyTorqueImpulse(this.a.copy(this.up).multiplyScalar(-yaw * this.inertia.y * Math.min(damping, 5) * dt), true);
    }
    // Drift burchagi haddan oshsa mashinani yo'nalishga qaytaradi — boshqariladigan drift.
    const over = beta - 0.56;
    if (over > 0 && this.grounded > 1 && !input.hand) {
      let torque = -Math.sign(this.slipAngle) * over * 9 * help;
      if (yaw * this.slipAngle > 0) torque -= yaw * Math.min(9, over * 30) * help;
      body.applyTorqueImpulse(this.a.copy(this.up).multiplyScalar(torque * this.inertia.y * dt), true);
    }
    // Drift yordami yuqori bo'lsa burchakni ushlab turadi: rul qancha burilsa, burchak shuncha katta
    const hold = clamp((this.s.assist - 0.5) * 2, 0, 1);
    const rate = (this.slipAngle - this.lastSlip) / dt;
    this.lastSlip = this.slipAngle;
    if (hold > 0 && this.grounded > 2 && this.speed > 25 && this.throttle > 0.3 && beta > 0.13 && input.steer * this.slipAngle < 0.02 && this.spec.kind === 'car') {
      const goal = Math.sign(this.slipAngle) * (0.36 + 0.34 * Math.abs(input.steer)) * (0.7 + 0.3 * this.throttle);
      const pull = clamp((goal - this.slipAngle) * 14 - clamp(rate, -3, 3) * 2.2, -7, 7) * hold;
      body.applyTorqueImpulse(this.a.copy(this.up).multiplyScalar(pull * this.inertia.y * dt), true);
    }
    // Havoda yoki qiyshayib qolganda to'g'rilaydi.
    if (this.grounded === 0) {
      this.a.crossVectors(this.up, WORLD_UP).multiplyScalar(this.inertia.x * 4 * dt);
      this.a.addScaledVector(this.ang, -this.inertia.x * 1.2 * dt);
      body.applyTorqueImpulse(this.a, true);
    }
  }
}

/** Mototsikl: og'ish burchagi burilishni belgilaydi, kuzov jismonan tik ushlanadi. */
export class BikePhysics extends VehiclePhysics {
  protected override steering(dt: number, input: DriveInput) {
    const v = Math.max(0, this.forwardSpeed);
    const maxLean = Math.min(0.92, Math.atan(this.s.gripF * 0.92));
    const target = input.steer * maxLean * clamp((v - 1) / 7, 0, 1);
    this.lean = approach(this.lean, target, dt * 2.4);
    const yawRate = (GRAVITY * Math.tan(this.lean)) / Math.max(v, 5);
    const fromLean = Math.atan((this.spec.wheelbase * yawRate) / Math.max(v, 1));
    const blend = clamp((v - 2) / 7, 0, 1);
    let angle = lerp(input.steer * 0.55, fromLean, blend);
    angle += Math.sign(this.slipAngle) * clamp(Math.abs(this.slipAngle) - 0.14, 0, 0.6) * 1.1;
    this.steerAngle = approach(this.steerAngle, clamp(angle, -0.65, 0.65), dt * 4);
    return this.steerAngle;
  }

  protected override stabilize(dt: number, body: RigidBody, input: DriveInput) {
    super.stabilize(dt, body, input);
    // Burilish tezligi og'ish burchagiga mos bo'lishiga yordam (sirpanayotganda emas).
    if (this.grounded === 2 && !input.hand && Math.abs(this.slipAngle) < 0.25 && this.forwardSpeed > 5) {
      const wanted = (-GRAVITY * Math.tan(this.lean)) / this.forwardSpeed;
      const current = body.angvel();
      const error = wanted - this.up.dot(this.ang.set(current.x, current.y, current.z));
      body.applyTorqueImpulse(this.a.copy(this.up).multiplyScalar(error * this.inertia.y * Math.min(1, dt * 7)), true);
    }
    // Ag'darilmaslik: qiyalik va tik ko'tarilish burchak tezligi orqali to'g'rilanadi.
    const w = body.angvel();
    const ang = this.ang.set(w.x, w.y, w.z);
    const roll = ang.dot(this.fwd);
    ang.addScaledVector(this.fwd, -roll + this.right.y * 9);
    if (Math.abs(this.fwd.y) > 0.32) {
      const pitch = ang.dot(this.right);
      ang.addScaledVector(this.right, -pitch - this.fwd.y * 4);
    }
    body.setAngvel(ang, true);
  }
}

export const createPhysics = (spec: VehicleSpec & { raise?: number }, tune: Tuning) => (spec.kind === 'bike' ? new BikePhysics(spec, tune) : new VehiclePhysics(spec, tune));

/** Kuzov kollayderi: RoundCuboid o'lchamlari va markaz balandligi. */
export function chassisShape(spec: VehicleSpec) {
  const bike = spec.kind === 'bike';
  const radius = 0.1;
  const hx = bike ? 0.2 : spec.width / 2 - 0.05;
  const hz = spec.length / 2 - 0.08;
  const bottom = bike ? 0.34 : 0.24;
  const top = bike ? 1.05 : spec.height - 0.08;
  return {
    args: [hx - radius, (top - bottom) / 2 - radius, hz - radius, radius] as [number, number, number, number],
    y: (top + bottom) / 2,
  };
}

export function setMass(body: RigidBody, physics: VehiclePhysics) {
  body.setAdditionalMassProperties(physics.s.mass, physics.com, physics.inertia, { x: 0, y: 0, z: 0, w: 1 }, true);
}
