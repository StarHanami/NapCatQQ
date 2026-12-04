import fs from 'node:fs';
import path from 'node:path';

export function nativeDiagnosticText (value: unknown): string {
  if (typeof value === 'string') return value;
  if (value instanceof Uint8Array) return Buffer.from(value).toString('hex');
  if (value instanceof Map) {
    const entries = Array.from(value.entries()).map(([key, entry]) => [String(key), nativeDiagnosticText(entry)]);
    return JSON.stringify(Object.fromEntries(entries));
  }
  if (typeof value === 'bigint') return value.toString();
  try {
    const serialized = JSON.stringify(value);
    return serialized === undefined ? String(value) : serialized;
  } catch {
    return String(value);
  }
}

export function writeNativeDiagnostic (kind: string, name: string, detail: unknown): void {
  const enabled = (globalThis as { __napcatCoreTraceEnabled?: boolean }).__napcatCoreTraceEnabled === true || process.env['NAPCAT_CORE_TRACE'] === '1';
  if (!enabled) return;
  try {
    const root = process.env['NAPCAT_ROOT'] || process.cwd();
    const logPath = process.env['NAPCAT_CORE_TRACE_LOG'] || path.join(root, 'logs', 'core-trace.jsonl');
    fs.mkdirSync(path.dirname(logPath), { recursive: true });
    fs.appendFileSync(logPath, JSON.stringify({ ts: new Date().toISOString(), kind, name, detail }) + '\n');
  } catch {
    // Diagnostics must never change native behavior.
  }
}

export function writeNativeRuntimeEvent (event: string, detail: unknown): void {
  try {
    const logPath = process.env['NAPCAT_NATIVE_LOG'];
    if (!logPath) return;
    fs.appendFileSync(logPath, JSON.stringify({ event, detail }) + '\n');
  } catch {
    // Diagnostics must never change login behavior.
  }
}
