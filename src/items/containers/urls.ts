// Telling links from other text (links/urls.js, D-43). Pure.
const BARE = /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,24}(:\d+)?([/?#]\S*)?$/i;

/** The links in pasted or typed text when it is only links (one per word or line, at most 30), else null. */
export function linksIn(raw: unknown): string[] | null {
  const words = String(raw ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length || words.length > 30) return null;
  const out: string[] = [];
  for (const w of words) {
    let u = w.replace(/^<|>$/g, '');
    if (!/^https?:\/\//i.test(u)) {
      if (!BARE.test(u)) return null;
      u = `https://${u}`;
    }
    try {
      const x = new URL(u);
      if (!/^https?:$/.test(x.protocol) || (!x.hostname.includes('.') && x.hostname !== 'localhost')) return null;
      out.push(x.href);
    } catch {
      return null;
    }
  }
  return out;
}

/** The host of a URL without `www.` (links/LinkViews.jsx:21-27), or ''. */
export function hostOf(url: string | undefined): string {
  try {
    return new URL(String(url)).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}
