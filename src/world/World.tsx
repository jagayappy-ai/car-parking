import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Chunk } from './Chunk';
import { CHUNK, SPAWN } from './terrain';
import { telemetries } from '../game/telemetry';

type Cell = [cx: number, cz: number];

function around(cx: number, cz: number, radius: number) {
  const cells: Cell[] = [];
  for (let dx = -radius; dx <= radius; dx++) {
    for (let dz = -radius; dz <= radius; dz++) cells.push([cx + dx, cz + dz]);
  }
  return cells.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cz) - Math.hypot(b[0] - cx, b[1] - cz));
}

const key = ([x, z]: Cell) => `${x}:${z}`;

/** Mashina atrofidagi chunk'larni yuklaydi (kadrga bittadan), uzoqdagilarini o'chiradi. */
export function World({ radius, two = false }: { radius: number; two?: boolean }) {
  const twoRef = useRef(two);
  twoRef.current = two;
  
  const [cells, setCells] = useState<Cell[]>(() => around(Math.floor(SPAWN.x / CHUNK), Math.floor(SPAWN.z / CHUNK), radius));
  const loaded = useRef(cells);

  useFrame(() => {
    // Ikkita o'yinchi bo'lsa, ikkalasining atrofi ham yuklanadi.
    const cars = twoRef.current ? telemetries : telemetries.slice(0, 1);
    const have = new Set(loaded.current.map(key));
    let missing: Cell | undefined;
    for (const t of cars) {
      missing = around(Math.floor(t.position.x / CHUNK), Math.floor(t.position.z / CHUNK), radius).find((c) => !have.has(key(c)));
      if (missing) break;
    }
    const keep = loaded.current.filter((c) =>
      cars.some((t) => Math.max(Math.abs(c[0] - Math.floor(t.position.x / CHUNK)), Math.abs(c[1] - Math.floor(t.position.z / CHUNK))) <= radius + 1),
    );
    if (!missing && keep.length === loaded.current.length) return;
    loaded.current = missing ? [...keep, missing] : keep;
    setCells(loaded.current);
  });

  return (
    <>
      {cells.map((c) => (
        <Chunk key={key(c)} cx={c[0]} cz={c[1]} />
      ))}
    </>
  );
}
