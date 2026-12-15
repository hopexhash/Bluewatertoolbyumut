/**
 * Reads the open Freshdesk ticket for the hardware form (bookmarklet / extension on a Freshdesk page).
 *
 * 1. Ticket id from the address (…/a/tickets/12345).
 * 2. Ticket + requester from Freshdesk's own JSON with the agent's session (same site, read only):
 *    the agent web app's endpoint first, then the public API v2.
 * 3. Fallback: the text on the page, read like a copied ticket (Ctrl+A).
 * Nothing leaves the Freshdesk site.
 */
import { parsePasted, type PastedData } from './paste';

export function freshdeskTicketId(path = location.pathname): string {
  const m = /\/tickets\/(\d+)/.exec(path);
  return m ? m[1] : '';
}

interface FdRequester {
  name?: string;
  email?: string;
  mobile?: string | null;
  phone?: string | null;
}
interface FdTicket {
  id?: number;
  subject?: string;
  requester?: FdRequester;
}

async function getJson(url: string): Promise<FdTicket | null> {
  try {
    const r = await fetch(url, { credentials: 'same-origin', headers: { accept: 'application/json' } });
    if (!r.ok) return null;
    const j = await r.json();
    // The agent app wraps the ticket as { ticket: {...} }; the public API returns it as is.
    const t = (j && (j.ticket || j)) as FdTicket;
    return t && (t.id || t.subject || t.requester) ? t : null;
  } catch {
    return null;
  }
}

function toPasted(id: string, t: FdTicket): PastedData {
  const req = t.requester || {};
  const name = (req.name || '').trim();
  const email = (req.email || '').trim();
  const phone = (req.mobile || req.phone || '').trim();
  return {
    kind: 'json',
    table: 'freshdesk_ticket',
    fields: {
      number: id ? `#${id}` : t.id ? `#${t.id}` : '',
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
export async function readFreshdeskTicket(): Promise<PastedData | null> {
  const id = freshdeskTicketId();
  if (id) {
    for (const url of [`/api/_/tickets/${id}?include=requester`, `/api/v2/tickets/${id}?include=requester`]) {
      const t = await getJson(url);
      if (t && (t.requester?.name || t.requester?.email)) return toPasted(id, t);
    }
  }
  const text = (document.body && document.body.innerText) || '';
  const p = parsePasted(text, { devicePrefixes: [] });
  if (!p && !id) return null;
  const out = p || toPasted(id, {});
  if (id) out.fields.number = `#${id}`;
  return out;
}
