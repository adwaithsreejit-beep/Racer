export const weatherOptions = Object.freeze({
  sunrise: Object.freeze({ label: "SUNRISE", grip: 1, wear: 0.95, rain: 0, sunColor: "#ff9944", ambientIntensity: 1.4, skyColor: "#ffccaa" }),
  clear: Object.freeze({ label: "CLEAR", grip: 1, wear: 1, rain: 0, sunColor: "#fff1d2", ambientIntensity: 2, skyColor: "#b5c5ce" }),
  overcast: Object.freeze({ label: "OVERCAST", grip: 0.98, wear: 1.02, rain: 0.06, sunColor: "#c5d0d5", ambientIntensity: 1.35, skyColor: "#7d8b94" }),
  drizzle: Object.freeze({ label: "LIGHT RAIN", grip: 0.88, wear: 1.08, rain: 0.42, sunColor: "#aacccc", ambientIntensity: 1.2, skyColor: "#8899aa" }),
  rain: Object.freeze({ label: "HEAVY RAIN", grip: 0.74, wear: 1.18, rain: 0.82, sunColor: "#8899aa", ambientIntensity: 0.9, skyColor: "#556677" }),
  storm: Object.freeze({ label: "THUNDERSTORM", grip: 0.66, wear: 1.25, rain: 1, sunColor: "#78858d", ambientIntensity: 0.72, skyColor: "#35424b" })
});

export function getWeather(key) {
  return weatherOptions[key] || weatherOptions.clear;
}

export function createWeatherEffects(THREE, scene) {
  const count = 900;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - .5) * 70;
    positions[i * 3 + 1] = Math.random() * 38;
    positions[i * 3 + 2] = (Math.random() - .5) * 70;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: "#b9d9e8",
    size: .19,
    transparent: true,
    opacity: .48,
    depthWrite: false
  });
  const rain = new THREE.Points(geometry, material);
  rain.visible = false;
  scene.add(rain);
  let intensity = 0;

  return {
    setWeather(weather) {
      intensity = weather.rain;
      rain.visible = intensity > 0;
      material.opacity = .2 + intensity * .4;
    },
    update(deltaTime, focus) {
      if (!rain.visible) return;
      rain.position.copy(focus);
      const values = geometry.attributes.position;
      for (let i = 0; i < count; i++) {
        const index = i * 3;
        values.array[index + 1] -= deltaTime * (18 + intensity * 12);
        values.array[index + 2] += deltaTime * 4;
        if (values.array[index + 1] < -2) {
          values.array[index + 1] = 34;
          values.array[index] = (Math.random() - .5) * 70;
          values.array[index + 2] = (Math.random() - .5) * 70;
        }
      }
      values.needsUpdate = true;
    }
  };
}