// 2D overlay: subtitles (EN + Georgian, highlighted expressions), hook text, phone UI, end title
const EN = '"Inter", "Inter Display", sans-serif';
const KA = '"Noto Sans Georgian", sans-serif';
const SPK = { alto: { name: 'ALTO', col: '#5fe3d0' }, boss: { name: 'THE BOSS', col: '#f3c66b' }, recep: { name: 'RECEPTIONIST', col: '#ff9fbf' }, narr: { name: '', col: '#ffffff' } };

function ease(x) { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }
function backOut(x) { x = Math.min(1, Math.max(0, x)); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); }
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

export class Overlay {
  constructor(W, H, src) { this.W = W; this.H = H; this.src = src; this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H; this.g = this.canvas.getContext('2d'); this.s = W / 1080; }
  async init() {
    this.tl = await (await fetch('/src/timeline.json')).json();
    await document.fonts.load('800 60px "Inter"'); await document.fonts.load('900 60px "Inter"'); await document.fonts.load('700 40px "Noto Sans Georgian"');
    await document.fonts.load('600 40px "Inter"');
    this.events = { phone: [], hook: [], title: null };
  }

  draw(ctx, t, tr = t) {
    const g = this.g, W = this.W, H = this.H, s = this.s;
    g.clearRect(0, 0, W, H);
    g.drawImage(this.src, 0, 0, W, H);
    const st = ctx.storyState || {};
    if (st.hook) this.hook(t, st.hook);
    if (st.phoneUI) this.phoneUI(t, st.phoneUI);
    if (st.title) this.title(t, st.title);
    if (st.phrases) this.phrases(t, st.phrases);
    if (!st.noSubs) this.subs(tr);
  }

  // ---------- subtitles ----------
  subs(t) {
    const L = this.tl.lines.find(l => t >= l.start - 0.08 && t <= l.end + 0.35);
    if (!L) return;
    const g = this.g, s = this.s, W = this.W, H = this.H;
    const a = ease((t - (L.start - 0.08)) / 0.12) * (1 - ease((t - (L.end + 0.2)) / 0.15));
    const y0 = H * 0.715;
    g.save(); g.globalAlpha = a;
    // wrap English into lines (max width)
    const maxW = W * 0.9;
    let fs = 60 * s; g.font = `800 ${fs}px ${EN}`;
    const words = L.t.split(' ');
    const rows = []; let cur = [];
    for (const w of words) { const test = [...cur, w].join(' '); if (g.measureText(test).width > maxW * 0.9 && cur.length) { rows.push(cur); cur = [w]; } else cur.push(w); }
    if (cur.length) rows.push(cur);
    if (rows.length > 3) { fs = 52 * s; }
    g.font = `800 ${fs}px ${EN}`;
    // highlight range (char offsets of hl inside text)
    const hlStart = L.hl ? L.t.toLowerCase().indexOf(L.hl.toLowerCase()) : -1;
    const hlEnd = hlStart >= 0 ? hlStart + L.hl.length : -1;
    const dur = L.end - L.start; const prog = (t - L.start) / dur; // spoken fraction
    const total = L.t.length;
    const spokenChar = prog * total * 1.05;
    // speaker chip
    const sp = SPK[L.sp];
    const lineH = fs * 1.16;
    const blockH = rows.length * lineH;
    let y = y0 - blockH / 2;
    if (sp.name) {
      g.font = `800 ${26 * s}px ${EN}`; const cw = g.measureText(sp.name).width + 28 * s;
      g.fillStyle = 'rgba(10,12,16,0.55)'; rr(g, W / 2 - cw / 2, y - 52 * s, cw, 38 * s, 19 * s); g.fill();
      g.fillStyle = sp.col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sp.name, W / 2, y - 33 * s);
    }
    g.font = `800 ${fs}px ${EN}`; g.textBaseline = 'middle'; g.textAlign = 'left';
    let ci = 0;
    for (const row of rows) {
      const gap = fs * 0.3;
      const rw = row.reduce((a2, w2) => a2 + g.measureText(w2).width, 0) + (row.length - 1) * gap; let x = W / 2 - rw / 2; const yy = y + lineH / 2;
      for (let wi = 0; wi < row.length; wi++) {
        const w = row[wi];
        const wStart = ci, wEnd = ci + row[wi].length;
        const inHl = hlStart >= 0 && wStart < hlEnd && wEnd > hlStart;
        const spoken = spokenChar >= wStart;
        const ww = g.measureText(w).width + gap;
        // highlight pill behind expression once spoken
        if (inHl && spoken) {
          const k = ease((spokenChar - wStart) / 6);
          g.fillStyle = `rgba(255,210,60,${0.95 * k})`;
          const pw = g.measureText(row[wi]).width;
          rr(g, x - 8 * s, yy - fs * 0.56, pw + 16 * s, fs * 1.08, 12 * s); g.fill();
        }
        g.lineJoin = 'round'; g.lineWidth = 9 * s; g.strokeStyle = 'rgba(0,0,0,0.85)';
        const dark = inHl && spoken && ease((spokenChar - wStart) / 6) > 0.5;
        if (!dark) g.strokeText(w, x, yy);
        g.fillStyle = dark ? '#111' : (spoken ? '#ffffff' : 'rgba(255,255,255,0.78)');
        g.fillText(w, x, yy);
        x += ww; ci += row[wi].length + 1;
      }
      y += lineH;
    }
    // Georgian: almost the same size as the English line
    let kfs = fs * 0.86; g.font = `700 ${kfs}px ${KA}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const wrapKa = () => { const out = []; let c2 = []; for (const w of L.ka.split(' ')) { const test = [...c2, w].join(' '); if (g.measureText(test).width > maxW && c2.length) { out.push(c2.join(' ')); c2 = [w]; } else c2.push(w); } if (c2.length) out.push(c2.join(' ')); return out; };
    let kaRows = wrapKa();
    if (kaRows.length > 3) { kfs = fs * 0.74; g.font = `700 ${kfs}px ${KA}`; kaRows = wrapKa(); }
    y += 10 * s;
    for (const kr of kaRows) {
      const yy = y + kfs * 0.62;
      g.lineJoin = 'round'; g.lineWidth = 8 * s; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.strokeText(kr, W / 2, yy);
      g.fillStyle = '#ffe9a8'; g.fillText(kr, W / 2, yy); y += kfs * 1.24;
    }
    g.restore();
  }

  // ---------- hook text ----------
  hook(t, h) {
    const g = this.g, s = this.s, W = this.W;
    const lines = [['HE', 'WAS', 'ABOUT', 'TO', 'BE', 'LATE'], ['FOR', 'THE', 'MOST', 'IMPORTANT'], ['INTERVIEW', 'OF', 'HIS', 'LIFE...']];
    const yel = new Set(['LATE', 'MOST', 'IMPORTANT', 'INTERVIEW']);
    const u = t - h.t0, out = 1 - ease((t - h.t1 + 0.3) / 0.3);
    g.save(); g.textAlign = 'left'; g.textBaseline = 'middle';
    let k = 0; let fs = 84 * s;
    g.font = `900 ${fs}px ${EN}`;
    const rowW = r => r.reduce((a, w) => a + g.measureText(w).width, 0) + (r.length - 1) * fs * 0.3;
    const widest = Math.max(...lines.map(rowW));
    if (widest > W * 0.88) { fs *= W * 0.88 / widest; g.font = `900 ${fs}px ${EN}`; }
    lines.forEach((row, ri) => {
      const rw = rowW(row); let x = W / 2 - rw / 2; const y = 330 * s + ri * fs * 1.14;
      row.forEach(w => {
        const appear = backOut((u - k * 0.085) / 0.22); k++;
        const ww = g.measureText(w).width + fs * 0.3;
        if (appear > 0.01) {
          g.save(); g.globalAlpha = Math.min(1, appear) * out; g.translate(x + ww / 2, y); g.scale(appear, appear); g.translate(-(x + ww / 2), -y);
          g.lineJoin = 'round'; g.lineWidth = 12 * s; g.strokeStyle = 'rgba(0,0,0,0.9)'; g.strokeText(w, x, y);
          g.fillStyle = yel.has(w) ? '#ffd23c' : '#ffffff'; g.fillText(w, x, y); g.restore();
        }
        x += ww;
      });
    });
    // Georgian translation, nearly the same size
    const ka = ['ის თავისი ცხოვრების', 'ყველაზე მნიშვნელოვან', 'გასაუბრებაზე იგვიანებდა...'];
    const ky0 = 330 * s + 3 * fs * 1.14 + fs * 0.35, kfs = fs * 0.8, ka2 = ease((u - 1.1) / 0.35) * out;
    if (ka2 > 0.01) { g.globalAlpha = ka2; g.textAlign = 'center'; g.font = `800 ${kfs}px ${KA}`;
      ka.forEach((l, i) => { const yy = ky0 + i * kfs * 1.22 + (1 - ka2) * 20 * s; g.lineJoin = 'round'; g.lineWidth = 10 * s; g.strokeStyle = 'rgba(0,0,0,0.9)'; g.strokeText(l, W / 2, yy); g.fillStyle = '#ffe9a8'; g.fillText(l, W / 2, yy); }); }
    g.restore();
  }

  // ---------- phone UI ----------
  phoneUI(t, p) {
    const g = this.g, s = this.s, W = this.W, H = this.H;
    const a = ease((t - p.t0) / 0.18) * (1 - ease((t - p.t1 + 0.18) / 0.18));
    if (a <= 0) return;
    const yOff = (1 - backOut((t - p.t0) / 0.35)) * -120 * s;
    g.save(); g.globalAlpha = a;
    const cw = W * 0.84, ch = 190 * s, x = (W - cw) / 2, y = (p.y || 210) * s + yOff;
    g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 40 * s; g.shadowOffsetY = 12 * s;
    g.fillStyle = 'rgba(250,250,252,0.93)'; rr(g, x, y, cw, ch, 38 * s); g.fill();
    g.shadowColor = 'transparent';
    // app icon
    g.fillStyle = p.icon || '#ff3b30'; rr(g, x + 34 * s, y + 38 * s, 76 * s, 76 * s, 18 * s); g.fill();
    g.fillStyle = '#fff'; g.font = `800 ${40 * s}px ${EN}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.glyph || '!', x + 72 * s, y + 77 * s);
    g.textAlign = 'left'; g.fillStyle = '#6b6b70'; g.font = `600 ${28 * s}px ${EN}`; g.fillText(p.app || 'CALENDAR', x + 134 * s, y + 52 * s);
    g.textAlign = 'right'; g.fillText(p.time || 'now', x + cw - 36 * s, y + 52 * s);
    g.textAlign = 'left'; g.fillStyle = '#111'; g.font = `800 ${44 * s}px ${EN}`; g.fillText(p.title, x + 134 * s, y + 102 * s);
    if (p.sub) { g.fillStyle = '#333'; g.font = `600 ${32 * s}px ${EN}`; g.fillText(p.sub, x + 134 * s, y + 146 * s); }
    if (p.ka) { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${40 * s}px ${KA}`; g.lineJoin = 'round'; g.lineWidth = 8 * s; g.strokeStyle = 'rgba(0,0,0,0.8)';
      g.strokeText(p.ka, W / 2, y + ch + 44 * s); g.fillStyle = '#ffe9a8'; g.fillText(p.ka, W / 2, y + ch + 44 * s); }
    // big clock above
    if (p.clock) {
      const blink = (p.urgent && Math.floor(t * 4) % 2) ? '#ff5a4a' : '#ffffff';
      g.textAlign = 'center'; g.font = `800 ${120 * s}px ${EN}`; g.lineWidth = 10 * s; g.strokeStyle = 'rgba(0,0,0,0.6)';
      g.strokeText(p.clock, W / 2, y + ch + 160 * s); g.fillStyle = blink; g.fillText(p.clock, W / 2, y + ch + 160 * s);
    }
    g.restore();
  }

  // ---------- useful phrases recap ----------
  phrases(t, p) {
    const g = this.g, s = this.s, W = this.W, H = this.H, u = t - p.t0;
    const L = [
      ['mess (something) up', 'გაფუჭება, ჩაფლავება'], ['You dropped something!', 'რაღაც დაგივარდათ!'], ['Wait up!', 'მოიცადეთ! დამელოდეთ!'],
      ['I cannot thank you enough', 'არ ვიცი, როგორ გადაგიხადოთ მადლობა'], ['go to (quite some) trouble', 'ძალიან შეწუხება'], ["That's very decent of you", 'ეს ძალიან ღირსეულია თქვენი მხრიდან'],
      ['Have a good one!', 'კარგად იყავით!'], ['Hold up', 'მოიცა'], ['This is awkward', 'უხერხულად გამოვიდა'],
      ['in a hurry', 'აჩქარებული, ეჩქარება'], ['without expecting anything in return', 'სანაცვლოდ არაფრის მოლოდინის გარეშე'], ['make a first impression', 'პირველი შთაბეჭდილების მოხდენა'],
    ];
    const fin = ease(u / 0.5), fout = 1 - ease((u - (p.dur - 0.45)) / 0.45);
    g.save(); g.globalAlpha = fin * fout;
    g.fillStyle = 'rgba(6,8,14,0.72)'; g.fillRect(0, 0, W, H);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const hy = 150 * s;
    g.font = `900 ${62 * s}px ${EN}`; g.fillStyle = '#ffd23c'; g.fillText('USEFUL PHRASES', W / 2, hy);
    g.font = `800 ${46 * s}px ${KA}`; g.fillStyle = '#ffe9a8'; g.fillText('სასარგებლო ფრაზები', W / 2, hy + 64 * s);
    const top = hy + 130 * s, rowH = (H - top - 70 * s) / L.length;
    L.forEach(([en, ka], i) => {
      const a = backOut((u - 0.45 - i * 0.42) / 0.35); if (a <= 0.01) return;
      const y = top + i * rowH; g.save(); g.globalAlpha = fin * fout * Math.min(1, a); g.translate((1 - Math.min(1, a)) * -60 * s, 0);
      g.fillStyle = 'rgba(255,255,255,0.08)'; rr(g, 46 * s, y + 4 * s, W - 92 * s, rowH - 10 * s, 20 * s); g.fill();
      g.fillStyle = '#ffd23c'; g.beginPath(); g.arc(92 * s, y + rowH / 2, 26 * s, 0, 7); g.fill();
      g.fillStyle = '#111'; g.font = `900 ${30 * s}px ${EN}`; g.fillText(String(i + 1), 92 * s, y + rowH / 2 + 1 * s);
      g.textAlign = 'left';
      let efs = 50 * s; g.font = `800 ${efs}px ${EN}`; while (g.measureText(en).width > W - 220 * s) { efs -= 2 * s; g.font = `800 ${efs}px ${EN}`; }
      g.fillStyle = '#ffffff'; g.fillText(en, 140 * s, y + rowH * 0.34);
      let kfs = 42 * s; g.font = `700 ${kfs}px ${KA}`; while (g.measureText(ka).width > W - 220 * s) { kfs -= 2 * s; g.font = `700 ${kfs}px ${KA}`; }
      g.fillStyle = '#ffe9a8'; g.fillText(ka, 140 * s, y + rowH * 0.72);
      g.textAlign = 'center'; g.restore();
    });
    g.restore();
  }

  // ---------- end title ----------
  title(t, ti) {
    const g = this.g, s = this.s, W = this.W, H = this.H;
    const u = t - ti.t0;
    g.save();
    g.fillStyle = '#05060a'; g.globalAlpha = Math.min(0.6, u / 0.5 * 0.6); g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    const a1 = ease((u - 0.2) / 0.5), a2 = ease((u - 0.8) / 0.5), a3 = ease((u - 1.4) / 0.5);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    // glow line
    g.globalAlpha = a1; const gr = g.createLinearGradient(W * 0.2, 0, W * 0.8, 0); gr.addColorStop(0, 'rgba(243,198,107,0)'); gr.addColorStop(0.5, 'rgba(243,198,107,1)'); gr.addColorStop(1, 'rgba(243,198,107,0)');
    g.fillStyle = gr; g.fillRect(W * 0.2, H * 0.43, W * 0.6, 3 * s);
    g.fillStyle = '#ffffff'; g.font = `900 ${92 * s}px ${EN}`; g.save(); g.translate(W / 2, H * 0.37); const sc = 0.92 + 0.08 * a1; g.scale(sc, sc);
    g.shadowColor = 'rgba(243,198,107,0.6)'; g.shadowBlur = 30 * s; g.fillText('ENGLISH', 0, -55 * s); g.fillText('AFTER DARK', 0, 45 * s); g.restore();
    g.globalAlpha = a1 * 0.8; g.font = `600 ${30 * s}px ${EN}`; g.fillStyle = '#f3c66b'; g.fillText('S E R I E S', W / 2, H * 0.455 + 20 * s);
    g.globalAlpha = a2; g.fillStyle = '#5fe3d0'; g.font = `800 ${56 * s}px ${EN}`; g.fillText('ALTO  ·  EP. 3', W / 2, H * 0.53);
    g.globalAlpha = a2 * 0.9; g.fillStyle = '#ffffff'; g.font = `600 ${34 * s}px ${EN}`; g.fillText('THE WALLET', W / 2, H * 0.57);
    g.globalAlpha = a2 * 0.9; g.fillStyle = '#ffe9a8'; g.font = `700 ${32 * s}px ${KA}`; g.fillText('ალტო · ეპიზოდი 3 · საფულე', W / 2, H * 0.603);
    g.globalAlpha = a3; g.font = `800 ${46 * s}px ${EN}`; const vw = g.measureText('vocabulary.ge').width + 64 * s;
    g.fillStyle = 'rgba(255,210,60,0.95)'; rr(g, W / 2 - vw / 2, H * 0.66 - 38 * s, vw, 76 * s, 38 * s); g.fill();
    g.fillStyle = '#111'; g.fillText('vocabulary.ge', W / 2, H * 0.66 + 2 * s);
    g.globalAlpha = 1 - ease((u - 3.6) / 0.4); g.fillStyle = '#000'; g.globalAlpha = ease((u - 3.6) / 0.4); g.fillRect(0, 0, W, H);
    g.restore();
  }
}
