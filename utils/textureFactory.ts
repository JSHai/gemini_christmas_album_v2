import * as THREE from 'three';

export const GiftTextureFactory = {
  canvas: document.createElement('canvas'),
  ctx: null as CanvasRenderingContext2D | null,

  init() {
    this.canvas.width = 256;
    this.canvas.height = 256;
    this.ctx = this.canvas.getContext('2d');
  },

  styles: [
    { bg: '#FFD700', ribbon: '#FFF8DC', type: 'dots' },     // Royal Gold
    { bg: '#FFC125', ribbon: '#B8860B', type: 'plain' },    // Amber
    { bg: '#FFBF00', ribbon: '#8B4513', type: 'stripes' },  // Amber/Brown
    { bg: '#DAA520', ribbon: '#F0E68C', type: 'swirls' },   // Old Gold
    { bg: '#F7E7CE', ribbon: '#FFD700', type: 'waves' },    // Champagne
    { bg: '#EEE8AA', ribbon: '#FFFFFF', type: 'stars' },    // Pale Gold
    { bg: '#FFA500', ribbon: '#FFD700', type: 'bow' },      // Orange Gold
    { bg: '#CDAD00', ribbon: '#FFFFE0', type: 'plain' }     // Deep Gold
  ],

  adjustColor(color: string, amount: number) {
    let usePound = false;
    if (color[0] === "#") {
      color = color.slice(1);
      usePound = true;
    }
    const num = parseInt(color, 16);
    let r = (num >> 16) + amount;
    if (r > 255) r = 255; else if (r < 0) r = 0;
    let b = ((num >> 8) & 0x00FF) + amount;
    if (b > 255) b = 255; else if (b < 0) b = 0;
    let g = (num & 0x0000FF) + amount;
    if (g > 255) g = 255; else if (g < 0) g = 0;
    return (usePound ? "#" : "") + (g | (b << 8) | (r << 16)).toString(16).padStart(6, '0');
  },

  drawSwirl(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
    ctx.beginPath();
    for (let i = 0; i < 50; i++) {
      const angle = 0.5 * i;
      ctx.lineTo(x + (1 + 0.4 * angle) * Math.cos(angle), y + (1 + 0.4 * angle) * Math.sin(angle));
    }
    ctx.stroke();
  },

  drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, spikes: number, outerRadius: number, innerRadius: number) {
    let rot = Math.PI / 2 * 3;
    let x = cx;
    let y = cy;
    const step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerRadius);
    for (let i = 0; i < spikes; i++) {
      x = cx + Math.cos(rot) * outerRadius;
      y = cy + Math.sin(rot) * outerRadius;
      ctx.lineTo(x, y);
      rot += step;
      x = cx + Math.cos(rot) * innerRadius;
      y = cy + Math.sin(rot) * innerRadius;
      ctx.lineTo(x, y);
      rot += step;
    }
    ctx.lineTo(cx, cy - outerRadius);
    ctx.closePath();
    ctx.fill();
  },

  create(styleIndex: number) {
    if (!this.ctx) this.init();
    const ctx = this.ctx!;
    const w = 256;
    const h = 256;
    const style = this.styles[styleIndex % this.styles.length];

    // Gradient Background
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, style.bg);
    grad.addColorStop(0.3, this.adjustColor(style.bg, 40));
    grad.addColorStop(0.6, style.bg);
    grad.addColorStop(1, this.adjustColor(style.bg, -30));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Overlay Pattern
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 4;

    if (style.type === 'dots') {
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
        ctx.beginPath(); ctx.arc(20 + i * 40, 20 + j * 40, 6, 0, Math.PI * 2); ctx.fill();
      }
    } else if (style.type === 'stripes') {
      for (let i = -w; i < w * 2; i += 30) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 100, h); ctx.stroke();
      }
    } else if (style.type === 'waves') {
      for (let j = 0; j < h; j += 30) {
        ctx.beginPath();
        for (let i = 0; i <= w; i += 10) ctx.lineTo(i, j + Math.sin(i * 0.05) * 10);
        ctx.stroke();
      }
    } else if (style.type === 'swirls') {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        this.drawSwirl(ctx, 40 + i * 60, 40 + j * 60, 20);
      }
    } else if (style.type === 'stars') {
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
        this.drawStar(ctx, 30 + i * 50, 30 + j * 50, 5, 8, 4);
      }
    }
    ctx.restore();

    // Ribbon
    ctx.fillStyle = style.ribbon;
    ctx.fillRect(w / 2 - 12, 0, 24, h);
    if (style.type !== 'bow') ctx.fillRect(0, h / 2 - 12, w, 24);

    // Gold Border
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 3;
    ctx.strokeRect(3, 3, w - 6, h - 6);

    const tex = new THREE.CanvasTexture(this.canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
};