/**
 * Drift ochkolari: burchak va tezlikka qarab, davomiylik ko'paytiruvchini oshiradi.
 * Maxsus maydon ichida ×2, rul tomoni almashganda "transition" bonusi, urilish seriyani kuydiradi.
 */
export class DriftScore {
  total = 0;
  current = 0;
  mult = 1;
  /** Oxirgi bonus matni va vaqti */
  note = '';
  noteAt = 0;
  private time = 0;
  private grace = 0;
  private side = 0;
  private sideAt = -9;
  private clock = 0;

  update(dt: number, drifting: boolean, angleDeg: number, speedKmh: number, bonus = 1, slipSign = 0) {
    this.clock += dt;
    if (drifting) {
      this.time += dt;
      this.grace = 0;
      this.mult = Math.min(6, 1 + Math.floor(this.time / 2.2));
      const angle = Math.abs(angleDeg);
      // Burchak katta bo'lganda va tezlik yuqori bo'lganda tezroq oshadi.
      this.current += dt * (speedKmh / 3.6) * Math.min(2.4, Math.max(0.4, angle / 28)) * 10 * bonus;
      const side = Math.sign(slipSign);
      if (side !== 0 && angle > 14) {
        if (this.side !== 0 && side !== this.side && this.clock - this.sideAt < 1.8) {
          this.current += 350 * bonus;
          this.say('Transition +350');
        }
        this.side = side;
        this.sideAt = this.clock;
      }
    } else if (this.current > 0 && (this.grace += dt) > 1.6) {
      this.total += Math.round(this.current * this.mult);
      this.reset();
    }
  }

  private say(text: string) {
    this.note = text;
    this.noteAt = this.clock;
  }

  get noteVisible() {
    return this.clock - this.noteAt < 1.6 ? this.note : '';
  }

  reset() {
    this.current = 0;
    this.time = 0;
    this.grace = 0;
    this.mult = 1;
    this.side = 0;
  }
}
