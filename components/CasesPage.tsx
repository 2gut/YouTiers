'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Clock, Gift, Layers, LogIn, PackageOpen, Sparkles, Trophy, X } from 'lucide-react';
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

function CaseCardView({ item, large = false }: { item: CaseItem; large?: boolean }) {
  const rarity = item.card_rarity || 'rare';
  return (
    <article className={`case-card case-card-${rarity}${large ? ' case-card-large' : ''}`}>
      <div className="case-card-shine" />
      <span className="case-card-rarity">{rarityLabels[rarity] || 'Редкая'}</span>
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
                  <div className="cases-collection">
                    {data.collection.map((item) => <CaseCardView item={item} key={item.id} />)}
                  </div>
                )}
              </section>
            </div>

            <aside className="cases-side">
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
    </>
  );
}
