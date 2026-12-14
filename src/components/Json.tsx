import { toJson } from '../lib/json';

export function Json({ value, label }: { value: unknown; label?: string }) {
  return (
    <div className="json">
      {label ? <div className="json-label">{label}</div> : null}
      <pre>{toJson(value)}</pre>
    </div>
  );
}
