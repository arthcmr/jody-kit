// Ported from jody-app lib/designVars.test.js (node:test) to Vitest; the storage-backed setDesign/design() became pure values,
// and applyDesignVars is covered against a real element.
import { describe, expect, it } from 'vitest';
import { applyDesignVars, BUILTIN_SIZES, cleanDesign, DESIGN_DEF, sizeHook, sizeOf } from './designVars';

describe('cleanDesign', () => {
  it('fills defaults and drops bad values', () => {
    const v = cleanDesign({
      radCard: 40,
      cardIn: 'x',
      fadeOn: 'yes',
      sizes: { sticky: { w: 200, h: 140 }, 'bad key!': { w: 10, h: 10 }, doc: { w: 5, h: 5 } },
    });
    expect(v.radCard).toBe(40);
    expect(v.cardIn).toBe(DESIGN_DEF.cardIn);
    expect(v.fadeOn).toBe(true);
    expect(v.sizes).toEqual({ sticky: { w: 200, h: 140 } });
  });
  it('accepts a negative tilt and clamps other numbers at zero', () => {
    const v = cleanDesign({ inTilt: -2, radCard: -5 });
    expect(v.inTilt).toBe(-2);
    expect(v.radCard).toBe(0);
  });
  it('survives null and non-objects', () => {
    expect(cleanDesign(null)).toEqual(cleanDesign({}));
    expect(cleanDesign('x')).toEqual(cleanDesign({}));
    expect(cleanDesign({ sizes: 3 }).sizes).toEqual({});
  });
});

describe('sizes', () => {
  it('a new item at its built-in size takes your size; others keep theirs', () => {
    const mine = cleanDesign({ ...DESIGN_DEF, sizes: { sticky: { w: 220, h: 150 } } });
    const b = BUILTIN_SIZES.sticky!;
    expect(sizeHook({ type: 'sticky', w: b.w, h: b.h }, mine)).toEqual({ w: 220, h: 150 });
    expect(sizeHook({ type: 'sticky', w: 300, h: 300 }, mine)).toBeNull(); // resized copy
    expect(sizeHook({ type: 'sticky', size: 'small', w: b.w, h: b.h }, mine)).toBeNull(); // a step
    expect(sizeHook({ type: 'doc', w: 440, h: 560 }, mine)).toBeNull(); // not set
    expect(sizeOf('sticky', mine)).toEqual({ w: 220, h: 150 });
    expect(sizeOf('doc', mine)).toEqual({ w: 440, h: 560 });
    expect(sizeOf('nope', mine)).toBeNull();
    expect(cleanDesign({ ...DESIGN_DEF }).sizes).toEqual({});
  });
});

describe('applyDesignVars', () => {
  it('writes the variables and attributes on the target and nothing else', () => {
    const el = document.createElement('div');
    applyDesignVars(
      el,
      cleanDesign({
        radCard: 30,
        tsBody: 110,
        fadeOn: false,
        shA: 10,
        inScale: 3,
        inTilt: -1,
        restShadow: true,
        hovShadow: false,
        hintSize: 80,
      }),
    );
    const get = (k: string) => el.style.getPropertyValue(k);
    expect(get('--rad-card')).toBe('30px');
    expect(get('--ts-body')).toBe('1.1');
    expect(get('--fade-h')).toBe('0px');
    expect(get('--sh-a')).toBe('0.1');
    expect(get('--in-scale')).toBe('1.03');
    expect(get('--in-tilt')).toBe('-1deg');
    expect(get('--hint-k')).toBe('0.8');
    expect(el.dataset.fade).toBe('off');
    expect(el.dataset.rest).toBe('stroke shadow');
    expect(el.dataset.hover).toBe('inner');
    expect(el.dataset.linkhint).toBe('on');
  });
  it('the defaults reproduce the values in tokens.css', () => {
    const el = document.createElement('div');
    applyDesignVars(el);
    expect(el.style.getPropertyValue('--rad-zone')).toBe('32px');
    expect(el.style.getPropertyValue('--card-in-op')).toBe('1');
    expect(el.style.getPropertyValue('--in-scale')).toBe('1.02');
    expect(el.style.getPropertyValue('--sh-y')).toBe('12px');
    expect(el.dataset.rest).toBe('stroke');
  });
});
