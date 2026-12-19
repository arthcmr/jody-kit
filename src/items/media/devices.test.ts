import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DEVICE,
  DESKTOPS,
  MOBILES,
  deviceById,
  deviceKind,
  fit,
  groupsOf,
  hostOf,
  webUrl,
  windowFor,
} from './devices';

describe('device presets', () => {
  it('has the five families', () => {
    expect(groupsOf(DESKTOPS)).toEqual(['Fits the window', 'Laptops', 'Monitors']);
    expect(groupsOf(MOBILES)).toEqual(['Mobile', 'Foldables', 'Tablets']);
    expect(DESKTOPS).toHaveLength(9);
    expect(MOBILES).toHaveLength(16);
  });
  it('has unique ids and sizes for every fixed device', () => {
    const all = [...DESKTOPS, ...MOBILES];
    expect(new Set(all.map((d) => d.id)).size).toBe(all.length);
    for (const d of all) if (d.id !== 'responsive') expect(d.w && d.h).toBeTruthy();
  });
  it('looks devices up and falls back to Responsive', () => {
    expect(deviceById('iphone-16')).toMatchObject({ name: 'iPhone 16', w: 393, h: 852 });
    expect(deviceById('nope').id).toBe('responsive');
    expect(deviceById(undefined).id).toBe('responsive');
  });
  it('tells desktop from mobile and has defaults for both', () => {
    expect(deviceKind('mbp14')).toBe('desktop');
    expect(deviceKind('ipad-mini')).toBe('mobile');
    expect(deviceKind('unknown')).toBe('desktop');
    expect(deviceById(DEFAULT_DEVICE.mobile).w).toBe(393);
    expect(deviceById(DEFAULT_DEVICE.desktop).w).toBeUndefined();
  });
});

describe('fit and windowFor', () => {
  it('fits a screen whole and centred', () => {
    const f = fit(deviceById('laptop'), 640, 400)!;
    expect(f.k).toBeCloseTo(0.5);
    expect(f.left).toBeCloseTo(0);
    expect(f.top).toBeCloseTo(0);
    const p = fit(deviceById('iphone-16'), 500, 468, 16)!;
    expect(p.k).toBeCloseTo(436 / 852);
    expect(p.left).toBeGreaterThan(0);
    expect(fit(deviceById('responsive'), 500, 500)).toBeNull();
  });
  it('keeps height for phones and width for desktops', () => {
    expect(windowFor(deviceById('responsive'), { w: 1024, h: 720 }, 88)).toBeNull();
    const phone = windowFor(deviceById('iphone-16'), { w: 1024, h: 720 }, 88)!;
    expect(phone.h).toBe(720);
    expect(phone.w).toBe(Math.round(((632 - 32) * 393) / 852 + 32));
    const desk = windowFor(deviceById('laptop'), { w: 1024, h: 720 }, 88)!;
    expect(desk).toEqual({ w: 1024, h: Math.round(88 + (1024 * 800) / 1280) });
    // phones keep at least 560 tall, desktops at least 480 wide
    expect(windowFor(deviceById('iphone-16'), { h: 200 }, 88)!.h).toBe(560 + 88);
    expect(windowFor(deviceById('laptop'), { w: 100 }, 88)!.w).toBe(480);
  });
});

describe('addresses', () => {
  it('adds https and only accepts http(s)', () => {
    expect(webUrl('example.org')).toBe('https://example.org/');
    expect(webUrl(' http://example.org/a ')).toBe('http://example.org/a');
    expect(webUrl('javascript:alert(1)')).toBeNull();
    expect(webUrl('file:///etc/passwd')).toBeNull();
    expect(webUrl('')).toBeNull();
    expect(webUrl(null)).toBeNull();
  });
  it('reads the host', () => {
    expect(hostOf('https://www.example.org/x')).toBe('example.org');
    expect(hostOf('nonsense')).toBe('');
    expect(hostOf(undefined)).toBe('');
  });
});
