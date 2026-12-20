'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowDown, ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Clipboard, Compass, Crown, Crosshair, Gamepad2, History, LogOut, Menu, Medal, Moon, Shield, Sparkles, Sun, Swords, Trophy, UserRound, X } from 'lucide-react'
import { modes, tiers } from '@/lib/data'
import { TierManager } from './TierManager'
import { TierAssign } from './TierAssign'
import { StaffManager } from './StaffManager'
import { CaseManager } from './CaseManager'

export function Header(){
  const [open,setOpen]=useState(false),[canAdmin,setCanAdmin]=useState(false),[paletteOpen,setPaletteOpen]=useState(false),[dark,setDark]=useState(true),[accent,setAccent]=useState('#d65360'),[themeReady,setThemeReady]=useState(false),[maintenance,setMaintenance]=useState(false),[lockdown,setLockdown]=useState(false),[canManageLockdown,setCanManageLockdown]=useState(false)
  const colors=[['#8170df','Фиолетовый'],['#4388e8','Синий'],['#079bd3','Голубой'],['#079eae','Бирюзовый'],['#169d67','Зелёный'],['#b18e00','Жёлтый'],['#d65f28','Оранжевый'],['#d65360','Красный']]
  useEffect(()=>{fetch('/api/auth/me').then(r=>r.json()).then(d=>{setCanAdmin(['Tiertester','Manager','Senior Manager','Admin','Tech Admin','Owner'].includes(d.user?.role));setCanManageLockdown(['Owner','Tech Admin'].includes(d.user?.role))}).catch(()=>{setCanAdmin(false);setCanManageLockdown(false)});try{const savedTheme=localStorage.getItem('youtiers-theme'),savedAccent=localStorage.getItem('youtiers-accent-v2');if(savedTheme==='light'||savedTheme==='dark')setDark(savedTheme==='dark');if(colors.some(([value])=>value===savedAccent))setAccent(savedAccent!)}catch{}finally{setThemeReady(true)}},[])
  useEffect(()=>{fetch('/api/site-settings',{cache:'no-store'}).then(r=>r.json()).then(d=>{setMaintenance(d.settings?.maintenance_banner==='1');setLockdown(d.settings?.site_lockdown==='1')}).catch(()=>{setMaintenance(false);setLockdown(false)})},[])
  useEffect(()=>{if(!themeReady)return;document.documentElement.style.setProperty('--site-accent',accent);document.documentElement.dataset.siteTheme=dark?'dark':'light';try{localStorage.setItem('youtiers-theme',dark?'dark':'light');localStorage.setItem('youtiers-accent-v2',accent)}catch{}},[dark,accent,themeReady])
  return <>{lockdown&&canManageLockdown&&<div className="maintenance-banner" role="status"><span className="maintenance-banner-dot"/>Сайт закрыт для посетителей. Доступ есть только у владельца сети и тех-админа.<button type="button" className="maintenance-banner-action" onClick={async()=>{await fetch('/api/site-settings',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({site_lockdown:'0'})});location.reload()}}>Открыть сайт</button></div>}{maintenance&&<div className="maintenance-banner" role="status"><span className="maintenance-banner-dot"/>Ведутся технические работы, сайт может лагать</div>}<header className="site-header sticky top-0 z-40 border-b border-white/[.06] bg-[#0a0a0a]/90 backdrop-blur-xl"><div className="container flex h-[72px] items-center justify-between"><Link href="/" className="flex items-center gap-2.5"><span className="grid h-8 w-8 place-items-center rounded-lg bg-amber-500 text-black"><Swords size={17}/></span><span className="display text-[18px] font-bold tracking-tight">YOU<span className="text-amber-500">TIERS</span></span></Link><nav className="hidden items-center gap-8 text-[13px] font-semibold text-zinc-400 md:flex"><Link href="/#modes" className="hover:text-white">Режимы</Link><Link href="/how-to-test" className="hover:text-white">Как пройти тест</Link><Link href="/tiers/vanilla" className="hover:text-white">Тир-листы</Link><Link href="/queue" className="hover:text-white">Очередь</Link><Link href="/top" className="hover:text-white">Общий топ</Link><Link href="/staff" className="hover:text-white">Команда</Link><Link href="/cases" className="hover:text-white">Кейсы</Link><Link href="/tournaments" className="hover:text-white">Турниры</Link><Link href="/rules" className="hover:text-white">Правила</Link></nav><div className="site-header-actions"><div className="theme-picker"><button className="theme-toggle" aria-label="Настройки цвета и темы" aria-expanded={paletteOpen} onClick={()=>setPaletteOpen(!paletteOpen)}>{dark?<Sun size={18}/>:<Moon size={18}/>}</button>{paletteOpen&&<div className="theme-palette" role="dialog" aria-label="Настройки оформления"><div className="theme-colors">{colors.map(([value,name])=><button key={value} className="theme-swatch" style={{'--swatch':value} as React.CSSProperties} aria-label={`Цвет: ${name}`} aria-pressed={accent===value} title={name} onClick={()=>setAccent(value)}/>)}</div><button className="theme-mode" onClick={()=>setDark(!dark)}>{dark?<Sun size={15}/>:<Moon size={15}/>} {dark?'Светлая тема':'Тёмная тема'}</button></div>}</div><Link href="/profile" className="site-profile-link">Профиль</Link>{canAdmin&&<Link href="/admin" className="site-admin-link">Панель тестера <ArrowRight size={14}/></Link>}<button className="site-mobile-menu" onClick={()=>setOpen(!open)} aria-label="Меню">{open?<X/>:<Menu/>}</button></div></div>{open&&<nav className="site-mobile-nav"><Link href="/#modes">Режимы</Link><Link href="/how-to-test">Как пройти тест</Link><Link href="/tiers/vanilla">Тир-листы</Link><Link href="/queue">Очередь</Link><Link href="/top">Общий топ</Link><Link href="/staff">Команда</Link><Link href="/cases">Кейсы</Link><Link href="/tournaments">Турниры</Link><Link href="/rules">Правила</Link><Link href="/profile">Профиль</Link>{canAdmin&&<Link href="/admin">Панель тестера</Link>}</nav>}</header></>
}
export function Footer(){return <footer className="border-t border-white/[.07] py-8"><div className="container flex flex-col justify-between gap-4 text-xs text-zinc-500 sm:flex-row"><span>© 2026 YouTiers. Создано для PvP-сообщества.</span><span>Minecraft — игра Mojang Studios. Мы не аффилированы с Mojang.</span></div></footer>}
export function Home(){const [active,setActive]=useState(0);const m=modes[active];return <><Header/><main><section className="relative overflow-hidden border-b border-white/[.06]"><div className="pointer-events-none absolute -right-32 -top-48 h-[650px] w-[650px] rounded-full bg-amber-500/[.07] blur-[120px]"/><div className="container relative grid min-h-[590px] items-center gap-12 py-16 lg:grid-cols-[1fr_.9fr]"><div><div className="eyebrow mb-5 flex items-center gap-2"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400"/>СООБЩЕСТВО MINECRAFT PVP</div><h1 className="display max-w-[640px] text-5xl font-bold leading-[1.04] tracking-[-.04em] sm:text-6xl lg:text-[68px]">ДОКАЖИ.<br/>ПОЛУЧИ СВОЙ<br/><span className="text-amber-500">ТИР.</span></h1><p className="mt-6 max-w-[450px] text-[15px] leading-7 text-zinc-400">Тестируй свои навыки в популярных PvP-режимах Minecraft. Поднимайся по тирами и оставь свой след в таблице лучших.</p><div className="mt-8 flex flex-wrap gap-3"><a href="#modes" className="rounded-md bg-amber-500 px-5 py-3 text-sm font-bold text-black hover:bg-amber-400">Выбрать режим <ArrowRight className="ml-2 inline" size={16}/></a><Link href="/how-to-test" className="rounded-md border border-white/10 px-5 py-3 text-sm font-semibold hover:bg-white/5">Как это работает</Link></div><div className="mt-11 flex gap-8 border-t border-white/10 pt-6"><Stat val="6.4k+" label="ИГРОКОВ"/><Stat val="12k+" label="ТЕСТОВ"/><Stat val="4" label="РЕЖИМА"/></div></div><div className="relative"><div className="absolute -inset-5 rounded-2xl bg-amber-500/[.08] blur-2xl"/><div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#151515]"><div className="mode-art relative h-[310px]" style={{backgroundImage:`linear-gradient(0deg,#111 0%,rgba(17,17,17,.1) 70%),url(${m.image})`}}><div className="absolute left-5 top-5 rounded bg-black/50 px-3 py-1.5 text-[10px] font-bold tracking-widest text-amber-400">РЕЖИМ НЕДЕЛИ</div><div className="absolute bottom-5 left-6"><div className="eyebrow">{m.short} · COMMUNITY RANKED</div><h2 className="display mt-1 text-3xl font-bold">{m.name}</h2></div></div><div className="grid grid-cols-2 divide-x divide-white/10"><div className="p-5"><div className="text-xl font-bold">{m.players}</div><div className="mt-1 text-[10px] font-bold tracking-wider text-zinc-500">ИГРОКОВ В ТИР-ЛИСТЕ</div></div><div className="p-5"><div className="text-xl font-bold">{m.tests}</div><div className="mt-1 text-[10px] font-bold tracking-wider text-zinc-500">ТЕСТОВ В ЭТОМ МЕСЯЦЕ</div></div></div></div><div className="absolute -bottom-5 right-4 flex gap-2"><button onClick={()=>setActive((active+3)%4)} className="grid h-10 w-10 place-items-center rounded-md border border-white/15 bg-[#151515] hover:border-amber-500"><ChevronLeft size={18}/></button><button onClick={()=>setActive((active+1)%4)} className="grid h-10 w-10 place-items-center rounded-md bg-amber-500 text-black hover:bg-amber-400"><ChevronRight size={18}/></button></div></div></div></section>
<section id="modes" className="container py-20"><div className="flex flex-wrap items-end justify-between gap-6"><div><div className="eyebrow mb-3">НАЙДИ СВОЮ АРЕНУ</div><h2 className="display text-3xl font-bold sm:text-4xl">РЕЖИМЫ<span className="text-amber-500">.</span></h2><p className="mt-2 text-sm text-zinc-500">Выбери режим и покажи, на что способен.</p></div><div className="flex gap-2"><button onClick={()=>setActive((active+3)%4)} className="rounded border border-white/10 p-2 text-zinc-400 hover:text-white"><ChevronLeft size={18}/></button><button onClick={()=>setActive((active+1)%4)} className="rounded border border-white/10 p-2 text-zinc-400 hover:text-white"><ChevronRight size={18}/></button></div></div><div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{modes.map((mode,i)=><article key={mode.slug} className={`group overflow-hidden rounded-lg border bg-[#111] transition ${active===i?'border-amber-500/50':'border-white/[.08] hover:border-white/20'}`}><div className="mode-art relative h-44" style={{backgroundImage:`linear-gradient(0deg,#111 0%,transparent 80%),url(${mode.image})`}}><span className="absolute left-4 top-4 rounded bg-black/50 px-2 py-1 text-[10px] font-bold tracking-wider text-amber-400">{mode.short}</span><span className="absolute bottom-4 left-4 display text-2xl font-bold">{mode.name}</span></div><div className="px-4 pb-4"><p className="h-10 text-xs leading-5 text-zinc-500">{mode.desc}</p><div className="my-4 flex justify-between border-y border-white/[.07] py-3 text-[11px] text-zinc-500"><span><b className="text-zinc-200">{mode.players}</b> игроков</span><span><b className="text-zinc-200">{mode.tests}</b> тестов / мес.</span></div><Link href={`/tiers/${mode.slug}`} className="flex items-center justify-between text-xs font-bold text-amber-500 group-hover:text-amber-300">Открыть тир-лист <ArrowRight size={15}/></Link></div></article>)}</div></section>
<section className="border-y border-white/[.06] bg-[#0e0e0e]"><div className="container grid gap-10 py-16 md:grid-cols-[.8fr_1.2fr] md:items-center"><div><div className="eyebrow mb-3">ПРОВЕРЬ СЕБЯ</div><h2 className="display text-3xl font-bold">ТИР — ЭТО<br/><span className="text-amber-500">ТВОЙ УРОВЕНЬ.</span></h2><p className="mt-4 max-w-sm text-sm leading-6 text-zinc-500">Пройди честный PvP-тест у сертифицированного тестера и получи заслуженное место в таблице.</p><Link href="/how-to-test" className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-amber-500">Как пройти тест <ArrowRight size={15}/></Link></div><div className="grid grid-cols-2 gap-3">{[['01','Выбери режим','Подготовься в любимом формате.',Crosshair],['02','Встань в очередь','Выбери режим на сайте.',Swords],['03','Покажи скилл','Сыграй честный матч.',Trophy],['04','Получи свой тир','Результат появится в таблице.',Crown]].map(([n,t,d,Icon]:any)=><div key={n} className="rounded-lg border border-white/[.08] bg-[#111] p-4"><div className="flex items-center justify-between"><span className="display text-lg font-bold text-amber-500">{n}</span><Icon size={17} className="text-zinc-600"/></div><h3 className="mt-5 text-sm font-bold">{t}</h3><p className="mt-1 text-xs leading-5 text-zinc-500">{d}</p></div>)}</div></div></section><section className="container py-16"><div className="flex flex-col items-center rounded-xl border border-amber-500/20 bg-gradient-to-br from-amber-500/[.08] to-transparent p-10 text-center"><Shield className="mb-4 text-amber-500" size={26}/><h2 className="display text-2xl font-bold">ГОТОВ ВЫЙТИ НА АРЕНУ?</h2><p className="mt-2 text-sm text-zinc-400">Найди свой режим и начни путь к вершине.</p><a href="#modes" className="mt-5 rounded-md bg-amber-500 px-5 py-2.5 text-sm font-bold text-black">Смотреть режимы</a></div></section></main><Footer/></>}
function Stat({val,label}:{val:string,label:string}){return <div><div className="display text-xl font-bold">{val}</div><div className="mt-1 text-[9px] font-bold tracking-[.16em] text-zinc-500">{label}</div></div>}
export function HowTo(){const steps=[{number:'01',title:'ВЫБЕРИ РЕЖИМ',description:'Реши, в каком формате хочешь получить тир. Каждый режим имеет свою таблицу и отдельные требования.',Icon:Gamepad2},{number:'02',title:'ВСТАНЬ В ОЧЕРЕДЬ',description:'Открой очередь на сайте, выбери режим и нажми «Встать». Тиртестер возьмёт тебя на матч.',Icon:Compass},{number:'03',title:'ПОДГОТОВЬСЯ',description:'Проверь версию игры, настройки и соединение. Использование читов или игровых преимуществ запрещено.',Icon:Swords},{number:'04',title:'ПРОЙДИ МАТЧ',description:'Тестер проведёт серию раундов и оценит механику, решения и стабильность игры.',Icon:Trophy}];return <><Header/><main className="container howto-page min-h-[75vh] py-16"><div className="eyebrow">ПУТЬ К СВОЕМУ ТИРУ</div><h1 className="display mt-3 text-4xl font-bold sm:text-5xl">КАК ПРОЙТИ <span className="text-amber-500">ТИРТЕСТ</span></h1><p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400">Четыре шага отделяют тебя от места в тир-листе. Подготовься, сыграй честно и узнай свой уровень.</p><div className="howto-grid mt-12">{steps.map(({number,title,description,Icon})=><article key={number} className="howto-card"><div className="howto-card-top"><span>{number}</span><span className="howto-icon"><Icon size={22} strokeWidth={1.7}/></span></div><h2>{title}</h2><p>{description}</p></article>)}</div><div className="howto-tier-note"><div className="howto-note-icon"><Trophy size={19}/></div><div><h3>СИСТЕМА ТИРОВ</h3><p>От HT1 — высшего уровня — до LT5. Тестер учитывает технику, принятие решений, контроль дистанции и стабильность. Результат публикуется после проверки.</p></div></div><Link href="/queue" className="mt-6 inline-flex items-center gap-2 rounded-md bg-amber-500 px-5 py-3 text-sm font-bold text-black hover:bg-amber-400">Перейти к очереди <ArrowRight size={16}/></Link></main><Footer/></>}
export function Profile(){
  const router=useRouter();
  const searchParams=useSearchParams();
  const requestedPlayer=searchParams.get('player')?.trim()||'';
  const [searchName,setSearchName]=useState(requestedPlayer);
  const [profile,setProfile]=useState<any>(null);
  const [loading,setLoading]=useState(true);
  const [notice,setNotice]=useState('');
  const [profileError,setProfileError]=useState('');
  useEffect(()=>{setSearchName(requestedPlayer)},[requestedPlayer]);
  function searchPlayer(event:React.FormEvent){event.preventDefault();const name=searchName.trim();if(!name)return;router.push(`/profile?player=${encodeURIComponent(name)}`)}
  useEffect(()=>{let current=true;setLoading(true);setProfileError('');const query=requestedPlayer?`?player=${encodeURIComponent(requestedPlayer)}`:'';fetch(`/api/profile${query}`,{cache:'no-store'}).then(async response=>{const data=await response.json().catch(()=>({}));if(response.status===401&&!requestedPlayer)return {profile:null};if(!response.ok)throw new Error(data.error||'Профиль не найден');return data}).then(data=>{if(current)setProfile(data.profile||null)}).catch((error:any)=>{if(current){setProfile(null);setProfileError(error?.message||'Профиль не найден')}}).finally(()=>{if(current)setLoading(false)});return()=>{current=false}},[requestedPlayer]);
  async function logout(){await fetch('/api/auth/logout',{method:'POST'});setProfile(null)}
  async function shareProfile(){try{await navigator.clipboard.writeText(window.location.href);setNotice('Ссылка на профиль скопирована')}catch{setNotice('Не удалось скопировать ссылку')}}
  async function selectProfileBackground(backgroundId:number|null){const response=await fetch('/api/profile/background',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({background_id:backgroundId})});const data=await response.json();if(!response.ok){setNotice(data.error||'Не удалось изменить фон');return}setProfile((current:any)=>({...current,user:{...current.user,profile_background_url:data.profile_background_url}}));setNotice(backgroundId===null?'Обычный фон профиля включён':'Фон профиля установлен')}
  const user=profile?.user;
  const isOwnProfile=Boolean(profile?.isOwnProfile);
  const ratings=profile?.ratings||[];
  const tests=profile?.tests||[];
  const backgrounds=profile?.backgrounds||[];
  const ratedModes=new Set(ratings.map((rating:any)=>rating.slug)).size;
  const tierOrder=['HT1','LT1','HT2','LT2','HT3','LT3','HT4','LT4','HT5','LT5'];
  const bestTier=ratings.map((rating:any)=>rating.tier_name).sort((a:string,b:string)=>tierOrder.indexOf(a)-tierOrder.indexOf(b))[0];
  const testChannel='/queue';
  return <div className={`profile-site${user?.profile_background_url?' has-profile-background':''}`} style={user?.profile_background_url?{backgroundImage:`linear-gradient(180deg,rgba(7,9,13,.88),rgba(7,9,13,.94)),url("${user.profile_background_url}")`}:undefined}><Header/><main className="container profile-page min-h-[75vh] py-12">
    <form onSubmit={searchPlayer} className="mb-6 flex flex-wrap items-end gap-2 rounded-xl border border-white/10 bg-[#111] p-4"><label className="min-w-[220px] flex-1 text-xs text-zinc-400">Найти игрока<input value={searchName} onChange={event=>setSearchName(event.target.value)} maxLength={32} placeholder="Введите ник" className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-500"/></label><button className="rounded bg-amber-500 px-5 py-2.5 text-xs font-bold text-black">Найти</button></form>
    {loading?<section className="profile-loading"><div className="profile-loading-orb"/><div className="eyebrow">YOUTIERS PLAYER CARD</div><h1>ЗАГРУЖАЕМ ПРОФИЛЬ</h1><p>Получаем данные аккаунта и рейтинг…</p></section>:user?<>
      <section className="profile-hero"><div className="profile-hero-glow"/><div className="profile-identity"><div className="profile-avatar"><span>{user.username.slice(0,1).toUpperCase()}</span><img src={user.avatar_url||`https://mc-heads.net/avatar/${encodeURIComponent(user.username)}/128`} alt="" onError={event=>{event.currentTarget.style.display='none'}}/></div><div className="profile-identity-copy"><div className="eyebrow"><Sparkles size={13}/> КАРТОЧКА ИГРОКА</div><h1>{user.username}</h1><p>{user.email||'Публичный профиль игрока'}</p><span className="profile-role"><Shield size={13}/>{user.role}</span></div></div><div className="profile-hero-actions"><button className="profile-secondary-action" onClick={shareProfile}><Clipboard size={15}/> Поделиться</button>{isOwnProfile?<button className="profile-secondary-action" onClick={logout}><LogOut size={15}/> Выйти</button>:<Link href="/profile" className="profile-secondary-action"><UserRound size={15}/> Мой профиль</Link>}</div></section>
      {notice&&<div className="profile-toast" role="status"><Check size={14}/>{notice}</div>}
      <section className="profile-stats" aria-label="Статистика профиля"><article><span>ТЕСТОВ ПРОЙДЕНО</span><strong>{profile.counts.tests_played}</strong><small>по истории тестов</small></article><article><span>РЕЖИМОВ В РЕЙТИНГЕ</span><strong>{ratedModes}</strong><small>с опубликованным тиром</small></article><article><span>ЛУЧШИЙ ТИР</span><strong>{bestTier||'—'}</strong><small>{bestTier?'среди режимов':'пока не получен'}</small></article><article><span>ТЕСТОВ ПРОВЕДЕНО</span><strong>{profile.counts.tests_conducted}</strong><small>как тестер</small></article></section>
      <div className="profile-content-grid"><div className="profile-main-column"><section className="profile-panel"><div className="profile-panel-heading"><div><div className="eyebrow">РЕЗУЛЬТАТЫ</div><h2>{isOwnProfile?'Мои рейтинги':'Рейтинги игрока'}</h2></div><Medal size={20}/></div>{ratings.length?<div className="profile-rating-list">{ratings.map((rating:any,index:number)=><Link href={`/tiers/${rating.slug}`} className="profile-rating-item" key={`${rating.slug}-${rating.tier_name}-${index}`}><img src={`/images/pvp-icons/${rating.slug}.png`} alt="" onError={event=>{event.currentTarget.onerror=null;event.currentTarget.src='/images/pvp-icons/trophy.png'}}/><span><strong>{rating.mode_name}</strong><small>Опубликованный результат</small></span><b>{rating.tier_name}</b><ArrowRight size={15}/></Link>)}</div>:<div className="profile-empty-state"><span className="profile-empty-icon"><Trophy size={22}/></span><div><strong>{isOwnProfile?'Первый тир ещё впереди':'Пока нет тира'}</strong><p>{isOwnProfile?'Пройди тест, и подтверждённый результат появится здесь и в рейтинге режима.':'У этого игрока пока нет подтверждённого результата в рейтинге.'}</p>{isOwnProfile&&<a href={testChannel}>Записаться на тест <ArrowRight size={14}/></a>}</div></div>}</section>
        <section className="profile-panel"><div className="profile-panel-heading"><div><div className="eyebrow">ПОСЛЕДНИЕ СОБЫТИЯ</div><h2>История тестов</h2></div><History size={19}/></div>{tests.length?<div className="profile-history">{tests.map((test:any)=><article className="profile-history-item" key={test.id}><span className="profile-history-icon"><Swords size={16}/></span><div><strong>{test.mode_name}{test.tier_name?` · ${test.tier_name}`:''}</strong><small>{test.tester?`Тестер: ${test.tester}`:'Результат теста'}</small></div><time>{new Date(test.created_at).toLocaleDateString('ru-RU')}</time></article>)}</div>:<div className="profile-history-empty"><History size={17}/><span>История появится после первого теста</span></div>}</section>
      </div><aside className="profile-side-column"><section className="profile-panel profile-next-steps"><div className="eyebrow">ТВОЙ ПУТЬ</div><h2>Следующий шаг</h2><p>Выбери режим и запишись на тест, чтобы получить первый тир.</p><a href={testChannel} className="profile-primary-action">Найти тестера <ArrowRight size={16}/></a><Link href="/tiers/vanilla" className="profile-quiet-link">Посмотреть тир-листы <ArrowRight size={14}/></Link></section>{isOwnProfile&&<section className="profile-panel profile-background-panel"><div className="profile-panel-heading"><div><div className="eyebrow">ОФОРМЛЕНИЕ</div><h2>Фон профиля</h2></div><Sparkles size={19}/></div>{backgrounds.length?<><p className="profile-background-hint">Выбери фон, который выдал администратор. Его можно сменить в любой момент.</p><div className="profile-background-options"><button type="button" aria-pressed={!user.profile_background_url} onClick={()=>selectProfileBackground(null)} className={`profile-background-option profile-background-none${!user.profile_background_url?" selected":""}`}><span>×</span><small>Без фона</small></button>{backgrounds.map((background:any)=><button type="button" key={background.id} aria-label="Выбрать фон профиля" aria-pressed={user.profile_background_url===background.image_url} onClick={()=>selectProfileBackground(background.id)} className={`profile-background-option${user.profile_background_url===background.image_url?" selected":""}`} style={{backgroundImage:`linear-gradient(180deg,#090b1166,#090b11aa),url("${background.image_url}")`}}><span>{user.profile_background_url===background.image_url?"✓":""}</span><small>{user.profile_background_url===background.image_url?"Выбран":"Выбрать"}</small></button>)}</div></>:<p className="profile-background-hint">Пока нет выданных фонов. Администратор сможет добавить их в панели управления.</p>}</section>}<section className="profile-panel profile-account-panel"><div className="profile-panel-heading"><div><div className="eyebrow">{isOwnProfile?'АККАУНТ':'ИГРОК'}</div><h2>{isOwnProfile?'Данные профиля':'Информация'}</h2></div><UserRound size={19}/></div>{user.created_at&&<div className="profile-account-row"><span><CalendarDays size={14}/>{user.isRegistered?'Регистрация':'В рейтинге'}</span><strong>{new Date(user.created_at).toLocaleDateString('ru-RU')}</strong></div>}<div className="profile-account-row"><span><Shield size={14}/>Статус</span><strong className="profile-account-status">Активен</strong></div><Link href="/tagger" className="profile-quiet-link">API-ключ TierTagger <ArrowRight size={14}/></Link><Link href="/rules" className="profile-quiet-link">Правила проекта <ArrowRight size={14}/></Link></section></aside></div>
    </>:requestedPlayer?<section className="profile-guest"><div className="profile-empty-icon"><UserRound size={24}/></div><div className="eyebrow">YOUTIERS PLAYER CARD</div><h1>Профиль не найден</h1><p>{profileError||`Игрок ${requestedPlayer} не найден.`}</p><Link href="/profile" className="profile-primary-action">Мой профиль <ArrowRight size={16}/></Link></section>:<section className="profile-guest"><div className="profile-empty-icon"><UserRound size={24}/></div><div className="eyebrow">YOUTIERS PLAYER CARD</div><h1>Профиль игрока</h1><p>Войди или создай аккаунт, чтобы сохранить результаты тестов и следить за своими тирами.</p><LoginForm/></section>}
  </main><Footer/></div>
}
function LoginForm(){const [username,setUsername]=useState('');const [email,setEmail]=useState('');const [password,setPassword]=useState('');const [register,setRegister]=useState(false);const [msg,setMsg]=useState('');const [submitting,setSubmitting]=useState(false);async function submit(e:any){e.preventDefault();setSubmitting(true);setMsg('');try{const r=await fetch(register?'/api/auth/register':'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(register?{username,email,password}:{username,password})});const d=await r.json().catch(()=>({}));if(r.ok){location.reload();return}setMsg(d.error||(r.status>=500?'Сервер не смог обработать запрос. Перезапустите сайт и проверьте окно сервера.':'Не удалось выполнить запрос.'))}catch{setMsg('Не удалось связаться с сервером. Проверьте, что сайт запущен.')}finally{setSubmitting(false)}}return <form onSubmit={submit} className="mt-6 space-y-3 text-left"><input value={username} onChange={e=>setUsername(e.target.value)} placeholder={register?"Никнейм":"Никнейм или email"} required className="w-full rounded border border-white/10 bg-black/40 px-3 py-3 text-sm outline-none focus:border-amber-500"/><>{register&&<input value={email} onChange={e=>setEmail(e.target.value)} type="email" placeholder="Email" required className="w-full rounded border border-white/10 bg-black/40 px-3 py-3 text-sm outline-none focus:border-amber-500"/>}</><input value={password} onChange={e=>setPassword(e.target.value)} type="password" placeholder={register?"Пароль (от 8 символов)":"Пароль"} minLength={register?8:undefined} required className="w-full rounded border border-white/10 bg-black/40 px-3 py-3 text-sm outline-none focus:border-amber-500"/><button disabled={submitting} className="w-full rounded bg-amber-500 py-3 text-sm font-bold text-black disabled:cursor-wait disabled:opacity-60">{submitting?'Проверяем…':register?'Создать аккаунт':'Войти'}</button><p role="status" className="text-center text-xs text-red-400">{msg}</p><button type="button" onClick={()=>{setRegister(!register);setMsg('')}} className="block w-full text-center text-xs text-amber-500">{register?'Уже есть аккаунт? Войти':'Нет аккаунта? Зарегистрироваться'}</button></form>}
export function Admin(){
  const [user,setUser]=useState<any>(null)
  const [users,setUsers]=useState<any[]>([])
  const [tab,setTab]=useState('tiers')
  const [notice,setNotice]=useState('')
  const [maintenance,setMaintenance]=useState(false)
  const [maintenanceSaving,setMaintenanceSaving]=useState(false)
  const [lockdown,setLockdown]=useState(false)
  const [lockdownSaving,setLockdownSaving]=useState(false)
  const [deleteNick,setDeleteNick]=useState('')
  const [deletingAccount,setDeletingAccount]=useState(false)
  const roleLabels:Record<string,string>={User:'Игрок',Tiertester:'Тиртестер',Manager:'Менеджер','Senior Manager':'Старший менеджер',Admin:'Администратор','Tech Admin':'Тех Админ',Moderator:'Модератор Сети',Helper:'Хелпер Сети',Owner:'Владелец'}
  const canSeeUsers=['Owner','Admin','Senior Manager','Tech Admin'].includes(user?.role)
  const canManageStaff=['Owner','Admin','Tech Admin'].includes(user?.role)
  const canManageCases=user?.role==='Owner'
  const canManageMaintenance=['Owner','Tech Admin'].includes(user?.role)
  const canAssignRoles=['Owner','Tech Admin'].includes(user?.role)

  async function load(){
    const me=await fetch('/api/auth/me',{cache:'no-store'}).then(r=>r.json()).catch(()=>({}))
    const current=me.user||null
    setUser(current)
    if(!current)return
    if(current.role==='Tiertester')setTab('assign')
    if(['Owner','Admin','Senior Manager','Tech Admin'].includes(current.role)){
      const data=await fetch('/api/admin/users',{cache:'no-store'}).then(r=>r.json()).catch(()=>({}))
      setUsers(data.users||[])
    }
    const settings=await fetch('/api/site-settings',{cache:'no-store'}).then(r=>r.json()).catch(()=>({}))
    setMaintenance(settings.settings?.maintenance_banner==='1')
    setLockdown(settings.settings?.site_lockdown==='1')
  }
  useEffect(()=>{load()},[])

  async function role(id:number,value:string){
    const r=await fetch(`/api/admin/users/${id}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:value})})
    const d=await r.json().catch(()=>({}))
    setNotice(r.ok?'Роль пользователя обновлена.':d.error||'Недостаточно прав для выдачи этой роли.')
    load()
  }
  async function profileBackground(target:any,file?:File){
    if(!file)return
    const form=new FormData();form.append('image',file)
    const r=await fetch(`/api/admin/users/${target.id}/background`,{method:'POST',body:form})
    const d=await r.json().catch(()=>({}))
    if(r.ok){
      setUsers(current=>current.map(item=>item.id===target.id?{...item,background_count:(item.background_count||0)+1}:item))
      setNotice(`Фон выдан игроку ${target.username}.`)
    }else setNotice(d.error||'Не удалось выдать фон.')
  }
  async function clearProfileBackground(target:any){
    const r=await fetch(`/api/admin/users/${target.id}/background`,{method:'DELETE'})
    const d=await r.json().catch(()=>({}))
    if(r.ok){
      setUsers(current=>current.map(item=>item.id===target.id?{...item,background_count:0,profile_background_url:null}:item))
      setNotice(`Выданные фоны игрока ${target.username} отозваны.`)
    }else setNotice(d.error||'Не удалось отозвать фоны.')
  }
  async function deleteAccount(){
    const nick=deleteNick.trim()
    if(!nick||deletingAccount)return
    if(!window.confirm(`Удалить аккаунт «${nick}» навсегда? Ник и email станут свободны, кейсы и фон пропадут. Тесты останутся как «Удалённый аккаунт».`))return
    setDeletingAccount(true)
    try{
      const r=await fetch(`/api/admin/users?username=${encodeURIComponent(nick)}`,{method:'DELETE'})
      const d=await r.json().catch(()=>({}))
      if(!r.ok)throw new Error(d.error||'Не удалось удалить аккаунт.')
      setNotice(`Аккаунт «${nick}» удалён. Ник снова свободен.`)
      setDeleteNick('')
      await load()
    }catch(reason:any){
      setNotice(reason?.message||'Не удалось удалить аккаунт.')
    }finally{
      setDeletingAccount(false)
    }
  }
  async function saveMaintenance(next:boolean){    setMaintenanceSaving(true)
    try{
      const r=await fetch('/api/site-settings',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({maintenance_banner:next?'1':'0'})})
      const d=await r.json().catch(()=>({}))
      if(!r.ok)throw new Error(d.error||'Не удалось сохранить настройку.')
      setMaintenance(next)
      setNotice(next?'Красный баннер технических работ включён.':'Красный баннер технических работ выключен.')
    }catch(reason:any){
      setNotice(reason?.message||'Не удалось сохранить настройку.')
    }finally{
      setMaintenanceSaving(false)
    }
  }
  async function saveLockdown(next:boolean){
    if(next&&!window.confirm('Закрыть сайт для всех, кроме владельца сети и тех-админа? Посетители увидят сообщение «Ведутся технические работы. Обнаружена уязвимость!».'))return
    setLockdownSaving(true)
    try{
      const r=await fetch('/api/site-settings',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({site_lockdown:next?'1':'0'})})
      const d=await r.json().catch(()=>({}))
      if(!r.ok)throw new Error(d.error||'Не удалось сохранить настройку.')
      setLockdown(next)
      setNotice(next?'Сайт закрыт. Посетители видят страницу «Ведутся технические работы. Обнаружена уязвимость!».':'Сайт снова открыт для всех.')
    }catch(reason:any){
      setNotice(reason?.message||'Не удалось сохранить настройку.')
    }finally{
      setLockdownSaving(false)
    }
  }

  if(!user)return <><Header/><main className="container min-h-[75vh] py-16"><div className="mx-auto max-w-md rounded-xl border border-white/10 bg-[#111] p-8"><div className="eyebrow">УПРАВЛЕНИЕ</div><h1 className="display mt-2 text-3xl font-bold">ВХОД ДЛЯ <span className="text-amber-500">КОМАНДЫ</span></h1><p className="mt-3 text-sm text-zinc-500">Для доступа к панели требуется аккаунт с ролью Tiertester или выше.</p><LoginForm/></div></main><Footer/></>

  const tabs:[string,string][]=[
    ['assign','Выдать тир'],
    ['tiers','Тир-листы'],
    ...(canSeeUsers?[['users','Пользователи'] as [string,string]]:[]),
    ...(canManageStaff?[['staff','Стафф YouTiers'] as [string,string]]:[]),
    ...(canManageCases?[['cases','Кейсы'] as [string,string]]:[]),
    ['modes','Режимы'],
    ['settings','Настройки сайта'],
  ]
  const assignableRoles=['User','Tiertester','Manager','Senior Manager','Admin','Moderator','Helper','Tech Admin','Owner']

  return <><Header/><main className="admin-page">
    <section className="admin-hero">
      <div>
        <div className="eyebrow">YOUTIERS CONTROL</div>
        <h1>ПАНЕЛЬ <span>УПРАВЛЕНИЯ</span></h1>
        <p>Добро пожаловать, {user.username} · {roleLabels[user.role]||user.role}</p>
      </div>
      <button onClick={async()=>{await fetch('/api/auth/logout',{method:'POST'});location.reload()}} className="admin-logout">Выйти</button>
    </section>

    <nav className="admin-tabs" aria-label="Разделы панели управления">
      {tabs.map(([id,label])=><button key={id} onClick={()=>setTab(id)} className={tab===id?'admin-tab active':'admin-tab'}>{label}</button>)}
      <Link href="/admin/tournaments" className="admin-tab admin-tab-link">Турниры ↗</Link>
    </nav>

    {notice&&<p className="admin-notice">{notice}</p>}

    {tab==='assign'&&<TierAssign setNotice={setNotice}/>}
    {tab==='tiers'&&<TierManager setNotice={setNotice}/>}

    {tab==='users'&&canSeeUsers&&<section className="admin-users">
      <div className="admin-panel-heading">
        <div><div className="eyebrow">ДОСТУПЫ</div><h2>ПОЛЬЗОВАТЕЛИ</h2><p>Роли выдаются владельцем сети или тех-админом. Старший менеджер может повысить игрока до менеджера.</p></div>
        <UserRound size={22}/>
      </div>
      {canAssignRoles&&<form className="admin-account-delete" onSubmit={e=>{e.preventDefault();deleteAccount()}}>
        <div>
          <div className="eyebrow">УДАЛЕНИЕ АККАУНТА</div>
          <p>Полностью удаляет аккаунт по нику: ник и email освобождаются, кейсы, фон и привязки к режимам стираются. Проведённые тесты останутся как «Удалённый аккаунт».</p>
        </div>
        <div className="admin-account-delete-controls">
          <input value={deleteNick} onChange={e=>setDeleteNick(e.target.value)} placeholder="Ник аккаунта" aria-label="Ник аккаунта для удаления"/>
          <button type="submit" className="admin-delete-account" disabled={deletingAccount||!deleteNick.trim()}>{deletingAccount?'Удаляем…':'Удалить аккаунт'}</button>
        </div>
      </form>}
      <div className="admin-users-table-wrap">
        <table className="admin-users-table">
          <thead><tr><th>ПОЛЬЗОВАТЕЛЬ</th><th>EMAIL</th><th>РОЛЬ</th><th>ИЗМЕНИТЬ РОЛЬ</th><th>ФОН ПРОФИЛЯ</th></tr></thead>
          <tbody>{users.map(u=>{
            const canEdit=canAssignRoles||(user.role==='Senior Manager'&&!u.tech_admin&&['User','Tiertester'].includes(u.role))
            return <tr key={u.id}>
              <td><strong>{u.username}</strong>{u.banned?<span className="admin-banned">BANNED</span>:null}{u.tech_admin?<span className="admin-tech-badge">TECH</span>:null}{u.support_role?<span className="admin-support-badge">SUPPORT</span>:null}</td>
              <td className="admin-muted">{u.email}</td>
              <td>{roleLabels[u.role]||u.role}</td>
              <td>{canAssignRoles?<select value={u.role} onChange={e=>role(u.id,e.target.value)} className="admin-role-select">{assignableRoles.map(x=><option key={x} value={x}>{roleLabels[x]||x}</option>)}</select>:canEdit?<button className="admin-save-button" onClick={()=>role(u.id,'Manager')}>Повысить до менеджера</button>:<span className="admin-muted">{roleLabels[u.role]||u.role}</span>}</td>
              <td className="admin-background-cell"><div className="admin-background-row">{u.profile_background_url&&<img src={u.profile_background_url} alt="Активный фон профиля"/>}<span>Выдано: {u.background_count||0}</span><label className="admin-upload">Выдать фон<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{profileBackground(u,e.target.files?.[0]);e.currentTarget.value=''}}/></label>{u.background_count>0&&<button onClick={()=>clearProfileBackground(u)} className="admin-danger">Отозвать всё</button>}</div></td>
            </tr>
          })}</tbody>
        </table>
      </div>
    </section>}

    {tab==='staff'&&canManageStaff&&<StaffManager setNotice={setNotice}/>}
    {tab==='cases'&&canManageCases&&<CaseManager setNotice={setNotice}/>}
    {tab==='modes'&&<ModeManager setNotice={setNotice}/>}

    {tab==='settings'&&<>
      {canManageMaintenance&&<section className="admin-maintenance-card admin-lockdown-card">
        <div>
          <div className="eyebrow">ЗАКРЫТИЕ САЙТА</div>
          <h2>Технические работы и уязвимость</h2>
          <p>Полностью закрывает сайт для всех, кроме владельца сети и тех-админа. Посетители увидят страницу «Ведутся технические работы. Обнаружена уязвимость!» и не смогут открыть ни одну страницу или API. Управлять может только владелец сети или тех-админ.</p>
        </div>
        <button className={lockdown?'admin-toggle active':'admin-toggle'} onClick={()=>saveLockdown(!lockdown)} disabled={lockdownSaving} aria-pressed={lockdown}>
          <span/>{lockdownSaving?'Сохраняем…':lockdown?'Сайт закрыт':'Сайт открыт'}
        </button>
      </section>}
      {canManageMaintenance&&<section className="admin-maintenance-card">
        <div>
          <div className="eyebrow">ТЕХНИЧЕСКИЕ РАБОТЫ</div>
          <h2>Красный баннер на сайте</h2>
          <p>Показывает всем посетителям предупреждение «Ведутся технические работы, сайт может лагать». Управлять может только владелец сети или тех-админ.</p>
        </div>
        <button className={maintenance?'admin-toggle active':'admin-toggle'} onClick={()=>saveMaintenance(!maintenance)} disabled={maintenanceSaving} aria-pressed={maintenance}>
          <span/>{maintenanceSaving?'Сохраняем…':maintenance?'Баннер включён':'Баннер выключен'}
        </button>
      </section>}
      <SettingsManager setNotice={setNotice}/>
    </>}
  </main><Footer/></>
}
function ModeManager({setNotice}:{setNotice:(s:string)=>void}){const [items,setItems]=useState<any[]>([]);const [notice,setLocalNotice]=useState('');useEffect(()=>{fetch('/api/modes').then(r=>r.json()).then(d=>setItems(d.modes||[]))},[]);async function edit(m:any){const name=prompt('Название режима',m.name);if(!name)return;const description=prompt('Описание режима',m.description)||m.description;const r=await fetch(`/api/modes/${m.id}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,description})});const d=await r.json();if(r.ok){setItems(items.map(x=>x.id===m.id?d.mode:x));setLocalNotice('Режим сохранён.')}else setLocalNotice(d.error||'Не удалось сохранить режим.')}async function upload(m:any,file?:File){if(!file)return;const form=new FormData();form.append('image',file);const r=await fetch(`/api/admin/modes/${m.id}/image`,{method:'POST',body:form});const d=await r.json();if(r.ok){setItems(items.map(x=>x.id===m.id?{...x,image_url:d.image_url}:x));setLocalNotice('Изображение загружено.')}else setLocalNotice(d.error||'Не удалось загрузить изображение.')}return <div className="mt-5 grid gap-3 sm:grid-cols-2">{items.map(m=><div key={m.id} className="flex items-center gap-4 rounded-lg border border-white/10 bg-[#111] p-4"><img src={m.image_url} alt={`Изображение ${m.name}`} className="h-16 w-20 rounded object-cover"/><div className="min-w-0 flex-1"><p className="font-bold">{m.name}</p><p className="text-xs text-zinc-500">{m.slug}</p><label className="mt-2 inline-block cursor-pointer text-xs text-amber-500">Загрузить картинку<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={e=>upload(m,e.target.files?.[0])}/></label></div><button onClick={()=>edit(m)} className="text-xs text-amber-500">Изменить</button></div>)}<p className="col-span-full text-xs text-zinc-500">{notice||'Измените данные режима или загрузите изображение (JPG, PNG, WebP, GIF, до 5 МБ).'}</p></div>}

const settingFields=[['total_players','Общее количество игроков'],['total_tests','Общее количество тестов'],['total_modes','Количество режимов'],['current_mode_players','Игроков в текущем тир-листе'],['current_mode_tests','Тестов за месяц']] as const;
function SettingsManager({setNotice}:{setNotice:(s:string)=>void}){const [values,setValues]=useState<Record<string,string>>({});const [loading,setLoading]=useState(true);useEffect(()=>{fetch('/api/site-settings').then(r=>r.json()).then(d=>setValues(d.settings||{})).finally(()=>setLoading(false))},[]);async function save(e:React.FormEvent){e.preventDefault();const r=await fetch('/api/site-settings',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(values)});const d=await r.json();setNotice(r.ok?'Статистика сайта сохранена':d.error||'Не удалось сохранить статистику');if(r.ok)setValues(d.settings)}return <form onSubmit={save} className="mt-5 max-w-2xl rounded-lg border border-white/10 bg-[#111] p-5"><h2 className="font-bold">Статистика на главной</h2><p className="mt-1 text-xs text-zinc-500">Можно вводить любое текстовое значение: например, 10 000 или 10k+.</p><div className="mt-5 grid gap-4 sm:grid-cols-2">{settingFields.map(([key,label])=><label key={key} className="text-xs text-zinc-400">{label}<input value={values[key]??'0'} onChange={e=>setValues({...values,[key]:e.target.value})} disabled={loading} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3 text-sm text-white outline-none focus:border-amber-500"/></label>)}</div><button disabled={loading} className="mt-5 rounded bg-amber-500 px-4 py-2.5 text-xs font-bold text-black">Сохранить</button></form>}
