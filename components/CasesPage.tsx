'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Clock, Gift, Layers, LogIn, PackageOpen, Search, Sparkles, Trash2, Trophy, UserRound, X } from 'lucide-react';
import { Footer, Header } from './Site';

type CaseItem = {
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
};

type CasesPayload = {
  cases: CaseItem[];
  unopened: CaseItem[];
  collection: CaseItem[];
  daily: { canClaim: boolean; nextClaimAt: string | null };
  pool: { players: number; staff: number; total: number };
};

type CollectionSummary = {
  username: string;
  cards: number;
  epic: number;
  legendary: number;
};

type CollectionView = {
  username: string;
  collection: CaseItem[];
  stats: { total: number; rare: number; epic: number; legendary: number };
  isSelf: boolean;
};

const rarityLabels: Record<string, string> = {
  rare: 'Редкая',
  epic: 'Эпическая',
  legendary: 'Легендарная',
};

function countdown(value: string | null, now: number) {
  if (!value) return 'доступен';
  const target = new Date(value).getTime();
  if (!Number.isFinite(target)) return 'скоро';
  const diff = Math.max(0, target - now);
  if (diff <= 0) return 'доступен';
  const minutes = Math.ceil(diff / 60000);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours > 0 ? `${hours}ч ${rest}м` : `${rest}м`;
}

function CaseCardView({ item, large = false, onDelete, confirming = false, busy = false }: {
  item: CaseItem;
  large?: boolean;
  onDelete?: () => void;
  confirming?: boolean;
  busy?: boolean;
}) {
  const rarity = item.card_rarity || 'rare';
  return (
    <article className={`case-card case-card-${rarity}${large ? ' case-card-large' : ''}`}>
      <div className="case-card-shine" />
      <span className="case-card-rarity">{rarityLabels[rarity] || 'Редкая'}</span>
      {onDelete && (
        <button
          type="button"
          className={`case-card-delete${confirming ? ' is-confirming' : ''}`}
          onClick={onDelete}
          disabled={busy}
          title={confirming ? 'Нажмите ещё раз, чтобы удалить' : 'Удалить карточку'}
          aria-label={confirming ? 'Подтвердить удаление карточки' : 'Удалить карточку'}
        >
          {busy ? '…' : confirming ? 'Удалить?' : <Trash2 size={12} />}
        </button>
      )}
      <img src={`https://mc-heads.net/avatar/${encodeURIComponent(item.card_name || 'Steve')}/128`} alt="" />
      <strong>{item.card_name}</strong>
      <div className="case-card-meta">
        {item.card_kind === 'staff'
          ? <span>{item.card_role || 'Стафф'}</span>
          : <span>LT3 · {item.card_mode || 'Игрок'}</span>}
      </div>
    </article>
  );
}

export function CasesPage() {
  const [data, setData] = useState<CasesPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [openingId, setOpeningId] = useState<number | null>(null);
  const [revealed, setRevealed] = useState<CaseItem | null>(null);
  const [now, setNow] = useState(Date.now());
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchUsers, setSearchUsers] = useState<CollectionSummary[]>([]);
  const [searchMe, setSearchMe] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [viewing, setViewing] = useState<CollectionView | null>(null);
  const [viewingName, setViewingName] = useState<string | null>(null);

  async function load() {
    const response = await fetch('/api/cases', { cache: 'no-store' });
    const payload = await response.json().catch(() => ({}));
    if (response.status === 401) {
      setData(null);
      setError('');
      return;
    }
    if (!response.ok) throw new Error(payload.error || 'Не удалось загрузить кейсы.');
    setData(payload);
    setError('');
  }

  useEffect(() => {
    let current = true;
    load()
      .catch((reason) => {
        if (current) setError(reason?.message || 'Не удалось загрузить кейсы.');
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!data) return;
    let current = true;
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/cases/collections?q=${encodeURIComponent(searchQuery.trim())}`, { cache: 'no-store' });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.error || 'Не удалось найти игроков.');
        if (!current) return;
        setSearchUsers(payload.users || []);
        setSearchMe(payload.me || '');
        setSearchError('');
      } catch (reason: any) {
        if (current) setSearchError(reason?.message || 'Не удалось найти игроков.');
      } finally {
        if (current) setSearching(false);
      }
    }, 250);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [searchQuery, data]);

  const dailyUnopened = useMemo(() => data?.unopened.find((item) => item.source === 'daily') || null, [data]);
  const canClaim = Boolean(data?.daily.canClaim && !dailyUnopened);

  async function claimDaily() {
    setClaiming(true);
    setNotice('');
    try {
      const response = await fetch('/api/cases/daily', { method: 'POST' });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Не удалось получить кейс.');
      setNotice('Ежедневный кейс получен. Откройте его ниже.');
      await load();
    } catch (reason: any) {
      setNotice(reason?.message || 'Не удалось получить кейс.');
    } finally {
      setClaiming(false);
    }
  }

  async function openCase(item: CaseItem) {
    setOpeningId(item.id);
    setNotice('');
    try {
      const response = await fetch(`/api/cases/${item.id}/open`, { method: 'POST' });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Не удалось открыть кейс.');
      setRevealed(payload.case || item);
      await load();
    } catch (reason: any) {
      setNotice(reason?.message || 'Не удалось открыть кейс.');
    } finally {
      setOpeningId(null);
    }
  }

  async function deleteCard(item: CaseItem) {
    if (confirmDeleteId !== item.id) {
      setConfirmDeleteId(item.id);
      return;
    }
    setDeletingId(item.id);
    setNotice('');
    try {
      const response = await fetch(`/api/cases/${item.id}`, { method: 'DELETE' });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Не удалось удалить карточку.');
      setConfirmDeleteId(null);
      setNotice(`Карточка ${item.card_name || ''} удалена из коллекции.`.replace('  ', ' '));
      await load();
    } catch (reason: any) {
      setNotice(reason?.message || 'Не удалось удалить карточку.');
    } finally {
      setDeletingId(null);
    }
  }

  async function openCollection(username: string) {
    setViewingName(username);
    setNotice('');
    try {
      const response = await fetch(`/api/cases/collections/${encodeURIComponent(username)}`, { cache: 'no-store' });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Не удалось загрузить коллекцию.');
      setViewing(payload);
    } catch (reason: any) {
      setNotice(reason?.message || 'Не удалось загрузить коллекцию.');
    } finally {
      setViewingName(null);
    }
  }

  return (
    <>
      <Header />
      <main className="cases-page">
        <section className="cases-hero">
          <div className="cases-hero-glow" />
          <div className="cases-hero-copy">
            <div className="eyebrow"><Gift size={14} /> КЕЙСЫ YOUTIERS</div>
            <h1>ОТКРЫВАЙ КЕЙСЫ.<br /><span>СОБИРАЙ КОЛЛЕКЦИЮ.</span></h1>
            <p>Ежедневный кейс с игроками LT3 и стаффом YouTiers. Один бесплатный кейс каждый день — заходи и забирай карточку.</p>
            <div className="cases-hero-stats">
              <span><Trophy size={15} /><b>{data?.pool.players ?? 0}</b> игроков LT3</span>
              <span><Sparkles size={15} /><b>{data?.pool.staff ?? 0}</b> стафф</span>
              <span><Layers size={15} /><b>{data?.collection.length ?? 0}</b> в коллекции</span>
            </div>
          </div>

          <div className={`cases-daily${canClaim ? ' is-ready' : ''}`}>
            <div className="cases-daily-top"><Gift size={19} /><span>ЕЖЕДНЕВНЫЙ КЕЙС</span></div>
            <div className="cases-daily-box"><PackageOpen size={54} /><span className="cases-daily-glow" /></div>
            <p>Игроки LT3 и стафф YouTiers</p>
            {loading ? (
              <span className="cases-daily-note">Загрузка…</span>
            ) : !data ? (
              <Link href="/profile" className="cases-daily-button"><LogIn size={15} /> Войти в аккаунт</Link>
            ) : dailyUnopened ? (
              <button className="cases-daily-button" onClick={() => openCase(dailyUnopened)} disabled={openingId === dailyUnopened.id}>
                <PackageOpen size={15} /> {openingId === dailyUnopened.id ? 'Открываем…' : 'Открыть кейс'}
              </button>
            ) : canClaim ? (
              <button className="cases-daily-button" onClick={claimDaily} disabled={claiming}>
                <Gift size={15} /> {claiming ? 'Получаем…' : 'Получить кейс'}
              </button>
            ) : (
              <span className="cases-daily-note"><Clock size={14} /> Следующий через {countdown(data.daily.nextClaimAt, now)}</span>
            )}
          </div>
        </section>

        {notice && <div className="cases-notice">{notice}</div>}

        {!loading && !data ? (
          <section className="cases-guest">
            <div className="cases-guest-icon"><Gift size={28} /></div>
            <h2>КЕЙСЫ ДОСТУПНЫ ПОСЛЕ ВХОДА</h2>
            <p>Войди в аккаунт, чтобы получать ежедневный кейс, открывать карточки игроков LT3 и собирать коллекцию стаффа.</p>
            <Link href="/profile" className="cases-guest-link"><LogIn size={16} /> Войти или создать аккаунт</Link>
          </section>
        ) : (
          <div className="cases-layout">
            <div className="cases-main">
              <section className="cases-block">
                <div className="cases-block-heading">
                  <div><div className="eyebrow">ИНВЕНТАРЬ</div><h2>НЕОТКРЫТЫЕ КЕЙСЫ</h2></div>
                  <span>{data?.unopened.length ?? 0}</span>
                </div>
                {loading ? (
                  <div className="cases-loading"><span className="top-loading-orb" />Загружаем кейсы…</div>
                ) : !data?.unopened.length ? (
                  <div className="cases-empty">
                    <PackageOpen size={24} />
                    <div><strong>Нет неоткрытых кейсов</strong><p>Забери ежедневный кейс или дождись выдачи от владельца сети.</p></div>
                  </div>
                ) : (
                  <div className="cases-unopened">
                    {data.unopened.map((item) => (
                      <article className={`case-ticket case-ticket-${item.source}`} key={item.id}>
                        <span className="case-ticket-icon"><Gift size={26} /></span>
                        <div>
                          <strong>{item.source === 'daily' ? 'Ежедневный кейс' : 'Кейс от администрации'}</strong>
                          <small>{new Date(item.created_at).toLocaleDateString('ru-RU')} · игроки LT3 и стафф</small>
                        </div>
                        <button onClick={() => openCase(item)} disabled={openingId === item.id}>
                          {openingId === item.id ? 'Открываем…' : 'Открыть'} <ArrowRight size={14} />
                        </button>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <section className="cases-block">
                <div className="cases-block-heading">
                  <div><div className="eyebrow">КОЛЛЕКЦИЯ</div><h2>ОТКРЫТЫЕ КАРТОЧКИ</h2></div>
                  <span>{data?.collection.length ?? 0}</span>
                </div>
                {!data?.collection.length ? (
                  <div className="cases-empty">
                    <Sparkles size={24} />
                    <div><strong>Коллекция пока пуста</strong><p>Открой первый кейс — карточка появится здесь.</p></div>
                  </div>
                ) : (
                  <div className="cases-collection" onMouseLeave={() => setConfirmDeleteId(null)}>
                    {data.collection.map((item) => (
                      <CaseCardView
                        item={item}
                        key={item.id}
                        onDelete={() => deleteCard(item)}
                        confirming={confirmDeleteId === item.id}
                        busy={deletingId === item.id}
                      />
                    ))}
                  </div>
                )}
              </section>
            </div>

            <aside className="cases-side">
              <section className="cases-side-card">
                <div className="eyebrow">КОЛЛЕКЦИИ ИГРОКОВ</div>
                <h3>ПОИСК ПО НИКУ</h3>
                <label className="cases-search">
                  <Search size={14} />
                  <input
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Введите ник игрока"
                    maxLength={32}
                  />
                  {searchQuery && (
                    <button type="button" onClick={() => setSearchQuery('')} aria-label="Очистить поиск"><X size={13} /></button>
                  )}
                </label>
                {searching ? (
                  <span className="cases-search-note"><span className="top-loading-orb" />Ищем игроков…</span>
                ) : searchError ? (
                  <span className="cases-search-note is-error">{searchError}</span>
                ) : searchUsers.length ? (
                  <div className="cases-search-list">
                    {searchUsers.map((user) => (
                      <button
                        type="button"
                        className="cases-search-user"
                        key={user.username}
                        onClick={() => openCollection(user.username)}
                        disabled={viewingName === user.username}
                      >
                        <img src={`https://mc-heads.net/avatar/${encodeURIComponent(user.username)}/64`} alt="" />
                        <span>
                          <strong>{user.username}{user.username === searchMe ? ' · вы' : ''}</strong>
                          <small>{user.cards} карточек · {user.legendary} легендарных</small>
                        </span>
                        {viewingName === user.username ? <span className="cases-search-busy" /> : <ArrowRight size={13} />}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="cases-search-note"><UserRound size={13} />{searchQuery.trim() ? 'Игроки не найдены.' : 'Пока нет коллекций.'}</div>
                )}
                <p>Найдите игрока по нику и откройте его коллекцию карточек. Видны только открытые карточки.</p>
              </section>
              <section className="cases-side-card">
                <div className="eyebrow">ЧТО ВНУТРИ</div>
                <h3>СОСТАВ КЕЙСОВ</h3>
                <div className="cases-pool-row"><span>Игроки LT3</span><b>{data?.pool.players ?? 0}</b></div>
                <div className="cases-pool-row"><span>Стафф YouTiers</span><b>{data?.pool.staff ?? 0}</b></div>
                <div className="cases-pool-row"><span>Всего карточек</span><b>{data?.pool.total ?? 0}</b></div>
                <p>В кейсах участвуют активные игроки LT3 из тир-листов и действующий стафф сети.</p>
              </section>
              <section className="cases-side-card">
                <div className="eyebrow">ПРАВИЛА</div>
                <h3>КАК ЭТО РАБОТАЕТ</h3>
                <ol className="cases-steps">
                  <li><b>1</b><span>Заходи каждый день и получай бесплатный кейс.</span></li>
                  <li><b>2</b><span>Открывай кейс и получай случайную карточку.</span></li>
                  <li><b>3</b><span>Собирай коллекцию игроков LT3 и стаффа.</span></li>
                </ol>
                <p>Дополнительные кейсы может выдавать только владелец сети в панели управления.</p>
              </section>
              <section className="cases-side-card cases-side-accent">
                <Trophy size={22} />
                <h3>ХОЧЕШЬ БОЛЬШЕ КЕЙСОВ?</h3>
                <p>Следи за ивентами и активностью в Discord — владелец сети выдаёт дополнительные кейсы за участие.</p>
                <a href="https://discord.gg/ehjd9WHVca" target="_blank" rel="noreferrer">Открыть Discord <ArrowRight size={14} /></a>
              </section>
            </aside>
          </div>
        )}
      </main>
      <Footer />

      {revealed && (
        <div className="case-reveal-backdrop" role="dialog" aria-modal="true" aria-label="Выпавшая карточка" onMouseDown={(event) => { if (event.target === event.currentTarget) setRevealed(null); }}>
          <div className="case-reveal">
            <button className="case-reveal-close" aria-label="Закрыть" onClick={() => setRevealed(null)}><X size={18} /></button>
            <div className="eyebrow"><Sparkles size={14} /> КЕЙС ОТКРЫТ</div>
            <h2>ВАМ ВЫПАЛО</h2>
            <CaseCardView item={revealed} large />
            <button className="case-reveal-button" onClick={() => setRevealed(null)}>Продолжить</button>
          </div>
        </div>
      )}
      {viewing && (
        <div className="case-reveal-backdrop" role="dialog" aria-modal="true" aria-label={`Коллекция ${viewing.username}`} onMouseDown={(event) => { if (event.target === event.currentTarget) setViewing(null); }}>
          <div className="case-viewer">
            <button className="case-reveal-close" aria-label="Закрыть" onClick={() => setViewing(null)}><X size={18} /></button>
            <div className="eyebrow"><Layers size={14} /> КОЛЛЕКЦИЯ ИГРОКА</div>
            <h2>{viewing.username}</h2>
            <div className="case-viewer-stats">
              <span>Всего <b>{viewing.stats.total}</b></span>
              <span className="is-rare">Редких <b>{viewing.stats.rare}</b></span>
              <span className="is-epic">Эпических <b>{viewing.stats.epic}</b></span>
              <span className="is-legendary">Легендарных <b>{viewing.stats.legendary}</b></span>
            </div>
            {viewing.collection.length ? (
              <div className="cases-collection case-viewer-grid">
                {viewing.collection.map((item) => <CaseCardView item={item} key={item.id} />)}
              </div>
            ) : (
              <div className="cases-empty">
                <Sparkles size={24} />
                <div><strong>Коллекция пуста</strong><p>Игрок ещё не открыл ни одной карточки.</p></div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
