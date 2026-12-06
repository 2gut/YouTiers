'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, Clock, LogIn, Power, Radio, Swords, Timer, Trophy, UserRound, Users, X } from 'lucide-react';
import { Footer, Header } from './Site';

type QueueStatus = 'open' | 'paused' | 'closed';
type Permissions = { authenticated: boolean; canTest: boolean; canTake?: boolean; canManage: boolean; inQueue?: boolean; onShift?: boolean };

type ModeSummary = {
  id: number;
  name: string;
  slug: string;
  image_url: string;
  description: string;
  status: QueueStatus;
  capacity: number;
  waiting: number;
  in_progress: number;
  testers: number;
  joined?: boolean;
  tests_month: number;
  me: { status: 'waiting' | 'in_progress'; position: number | null; tester: string | null } | null;
};

type QueueOverview = { modes: ModeSummary[]; permissions: Permissions };

type QueueEntry = {
  id: number;
  user_id: number;
  player_name: string;
  joined_at: string;
  avatar_url: string | null;
  position: number;
  is_me: boolean;
};

type ActiveTest = {
  id: number;
  user_id: number;
  player_name: string;
  joined_at: string;
  test_id: number | null;
  tester_id: number | null;
  tester: string | null;
  tester_avatar: string | null;
  tier_name: string | null;
  test_status: string | null;
  is_me: boolean;
  is_mine: boolean;
};

type QueueDetail = {
  mode: { id: number; name: string; slug: string; image_url: string; description: string };
  queue: { status: QueueStatus; capacity: number; opened_at: string | null; closed_at: string | null; waiting: number; in_progress: number };
  entries: QueueEntry[];
  active: ActiveTest[];
  testers: { id: number; username: string; avatar_url: string | null; role: string; is_me?: boolean }[];
  tiers: string[];
  me: { status: 'waiting' | 'in_progress'; position: number | null; tester: string | null } | null;
  permissions: Permissions;
};

const statusLabels: Record<QueueStatus, string> = { open: 'Открыта', paused: 'На паузе', closed: 'Закрыта' };

const roleLabels: Record<string, string> = {
  Owner: 'Владелец Сети',
  Admin: 'Администратор',
  'Senior Manager': 'Менеджер Сети',
  Manager: 'Менеджер Сети',
  Tiertester: 'Тиртестер',
};

// Slugs that exist in the DB but use another icon file on the site.
const iconAliases: Record<string, string> = { crystal: 'sword', nethpot: 'npot' };
const iconSlugs = new Set(['mace', 'spear-mace', 'sword', 'axe', 'uhc', 'smp', 'npot', 'op', 'suhc', 'vanilla', 'creeper', 'dsmp']);

function modeIcon(slug: string) {
  const key = iconAliases[slug] || slug;
  return `/images/pvp-icons/${iconSlugs.has(key) ? key : 'trophy'}.png`;
}

function avatar(name: string, url: string | null, size = 48) {
  return url || `https://mc-heads.net/avatar/${encodeURIComponent(name || 'Steve')}/${size}`;
}

// Russian plural for "тестер": 1 тестер, 2 тестера, 5 тестеров.
function testerCountLabel(total: number) {
  const mod10 = total % 10;
  const mod100 = total % 100;
  if (mod10 === 1 && mod100 !== 11) return `${total} тестер`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${total} тестера`;
  return `${total} тестеров`;
}

function joinedLabel(value: string) {
  const date = new Date(value.replace(' ', 'T') + (value.includes('Z') ? '' : 'Z'));
  if (Number.isNaN(date.getTime())) return '';
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  if (minutes < 1) return 'только что';
  if (minutes < 60) return `${minutes} мин`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ч`;
  return `${Math.floor(hours / 24)} д`;
}

export function QueuePage() {
  const searchParams = useSearchParams();
  const requested = searchParams.get('mode')?.trim() || '';
  const [overview, setOverview] = useState<QueueOverview | null>(null);
  const [selected, setSelected] = useState('');
  const [detail, setDetail] = useState<QueueDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [results, setResults] = useState<Record<number, { tier: string; notes: string }>>({});
  const [cancelId, setCancelId] = useState<number | null>(null);

  const loadOverview = useCallback(async () => {
    const response = await fetch('/api/queue', { cache: 'no-store' });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || 'Не удалось загрузить очередь.');
    setOverview(payload);
    return payload as QueueOverview;
  }, []);

  const loadDetail = useCallback(async (slug: string) => {
    const response = await fetch(`/api/queue/${encodeURIComponent(slug)}`, { cache: 'no-store' });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || 'Не удалось загрузить очередь режима.');
    setDetail(payload);
    return payload as QueueDetail;
  }, []);

  useEffect(() => {
    let current = true;
    loadOverview()
      .catch((reason) => {
        if (current) setNotice(reason?.message || 'Не удалось загрузить очередь.');
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [loadOverview]);

  useEffect(() => {
    if (!overview) return;
    setSelected((current) => {
      if (requested && overview.modes.some((mode) => mode.slug === requested)) return requested;
      if (current && overview.modes.some((mode) => mode.slug === current)) return current;
      return (overview.modes.find((mode) => mode.status === 'open') || overview.modes[0])?.slug || '';
    });
  }, [overview, requested]);

  useEffect(() => {
    if (!selected) return;
    let current = true;
    loadDetail(selected).catch((reason) => {
      if (current) setNotice(reason?.message || 'Не удалось загрузить очередь режима.');
    });
    const timer = window.setInterval(() => {
      loadOverview().catch(() => {});
      loadDetail(selected).catch(() => {});
    }, 7000);
    return () => {
      current = false;
      window.clearInterval(timer);
    };
  }, [selected, loadOverview, loadDetail]);

  const selectMode = (slug: string) => {
    setSelected(slug);
    setDetail(null);
    setResults({});
    setCancelId(null);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `/queue?mode=${encodeURIComponent(slug)}`);
    }
  };

  async function act(action: string, payload: Record<string, unknown> = {}) {
    if (!selected) return;
    setBusy(action);
    setNotice('');
    try {
      const response = await fetch(`/api/queue/${encodeURIComponent(selected)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...payload }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Не удалось выполнить действие.');
      await Promise.all([loadOverview(), loadDetail(selected)]);
      if (action === 'join') setNotice('Ты в очереди. Ожидай, пока тестер возьмёт тебя на тест.');
      if (action === 'leave') setNotice('Ты вышел из очереди.');
      if (action === 'complete') {
        setNotice(`Тест завершён. Игрок получил тир ${data.tier || ''}.`.replace('  ', ' '));
        setResults({});
      }
      if (action === 'cancel') {
        setNotice('Тест отменён, игрок вернулся в очередь.');
        setCancelId(null);
      }
      if (action === 'take') setNotice('Тест начат. Проведи матч и выбери тир.');
      if (action === 'tester_join') setNotice('Ты встал в очередь тестеров. Тебя видят игроки этого режима.');
      if (action === 'tester_leave') setNotice('Ты вышел из очереди тестеров. Новые игроки этого режима к тебе не придут.');
      if (action === 'open') setNotice('Очередь открыта.');
      if (action === 'pause') setNotice('Очередь поставлена на паузу.');
      if (action === 'close') setNotice('Очередь закрыта.');
    } catch (reason: any) {
      setNotice(reason?.message || 'Не удалось выполнить действие.');
    } finally {
      setBusy('');
    }
  }

  const totals = useMemo(() => {
    const modes = overview?.modes || [];
    return {
      open: modes.filter((mode) => mode.status === 'open').length,
      waiting: modes.reduce((sum, mode) => sum + mode.waiting, 0),
      in_progress: modes.reduce((sum, mode) => sum + mode.in_progress, 0),
    };
  }, [overview]);

  const permissions = detail?.permissions || overview?.permissions;
  const me = detail?.me || null;
  const ownActive = Boolean(detail?.active.some((test) => test.is_mine));
  // A tester is on shift only while standing in at least one mode tester queue.
  const inQueue = Boolean(permissions?.inQueue);
  const onShift = Boolean(permissions?.onShift);
  const shiftModes = (overview?.modes || []).filter((mode) => mode.joined);
  const shiftLabel = shiftModes.length === 1 ? '1 очередь' : `${shiftModes.length} очереди`;

  return (
    <>
      <Header />
      <main className="queue-page">
        <section className="queue-hero">
          <div className="queue-hero-glow" />
          <div className="queue-hero-copy">
            <div className="eyebrow"><Radio size={14} /> ОЧЕРЕДЬ НА ТИР-ТЕСТ</div>
            <h1>ВСТАНЬ В ОЧЕРЕДЬ.<br /><span>ПОЛУЧИ СВОЙ ТИР.</span></h1>
            <p>Выбери режим и запишись на тест. Тиртестер возьмёт тебя из очереди, проведёт матч и сразу внесёт результат в тир-лист.</p>
          </div>
          <div className="queue-hero-stats">
            <article><span><Swords size={15} /> Открыто режимов</span><b>{totals.open}</b></article>
            <article><span><Users size={15} /> В очередях</span><b>{totals.waiting}</b></article>
            <article><span><Timer size={15} /> Тестируется</span><b>{totals.in_progress}</b></article>
          </div>
        </section>

        {notice && <div className="queue-notice">{notice}</div>}

        {loading ? (
          <div className="queue-loading"><span className="top-loading-orb" />Загружаем очереди…</div>
        ) : !overview?.modes.length ? (
          <div className="queue-empty-state"><Users size={26} /><strong>Очередей пока нет</strong><p>Режимы появятся здесь, как только администратор их создаст.</p></div>
        ) : (
          <div className="queue-layout">
            <aside className="queue-side">
              <div className="queue-side-heading"><span>РЕЖИМЫ</span><b>{overview.modes.length}</b></div>
              <div className="queue-mode-list">
                {overview.modes.map((mode) => (
                  <button
                    type="button"
                    key={mode.slug}
                    className={`queue-mode${selected === mode.slug ? ' active' : ''}`}
                    onClick={() => selectMode(mode.slug)}
                  >
                    <img src={modeIcon(mode.slug)} alt="" />
                    <span>
                      <strong>{mode.name}</strong>
                      <small>{mode.waiting}/{mode.capacity} в очереди · {testerCountLabel(mode.testers)}</small>
                    </span>
                    {mode.joined && <em className="queue-mode-me">ты</em>}
                    <i className={`queue-status-dot ${mode.status}`} title={statusLabels[mode.status]} />
                  </button>
                ))}
              </div>
            </aside>

            <div className="queue-main">
              {!detail || detail.mode.slug !== selected ? (
                <div className="queue-loading"><span className="top-loading-orb" />Загружаем режим…</div>
              ) : (
                <>
                  {permissions?.canTest && (
                    <section className={`queue-shift${inQueue ? ' is-on' : ''}`}>
                      <div className="queue-shift-info">
                        <span className="queue-shift-dot" />
                        <div>
                          <strong>{inQueue ? 'Ты в очереди тестеров' : onShift ? 'Ты на смене в другом режиме' : 'Ты не в очереди тестеров'}</strong>
                          <small>
                            {inQueue
                              ? `Тебя видят игроки этого режима. Ты на смене, пока стоишь хотя бы в одной очереди тестеров (сейчас: ${shiftLabel}).`
                              : !permissions.canTake
                                ? 'Ты не назначен на этот режим, поэтому не можешь встать в его очередь тестеров.'
                                : onShift
                                  ? `Ты на смене (${shiftLabel}), но в этом режиме игроки тебя не видят. Встань в очередь тестеров, чтобы брать игроков здесь.`
                                  : 'Встань в очередь тестеров, чтобы брать игроков этого режима. По умолчанию никто не на смене.'}
                          </small>
                        </div>
                      </div>
                      {permissions.canTake && (
                        <button
                          type="button"
                          className={`queue-shift-button${inQueue ? ' off' : ' on'}`}
                          onClick={() => act(inQueue ? 'tester_leave' : 'tester_join')}
                          disabled={busy === 'tester_join' || busy === 'tester_leave'}
                        >
                          <Power size={14} /> {busy === 'tester_join' || busy === 'tester_leave' ? 'Меняем…' : inQueue ? 'Выйти из очереди тестеров' : 'Встать в очередь тестеров'}
                        </button>
                      )}
                    </section>
                  )}
                  <section className="queue-panel queue-mode-panel">
                    <div className="queue-mode-head">
                      <div className="queue-mode-title">
                        <img src={modeIcon(detail.mode.slug)} alt="" />
                        <div>
                          <div className="eyebrow">ТИР-ТЕСТ</div>
                          <h2>{detail.mode.name}</h2>
                          <span className={`queue-badge ${detail.queue.status}`}>{statusLabels[detail.queue.status]}</span>
                        </div>
                      </div>
                      <div className="queue-stats">
                        <article><b>{detail.queue.waiting}</b><span>в очереди</span></article>
                        <article><b>{detail.testers.length}</b><span>тестеров</span></article>
                        <article><b>{detail.queue.in_progress}</b><span>тестируется</span></article>
                      </div>
                    </div>

                    <div className="queue-join-row">
                      {!permissions?.authenticated ? (
                        <Link href="/profile" className="queue-join-button"><LogIn size={15} /> Войти, чтобы встать в очередь</Link>
                      ) : me?.status === 'in_progress' ? (
                        <div className="queue-my-test"><span className="queue-my-test-dot" /> Тебя тестирует <b>{me.tester || 'тиртестер'}</b>. Приготовься к матчу.</div>
                      ) : me?.status === 'waiting' ? (
                        <div className="queue-my-wait">
                          <span><Clock size={14} /> Ты <b>#{me.position}</b> в очереди</span>
                          <button type="button" onClick={() => act('leave')} disabled={busy === 'leave'}>Выйти из очереди</button>
                        </div>
                      ) : detail.queue.status !== 'open' ? (
                        <div className="queue-closed-note"><X size={14} /> Очередь {detail.queue.status === 'paused' ? 'на паузе' : 'закрыта'}. Запись временно недоступна.</div>
                      ) : detail.queue.waiting >= detail.queue.capacity ? (
                        <div className="queue-closed-note"><X size={14} /> Очередь заполнена. Попробуй позже.</div>
                      ) : (
                        <button type="button" className="queue-join-button" onClick={() => act('join')} disabled={busy === 'join'}>
                          <ArrowRight size={15} /> {busy === 'join' ? 'Встаём…' : 'Встать'}
                        </button>
                      )}

                      {permissions?.canTest && (
                        <div className="queue-staff-actions">
                          {permissions.canTake ? (
                            <button
                              type="button"
                              className="queue-take-button"
                              onClick={() => act('take')}
                              disabled={busy === 'take' || detail.queue.status !== 'open' || ownActive || !detail.queue.waiting || !inQueue}
                            >
                              <Swords size={14} /> {ownActive ? 'У тебя активный тест' : !inQueue ? 'Встань в очередь тестеров' : 'Взять следующего'}
                            </button>
                          ) : (
                            <span className="queue-closed-note"><X size={14} /> Ты не назначен на этот режим.</span>
                          )}
                          {permissions.canTake && !inQueue && (
                            <span className="queue-closed-note"><Power size={14} /> Встань в очередь тестеров, чтобы брать игроков.</span>
                          )}
                          {permissions.canManage && (
                            <>
                              {detail.queue.status !== 'open' && <button type="button" onClick={() => act('open')} disabled={busy === 'open'}>Открыть</button>}
                              {detail.queue.status === 'open' && <button type="button" onClick={() => act('pause')} disabled={busy === 'pause'}>Пауза</button>}
                              {detail.queue.status !== 'closed' && <button type="button" onClick={() => act('close')} disabled={busy === 'close'}>Закрыть</button>}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </section>

                  <div className="queue-columns">
                    <div className="queue-column">
                      <section className="queue-panel">
                        <div className="queue-block-heading"><span>ТЕСТЕРЫ</span><b>{detail.testers.length}</b></div>
                        {detail.testers.length ? (
                          <div className="queue-tester-list">
                            {detail.testers.map((tester) => (
                              <div className="queue-tester" key={tester.id}>
                                <img src={avatar(tester.username, tester.avatar_url)} alt="" />
                                <div><strong>{tester.username}</strong><small>{roleLabels[tester.role] || tester.role}</small></div>
                                {tester.is_me && <em>ты</em>}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="queue-empty">
                            <X size={17} />
                            Тестеры не встали в очередь этого режима.
                          </div>
                        )}
                      </section>

                      <section className="queue-panel">
                        <div className="queue-block-heading"><span>ИГРОКИ</span><b>{detail.queue.waiting}/{detail.queue.capacity}</b></div>
                        {detail.entries.length ? (
                          <div className="queue-player-list">
                            {detail.entries.map((entry) => (
                              <div className={`queue-player${entry.is_me ? ' is-me' : ''}`} key={entry.id}>
                                <span className="queue-position">{entry.position}</span>
                                <img src={avatar(entry.player_name, entry.avatar_url)} alt="" />
                                <div className="queue-player-name">
                                  <strong>{entry.player_name}</strong>
                                  <small>{joinedLabel(entry.joined_at)} в очереди</small>
                                </div>
                                {entry.is_me && <em>ты</em>}
                                {permissions?.canTake && inQueue && detail.queue.status === 'open' && !ownActive && !entry.is_me && (
                                  <button type="button" onClick={() => act('take', { entryId: entry.id })} disabled={busy === 'take'}>Взять</button>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="queue-empty"><UserRound size={18} /> Очередь пуста. Будь первым.</div>
                        )}
                      </section>
                    </div>

                    <div className="queue-column">
                      <section className="queue-panel">
                        <div className="queue-block-heading"><span>АКТИВНЫЕ ТЕСТЫ</span><b>{detail.active.length}</b></div>
                        {detail.active.length ? (
                          <div className="queue-active-list">
                            {detail.active.map((test) => {
                              const result = results[test.id] || { tier: '', notes: '' };
                              return (
                                <article className={`queue-active${test.is_me ? ' is-me' : ''}`} key={test.id}>
                                  <div className="queue-active-head">
                                    <img src={avatar(test.player_name, null)} alt="" />
                                    <div>
                                      <strong>{test.player_name}</strong>
                                      <small>Тестер: {test.tester || '—'}</small>
                                    </div>
                                    <span className="queue-live"><i /> Live</span>
                                  </div>
                                  {test.is_mine ? (
                                    <div className="queue-result-form">
                                      <label>
                                        Тир
                                        <select
                                          value={result.tier}
                                          onChange={(event) => setResults((current) => ({ ...current, [test.id]: { ...result, tier: event.target.value } }))}
                                        >
                                          <option value="">Выбери тир</option>
                                          {detail.tiers.map((tier) => <option key={tier} value={tier}>{tier}</option>)}
                                        </select>
                                      </label>
                                      <label>
                                        Заметка
                                        <input
                                          value={result.notes}
                                          maxLength={500}
                                          placeholder="Необязательно"
                                          onChange={(event) => setResults((current) => ({ ...current, [test.id]: { ...result, notes: event.target.value } }))}
                                        />
                                      </label>
                                      <div className="queue-result-actions">
                                        <button
                                          type="button"
                                          className="queue-complete-button"
                                          onClick={() => act('complete', { entryId: test.id, tier: result.tier, notes: result.notes })}
                                          disabled={busy === 'complete' || !result.tier}
                                        >
                                          <Trophy size={14} /> Завершить тест
                                        </button>
                                        <button
                                          type="button"
                                          className={`queue-cancel-button${cancelId === test.id ? ' confirm' : ''}`}
                                          onClick={() => {
                                            if (cancelId !== test.id) {
                                              setCancelId(test.id);
                                              return;
                                            }
                                            act('cancel', { entryId: test.id });
                                          }}
                                          disabled={busy === 'cancel'}
                                        >
                                          {cancelId === test.id ? 'Точно отменить?' : 'Отменить'}
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="queue-active-note">Матч идёт. Результат появится в тир-листе после завершения.</div>
                                  )}
                                </article>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="queue-empty"><Swords size={18} /> Сейчас никто не тестируется.</div>
                        )}
                      </section>

                      <section className="queue-panel queue-how">
                        <div className="queue-block-heading"><span>КАК ЭТО РАБОТАЕТ</span></div>
                        <ol>
                          <li><b>Встань в очередь</b><span>Выбери режим и нажми «Встать».</span></li>
                          <li><b>Дождись тестера</b><span>Тиртестер возьмёт тебя из очереди и начнёт матч.</span></li>
                          <li><b>Сыграй честно</b><span>Покажи механику и получи свой тир.</span></li>
                          <li><b>Результат сразу в тир-листе</b><span>Тестер выберет тир и завершит тест.</span></li>
                        </ol>
                      </section>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
