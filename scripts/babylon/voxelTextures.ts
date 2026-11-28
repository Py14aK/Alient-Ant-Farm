import { DynamicTexture, Scene, Texture } from '@babylonjs/core';

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/**
 * Generates an authentic 64x64 Bayer-dithered retro voxel block texture
 * for Babylon.js thin-instanced terrain blocks with crisp nearest-neighbor filtering.
 */
export function createVoxelAtlasTexture(scene: Scene): DynamicTexture {
  const dynTex = new DynamicTexture(
    'bw-voxel-atlas',
    { width: 64, height: 64 },
    scene,
    false,
    Texture.NEAREST_SAMPLINGMODE
  );
  const ctx = dynTex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.imageSmoothingEnabled = false;

  const imgData = ctx.createImageData(64, 64);
  const data = imgData.data;

  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const i = (y * 64 + x) * 4;
      const bayer = BAYER_4X4[y % 4][x % 4] / 16 - 0.5;
      const isBevelDark = x === 0 || y === 0 || x === 63 || y === 63;
      const isBevelHighlight = x === 1 || y === 1;
      const hash = ((x * 37 + y * 91) ^ (x * y)) & 31;
      let shade = 195 + bayer * 38 + (hash - 16) * 1.6;

      if (isBevelDark) shade = 75;
      else if (isBevelHighlight) shade = 245;
      else if (y % 16 === 0 && x % 4 !== 0) shade -= 35;

      const v = Math.max(0, Math.min(255, Math.round(shade)));
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);
  dynTex.hasAlpha = false;
  dynTex.update(true);
  return dynTex;
}

/**
 * Generates crisp 64x64 retro pixel-art unit/structure billboard textures for Babylon.js.
 */
export function createColonySpriteTexture(
  scene: Scene,
  cache: Map<string, DynamicTexture>,
  kind: string,
  primaryHex: string,
  secondaryHex: string,
  statusBadge?: string
): DynamicTexture {
  const key = `bw64-${kind}-${primaryHex}-${secondaryHex}-${statusBadge || ''}`;
  const existing = cache.get(key);
  if (existing) return existing;

  const dynTex = new DynamicTexture(
    key,
    { width: 64, height: 64 },
    scene,
    false,
    Texture.NEAREST_SAMPLINGMODE
  );
  const ctx = dynTex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 64, 64);

  // 1. Dithered checkerboard ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  for (let sy = 50; sy <= 57; sy++) {
    for (let sx = 14; sx <= 50; sx++) {
      const dx = (sx - 32) / 18;
      const dy = (sy - 53.5) / 4;
      if (dx * dx + dy * dy <= 1.0 && (sx + sy) % 2 === 0) {
        ctx.fillRect(sx, sy, 1, 1);
      }
    }
  }

  // 2. Segmented shield & HP bar
  const barX = 12;
  const barY = 3;
  px(ctx, barX - 1, barY - 1, 40, 6, '#000000');
  for (let s = 0; s < 7; s++) {
    px(ctx, barX + s * 5.5, barY, 4.5, 1.5, '#00A8FF');
    px(
      ctx,
      barX + s * 5.5,
      barY + 2,
      4.5,
      2,
      kind.includes('entropy') || kind.includes('orc') ? '#FF2222' : '#00FF00'
    );
  }

  // 3. Unit / Building Pixel Art
  if (kind === 'command_nexus') {
    px(ctx, 8, 26, 48, 24, '#1E242B');
    px(ctx, 10, 28, 44, 20, '#4A5568');
    px(ctx, 12, 22, 40, 8, '#718096');
    px(ctx, 20, 14, 24, 14, '#2D3748');
    px(ctx, 22, 16, 20, 10, primaryHex);
    px(ctx, 26, 18, 8, 4, '#FFFFFF');
    px(ctx, 6, 38, 6, 14, '#2D3748');
    px(ctx, 52, 38, 6, 14, '#2D3748');
    px(ctx, 14, 42, 6, 12, '#1A202C');
    px(ctx, 44, 42, 6, 12, '#1A202C');
    px(ctx, 24, 38, 16, 10, '#000000');
    px(ctx, 26, 40, 12, 6, '#00FF00');
    px(ctx, 14, 32, 3, 3, '#FFD700');
    px(ctx, 47, 32, 3, 3, '#FF2222');
  } else if (kind === 'mineral_patch') {
    px(ctx, 12, 46, 40, 6, '#1A202C');
    px(ctx, 14, 28, 8, 20, '#0055AA');
    px(ctx, 16, 24, 6, 22, '#00A8FF');
    px(ctx, 17, 24, 2, 10, '#E0FFFF');
    px(ctx, 25, 14, 12, 34, '#004488');
    px(ctx, 27, 12, 9, 34, '#00CCFF');
    px(ctx, 29, 12, 3, 18, '#FFFFFF');
    px(ctx, 39, 22, 10, 26, '#0055AA');
    px(ctx, 41, 20, 7, 26, '#38BDF8');
    px(ctx, 43, 22, 2, 12, '#FFFFFF');
    px(ctx, 21, 34, 20, 14, '#0077CC');
    px(ctx, 24, 36, 14, 10, '#7CE8FF');
  } else if (kind === 'vespene_geyser') {
    px(ctx, 10, 38, 44, 14, '#3E2723');
    px(ctx, 14, 34, 36, 14, '#5D4037');
    px(ctx, 18, 30, 28, 10, '#795548');
    px(ctx, 22, 31, 20, 6, '#004D00');
    px(ctx, 24, 32, 16, 4, '#00FF00');
    px(ctx, 26, 20, 12, 9, '#00CC00');
    px(ctx, 22, 13, 16, 8, '#33FF33');
    px(ctx, 28, 8, 10, 6, '#99FF99');
  } else if (kind === 'square_wheel_wagon') {
    px(ctx, 14, 24, 36, 14, '#5C4033');
    px(ctx, 16, 26, 32, 10, '#8B5A2B');
    px(ctx, 18, 18, 12, 6, '#00CCFF');
    px(ctx, 32, 18, 14, 6, '#D97706');
    px(ctx, 12, 36, 15, 15, '#000000');
    px(ctx, 14, 38, 11, 11, '#F59E0B');
    px(ctx, 18, 42, 3, 3, '#1E293B');
    px(ctx, 37, 36, 15, 15, '#000000');
    px(ctx, 39, 38, 11, 11, '#F59E0B');
    px(ctx, 43, 42, 3, 3, '#1E293B');
  } else if (kind === 'doner_automaton') {
    px(ctx, 10, 28, 20, 22, '#7C2D12');
    px(ctx, 12, 30, 16, 18, '#D97706');
    px(ctx, 18, 16, 24, 4, '#FDE047');
    px(ctx, 36, 20, 16, 22, '#991B1B');
    px(ctx, 38, 22, 12, 18, '#EF4444');
    px(ctx, 40, 24, 4, 14, '#FCA5A5');
    px(ctx, 34, 44, 20, 6, '#F59E0B');
    px(ctx, 38, 42, 12, 4, '#FEF08A');
  } else if (kind === 'mud_leaf_hut' || kind === 'melted_mud_hut') {
    if (kind === 'melted_mud_hut') {
      px(ctx, 10, 42, 44, 10, '#3E2723');
      px(ctx, 14, 44, 36, 6, '#5D4037');
      px(ctx, 20, 43, 8, 4, '#15803D');
      px(ctx, 34, 45, 10, 3, '#166534');
    } else {
      px(ctx, 16, 30, 32, 20, '#5D4037');
      px(ctx, 12, 22, 40, 10, '#14532D');
      px(ctx, 18, 16, 28, 8, '#22C55E');
      px(ctx, 26, 38, 12, 12, '#000000');
    }
  } else if (kind === 'sky_whale') {
    px(ctx, 10, 20, 38, 18, '#0369A1');
    px(ctx, 12, 18, 34, 16, '#0EA5E9');
    px(ctx, 16, 20, 22, 6, '#7DD3FC');
    px(ctx, 20, 24, 6, 8, '#A855F7');
    px(ctx, 30, 24, 6, 8, '#A855F7');
    px(ctx, 46, 16, 10, 10, '#0284C7');
    px(ctx, 48, 26, 8, 8, '#0369A1');
    px(ctx, 14, 24, 3, 3, '#FACC15');
    px(ctx, 12, 32, 24, 4, '#E0F2FE');
  } else if (kind === 'orc_raider') {
    px(ctx, 20, 20, 24, 24, '#991B1B');
    px(ctx, 22, 22, 20, 18, '#EF4444');
    px(ctx, 24, 14, 16, 10, '#F59E0B');
    px(ctx, 26, 17, 4, 3, '#00FFFF');
    px(ctx, 34, 17, 4, 3, '#00FFFF');
    px(ctx, 8, 24, 12, 5, '#00FFFF');
    px(ctx, 10, 25, 10, 3, '#FFFFFF');
    px(ctx, 44, 24, 12, 5, '#00FFFF');
    px(ctx, 44, 25, 10, 3, '#FFFFFF');
    px(ctx, 22, 42, 7, 10, '#7F1D1D');
    px(ctx, 35, 42, 7, 10, '#7F1D1D');
  } else if (kind === 'elven_archer') {
    px(ctx, 18, 20, 28, 22, '#0284C7');
    px(ctx, 22, 22, 20, 18, '#38BDF8');
    px(ctx, 24, 14, 16, 10, '#0F172A');
    px(ctx, 26, 16, 12, 5, '#F59E0B');
    px(ctx, 34, 28, 18, 6, '#334155');
    px(ctx, 52, 26, 8, 10, '#FEF08A');
    px(ctx, 54, 28, 4, 6, '#FFFFFF');
    px(ctx, 22, 42, 8, 10, '#1E293B');
    px(ctx, 34, 42, 8, 10, '#1E293B');
  } else {
    px(ctx, 18, 22, 28, 20, '#334155');
    px(ctx, 20, 24, 24, 16, primaryHex);
    px(ctx, 22, 15, 20, 10, secondaryHex);
    px(ctx, 24, 18, 4, 4, '#38BDF8');
    px(ctx, 30, 17, 5, 5, '#FF2222');
    px(ctx, 37, 18, 4, 4, '#00FF00');
    px(ctx, 10, 28, 8, 10, '#F59E0B');
    px(ctx, 46, 28, 8, 10, '#F59E0B');
    px(ctx, 26, 34, 12, 10, '#00CCFF');
    px(ctx, 28, 36, 6, 6, '#FFFFFF');
    px(ctx, 20, 42, 9, 9, '#1E293B');
    px(ctx, 35, 42, 9, 9, '#1E293B');
  }

  if (statusBadge) {
    px(ctx, 4, 54, 56, 9, 'rgba(0, 12, 6, 0.92)');
    ctx.strokeStyle = '#00FF00';
    ctx.lineWidth = 1;
    ctx.strokeRect(4.5, 54.5, 55, 8);
    ctx.fillStyle = '#00FF00';
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(statusBadge.slice(0, 14).toUpperCase(), 32, 61);
  }

  dynTex.hasAlpha = true;
  dynTex.update(true);
  cache.set(key, dynTex);
  return dynTex;
}
