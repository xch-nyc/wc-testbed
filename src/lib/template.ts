// `{{name}}` placeholders in request params, filled from the Variables panel.

export type Vars = Record<string, string>;

const PLACEHOLDER = /\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}/g;
const WHOLE = /^\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}$/;
const INTEGER = /^-?\d+$/;

/** A variable's value, or undefined when it is missing or empty. */
function filled(vars: Vars, name: string): string | undefined {
  const v = vars[name];
  return v === undefined || v === '' ? undefined : v;
}

/** The placeholder names a params text uses, in order of first use. */
export function placeholders(text: string): string[] {
  return [...new Set([...text.matchAll(PLACEHOLDER)].map((m) => m[1] ?? ''))];
}

/** The placeholders in `text` that have no value in `vars`. */
export function unresolved(text: string, vars: Vars): string[] {
  return placeholders(text).filter((name) => !vars[name]);
}

function fill(value: unknown, vars: Vars): unknown {
  if (typeof value === 'string') {
    const whole = WHOLE.exec(value);
    const name = whole?.[1];
    // A string that is only a placeholder for an integer becomes a number (wallet ids, fingerprints).
    if (name !== undefined) {
      const v = vars[name];
      if (v !== undefined && v !== '')
        return INTEGER.test(v) && Number.isSafeInteger(Number(v)) ? Number(v) : v;
      return value;
    }
    return value.replace(PLACEHOLDER, (all, n: string) => filled(vars, n) ?? all);
  }
  if (Array.isArray(value)) return value.map((v) => fill(v, vars));
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [
        k.replace(PLACEHOLDER, (all, n: string) => filled(vars, n) ?? all),
        fill(v, vars),
      ]),
    );
  }
  return value;
}

/** Parse a params text and fill its placeholders. Throws a SyntaxError for invalid JSON. */
export function renderParams(text: string, vars: Vars): unknown {
  const trimmed = text.trim();
  if (!trimmed) return undefined;
  return fill(JSON.parse(trimmed), vars);
}
