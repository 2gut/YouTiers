'use client';

import { useEffect, useState } from 'react';

type Role = 'User' | 'Tiertester' | 'Manager' | 'Senior Manager' | 'Admin' | 'Tech Admin' | 'Moderator' | 'Helper' | 'Owner';

type CurrentUser = { id: number; role: Role };

type Mode = { id: number; name: string; slug: string };

type Tournament = {
  id: number;
  name: string;
  mode_id: number | null;
  format: string;
  description: string;
  prize: string;
  starts_at: string;
  max_participants: number | null;
  status: string;
  created_by: number | null;
  created_at: string;
  updated_at: string;
  mode_name: string | null;
  mode_slug: string | null;
  organizer: string | null;
};

type FormState = {
  name: string;
  mode_id: string;
  format: string;
  starts_at: string;
  prize: string;
  max_participants: string;
  description: string;
  status: string;
};

const emptyForm: FormState = {
  name: '',
  mode_id: '',
  format: '1v1',
  starts_at: '',
  prize: '',
  max_participants: '',
  description: '',
  status: 'registration',
};

const statusMeta: Record<string, { label: string; className: string }> = {
  draft: { label: 'Черновик', className: 'bg-zinc-500/15 text-zinc-300' },
  registration: { label: 'Регистрация', className: 'bg-emerald-500/15 text-emerald-300' },
  ongoing: { label: 'Идёт', className: 'bg-amber-500/15 text-amber-300' },
  finished: { label: 'Завершён', className: 'bg-sky-500/15 text-sky-300' },
  cancelled: { label: 'Отменён', className: 'bg-red-500/15 text-red-300' },
};

const privilegedRoles: Role[] = ['Senior Manager', 'Admin', 'Tech Admin', 'Owner'];

function toLocalInput(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Дата не указана';
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function TournamentManager({ currentUser }: { currentUser: CurrentUser }) {
  const [items, setItems] = useState<Tournament[]>([]);
  const [modes, setModes] = useState<Mode[]>([]);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  async function load() {
    try {
      const [tournamentResponse, modeResponse] = await Promise.all([
        fetch('/api/tournaments?scope=admin', { cache: 'no-store' }),
        fetch('/api/modes', { cache: 'no-store' }),
      ]);
      const tournamentData = await tournamentResponse.json().catch(() => ({}));
      const modeData = await modeResponse.json().catch(() => ({}));
      if (!tournamentResponse.ok) {
        setNotice({ text: tournamentData.error || 'Не удалось загрузить турниры.', error: true });
      }
      setItems(Array.isArray(tournamentData.tournaments) ? tournamentData.tournaments : []);
      setModes(Array.isArray(modeData.modes) ? modeData.modes : []);
    } catch {
      setNotice({ text: 'Не удалось связаться с сервером.', error: true });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function reset() {
    setForm(emptyForm);
    setEditingId(null);
    setNotice(null);
  }

  function startEdit(item: Tournament) {
    setEditingId(item.id);
    setForm({
      name: item.name,
      mode_id: item.mode_id == null ? '' : String(item.mode_id),
      format: item.format,
      starts_at: toLocalInput(item.starts_at),
      prize: item.prize,
      max_participants: item.max_participants == null ? '' : String(item.max_participants),
      description: item.description,
      status: item.status,
    });
    setNotice(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setNotice(null);
    const startsAt = form.starts_at ? new Date(form.starts_at) : null;
    if (!startsAt || Number.isNaN(startsAt.getTime())) {
      setNotice({ text: 'Укажите дату и время турнира.', error: true });
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(editingId ? `/api/tournaments/${editingId}` : '/api/tournaments', {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          mode_id: form.mode_id ? Number(form.mode_id) : null,
          format: form.format,
          starts_at: startsAt.toISOString(),
          prize: form.prize,
          max_participants: form.max_participants ? Number(form.max_participants) : null,
          description: form.description,
          status: form.status,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice({ text: data.error || 'Не удалось сохранить турнир.', error: true });
        return;
      }
      setNotice({ text: editingId ? 'Турнир обновлён.' : 'Турнир создан.' });
      setForm(emptyForm);
      setEditingId(null);
      await load();
    } catch {
      setNotice({ text: 'Не удалось связаться с сервером.', error: true });
    } finally {
      setSaving(false);
    }
  }

  async function remove(item: Tournament) {
    if (!window.confirm(`Удалить турнир «${item.name}»?`)) return;
    try {
      const response = await fetch(`/api/tournaments/${item.id}`, { method: 'DELETE' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice({ text: data.error || 'Не удалось удалить турнир.', error: true });
        return;
      }
      setNotice({ text: 'Турнир удалён.' });
      if (editingId === item.id) setForm(emptyForm);
      if (editingId === item.id) setEditingId(null);
      await load();
    } catch {
      setNotice({ text: 'Не удалось связаться с сервером.', error: true });
    }
  }

  const canEdit = (item: Tournament) =>
    privilegedRoles.includes(currentUser.role) || item.created_by === currentUser.id;

  return (
    <div className="mt-8">
      <form onSubmit={submit} className="max-w-3xl rounded-xl border border-white/10 bg-[#111] p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-bold">{editingId ? 'Редактировать турнир' : 'Новый турнир'}</h2>
            <p className="mt-1 text-xs text-zinc-500">
              {currentUser.role === 'Manager'
                ? 'Менеджер может создавать турниры и редактировать свои.'
                : 'Доступно управление всеми турнирами.'}
            </p>
          </div>
          {editingId && (
            <button type="button" onClick={reset} className="text-xs text-zinc-400 hover:text-white">
              Отмена
            </button>
          )}
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-xs text-zinc-400 sm:col-span-2">
            Название турнира *
            <input
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              maxLength={80}
              required
              placeholder="Например, YouTiers Vanilla Cup"
              className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-500"
            />
          </label>

          <label className="text-xs text-zinc-400">
            Режим
            <select
              value={form.mode_id}
              onChange={(event) => setForm({ ...form, mode_id: event.target.value })}
              className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-500"
            >
              <option value="">Без режима</option>
              {modes.map((mode) => (
                <option key={mode.id} value={mode.id}>
                  {mode.name}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs text-zinc-400">
            Формат
            <input
              value={form.format}
              onChange={(event) => setForm({ ...form, format: event.target.value })}
              maxLength={40}
              list="tournament-formats"
              placeholder="1v1"
              className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-500"
            />
            <datalist id="tournament-formats">
              <option value="1v1" />
              <option value="2v2" />
              <option value="3v3" />
              <option value="FFA" />
            </datalist>
          </label>

          <label className="text-xs text-zinc-400">
            Дата и время *
            <input
              type="datetime-local"
              value={form.starts_at}
              onChange={(event) => setForm({ ...form, starts_at: event.target.value })}
              required
              className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-500"
            />
          </label>

          <label className="text-xs text-zinc-400">
            Статус
            <select
              value={form.status}
              onChange={(event) => setForm({ ...form, status: event.target.value })}
              className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-500"
            >
              <option value="draft">Черновик (скрыт с сайта)</option>
              <option value="registration">Регистрация открыта</option>
              <option value="ongoing">Идёт</option>
              <option value="finished">Завершён</option>
              <option value="cancelled">Отменён</option>
            </select>
          </label>

          <label className="text-xs text-zinc-400">
            Приз
            <input
              value={form.prize}
              onChange={(event) => setForm({ ...form, prize: event.target.value })}
              maxLength={200}
              placeholder="Например, 5 000 ₽ или VIP на сервере"
              className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-500"
            />
          </label>

          <label className="text-xs text-zinc-400">
            Максимум участников
            <input
              type="number"
              min={2}
              max={10000}
              value={form.max_participants}
              onChange={(event) => setForm({ ...form, max_participants: event.target.value })}
              placeholder="Без ограничения"
              className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-500"
            />
          </label>

          <label className="text-xs text-zinc-400 sm:col-span-2">
            Описание
            <textarea
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              maxLength={3000}
              rows={4}
              placeholder="Правила, расписание, ссылка на Discord и другая информация."
              className="mt-2 w-full resize-y rounded border border-white/10 bg-black/40 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-500"
            />
          </label>
        </div>

        {notice && (
          <p role="status" className={`mt-4 text-xs ${notice.error ? 'text-red-400' : 'text-emerald-400'}`}>
            {notice.text}
          </p>
        )}

        <button
          disabled={saving}
          className="mt-5 rounded bg-amber-500 px-5 py-2.5 text-xs font-bold text-black disabled:cursor-wait disabled:opacity-60"
        >
          {saving ? 'Сохраняем…' : editingId ? 'Сохранить изменения' : 'Создать турнир'}
        </button>
      </form>

      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="eyebrow">УПРАВЛЕНИЕ</div>
            <h2 className="display mt-1 text-2xl font-bold">Все турниры</h2>
          </div>
          <span className="text-xs text-zinc-500">{items.length} шт.</span>
        </div>

        {loading ? (
          <p className="mt-5 text-xs text-zinc-500">Загружаем турниры…</p>
        ) : items.length ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {items.map((item) => {
              const meta = statusMeta[item.status] || statusMeta.draft;
              return (
                <article key={item.id} className="rounded-xl border border-white/10 bg-[#111] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${meta.className}`}>
                      {meta.label}
                    </span>
                    <span className="text-[11px] text-zinc-500">{item.mode_name || 'Без режима'}</span>
                  </div>
                  <h3 className="display mt-3 text-lg font-bold">{item.name}</h3>
                  <p className="mt-1 text-xs text-zinc-500">
                    {formatDate(item.starts_at)} · {item.format || 'Формат не указан'}
                  </p>
                  {item.prize && <p className="mt-2 text-xs text-amber-400">Приз: {item.prize}</p>}
                  {item.description && (
                    <p className="mt-2 line-clamp-3 whitespace-pre-line text-xs text-zinc-400">{item.description}</p>
                  )}
                  <div className="mt-4 flex items-center justify-between border-t border-white/5 pt-3 text-[10px] text-zinc-500">
                    <span>Создал: {item.organizer || '—'}</span>
                    <span>{item.max_participants ? `до ${item.max_participants} участников` : 'без лимита'}</span>
                  </div>
                  {canEdit(item) && (
                    <div className="mt-3 flex gap-4">
                      <button type="button" onClick={() => startEdit(item)} className="text-xs text-amber-500">
                        Редактировать
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(item)}
                        className="text-xs text-zinc-500 hover:text-red-400"
                      >
                        Удалить
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <p className="mt-5 rounded-xl border border-dashed border-white/10 p-6 text-sm text-zinc-500">
            Турниров пока нет. Создайте первый через форму выше.
          </p>
        )}
      </section>
    </div>
  );
}
