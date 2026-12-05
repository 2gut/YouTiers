'use client';

import { useEffect, useState } from 'react';
import { Gift, PackageOpen, Search, Send, Sparkles, Trash2, Trophy, Users } from 'lucide-react';

type CaseRow = {
  id: number;
  source: 'daily' | 'admin';
  status: 'unopened' | 'opened';
  card_name: string | null;
  card_kind: 'player' | 'staff' | null;
  card_tier: string | null;
  card_role: string | null;
  card_mode: string | null;
  card_rarity: 'rare' | 'epic' | 'legendary' | null;
  created_at: string;
  opened_at: string | null;
  username: string;
  granted_by_name: string | null;
};

type Stats = {
  total: number;
  unopened: number;
  opened: number;
  daily: number;
  granted: number;
};

const rarityLabels: Record<string, string> = {
  rare: 'Редкая',
  epic: 'Эпическая',
  legendary: 'Легендарная',
};

export function CaseManager({ setNotice }: { setNotice: (message: string) => void }) {
  const [cases, setCases] = useState<CaseRow[]>([]);
  const [stats, setStats] = useState<Stats>({ total: 0, unopened: 0, opened: 0, daily: 0, granted: 0 });
  const [username, setUsername] = useState('');
  const [amount, setAmount] = useState('1');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [granting, setGranting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  async function load() {
    const response = await fetch('/api/admin/cases', { cache: 'no-store' });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || 'Не удалось загрузить кейсы.');
    setCases(payload.cases || []);
    setStats(payload.stats || { total: 0, unopened: 0, opened: 0, daily: 0, granted: 0 });
  }

  useEffect(() => {
    let current = true;
    load()
      .catch((reason) => {
        if (current) setNotice(reason?.message || 'Не удалось загрузить кейсы.');
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [setNotice]);

  async function grant(event: React.FormEvent) {
    event.preventDefault();
    setGranting(true);
    try {
      const response = await fetch('/api/admin/cases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), amount: Number(amount) || 1 }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Не удалось выдать кейсы.');
      setNotice(`Выдано кейсов: ${payload.granted}. Получатель: ${payload.username}.`);
      setUsername('');
      setAmount('1');
      await load();
    } catch (reason: any) {
      setNotice(reason?.message || 'Не удалось выдать кейсы.');
    } finally {
      setGranting(false);
    }
  }

  const visible = query.trim()
    ? cases.filter((item) => `${item.username} ${item.card_name || ''} ${item.card_role || ''}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
    : cases;

  async function removeCase(item: CaseRow) {
    if (confirmDeleteId !== item.id) {
      setConfirmDeleteId(item.id);
      return;
    }
    setDeletingId(item.id);
    try {
      const response = await fetch(`/api/admin/cases/${item.id}`, { method: 'DELETE' });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Не удалось удалить кейс.');
      setConfirmDeleteId(null);
      setNotice(`Кейс #${item.id} удалён.`);
      await load();
    } catch (reason: any) {
      setNotice(reason?.message || 'Не удалось удалить кейс.');
    } finally {
      setDeletingId(null);
    }
  }

  if (loading) return <div className="admin-loading"><span className="top-loading-orb" />Загружаем кейсы…</div>;

  return (
    <section className="admin-cases">
      <div className="admin-panel-heading">
        <div>
          <div className="eyebrow">ТОЛЬКО ВЛАДЕЛЕЦ СЕТИ</div>
          <h2>УПРАВЛЕНИЕ КЕЙСАМИ</h2>
          <p>Ежедневный кейс игроки получают сами раз в сутки по московскому времени. Здесь можно выдать дополнительные кейсы за ивенты и активность.</p>
        </div>
        <Gift size={22} />
      </div>

      <div className="admin-case-stats">
        <article><PackageOpen size={17} /><strong>{stats.unopened}</strong><span>неоткрытых</span></article>
        <article><Sparkles size={17} /><strong>{stats.opened}</strong><span>открыто</span></article>
        <article><Gift size={17} /><strong>{stats.daily}</strong><span>ежедневных</span></article>
        <article><Trophy size={17} /><strong>{stats.granted}</strong><span>выдано вручную</span></article>
      </div>

      <form className="admin-case-grant" onSubmit={grant}>
        <div className="admin-case-grant-heading">
          <span className="admin-case-grant-icon"><Send size={18} /></span>
          <div>
            <strong>Выдать кейсы игроку</strong>
            <small>До 50 кейсов за одну выдачу. Игрок должен быть зарегистрирован на сайте.</small>
          </div>
        </div>
        <label>
          Ник игрока
          <input value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Например, Fastysh" required />
        </label>
        <label>
          Количество
          <input type="number" min={1} max={50} value={amount} onChange={(event) => setAmount(event.target.value)} required />
        </label>
        <button type="submit" disabled={granting}>
          <Gift size={15} /> {granting ? 'Выдаём…' : 'Выдать кейсы'}
        </button>
      </form>

      <div className="admin-case-history-heading">
        <div>
          <div className="eyebrow">ИСТОРИЯ</div>
          <h3>ПОСЛЕДНИЕ КЕЙСЫ</h3>
        </div>
        <label className="admin-case-search">
          <Search size={14} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Поиск по игроку или карточке" />
        </label>
      </div>

      {!visible.length ? (
        <div className="admin-empty">
          <Users size={24} />
          <div><strong>Кейсов пока нет</strong><p>Выдайте первый кейс или дождитесь ежедневного получения игроками.</p></div>
        </div>
      ) : (
        <div className="admin-case-table-wrap">
          <table className="admin-case-table">
            <thead>
              <tr>
                <th>#</th>
                <th>ИГРОК</th>
                <th>ИСТОЧНИК</th>
                <th>СТАТУС</th>
                <th>КАРТОЧКА</th>
                <th>ВЫДАЛ</th>
                <th>ДАТА</th>
                <th aria-label="Действия"></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((item) => (
                <tr key={item.id}>
                  <td>{item.id}</td>
                  <td><strong>{item.username}</strong></td>
                  <td>{item.source === 'daily' ? 'Ежедневный' : 'Выдача'}</td>
                  <td>
                    <span className={`admin-case-status admin-case-status-${item.status}`}>
                      {item.status === 'opened' ? 'Открыт' : 'Не открыт'}
                    </span>
                  </td>
                  <td>
                    {item.card_name ? (
                      <span className={`admin-case-card admin-case-card-${item.card_rarity || 'rare'}`}>
                        {item.card_name}
                        <small>{item.card_kind === 'staff' ? item.card_role : `LT3 · ${item.card_mode || 'игрок'}`}</small>
                      </span>
                    ) : <span className="admin-case-muted">Ещё не открыт</span>}
                  </td>
                  <td>{item.granted_by_name || '—'}</td>
                  <td>{new Date(item.created_at).toLocaleDateString('ru-RU')}</td>
                  <td>
                    <button
                      type="button"
                      className={`admin-case-delete${confirmDeleteId === item.id ? ' is-confirming' : ''}`}
                      onClick={() => removeCase(item)}
                      disabled={deletingId === item.id}
                      title={confirmDeleteId === item.id ? 'Нажмите ещё раз, чтобы удалить' : 'Удалить кейс'}
                    >
                      {deletingId === item.id ? '…' : confirmDeleteId === item.id ? 'Удалить?' : <Trash2 size={13} />}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
