import { Footer, Header } from '@/components/Site';
import { TaggerPage } from '@/components/TaggerPage';

export const metadata = {
  title: 'API-ключ для TierTagger | YouTiers',
  description: 'Создай API-ключ YouTiers и подключи TierTagger в игре: тиры, профили игроков и выдача результатов тестов.',
};

export default function Page() {
  return (
    <>
      <Header />
      <TaggerPage />
      <Footer />
    </>
  );
}
