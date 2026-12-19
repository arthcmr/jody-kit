// Screen sizes a web window can show a page at (web/devices.js). Sizes are CSS pixels (what the page's layout sees),
// portrait for phones and tablets. Pure.

/** A screen preset. `w` and `h` are absent for Responsive (fits the window). */
export interface Device {
  id: string;
  name: string;
  group: string;
  w?: number;
  h?: number;
}

export const DESKTOPS: readonly Device[] = [
  { id: 'responsive', name: 'Responsive', group: 'Fits the window' },
  { id: 'laptop', name: 'Laptop', w: 1280, h: 800, group: 'Laptops' },
  { id: 'mba13', name: 'MacBook Air 13', w: 1470, h: 956, group: 'Laptops' },
  { id: 'mbp14', name: 'MacBook Pro 14', w: 1512, h: 982, group: 'Laptops' },
  { id: 'mbp16', name: 'MacBook Pro 16', w: 1728, h: 1117, group: 'Laptops' },
  { id: 'desk-1440', name: 'Desktop', w: 1440, h: 900, group: 'Monitors' },
  { id: 'desk-hd', name: 'Full HD monitor', w: 1920, h: 1080, group: 'Monitors' },
  { id: 'desk-qhd', name: '1440p monitor', w: 2560, h: 1440, group: 'Monitors' },
  { id: 'studio', name: 'Studio Display', w: 2560, h: 1440, group: 'Monitors' },
];

export const MOBILES: readonly Device[] = [
  { id: 'iphone-se', name: 'iPhone SE', w: 375, h: 667, group: 'Mobile' },
  { id: 'iphone-16', name: 'iPhone 16', w: 393, h: 852, group: 'Mobile' },
  { id: 'iphone-17-pro', name: 'iPhone 17 Pro', w: 402, h: 874, group: 'Mobile' },
  { id: 'iphone-16-pro-max', name: 'iPhone 16 Pro Max', w: 440, h: 956, group: 'Mobile' },
  { id: 'pixel-9', name: 'Pixel 9', w: 412, h: 923, group: 'Mobile' },
  { id: 'pixel-9-pro', name: 'Pixel 9 Pro', w: 410, h: 914, group: 'Mobile' },
  { id: 'pixel-10', name: 'Pixel 10', w: 412, h: 923, group: 'Mobile' },
  { id: 'galaxy-a55', name: 'Samsung Galaxy A55', w: 384, h: 832, group: 'Mobile' },
  { id: 'iphone-duo', name: 'iPhone Duo', w: 466, h: 678, group: 'Foldables' },
  { id: 'iphone-duo-open', name: 'iPhone Duo, open', w: 669, h: 951, group: 'Foldables' },
  { id: 'pixel-9-pro-fold', name: 'Pixel 9 Pro Fold, open', w: 838, h: 1008, group: 'Foldables' },
  { id: 'z-fold-6', name: 'Galaxy Z Fold 6, open', w: 882, h: 1104, group: 'Foldables' },
  { id: 'ipad-mini', name: 'iPad Mini', w: 744, h: 1133, group: 'Tablets' },
  { id: 'ipad-air-11', name: 'iPad Air 11', w: 820, h: 1180, group: 'Tablets' },
  { id: 'ipad-pro-13', name: 'iPad Pro 13', w: 1032, h: 1376, group: 'Tablets' },
  { id: 'surface-pro', name: 'Surface Pro', w: 912, h: 1368, group: 'Tablets' },
];

const ALL: readonly Device[] = [...DESKTOPS, ...MOBILES];

/** The preset for an id; Responsive when the id is unknown. */
export const deviceById = (id?: string | null): Device => ALL.find((d) => d.id === id) || (DESKTOPS[0] as Device);
/** Whether a preset is a phone, foldable or tablet. */
export const deviceKind = (id?: string | null): 'desktop' | 'mobile' =>
  MOBILES.some((d) => d.id === id) ? 'mobile' : 'desktop';
/** The preset each switch returns to. */
export const DEFAULT_DEVICE = { desktop: 'responsive', mobile: 'iphone-16' } as const;
/** Height of the device row and the address row, px (DEV_H and WEB.head). */
export const WEB_BARS = { device: 40, address: 48 } as const;
/** Default size of a new web window. */
export const WEB_SIZE = { w: 1024, h: 720 } as const;

/** Distinct group names of a preset list, in order. */
export const groupsOf = (list: readonly Device[]): string[] => [...new Set(list.map((d) => d.group))];

/** Where and how large the page is drawn inside a body of `w` x `h`: the screen fitted whole and centred. */
export interface Fit {
  k: number;
  w: number;
  h: number;
  left: number;
  top: number;
}
export function fit(dev: Device | null | undefined, w: number, h: number, pad = 0): Fit | null {
  if (!dev?.w || !dev.h) return null;
  const k = Math.min((w - pad * 2) / dev.w, (h - pad * 2) / dev.h);
  const sw = dev.w * k;
  const sh = dev.h * k;
  return { k, w: dev.w, h: dev.h, left: (w - sw) / 2, top: (h - sh) / 2 };
}

/**
 * The window's size for a device: phones and tablets keep the height (the window grows narrower or wider), desktops keep
 * the width (shorter or taller). `head` is the window's bars, `pad` the room around a phone. `null` for Responsive.
 */
export function windowFor(
  dev: Device | null | undefined,
  it: { w?: number; h?: number },
  head: number,
  pad = 16,
): { w: number; h: number } | null {
  if (!dev?.w || !dev.h) return null;
  if (deviceKind(dev.id) === 'mobile') {
    const bodyH = Math.max(560, Math.min(1100, (it.h || 720) - head));
    const w = Math.max(300, Math.round(((bodyH - pad * 2) * dev.w) / dev.h + pad * 2));
    return { w, h: Math.round(bodyH + head) };
  }
  const w = Math.max(480, it.w || 1024);
  return { w, h: Math.round(head + (w * dev.h) / dev.w) };
}

/** Normalises a typed address to an http(s) URL, or `null` when it is not one (web.js `webUrl`). */
export function webUrl(raw: string | null | undefined): string | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(withScheme);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Host of an address without `www.`, or an empty string. */
export function hostOf(url: string | null | undefined): string {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, '') : '';
  } catch {
    return '';
  }
}
