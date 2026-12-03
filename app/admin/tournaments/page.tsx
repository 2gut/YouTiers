import { Footer, Header } from '@/components/Site';
import { TournamentManager } from '@/components/TournamentManager';
import { getSession } from '@/lib/server/auth';
import { tournamentManagerRoles } from '@/lib/server/tournaments';
import Link from 'next/link';
import { redirect } from 'next/navigation';

export const metadata = { title: 'Турниры — управление | YouTiers' };

export default async function AdminTournamentsPage() {
  const user = await getSession();
  if (!user || !tournamentManagerRoles.includes(user.role)) redirect('/');

  return (
    <>
      <Header />
      <main className="container min-h-[75vh] py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="eyebrow">АДМИН-ПАНЕЛЬ</div>
            <h1 className="display mt-1 text-3xl font-bold">Турниры</h1>
            <p className="mt-2 max-w-xl text-sm text-zinc-500">
              Создавайте турниры, ведите регистрацию и управляйте расписанием. Черновики видны только команде.
            </p>
          </div>
          <div className="flex gap-3 text-xs font-semibold">
            <Link href="/tournaments" className="text-amber-500 hover:text-amber-400">Публичная страница</Link>
            <Link href="/admin" className="text-zinc-400 hover:text-white">← В админку</Link>
          </div>
        </div>
        <TournamentManager currentUser={{ id: user.id, role: user.role }} />
      </main>
      <Footer />
    </>
  );
}
