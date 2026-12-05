'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Trophy } from 'lucide-react';
import { modes, tiers } from '@/lib/data';
import { Footer, Header } from './Site';

type PlayerStatus = 'active' | 'restricted' | 'retired';
type Player = { name: string; status: PlayerStatus };
type Row = { name: string; players: Player[] };

function normalizeRows(data: any[]): Row[] {
  return data.map((tier) => ({
    ...tier,
    players: (tier.players || []).map((player: any) => ({
      name: typeof player === 'string' ? player : player.player_name,
      status: (typeof player === 'string' ? 'active' : player.status) || 'active',
    })),
  }));
}

export function TierPage({ slug }: { slug: string }) {
  const [mode, setMode] = useState<any>(modes.find((item) => item.slug === slug) || modes[0]);
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    let current = true;
    async function load() {
      try {
        const [modeResponse, tierResponse] = await Promise.all([
          fetch(`/api/modes/${slug}`).then((response) => response.json()),
          fetch(`/api/tiers/${slug}`).then((response) => response.json()),
        ]);
        if (!current) return;
        if (modeResponse.mode) setMode({ ...modeResponse.mode, short: modeResponse.mode.slug.toUpperCase() });
        setRows(normalizeRows(tierResponse.tiers || []));
      } catch {
        if (current) setRows([]);
      }
    }
    load();
    return () => {
      current = false;
    };
  }, [slug]);

  const tierPlayers = (tierName: string) => rows.find((tier) => tier.name === tierName)?.players || [];
  const testChannel = 'https://discord.com/channels/1568567564236492962/1568571493116420196/1568665597288648816';

  function renderPlayer(player: Player, index: number) {
    return (
      <Link
        href={`/profile?player=${encodeURIComponent(player.name)}`}
        className="rank-player"
        key={`${player.name}-${index}`}
      >
        <img src={`https://mc-heads.net/avatar/${encodeURIComponent(player.name)}/40`} alt="" />
        <strong>{player.name}</strong>
        {player.status !== 'active' && (
          <span className={`rank-status rank-status-${player.status}`}>
            {player.status === 'restricted' ? 'RESTRICTED' : 'RETIRED'}
          </span>
        )}
      </Link>
    );
  }

  return (
    <>
      <Header />
      <main className="container tier-rank-page min-h-[75vh] py-6">
        <nav className="rank-mode-icons" aria-label="Рейтинги режимов">
          {modes.map((item) => (
            <Link
              key={item.slug}
              href={`/tiers/${item.slug}`}
              title={item.name}
              aria-label={`Рейтинг ${item.name}`}
              aria-current={item.slug === slug ? 'page' : undefined}
              className={item.slug === mode.slug ? 'active' : ''}
            >
              <img
                src={`/images/pvp-icons/${item.slug}.png`}
                alt=""
                onError={(event) => {
                  event.currentTarget.onerror = null;
                  event.currentTarget.src = '/images/pvp-icons/trophy.png';
                }}
              />
            </Link>
          ))}
        </nav>

        <section className="rank-mode-header">
          <div className="rank-mode-title">
            <span className="rank-mode-icon">
              <img
                src={`/images/pvp-icons/${mode.slug}.png`}
                alt=""
                onError={(event) => {
                  event.currentTarget.onerror = null;
                  event.currentTarget.src = '/images/pvp-icons/trophy.png';
                }}
              />
            </span>
            <div>
              <div className="eyebrow">РЕЙТИНГ РЕЖИМА</div>
              <h1>{mode.name}</h1>
              <p>Рейтинг игроков по результатам официальных PvP-тестов</p>
            </div>
          </div>
          <div className="rank-mode-actions">
            <a href="https://discord.gg/ehjd9WHVca" target="_blank" rel="noopener noreferrer">Discord <span>↗</span></a>
            <Link href="/top">Общий топ</Link>
            <Link href="/staff">Команда</Link>
            <Link href="/rules">Правила</Link>
            <a className="rank-test-action" href={testChannel} target="_blank" rel="noopener noreferrer">
              <Trophy size={15} />Пройти тест <ArrowRight size={14} />
            </a>
          </div>
        </section>

        <section className="rank-columns rank-columns-reference" aria-label={`Рейтинг игроков: ${mode.name}`}>
          {[1, 2, 3, 4, 5].map((number) => {
            const high = tierPlayers(`HT${number}`);
            const low = tierPlayers(`LT${number}`);
            return (
              <article className="rank-column" key={number}>
                <header className="rank-column-head">
                  <strong>TIER {number}</strong>
                  <span>{high.length + low.length}</span>
                </header>
                <section className="rank-level">
                  <div className="rank-level-label" style={{ color: tiers.find((tier) => tier.name === `HT${number}`)?.label }} aria-label={`HT${number}`}>
                    HT
                  </div>
                  <div className="rank-player-list">
                    {high.length ? high.map(renderPlayer) : <span className="rank-empty">Пока игроков нет</span>}
                  </div>
                </section>
                <section className="rank-level">
                  <div className="rank-level-label" style={{ color: tiers.find((tier) => tier.name === `LT${number}`)?.label }} aria-label={`LT${number}`}>
                    LT
                  </div>
                  <div className="rank-player-list">
                    {low.length ? low.map(renderPlayer) : <span className="rank-empty">Пока игроков нет</span>}
                  </div>
                </section>
              </article>
            );
          })}
        </section>
        <p className="rank-page-note">Игроки появятся после прохождения и подтверждения тиртеста.</p>
      </main>
      <Footer />
    </>
  );
}
