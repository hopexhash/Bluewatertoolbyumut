/**
 * Reads the open Freshservice ticket for the hardware form (bookmarklet on the Freshservice page).
 *
 * 1. Ticket id from the address (…/a/tickets/123 or …/helpdesk/tickets/123).
 * 2. Ticket + requester from Freshservice's own JSON with the agent's session (same site, read only):
 *    the agent web app's endpoint first, then the public API v2.
 * 3. Fallback: the text on the page, read like a copied ticket (Ctrl+A).
 * Nothing leaves the Freshservice site.
 */
import { parsePasted, type PastedData } from './paste';

export function ticketIdFromPath(path = location.pathname): string {
  const m = /\/tickets\/(\d+)/.exec(path);
  return m ? m[1] : '';
}

/** Freshservice shows tickets as INC-123 (incident) or SR-123 (service request). */
const DISPLAY_RE = /\b(INC|SR|CHN|CHG|PRB|REL)-(\d+)\b/;

interface Requester {
  name?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  primary_email?: string;
  mobile?: string | null;
  phone?: string | null;
  mobile_phone_number?: string | null;
  work_phone_number?: string | null;
}
interface Ticket {
  id?: number;
  subject?: string;
  type?: string;
  requester?: Requester;
}

async function getJson(url: string): Promise<Ticket | null> {
  try {
    const r = await fetch(url, { credentials: 'same-origin', headers: { accept: 'application/json' } });
    if (!r.ok) return null;
    const j = await r.json();
    const t = (j && (j.ticket || j)) as Ticket;
    return t && (t.id || t.subject || t.requester) ? t : null;
  } catch {
    return null;
  }
}

function reference(id: string, t: Ticket, pageText: string): string {
  const shown = DISPLAY_RE.exec(pageText);
  if (shown && (!id || shown[2] === id)) return `#${shown[1]}-${shown[2]}`;
  const n = id || (t.id ? String(t.id) : '');
  if (!n) return '';
  if (t.type === 'Service Request') return `#SR-${n}`;
  if (t.type === 'Incident') return `#INC-${n}`;
  return `#${n}`;
}

function toPasted(ref: string, t: Ticket): PastedData {
  const req = t.requester || {};
  const name = (req.name || [req.first_name, req.last_name].filter(Boolean).join(' ')).trim();
  const email = (req.email || req.primary_email || '').trim();
  const phone = (req.mobile || req.mobile_phone_number || req.phone || req.work_phone_number || '').trim();
  return {
    kind: 'json',
    table: 'freshservice_ticket',
    fields: {
      number: ref,
      short_description: t.subject || '',
      ...(name ? { affected_user: name } : {}),
      ...(email ? { email } : {}),
      ...(phone ? { phone } : {}),
    },
    user: name || email ? { name, firstName: name.split(' ')[0] || '', userName: '', employeeNumber: '', email, phone } : null,
    devices: [],
    currentDevice: '',
    description: t.subject || '',
    userSysId: '',
  };
}

/** The open ticket as pasted data, or null when nothing could be read. */
export async function readTicketFromPage(): Promise<PastedData | null> {
  const id = ticketIdFromPath();
  const text = (document.body && document.body.innerText) || '';
  if (id) {
    for (const url of [`/api/_/tickets/${id}?include=requester`, `/api/v2/tickets/${id}?include=requester`]) {
      const t = await getJson(url);
      if (t && (t.requester?.name || t.requester?.first_name || t.requester?.email || t.requester?.primary_email)) return toPasted(reference(id, t, text), t);
    }
  }
  const p = parsePasted(text, { devicePrefixes: [] });
  if (!p && !id) return null;
  const out = p || toPasted('', {});
  const ref = reference(id, {}, text);
  if (ref) out.fields.number = ref;
  return out;
}
