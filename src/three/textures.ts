import * as THREE from 'three';

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

/**
 * Generates the rear "V380 Pro / IP66 / CE" specification label with deterministic QR code and barcode,
 * matching the attached Back View mockup.
 */
export function createSpecLabelTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 320);

  // Clean matte silver-white sticker background
  ctx.fillStyle = '#f4f6f8';
  ctx.fillRect(0, 0, 512, 320);

  // Subtle rounded border
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 300);

  // Header divider
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Model: C3-PTZ', 28, 56);

  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('V380 Pro', 482, 56);
  ctx.textAlign = 'left';

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(28, 74);
  ctx.lineTo(484, 74);
  ctx.stroke();

  // Left technical specifications
  ctx.fillStyle = '#334155';
  ctx.font = '18px monospace';
  ctx.fillText('Input: DC 12V / 2A', 28, 112);
  ctx.fillText('Lens: 3x 4mm + PTZ 360°', 28, 142);
  ctx.fillText('Night: 850nm Dual IR', 28, 172);
  ctx.fillText('Audio: 2-Way Intercom', 28, 202);

  // Barcode strips at bottom-left
  ctx.fillStyle = '#0f172a';
  const barPattern = [3, 1, 2, 1, 4, 2, 1, 3, 1, 2, 3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 3, 2, 1, 2];
  let bx = 28;
  for (let i = 0; i < barPattern.length; i++) {
    const w = barPattern[i] * 3;
    if (i % 2 === 0) {
      ctx.fillRect(bx, 222, w, 34);
    }
    bx += w + 2;
  }

  // CE & IP66 certifications along bottom
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('CE', 28, 294);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('RoHS', 92, 292);
  ctx.fillText('FCC', 174, 292);

  // Outdoor house icon + IP66 rating
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(324, 278);
  ctx.lineTo(340, 264);
  ctx.lineTo(356, 278);
  ctx.stroke();
  ctx.strokeRect(329, 278, 22, 16);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('IP66', 378, 294);

  // Deterministic crisp QR code on the right side
  const qrSize = 152;
  const qrX = 330;
  const qrY = 92;
  const cells = 19;
  const cellPx = qrSize / cells;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(qrX - 6, qrY - 6, qrSize + 12, qrSize + 12);

  const drawFinder = (cx: number, cy: number) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(qrX + cx * cellPx, qrY + cy * cellPx, 7 * cellPx, 7 * cellPx);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(qrX + (cx + 1) * cellPx, qrY + (cy + 1) * cellPx, 5 * cellPx, 5 * cellPx);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(qrX + (cx + 2) * cellPx, qrY + (cy + 2) * cellPx, 3 * cellPx, 3 * cellPx);
  };

  drawFinder(0, 0);
  drawFinder(cells - 7, 0);
  drawFinder(0, cells - 7);

  ctx.fillStyle = '#0f172a';
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const inTL = r < 8 && c < 8;
      const inTR = r < 8 && c >= cells - 8;
      const inBL = r >= cells - 8 && c < 8;
      if (inTL || inTR || inBL) continue;
      // Deterministic pseudo-random pattern
      const hash = ((r * 37 + c * 73 + r * c * 19) ^ 0x5a) & 7;
      if (hash < 4) {
        ctx.fillRect(
          qrX + c * cellPx,
          qrY + r * cellPx,
          Math.ceil(cellPx),
          Math.ceil(cellPx),
        );
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates the concentric dotted rear speaker grille texture (color + bump)
 * matching the Back View and Bottom View of the black central PTZ dome.
 */
export function createSpeakerGrilleTextures(maxAnisotropy = 4): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [cCanvas, cCtx] = createCanvas(512, 512);
  const [bCanvas, bCtx] = createCanvas(512, 512);

  // Base charcoal matte shell
  cCtx.fillStyle = '#1f2228';
  cCtx.fillRect(0, 0, 512, 512);

  bCtx.fillStyle = '#e5e5e5';
  bCtx.fillRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;

  // Subtle recessed speaker dish ring
  const grad = cCtx.createRadialGradient(cx, cy, 40, cx, cy, 225);
  grad.addColorStop(0, '#181a1f');
  grad.addColorStop(0.85, '#1d2026');
  grad.addColorStop(1, '#262a31');
  cCtx.fillStyle = grad;
  cCtx.beginPath();
  cCtx.arc(cx, cy, 225, 0, Math.PI * 2);
  cCtx.fill();

  // Concentric speaker perforation rings
  const rings = [
    { r: 0, count: 1, dot: 10 },
    { r: 30, count: 8, dot: 9.5 },
    { r: 62, count: 14, dot: 9 },
    { r: 96, count: 20, dot: 8.5 },
    { r: 132, count: 26, dot: 8 },
    { r: 168, count: 32, dot: 7 },
    { r: 200, count: 36, dot: 5.5 },
  ];

  for (const ring of rings) {
    for (let i = 0; i < ring.count; i++) {
      const a = (i / ring.count) * Math.PI * 2;
      const x = cx + Math.cos(a) * ring.r;
      const y = cy + Math.sin(a) * ring.r;

      // Subtle bevel rim on color map
      cCtx.fillStyle = '#2d313a';
      cCtx.beginPath();
      cCtx.arc(x, y + 1.5, ring.dot + 1.2, 0, Math.PI * 2);
      cCtx.fill();

      // Deep black hole
      cCtx.fillStyle = '#050608';
      cCtx.beginPath();
      cCtx.arc(x, y, ring.dot, 0, Math.PI * 2);
      cCtx.fill();

      // Recessed hole on bump map
      bCtx.fillStyle = '#101010';
      bCtx.beginPath();
      bCtx.arc(x, y, ring.dot, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * Generates subtle fine-grain injection-molded ABS polymer bump texture.
 */
export function createAbsGrainBumpTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const img = ctx.createImageData(256, 256);
  const data = img.data;
  // Deterministic PRNG for clean, zero-flicker micro grain
  let seed = 1337;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = 120 + ((seed >>> 24) % 24);
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a realistic multi-coated CCTV optical lens glass albedo texture
 * with aperture blades and violet/emerald anti-reflective sheen.
 */
export function createOpticalLensTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  const cx = 256;
  const cy = 256;

  // Outer optical barrel dark shadow
  ctx.fillStyle = '#07080b';
  ctx.fillRect(0, 0, 512, 512);

  // Outer multi-coated violet/indigo ring
  const outerGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 240);
  outerGrad.addColorStop(0, '#04050a');
  outerGrad.addColorStop(0.32, '#0d152a');
  outerGrad.addColorStop(0.54, '#24184a');
  outerGrad.addColorStop(0.7, '#0f283e');
  outerGrad.addColorStop(0.86, '#141720');
  outerGrad.addColorStop(1, '#08090c');
  ctx.fillStyle = outerGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 240, 0, Math.PI * 2);
  ctx.fill();

  // Precision concentric optical housing rings
  const ringRadii = [215, 175, 130, 82];
  for (const r of ringRadii) {
    ctx.strokeStyle = 'rgba(180, 200, 230, 0.16)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Deep central pupil
  const pupilGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 64);
  pupilGrad.addColorStop(0, '#020204');
  pupilGrad.addColorStop(0.75, '#070a14');
  pupilGrad.addColorStop(1, '#1e2948');
  ctx.fillStyle = pupilGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 64, 0, Math.PI * 2);
  ctx.fill();

  // Signature optical crescent reflections (subtle magenta + cyan coating)
  ctx.fillStyle = 'rgba(192, 132, 252, 0.42)';
  ctx.beginPath();
  ctx.ellipse(cx - 58, cy - 64, 42, 18, -Math.PI / 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx + 68, cy + 56, 28, 12, -Math.PI / 4, 0, Math.PI * 2);
  ctx.fill();

  // Tiny sharp glass pinpoint highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.arc(cx - 46, cy - 52, 9, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a realistic brushed radial metallic bezel texture for the upper fixed sensor ring.
 */
export function createBrushedMetalRingTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const cx = 128;
  const cy = 128;

  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(0, 0, 256, 256);

  // Conical brushed reflections
  for (let a = 0; a < 360; a += 2) {
    const rad = (a * Math.PI) / 180;
    const shade = 140 + Math.round(Math.sin(rad * 4) * 42 + Math.cos(rad * 2) * 20);
    ctx.strokeStyle = `rgb(${shade}, ${shade + 2}, ${shade + 5})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(rad) * 140, cy + Math.sin(rad) * 140);
    ctx.stroke();
  }

  // Fine lathe concentric grooves
  for (let r = 34; r < 124; r += 6) {
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a soft radial contact shadow disc texture for studio floor grounding.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.45)');
  grad.addColorStop(0.45, 'rgba(15, 23, 42, 0.22)');
  grad.addColorStop(0.75, 'rgba(15, 23, 42, 0.06)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a smooth vertical fade-out alpha texture for volumetric IR/detection light cones
 * so cone ends feather seamlessly into space with no harsh polygon edges.
 */
export function createSoftConeGradientTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(64, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.55)');
  grad.addColorStop(0.68, 'rgba(255, 255, 255, 0.14)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
