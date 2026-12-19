/* Original browser visualization using Hopf coordinates and stereographic projection. */
(() => {
  const canvas = document.getElementById('hopf-canvas');
  if (!canvas) return;
  const context = canvas.getContext('2d');
  const retro = document.getElementById('retro');
  const pause = document.getElementById('pause');
  const modeSelect = document.getElementById('hopf-mode');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  if (!context) return;

  const colors = ['#42edff', '#ff54c8', '#ffe84d', '#a8ff55', '#bd8cff', '#ff9b4a', '#579fff', '#ff697d', '#f7f7ff', '#42ffb4', '#ff5e43', '#c7ff3f'];
  const samples = 144;
  const fullTurn = Math.PI * 2;
  const circle = (polar, count, start = 0, end = fullTurn) =>
    Array.from({ length: count }, (_, index) => ({
      polar,
      azimuth: count === 1 ? start : start + (end - start) * index / (count - 1),
    }));
  const basePointsByMode = {
    pair: () => [
      { polar: Math.PI / 2, azimuth: 0 },
      { polar: Math.PI / 2, azimuth: Math.PI },
    ],
    equator: () => circle(Math.PI / 2, 8, 0, fullTurn * 7 / 8),
    latitude: () => circle(2 * Math.PI / 3, 10, 0, fullTurn * 9 / 10),
    band: () => circle(Math.PI / 2, 8, -Math.PI / 3, Math.PI / 3),
    meridian: () => Array.from({ length: 9 }, (_, index) => ({
      polar: 1.15 + (Math.PI - 2.3) * index / 8,
      azimuth: 0.3,
    })),
    spiral: () => Array.from({ length: 12 }, (_, index) => {
      const progress = index / 11;
      return {
        polar: 1.15 + (Math.PI - 2.3) * progress,
        azimuth: fullTurn * 1.5 * progress,
      };
    }),
    six: () => Array.from({ length: 6 }, (_, index) => ({
      polar: index % 2 === 0 ? 1.4 : Math.PI - 1.4,
      azimuth: index * fullTurn / 6,
    })),
  };
  function createFibers(mode) {
    return basePointsByMode[mode]().map(({ polar, azimuth }, index) => {
      const radiusA = Math.cos(polar / 2);
      const radiusB = Math.sin(polar / 2);
      const color = colors[index % colors.length];
      const points = Array.from({ length: samples + 1 }, (_, step) => {
        const phase = step * Math.PI * 2 / samples;
        const scalar = radiusA * Math.cos(phase);
        const x = radiusA * Math.sin(phase);
        const y = radiusB * Math.cos(phase - azimuth);
        const z = radiusB * Math.sin(phase - azimuth);
        const denominator = 1 - scalar;
        return [x / denominator, y / denominator, z / denominator];
      });
      return { color, polar, azimuth, points };
    });
  }
  let fibers = createFibers(modeSelect.value);
  function getMaxRadius(items) {
    let maxRadius = 0;
    for (const fiber of items)
      for (const point of fiber.points)
        maxRadius = Math.max(maxRadius, Math.hypot(...point));
    return maxRadius;
  }
  let maxRadius = getMaxRadius(fibers);

  let frame = 0;
  let lastTime = 0;

  function draw(time) {
    lastTime = time;
    const width = canvas.width;
    const height = canvas.height;
    if (!width || !height) return;

    context.clearRect(0, 0, width, height);
    context.fillStyle = '#030320';
    context.fillRect(0, 0, width, height);

    const centerX = width * 0.42;
    const centerY = height * 0.52;
    const baseScale = Math.min(width * 0.16, height * 0.28);
    const projectedRadius = maxRadius * 4.5 / (4.5 - maxRadius * 0.18);
    const scale = Math.min(baseScale, width * 0.4 / projectedRadius, height * 0.68 / projectedRadius);
    const yaw = time * 0.00016;
    const pitch = -0.46;
    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);
    const cosPitch = Math.cos(pitch);
    const sinPitch = Math.sin(pitch);

    context.lineWidth = Math.max(1.5, width * 0.004);
    context.lineJoin = 'round';
    context.lineCap = 'round';
    for (const fiber of fibers) {
      context.beginPath();
      context.strokeStyle = fiber.color;
      context.shadowColor = fiber.color;
      context.shadowBlur = Math.max(4, width * 0.018);
      fiber.points.forEach(([x, y, z], index) => {
        const rotatedX = x * cosYaw - y * sinYaw;
        const rotatedY = x * sinYaw + y * cosYaw;
        const tiltedY = rotatedY * cosPitch - z * sinPitch;
        const tiltedZ = rotatedY * sinPitch + z * cosPitch;
        const perspective = 4.5 / (4.5 + tiltedZ * 0.18);
        const screenX = centerX + rotatedX * scale * perspective;
        const screenY = centerY - tiltedY * scale * perspective;
        if (index === 0) context.moveTo(screenX, screenY);
        else context.lineTo(screenX, screenY);
      });
      context.stroke();
    }

    context.shadowBlur = 0;
    const sphereX = width * 0.81;
    const sphereY = height * 0.68;
    const sphereRadius = Math.min(width, height) * 0.13;
    context.strokeStyle = '#89a8d588';
    context.lineWidth = Math.max(1, width * 0.0025);
    context.beginPath();
    context.arc(sphereX, sphereY, sphereRadius, 0, Math.PI * 2);
    context.ellipse(sphereX, sphereY, sphereRadius * 0.43, sphereRadius, 0, 0, Math.PI * 2);
    context.ellipse(sphereX, sphereY, sphereRadius * 0.78, sphereRadius, 0, 0, Math.PI * 2);
    context.moveTo(sphereX - sphereRadius, sphereY);
    context.lineTo(sphereX + sphereRadius, sphereY);
    context.stroke();

    fibers.forEach(fiber => {
      const baseX = Math.sin(fiber.polar) * Math.cos(fiber.azimuth);
      const baseY = Math.sin(fiber.polar) * Math.sin(fiber.azimuth);
      const baseZ = Math.cos(fiber.polar);
      const rotatedX = baseX * cosYaw - baseY * sinYaw;
      const rotatedY = baseX * sinYaw + baseY * cosYaw;
      const sphereY3D = rotatedY * cosPitch - baseZ * sinPitch;
      const pointX = sphereX + rotatedX * sphereRadius * 0.8;
      const pointY = sphereY - sphereY3D * sphereRadius * 0.8;
      context.beginPath();
      context.fillStyle = fiber.color;
      context.arc(pointX, pointY, Math.max(2, width * 0.006), 0, Math.PI * 2);
      context.fill();
    });

    context.fillStyle = '#c9e8ff';
    context.font = `bold ${Math.max(10, width * 0.018)}px monospace`;
    context.fillText(modeSelect.selectedOptions[0].text.toUpperCase(), width * 0.04, height * 0.1);
    context.font = `${Math.max(9, width * 0.014)}px monospace`;
    context.fillText('BASE S²', sphereX - sphereRadius, sphereY + sphereRadius + Math.max(14, height * 0.05));
  }

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width) return;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(bounds.width * pixelRatio);
    const height = Math.round(bounds.height * pixelRatio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    draw(lastTime);
  }

  function animate(time) {
    draw(time);
    if (retro.checked && !pause.checked && !reducedMotion.matches) {
      frame = requestAnimationFrame(animate);
    } else {
      frame = 0;
    }
  }

  function syncAnimation() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (!retro.checked) return;
    resizeCanvas();
    if (!pause.checked && !reducedMotion.matches) {
      frame = requestAnimationFrame(animate);
    }
  }

  modeSelect.addEventListener('change', () => {
    fibers = createFibers(modeSelect.value);
    maxRadius = getMaxRadius(fibers);
    syncAnimation();
  });
  retro.addEventListener('change', syncAnimation);
  pause.addEventListener('change', syncAnimation);
  reducedMotion.addEventListener('change', syncAnimation);
  window.addEventListener('resize', resizeCanvas);
  new ResizeObserver(resizeCanvas).observe(canvas);
})();
