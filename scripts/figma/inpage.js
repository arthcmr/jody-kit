// Runs inside the page (Playwright page.evaluate). Walks every [data-fig] wrapper and returns a compact tree per specimen.
// Output: { S: style table, D: [{ page, group, fig, props, desc, t: tree }] , stats }
// Tree nodes:
//   frame { s, w, h, z:'WH' sizing letters (F fill, H hug, X fixed), n?: name, k?: children, a?:1 + x,y (absolute) }
//   text  { s, c: chars, w, h, z, a?, x?, y? }      (style has t:1)
//   svg   { v: markup, w, h, z, a?, x?, y? }
// Colours are '#RRGGBB' or '#RRGGBBAA'. The Figma side maps them to variables.
(() => {
  const R = (v) => Math.round(v * 2) / 2;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 1;
  const c2 = cv.getContext('2d', { willReadFrequently: true });
  const colCache = new Map();
  const h2 = (n) => Math.round(n).toString(16).padStart(2, '0').toUpperCase();
  function col(v) {
    if (!v || v === 'transparent' || v === 'none') return null;
    if (colCache.has(v)) return colCache.get(v);
    let r, g, b, a;
    const m = v.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
    if (m) {
      r = +m[1];
      g = +m[2];
      b = +m[3];
      a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4];
    } else {
      const s = v.match(/^color\(srgb\s+([\d.e-]+)\s+([\d.e-]+)\s+([\d.e-]+)(?:\s*\/\s*([\d.e-]+))?\)$/);
      if (s) {
        r = +s[1] * 255;
        g = +s[2] * 255;
        b = +s[3] * 255;
        a = s[4] === undefined ? 1 : +s[4];
      } else {
        c2.fillStyle = '#000';
        c2.fillStyle = v;
        const p1 = c2.fillStyle;
        c2.fillStyle = '#fff';
        c2.fillStyle = v;
        if (c2.fillStyle !== p1) {
          colCache.set(v, null);
          return null;
        }
        c2.clearRect(0, 0, 1, 1);
        c2.fillRect(0, 0, 1, 1);
        const d = c2.getImageData(0, 0, 1, 1).data;
        r = d[0];
        g = d[1];
        b = d[2];
        a = d[3] / 255;
      }
    }
    let out = null;
    if (a > 0.004) out = '#' + h2(r) + h2(g) + h2(b) + (a >= 0.996 ? '' : h2(a * 255));
    colCache.set(v, out);
    return out;
  }
  const S = [];
  const SI = new Map();
  const sid = (o) => {
    const k = JSON.stringify(o);
    let i = SI.get(k);
    if (i === undefined) {
      i = S.length;
      S.push(o);
      SI.set(k, i);
    }
    return i;
  };
  const px = (v) => {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : 0;
  };
  const stats = { fallback: 0, frames: 0, texts: 0, svgs: 0 };

  function hiddenClip(el, cs, r) {
    return cs.position === 'absolute' && r.width <= 1.5 && r.height <= 1.5 && (cs.overflow === 'hidden' || cs.clip !== 'auto');
  }
  function visible(el, cs, r) {
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse') return false;
    if (parseFloat(cs.opacity) === 0) return false;
    if (hiddenClip(el, cs, r)) return false;
    return true;
  }
  function decorated(cs) {
    if (col(cs.backgroundColor)) return true;
    if (cs.backgroundImage && cs.backgroundImage !== 'none') return true;
    for (const s of ['Top', 'Right', 'Bottom', 'Left']) if (px(cs['border' + s + 'Width']) > 0 && cs['border' + s + 'Style'] !== 'none') return true;
    return false;
  }
  function padded(cs) {
    return px(cs.paddingTop) + px(cs.paddingRight) + px(cs.paddingBottom) + px(cs.paddingLeft) > 0;
  }
  // True when the element holds only inline text (no boxes of its own inside).
  function inlineOnly(el) {
    for (const c of el.children) {
      const cs = getComputedStyle(c);
      if (cs.display === 'none') continue;
      const r = c.getBoundingClientRect();
      if (hiddenClip(c, cs, r)) continue;
      if (c.tagName === 'BR') continue;
      if (c instanceof SVGElement) return false;
      if (cs.display !== 'inline' && cs.display !== 'contents') return false;
      if (decorated(cs) || padded(cs)) return false;
      if (!inlineOnly(c)) return false;
    }
    return true;
  }
  function textOf(el) {
    let out = '';
    const walk = (n) => {
      for (const c of n.childNodes) {
        if (c.nodeType === 3) out += c.nodeValue;
        else if (c.nodeType === 1) {
          if (c.tagName === 'BR') {
            out += '\n';
            continue;
          }
          const cs = getComputedStyle(c);
          if (cs.display === 'none' || cs.visibility === 'hidden') continue;
          if (hiddenClip(c, cs, c.getBoundingClientRect())) continue;
          walk(c);
        }
      }
    };
    walk(el);
    return out.replace(/[ \t\r\f\v\u00a0]*\n[ \t\r\f\v]*/g, '\n').replace(/[ \t\r\f\v]+/g, ' ').trim();
  }
  function rangeRect(node) {
    const rg = document.createRange();
    rg.selectNodeContents(node);
    const rs = rg.getClientRects();
    if (!rs.length) return null;
    let l = Infinity,
      t = Infinity,
      r = -Infinity,
      b = -Infinity;
    for (const q of rs) {
      if (q.width === 0 && q.height === 0) continue;
      l = Math.min(l, q.left);
      t = Math.min(t, q.top);
      r = Math.max(r, q.right);
      b = Math.max(b, q.bottom);
    }
    if (l === Infinity) return null;
    return { left: l, top: t, right: r, bottom: b, width: r - l, height: b - t };
  }
  function textStyle(cs) {
    const fs = px(cs.fontSize);
    const st = { t: 1, fs, fw: +cs.fontWeight || 400 };
    const lh = cs.lineHeight === 'normal' ? Math.round(fs * 1.2 * 2) / 2 : R(px(cs.lineHeight));
    st.lh = lh;
    const c = col(cs.color);
    if (c) st.c = c;
    if (cs.textAlign === 'center') st.al = 'c';
    else if (cs.textAlign === 'right' || cs.textAlign === 'end') st.al = 'r';
    const ls = px(cs.letterSpacing);
    if (ls) st.ls = Math.round(ls * 100) / 100;
    if (cs.fontStyle === 'italic') st.it = 1;
    if (/mono/i.test(cs.fontFamily.split(',')[0])) st.ff = 'm';
    if (cs.textDecorationLine && cs.textDecorationLine.includes('underline')) st.td = 'u';
    if (cs.textDecorationLine && cs.textDecorationLine.includes('line-through')) st.td = 's';
    return st;
  }
  function transform(text, cs) {
    if (cs.textTransform === 'uppercase') return text.toUpperCase();
    if (cs.textTransform === 'lowercase') return text.toLowerCase();
    if (cs.textTransform === 'capitalize') return text.replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toUpperCase());
    return text;
  }
  function truncates(cs, el) {
    if (!(cs.textOverflow === 'ellipsis' && cs.whiteSpace === 'nowrap' && cs.overflow !== 'visible')) return 0;
    return el && el.scrollWidth > el.clientWidth + 0.5 ? 2 : 1; // 2: cut right now, 1: would cut if longer
  }
  // A raw node carries geometry (abs rect) and css facts in `_`, removed before output.
  function textNode(chars, cs, rect, tr, boxW) {
    stats.texts++;
    const st = textStyle(cs);
    const lines = Math.max(1, Math.round(rect.height / st.lh));
    return {
      s: sid(st),
      c: chars,
      _: { r: rect, text: 1, tr: tr || 0, lines, boxW },
    };
  }
  function grad(bi, r) {
    const m = bi.match(/^linear-gradient\((.*)\)$/s);
    if (!m) return null;
    const body = m[1];
    const parts = [];
    let depth = 0,
      cur = '';
    for (const ch of body) {
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (ch === ',' && depth === 0) {
        parts.push(cur.trim());
        cur = '';
      } else cur += ch;
    }
    if (cur.trim()) parts.push(cur.trim());
    let ang = 180;
    if (/^(to |-?[\d.]+deg)/.test(parts[0])) {
      const d = parts.shift();
      if (d.endsWith('deg')) ang = parseFloat(d);
      else if (d === 'to right') ang = 90;
      else if (d === 'to left') ang = 270;
      else if (d === 'to top') ang = 0;
      else ang = 180;
    }
    const len = ang === 90 || ang === 270 ? r.width : r.height;
    const stops = parts.map((p, i) => {
      const pm = p.match(/^(.*?)(?:\s+(-?[\d.]+)(%|px))?$/s);
      const c = col(pm[1].trim());
      const pos = pm[2] === undefined ? null : pm[3] === '%' ? +pm[2] / 100 : Math.max(0, Math.min(1, +pm[2] / (len || 1)));
      return [c, pos === null ? null : Math.round(pos * 1000) / 1000];
    });
    stops.forEach((s, i) => {
      if (!s[0]) {
        const o = (stops[i - 1] && stops[i - 1][0]) || (stops[i + 1] && stops[i + 1][0]) || '#000000';
        s[0] = o.slice(0, 7) + '00';
      }
    });
    stops.forEach((s, i) => {
      if (s[1] === null) s[1] = stops.length === 1 ? 0 : i / (stops.length - 1);
    });
    return { a: ang, st: stops };
  }
  function shadows(v) {
    if (!v || v === 'none') return null;
    const out = [];
    const parts = v.split(/,(?![^(]*\))/);
    for (const p of parts) {
      const cm = p.match(/(rgba?\([^)]*\)|color\([^)]*\)|#[0-9a-f]+)/i);
      const c = cm ? col(cm[1]) : null;
      const rest = p.replace(cm ? cm[1] : '', '').trim();
      const inset = /inset/.test(rest);
      const n = rest.replace('inset', '').trim().split(/\s+/).map(px);
      if (!c) continue;
      out.push({ c, x: n[0] || 0, y: n[1] || 0, b: n[2] || 0, s: n[3] || 0, ...(inset ? { i: 1 } : {}) });
    }
    return out.length ? out : null;
  }
  function frameStyle(el, cs, r) {
    const st = {};
    const bg = col(cs.backgroundColor);
    if (bg) st.f = bg;
    if (cs.backgroundImage && cs.backgroundImage !== 'none') {
      const g = grad(cs.backgroundImage, r);
      if (g) st.gr = g;
    }
    const bw = ['Top', 'Right', 'Bottom', 'Left'].map((s) => (cs['border' + s + 'Style'] === 'none' ? 0 : px(cs['border' + s + 'Width'])));
    if (bw.some((x) => x > 0)) {
      const side = ['Top', 'Right', 'Bottom', 'Left'][bw.findIndex((x) => x > 0)];
      const bc = col(cs['border' + side + 'Color']);
      if (bc) {
        st.st = bc;
        st.sw = bw.every((x) => x === bw[0]) ? bw[0] : bw;
        if (cs['border' + side + 'Style'] === 'dashed') st.da = 1;
      }
    }
    const lim = Math.min(r.width, r.height) / 2;
    const rad = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map((k) => {
      const v = cs['border' + k + 'Radius'];
      const first = v.split(' ')[0];
      const n = first.endsWith('%') ? (parseFloat(first) / 100) * Math.min(r.width, r.height) : px(first);
      return R(Math.min(n, lim));
    });
    if (rad.some((x) => x > 0)) st.r = rad.every((x) => x === rad[0]) ? rad[0] : rad;
    const op = parseFloat(cs.opacity);
    if (op < 1) st.o = Math.round(op * 100) / 100;
    if (cs.overflow !== 'visible' && cs.overflowX !== 'visible') st.cl = 1;
    const sh = shadows(cs.boxShadow);
    if (sh) st.sh = sh;
    return st;
  }
  const NUM = /-?\d*\.\d{3,}/g;
  function svgNode(el, cs, r) {
    stats.svgs++;
    const clone = el.cloneNode(true);
    const texts = [];
    const pairs = [];
    const a = [el, ...el.querySelectorAll('*')];
    const b = [clone, ...clone.querySelectorAll('*')];
    for (let i = 0; i < a.length; i++) pairs.push([a[i], b[i]]);
    for (const [o, c] of pairs) {
      const s = getComputedStyle(o);
      const tag = o.tagName.toLowerCase();
      if (tag === 'title' || tag === 'desc' || s.display === 'none' || s.visibility === 'hidden') {
        c.setAttribute('data-drop', '1');
        continue;
      }
      if (tag === 'text') {
        const tr = o.getBoundingClientRect();
        const txt = o.textContent.trim();
        if (txt) {
          const ts = textStyle(s);
          ts.c = col(s.fill) || ts.c;
          delete ts.al;
          texts.push({ s: sid(ts), c: txt, _: { r: tr, text: 1, tr: 0, lines: 1, boxW: tr.width, abs: 1 } });
        }
        c.setAttribute('data-drop', '1');
        continue;
      }
      for (const an of [...c.attributes]) {
        if (/^(class|style|role|tabindex|focusable|aria-|data-)/.test(an.name) && an.name !== 'data-drop') c.removeAttribute(an.name);
      }
      if (tag !== 'svg' && tag !== 'g' && tag !== 'defs' && tag !== 'clippath' && tag !== 'lineargradient' && tag !== 'stop') {
        const f = s.fill.startsWith('url(') ? null : col(s.fill);
        const k = col(s.stroke);
        if (!s.fill.startsWith('url(')) {
          if (f) {
            c.setAttribute('fill', f.slice(0, 7));
            const fa = (f.length === 9 ? parseInt(f.slice(7), 16) / 255 : 1) * parseFloat(s.fillOpacity || 1);
            if (fa < 0.995) c.setAttribute('fill-opacity', String(Math.round(fa * 100) / 100));
            else c.removeAttribute('fill-opacity');
          } else c.setAttribute('fill', 'none');
        }
        if (k && px(s.strokeWidth) > 0) {
          c.setAttribute('stroke', k.slice(0, 7));
          c.setAttribute('stroke-width', String(Math.round(px(s.strokeWidth) * 100) / 100));
          const ka = (k.length === 9 ? parseInt(k.slice(7), 16) / 255 : 1) * parseFloat(s.strokeOpacity || 1);
          if (ka < 0.995) c.setAttribute('stroke-opacity', String(Math.round(ka * 100) / 100));
          if (s.strokeDasharray && s.strokeDasharray !== 'none') c.setAttribute('stroke-dasharray', s.strokeDasharray.replace(/px/g, ''));
          if (s.strokeLinecap && s.strokeLinecap !== 'butt') c.setAttribute('stroke-linecap', s.strokeLinecap);
          if (s.strokeLinejoin && s.strokeLinejoin !== 'miter') c.setAttribute('stroke-linejoin', s.strokeLinejoin);
        } else {
          c.removeAttribute('stroke');
          c.removeAttribute('stroke-width');
        }
        const op = parseFloat(s.opacity);
        if (op < 1) c.setAttribute('opacity', String(Math.round(op * 100) / 100));
      }
    }
    clone.querySelectorAll('[data-drop]').forEach((n) => n.remove());
    clone.setAttribute('width', String(R(r.width)));
    clone.setAttribute('height', String(R(r.height)));
    if (!clone.getAttribute('viewBox')) clone.setAttribute('viewBox', `0 0 ${R(r.width)} ${R(r.height)}`);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const v = clone.outerHTML.replace(NUM, (m) => String(Math.round(parseFloat(m) * 100) / 100)).replace(/>\s+</g, '><');
    const svg = { v, _: { r, svg: 1 } };
    if (!texts.length) return svg;
    stats.frames++;
    svg._.abs = 1;
    return { s: { d: 'n' }, n: 'chart', k: [svg, ...texts], _: { r, el, flex: 0, kids: [], absK: [svg, ...texts], chart: 1 } };
  }
  function pseudo(el, which, r) {
    const cs = getComputedStyle(el, which);
    if (!cs.content || cs.content === 'none' || cs.content === 'normal') return null;
    if (cs.display === 'none' || cs.position !== 'absolute') return null;
    if (!decorated(cs)) return null;
    const w = px(cs.width),
      h = px(cs.height);
    if (!(w > 0 && h > 0)) return null;
    const pe = getComputedStyle(el);
    const ox = r.left + px(pe.borderLeftWidth) + (cs.left !== 'auto' ? px(cs.left) : r.width - px(pe.borderLeftWidth) - px(pe.borderRightWidth) - px(cs.right) - w);
    const oy = r.top + px(pe.borderTopWidth) + (cs.top !== 'auto' ? px(cs.top) : r.height - px(pe.borderTopWidth) - px(pe.borderBottomWidth) - px(cs.bottom) - h);
    const rect = { left: ox, top: oy, right: ox + w, bottom: oy + h, width: w, height: h };
    stats.frames++;
    return { s: sid(frameStyle(el, cs, rect)), n: which.replace('::', ''), _: { r: rect, abs: 1, leaf: 1 } };
  }

  function node(el) {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (!visible(el, cs, r)) return null;
    if (el instanceof SVGElement) {
      if (r.width < 0.5 || r.height < 0.5) return null;
      const n = svgNode(el, cs, r);
      n._.css = cs;
      n._.elx = el;
      return n;
    }
    if (el.tagName === 'IMG' && /^data:image\/svg\+xml/.test(el.getAttribute('src') || '')) {
      const src = el.getAttribute('src');
      const raw = /;base64,/.test(src) ? atob(src.split(',')[1]) : decodeURIComponent(src.slice(src.indexOf(',') + 1));
      const holder = document.createElement('div');
      holder.innerHTML = raw;
      const sv = holder.querySelector('svg');
      if (sv) {
        stats.svgs++;
        sv.setAttribute('width', String(R(r.width)));
        sv.setAttribute('height', String(R(r.height)));
        if (cs.objectFit === 'cover') sv.setAttribute('preserveAspectRatio', 'xMidYMid slice');
        const rad = px(cs.borderTopLeftRadius);
        return { v: sv.outerHTML.replace(/>\s+</g, '><'), _: { r, svg: 1, css: cs, rad } };
      }
    }
    if (el.tagName === 'IMG') {
      stats.frames++;
      const st = frameStyle(el, cs, r);
      if (!st.f) st.f = '#C4C4C4';
      return { s: sid(st), n: 'image', _: { r, css: cs, leaf: 1 } };
    }
    let rot = 0;
    if (cs.transform && cs.transform !== 'none') {
      const mm = cs.transform.match(/^matrix\(([-\d.e]+),\s*([-\d.e]+)/);
      if (mm) rot = Math.round((Math.atan2(+mm[2], +mm[1]) * 180) / Math.PI);
    }
    if (rot) {
      stats.frames++;
      return { s: frameStyle(el, cs, { width: el.offsetWidth, height: el.offsetHeight }), n: name(el), _: { r, css: cs, leaf: 1, ro: rot, ow: el.offsetWidth, oh: el.offsetHeight } };
    }
    const hasText = textOf(el).length > 0;
    const leaf = hasText && inlineOnly(el);
    if (leaf) {
      const chars = transform(textOf(el), cs);
      const tr = rangeRect(el) || r;
      const deco = decorated(cs) || padded(cs) || (cs.display !== 'inline' && (r.height > tr.height + 3 || cs.display.includes('flex')));
      if (!deco) {
        // the element is the text box
        const t = textNode(chars, cs, cs.display === 'inline' ? tr : r, truncates(cs, el), r.width);
        t._.css = cs;
        t._.textW = tr.width;
        return t;
      }
      stats.frames++;
      const t = textNode(chars, cs, tr, truncates(cs, el), tr.width);
      t._.textW = tr.width;
      t._.inner = 1;
      const st = frameStyle(el, cs, r);
      return { s: st, n: name(el), k: [t], _: { r, css: cs, el, wrapText: 1, kids: [t], absK: [] } };
    }
    if (r.width < 0.5 && r.height < 0.5) return null;
    stats.frames++;
    const kids = [];
    const abs = [];
    for (const c of el.childNodes) {
      if (c.nodeType === 3) {
        const txt = c.nodeValue.replace(/\s+/g, ' ').trim();
        if (!txt) continue;
        const rr = rangeRect(c);
        if (!rr) continue;
        const t = textNode(transform(txt, cs), cs, rr, 0, rr.width);
        t._.textW = rr.width;
        kids.push(t);
      } else if (c.nodeType === 1) {
        const n = node(c);
        if (!n) continue;
        const ccs = getComputedStyle(c);
        if (ccs.position === 'absolute' || ccs.position === 'fixed') {
          n._.abs = 1;
          abs.push(n);
        } else kids.push(n);
      }
    }
    for (const w of ['::before', '::after']) {
      const p = pseudo(el, w, r);
      if (p) (w === '::before' ? abs.unshift(p) : abs.push(p));
    }
    const st = frameStyle(el, cs, r);
    return { s: st, n: name(el), k: [...kids, ...abs], _: { r, css: cs, el, kids, absK: abs } };
  }
  function name(el) {
    const a = el.getAttribute('data-jk-part') || el.getAttribute('data-jk');
    if (a) return a;
    const t = el.tagName.toLowerCase();
    if (['ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'header', 'footer', 'p'].includes(t)) return t;
    return undefined;
  }

  // ---- layout: decide direction, gaps, padding; then sizing; then verify by simulation and fall back to absolute.
  const near = (a, b, t = 1.25) => Math.abs(a - b) <= t;
  const AI = { 'flex-start': 'a', start: 'a', center: 'c', 'flex-end': 'e', end: 'e', baseline: 'b', stretch: 's', normal: 's' };
  const JC = { 'flex-start': 'a', start: 'a', normal: 'a', center: 'c', 'flex-end': 'e', end: 'e', 'space-between': 'sb', 'space-around': 'c', 'space-evenly': 'c', left: 'a', right: 'e', stretch: 'a' };
  function layout(n) {
    const m = n._;
    if (!m || m.text || m.svg || m.leaf) return;
    if (m.chart) return;
    const cs = m.css;
    const st = n.s;
    const kids = m.kids;
    for (const k of n.k || []) layout(k);
    const pad = [px(cs.paddingTop), px(cs.paddingRight), px(cs.paddingBottom), px(cs.paddingLeft)];
    const bw = [px(cs.borderTopWidth), px(cs.borderRightWidth), px(cs.borderBottomWidth), px(cs.borderLeftWidth)];
    m.pad = pad;
    m.bw = bw;
    m.cx = m.r.left + bw[3] + pad[3];
    m.cy = m.r.top + bw[0] + pad[0];
    m.cw = m.r.width - bw[1] - bw[3] - pad[1] - pad[3];
    m.ch = m.r.height - bw[0] - bw[2] - pad[0] - pad[2];
    if (pad.some((x) => x > 0)) st.p = pad.every((x) => x === pad[0]) ? pad[0] : pad.map(R);
    if (!kids.length) {
      st.d = 'n';
      return;
    }
    if (m.wrapText) {
      // a chip, pill, avatar: one text inside a decorated box
      const t = kids[0]._.r;
      const gl = t.left - m.cx,
        gr = m.cx + m.cw - t.right,
        gt = t.top - m.cy,
        gb = m.cy + m.ch - t.bottom;
      st.d = 'h';
      st.jc = near(gl, gr, 1.5) ? 'c' : gl < gr ? 'a' : 'e';
      st.ai = near(gt, gb, 2.5) ? 'c' : gt < gb ? 'a' : 'e';
      if (st.jc === 'a') delete st.jc;
      return;
    }
    const disp = cs.display;
    if (disp.includes('flex')) {
      const col = cs.flexDirection.startsWith('column');
      st.d = col ? 'v' : 'h';
      if (cs.flexDirection.endsWith('reverse')) {
        kids.reverse();
        n.k = [...kids, ...m.absK];
      }
      const g = px(col ? cs.rowGap : cs.columnGap);
      if (g) st.g = R(g);
      // wrap only where the DOM really wraps: Figma measures text a little wider, and a row that fits here should stay a row
      const oneLine = kids.every((k) => Math.abs((col ? k._.r.left : k._.r.top) - (col ? kids[0]._.r.left : kids[0]._.r.top)) < 2 || Math.abs((col ? k._.r.right : k._.r.bottom) - (col ? kids[0]._.r.right : kids[0]._.r.bottom)) < 2);
      if (cs.flexWrap !== 'nowrap' && !oneLine) {
        st.wr = 1;
        const cg = px(col ? cs.columnGap : cs.rowGap);
        if (cg) st.cg = R(cg);
      }
      const ai = AI[cs.alignItems] || 's';
      if (ai !== 's') st.ai = ai;
      const jc = JC[cs.justifyContent] || 'a';
      if (jc !== 'a') st.jc = jc;
      m.flex = 1;
      return;
    }
    // geometry inference for block, grid, table and friends
    const rs = kids.map((k) => k._.r);
    const sortedV = rs.every((q, i) => i === 0 || q.top >= rs[i - 1].bottom - 0.75);
    const sortedH = rs.every((q, i) => i === 0 || q.left >= rs[i - 1].right - 0.75);
    if (kids.length === 1 || sortedV) {
      st.d = 'v';
      const gaps = rs.slice(1).map((q, i) => q.top - rs[i].bottom);
      const g = gaps.length ? gaps[0] : 0;
      if (gaps.every((x) => near(x, g, 0.75))) {
        if (g > 0.25) st.g = R(g);
      } else m.bad = 1;
      m.infer = 1;
      // horizontal placement of the children decides alignment
      const lefts = rs.map((q) => q.left - m.cx);
      const rights = rs.map((q) => m.cx + m.cw - q.right);
      if (lefts.every((x) => near(x, 0, 1.25))) st.ai = 'a';
      else if (rights.every((x) => near(x, 0, 1.25))) st.ai = 'e';
      else if (lefts.every((x, i) => near(x, rights[i], 1.5))) st.ai = 'c';
      else m.bad = 1;
      const top = rs[0].top - m.cy;
      if (!near(top, 0, 1.25)) {
        const bottom = m.cy + m.ch - rs[rs.length - 1].bottom;
        if (near(top, bottom, 1.5)) st.jc = 'c';
        else m.bad = 1;
      }
    } else if (sortedH) {
      st.d = 'h';
      const gaps = rs.slice(1).map((q, i) => q.left - rs[i].right);
      const g = gaps[0];
      if (gaps.every((x) => near(x, g, 0.75))) {
        if (g > 0.25) st.g = R(g);
      } else m.bad = 1;
      m.infer = 1;
      const tops = rs.map((q) => q.top - m.cy);
      const bots = rs.map((q) => m.cy + m.ch - q.bottom);
      if (tops.every((x) => near(x, 0, 1.25))) st.ai = 'a';
      else if (tops.every((x, i) => near(x, bots[i], 1.5))) st.ai = 'c';
      else if (bots.every((x) => near(x, 0, 1.25))) st.ai = 'e';
      else m.bad = 1;
      const left = rs[0].left - m.cx;
      if (!near(left, 0, 1.25)) {
        const right = m.cx + m.cw - rs[rs.length - 1].right;
        if (near(right, 0, 1.25)) st.jc = 'e';
        else if (near(left, right, 1.5)) st.jc = 'c';
        else m.bad = 1;
      }
    } else {
      // rows of equal cells: wrap
      const w0 = rs[0].width;
      const rowTop = rs[0].top;
      const firstRow = rs.filter((q) => near(q.top, rowTop, 1));
      const uniform = rs.every((q) => near(q.width, w0, 1)) && firstRow.length > 1;
      if (uniform) {
        st.d = 'h';
        st.wr = 1;
        const g = firstRow[1].left - firstRow[0].right;
        if (g > 0.25) st.g = R(g);
        const next = rs.find((q) => q.top > rowTop + 1);
        if (next) {
          const cg = next.top - firstRow[0].bottom;
          if (cg > 0.25) st.cg = R(cg);
        }
        st.ai = 'a';
        m.infer = 1;
        m.grid = 1;
      } else m.bad = 1;
    }
  }
  function hug(n, axis) {
    // content extent of an auto-layout frame along axis ('w' | 'h'), or NaN when it cannot hug
    const m = n._;
    const st = n.s;
    if (m.text) return axis === 'w' ? m.r.width : m.r.height;
    if (m.svg || m.leaf || !st || st.d === 'n' || !m.kids || !m.kids.length) return NaN;
    if (st.wr) return NaN;
    const main = st.d === 'h' ? 'w' : 'h';
    const p = axis === 'w' ? m.pad[1] + m.pad[3] + m.bw[1] + m.bw[3] : m.pad[0] + m.pad[2] + m.bw[0] + m.bw[2];
    const size = (k) => (axis === 'w' ? k._.r.width : k._.r.height);
    const zi = axis === 'w' ? 0 : 1;
    if (m.kids.some((k) => k.z && k.z[zi] === 'F' && main === axis)) return NaN;
    if (axis === main) return m.kids.reduce((a, k) => a + size(k), 0) + (st.g || 0) * (m.kids.length - 1) + p;
    const free = m.kids.filter((k) => !(k.z && k.z[zi] === 'F'));
    if (!free.length) return NaN;
    return Math.max(...free.map(size)) + p;
  }
  function sizing(n, parent) {
    const m = n._;
    let zw = 'X',
      zh = 'X';
    if (parent && !m.abs && parent.s.d !== 'n') {
      const pm = parent._;
      const pd = parent.s.d;
      const ccs = m.css;
      const grow = ccs && pm.flex ? parseFloat(ccs.flexGrow) > 0 : false;
      const selfA = ccs && pm.flex ? ccs.alignSelf : 'auto';
      const pai = parent.s.ai || 's';
      const stretch = pm.flex ? (selfA === 'auto' || selfA === 'normal' ? pai === 's' : selfA === 'stretch') : false;
      const fillsW = near(m.r.width, pm.cw, 1.25);
      const fillsH = near(m.r.height, pm.ch, 1.25);
      if (pd === 'h') {
        if (grow) zw = 'F';
        if (stretch && fillsH) zh = 'F';
        if (pm.infer && !pm.grid && fillsH && !m.text && pm.kids.length > 1) zh = 'F';
      } else {
        if (grow) zh = 'F';
        if (stretch && fillsW) zw = 'F';
        if (pm.infer && fillsW && (!m.text || m.boxW > (m.textW || 0) + 1.5 || m.lines > 1 || m.tr === 2)) zw = 'F';
      }
      if (pm.wrapText) {
        zw = 'H';
        zh = 'H';
      }
    }
    n.z = zw + zh;
    if (m.text) {
      // text: hug unless it wraps, truncates or sits in a wider box
      if (zw !== 'F') zw = m.lines > 1 || m.tr === 2 || (m.boxW > (m.textW || m.r.width) + 1.5 && !m.inner && !m.tr) ? 'X' : 'H';
      zh = 'H';
      n.z = zw + zh;
      return;
    }
    if (m.svg || m.leaf) return;
    for (const k of n.k || []) sizing(k, n);
    if (zw !== 'F' && near(hug(n, 'w'), m.r.width, 1.25)) zw = 'H';
    if (zh !== 'F' && near(hug(n, 'h'), m.r.height, 1.25)) zh = 'H';
    // a wrapping row grows with its lines, so a different break in Figma flows instead of overlapping
    if (n.s && n.s.wr && n.s.d === 'h' && zh === 'X') zh = 'H';
    n.z = zw + zh;
  }
  // Predict where Figma auto-layout puts the children; any miss turns the frame into absolute positions.
  function verify(n) {
    const m = n._;
    if (!m || m.text || m.svg || m.leaf) return;
    for (const k of n.k || []) verify(k);
    const st = n.s;
    if (st.d === 'n' || !m.kids || !m.kids.length) return;
    let ok = !m.bad;
    if (ok) {
      const kids = m.kids;
      const H = st.d === 'h';
      const mainSize = H ? m.cw : m.ch;
      const crossSize = H ? m.ch : m.cw;
      const sz = (k, main) => (main === H ? k._.r.width : k._.r.height);
      const g = st.g || 0;
      const lines = [];
      if (st.wr) {
        let cur = [],
          used = 0;
        for (const k of kids) {
          const w = sz(k, true);
          if (cur.length && used + g + w > mainSize + 0.75) {
            lines.push(cur);
            cur = [];
            used = 0;
          }
          used += (cur.length ? g : 0) + w;
          cur.push(k);
        }
        if (cur.length) lines.push(cur);
      } else lines.push(kids);
      let crossPos = 0;
      for (const line of lines) {
        const fills = line.filter((k) => k.z[H ? 0 : 1] === 'F');
        const fixed = line.reduce((a, k) => a + (k.z[H ? 0 : 1] === 'F' ? 0 : sz(k, true)), 0);
        const free = mainSize - fixed - g * (line.length - 1);
        const each = fills.length ? Math.max(0, free / fills.length) : 0;
        const total = fills.length ? mainSize : fixed + g * (line.length - 1);
        let pos = 0;
        let gap = g;
        const jc = st.jc || 'a';
        if (!fills.length) {
          if (jc === 'c') pos = (mainSize - total) / 2;
          else if (jc === 'e') pos = mainSize - total;
          else if (jc === 'sb' && line.length > 1) gap = (mainSize - fixed) / (line.length - 1);
        }
        const lineCross = st.wr ? Math.max(...line.map((k) => sz(k, false))) : crossSize;
        for (const k of line) {
          const isFill = k.z[H ? 0 : 1] === 'F';
          const w = isFill ? each : sz(k, true);
          const c = sz(k, false);
          const ai = st.ai || 's';
          let cp = 0;
          if (k.z[H ? 1 : 0] === 'F') cp = 0;
          else if (ai === 'c') cp = (lineCross - c) / 2;
          else if (ai === 'e') cp = lineCross - c;
          const ex = H ? m.cx + pos : m.cx + crossPos + cp;
          const ey = H ? m.cy + crossPos + cp : m.cy + pos;
          const tolC = ai === 'b' ? 6 : 1.75;
          const dx = Math.abs(k._.r.left - ex);
          const dy = Math.abs(k._.r.top - ey);
          if ((H ? dx > 1.75 : dx > tolC) || (H ? dy > tolC : dy > 1.75)) ok = false;
          if (isFill && Math.abs(w - sz(k, true)) > 1.75) ok = false;
          pos += w + gap;
        }
        crossPos += lineCross + (st.cg || 0);
      }
    }
    if (!ok) {
      stats.fallback++;
      delete st.g;
      delete st.cg;
      delete st.wr;
      delete st.ai;
      delete st.jc;
      delete st.p;
      st.d = 'n';
      for (const k of m.kids) {
        k._.abs = 1;
        k._.forced = 1;
      }
      // children were sized for auto-layout: make them fixed; the frame itself can no longer hug
      for (const k of m.kids) k.z = k._.text ? (k.z[0] === 'F' ? 'X' : k.z[0]) + 'H' : fixZ(k);
      n.z = (n.z[0] === 'H' ? 'X' : n.z[0]) + (n.z[1] === 'H' ? 'X' : n.z[1]);
    }
  }
  function fixZ(k) {
    const z = k.z || 'XX';
    return (z[0] === 'F' ? 'X' : z[0]) + (z[1] === 'F' ? 'X' : z[1]);
  }
  function finish(n, parent) {
    const m = n._;
    const out = {};
    if (m.svg) out.v = n.v;
    else out.s = typeof n.s === 'number' ? n.s : sid(n.s);
    if (m.text) out.c = n.c;
    if (n.n) out.n = n.n;
    let z = n.z || 'XX';
    if (m.text && m.tr) out.tr = 1;
    if (m.ro) {
      out.ro = m.ro;
      out.ow = R(m.ow);
      out.oh = R(m.oh);
    }
    if (parent && (m.abs || parent.s.d === 'n')) {
      if (parent.s.d !== 'n') out.a = 1;
      out.x = R(m.r.left - parent._.r.left);
      out.y = R(m.r.top - parent._.r.top);
      z = m.text ? (z[0] === 'F' ? 'X' : z[0]) + 'H' : fixZ(n);
    }
    if (!parent || z[0] === 'X' || m.svg) out.w = m.text ? Math.ceil(m.r.width) + (m.lines > 1 ? 0 : 1) : parent && parent.s.wr && !m.abs ? ((stats.grid = (stats.grid || 0) + 1), (cur.a = 1), Math.floor(m.r.width)) : R(m.r.width);
    if (!parent || (z[1] === 'X' && !m.text) || m.svg) out.h = R(m.r.height);
    if (z !== 'XX') out.z = z;
    if (n.k && n.k.length && !m.text) out.k = n.k.map((k) => finish(k, n));
    return out;
  }
  function norm(n) {
    // styles of frames are objects until layout is known; make every node carry `_`
    if (!n._) n._ = {};
    if (n.k) n.k.forEach(norm);
  }
  const ZC = ['XX', 'XH', 'XF', 'HX', 'HH', 'HF', 'FX', 'FH', 'FF'];
  const N = [];
  const nameIx = (n) => {
    if (!n) return 0;
    let i = N.indexOf(n);
    if (i < 0) i = N.push(n) - 1;
    return i + 1;
  };
  const SO = () => S; // styles are final objects by now
  function passThrough(st) {
    for (const k of Object.keys(st)) if (k !== 'd' && k !== 'ai' && k !== 'jc') return false;
    return st.d === 'h' || st.d === 'v';
  }
  function collapse(n) {
    if (!n.k) return n;
    n.k = n.k.map(collapse);
    if (n.v !== undefined || n.c !== undefined || n.ro) return n;
    const st = SO()[n.s];
    if (n.k.length !== 1 || !passThrough(st)) return n;
    const c = n.k[0];
    if (c.a || c.x !== undefined || c.ro) return n;
    const wz = n.z || 'XX';
    const cz = c.z || 'XX';
    let z = '';
    for (const i of [0, 1]) {
      if (cz[i] === 'F') z += wz[i];
      else if (wz[i] === 'H') z += cz[i];
      else return n;
    }
    if (c.c !== undefined && z[1] !== 'H') return n; // text keeps its own height
    const out = { ...c, z };
    if (n.n && !c.n) out.n = n.n;
    if (z[0] === 'X' && cz[0] === 'F') out.w = n.w;
    if (z[1] === 'X' && cz[1] === 'F') out.h = n.h;
    if (z[0] !== 'X') delete out.w;
    if (z[1] !== 'X' && c.v === undefined) delete out.h;
    for (const k of ['a', 'x', 'y']) if (n[k] !== undefined) out[k] = n[k];
    if (z === 'XX') delete out.z;
    return out;
  }
  function encode(n, root) {
    const zc = ZC.indexOf(n.z || 'XX');
    let a;
    if (n.v !== undefined) a = [-1, zc, n.v, n.w || 0, n.h || 0];
    else if (n.c !== undefined) {
      a = [n.s, zc + (n.tr ? 9 : 0), n.c];
      if (n.w) a.push(n.w);
    } else {
      a = [n.s, zc, n.k ? n.k.map((k) => encode(k)) : 0, n.w || 0, n.h || 0, nameIx(n.n)];
      while (a.length > 2 && a[a.length - 1] === 0) a.pop();
    }
    const ex = {};
    for (const k of ['a', 'x', 'y', 'ro', 'ow', 'oh']) if (n[k] !== undefined) ex[k] = n[k];
    if (Object.keys(ex).length) a.push(ex);
    return a;
  }
  const D = [];
  const problems = [];
  let cur = {};
  for (const w of document.querySelectorAll('[data-fig]')) {
    const el = w.firstElementChild;
    if (!el) {
      problems.push('empty wrapper ' + w.getAttribute('data-fig'));
      continue;
    }
    const n = node(el);
    if (!n) {
      problems.push('invisible ' + w.getAttribute('data-fig') + ' ' + w.getAttribute('data-fig-props'));
      continue;
    }
    norm(n);
    let root = n;
    if (n._.text || n._.svg || n._.ro) {
      // a bare text or svg specimen: wrap it
      const r = n._.r;
      n._.abs = 1;
      root = { s: { d: 'n' }, k: [n], _: { r, kids: [], absK: [n], leafWrap: 1, css: getComputedStyle(el) } };
    }
    cur = {};
    layout(root);
    sizing(root, null);
    verify(root);
    let t = finish(root, null);
    t = encode(collapse(t), true);
    D.push({
      page: w.getAttribute('data-fig-page') || 'Components',
      group: w.getAttribute('data-fig-group') || '',
      fig: w.getAttribute('data-fig'),
      props: w.getAttribute('data-fig-props') || '',
      desc: w.getAttribute('data-fig-desc') || undefined,
      t,
      _a: cur.a || undefined,
    });
  }
  return { S, N, D, stats, problems };
})();
