/** Ob-havo: hamma qismlar shu obyektdan o'qiydi. wet — 0 (quruq) .. 1 (kuchli yomg'ir), silliq o'zgaradi. */
export const weather = { wet: 0, target: 0 };
/** Shaderlar bilan ulashiladigan qiymat. */
export const wetUniform = { value: 0 };

export function setWeather(rain: boolean, instant = false) {
  weather.target = rain ? 1 : 0;
  if (instant) weather.wet = weather.target;
  wetUniform.value = weather.wet;
}

export function stepWeather(dt: number) {
  weather.wet += (weather.target - weather.wet) * Math.min(1, dt * 0.5);
  if (Math.abs(weather.target - weather.wet) < 0.004) weather.wet = weather.target;
  wetUniform.value = weather.wet;
}
