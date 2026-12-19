// Break one long line of JS (object and array literals with JSON strings) into lines under ~1500 characters,
// without changing its meaning: outside strings after a comma, inside strings by closing and reopening with +.
export function wrap(code, soft = 1000, hard = 1400) {
  let out = '';
  let len = 0;
  let q = null; // current quote char
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if (q) {
      if (ch === '\\') {
        out += ch + code[i + 1];
        len += 2;
        i++;
        continue;
      }
      out += ch;
      len++;
      if (ch === q) q = null;
      else if (len > hard && (q === '"' || q === "'")) {
        out += q + '+\n' + q;
        len = 1;
      }
      continue;
    }
    out += ch;
    len++;
    if (ch === '"' || ch === "'" || ch === '`') q = ch;
    else if (ch === ',' && len > soft) {
      out += '\n';
      len = 0;
    } else if (ch === ';' && len > soft) {
      out += '\n';
      len = 0;
    }
  }
  return out;
}
