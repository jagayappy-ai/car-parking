import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { Effect, EffectAttribute, ToneMappingMode } from 'postprocessing';
import { Uniform } from 'three';
import { telemetry } from '../game/telemetry';
import { useGame } from '../state/game';
import type { Quality } from '../state/settings';

/**
 * Shaffof obyektlar (oyna, tutun, iz) bo'lsa N8AO sahnani har kadrda yana ikki marta chizadi —
 * bu rejim o'chiriladi.
 */
function cheapAO(pass: unknown) {
  if (!pass) return;
  const ao = pass as { autoDetectTransparency: boolean; configuration: { transparencyAware: boolean } };
  ao.autoDetectTransparency = false;
  ao.configuration.transparencyAware = false;
}

/** Tezlik oshganda ekran chetlarida radial xiralik. */
class SpeedBlur extends Effect {
  constructor() {
    super(
      'SpeedBlur',
      /* glsl */ `
      uniform float strength;
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        if (strength <= 0.001) {
          outputColor = inputColor;
          return;
        }
        vec2 centre = vec2(0.5, 0.46);
        vec2 d = uv - centre;
        float k = strength * smoothstep(0.16, 0.72, length(d)) * 0.075;
        vec3 c = inputColor.rgb;
        for (int i = 1; i < 8; i++) c += textureLod(inputBuffer, centre + d * (1.0 - k * float(i) / 7.0), 0.0).rgb;
        outputColor = vec4(c / 8.0, inputColor.a);
      }`,
      { attributes: EffectAttribute.CONVOLUTION, uniforms: new Map([['strength', new Uniform(0)]]) },
    );
  }
}

export function Effects({ quality, rich = true }: { quality: Quality; rich?: boolean }) {
  const blur = useMemo(() => new SpeedBlur(), []);
  useFrame(() => {
    const { paused, camera } = useGame.getState();
    const s = paused || camera === 'free' ? 0 : Math.min(1, Math.max(0, (telemetry.speed - 90) / 190));
    blur.uniforms.get('strength')!.value = s;
  });
  // O'rta grafikada faqat ACES + SMAA: integratsiyalangan videokartada ham silliq ishlashi uchun.
  const high = quality === 'high';
  return (
    <EffectComposer multisampling={0}>
      {high && rich ? <N8AO ref={cheapAO} quality="performance" aoRadius={1.4} intensity={2.2} distanceFalloff={1} halfRes /> : <></>}
      {high ? <Bloom mipmapBlur levels={6} intensity={0.35} luminanceThreshold={1.05} luminanceSmoothing={0.2} /> : <></>}
      {high ? <primitive object={blur} /> : <></>}
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.28} darkness={0.45} />
      <SMAA />
    </EffectComposer>
  );
}
