'use client';

import { useEffect, useState } from 'react';
import { modes, tiers } from '@/lib/data';

type PlayerStatus = 'active' | 'restricted' | 'retired';
type Player = { id?: number; name: string; status: PlayerStatus };
type Row = { id?: number; name: string; order_index: number; label: string; players: Player[] };

const playerStatuses: PlayerStatus[] = ['active', 'restricted', 'retired'];
const statusMeta: Record<PlayerStatus, { label: string; className: string }> = {
  active: { label: 'Active', className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' },
  restricted: { label: 'Restricted', className: 'border-red-500/30 bg-red-500/10 text-red-300' },
  retired: { label: 'Retired', className: 'border-zinc-500/30 bg-zinc-500/10 text-zinc-300' },
};

function tierLabel(name: string) {
  return tiers.find((tier) => tier.name === name)?.label || '#52525b';
}

function normalizeRows(data: any[]): Row[] {
  return data.map((tier) => ({
    ...tier,
    label: tierLabel(tier.name),
    players: (tier.players || []).map((player: any) => {
      const status = (typeof player === 'string' ? 'active' : player.status) as PlayerStatus;
      return {
        id: typeof player === 'string' ? undefined : player.id,
        name: typeof player === 'string' ? player : player.player_name,
        status: playerStatuses.includes(status) ? status : 'active',
      };
    }),
  }));
}

export function TierManager({ setNotice }: { setNotice: (message: string) => void }) {
  const [mode, setMode] = useState('vanilla');
  const [rows, setRows] = useState<Row[]>([]);
  const [drag, setDrag] = useState<{ name: string; from: number } | null>(null);
  const [playerName, setPlayerName] = useState('');
  const [targetTier, setTargetTier] = useState('');
  const [newTier, setNewTier] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function fetchRows() {
    const response = await fetch(`/api/tiers/${mode}`, { cache: 'no-store' });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Не удалось загрузить тир-лист режима.');
    return normalizeRows(data.tiers || []);
  }

  useEffect(() => {
    let current = true;
    setLoading(true);
    setNewTier('');
    fetchRows()
      .then((next) => {
        if (!current) return;
        setRows(next);
        setTargetTier(next[0]?.name || '');
      })
      .catch((error) => {
        if (!current) return;
        setRows([]);
        setTargetTier('');
        setNotice(error.message);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [mode, setNotice]);

  async function save(nextRows: Row[], successMessage = 'Тир-лист сохранён.') {
    setSaving(true);
    try {
      const response = await fetch(`/api/tiers/${mode}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tiers: nextRows.map((row) => ({
            name: row.name,
            players: row.players.map((player) => ({ name: player.name, status: player.status })),
          })),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice(data.error || 'Не удалось сохранить тир-лист. Нужны права тестера или администратора.');
        return false;
      }
      const normalized = normalizeRows(data.tiers || []);
      setRows(normalized);
      setTargetTier((current) => (normalized.some((row) => row.name === current) ? current : normalized[0]?.name || ''));
      setNotice(successMessage);
      return true;
    } catch {
      setNotice('Не удалось связаться с сервером.');
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function addPlayer(event: React.FormEvent) {
    event.preventDefault();
    const name = playerName.trim();
    if (!name) return;
    if (!targetTier) {
      setNotice('Сначала добавьте хотя бы один тир.');
      return;
    }
    const normalized = name.toLocaleLowerCase();
    const nextRows = rows.map((row) => ({
      ...row,
      players: row.name === targetTier
        ? [...row.players.filter((player) => player.name.toLocaleLowerCase() !== normalized), { name, status: 'active' as PlayerStatus }]
        : row.players.filter((player) => player.name.toLocaleLowerCase() !== normalized),
    }));
    if (!nextRows.some((row) => row.name === targetTier)) {
      nextRows.push({ name: targetTier, order_index: nextRows.length, label: tierLabel(targetTier), players: [{ name, status: 'active' }] });
    }
    setPlayerName('');
    await save(nextRows, `Игрок ${name} добавлен.`);
  }

  async function removePlayer(rowIndex: number, name: string) {
    if (!window.confirm(`Убрать игрока ${name} из тир-листа?`)) return;
    const nextRows = rows.map((row, index) => (index === rowIndex ? { ...row, players: row.players.filter((player) => player.name !== name) } : row));
    await save(nextRows, `Игрок ${name} убран из тир-листа.`);
  }

  async function changeStatus(rowIndex: number, name: string, status: PlayerStatus) {
    const nextRows = rows.map((row, index) =>
      index === rowIndex ? { ...row, players: row.players.map((player) => (player.name === name ? { ...player, status } : player)) } : row,
    );
    setRows(nextRows);
    const saved = await save(nextRows, `Статус ${name}: ${statusMeta[status].label}.`);
    if (!saved) {
      try {
        setRows(await fetchRows());
      } catch {}
    }
  }

  async function addTier(event: React.FormEvent) {
    event.preventDefault();
    if (!newTier) return;
    if (rows.some((row) => row.name.toLocaleLowerCase() === newTier.toLocaleLowerCase())) {
      setNotice('Такой тир уже есть в списке.');
      return;
    }
    const nextRows = [...rows, { name: newTier, order_index: rows.length, label: tierLabel(newTier), players: [] }];
    setNewTier('');
    setTargetTier(newTier);
    await save(nextRows, `Тир ${newTier} добавлен.`);
  }

  async function removeTier(row: Row) {
    if (!window.confirm(`Удалить тир ${row.name}? Все игроки из него будут удалены из тир-листа.`)) return;
    const nextRows = rows.filter((item) => item.name !== row.name);
    const saved = await save(nextRows, `Тир ${row.name} удалён.`);
    if (saved && targetTier === row.name) setTargetTier(nextRows[0]?.name || '');
  }

  function dropOn(targetIndex: number) {
    if (!drag) return;
    if (drag.from === targetIndex) {
      setDrag(null);
      return;
    }
    const player = rows[drag.from]?.players.find((item) => item.name === drag.name);
    if (!player) {
      setDrag(null);
      return;
    }
    const nextRows = rows.map((row, index) => {
      const players = row.players.filter((item) => item.name !== drag.name);
      if (index === targetIndex) players.push(player);
      return { ...row, players };
    });
    setRows(nextRows);
    setDrag(null);
    setNotice('Игрок перемещён. Нажмите «Сохранить изменения», чтобы записать тир-лист.');
  }

  const availableTiers = tiers.filter((tier) => !rows.some((row) => row.name === tier.name));

  return (
    <div className="mt-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <label className="text-xs text-zinc-400">
          Режим
          <select
            value={mode}
            onChange={(event) => setMode(event.target.value)}
            className="ml-2 rounded border border-white/10 bg-[#111] px-3 py-2 text-xs text-white"
          >
            {modes.map((item) => (
              <option value={item.slug} key={item.slug}>{item.name}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => save(rows)}
          disabled={loading || saving}
          className="rounded bg-amber-500 px-4 py-2 text-xs font-bold text-black disabled:cursor-wait disabled:opacity-60"
        >
          {saving ? 'Сохраняем…' : 'Сохранить изменения'}
        </button>
      </div>

      <div className="mb-5 grid gap-3 lg:grid-cols-2">
        <form onSubmit={addPlayer} className="grid gap-3 rounded-lg border border-white/10 bg-[#111] p-4 sm:grid-cols-[1fr_140px_auto] sm:items-end">
          <label className="text-xs text-zinc-400">
            Ник игрока
            <input
              value={playerName}
              onChange={(event) => setPlayerName(event.target.value)}
              maxLength={32}
              required
              placeholder="Например, Player123"
              className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-500"
            />
          </label>
          <label className="text-xs text-zinc-400">
            Тир
            <select
              value={targetTier}
              onChange={(event) => setTargetTier(event.target.value)}
              disabled={!rows.length}
              className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-2.5 text-sm text-white disabled:opacity-50"
            >
              {rows.length ? rows.map((row) => <option value={row.name} key={row.name}>{row.name}</option>) : <option value="">Нет тиров</option>}
            </select>
          </label>
          <button disabled={!rows.length || saving} className="rounded bg-amber-500 px-4 py-2.5 text-xs font-bold text-black disabled:cursor-not-allowed disabled:opacity-50">
            Добавить игрока
          </button>
        </form>

        <form onSubmit={addTier} className="grid gap-3 rounded-lg border border-white/10 bg-[#111] p-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <label className="text-xs text-zinc-400">
            Добавить тир
            <select
              value={newTier}
              onChange={(event) => setNewTier(event.target.value)}
              disabled={!availableTiers.length || saving}
              className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-2.5 text-sm text-white disabled:opacity-50"
            >
              <option value="">{availableTiers.length ? 'Выберите тир' : 'Все стандартные тиры добавлены'}</option>
              {availableTiers.map((tier) => <option value={tier.name} key={tier.name}>{tier.name}</option>)}
            </select>
          </label>
          <button disabled={!newTier || saving} className="rounded border border-amber-500/60 px-4 py-2.5 text-xs font-bold text-amber-400 disabled:cursor-not-allowed disabled:opacity-50">
            Добавить тир
          </button>
        </form>
      </div>

      <p className="mb-3 text-xs text-zinc-500">
        Статусы: <span className="text-emerald-300">Active</span> — обычный игрок, <span className="text-red-300">Restricted</span> — ограничен, <span className="text-zinc-300">Retired</span> — завершил выступления. Перетаскивай игроков между тирами и сохраняй изменения.
      </p>

      {loading ? (
        <p className="text-xs text-zinc-500">Загружаем тир-лист…</p>
      ) : rows.length ? (
        <div className="space-y-3">
          {rows.map((row, rowIndex) => (
            <div key={row.name} className="tier-row" onDragOver={(event) => event.preventDefault()} onDrop={() => dropOn(rowIndex)}>
              <div className="tier-label" style={{ background: row.label }}>{row.name}</div>
              <div className="tier-players">
                {row.players.length ? row.players.map((player) => (
                  <div
                    key={player.name}
                    draggable
                    onDragStart={() => setDrag({ name: player.name, from: rowIndex })}
                    className="flex items-center gap-1.5 rounded border border-white/10 bg-black/30 px-2 py-1.5 text-xs text-zinc-300"
                  >
                    <span className="cursor-grab active:cursor-grabbing">⠿ {player.name}</span>
                    <select
                      value={player.status}
                      onChange={(event) => changeStatus(rowIndex, player.name, event.target.value as PlayerStatus)}
                      disabled={saving}
                      aria-label={`Статус игрока ${player.name}`}
                      className={`rounded border px-1.5 py-1 text-[10px] font-bold outline-none ${statusMeta[player.status].className}`}
                    >
                      {playerStatuses.map((status) => <option value={status} key={status}>{statusMeta[status].label}</option>)}
                    </select>
                    <button
                      type="button"
                      onClick={() => removePlayer(rowIndex, player.name)}
                      disabled={saving}
                      title={`Убрать ${player.name}`}
                      className="text-sm leading-none text-zinc-500 hover:text-red-400 disabled:opacity-50"
                    >
                      ×
                    </button>
                  </div>
                )) : <span className="text-xs text-zinc-600">Нет игроков</span>}
                <button
                  type="button"
                  onClick={() => removeTier(row)}
                  disabled={saving}
                  className="ml-auto text-[10px] text-zinc-500 hover:text-red-400 disabled:opacity-50"
                >
                  Удалить тир
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-white/10 p-6 text-sm text-zinc-500">
          В этом режиме нет тиров. Добавьте стандартный тир через форму выше.
        </p>
      )}
    </div>
  );
}
