/** Drift ochkolari: davomiylik ko'paytiruvchini oshiradi, urilish joriy seriyani kuydiradi. */
export class DriftScore {
  total = 0;
  current = 0;
  mult = 1;
  private time = 0;
  private grace = 0;

  update(dt: number, drifting: boolean, angleDeg: number, speedKmh: number) {
    if (drifting) {
      this.time += dt;
      this.grace = 0;
      this.mult = Math.min(5, 1 + Math.floor(this.time / 2.5));
      this.current += dt * (speedKmh / 3.6) * Math.min(2, Math.max(0.4, angleDeg / 30)) * 10;
    } else if (this.current > 0 && (this.grace += dt) > 1.6) {
      this.total += Math.round(this.current * this.mult);
      this.reset();
    }
  }

  reset() {
    this.current = 0;
    this.time = 0;
    this.grace = 0;
    this.mult = 1;
  }
}
