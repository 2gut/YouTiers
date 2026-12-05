'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Crown, Flame, Medal, Shield, Trophy } from 'lucide-react';
import { Footer, Header } from './Site';

type ModeScore = { slug: string; name: string; tier: string; points: number };
type Player = {
  rank: number;
  name: string;
  points: number;
  mode_count: number;
  best_tier: string;
  best_mode: string;
  status: 'active' | 'restricted' | 'retired';
  modes: ModeScore[];
};

type Payload = {
  leaderboard: Player[];
  totalPlayers: number;
  totalModes: number;
  points: Record<string, number>;
};

export function TopPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    fetch('/api/leaderboard', { cache: 'no-store' })
      .then((response) => response.json())
      .then((payload) => {
        if (!current) return;
        if (payload.error) throw new Error(payload.error);
        setData(payload);
      })
      .catch(() => {
        if (current) setError('Не удалось загрузить общий рейтинг. Попробуйте обновить страницу.');
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, []);

  const leader = data?.leaderboard[0];
  const topThree = data?.leaderboard.slice(0, 3) || [];

  return (
    <>
      <Header />
      <main className="top-page">
        <section className="top-hero">
          <div className="top-hero-glow" />
          <div className="top-hero-copy">
            <div className="eyebrow"><Trophy size={14} /> ОБЩИЙ РЕЙТИНГ YOUTIERS</div>
            <h1>ТОП-100 <span>ИГРОКОВ</span></h1>
            <p>Сумма очков за лучший тир в каждом режиме. Чем выше тир и чем больше режимов — тем выше место в общем топе.</p>
          </div>
          <div className="top-hero-stats">
            <article><Trophy size={18} /><strong>{leader?.points ?? 0}</strong><span>лучший результат</span></article>
            <article><Flame size={18} /><strong>{data?.totalPlayers ?? 0}</strong><span>игроков в рейтинге</span></article>
            <article><Shield size={18} /><strong>{data?.totalModes ?? 0}</strong><span>режимов</span></article>
          </div>
        </section>

        {topThree.length > 0 && (
          <section className="top-podium" aria-label="Лучшие игроки">
            {[topThree[1], topThree[0], topThree[2]].filter(Boolean).map((player) => (
              <Link
                href={`/profile?player=${encodeURIComponent(player.name)}`}
                className={`top-podium-card top-podium-${player.rank}`}
                key={player.name}
              >
                <span className="top-podium-rank">{player.rank === 1 ? <Crown size={18} /> : player.rank === 2 ? <Medal size={18} /> : <Medal size={18} />}</span>
                <img src={`https://mc-heads.net/avatar/${encodeURIComponent(player.name)}/96`} alt="" />
                <strong>{player.name}</strong>
                <small>{player.points} очков · {player.mode_count} {player.mode_count === 1 ? 'режим' : 'режима'}</small>
                <b>{player.best_tier}</b>
              </Link>
            ))}
          </section>
        )}

        <section className="top-board">
          <div className="top-board-heading">
            <div>
              <div className="eyebrow">РЕЙТИНГ</div>
              <h2>ЛУЧШИЕ ИГРОКИ СЕТИ</h2>
            </div>
            <span>Обновляется автоматически</span>
          </div>

          {loading ? (
            <div className="top-loading"><span className="top-loading-orb" />Загружаем общий рейтинг…</div>
          ) : error ? (
            <div className="top-empty">{error}</div>
          ) : !data?.leaderboard.length ? (
            <div className="top-empty">
              <Trophy size={28} />
              <strong>Рейтинг пока пуст</strong>
              <p>Игроки появятся здесь после подтверждения тиров в тир-листах.</p>
            </div>
          ) : (
            <div className="top-table-wrap">
              <table className="top-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>ИГРОК</th>
                    <th>ОЧКИ</th>
                    <th>РЕЖИМЫ</th>
                    <th>ЛУЧШИЙ ТИР</th>
                    <th>СТАТУС</th>
                  </tr>
                </thead>
                <tbody>
                  {data.leaderboard.map((player) => (
                    <tr key={player.name} className={player.rank <= 3 ? `top-row top-row-${player.rank}` : 'top-row'}>
                      <td><span className="top-rank">{player.rank}</span></td>
                      <td>
                        <Link href={`/profile?player=${encodeURIComponent(player.name)}`} className="top-player">
                          <img src={`https://mc-heads.net/avatar/${encodeURIComponent(player.name)}/48`} alt="" />
                          <span>
                            <strong>{player.name}</strong>
                            <small>{player.best_mode || '—'}</small>
                          </span>
                        </Link>
                      </td>
                      <td><b className="top-points">{player.points}</b></td>
                      <td>{player.mode_count}</td>
                      <td><span className="top-tier">{player.best_tier}</span></td>
                      <td>
                        {player.status === 'active'
                          ? <span className="top-status top-status-active">Активен</span>
                          : <span className={`top-status top-status-${player.status}`}>{player.status === 'restricted' ? 'Restricted' : 'Retired'}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="top-points-note">
          <div>
            <div className="eyebrow">СИСТЕМА ОЧКОВ</div>
            <h2>КАК СЧИТАЕТСЯ РЕЙТИНГ</h2>
            <p>За каждый режим берётся лучший подтверждённый тир игрока. Очки суммируются по всем режимам, после чего игроки сортируются по общему количеству баллов.</p>
          </div>
          <div className="top-points-grid">
            {Object.entries(data?.points || { HT1: 60, LT1: 44, HT2: 28, LT2: 16, HT3: 10, LT3: 6, HT4: 4, LT4: 3, HT5: 2, LT5: 1 }).map(([tier, points]) => (
              <span key={tier}><b>{tier}</b>{points}</span>
            ))}
          </div>
          <Link href="/tiers/mace" className="top-points-link">Смотреть тир-листы <ArrowRight size={15} /></Link>
        </section>
      </main>
      <Footer />
    </>
  );
}
