// Measures one card's text and pictures inside the browser — injected by pipeline/cards.mjs.
// Text boxes are measured as INK, not line boxes: a line box includes the font's ascent/descent padding, so big tight-leaded
// titles "overlap" even when no strokes touch. Each line fragment's vertical extent is re-measured with canvas measureText
// (actualBoundingBox). Returns: text blocks (rects = ink boxes of line fragments), mid-word line breaks, last-line orphans,
// overflowing boxes, picture boxes and fonts that did not load.
function cardProbe(W, H) {
  const GENERIC = /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-[a-z-]+)$/i;
  const visible = (el) => {
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return false;
    }
    return true;
  };
  const blockOf = (el) => el.closest('h1,h2,h3,h4,p,li,div,figcaption') || el;
  const word = /[\p{L}\p{N}]/u;
  const ctx = document.createElement('canvas').getContext('2d');
  const loaded = new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/["']/g, '').trim()));
  const blocks = new Map(), fonts = new Set(), breaks = [];
  const range = document.createRange();
  for (const el of document.body.querySelectorAll('*')) {
    if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE'].includes(el.tagName) || el.id === 'nt-probe') continue;
    const nodes = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
    if (!nodes.length || !visible(el)) continue;
    const cs = getComputedStyle(el), blk = blockOf(el);
    const fam = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
    if (!GENERIC.test(fam) && !loaded.has(fam)) fonts.add(fam);
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    if (!blocks.has(blk)) blocks.set(blk, { tag: blk.tagName.toLowerCase(), text: blk.textContent, frags: [], color: cs.color, size: parseFloat(cs.fontSize) });
    const b = blocks.get(blk);
    for (const n of nodes) {
      // walk the characters into line fragments; a line change between two letters/digits is a break in the middle of a word
      const t = n.textContent; let frag = null, prev = null;
      const close = () => {
        if (!frag || !frag.text.trim()) return;
        const mt = ctx.measureText(frag.text.trim());
        const base = frag.top + mt.fontBoundingBoxAscent;
        frag.y = base - mt.actualBoundingBoxAscent; frag.h = mt.actualBoundingBoxAscent + mt.actualBoundingBoxDescent;
        frag.x = frag.left; frag.w = frag.right - frag.left; frag.color = cs.color; frag.size = parseFloat(cs.fontSize);
        // if the topmost thing at the fragment's centre is a picture, the text deliberately passes behind it
        const top = document.elementFromPoint(frag.x + frag.w / 2, frag.y + frag.h / 2);
        frag.under = !!top && top.tagName === 'IMG';
        b.frags.push(frag);
      };
      for (let i = 0; i < t.length; i++) {
        const ch = t[i];
        range.setStart(n, i); range.setEnd(n, i + 1);
        const r = range.getBoundingClientRect();
        if (!r.width && !r.height) continue;
        if (frag && Math.abs(r.top - frag.top) > r.height * 0.5) {
          if (prev && word.test(prev) && word.test(ch)) breaks.push({ text: `${prev}|${ch}`, around: t.slice(Math.max(0, i - 6), i + 6).trim(), x: r.left, y: r.top, w: r.width, h: r.height });
          close(); frag = null;
        }
        if (!frag) frag = { text: '', left: r.left, right: r.right, top: r.top };
        frag.text += ch;
        if (!/\s/.test(ch)) { frag.left = Math.min(frag.left, r.left); frag.right = Math.max(frag.right, r.right); }
        prev = /\s/.test(ch) ? null : ch;
      }
      close();
    }
  }
  const out = [];
  for (const [el, b] of blocks) {
    const lines = [];
    for (const f of [...b.frags].sort((a, c) => a.top - c.top || a.x - c.x)) {
      const l = lines.find((x) => Math.abs(x.top - f.top) < f.h * 0.5);
      l ? (l.text += f.text) : lines.push({ top: f.top, text: f.text });
    }
    const last = (lines[lines.length - 1]?.text || '').trim();
    const over = el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow === 'visible' && el.clientWidth > 0;
    out.push({ tag: b.tag, text: b.text.replace(/\s+/g, ' ').trim().slice(0, 60),
      rects: b.frags.map(({ x, y, w, h, color, size, under }) => ({ x, y, w, h, color, size, under })),
      lineCount: lines.length, orphan: lines.length > 1 && [...last].filter((c) => word.test(c)).length <= 2 ? last : null,
      overflow: over ? { sw: el.scrollWidth, cw: el.clientWidth } : null, color: b.color, size: b.size });
  }
  const imgs = [...document.querySelectorAll('img')].filter(visible).map((im) => {
    const r = im.getBoundingClientRect();
    return { src: im.getAttribute('src') || '', x: r.left, y: r.top, w: r.width, h: r.height };
  }).filter((r) => r.w > 1 && r.h > 1);
  const remote = [...document.querySelectorAll('[src],[href]')].map((e) => e.getAttribute('src') || e.getAttribute('href')).filter((u) => /^https?:/i.test(u));
  return { W, H, blocks: out, breaks, fonts: [...fonts], imgs, remote, h1: !!document.querySelector('h1') };
}
