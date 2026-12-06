'use client';

import { useEffect, useState } from 'react';

type Mode = { id: number; name: string; slug: string };
type TierPlayer = { id: number; player_name: string; status?: string };
type Tier = { id: number; name: string; players: TierPlayer[] };

export function TierAssign({ setNotice }: { setNotice: (message: string) => void }) {
  const [modes, setModes] = useState<Mode[]>([]);
  const [modeId, setModeId] = useState('');
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [tierId, setTierId] = useState('');
  const [playerName, setPlayerName] = useState('');
  const [loadingModes, setLoadingModes] = useState(true);
  const [loadingTiers, setLoadingTiers] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState('');

  const selectedMode = modes.find((mode) => String(mode.id) === modeId);
  const selectedTier = tiers.find((tier) => String(tier.id) === tierId);

  useEffect(() => {
    let current = true;
    fetch('/api/modes', { cache: 'no-store' })
      .then((response) => response.json())
      .then((data) => {
        if (!current) return;
        const allModes: Mode[] = data.modes || [];
        const allowed: number[] = Array.isArray(data.tester_modes) ? data.tester_modes : [];
        const nextModes = allowed.length ? allModes.filter((mode) => allowed.includes(mode.id)) : allModes;
        setModes(nextModes);
        setModeId((value) => (nextModes.some((mode) => String(mode.id) === value) ? value : String(nextModes[0]?.id || '')));
      })
      .catch(() => {
        if (current) setNotice('Не удалось загрузить список режимов.');
      })
      .finally(() => {
        if (current) setLoadingModes(false);
      });
    return () => {
      current = false;
    };
  }, [setNotice]);

  useEffect(() => {
    if (!selectedMode) {
      setTiers([]);
      setTierId('');
      return;
    }
    let current = true;
    setLoadingTiers(true);
    fetch(`/api/tiers/${selectedMode.slug}`, { cache: 'no-store' })
      .then((response) => response.json())
      .then((data) => {
        if (!current) return;
        const nextTiers: Tier[] = data.tiers || [];
        setTiers(nextTiers);
        setTierId((value) => (nextTiers.some((tier) => String(tier.id) === value) ? value : String(nextTiers[0]?.id || '')));
      })
      .catch(() => {
        if (current) {
          setTiers([]);
          setTierId('');
          setNotice('Не удалось загрузить тиры выбранного режима.');
        }
      })
      .finally(() => {
        if (current) setLoadingTiers(false);
      });
    return () => {
      current = false;
    };
  }, [selectedMode, setNotice]);

  async function refreshTiers() {
    if (!selectedMode) return;
    const response = await fetch(`/api/tiers/${selectedMode.slug}`, { cache: 'no-store' });
    const data = await response.json().catch(() => ({}));
    if (response.ok) {
      const nextTiers: Tier[] = data.tiers || [];
      setTiers(nextTiers);
      setTierId((value) => (nextTiers.some((tier) => String(tier.id) === value) ? value : String(nextTiers[0]?.id || '')));
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const player = playerName.trim();
    if (!selectedMode || !selectedTier || !player) {
      setNotice('Выберите режим и тир, затем укажите ник игрока.');
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch('/api/tests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode_id: selectedMode.id,
          player_name: player,
          tier_id: selectedTier.id,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice(data.error || 'Не удалось выдать тир. Проверьте права и данные.');
        return;
      }
      setPlayerName('');
      setLastResult(`${player} → ${selectedMode.name} / ${selectedTier.name}`);
      setNotice(`Игрок ${player} получил тир ${selectedTier.name} в режиме ${selectedMode.name}.`);
      await refreshTiers();
    } catch {
      setNotice('Не удалось связаться с сервером.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-5">
      <form onSubmit={submit} className="grid gap-3 rounded-lg border border-white/10 bg-[#111] p-4 lg:grid-cols-[1.1fr_1fr_1fr_auto] lg:items-end">
        <label className="text-xs text-zinc-400">
          Режим
          <select
            value={modeId}
            onChange={(event) => setModeId(event.target.value)}
            disabled={loadingModes || submitting}
            className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-2.5 text-sm text-white disabled:opacity-50"
          >
            {modes.map((mode) => (
              <option value={mode.id} key={mode.id}>{mode.name}</option>
            ))}
          </select>
        </label>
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
            value={tierId}
            onChange={(event) => setTierId(event.target.value)}
            disabled={loadingTiers || !tiers.length || submitting}
            className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-2.5 text-sm text-white disabled:opacity-50"
          >
            {tiers.length ? tiers.map((tier) => (
              <option value={tier.id} key={tier.id}>{tier.name}</option>
            )) : <option value="">Нет тиров</option>}
          </select>
        </label>
        <button
          disabled={loadingModes || loadingTiers || submitting || !selectedMode || !selectedTier || !playerName.trim()}
          className="rounded bg-amber-500 px-5 py-2.5 text-xs font-bold text-black disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? 'Выдаём…' : 'Выдать тир'}
        </button>
      </form>

      <p className="mt-3 text-xs text-zinc-500">
        Выдача тира создаёт результат теста и сразу добавляет игрока в выбранный тир. Если игрок уже был в другом тире этого режима, он будет перенесён.
      </p>
      {lastResult && <p className="mt-2 text-xs text-emerald-400">Последняя выдача: {lastResult}</p>}

      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-zinc-200">Текущий тир-лист{selectedMode ? `: ${selectedMode.name}` : ''}</h2>
          <span className="text-[10px] text-zinc-500">{loadingTiers ? 'Загружаем…' : `${tiers.reduce((total, tier) => total + tier.players.length, 0)} игроков`}</span>
        </div>
        {tiers.length ? (
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {tiers.map((tier) => (
              <div key={tier.id} className="rounded-lg border border-white/10 bg-[#0d0d0d] p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <strong className="text-xs text-amber-400">{tier.name}</strong>
                  <span className="text-[10px] text-zinc-600">{tier.players.length}</span>
                </div>
                {tier.players.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {tier.players.map((player) => (
                      <span
                        key={player.id}
                        className={`rounded border px-2 py-1 text-[11px] ${
                          player.status === 'restricted'
                            ? 'border-red-500/30 bg-red-500/10 text-red-300'
                            : player.status === 'retired'
                              ? 'border-zinc-500/30 bg-zinc-500/10 text-zinc-300'
                              : 'border-white/10 bg-black/30 text-zinc-300'
                        }`}
                      >
                        {player.player_name}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-[11px] text-zinc-600">Нет игроков</span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-white/10 p-5 text-xs text-zinc-500">
            {loadingTiers ? 'Загружаем тир-лист…' : 'В этом режиме пока нет тиров.'}
          </p>
        )}
      </section>
    </div>
  );
}
