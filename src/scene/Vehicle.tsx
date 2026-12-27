import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  RigidBody,
  RoundCuboidCollider,
  useBeforePhysicsStep,
  useRapier,
  type ContactForcePayload,
  type RapierRigidBody,
} from '@react-three/rapier';
import { Color, Group, Quaternion, Vector3, type SpotLight } from 'three';
import { chassisShape, createPhysics, setMass, type DriveInput } from '../physics/vehicle';
import type { Tuning, VehicleSpec } from '../vehicles/specs';
import { useVisual } from '../model/useVisual';
import { fitSpec, type Visual } from '../model/visual';
import { addDent, isDamaged, syncDamage, type DamageState } from '../model/patch';
import { SPAWN, heightAt, surfaceAt } from '../world/terrain';
import { zoneAt } from '../world/arena';
import { weather } from '../world/weather';
import { sky } from '../world/sky';
import { SPAWN_GAP, telemetries } from '../game/telemetry';
import { DriftScore } from '../game/score';
import { audios } from '../game/audio';
import { pultInputs } from '../host/net';
import { useGame } from '../state/game';
import { useSettings } from '../state/settings';
import type { Effects3D } from './fx';

interface Props {
  spec: VehicleSpec;
  tune: Tuning;
  target: RefObject<Group | null>;
  fx: Effects3D;
  beam: SpotLight;
  onReady?: () => void;
  /** 0 — 1-o'yinchi, 1 — 2-o'yinchi */
  player?: number;
}

const UP = new Vector3(0, 1, 0);

/** Model tayyor bo'lgach mashina yo'lga chiqadi. */
export function Vehicle(props: Props) {
  const built = useVisual(props.spec, props.tune);
  const spec = useMemo(() => built && fitSpec(props.spec, built.visual, props.tune), [built, props.spec, props.tune]);
  return built && spec ? <VehicleBody {...props} spec={spec} visual={built.visual} /> : null;
}

function VehicleBody({ spec, tune, target, fx, beam, onReady, player = 0, visual }: Props & { visual: Visual }) {
  const telemetry = telemetries[player];
  const audio = audios[player];
  const pultInput = pultInputs[player];
  const body = useRef<RapierRigidBody>(null);
  const lean = useRef<Group>(null);
  const { world, rapier } = useRapier();
  const physics = useMemo(() => createPhysics(spec, tune), [spec, tune]);
  const ray = useMemo(() => new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }), [rapier]);
  const shape = useMemo(() => chassisShape(spec), [spec]);
  const score = useMemo(() => new DriftScore(), []);
  const driftMode = useMemo(() => useSettings.getState().mode !== 'free', []);
  const damage = useRef<DamageState>(useSettings.getState().damage[spec.id]);
  const state = useRef({
    input: { steer: 0, throttle: 0, brake: 0, hand: false } as DriveInput,
    flipped: 0,
    resets: player ? useGame.getState().resets2 : useGame.getState().resets,
    lastCrash: 0,
    smoke: 0,
    puffs: 0,
    weighed: null as RapierRigidBody | null,
    exhaust: 0,
    air: 0,
    compression: [0, 0, 0, 0],
    vel: new Vector3(),
    best: useSettings.getState().best,
    hud: 0,
    steam: 0,
  });
  useEffect(() => {
    onReady?.();
    return () => void (beam.intensity = 0);
  }, [beam, onReady]);
  const smokeTint = useMemo(() => new Color(tune.smokeColor), [tune.smokeColor]);
  const spawn = useMemo<[number, number, number]>(() => [SPAWN.x + player * SPAWN_GAP, heightAt(SPAWN.x + player * SPAWN_GAP, SPAWN.z) + 0.05, SPAWN.z], [player]);

  const beamPower = useRef(12);
  const syncBeam = () => {
    const [l, r] = damage.current.broken;
    beamPower.current = l && r ? 0 : l || r ? 6 : 12;
  };

  useEffect(() => {
    telemetry.position.set(...spawn);
    telemetry.score = { total: 0, current: 0, mult: 1 };
    telemetry.scoring = driftMode;
    telemetry.best = state.current.best;
    audio.setVehicle(spec, tune);
    return () => audio.setMuted(true);
  }, [spec, tune, spawn, driftMode]);

  // Ezilish va yoriqlar shaderga uzatiladi, rekord oxirida saqlanadi.
  useEffect(() => {
    syncDamage(damage.current, visual.u);
    syncBeam();
    return () => {
      if (driftMode && score.total > state.current.best) useSettings.getState().setBest(score.total);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [physics]);

  // Ta'mirlash (telefon, pauza yoki garajdan): haydab turgan mashina ham darhol tuzaladi
  useEffect(
    () =>
      useSettings.subscribe((s) => {
        const now = s.damage[spec.id];
        if (isDamaged(now) || !isDamaged(damage.current)) return;
        damage.current = now;
        syncDamage(now, visual.u);
        syncBeam();
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [spec, visual],
  );

  const reset = () => {
    useSettings.getState().repair(spec.id);
    const b = body.current!;
    const t = b.translation();
    const r = b.rotation();
    const forward = new Vector3(0, 0, -1).applyQuaternion(new Quaternion(r.x, r.y, r.z, r.w));
    const q = new Quaternion().setFromAxisAngle(UP, Math.atan2(-forward.x, -forward.z));
    b.setTranslation({ x: t.x, y: heightAt(t.x, t.z) + 0.5, z: t.z }, true);
    b.setRotation(q, true);
    b.setLinvel({ x: 0, y: 0, z: 0 }, true);
    b.setAngvel({ x: 0, y: 0, z: 0 }, true);
    score.reset();
  };

  useBeforePhysicsStep(() => {
    const b = body.current;
    if (!b) return;
    const dt = world.timestep;
    const s = state.current;
    const input = s.input;
    // Jism ref'i effektlardan keyin paydo bo'lishi mumkin, shuning uchun massa shu yerda beriladi.
    if (s.weighed !== b) {
      setMass(b, physics);
      s.weighed = b;
    }
    // Raqamli pedallar yumshatiladi; aloqa sekinlashsa kiritma nolga tushadi.
    const fresh = performance.now() - pultInput.at < 900;
    const steer = fresh ? pultInput.steer : 0;
    const toward = (v: number, goal: number, rate: number) => v + Math.max(-rate * dt, Math.min(rate * dt, goal - v));
    input.steer += (steer - input.steer) * Math.min(1, dt * 18);
    input.throttle = toward(input.throttle, fresh ? pultInput.gas : 0, 7);
    input.brake = toward(input.brake, fresh ? pultInput.brake : 0, 8);
    input.hand = fresh && pultInput.hand === 1;
    if (pultInput.shift) {
      physics.shift(pultInput.shift);
      pultInput.shift = 0;
    }
    if (pultInput.select) {
      physics.select(pultInput.select);
      pultInput.select = '';
    }

    const resets = player ? useGame.getState().resets2 : useGame.getState().resets;
    if (resets !== s.resets) {
      s.resets = resets;
      reset();
    }
    physics.step(dt, world, b, ray, input, surfaceAt);
    if (driftMode) {
      const t0 = b.translation();
      const zone = zoneAt(t0.x, t0.z);
      telemetry.zone = zone?.name ?? '';
      score.update(dt, physics.drifting, (physics.slipAngle * 180) / Math.PI, physics.speed, zone ? 2 : 1, physics.slipAngle);
    }

    const r = b.rotation();
    const upY = 1 - 2 * (r.x * r.x + r.z * r.z);
    s.flipped = upY < 0.35 && physics.speed < 8 ? s.flipped + dt : 0;
    const t = b.translation();
    if (s.flipped > 2 || t.y < heightAt(t.x, t.z) - 6) {
      s.flipped = 0;
      reset();
    }
  });

  const tmp = useMemo(() => ({ a: new Vector3(), b: new Vector3(), c: new Vector3(), along: new Vector3(), q: new Quaternion() }), []);

  useFrame((_, rawDt) => {
    // Faralar kechasi va yomg'ir/qorong'ida kuchayadi, kunduzi deyarli sezilmaydi.
    beam.intensity = beamPower.current * (0.1 + 2.2 * Math.max(sky.night, weather.wet * 0.35));
    if (target.current) {
      target.current.localToWorld(beam.position.set(0, 1.4, -spec.length / 2 - 0.05));
      target.current.localToWorld(beam.target.position.set(0, 0, -spec.length / 2 - 26));
    }
    const game = useGame.getState();
    const paused = game.paused;
    const camMode = player ? game.camera2 : game.camera;
    const doorsOpen = player ? game.doors2 : game.doors;
    const dt = Math.min(rawDt, 0.05);
    const group = target.current;
    const b = body.current;
    if (!group || !b) return;
    audio.setMuted(paused);
    group.getWorldPosition(telemetry.position);
    telemetry.speed = physics.speed;
    telemetry.rpm = physics.rpm;
    telemetry.redline = physics.redline;
    telemetry.gear = physics.gearLabel;
    telemetry.throttle = physics.throttle;
    telemetry.screech = physics.screech;
    telemetry.drifting = physics.drifting;
    telemetry.angle = (physics.slipAngle * 180) / Math.PI;
    telemetry.score.total = score.total;
    telemetry.score.current = Math.round(score.current);
    telemetry.score.mult = score.mult;
    telemetry.note = driftMode ? score.noteVisible : '';
    if (driftMode && score.total > telemetry.best) telemetry.best = score.total;

    visual.setBrake(physics.braking || state.current.input.hand);
    if (lean.current) lean.current.rotation.z = -physics.lean;
    for (const w of visual.wheels) {
      const idx = physics.wheels.findIndex((o) => o.front === w.front && (spec.kind === 'bike' || o.left === w.left));
      const p = physics.wheels[idx];
      if (!p) continue;
      w.pivot.position.y = w.baseY - physics.ride + (p.compression - physics.sag);
      w.pivot.rotation.y = -p.steer;
      w.spin.rotation.x = -p.spin;
    }

    // Eshiklar va salon
    if (doorsOpen && physics.speed > 25) game.toggleDoors(false, player);
    visual.setDoors(doorsOpen);
    visual.tick(dt);
    visual.setSteer(state.current.input.steer);
    const inside = camMode === 'cockpit' && !paused;
    visual.cockpit?.setInside(camMode === 'cockpit');
    visual.cockpit?.update({ speed: physics.speed, rpm: physics.rpm, redline: physics.redline, gear: physics.gearLabel, steer: state.current.input.steer }, inside);
    if (paused) return;

    // Kuzov silkinishi
    if (lean.current) {
      const k = telemetry.shake * 0.05;
      lean.current.position.set((Math.random() - 0.5) * k, (Math.random() - 0.5) * k, 0);
    }

    // Qattiq urilgandan keyin dvigatel qopqog'idan bug' chiqadi
    if (state.current.steam > 0) {
      state.current.steam -= dt;
      if (state.current.steam > 0 && Math.random() < dt * 22) {
        group.localToWorld(tmp.c.set((Math.random() - 0.5) * 0.5, spec.height * 0.62, -spec.length * 0.3));
        tmp.a.set(0, 0, 0);
        fx.smoke.emit(tmp.c, tmp.a, 0.34 * Math.min(1, state.current.steam / 3), 0.4);
      }
    }

    // Izlar, tutun va suv changi
    const v = b.linvel();
    tmp.b.set(v.x, v.y, v.z);
    const s = state.current;
    s.vel.copy(tmp.b);
    s.smoke += dt;
    const puff = s.smoke > 0.016;
    if (puff) s.smoke = 0;
    // Tutun quyuqligi: soniyada nechta puff chiqishi va shaffofligi
    s.puffs += dt * 62 * tune.smokeDensity;
    const burst = Math.min(3, Math.floor(s.puffs));
    s.puffs -= Math.floor(s.puffs);
    const wet = weather.wet;
    physics.wheels.forEach((w, i) => {
      if (puff && wet > 0.12 && w.grounded && w.asphalt && physics.speed > 22) {
        tmp.c.copy(tmp.b).multiplyScalar(-0.5);
        fx.spray.emit(w.contact, tmp.c, wet * Math.min(1, physics.speed / 90) * (w.front ? 0.7 : 1), 0.6);
      }
      if (puff && w.grounded && !w.asphalt && wet < 0.7 && physics.speed > 14 && Math.random() < 0.6) {
        tmp.c.copy(tmp.b).multiplyScalar(0.3);
        fx.dust.emit(w.contact, tmp.c, Math.min(1, physics.speed / 80) * (0.45 + 0.55 * Math.min(1, w.slip * 1.6)) * (1 - wet * 0.85), 1);
      }
      if (!w.grounded || !w.asphalt || w.slip < 0.15) {
        fx.skids.lift(i + player * 8);
        return;
      }
      tmp.along.copy(tmp.b);
      if (tmp.along.lengthSq() < 0.3) tmp.along.set(0, 0, -1).applyQuaternion(group.getWorldQuaternion(tmp.q));
      fx.skids.add(i + player * 8, w.contact, w.normal, tmp.along, spec.wheelWidth, Math.min(1, w.slip) * (1 - 0.5 * wet));
      if (w.slip > 0.35) {
        const power = Math.min(1, (w.slip - 0.15) * 2) * (w.drive > 0 || !w.front ? 1 : 0.35) * Math.min(1.35, 0.4 + 0.6 * tune.smokeDensity);
        for (let k = 0; k < burst; k++) fx.smoke.emit(w.contact, tmp.b, power, tune.smokeSize, smokeTint);
      }
    });


    // Egzoz tutuni
    s.exhaust += dt;
    if (physics.throttle > 0.4 && physics.speed < 110 && s.exhaust > 0.07) {
      s.exhaust = 0;
      group.getWorldQuaternion(tmp.q);
      tmp.along.set(spec.kind === 'bike' ? 0.17 : spec.width * 0.28, spec.kind === 'bike' ? 0.52 : 0.32, spec.length / 2 + 0.1).applyQuaternion(tmp.q);
      tmp.a.set(0, 0, 3).applyQuaternion(tmp.q).add(tmp.b);
      fx.smoke.emit(tmp.along.add(telemetry.position), tmp.a, 0.16 * physics.throttle, 0.22);
    }

    // Telefon uchun holat: sirpanish, yerda turishi, notekislik zarbalari
    let slip = 0;
    let grounded = false;
    physics.wheels.forEach((w, i) => {
      if (w.grounded) {
        grounded = true;
        slip = Math.max(slip, w.slip);
      }
      const jolt = Math.abs(w.compression - s.compression[i]);
      s.compression[i] = w.compression;
      if (jolt > 0.025 && physics.speed > 2 && s.air === 0) {
        telemetry.bump = Math.min(1, jolt * 12);
        telemetry.bumpId++;
      }
    });
    if (grounded) {
      if (s.air > 0.25) {
        telemetry.bump = 1;
        telemetry.bumpId++;
        telemetry.shake = Math.max(telemetry.shake, Math.min(1, s.air));
      }
      s.air = 0;
    } else s.air += dt;
    telemetry.slip = Math.min(1, slip);
    telemetry.grounded = grounded;
    telemetry.abs = physics.absActive;

    const scraping = performance.now() < telemetry.scrapeUntil;
    const stockTurbo = spec.turbo ? Math.max(0, Math.min(1, (physics.rpm - 2300) / 3000)) * physics.throttle : 0;
    audio.setRain(wet);
    audio.update({
      rpm: physics.rpm,
      redline: physics.redline,
      throttle: physics.throttle,
      speed: physics.speed,
      screech: physics.screech,
      scrape: scraping,
      boost: Math.max(physics.boost, stockTurbo),
      brake: state.current.input.brake,
      gear: physics.gearLabel,
      inside: camMode === 'cockpit',
      offroad: grounded ? physics.wheels.filter((w) => w.grounded && !w.asphalt).length / Math.max(1, physics.wheels.length) : 0,
    });
  }, -20);

  const onContactForce = (e: ContactForcePayload) => {
    const other = e.other.rigidBody;
    if (other?.isDynamic() && !(other.userData as { car?: boolean } | undefined)?.car) return;
    if (Math.abs(e.maxForceDirection.y) > 0.65) return; // yerga tegish
    const impact = e.totalForceMagnitude / 60 / spec.mass; // m/s
    const s = state.current;
    const now = performance.now();
    const point = new Vector3();
    let found = false;
    world.contactPair(e.target.collider, e.other.collider, (manifold) => {
      if (manifold.numSolverContacts() > 0) {
        const p = manifold.solverContactPoint(0);
        point.set(p.x, p.y, p.z);
        found = true;
      }
    });
    const v = body.current!.linvel();
    tmp.a.set(v.x, v.y, v.z);
    if (impact > 1.1 && now - s.lastCrash > 250) {
      s.lastCrash = now;
      const strength = Math.max(impact, physics.speed / 12);
      audio.impact(strength);
      telemetry.hit = strength;
      telemetry.hitId++;
      telemetry.shake = Math.min(1, 0.25 + strength / 9);
      if (found) fx.sparks.emit(point, tmp.a, Math.min(40, 8 + Math.round(strength * 4)));
      if (found && impact > 1.7) fx.debris.emit(point, tmp.a, Math.min(40, 6 + Math.round(strength * 3)));
      if (impact > 1.8) score.reset();
      if (impact > 4.2 && spec.kind === 'car') s.steam = Math.max(s.steam, 9 + impact);
      if (found && spec.kind === 'car' && impact > 1.7) dent(point, strength);
    } else if (physics.speed > 12) {
      telemetry.scrapeUntil = now + 130;
      if (found) fx.sparks.emit(point, tmp.a, 2);
    }
  };

  /** Zarba nuqtasi va tezligiga qarab kuzovni ezadi, oyna yoriladi, chiroq sinadi. */
  const dent = (world3: Vector3, strength: number) => {
    const group = target.current;
    if (!group) return;
    group.updateWorldMatrix(true, false);
    const local = group.worldToLocal(world3.clone());
    local.y = Math.min(Math.max(local.y, 0.2), spec.height);
    const quat = group.getWorldQuaternion(new Quaternion()).invert();
    const heading = state.current.vel.clone().applyQuaternion(quat);
    heading.y = 0;
    const inward = new Vector3(-local.x, 0, -local.z).normalize();
    const dir = inward.multiplyScalar(0.7);
    if (heading.lengthSq() > 0.5) dir.addScaledVector(heading.normalize(), -0.3);
    dir.normalize();
    const depth = Math.min(0.24, 0.012 * strength ** 1.2);
    const d: [number, number, number] = [dir.x * depth, dir.y * depth + (local.z < -0.4 ? depth * 0.45 : local.y > spec.height * 0.75 ? -depth * 0.6 : 0), dir.z * depth];
    const next = addDent(
      damage.current,
      { p: [local.x, local.y, local.z], r: 0.36 + depth * 1.3, d },
      strength > 3.4 ? Math.min(1, (strength - 2.2) / 5) : 0,
      strength > 5 ? 1 : strength > 3.6 ? 0.6 : 0,
    );
    damage.current = next;
    syncDamage(next, visual.u);
    syncBeam();
    useSettings.getState().setDamage(spec.id, next);
  };

  return (
    <RigidBody
      ref={body}
      colliders={false}
      position={spawn}
      canSleep={false}
      userData={{ car: true }}
      ccd
      angularDamping={0.1}
      onContactForce={onContactForce}
    >
      <RoundCuboidCollider args={shape.args} position={[0, shape.y, 0]} density={0} friction={0.25} restitution={0.1} />
      <group ref={target}>
        <group ref={lean}>
          <primitive object={visual.root} />
        </group>
      </group>
    </RigidBody>
  );
}
