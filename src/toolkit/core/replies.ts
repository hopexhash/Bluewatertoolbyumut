/**
 * Reply templates for the ticket system (Bluewater: Freshservice).
 * - Kept in this browser only (localStorage); export/import as a JSON file to share with colleagues.
 * - {placeholders} are filled from the ticket that was read.
 * - "Insert" puts the text into the open ticket's reply or note editor. It never sends anything:
 *   the agent always reads it and clicks Send / Add note in the ticket system.
 */
import { storage } from './storage';

export interface ReplyTemplate {
  id: string;
  name: string;
  body: string;
}

export const PLACEHOLDERS: { key: string; label: string }[] = [
  { key: 'name', label: 'Requester name' },
  { key: 'first_name', label: 'First name' },
  { key: 'email', label: 'Email' },
  { key: 'ticket', label: 'Ticket number' },
  { key: 'subject', label: 'Subject' },
  { key: 'laptop', label: 'Current device' },
  { key: 'new_laptop', label: 'New device' },
  { key: 'location', label: 'Location' },
  { key: 'agent', label: 'Your name' },
  { key: 'date', label: 'Date' },
];

const KEY = 'replies';
export const loadReplies = (): ReplyTemplate[] => {
  const l = storage.get<ReplyTemplate[]>(KEY, []);
  return Array.isArray(l) ? l.filter((x) => x && typeof x.name === 'string' && typeof x.body === 'string') : [];
};
export const saveReplies = (l: ReplyTemplate[]) => storage.set(KEY, l);
export const newId = () => `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Fills {placeholders}; unknown or empty ones are left visible as {name} so nothing is silently dropped. */
export function fillReply(body: string, values: Record<string, string>): string {
  return body.replace(/\{([a-z_]+)\}/gi, (m, k: string) => {
    const v = values[k.toLowerCase()];
    return v && v.trim() ? v.trim() : m;
  });
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Plain text (with blank lines between paragraphs) → simple HTML for the ticket editor. */
export function toHtml(text: string): string {
  return text
    .trim()
    .split(/\n{2,}/)
    .map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

/** File for sharing templates. */
export function exportReplies(l: ReplyTemplate[]): string {
  return JSON.stringify({ app: 'bluewater-itsm-toolkit', kind: 'replies', version: 1, replies: l.map(({ name, body }) => ({ name, body })) }, null, 2);
}
export function importReplies(json: string): ReplyTemplate[] | null {
  try {
    const d = JSON.parse(json);
    const list = Array.isArray(d) ? d : d && Array.isArray(d.replies) ? d.replies : null;
    if (!list) return null;
    return list
      .filter((x: unknown) => x && typeof (x as ReplyTemplate).name === 'string' && typeof (x as ReplyTemplate).body === 'string')
      .map((x: ReplyTemplate) => ({ id: newId(), name: x.name.slice(0, 120), body: x.body.slice(0, 20000) }));
  } catch {
    return null;
  }
}

// ── Inserting into the ticket page ───────────────────────────────────────────

type Kind = 'reply' | 'note';
const BUTTON_TEXT: Record<Kind, RegExp> = {
  reply: /^\s*(reply|beantwoorden|antwoorden)\s*$/i,
  note: /^\s*(add note|note|private note|notitie( toevoegen)?|opmerking( toevoegen)?)\s*$/i,
};

const isVisible = (el: Element) => {
  const r = (el as HTMLElement).getBoundingClientRect();
  const st = getComputedStyle(el as HTMLElement);
  return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.display !== 'none';
};
const outsideToolkit = (el: Element, hostId: string) => !el.closest(`#${hostId}`);

function editors(hostId: string): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('[contenteditable="true"], [contenteditable=""]')].filter(
    (e) => outsideToolkit(e, hostId) && isVisible(e) && !e.parentElement?.closest('[contenteditable="true"]'),
  );
}

function findButton(kind: Kind, hostId: string): HTMLElement | null {
  const candidates = [...document.querySelectorAll<HTMLElement>('button, a, [role="button"], [role="tab"]')].filter((b) => outsideToolkit(b, hostId) && isVisible(b));
  return candidates.find((b) => BUTTON_TEXT[kind].test(b.innerText || b.textContent || '') || BUTTON_TEXT[kind].test(b.getAttribute('aria-label') || '')) || null;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Opens the ticket's reply (or note) editor if needed and inserts the text at the end.
 * Returns false when no editor could be found (the caller then copies the text instead).
 */
export async function insertIntoTicket(kind: Kind, text: string, hostId: string): Promise<boolean> {
  const before = new Set(editors(hostId));
  const btn = findButton(kind, hostId);
  if (btn) btn.click();
  // Prefer an editor that appeared after the click; else the only/last visible editor on the page.
  let target: HTMLElement | undefined;
  for (let i = 0; i < 20 && !target; i++) {
    await wait(150);
    const now = editors(hostId);
    target = now.find((e) => !before.has(e)) || (i >= 6 ? now[now.length - 1] : undefined);
  }
  if (!target) return false;
  target.focus();
  const sel = window.getSelection();
  if (sel) {
    const range = document.createRange();
    range.selectNodeContents(target);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
  }
  const html = toHtml(text);
  // execCommand keeps the editor's own undo history and change handlers working.
  const ok = document.execCommand && document.execCommand('insertHTML', false, html);
  if (!ok) {
    target.insertAdjacentHTML('beforeend', html);
    target.dispatchEvent(new InputEvent('input', { bubbles: true }));
  }
  return true;
}
