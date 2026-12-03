import { Suspense } from 'react'
import { Footer, Header, Profile } from '@/components/Site'

export default function Page(){
  return <Suspense fallback={<><Header/><main className="container min-h-[75vh] py-12"><section className="profile-loading"><div className="profile-loading-orb"/><div className="eyebrow">YOUTIERS PLAYER CARD</div><h1>ЗАГРУЖАЕМ ПРОФИЛЬ</h1><p>Получаем данные аккаунта и рейтинг…</p></section></main><Footer/></>}><Profile/></Suspense>
}
