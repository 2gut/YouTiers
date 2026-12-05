'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Crown, MessageCircle, Shield, Users } from 'lucide-react';
import { Footer, Header } from './Site';

type Mode = { id: number; name: string; slug: string };
type StaffMember = {
  id: number;
  username: string;
  role: string;
  display_role: string;
  avatar_url: string | null;
  network_wide: boolean;
  modes: Mode[];
};

export function StaffPage() {
  const [modes, setModes] = useState<Mode[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [selected, setSelected] = useState<'all' | number>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    fetch('/api/staff', { cache: 'no-store' })
      .then((response) => response.json())
      .then((payload) => {
        if (!current) return;
        if (payload.error) throw new Error(payload.error);
        setModes(payload.modes || []);
        setStaff(payload.staff || []);
      })
      .catch(() => {
        if (current) setError('Не удалось загрузить команду. Попробуйте обновить страницу.');
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, []);

  const visible = useMemo(() => {
    if (selected === 'all') return staff;
    return staff.filter((member) => member.network_wide || member.modes.some((mode) => mode.id === selected));
  }, [staff, selected]);

  const selectedMode = selected === 'all' ? null : modes.find((mode) => mode.id === selected);

  return (
    <>
      <Header />
      <main className="staff-page">
        <section className="staff-hero">
          <div className="staff-hero-glow" />
          <div className="staff-pill"><Crown size={15} /> Наша команда</div>
          <h1>ПОЗНАКОМЬТЕСЬ <span>С КОМАНДОЙ</span></h1>
          <p>Люди, которые делают YouTiers лучше каждый день: тиртестеры, администраторы, модераторы, хелперы и техническая команда проекта.</p>
          <div className="staff-hero-stats">
            <span><Users size={15} /><b>{staff.length}</b> человек в команде</span>
            <span><Shield size={15} /><b>{modes.length}</b> режимов</span>
          </div>
        </section>

        <nav className="staff-filters" aria-label="Фильтр команды по режимам">
          <button className={selected === 'all' ? 'active' : ''} onClick={() => setSelected('all')}>Основные</button>
          {modes.map((mode) => (
            <button key={mode.id} className={selected === mode.id ? 'active' : ''} onClick={() => setSelected(mode.id)}>
              {mode.name}
            </button>
          ))}
        </nav>

        <div className="staff-section-heading">
          <div>
            <div className="eyebrow">{selectedMode ? `КОМАНДА РЕЖИМА ${selectedMode.name.toUpperCase()}` : 'ОСНОВНОЙ СОСТАВ'}</div>
            <h2>{selectedMode ? selectedMode.name : 'ВСЯ КОМАНДА'}</h2>
          </div>
          <span>{visible.length} {visible.length === 1 ? 'участник' : 'участников'}</span>
        </div>

        {loading ? (
          <div className="staff-loading"><span className="top-loading-orb" />Загружаем команду…</div>
        ) : error ? (
          <div className="staff-empty">{error}</div>
        ) : !visible.length ? (
          <div className="staff-empty">
            <Users size={30} />
            <strong>К этому режиму пока никто не привязан</strong>
            <p>Администратор может назначить тиртестеров и стафф на режим в панели управления.</p>
          </div>
        ) : (
          <section className="staff-grid">
            {visible.map((member) => (
              <Link href={`/profile?player=${encodeURIComponent(member.username)}`} className="staff-card" key={member.id}>
                <div className="staff-card-art">
                  <img
                    src={`https://mc-heads.net/body/${encodeURIComponent(member.username)}/256`}
                    alt=""
                    loading="lazy"
                    onError={(event) => {
                      event.currentTarget.onerror = null;
                      event.currentTarget.src = `https://mc-heads.net/avatar/${encodeURIComponent(member.username)}/128`;
                    }}
                  />
                  <span className="staff-card-glow" />
                </div>
                <div className="staff-card-copy">
                  <strong>{member.username}</strong>
                  <span className={`staff-role staff-role-${member.role.toLowerCase().replace(/\s+/g, '-')}`}>{member.display_role}</span>
                  {member.modes.length > 0 && (
                    <div className="staff-card-modes">
                      {member.modes.slice(0, 4).map((mode) => <small key={mode.id}>{mode.name}</small>)}
                      {member.modes.length > 4 && <small>+{member.modes.length - 4}</small>}
                    </div>
                  )}
                </div>
                <ArrowRight size={15} className="staff-card-arrow" />
              </Link>
            ))}
          </section>
        )}

        <section className="staff-join">
          <div>
            <div className="eyebrow">ХОЧЕШЬ В КОМАНДУ?</div>
            <h2>ПРИСОЕДИНЯЙСЯ К YOUTIERS</h2>
            <p>Следи за набором в Discord — мы публикуем вакансии тиртестеров, модераторов и технических специалистов.</p>
          </div>
          <a href="https://discord.gg/ehjd9WHVca" target="_blank" rel="noreferrer" className="staff-join-link">
            <MessageCircle size={16} /> Открыть Discord <ArrowRight size={15} />
          </a>
        </section>
      </main>
      <Footer />
    </>
  );
}
