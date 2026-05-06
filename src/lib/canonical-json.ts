// RFC 8785 JSON Canonicalization Scheme (JCS).
// Produces a deterministic UTF-8 string for any JSON-compatible value.
// Used to hash compliance events identically across Node (server) and browser (verifier).

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export const canonicalJson = (value: JsonValue): string => {
  if (value === null) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return canonicalNumber(value);
  if (typeof value === 'string') return canonicalString(value);
  if (Array.isArray(value)) {
    return '[' + value.map(canonicalJson).join(',') + ']';
  }
  if (typeof value === 'object') {
    const keys = Object.keys(value).sort();
    const parts = keys.map((k) => canonicalString(k) + ':' + canonicalJson(value[k]));
    return '{' + parts.join(',') + '}';
  }
  throw new Error(`Unsupported value in canonicalJson: ${typeof value}`);
};

const canonicalNumber = (n: number): string => {
  if (!Number.isFinite(n)) {
    throw new Error('canonicalJson does not support NaN or Infinity');
  }
  if (n === 0) return '0';
  // ECMA-262 number-to-string already produces shortest round-trip form for
  // most inputs; JSON.stringify uses that algorithm.
  return JSON.stringify(n);
};

const canonicalString = (s: string): string => {
  // Per RFC 8259 / 8785: escape control chars, ", \. Other Unicode passes through.
  let out = '"';
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c === 0x22) out += '\\"';
    else if (c === 0x5c) out += '\\\\';
    else if (c === 0x08) out += '\\b';
    else if (c === 0x09) out += '\\t';
    else if (c === 0x0a) out += '\\n';
    else if (c === 0x0c) out += '\\f';
    else if (c === 0x0d) out += '\\r';
    else if (c < 0x20) out += '\\u' + c.toString(16).padStart(4, '0');
    else out += s[i];
  }
  return out + '"';
};
