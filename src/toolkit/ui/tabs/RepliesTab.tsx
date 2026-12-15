import { useMemo, useRef, useState } from 'react';
import { Copy, Download, MessageSquareReply, NotebookPen, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { useT } from '../../i18n';
import { useStore } from '../../state/store';
import { useHw } from '../../state/hwStore';
import { isStandalone } from '../../env';
import { HOST_ID } from '../../core/sn/dom';
import { copyText } from '../../core/clipboard';
import { exportReplies, fillReply, importReplies, insertIntoTicket, loadReplies, newId, PLACEHOLDERS, saveReplies, type ReplyTemplate } from '../../core/replies';
import { longDate } from '../../core/hardware/model';
import { BRAND } from '../../../shared/brand';
import { Button, Card, Empty, Field, Input, Modal, Notice, TextArea, cx } from '../components/ui';

/** Reply templates: pick one, it is filled from the ticket and put into the ticket's reply or note box. */
export function RepliesTab() {
  const t = useT();
  const toast = useStore((s) => s.toast);
  const agent = useStore((s) => s.settings.technicianName);
  const { form, description } = useHw();
  const [list, setList] = useState<ReplyTemplate[]>(loadReplies);
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState<ReplyTemplate | null>(null);
  const [busy, setBusy] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const onTicket = !isStandalone();

  const values: Record<string, string> = {
    name: form.name,
    first_name: form.name.split(' ')[0] || '',
    email: form.email,
    ticket: form.reference,
    subject: description,
    laptop: form.currentDevice,
    new_laptop: form.newDevice,
    location: form.location,
    agent: agent || form.representative,
    date: longDate(form.date),
  };

  const store = (l: ReplyTemplate[]) => {
    setList(l);
    saveReplies(l);
  };
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? list.filter((r) => `${r.name}\n${r.body}`.toLowerCase().includes(s)) : list;
  }, [list, q]);

  const use = async (r: ReplyTemplate, kind: 'reply' | 'note' | 'copy') => {
    const text = fillReply(r.body, values);
    if (kind === 'copy') {
      (await copyText(text)) ? toast('success', 'Reply copied', 'Paste it into the ticket with Ctrl+V.') : toast('error', 'Copying was blocked by your browser');
      return;
    }
    setBusy(r.id + kind);
    try {
      const ok = await insertIntoTicket(kind, text, HOST_ID);
      if (ok) toast('success', kind === 'reply' ? 'Put in the reply' : 'Put in the note', kind === 'reply' ? 'Check it and click Send in ServiceNow yourself.' : 'Check it and save the note in ServiceNow yourself.');
      else {
        await copyText(text);
        toast('info', 'The reply box was not found', 'The text is copied: open the reply box in ServiceNow and press Ctrl+V.');
      }
    } finally {
      setBusy('');
    }
  };

  const doExport = () => {
    const blob = new Blob([exportReplies(list)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${BRAND.name} reply templates.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const doImport = async (f: File) => {
    const add = importReplies(await f.text());
    if (!add) return toast('error', 'This is not a reply template file');
    store([...list, ...add]);
    toast('success', 'Templates imported', t('{n} template(s) added.', { n: add.length }));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Search templates')} aria-label={t('Search templates')} className="!pl-9" />
        </div>
        <Button variant="primary" icon={<Plus size={16} />} onClick={() => setEdit({ id: '', name: '', body: '' })}>
          {t('New template')}
        </Button>
        <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" aria-label={t('Import templates')} onChange={(e) => (e.target.files?.[0] && doImport(e.target.files[0]), (e.target.value = ''))} />
        <Button variant="ghost" icon={<Upload size={15} />} onClick={() => fileRef.current?.click()}>
          {t('Import')}
        </Button>
        {list.length > 0 && (
          <Button variant="ghost" icon={<Download size={15} />} onClick={doExport}>
            {t('Export')}
          </Button>
        )}
      </div>

      {!onTicket && list.length > 0 && (
        <Notice tone="gray" icon={<Copy size={16} />}>
          {t('In the web version replies are copied: paste them into the ticket with Ctrl+V. Open the bookmark on the ticket to put them in directly.')}
        </Notice>
      )}

      {list.length === 0 ? (
        <Card>
          <Empty icon={<MessageSquareReply size={22} />} title={t('No reply templates yet')}>
            {t('Create your first template. Use {name}, {ticket} or {laptop} and they are filled in from the ticket.')}
          </Empty>
        </Card>
      ) : shown.length === 0 ? (
        <p className="text-body text-ink-500">{t('No templates match your search.')}</p>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {shown.map((r) => {
            const preview = fillReply(r.body, values);
            return (
              <section key={r.id} className="tk-card flex flex-col !p-4" aria-label={r.name}>
                <div className="mb-2 flex items-start justify-between gap-2">
                  <h3 className="text-control font-semibold text-ink-900 dark:text-white">{r.name}</h3>
                  <div className="flex shrink-0 gap-0.5">
                    <button type="button" aria-label={t('Edit')} title={t('Edit')} onClick={() => setEdit(r)} className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100 hover:text-ink-900 dark:hover:bg-ink-800">
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      aria-label={t('Delete')}
                      title={t('Delete')}
                      onClick={() => confirm(t('Delete this template?')) && store(list.filter((x) => x.id !== r.id))}
                      className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100 hover:text-rose-600 dark:hover:bg-ink-800"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
                <p className="mb-3 line-clamp-4 whitespace-pre-line text-body text-ink-600">{preview}</p>
                <div className="mt-auto flex flex-wrap gap-2">
                  {onTicket && (
                    <>
                      <Button size="sm" variant="primary" icon={<MessageSquareReply size={14} />} loading={busy === r.id + 'reply'} onClick={() => use(r, 'reply')}>
                        {t('Reply')}
                      </Button>
                      <Button size="sm" variant="secondary" icon={<NotebookPen size={14} />} loading={busy === r.id + 'note'} onClick={() => use(r, 'note')}>
                        {t('Note')}
                      </Button>
                    </>
                  )}
                  <Button size="sm" variant={onTicket ? 'ghost' : 'primary'} icon={<Copy size={14} />} onClick={() => use(r, 'copy')}>
                    {t('Copy')}
                  </Button>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {edit && (
        <EditTemplate
          initial={edit}
          onClose={() => setEdit(null)}
          onSave={(r) => {
            store(r.id ? list.map((x) => (x.id === r.id ? r : x)) : [...list, { ...r, id: newId() }]);
            setEdit(null);
          }}
        />
      )}
    </div>
  );
}

function EditTemplate({ initial, onSave, onClose }: { initial: ReplyTemplate; onSave: (r: ReplyTemplate) => void; onClose: () => void }) {
  const t = useT();
  const [name, setName] = useState(initial.name);
  const [body, setBody] = useState(initial.body);
  const ref = useRef<HTMLTextAreaElement>(null);
  const insert = (key: string) => {
    const el = ref.current;
    const token = `{${key}}`;
    if (!el) return setBody((b) => b + token);
    const s = el.selectionStart ?? body.length;
    const e = el.selectionEnd ?? body.length;
    const next = body.slice(0, s) + token + body.slice(e);
    setBody(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + token.length, s + token.length);
    });
  };
  return (
    <Modal
      open
      size="xl"
      onClose={onClose}
      title={initial.id ? t('Edit template') : t('New template')}
      footer={
        <>
          <Button onClick={onClose}>{t('Cancel')}</Button>
          <Button variant="primary" disabled={!name.trim() || !body.trim()} onClick={() => onSave({ id: initial.id, name: name.trim(), body })}>
            {t('Save')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label={t('Name')}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('e.g. Laptop ready for pickup')} aria-label={t('Template name')} autoFocus />
        </Field>
        <Field label={t('Text')} help={t('Leave an empty line between paragraphs. Click a field below to add it where the cursor is.')}>
          <TextArea ref={ref} rows={9} value={body} onChange={(e) => setBody(e.target.value)} aria-label={t('Template text')} placeholder={t('Hi {first_name},\n\nYour laptop {laptop} is ready for pickup.\n\nKind regards,\n{agent}')} />
        </Field>
        <div>
          <div className="tk-label">{t('Fields from the ticket')}</div>
          <div className="flex flex-wrap gap-1.5">
            {PLACEHOLDERS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => insert(p.key)}
                title={t(p.label)}
                className={cx('rounded-lg border border-ink-200 bg-white px-2 py-1 font-mono text-help text-ink-700 hover:border-brand-400 hover:text-brand-700 dark:border-ink-700 dark:bg-ink-850 dark:text-ink-200')}
              >
                {`{${p.key}}`}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
