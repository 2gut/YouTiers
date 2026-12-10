import type { Metadata } from 'next';
import { AlertTriangle, ShieldCheck } from 'lucide-react';
import { MaintenanceLogin } from '@/components/MaintenanceLogin';

export const metadata: Metadata = {
  title: 'Технические работы — YouTiers',
  description: 'Сайт временно закрыт: ведутся технические работы и устранение уязвимости.',
};

export default function MaintenancePage() {
  return (
    <main className="maintenance-screen">
      <div className="maintenance-glow" aria-hidden="true" />
      <section className="maintenance-card" role="alert">
        <div className="maintenance-icon"><AlertTriangle size={30} /></div>
        <div className="eyebrow">YOUTIERS · ТЕХНИЧЕСКИЕ РАБОТЫ</div>
        <h1>Ведутся технические работы.{' '}<span>Обнаружена уязвимость!</span></h1>
        <p className="maintenance-copy">
          Доступ к сайту временно закрыт. Мы уже устраняем проблему и вернёмся, как только всё будет безопасно.
          Спасибо за понимание.
        </p>
        <MaintenanceLogin />
        <div className="maintenance-foot">
          <ShieldCheck size={14} />
          Владелец сети и тех-админ могут войти и продолжить работу.
        </div>
      </section>
    </main>
  );
}
