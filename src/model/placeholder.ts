/** GLB bo'lmaganda ishlatiladigan kod bilan yasalgan modellar. */
import type { MeshPhysicalMaterial, MeshStandardMaterial } from 'three';
import type { VehicleSpec } from '../vehicles/specs';
import { buildBike } from './bike';
import { buildCar, type CarOptions } from './cars';

export function buildPlaceholder(spec: VehicleSpec, paint: MeshPhysicalMaterial, brake: MeshStandardMaterial, opts: CarOptions) {
  return spec.kind === 'bike' ? buildBike(spec, paint, brake) : buildCar(spec, paint, brake, opts);
}
