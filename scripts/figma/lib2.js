// jody-kit -> Figma builder, part 2: variables, styles, the Tokens page, dark previews, audit.
// Appended to part 1 (shares L, rgb, hx, label).

// T: { collections: [{ name, modes: [..], vars: [[name, type C|F|S, scopes[], css, values[], aliasCss?, description?]] }], text: [[name, family, style, size, lh, ls]], effects: [[name, [[x,y,blur,spread,hex,inset?]..]]] }
L.tokens = async (T, H) => {
  if (H !== undefined && L.hash(JSON.stringify(T)) !== H) throw new Error('HASH_MISMATCH: the data differs from the file it was copied from. Nothing was changed. Send this chunk again, exactly.');
  const out = { collections: [], created: 0, updated: 0, aliased: 0, text: 0, effects: 0, warn: [] };
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  const all = await figma.variables.getLocalVariablesAsync();
  const byCss = {};
  const made = [];
  const TY = { C: 'COLOR', F: 'FLOAT', S: 'STRING' };
  for (const c of T.collections) {
    let col = cols.find((x) => x.name === c.name);
    if (!col) {
      col = figma.variables.createVariableCollection(c.name);
      col.renameMode(col.modes[0].modeId, c.modes[0]);
    }
    for (const m of c.modes) if (!col.modes.find((x) => x.name === m)) col.addMode(m);
    const modeIds = c.modes.map((m) => col.modes.find((x) => x.name === m).modeId);
    for (const row of c.vars) {
      const [name, ty, scopes, css, values] = row;
      let v = all.find((x) => x.variableCollectionId === col.id && x.name === name);
      if (!v) {
        v = figma.variables.createVariable(name, col, TY[ty]);
        out.created++;
      } else out.updated++;
      try {
        v.scopes = scopes;
      } catch (e) {
        v.scopes = [];
        out.warn.push('scopes ' + name);
      }
      if (css && css.startsWith('--')) v.setVariableCodeSyntax('WEB', 'var(' + css + ')');
      if (row[6]) v.description = row[6];
      values.forEach((val, i) => {
        v.setValueForMode(modeIds[i], ty === 'C' ? rgb(val) : val);
      });
      if (css) byCss[css] = { v, values, modeIds };
      made.push({ v, row, modeIds });
    }
    out.collections.push({ name: col.name, id: col.id, modes: col.modes.map((m) => m.name), vars: c.vars.length });
  }
  // aliases: only where every mode resolves to the same value as the target
  for (const m of made) {
    const target = m.row[5] && byCss[m.row[5]];
    if (!target || target.v === m.v) continue;
    if (target.v.variableCollectionId !== m.v.variableCollectionId) continue;
    if (JSON.stringify(target.values) !== JSON.stringify(m.row[4])) continue;
    try {
      for (const id of m.modeIds) m.v.setValueForMode(id, { type: 'VARIABLE_ALIAS', id: target.v.id });
      out.aliased++;
    } catch (e) {
      out.warn.push('alias ' + m.row[0]);
    }
  }
  const have = await figma.getLocalTextStylesAsync();
  for (const [name, family, style, size, lh, ls] of T.text || []) {
    let s = have.find((x) => x.name === name);
    try {
      await figma.loadFontAsync({ family, style });
      if (!s) s = figma.createTextStyle();
      s.name = name;
      s.fontName = { family, style };
      s.fontSize = size;
      s.lineHeight = { unit: 'PIXELS', value: lh };
      s.letterSpacing = { unit: 'PIXELS', value: ls || 0 };
      out.text++;
    } catch (e) {
      out.warn.push('text ' + name + ' ' + String(e.message).slice(0, 50));
    }
  }
  const haveE = await figma.getLocalEffectStylesAsync();
  for (const [name, layers] of T.effects || []) {
    let s = haveE.find((x) => x.name === name);
    if (!s) s = figma.createEffectStyle();
    s.name = name;
    s.effects = layers.map(([x, y, b, sp, hex, inset]) => {
      const c = rgb(hex);
      return { type: inset ? 'INNER_SHADOW' : 'DROP_SHADOW', color: { r: c.r, g: c.g, b: c.b, a: c.a }, offset: { x, y }, radius: b, spread: sp, visible: true, blendMode: 'NORMAL' };
    });
    out.effects++;
  }
  L.ctx = null;
  return out;
};

const row = (dir, gap, pad) => {
  const f = figma.createAutoLayout(dir === 'h' ? 'HORIZONTAL' : 'VERTICAL');
  f.itemSpacing = gap || 0;
  f.paddingTop = f.paddingBottom = f.paddingLeft = f.paddingRight = pad || 0;
  f.fills = [];
  return f;
};
const mute = (text, size) => {
  const t = L.label(text, size || 11, 'Regular');
  t.fills = [L.paint('#5C5C5C', 'T')];
  return t;
};
// The Tokens page: every variable drawn from the variable itself, in Light and in Dark.
L.tokenPage = async (part) => {
  const ctx = await L.init();
  const page = await L.page('Tokens');
  const out = { pageId: page.id, made: [] };
  const exists = (name) => page.children.some((c) => c.type === 'SECTION' && c.name === name);
  const place = (sec, inner) => {
    sec.appendChild(inner);
    inner.x = 80;
    inner.y = 80;
    sec.resizeWithoutConstraints(inner.width + 160, inner.height + 160);
    out.made.push({ name: sec.name, id: sec.id, w: Math.round(sec.width), h: Math.round(sec.height) });
  };
  if (part === 'color') {
    for (const mode of ['Light', 'Dark']) {
      const name = 'Color · ' + mode;
      if (exists(name)) continue;
      const sec = L.section(page, name);
      const wrap = row('v', 40, 40);
      wrap.name = name;
      wrap.cornerRadius = 24;
      wrap.fills = [L.paint('#F2F2F2', 'F')];
      const groups = {};
      for (const v of ctx.vars) {
        if (v.variableCollectionId !== ctx.colorCol.id || v.resolvedType !== 'COLOR') continue;
        const g = v.name.split('/')[0];
        (groups[g] = groups[g] || []).push(v);
      }
      for (const g of Object.keys(groups)) {
        const box = row('v', 12, 0);
        box.name = g;
        const h = L.label(g, 16);
        box.appendChild(h);
        const grid = row('h', 16, 0);
        grid.layoutWrap = 'WRAP';
        grid.counterAxisSpacing = 16;
        grid.resize(1480, 10);
        grid.layoutSizingHorizontal = 'FIXED';
        grid.layoutSizingVertical = 'HUG';
        box.appendChild(grid);
        for (const v of groups[g]) {
          const cell = row('h', 10, 8);
          cell.name = v.name;
          cell.counterAxisAlignItems = 'CENTER';
          cell.cornerRadius = 10;
          cell.fills = [L.paint('#FFFFFF', 'F')];
          cell.resize(280, 10);
          cell.layoutSizingHorizontal = 'FIXED';
          cell.layoutSizingVertical = 'HUG';
          const sw = figma.createRectangle();
          sw.resize(36, 36);
          sw.cornerRadius = 8;
          sw.fills = [figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', v)];
          sw.strokes = [L.paint('#E3E3E3', 'K')];
          sw.strokeWeight = 1;
          sw.strokeAlign = 'INSIDE';
          cell.appendChild(sw);
          const tx = row('v', 2, 0);
          const a = L.label(v.name.split('/').slice(1).join('/') || v.name, 12, 'Medium');
          const cs = v.codeSyntax && v.codeSyntax.WEB ? v.codeSyntax.WEB : '';
          const b = mute(cs, 10);
          tx.appendChild(a);
          tx.appendChild(b);
          cell.appendChild(tx);
          grid.appendChild(cell);
        }
        wrap.appendChild(box);
      }
      place(sec, wrap);
      if (ctx.dark && mode === 'Dark') wrap.setExplicitVariableModeForCollection(ctx.colorCol, ctx.dark);
      else wrap.setExplicitVariableModeForCollection(ctx.colorCol, ctx.light);
    }
  }
  if (part === 'type') {
    if (!exists('Type')) {
      const sec = L.section(page, 'Type');
      const wrap = row('v', 14, 40);
      wrap.name = 'Type';
      wrap.cornerRadius = 24;
      wrap.fills = [L.paint('#FFFFFF', 'F')];
      const styles = (await figma.getLocalTextStylesAsync()).slice().sort((a, b) => (a.name.split('/')[0] === b.name.split('/')[0] ? a.fontSize - b.fontSize : a.name < b.name ? -1 : 1));
      for (const s of styles) {
        const r = row('h', 24, 0);
        r.name = s.name;
        r.counterAxisAlignItems = 'CENTER';
        const meta = mute(s.name + '  ·  ' + s.fontSize + '/' + (s.lineHeight.value || 'auto') + ' ' + s.fontName.style, 11);
        meta.textAutoResize = 'HEIGHT';
        meta.resize(360, meta.height);
        r.appendChild(meta);
        const t = figma.createText();
        await figma.loadFontAsync(s.fontName);
        t.fontName = s.fontName;
        await t.setTextStyleIdAsync(s.id);
        t.characters = 'Runway is 16.5 months, 2.4 fewer than last month';
        t.fills = [L.paint('#0A0A0A', 'T')];
        r.appendChild(t);
        wrap.appendChild(r);
      }
      place(sec, wrap);
    }
  }
  if (part === 'other') {
    if (!exists('Size, layer, motion and effects')) {
      const sec = L.section(page, 'Size, layer, motion and effects');
      const wrap = row('h', 64, 40);
      wrap.name = 'Other tokens';
      wrap.cornerRadius = 24;
      wrap.fills = [L.paint('#FFFFFF', 'F')];
      const cols = await figma.variables.getLocalVariableCollectionsAsync();
      for (const c of cols) {
        if (c.name === 'Color' || c.name === 'Variable collection') continue;
        const box = row('v', 8, 0);
        box.name = c.name;
        box.appendChild(L.label(c.name + ' (' + c.modes.map((m) => m.name).join(', ') + ')', 16));
        for (const v of ctx.vars) {
          if (v.variableCollectionId !== c.id) continue;
          const r = row('h', 12, 0);
          r.name = v.name;
          r.counterAxisAlignItems = 'CENTER';
          const val = v.valuesByMode[c.modes[0].modeId];
          if (v.name.startsWith('radius/') && typeof val === 'number') {
            const sq = figma.createRectangle();
            sq.resize(36, 36);
            sq.fills = [L.paint('#F5F5F4', 'F')];
            sq.strokes = [L.paint('#A3A3A3', 'K')];
            sq.strokeWeight = 1;
            sq.cornerRadius = Math.min(val, 18);
            try {
              for (const k of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius']) sq.setBoundVariable(k, v);
            } catch (e) {}
            r.appendChild(sq);
          }
          const nm = L.label(v.name, 12, 'Medium');
          nm.textAutoResize = 'HEIGHT';
          nm.resize(220, nm.height);
          r.appendChild(nm);
          r.appendChild(mute(typeof val === 'object' ? 'alias' : String(val), 11));
          box.appendChild(r);
        }
        wrap.appendChild(box);
      }
      const fx = row('v', 24, 0);
      fx.name = 'Effects';
      fx.appendChild(L.label('Effect styles', 16));
      for (const s of await figma.getLocalEffectStylesAsync()) {
        const card = row('v', 0, 16);
        card.name = s.name;
        card.resize(220, 80);
        card.layoutSizingHorizontal = 'FIXED';
        card.layoutSizingVertical = 'FIXED';
        card.cornerRadius = 12;
        card.fills = [L.paint('#FFFFFF', 'F')];
        await card.setEffectStyleIdAsync(s.id);
        card.appendChild(L.label(s.name, 12, 'Medium'));
        fx.appendChild(card);
      }
      wrap.appendChild(fx);
      place(sec, wrap);
    }
  }
  return out;
};

// Beside each component set on a page: the first variant in Dark, to show the variables at work.
L.dark = async (pageName, from, to) => {
  const ctx = await L.init();
  const page = await L.page(pageName);
  const out = { made: 0, skipped: 0 };
  let i = -1;
  for (const sec of page.children.filter((c) => c.type === 'SECTION')) {
    for (const c of sec.children.slice()) {
      if (c.type !== 'COMPONENT_SET' && c.type !== 'COMPONENT') continue;
      i++;
      if (i < (from || 0) || (to !== undefined && i >= to)) continue;
      const name = 'Dark · ' + c.name;
      if (sec.children.some((x) => x.name === name)) {
        out.skipped++;
        continue;
      }
      const comp = c.type === 'COMPONENT_SET' ? c.defaultVariant : c;
      const f = row('v', 12, 32);
      f.name = name;
      f.cornerRadius = 24;
      f.fills = [L.paint('#F2F2F2', 'F')];
      const cap = mute('Dark', 11);
      f.appendChild(cap);
      f.appendChild(comp.createInstance());
      sec.appendChild(f);
      f.x = c.x + c.width + 64;
      f.y = c.y;
      f.setExplicitVariableModeForCollection(ctx.colorCol, ctx.dark);
      out.made++;
      if (f.x + f.width + 80 > sec.width) sec.resizeWithoutConstraints(f.x + f.width + 80, sec.height);
    }
  }
  return out;
};

// Count what is on a page and how much of it is bound to variables and styles.
L.audit = async (pageName) => {
  const page = await L.page(pageName);
  const out = { page: pageName, pageId: page.id, sections: [], sets: 0, components: 0, variants: 0, instances: 0, text: 0, textStyled: 0, paints: 0, paintsBound: 0, unboundTop: [] };
  const miss = {};
  for (const sec of page.children.filter((c) => c.type === 'SECTION')) {
    const s = { name: sec.name, id: sec.id, sets: [] };
    for (const c of sec.children) {
      if (c.type === 'COMPONENT_SET') {
        out.sets++;
        out.variants += c.children.length;
        s.sets.push([c.name, c.children.length, c.id]);
      } else if (c.type === 'COMPONENT') {
        out.components++;
        s.sets.push([c.name, 1, c.id]);
      }
    }
    out.sections.push(s);
  }
  const nodes = page.findAll(() => true);
  for (const n of nodes) {
    if (n.type === 'INSTANCE') out.instances++;
    if (n.type === 'TEXT') {
      out.text++;
      if (n.textStyleId && n.textStyleId !== figma.mixed) out.textStyled++;
    }
    for (const prop of ['fills', 'strokes']) {
      const list = n[prop];
      if (!Array.isArray(list)) continue;
      const bv = (n.boundVariables && n.boundVariables[prop]) || [];
      list.forEach((p, i) => {
        if (p.type !== 'SOLID' || p.visible === false) return;
        out.paints++;
        if (bv[i] || (p.boundVariables && p.boundVariables.color)) out.paintsBound++;
        else {
          const k = hx(p.color);
          miss[k] = (miss[k] || 0) + 1;
        }
      });
    }
  }
  out.nodes = nodes.length;
  out.unboundTop = Object.entries(miss).sort((a, b) => b[1] - a[1]).slice(0, 15);
  return out;
};
return L;
