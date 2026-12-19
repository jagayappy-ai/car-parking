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
import { Group, Quaternion, SpotLight, Vector3 } from 'three';
import { chassisShape, createPhysics, setMass, type DriveInput } from '../physics/vehicle';
import type { Tuning, VehicleSpec } from '../vehicles/specs';
import { useVisual } from '../model/useVisual';
import { SPAWN, heightAt, surfaceAt } from '../world/terrain';
import { telemetry } from '../game/telemetry';
import { DriftScore } from '../game/score';
import { audio } from '../game/audio';
import { pultInput } from '../host/net';
import { useGame } from '../state/game';
import type { Effects3D } from './fx';

interface Props {
  spec: VehicleSpec;
  tune: Tuning;
  target: RefObject<Group | null>;
  fx: Effects3D;
}

const UP = new Vector3(0, 1, 0);

export function Vehicle({ spec, tune, target, fx }: Props) {
  const body = useRef<RapierRigidBody>(null);
  const lean = useRef<Group>(null);
  const { world, rapier } = useRapier();
  const physics = useMemo(() => createPhysics(spec, tune), [spec, tune]);
  const visual = useVisual(spec, tune);
  const ray = useMemo(() => new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }), [rapier]);
  const shape = useMemo(() => chassisShape(spec), [spec]);
  const score = useMemo(() => new DriftScore(), []);
  const state = useRef({
    input: { steer: 0, throttle: 0, brake: 0, hand: false } as DriveInput,
    flipped: 0,
    resets: useGame.getState().resets,
    lastCrash: 0,
    smoke: 0,
    weighed: null as RapierRigidBody | null,
    exhaust: 0,
    air: 0,
    compression: [0, 0, 0, 0],
  });
  const beam = useMemo(() => {
    const light = new SpotLight('#eef3ff', 60, 45, 0.55, 0.6, 1.6);
    light.position.set(0, 0.75, -spec.length / 2 - 0.05);
    light.target.position.set(0, 0.1, -spec.length / 2 - 12);
    return light;
  }, [spec]);
  const spawn = useMemo<[number, number, number]>(() => [SPAWN.x, heightAt(SPAWN.x, SPAWN.z) + 0.05, SPAWN.z], []);

  useEffect(() => {
    telemetry.position.set(...spawn);
    telemetry.score = { total: 0, current: 0, mult: 1 };
    audio.setVehicle(spec, tune.engine);
    return () => audio.setMuted(true);
  }, [spec, tune.engine, spawn]);

  const reset = () => {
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

    const resets = useGame.getState().resets;
    if (resets !== s.resets) {
      s.resets = resets;
      reset();
    }
    physics.step(dt, world, b, ray, input, surfaceAt);
    score.update(dt, physics.drifting, (Math.abs(physics.slipAngle) * 180) / Math.PI, physics.speed);

    const r = b.rotation();
    const upY = 1 - 2 * (r.x * r.x + r.z * r.z);
    s.flipped = upY < 0.35 && physics.speed < 8 ? s.flipped + dt : 0;
    const t = b.translation();
    if (s.flipped > 2 || t.y < heightAt(t.x, t.z) - 6) {
      s.flipped = 0;
      reset();
    }
  });

  const tmp = useMemo(() => ({ a: new Vector3(), b: new Vector3(), along: new Vector3(), q: new Quaternion() }), []);

  useFrame((_, rawDt) => {
    const paused = useGame.getState().paused;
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

    visual.setBrake(physics.braking || state.current.input.hand);
    if (lean.current) lean.current.rotation.z = -physics.lean;
    for (const w of visual.wheels) {
      const p = physics.wheels.find((o) => o.front === w.front && (spec.kind === 'bike' || o.left === w.left));
      if (!p) continue;
      w.pivot.position.y = w.baseY - physics.ride + (p.compression - physics.sag);
      w.pivot.rotation.set(-p.spin, -p.steer, 0, 'YXZ');
    }
    if (paused) return;

    // Kuzov silkinishi
    if (lean.current) {
      const k = telemetry.shake * 0.05;
      lean.current.position.set((Math.random() - 0.5) * k, (Math.random() - 0.5) * k, 0);
    }

    // Izlar va tutun
    const v = b.linvel();
    tmp.b.set(v.x, v.y, v.z);
    const s = state.current;
    s.smoke += dt;
    const puff = s.smoke > 0.016;
    if (puff) s.smoke = 0;
    physics.wheels.forEach((w, i) => {
      if (!w.grounded || !w.asphalt || w.slip < 0.15) {
        fx.skids.lift(i);
        return;
      }
      tmp.along.copy(tmp.b);
      if (tmp.along.lengthSq() < 0.3) tmp.along.set(0, 0, -1).applyQuaternion(group.getWorldQuaternion(tmp.q));
      fx.skids.add(i, w.contact, w.normal, tmp.along, spec.wheelWidth, Math.min(1, w.slip));
      if (puff && w.slip > 0.35) fx.smoke.emit(w.contact, tmp.b, Math.min(1, (w.slip - 0.15) * 2) * (w.front ? 0.35 : 1));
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
    telemetry.abs = grounded && physics.speed > 30 && s.input.brake > 0.75;


    const scraping = performance.now() < telemetry.scrapeUntil;
    audio.update({
      rpm: physics.rpm,
      redline: physics.redline,
      throttle: physics.throttle,
      speed: physics.speed,
      screech: physics.screech,
      scrape: scraping,
    });
  }, -20);

  const onContactForce = (e: ContactForcePayload) => {
    if (e.other.rigidBody?.isDynamic()) return;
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
      if (impact > 1.8) score.reset();
    } else if (physics.speed > 12) {
      telemetry.scrapeUntil = now + 130;
      if (found) fx.sparks.emit(point, tmp.a, 2);
    }
  };

  return (
    <RigidBody
      ref={body}
      colliders={false}
      position={spawn}
      canSleep={false}
      ccd
      angularDamping={0.1}
      onContactForce={onContactForce}
    >
      <RoundCuboidCollider args={shape.args} position={[0, shape.y, 0]} density={0} friction={0.25} restitution={0.1} />
      <group ref={target}>
        <group ref={lean}>
          <primitive object={visual.root} />
          <primitive object={beam} />
          <primitive object={beam.target} />
        </group>
      </group>
    </RigidBody>
  );
}
