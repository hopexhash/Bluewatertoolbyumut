/**
 * Hands the hardware form over to a separate window ("pop out"): the form travels in the address
 * after "#", which browsers never send to a server. The receiving page reads it once and removes it.
 */
import type { HwForm } from './hardware/model';
import type { DeviceOption } from './hardware/extract';

export interface Handoff {
  form: HwForm;
  devices: DeviceOption[];
}

export function encodeHandoff(h: Handoff): string {
  const json = JSON.stringify({ v: 1, form: h.form, devices: h.devices || [] });
  const b64 = btoa(String.fromCharCode(...new TextEncoder().encode(json)));
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeHandoff(s: string): Handoff | null {
  try {
    const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
    const json = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
    const d = JSON.parse(json);
    if (!d || d.v !== 1 || typeof d.form !== 'object') return null;
    return { form: d.form as HwForm, devices: Array.isArray(d.devices) ? (d.devices as DeviceOption[]) : [] };
  } catch {
    return null;
  }
}
