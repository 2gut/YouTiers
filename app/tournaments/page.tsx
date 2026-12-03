import { Footer, Header } from '@/components/Site';
import { getSession } from '@/lib/server/auth';
import { listTournaments, tournamentManagerRoles, type TournamentStatus } from '@/lib/server/tournaments';
import { Trophy } from 'lucide-react';
import Link from 'next/link';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Турниры | YouTiers' };

const statusMeta: Record<TournamentStatus, { label: string; className: string }> = {
  draft: { label: 'Черновик', className: 'bg-zinc-500/15 text-zinc-300' },
  registration: { label: 'Регистрация', className: 'bg-emerald-500/15 text-emerald-300' },
  ongoing: { label: 'Идёт', className: 'bg-amber-500/15 text-amber-300' },
  finished: { label: 'Завершён', className: 'bg-sky-500/15 text-sky-300' },
  cancelled: { label: 'Отменён', className: 'bg-red-500/15 text-red-300' },
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Дата не указана';
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default async function TournamentsPage() {
  const [tournaments, user] = await Promise.all([listTournaments(false), getSession()]);
  const active = tournaments.filter((item) => item.status === 'registration' || item.status === 'ongoing');
  const archive = tournaments.filter((item) => item.status === 'finished' || item.status === 'cancelled');
  const canManage = !!user && tournamentManagerRoles.includes(user.role);

  function Card({ item }: { item: (typeof tournaments)[number] }) {
    const meta = statusMeta[item.status];
    return (
      <article className="rounded-xl border border-white/10 bg-[#111] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${meta.className}`}>{meta.label}</span>
          <span className="text-[11px] text-zinc-500">{item.mode_name || 'Без режима'}</span>
        </div>
        <h2 className="display mt-3 text-xl font-bold">{item.name}</h2>
        <p className="mt-1 text-xs text-zinc-500">
          {formatDate(item.starts_at)} · {item.format || 'Формат не указан'}
        </p>
        {item.prize && <p className="mt-2 text-sm text-amber-400">Приз: {item.prize}</p>}
        {item.description && (
          <p className="mt-2 whitespace-pre-line text-sm text-zinc-400">{item.description}</p>
        )}
        <div className="mt-4 flex items-center justify-between border-t border-white/5 pt-3 text-[10px] text-zinc-500">
          <span>Организатор: {item.organizer || 'YouTiers'}</span>
          <span>{item.max_participants ? `до ${item.max_participants} участников` : 'без лимита'}</span>
        </div>
      </article>
    );
  }

  function Section({ title, items }: { title: string; items: typeof tournaments }) {
    if (!items.length) return null;
    return (
      <section className="mt-10 first:mt-0">
        <div className="flex items-center justify-between gap-3">
          <h2 className="display text-2xl font-bold">{title}</h2>
          <span className="text-xs text-zinc-500">{items.length}</span>
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {items.map((item) => <Card key={item.id} item={item} />)}
        </div>
      </section>
    );
  }

  return (
    <>
      <Header />
      <main className="container min-h-[75vh] py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="eyebrow">СОРЕВНОВАНИЯ</div>
            <h1 className="display mt-2 text-4xl font-bold">Турниры <span className="text-amber-500">YouTiers</span></h1>
            <p className="mt-3 max-w-2xl text-sm text-zinc-400">
              Календарь турниров по PvP-режимам: регистрация, сетки и итоги. Следите за новыми событиями.
            </p>
          </div>
          {canManage && (
            <Link
              href="/admin/tournaments"
              className="rounded-md bg-amber-500 px-5 py-2.5 text-xs font-bold text-black hover:bg-amber-400"
            >
              Управление турнирами
            </Link>
          )}
        </div>

        {active.length || archive.length ? (
          <>
            <Section title="Активные и предстоящие" items={active} />
            <Section title="Архив" items={archive} />
          </>
        ) : (
          <div className="mt-10 rounded-xl border border-dashed border-white/10 p-10 text-center">
            <Trophy className="mx-auto text-amber-500" size={32} />
            <h2 className="display mt-4 text-xl font-bold">Турниров пока нет</h2>
            <p className="mt-2 text-sm text-zinc-500">
              Первые события появятся здесь, как только команда их анонсирует.
            </p>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
