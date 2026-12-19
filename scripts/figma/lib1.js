// jody-kit -> Figma builder, part 1: context, paints, text styles, tree builder, component sets.
// Stored in the file (shared plugin data) and loaded by each call: const L = await new AF('figma', src)(figma).
const L = {};
const ZC = ['XX', 'XH', 'XF', 'HX', 'HH', 'HF', 'FX', 'FH', 'FF'];
const WN = { 100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black' };
const MONO = { 400: 'Regular', 500: 'Medium', 600: 'Bold', 700: 'Bold', 800: 'ExtraBold' };
L.hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};
const h2 = (n) => Math.round(n * 255).toString(16).padStart(2, '0').toUpperCase();
const hx = (c) => '#' + h2(c.r) + h2(c.g) + h2(c.b) + (c.a === undefined || c.a >= 0.996 ? '' : h2(c.a));
const rgb = (h) => ({ r: parseInt(h.slice(1, 3), 16) / 255, g: parseInt(h.slice(3, 5), 16) / 255, b: parseInt(h.slice(5, 7), 16) / 255, a: h.length === 9 ? parseInt(h.slice(7, 9), 16) / 255 : 1 });
const PRI = {
  T: ['text/', 'state/', 'attention/', 'accent/acc-ink', 'brand/jody-ink', 'accent/'],
  F: ['surface/', 'state/', 'heat/', 'attention/', 'viz/', 'accent/', 'brand/', 'tone/'],
  K: ['line/', 'state/', 'attention/', 'viz/', 'accent/', 'text/'],
  V: ['viz/', 'heat/', 'state/', 'attention/', 'text/', 'line/', 'surface/', 'tone/', 'accent/'],
};
const LOW = ['look/', 'component/', 'cursor/', 'quadrant/', 'zone/', 'handle/', 'section/', 'focus/'];
const SC = { T: ['TEXT_FILL'], F: ['FRAME_FILL', 'SHAPE_FILL'], K: ['STROKE_COLOR'], V: ['SHAPE_FILL', 'STROKE_COLOR', 'FRAME_FILL'] };

L.init = async () => {
  if (L.ctx) return L.ctx;
  const ctx = { bound: 0, unbound: 0, miss: {}, warn: [], styleNew: 0, pick: {} };
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  const vars = await figma.variables.getLocalVariablesAsync();
  const byId = {};
  for (const v of vars) byId[v.id] = v;
  ctx.vars = vars;
  ctx.colorCol = cols.find((c) => c.name === 'Color');
  ctx.sizeCol = cols.find((c) => c.name === 'Size');
  ctx.hex = {};
  ctx.byName = {};
  for (const v of vars) ctx.byName[v.name] = v;
  if (ctx.colorCol) {
    const lm = ctx.colorCol.modes.find((m) => m.name === 'Light') || ctx.colorCol.modes[0];
    const dm = ctx.colorCol.modes.find((m) => m.name === 'Dark');
    ctx.light = lm.modeId;
    ctx.dark = dm && dm.modeId;
    for (const v of vars) {
      if (v.variableCollectionId !== ctx.colorCol.id || v.resolvedType !== 'COLOR') continue;
      let val = v.valuesByMode[ctx.light];
      let guard = 0;
      while (val && val.type === 'VARIABLE_ALIAS' && guard++ < 6) {
        const t = byId[val.id];
        val = t ? (t.valuesByMode[ctx.light] !== undefined ? t.valuesByMode[ctx.light] : Object.values(t.valuesByMode)[0]) : null;
      }
      if (!val || val.r === undefined) continue;
      const k = hx(val);
      (ctx.hex[k] = ctx.hex[k] || []).push(v);
    }
  }
  ctx.rad = {};
  if (ctx.sizeCol) {
    const order = ['radius/2xs', 'radius/xs', 'radius/sm', 'radius/base', 'radius/lg', 'radius/xl', 'radius/small', 'radius/card', 'radius/zone'];
    for (const nm of order) {
      const v = ctx.byName[nm];
      if (!v) continue;
      const val = Object.values(v.valuesByMode)[0];
      if (typeof val === 'number' && ctx.rad[val] === undefined) ctx.rad[val] = v;
    }
  }
  ctx.ts = {};
  for (const s of await figma.getLocalTextStylesAsync()) ctx.ts[s.name] = s;
  ctx.es = {};
  for (const s of await figma.getLocalEffectStylesAsync()) {
    const sig = s.effects.map((e) => [e.type === 'INNER_SHADOW' ? 'i' : 'd', e.offset ? e.offset.x : 0, e.offset ? e.offset.y : 0, e.radius, e.spread || 0].join(',')).join(';');
    if (!ctx.es[sig]) ctx.es[sig] = s;
  }
  const fonts = [];
  for (const st of ['Regular', 'Medium', 'SemiBold', 'Bold', 'ExtraBold', 'Italic', 'Light']) fonts.push({ family: 'Libre Franklin', style: st });
  for (const st of ['Regular', 'Medium', 'Bold']) fonts.push({ family: 'JetBrains Mono', style: st });
  fonts.push({ family: 'Inter', style: 'Regular' }, { family: 'Inter', style: 'Semi Bold' }, { family: 'Inter', style: 'Medium' });
  for (const f of fonts) {
    try {
      await figma.loadFontAsync(f);
    } catch (e) {
      ctx.warn.push('font ' + f.family + ' ' + f.style);
    }
  }
  L.ctx = ctx;
  return ctx;
};

L.varFor = (hex, role) => {
  const ctx = L.ctx;
  const key = hex + role;
  if (ctx.pick[key] !== undefined) return ctx.pick[key];
  let out = null;
  const rank = (v) => {
    const sc = v.scopes || [];
    const okScope = sc.includes('ALL_SCOPES') || sc.includes('ALL_FILLS') || SC[role].some((s) => sc.includes(s));
    let r = 60;
    const i = PRI[role].findIndex((p) => v.name.startsWith(p));
    if (i >= 0) r = i;
    if (LOW.some((p) => v.name.startsWith(p))) r = 80;
    if (!okScope) r += 100;
    return r;
  };
  const best = (list) => {
    if (!list || !list.length) return null;
    let b = null,
      br = 1e9;
    for (const v of list) {
      const r = rank(v);
      if (r < br) {
        br = r;
        b = v;
      }
    }
    return br < 200 ? b : null;
  };
  const exact = best(ctx.hex[hex]);
  if (exact) out = { v: exact, exact: true };
  else if (hex.length === 9) {
    const base = best(ctx.hex[hex.slice(0, 7)]);
    if (base) out = { v: base, exact: false };
  }
  ctx.pick[key] = out;
  return out;
};
L.paint = (hex, role) => {
  const ctx = L.ctx;
  const c = rgb(hex);
  let p = { type: 'SOLID', color: { r: c.r, g: c.g, b: c.b }, opacity: c.a };
  const hit = L.varFor(hex, role);
  if (hit) {
    p = figma.variables.setBoundVariableForPaint(p, 'color', hit.v);
    p = Object.assign({}, p, { opacity: hit.exact ? 1 : c.a });
    ctx.bound++;
  } else {
    ctx.unbound++;
    ctx.miss[hex] = (ctx.miss[hex] || 0) + 1;
  }
  return p;
};
L.gradient = (g) => {
  const stops = g.st.map(([h, pos]) => {
    const c = rgb(h);
    const s = { position: Math.max(0, Math.min(1, pos)), color: { r: c.r, g: c.g, b: c.b, a: c.a } };
    const hit = L.varFor(h.slice(0, 7), 'F');
    if (hit && hit.exact && c.a >= 0.996) {
      s.boundVariables = { color: { type: 'VARIABLE_ALIAS', id: hit.v.id } };
      L.ctx.bound++;
    }
    return s;
  });
  const t = { 180: [[0, 1, 0], [-1, 0, 1]], 0: [[0, -1, 1], [1, 0, 0]], 90: [[1, 0, 0], [0, 1, 0]], 270: [[-1, 0, 1], [0, -1, 1]] }[g.a] || [[0, 1, 0], [-1, 0, 1]];
  return { type: 'GRADIENT_LINEAR', gradientTransform: t, gradientStops: stops };
};
L.textStyle = async (st) => {
  const ctx = L.ctx;
  const wn = st.ff ? MONO[st.fw] || 'Regular' : WN[st.fw] || 'Regular';
  const name = 'Card text/' + st.fs + '/' + wn + ' ' + st.lh + (st.ls && st.ls !== -0.08 ? ' (' + st.ls + ')' : '') + (st.ff ? ' mono' : '') + (st.it ? ' italic' : '');
  if (ctx.ts[name]) return ctx.ts[name];
  const s = figma.createTextStyle();
  s.name = name;
  s.fontName = { family: st.ff ? 'JetBrains Mono' : 'Libre Franklin', style: st.it && !st.ff ? (wn === 'Regular' ? 'Italic' : wn + ' Italic') : wn };
  s.fontSize = st.fs;
  s.lineHeight = { unit: 'PIXELS', value: st.lh };
  s.letterSpacing = { unit: 'PIXELS', value: st.ls || 0 };
  ctx.ts[name] = s;
  ctx.styleNew++;
  return s;
};

L.dec = (a, N) => {
  const last = a[a.length - 1];
  const ex = last && typeof last === 'object' && !Array.isArray(last) ? last : null;
  const b = ex ? a.slice(0, -1) : a;
  let n;
  if (b[0] === -1) n = { v: b[2], w: b[3], h: b[4], z: ZC[b[1]] };
  else if (typeof b[2] === 'string') n = { s: b[0], c: b[2], z: ZC[b[1] % 9], tr: b[1] >= 9 ? 1 : 0, w: b[3] };
  else n = { s: b[0], z: ZC[b[1]], k: b[2] ? b[2] : null, w: b[3] || 0, h: b[4] || 0, n: b[5] ? N[b[5] - 1] : '' };
  if (ex) Object.assign(n, ex);
  return n;
};
const setSizing = (node, axis, mode) => {
  try {
    if (axis === 'w') node.layoutSizingHorizontal = mode;
    else node.layoutSizingVertical = mode;
  } catch (e) {
    L.ctx.warn.length < 30 && L.ctx.warn.push('sizing ' + mode + ' ' + node.name + ': ' + String(e.message).slice(0, 60));
  }
};

// Build one node (and its subtree). Returns the Figma node; the caller appends it and applies fill sizing and position.
L.make = async (a, S, N) => {
  const ctx = L.ctx;
  if (a[0] === '$') a = L.TT[a[1]];
  const n = L.dec(a, N);
  if (n.v !== undefined) {
    const f = figma.createNodeFromSvg(n.v);
    f.name = 'vector';
    f.fills = [];
    f.clipsContent = false;
    if (n.w && n.h && (Math.abs(f.width - n.w) > 0.5 || Math.abs(f.height - n.h) > 0.5)) f.resize(n.w, n.h);
    for (const q of f.findAll((x) => 'fills' in x && x.type !== 'FRAME' && x.type !== 'GROUP')) {
      for (const prop of ['fills', 'strokes']) {
        const list = q[prop];
        if (!Array.isArray(list) || !list.length) continue;
        let changed = false;
        const next = list.map((p) => {
          if (p.type !== 'SOLID') return p;
          const hit = L.varFor(hx(p.color), 'V');
          if (!hit) {
            ctx.unbound++;
            const k = hx(p.color);
            ctx.miss[k] = (ctx.miss[k] || 0) + 1;
            return p;
          }
          changed = true;
          ctx.bound++;
          const np = figma.variables.setBoundVariableForPaint(p, 'color', hit.v);
          return Object.assign({}, np, { opacity: p.opacity === undefined ? 1 : p.opacity });
        });
        if (changed) q[prop] = next;
      }
    }
    return { node: f, n };
  }
  const st = S[n.s];
  if (st.t) {
    const t = figma.createText();
    const sty = await L.textStyle(st);
    t.fontName = sty.fontName;
    await t.setTextStyleIdAsync(sty.id);
    t.characters = n.c;
    t.fills = [L.paint(st.c || '#000000', 'T')];
    if (st.al) t.textAlignHorizontal = st.al === 'c' ? 'CENTER' : 'RIGHT';
    if (st.td) t.textDecoration = st.td === 'u' ? 'UNDERLINE' : 'STRIKETHROUGH';
    if (n.z[0] === 'H') t.textAutoResize = 'WIDTH_AND_HEIGHT';
    else {
      t.textAutoResize = 'HEIGHT';
      if (n.w) t.resize(n.w, t.height);
      if (n.tr) {
        t.textTruncation = 'ENDING';
        t.maxLines = 1;
      }
    }
    return { node: t, n };
  }
  const f = figma.createFrame();
  if (n.n) f.name = n.n;
  const fills = [];
  if (st.f) fills.push(L.paint(st.f, 'F'));
  if (st.gr) fills.push(L.gradient(st.gr));
  f.fills = fills;
  const auto = st.d === 'h' || st.d === 'v';
  if (auto) {
    f.layoutMode = st.d === 'h' ? 'HORIZONTAL' : 'VERTICAL';
    f.itemSpacing = st.g || 0;
    const p = st.p === undefined ? [0, 0, 0, 0] : Array.isArray(st.p) ? st.p : [st.p, st.p, st.p, st.p];
    f.paddingTop = p[0];
    f.paddingRight = p[1];
    f.paddingBottom = p[2];
    f.paddingLeft = p[3];
    f.primaryAxisAlignItems = { a: 'MIN', c: 'CENTER', e: 'MAX', sb: 'SPACE_BETWEEN' }[st.jc || 'a'];
    f.counterAxisAlignItems = { a: 'MIN', c: 'CENTER', e: 'MAX', b: 'BASELINE', s: 'MIN' }[st.ai || 's'];
    if (st.wr) {
      f.layoutWrap = 'WRAP';
      f.counterAxisSpacing = st.cg || 0;
    }
  }
  if (st.st) {
    f.strokes = [L.paint(st.st, 'K')];
    f.strokeAlign = 'INSIDE';
    if (Array.isArray(st.sw)) {
      f.strokeTopWeight = st.sw[0];
      f.strokeRightWeight = st.sw[1];
      f.strokeBottomWeight = st.sw[2];
      f.strokeLeftWeight = st.sw[3];
    } else f.strokeWeight = st.sw;
    if (st.da) f.dashPattern = [4, 4];
    if (auto) f.strokesIncludedInLayout = true;
  }
  if (st.r !== undefined) {
    const r = Array.isArray(st.r) ? st.r : [st.r, st.r, st.r, st.r];
    const keys = ['topLeftRadius', 'topRightRadius', 'bottomRightRadius', 'bottomLeftRadius'];
    keys.forEach((k, i) => {
      f[k] = r[i];
      const rv = ctx.rad[r[i]];
      if (rv)
        try {
          f.setBoundVariable(k, rv);
        } catch (e) {}
    });
  }
  f.clipsContent = !!st.cl;
  if (st.o !== undefined) f.opacity = st.o;
  if (st.sh) {
    const sig = st.sh.map((e) => [e.i ? 'i' : 'd', e.x, e.y, e.b, e.s].join(',')).join(';');
    if (ctx.es[sig]) await f.setEffectStyleIdAsync(ctx.es[sig].id);
    else
      f.effects = st.sh.map((e) => {
        const c = rgb(e.c);
        return { type: e.i ? 'INNER_SHADOW' : 'DROP_SHADOW', color: { r: c.r, g: c.g, b: c.b, a: c.a }, offset: { x: e.x, y: e.y }, radius: e.b, spread: e.s, visible: true, blendMode: 'NORMAL' };
      });
  }
  f.resize(Math.max(0.01, n.w || 10), Math.max(0.01, n.h || 10));
  for (const ka of n.k || []) {
    const { node: c, n: k } = await L.make(ka, S, N);
    f.appendChild(c);
    if (k.ro) {
      if (auto) c.layoutPositioning = 'ABSOLUTE';
      c.resize(k.ow, k.oh);
      const th = (k.ro * Math.PI) / 180;
      const co = Math.cos(th),
        si = Math.sin(th);
      const cx = (k.x || 0) + (k.w || k.ow) / 2,
        cy = (k.y || 0) + (k.h || k.oh) / 2;
      c.relativeTransform = [
        [co, -si, cx - (co * k.ow) / 2 + (si * k.oh) / 2],
        [si, co, cy - (si * k.ow) / 2 - (co * k.oh) / 2],
      ];
      continue;
    }
    if (k.a || !auto) {
      if (auto) c.layoutPositioning = 'ABSOLUTE';
      c.x = k.x || 0;
      c.y = k.y || 0;
      continue;
    }
    if (k.z[0] === 'F') setSizing(c, 'w', 'FILL');
    if (k.z[1] === 'F') setSizing(c, 'h', 'FILL');
  }
  if (auto) {
    setSizing(f, 'w', n.z[0] === 'H' ? 'HUG' : 'FIXED');
    setSizing(f, 'h', n.z[1] === 'H' ? 'HUG' : 'FIXED');
  }
  return { node: f, n };
};

const parseProps = (s) => s.split(',').map((x) => x.trim()).filter(Boolean).map((x) => {
  const i = x.indexOf('=');
  return [x.slice(0, i).trim(), x.slice(i + 1).trim()];
});
L.page = async (name) => {
  let p = figma.root.children.find((x) => x.name === name);
  if (!p) {
    p = figma.createPage();
    p.name = name;
  }
  await figma.setCurrentPageAsync(p);
  return p;
};
L.section = (page, name) => {
  let s = page.children.find((x) => x.type === 'SECTION' && x.name === name);
  if (s) return s;
  s = figma.createSection();
  s.name = name;
  let y = 0;
  for (const c of page.children) if (c !== s) y = Math.max(y, c.y + c.height + 240);
  s.x = 0;
  s.y = y;
  s.resizeWithoutConstraints(400, 200);
  return s;
};
const label = (text, size, weight) => {
  const t = figma.createText();
  t.fontName = { family: 'Inter', style: weight || 'Semi Bold' };
  t.fontSize = size || 14;
  t.characters = text;
  t.fills = [L.paint('#0A0A0A', 'T')];
  return t;
};
L.label = label;
// D: [{ page, group, fig, props, desc, t }]. One page per call. Sets that already exist are skipped, so a resend is safe.
// Trees arrive flat (preorder; a frame's third field is its number of children) and are nested here.
L.read = (F, pos) => {
  const it = F[pos];
  if (it[0] === '$' || it[0] === -1 || typeof it[2] === 'string') return [it, pos + 1];
  const kids = [];
  let p = pos + 1;
  for (let i = 0; i < (it[2] || 0); i++) {
    const r = L.read(F, p);
    kids.push(r[0]);
    p = r[1];
  }
  const a = it.slice();
  a[2] = kids.length ? kids : 0;
  return [a, p];
};
L.run = async (S, N, D, H, TT) => {
  const t0 = Date.now();
  TT = TT || [];
  if (H !== undefined && L.hash(JSON.stringify([S, N, D, TT])) !== H) throw new Error('HASH_MISMATCH: the data differs from the file it was copied from. Nothing was changed. Send this chunk again, exactly.');
  L.TT = TT.map((f) => L.read(f, 0)[0]);
  for (const d of D) {
    const r = L.read(d.t, 0);
    if (r[1] !== d.t.length) throw new Error('BAD_TREE: ' + d.fig + ' ' + d.props + ' (' + r[1] + ' of ' + d.t.length + ' items read). Nothing was changed. Send this chunk again, exactly.');
    d.t = r[0];
  }
  const ctx = await L.init();
  const page = await L.page(D[0].page);
  const out = { page: page.name, pageId: page.id, sets: [], skipped: [] };
  const groups = [];
  for (const d of D) {
    let g = groups.find((x) => x.name === d.group);
    if (!g) groups.push((g = { name: d.group, sets: [] }));
    let s = g.sets.find((x) => x.fig === d.fig);
    if (!s) g.sets.push((s = { fig: d.fig, items: [] }));
    s.items.push(d);
  }
  for (const g of groups) {
    const sec = L.section(page, g.name || 'Other');
    let y = 80;
    let maxW = 400;
    for (const c of sec.children) {
      y = Math.max(y, c.y + c.height + 96);
      maxW = Math.max(maxW, c.x + c.width + 80);
    }
    for (const set of g.sets) {
      if (sec.children.some((c) => (c.type === 'COMPONENT_SET' || c.type === 'COMPONENT') && c.name === set.fig)) {
        out.skipped.push(set.fig);
        continue;
      }
      const comps = [];
      for (const d of set.items) {
        const { node } = await L.make(d.t, S, N);
        sec.appendChild(node);
        const comp = figma.createComponentFromNode(node);
        comp.name = set.items.length > 1 ? parseProps(d.props).map(([k, v]) => k + '=' + v).join(', ') : set.fig;
        comps.push({ comp, props: parseProps(d.props) });
      }
      const title = label(set.fig, 18);
      sec.appendChild(title);
      title.x = 80;
      title.y = y;
      y += 40;
      let top;
      const desc = (set.items.find((d) => d.desc) || {}).desc;
      if (comps.length === 1) {
        top = comps[0].comp;
        top.x = 80;
        top.y = y;
        if (desc) top.description = desc;
      } else {
        const cs = figma.combineAsVariants(comps.map((c) => c.comp), sec);
        cs.name = set.fig;
        if (desc) cs.description = desc;
        const two = comps[0].props.length >= 2;
        const colVals = [];
        const rowVals = [];
        for (const c of comps) {
          const cv = c.props[0] ? c.props[0][1] : '';
          const rv = two ? c.props.slice(1).map((p) => p[1]).join('|') : '';
          if (!colVals.includes(cv)) colVals.push(cv);
          if (!rowVals.includes(rv)) rowVals.push(rv);
        }
        const P = 32,
          G = 40;
        let cells;
        if (two) cells = comps.map((c) => [colVals.indexOf(c.props[0][1]), rowVals.indexOf(c.props.slice(1).map((p) => p[1]).join('|'))]);
        else {
          // one property: flow into rows about 1800 wide
          cells = [];
          let cx = 0,
            col = 0,
            row = 0;
          for (const c of comps) {
            if (col > 0 && cx + c.comp.width > 1800) {
              col = 0;
              row++;
              cx = 0;
            }
            cells.push([col, row]);
            cx += c.comp.width + G;
            col++;
          }
        }
        const nCols = Math.max(...cells.map((c) => c[0])) + 1;
        const nRows = Math.max(...cells.map((c) => c[1])) + 1;
        const cw = new Array(nCols).fill(0);
        const rh = new Array(nRows).fill(0);
        comps.forEach((c, i) => {
          if (two) cw[cells[i][0]] = Math.max(cw[cells[i][0]], c.comp.width);
          rh[cells[i][1]] = Math.max(rh[cells[i][1]], c.comp.height);
        });
        if (two) {
          comps.forEach((c, i) => {
            c.comp.x = P + cw.slice(0, cells[i][0]).reduce((a, b) => a + b + G, 0);
            c.comp.y = P + rh.slice(0, cells[i][1]).reduce((a, b) => a + b + G, 0);
          });
        } else {
          const xs = {};
          comps.forEach((c, i) => {
            const r = cells[i][1];
            xs[r] = xs[r] === undefined ? P : xs[r];
            c.comp.x = xs[r];
            c.comp.y = P + rh.slice(0, r).reduce((a, b) => a + b + G, 0);
            xs[r] += c.comp.width + G;
          });
        }
        let W = 0,
          Hh = 0;
        for (const c of comps) {
          W = Math.max(W, c.comp.x + c.comp.width);
          Hh = Math.max(Hh, c.comp.y + c.comp.height);
        }
        cs.resizeWithoutConstraints(W + P, Hh + P);
        cs.fills = [];
        cs.strokes = [{ type: 'SOLID', color: { r: 0.592, g: 0.278, b: 1 } }];
        cs.strokeWeight = 1;
        cs.dashPattern = [10, 5];
        cs.cornerRadius = 5;
        cs.x = 80;
        cs.y = y;
        top = cs;
      }
      y += top.height + 96;
      maxW = Math.max(maxW, top.x + top.width + 80);
      out.sets.push({ g: g.name, name: set.fig, id: top.id, type: top.type, n: comps.length, w: Math.round(top.width), h: Math.round(top.height) });
    }
    sec.resizeWithoutConstraints(maxW, y);
    // keep sections from overlapping after they grow
    const secs = page.children.filter((c) => c.type === 'SECTION').sort((a, b) => a.y - b.y);
    let cy = secs.length ? secs[0].y : 0;
    for (const s of secs) {
      if (s.y < cy) s.y = cy;
      cy = s.y + s.height + 240;
    }
  }
  out.bound = ctx.bound;
  out.unbound = ctx.unbound;
  out.miss = Object.entries(ctx.miss).sort((a, b) => b[1] - a[1]).slice(0, 12);
  out.newTextStyles = ctx.styleNew;
  out.warn = ctx.warn.slice(0, 12);
  out.ms = Date.now() - t0;
  return out;
};
