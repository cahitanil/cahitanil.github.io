(() => {
  const view = document.getElementById('knot-view');
  const pInput = document.getElementById('knot-p');
  const qInput = document.getElementById('knot-q');
  const speedInput = document.getElementById('knot-speed');
  const mirrorInput = document.getElementById('knot-mirror');
  const signsInput = document.getElementById('knot-signs');
  const rotateInput = document.getElementById('knot-rotate');
  const braidCanvas = document.getElementById('knot-braid');
  const torusCanvas = document.getElementById('knot-torus');
  const pauseInput = document.getElementById('pause');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  if (!(view instanceof HTMLSelectElement)
    || !(pInput instanceof HTMLInputElement)
    || !(qInput instanceof HTMLInputElement)
    || !(speedInput instanceof HTMLInputElement)
    || !(mirrorInput instanceof HTMLInputElement)
    || !(signsInput instanceof HTMLInputElement)
    || !(rotateInput instanceof HTMLInputElement)
    || !(braidCanvas instanceof HTMLCanvasElement)
    || !(torusCanvas instanceof HTMLCanvasElement)) {
    throw new Error('The knot explorer controls are missing.');
  }

  const braidContext = braidCanvas.getContext('2d');
  const torusContext = torusCanvas.getContext('2d');
  if (!braidContext || !torusContext) {
    throw new Error('The knot explorer requires Canvas 2D support.');
  }

  const pValue = document.getElementById('knot-p-value');
  const qValue = document.getElementById('knot-q-value');
  const speedValue = document.getElementById('knot-speed-value');
  const crossingsValue = document.getElementById('knot-crossings');
  const writheValue = document.getElementById('knot-writhe');
  const componentsValue = document.getElementById('knot-components');
  const minimalValue = document.getElementById('knot-minimal');
  const status = document.getElementById('knot-status');
  const hint = document.getElementById('knot-hint');
  const presetButton = document.getElementById('knot-preset');
  const swapButton = document.getElementById('knot-swap');
  const resetButton = document.getElementById('knot-reset');
  const retroInput = document.getElementById('retro');

  if (!pValue || !qValue || !speedValue || !crossingsValue || !writheValue
    || !componentsValue || !minimalValue || !status || !hint || !presetButton
    || !swapButton || !resetButton || !(retroInput instanceof HTMLInputElement)) {
    throw new Error('The knot explorer display is incomplete.');
  }

  const componentColors = ['#d53959', '#1768ac', '#16845b', '#a24aa8', '#c56b16', '#3656b5', '#008b8b'];
  const presets = [[2, 3], [2, 5], [3, 4], [3, 5], [2, 7], [3, 6]];
  let presetIndex = 0;
  let yaw = 0.65;
  let pitch = -0.42;
  let dragPoint = null;
  let animationFrame = 0;
  let previousFrameTime = 0;
  let lastCrossingTime = 0;
  let projectedCrossings = [];

  function gcd(a, b) {
    while (b !== 0) [a, b] = [b, a % b];
    return a;
  }

  function getValues() {
    return { p: Number(pInput.value), q: Number(qInput.value) };
  }

  function setStats(crossings, writhe, components, minimal) {
    crossingsValue.textContent = String(crossings);
    writheValue.textContent = writhe > 0 ? `+${writhe}` : String(writhe);
    componentsValue.textContent = `${components} (${components === 1 ? 'knot' : 'link'})`;
    minimalValue.textContent = minimal;
  }

  function theoreticalMinimum(p, q) {
    return gcd(p, q) === 1
      ? String(Math.min(p * (q - 1), q * (p - 1)))
      : 'not a knot';
  }

  function setViewVisibility() {
    const isTorusView = view.value === 'torus';
    braidCanvas.hidden = isTorusView;
    torusCanvas.hidden = !isTorusView;
    hint.textContent = isTorusView
      ? 'Drag to rotate the projection. Change p and q to explore different torus knots and links.'
      : 'The braid word (σ₁σ₂⋯σₚ₋₁)ᑫ is closed by joining endpoints with matching numbers.';
  }

  function updateBraidStats(p, q) {
    const crossings = q * (p - 1);
    const writhe = crossings * (mirrorInput.checked ? -1 : 1);
    const components = gcd(p, q);
    setStats(crossings, writhe, components, theoreticalMinimum(p, q));
    status.textContent = components === 1
      ? (p <= q
        ? 'This braid realizes the minimal crossing number for this torus knot.'
        : 'Swap p and q to draw the same knot with fewer crossings.')
      : 'The closure is a torus link with multiple components.';
  }

  function drawBraid() {
    const { p, q } = getValues();
    const size = braidCanvas.getBoundingClientRect();
    if (!size.width) return;

    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(size.width * ratio);
    const height = Math.round(size.height * ratio);
    if (braidCanvas.width !== width || braidCanvas.height !== height) {
      braidCanvas.width = width;
      braidCanvas.height = height;
    }
    braidContext.setTransform(ratio, 0, 0, ratio, 0, 0);
    braidContext.fillStyle = '#fffde5';
    braidContext.fillRect(0, 0, size.width, size.height);

    const paddingX = Math.min(42, size.width * 0.06);
    const paddingY = 30;
    const cellCount = q * (p - 1);
    const cellWidth = (size.width - paddingX * 2) / cellCount;
    const slotGap = (size.height - paddingY * 2) / Math.max(1, p - 1);
    const slots = Array.from({ length: p }, (_, index) => index);
    const word = [];

    for (let repeat = 0; repeat < q; repeat++) {
      for (let generator = 0; generator < p - 1; generator++) {
        const upper = slots[generator];
        const lower = slots[generator + 1];
        word.push({
          generator,
          upper,
          lower,
          over: mirrorInput.checked ? lower : upper,
          positions: [...slots],
        });
        [slots[generator], slots[generator + 1]] = [slots[generator + 1], slots[generator]];
      }
    }

    const endPosition = Array(p);
    slots.forEach((label, position) => { endPosition[label] = position; });
    const componentOf = Array(p).fill(-1);
    let componentCount = 0;
    for (let strand = 0; strand < p; strand++) {
      if (componentOf[strand] !== -1) continue;
      let next = strand;
      while (componentOf[next] === -1) {
        componentOf[next] = componentCount;
        next = endPosition[next];
      }
      componentCount++;
    }

    const lineWidth = Math.max(2.2, Math.min(5, cellWidth * 0.22));
    const drawCurve = (x0, x1, y0, y1, color) => {
      const middle = (x0 + x1) / 2;
      braidContext.beginPath();
      braidContext.moveTo(x0, y0);
      braidContext.bezierCurveTo(
        middle - (x1 - x0) * 0.24, y0,
        middle + (x1 - x0) * 0.24, y1,
        x1, y1,
      );
      braidContext.strokeStyle = color;
      braidContext.lineWidth = lineWidth;
      braidContext.lineCap = 'round';
      braidContext.stroke();
    };

    word.forEach((crossing, index) => {
      const x0 = paddingX + index * cellWidth;
      const x1 = x0 + cellWidth;
      const middleX = (x0 + x1) / 2;
      const upperY = paddingY + crossing.generator * slotGap;
      const lowerY = upperY + slotGap;
      const upperColor = componentColors[componentOf[crossing.upper] % componentColors.length];
      const lowerColor = componentColors[componentOf[crossing.lower] % componentColors.length];

      for (let slot = 0; slot < p; slot++) {
        if (slot === crossing.generator || slot === crossing.generator + 1) continue;
        const label = crossing.positions[slot];
        const y = paddingY + slot * slotGap;
        braidContext.beginPath();
        braidContext.moveTo(x0, y);
        braidContext.lineTo(x1, y);
        braidContext.strokeStyle = componentColors[componentOf[label] % componentColors.length];
        braidContext.lineWidth = lineWidth;
        braidContext.stroke();
      }

      if (crossing.over === crossing.upper) {
        drawCurve(x0, x1, lowerY, upperY, lowerColor);
        braidContext.beginPath();
        braidContext.arc(middleX, (upperY + lowerY) / 2, lineWidth * 1.5, 0, Math.PI * 2);
        braidContext.fillStyle = '#fffde5';
        braidContext.fill();
        drawCurve(x0, x1, upperY, lowerY, upperColor);
      } else {
        drawCurve(x0, x1, upperY, lowerY, upperColor);
        braidContext.beginPath();
        braidContext.arc(middleX, (upperY + lowerY) / 2, lineWidth * 1.5, 0, Math.PI * 2);
        braidContext.fillStyle = '#fffde5';
        braidContext.fill();
        drawCurve(x0, x1, lowerY, upperY, lowerColor);
      }
    });

    const firstX = paddingX;
    const lastX = paddingX + cellCount * cellWidth;
    for (let slot = 0; slot < p; slot++) {
      const y = paddingY + slot * slotGap;
      braidContext.fillStyle = componentColors[componentOf[slot] % componentColors.length];
      braidContext.beginPath();
      braidContext.arc(firstX, y, 4, 0, Math.PI * 2);
      braidContext.fill();
      const endLabel = slots[slot];
      braidContext.fillStyle = componentColors[componentOf[endLabel] % componentColors.length];
      braidContext.beginPath();
      braidContext.arc(lastX, y, 4, 0, Math.PI * 2);
      braidContext.fill();
      braidContext.font = '10px monospace';
      braidContext.textBaseline = 'middle';
      braidContext.textAlign = 'right';
      braidContext.fillText(String(slot + 1), firstX - 7, y);
      braidContext.textAlign = 'left';
      braidContext.fillText(String(slot + 1), lastX + 7, y);
    }
  }

  function projectTorus(width, height) {
    const { p, q } = getValues();
    const components = gcd(p, q);
    const samples = Math.max(100, Math.floor(480 / components));
    const projected = [];
    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);
    const cosPitch = Math.cos(pitch);
    const sinPitch = Math.sin(pitch);
    const scale = Math.min(width, height) * 0.39 / 3.05;

    for (let component = 0; component < components; component++) {
      const points = [];
      for (let step = 0; step <= samples; step++) {
        const t = Math.PI * 2 * step / samples;
        const theta = (p / components) * t + Math.PI * 2 * component / components;
        const phi = (q / components) * t;
        const radius = 2.05 + 0.92 * Math.cos(phi);
        const x = radius * Math.cos(theta);
        const y = radius * Math.sin(theta);
        const z = 0.92 * Math.sin(phi);
        const rotatedX = x * cosYaw - y * sinYaw;
        const rotatedY = (x * sinYaw + y * cosYaw) * cosPitch - z * sinPitch;
        const depth = (x * sinYaw + y * cosYaw) * sinPitch + z * cosPitch;
        points.push({
          x: width / 2 + rotatedX * scale,
          y: height / 2 - rotatedY * scale,
          z: depth,
          component,
          index: step,
        });
      }
      for (let step = 0; step < samples; step++) {
        projected.push({
          start: points[step],
          end: points[step + 1],
          component,
          index: step,
          sampleCount: samples,
        });
      }
    }
    return projected;
  }

  function segmentCrossing(first, second) {
    const ax = first.start.x;
    const ay = first.start.y;
    const rx = first.end.x - ax;
    const ry = first.end.y - ay;
    const cx = second.start.x;
    const cy = second.start.y;
    const sx = second.end.x - cx;
    const sy = second.end.y - cy;
    const denominator = rx * sy - ry * sx;
    if (Math.abs(denominator) < 0.0001) return null;

    const dx = cx - ax;
    const dy = cy - ay;
    const t = (dx * sy - dy * sx) / denominator;
    const u = (dx * ry - dy * rx) / denominator;
    if (t <= 0.04 || t >= 0.96 || u <= 0.04 || u >= 0.96) return null;

    const firstDepth = first.start.z + t * (first.end.z - first.start.z);
    const secondDepth = second.start.z + u * (second.end.z - second.start.z);
    const depthDifference = firstDepth - secondDepth;
    if (Math.abs(depthDifference) < 0.015) return null;

    return {
      x: ax + t * rx,
      y: ay + t * ry,
      sign: Math.sign(denominator * depthDifference),
    };
  }

  function findProjectedCrossings(segments) {
    const crossings = [];
    for (let i = 0; i < segments.length; i++) {
      const first = segments[i];
      for (let j = i + 1; j < segments.length; j++) {
        const second = segments[j];
        if (first.component === second.component) {
          const distance = Math.abs(first.index - second.index);
          if (distance < 3 || distance > first.sampleCount - 3) continue;
        }
        const boundsOverlap = Math.max(first.start.x, first.end.x) >= Math.min(second.start.x, second.end.x)
          && Math.max(second.start.x, second.end.x) >= Math.min(first.start.x, first.end.x)
          && Math.max(first.start.y, first.end.y) >= Math.min(second.start.y, second.end.y)
          && Math.max(second.start.y, second.end.y) >= Math.min(first.start.y, first.end.y);
        if (!boundsOverlap) continue;
        const crossing = segmentCrossing(first, second);
        if (crossing) crossings.push(crossing);
      }
    }
    return crossings;
  }

  function drawTorus(time = performance.now(), forceCrossingUpdate = false) {
    const size = torusCanvas.getBoundingClientRect();
    if (!size.width) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(size.width * ratio);
    const height = Math.round(size.height * ratio);
    if (torusCanvas.width !== width || torusCanvas.height !== height) {
      torusCanvas.width = width;
      torusCanvas.height = height;
    }
    torusContext.setTransform(ratio, 0, 0, ratio, 0, 0);
    torusContext.fillStyle = '#030320';
    torusContext.fillRect(0, 0, size.width, size.height);

    const segments = projectTorus(size.width, size.height);
    if (forceCrossingUpdate || time - lastCrossingTime > 300) {
      projectedCrossings = findProjectedCrossings(segments);
      lastCrossingTime = time;
      const writhe = projectedCrossings.reduce((sum, crossing) => sum + crossing.sign, 0);
      const { p, q } = getValues();
      setStats(projectedCrossings.length, writhe, gcd(p, q), theoreticalMinimum(p, q));
    }

    const centerX = size.width / 2;
    const centerY = size.height / 2;
    const guideRadius = Math.min(size.width, size.height) * 0.32;
    torusContext.beginPath();
    torusContext.ellipse(centerX, centerY, guideRadius, guideRadius * 0.5, -0.3, 0, Math.PI * 2);
    torusContext.strokeStyle = '#56718c33';
    torusContext.lineWidth = 1;
    torusContext.stroke();

    segments.sort((a, b) => (a.start.z + a.end.z) - (b.start.z + b.end.z));
    for (const segment of segments) {
      const depth = (segment.start.z + segment.end.z) / 2;
      torusContext.beginPath();
      torusContext.moveTo(segment.start.x, segment.start.y);
      torusContext.lineTo(segment.end.x, segment.end.y);
      torusContext.strokeStyle = depth > 0 ? '#ff64ce' : '#53eaff';
      torusContext.globalAlpha = 0.58 + Math.min(0.38, Math.abs(depth) * 0.12);
      torusContext.lineWidth = 3.5;
      torusContext.lineCap = 'round';
      torusContext.stroke();
    }
    torusContext.globalAlpha = 1;

    if (signsInput.checked) {
      for (const crossing of projectedCrossings) {
        torusContext.beginPath();
        torusContext.arc(crossing.x, crossing.y, 6, 0, Math.PI * 2);
        torusContext.fillStyle = crossing.sign > 0 ? '#ffe84d' : '#ff695f';
        torusContext.fill();
        torusContext.fillStyle = '#101020';
        torusContext.font = 'bold 9px monospace';
        torusContext.textAlign = 'center';
        torusContext.textBaseline = 'middle';
        torusContext.fillText(crossing.sign > 0 ? '+' : '−', crossing.x, crossing.y + 0.5);
      }
    }

    torusContext.textAlign = 'left';
    torusContext.textBaseline = 'alphabetic';
    torusContext.fillStyle = '#c9e8ff';
    torusContext.font = 'bold 14px monospace';
    const { p, q } = getValues();
    torusContext.fillText(`TORUS ${gcd(p, q) > 1 ? 'LINK' : 'KNOT'} T(${p}, ${q})`, 16, 24);
    torusContext.font = '11px monospace';
    torusContext.fillText('DRAG TO ROTATE', 16, size.height - 14);
  }

  function resizeBraidRatio() {
    const { p } = getValues();
    braidCanvas.style.aspectRatio = `960 / ${Math.max(300, p * 44 + 76)}`;
  }

  function update() {
    const { p, q } = getValues();
    pValue.textContent = String(p);
    qValue.textContent = String(q);
    speedValue.textContent = Number(speedInput.value).toFixed(1);
    setViewVisibility();
    resizeBraidRatio();
    if (view.value === 'torus') {
      status.textContent = 'Rotate the view to see how its projected crossings and writhe change.';
    } else {
      updateBraidStats(p, q);
    }
    drawBraid();
    lastCrossingTime = 0;
    projectedCrossings = [];
    if (view.value === 'torus') drawTorus(performance.now(), true);
    syncAnimation();
  }

  function syncAnimation() {
    cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    previousFrameTime = 0;
    if (view.value !== 'torus') return;

    drawTorus(performance.now());
    if (rotateInput.checked && !reducedMotion.matches && !pauseInput?.checked) {
      animationFrame = requestAnimationFrame(animate);
    }
  }

  function animate(time) {
    const delta = previousFrameTime ? Math.min(time - previousFrameTime, 50) : 0;
    previousFrameTime = time;
    if (rotateInput.checked && !reducedMotion.matches && !pauseInput?.checked) {
      yaw += delta * Number(speedInput.value) * 0.00045;
    }
    drawTorus(time);
    if (rotateInput.checked && !reducedMotion.matches && !pauseInput?.checked) {
      animationFrame = requestAnimationFrame(animate);
    } else {
      animationFrame = 0;
    }
  }

  function reset() {
    pInput.value = '2';
    qInput.value = '3';
    speedInput.value = '1.2';
    view.value = 'braid';
    mirrorInput.checked = false;
    signsInput.checked = true;
    rotateInput.checked = true;
    yaw = 0.65;
    pitch = -0.42;
    update();
  }

  pInput.addEventListener('input', update);
  qInput.addEventListener('input', update);
  speedInput.addEventListener('input', update);
  view.addEventListener('change', update);
  mirrorInput.addEventListener('change', update);
  signsInput.addEventListener('change', () => drawTorus(performance.now(), true));
  rotateInput.addEventListener('change', syncAnimation);
  presetButton.addEventListener('click', () => {
    presetIndex = (presetIndex + 1) % presets.length;
    [pInput.value, qInput.value] = presets[presetIndex].map(String);
    update();
  });
  swapButton.addEventListener('click', () => {
    [pInput.value, qInput.value] = [qInput.value, pInput.value];
    update();
  });
  resetButton.addEventListener('click', reset);
  retroInput.addEventListener('change', syncAnimation);
  pauseInput?.addEventListener('change', syncAnimation);
  reducedMotion.addEventListener('change', syncAnimation);
  window.addEventListener('resize', update);

  torusCanvas.addEventListener('pointerdown', event => {
    dragPoint = { x: event.clientX, y: event.clientY };
    torusCanvas.setPointerCapture(event.pointerId);
  });
  torusCanvas.addEventListener('pointermove', event => {
    if (!dragPoint) return;
    yaw += (event.clientX - dragPoint.x) * 0.01;
    pitch = Math.max(-1.35, Math.min(1.35, pitch + (event.clientY - dragPoint.y) * 0.01));
    dragPoint = { x: event.clientX, y: event.clientY };
    drawTorus(performance.now(), true);
  });
  torusCanvas.addEventListener('pointerup', () => { dragPoint = null; });
  torusCanvas.addEventListener('pointercancel', () => { dragPoint = null; });

  const resizeObserver = new ResizeObserver(() => {
    drawBraid();
    if (view.value === 'torus') drawTorus(performance.now(), true);
  });
  resizeObserver.observe(braidCanvas);
  resizeObserver.observe(torusCanvas);
  resizeBraidRatio();
  update();
})();
