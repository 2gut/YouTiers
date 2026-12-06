import { Suspense } from 'react';
import { Footer, Header } from '@/components/Site';
import { QueuePage } from '@/components/QueuePage';

export const metadata = {
  title: 'Очередь на тир-тест | YouTiers',
  description: 'Запишись на тир-тест в любом режиме YouTiers: встань в очередь, дождись тиртестера и получи свой тир.',
};

export default function Page() {
  return (
    <Suspense fallback={<><Header /><main className="container min-h-[75vh] py-12"><section className="profile-loading"><div className="profile-loading-orb" /><div className="eyebrow">ОЧЕРЕДЬ YOUTIERS</div><h1>ЗАГРУЖАЕМ ОЧЕРЕДЬ</h1><p>Подключаемся к тир-тестам.</p></section></main><Footer /></>}>
      <QueuePage />
    </Suspense>
  );
}
