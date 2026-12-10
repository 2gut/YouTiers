'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronLeft, ChevronRight, CircleHelp, Copy, ExternalLink, Globe2, LayoutGrid, Menu, MessageCircle, Moon, Search, Shield, Sparkles, Swords, Sun, Terminal, TrendingUp, Trophy, Users, X } from 'lucide-react'
import { modes } from '@/lib/data'

type SiteSettings = { total_players: string; total_tests: string; total_modes: string; current_mode_players: string; current_mode_tests: string; maintenance_banner: string; site_lockdown: string }
const themeColors = [
  { name: 'Фиолетовый', value: '#8170df' }, { name: 'Синий', value: '#4388e8' },
  { name: 'Голубой', value: '#079bd3' }, { name: 'Бирюзовый', value: '#079eae' },
  { name: 'Зелёный', value: '#169d67' }, { name: 'Жёлтый', value: '#b18e00' },
  { name: 'Оранжевый', value: '#d65f28' }, { name: 'Красный', value: '#d65360' },
]

const pvpModes = [
  { name: 'Mace', slug: 'mace', icon: '/images/pvp-icons/mace.png', accent:'#d28a19' }, { name: 'Spear Mace', slug: 'spear-mace', icon: '/images/pvp-icons/spear-mace.png', accent:'#d85b50' },
  { name: 'Sword', slug: 'sword', icon: '/images/pvp-icons/sword.png', accent:'#25c6c4' }, { name: 'Axe', slug: 'axe', icon: '/images/pvp-icons/axe.png', accent:'#bc8652' },
  { name: 'UHC', slug: 'uhc', icon: '/images/pvp-icons/uhc.png', accent:'#f0a50b' }, { name: 'SMP', slug: 'smp', icon: '/images/pvp-icons/smp.png', accent:'#6398b3' },
  { name: 'NPOT', slug: 'npot', icon: '/images/pvp-icons/npot.png', accent:'#8361a2' }, { name: 'OP', slug: 'op', icon: '/images/pvp-icons/op.png', accent:'#159981' },
  { name: 'SUHC', slug: 'suhc', icon: '/images/pvp-icons/suhc.png', accent:'#d69a19' }, { name: 'Vanilla', slug: 'vanilla', icon: '/images/pvp-icons/vanilla.png', accent:'#a991cf' },
  { name: 'Creeper', slug: 'creeper', icon: '/images/pvp-icons/creeper.png', accent:'#58a934' }, { name: 'DSMP', slug: 'dsmp', icon: '/images/pvp-icons/dsmp.png', accent:'#975abd' },
]
const modeArtwork: Record<string,string> = {
  mace:'/images/modes/mace.png', 'spear-mace':'/images/modes/spear-mace.png', sword:'/images/modes/sword.png',
  axe:'/images/modes/axe.png', uhc:'/images/modes/uhc.png', smp:'/images/modes/smp.png',
  npot:'/images/modes/netherite-pvp.png', op:'/images/modes/crystal.png', suhc:'/images/modes/mace.png',
  vanilla:'/images/modes/sword.png', creeper:'/images/modes/creeper.png', dsmp:'/images/modes/netherite-pvp.png',
}
type MenuItem = { icon: any; title: string; description: string; href: string; external?: boolean }
const menuGroups: { title: string; items: MenuItem[] }[] = [
  {title:'РЕЙТИНГИ',items:[{icon:Trophy,title:'Рейтинг',description:'Общий тир-лист',href:'/tiers/mace'},{icon:TrendingUp,title:'Общий топ',description:'Топ-100 игроков по очкам',href:'/top'},{icon:Sparkles,title:'Кейсы',description:'Карточки игроков и стаффа',href:'/cases'}]},
  {title:'ТЕСТИРОВАНИЕ',items:[{icon:Users,title:'Очереди',description:'Запись на тест',href:'#how-to'},{icon:TrendingUp,title:'Результаты',description:'Последние тесты',href:'/profile'},{icon:LayoutGrid,title:'Как начать',description:'Гайд по тестам',href:'/how-to-test'}]},
  {title:'ПРОЕКТ',items:[{icon:Swords,title:'Турниры',description:'Сетки и матчи',href:'/tournaments'},{icon:BookOpen,title:'Вики',description:'Гайды по режимам',href:'/how-to-test'},{icon:Terminal,title:'Документация',description:'TierTagger API',href:'/tagger'},{icon:Shield,title:'Команда',description:'Стафф YouTiers',href:'/staff'},{icon:Shield,title:'Правила',description:'Пункты и наказания',href:'/rules'}]},
]

export default function Home(){
  const [active,setActive]=useState(4)
  const [paused,setPaused]=useState(false)
  const [copied,setCopied]=useState(false)
  const [menu,setMenu]=useState(false)
  const [dark,setDark]=useState(true)
  const [accent,setAccent]=useState('#d65360')
  const [themeReady,setThemeReady]=useState(false)
  const [paletteOpen,setPaletteOpen]=useState(false)
  const [canAdmin,setCanAdmin]=useState(false)
  const [canManageLockdown,setCanManageLockdown]=useState(false)
  const [sessionUser,setSessionUser]=useState<{username:string;role:string}|null>(null)
  const [siteModes,setSiteModes]=useState(modes)
  const [settings,setSettings]=useState<SiteSettings>({total_players:'0',total_tests:'0',total_modes:'0',current_mode_players:'0',current_mode_tests:'0',maintenance_banner:'0',site_lockdown:'0'})
  const featured=siteModes[active % siteModes.length]
  const selected=pvpModes.findIndex(x=>x.slug===featured.slug)
  const featuredAccent=pvpModes[selected]?.accent||accent
  const choose=(index:number)=>setActive((index+modes.length)%modes.length)
  useEffect(()=>{fetch('/api/site-settings').then(r=>r.json()).then(d=>{if(d.settings)setSettings(d.settings)}).catch(()=>{});fetch('/api/auth/me',{cache:'no-store',credentials:'same-origin'}).then(r=>r.json()).then(d=>{const user=d.user||null;setSessionUser(user);setCanAdmin(['Tiertester','Manager','Senior Manager','Admin','Tech Admin','Owner'].includes(user?.role));setCanManageLockdown(['Owner','Tech Admin'].includes(user?.role))}).catch(()=>{setSessionUser(null);setCanAdmin(false);setCanManageLockdown(false)});fetch('/api/modes').then(r=>r.json()).then(d=>{if(d.modes?.length)setSiteModes(modes.map(mode=>{const saved=d.modes.find((item:any)=>item.slug===mode.slug);return saved?{...mode,name:saved.name,image:saved.image_url||mode.image,desc:saved.description||mode.desc}:mode}))}).catch(()=>{})},[])
  useEffect(()=>{try{const savedTheme=localStorage.getItem('youtiers-theme');const savedAccent=localStorage.getItem('youtiers-accent-v2');if(savedTheme==='light'||savedTheme==='dark')setDark(savedTheme==='dark');if(themeColors.some(color=>color.value===savedAccent))setAccent(savedAccent!)}catch{}finally{setThemeReady(true)}},[])
  useEffect(()=>{if(!themeReady)return;try{localStorage.setItem('youtiers-theme',dark?'dark':'light');localStorage.setItem('youtiers-accent-v2',accent)}catch{}},[dark,accent,themeReady])
  useEffect(()=>{const sections=Array.from(document.querySelectorAll<HTMLElement>('.modes-section,.how-section,.directory-section'));if(!sections.length||!('IntersectionObserver'in window))return;sections.forEach(section=>{section.classList.add('scroll-reveal-ready');if(section.classList.contains('directory-section'))section.classList.add('directory-reveal-ready')});const observer=new IntersectionObserver(entries=>entries.forEach(entry=>entry.target.classList.toggle('is-visible',entry.isIntersecting)),{threshold:.12,rootMargin:'0px 0px -7% 0px'});sections.forEach(section=>observer.observe(section));return()=>observer.disconnect()},[])
  useEffect(()=>{if(paused)return;const timer=window.setInterval(()=>setActive(n=>(n+1)%modes.length),6500);return()=>window.clearInterval(timer)},[paused])
  useEffect(()=>{if(!menu)return;const oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';const onKeyDown=(event:KeyboardEvent)=>{if(event.key==='Escape')setMenu(false)};window.addEventListener('keydown',onKeyDown);return()=>{document.body.style.overflow=oldOverflow;window.removeEventListener('keydown',onKeyDown)}},[menu])
  async function copyIp(){try{await navigator.clipboard.writeText('astrummc.net');setCopied(true);window.setTimeout(()=>setCopied(false),1600)}catch{}}
  return <div className={`tiers-site ${dark?'':'light-theme'}`} style={{'--site-accent':accent} as React.CSSProperties}>
    {settings.site_lockdown==='1'&&canManageLockdown&&<div className="maintenance-banner" role="status"><span className="maintenance-banner-dot"/>Сайт закрыт для посетителей. Доступ есть только у владельца сети и тех-админа.<button type="button" className="maintenance-banner-action" onClick={async()=>{await fetch('/api/site-settings',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({site_lockdown:'0'})});window.location.reload()}}>Открыть сайт</button></div>}
    {settings.maintenance_banner==='1'&&<div className="maintenance-banner" role="status"><span className="maintenance-banner-dot"/>Ведутся технические работы, сайт может лагать</div>}
    <header className="at-header"><div className="at-header-inner">
      <Link href="/" className="at-logo" aria-label="YouTiers — главная"><span className="at-logo-mark">⚔</span><span>You<span>TIERS</span></span></Link>
      <button className="at-icon-btn at-menu-toggle" aria-label={menu?'Закрыть меню':'Открыть меню'} aria-expanded={menu} aria-controls="site-menu" onClick={()=>setMenu(!menu)}>{menu?<X size={20}/>:<Menu size={20}/>}</button>
      <nav className="at-mode-icons" aria-label="PvP-режимы"><Link href="/tiers/mace" title="Рейтинг" aria-label="Рейтинг"><img src="/images/pvp-icons/trophy.png" alt=""/></Link>{pvpModes.map(mode=><Link key={mode.slug} href={`/tiers/${mode.slug}`} title={mode.name} aria-label={mode.name}><img src={mode.icon} alt=""/></Link>)}</nav>
      <div className="at-tools"><Link href="/profile" className="at-icon-btn" aria-label="Поиск игрока"><Search size={19}/></Link><div className="theme-picker"><button className="at-icon-btn" aria-label="Настройки темы" aria-expanded={paletteOpen} onClick={()=>setPaletteOpen(!paletteOpen)}>{dark?<Sun size={18}/>:<Moon size={18}/>}</button>{paletteOpen&&<div className="theme-palette" role="dialog" aria-label="Настройки оформления"><div className="theme-colors">{themeColors.map(color=><button key={color.value} className="theme-swatch" style={{'--swatch':color.value} as React.CSSProperties} aria-label={`Цвет: ${color.name}`} aria-pressed={accent===color.value} title={color.name} onClick={()=>setAccent(color.value)}/>)}</div><button className="theme-mode" onClick={()=>setDark(!dark)}>{dark?<Sun size={15}/>:<Moon size={15}/>} {dark?'Светлая тема':'Тёмная тема'}</button></div>}</div><Link href="/profile" className={`at-login${sessionUser?' at-login-authenticated':''}`} aria-label={sessionUser?`Профиль пользователя ${sessionUser.username}`:'Войти в аккаунт'}><span className="at-login-label">{sessionUser?.username||'Войти'}</span><ArrowRight size={15}/></Link></div>
    </div></header>
    {menu&&<div className="site-menu-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)setMenu(false)}}><section className="site-menu-panel" id="site-menu" role="dialog" aria-modal="true" aria-labelledby="site-menu-title"><div className="site-menu-heading"><h2 id="site-menu-title">Выберите раздел</h2><button className="site-menu-close" aria-label="Закрыть меню" onClick={()=>setMenu(false)}><X size={20}/></button></div><div className="site-menu-columns">{menuGroups.map(group=><div className="site-menu-column" key={group.title}><h3>{group.title}</h3>{group.items.map(item=>{const Icon=item.icon;return <Link className="site-menu-link" key={item.title} href={item.href} onClick={()=>setMenu(false)} target={item.external?'_blank':undefined} rel={item.external?'noreferrer':undefined}><Icon size={19}/><span><strong>{item.title}</strong><small>{item.description}</small></span></Link>})}</div>)}</div><div className="site-menu-footer"><button className="site-menu-server" onClick={copyIp}><span className="server-star">✷</span><span><small>MINECRAFT SERVER</small><strong>astrummc.net</strong></span>{copied?<Check size={15}/>:<Copy size={15}/>}</button><div className="site-menu-footer-actions"><a href="https://discord.gg/ehjd9WHVca" target="_blank" rel="noreferrer"><MessageCircle size={15}/> Discord</a><span><Globe2 size={15}/> RU</span></div></div></section></div>}
    <main className="at-main">
      <section className="community-grid" aria-label="Сервер, мод и сообщество">
        <article className="community-card server-card"><img className="server-player" src="/images/server.png" alt="Minecraft-скин игрока YouTiers"/><div className="server-copy"><div className="tiny-kicker"><span className="online-dot"/> ASTRUM · JAVA 1.21.11</div><h1>Присоединяйся<br/>к нашему серверу</h1><p>Дуэли, митапы и королевская битва — всё на одном сервере.</p><div className="server-actions"><button className="server-ip" onClick={copyIp}>{copied?<Check size={17}/>:<span>↗</span>} astrummc.net</button><span className="version-tag">JAVA 1.21.11</span></div></div><div className="server-glow" aria-hidden="true"/></article>
        <article className="community-card tagger-card"><img className="tagger-player" src="/images/tagger.png" alt="Minecraft-скин тестера YouTiers"/><div className="card-symbol tagger-symbol"><Swords size={24}/></div><div className="tiny-kicker">ПОМОЩНИК ДЛЯ ТЕСТЕРОВ</div><h2>TierTagger</h2><p>Удобное управление тестами прямо в игре.</p><a className="card-link" href="https://modrinth.com/mod/atiers-tagger" target="_blank" rel="noreferrer">Скачать мод <ExternalLink size={14}/></a><div className="tagger-orbit orbit-one"/><div className="tagger-orbit orbit-two"/></article>
        <article className="community-card social-card"><div className="card-symbol social-symbol"><span>✦</span></div><div className="tiny-kicker">ИГРАЕМ ВМЕСТЕ</div><h2>Сообщество YouTiers</h2><p>Общение, новости и поиск игроков для тестов.</p><a href="https://discord.gg/ehjd9WHVca" className="community-button" target="_blank" rel="noreferrer"><span className="discord-join"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.2 6.1A16 16 0 0 1 10.1 5l.4.9a12 12 0 0 1 3 0l.4-.9a16 16 0 0 1 2.9 1.1c1.8 2.6 2.3 5.2 2.1 7.8a12 12 0 0 1-3.6 1.9l-.8-1.3 1.1-.6a8.7 8.7 0 0 1-8.2 0l1.1.6-.8 1.3a12 12 0 0 1-3.6-1.9c-.2-2.6.3-5.2 2.1-7.8ZM9.3 11.2c-.6 0-1 .5-1 1.1s.4 1.1 1 1.1 1-.5 1-1.1-.4-1.1-1-1.1Zm5.4 0c-.6 0-1 .5-1 1.1s.4 1.1 1 1.1 1-.5 1-1.1-.4-1.1-1-1.1Z"/></svg>Войти в Discord</span><ArrowRight size={15}/></a></article>
      </section>

      <section id="modes" className="modes-section" onMouseEnter={()=>setPaused(true)} onMouseLeave={()=>setPaused(false)}>
        <div className="section-heading"><div><div className="tiny-kicker">ВЫБЕРИ СВОЮ АРЕНУ</div><h2>РЕЖИМЫ<span className="heading-period">.</span></h2></div><div className="carousel-controls"><button aria-label="Предыдущий режим" onClick={()=>choose(active-1)}><ChevronLeft size={19}/></button><button aria-label="Следующий режим" onClick={()=>choose(active+1)}><ChevronRight size={19}/></button></div></div>
        <div className="mode-showcase" style={{'--mode-accent':featuredAccent} as React.CSSProperties}>
          <div className="featured-mode" key={featured.slug}>
            <div className="featured-art">
              <img className="featured-scene" src={modeArtwork[featured.slug]||'/images/modes/uhc.png'} alt={`Minecraft PvP: ${featured.name}`}/>
              <div className="featured-copy"><div className="tiny-kicker mode-kicker"><span className="online-dot"/> COMMUNITY RANKED · {String(active+1).padStart(2,'0')} / {String(siteModes.length).padStart(2,'0')}</div><div className="featured-title"><img src={pvpModes[selected]?.icon} alt=""/><h3>{featured.name}</h3></div><p>{featured.desc}</p><div className="feature-stats"><div><strong>{settings.current_mode_players}</strong><span>УЧАСТНИКОВ</span></div><div><strong>{settings.current_mode_tests}</strong><span>ТИРТЕСТОВ ЗА МЕСЯЦ</span></div></div><Link href={`/tiers/${featured.slug}`} className="primary-link">Открыть тир-лист <ArrowRight size={16}/></Link></div>
            </div>
          </div>
          <div className="mode-selectors" role="tablist" aria-label="Выбор режима">{pvpModes.map((mode,i)=><button key={mode.slug} role="tab" aria-selected={mode.slug===featured.slug} className={mode.slug===featured.slug?'mode-tab active':'mode-tab'} onClick={()=>{const next=siteModes.findIndex(m=>m.slug===mode.slug);if(next>=0)choose(next)}}><span className="mode-glyph"><img src={mode.icon} alt=""/></span><span>{mode.name}</span></button>)}</div>
        </div>
        <div className="carousel-progress"><span style={{width:`${((active+1)/modes.length)*100}%`}}/></div>
        <div className="home-site-stats" aria-label="Статистика сайта"><span><strong>{settings.total_players}</strong> игроков</span><span><strong>{settings.total_tests}</strong> тестов</span><span><strong>{settings.total_modes}</strong> режимов</span></div>
      </section>

      <section id="how-to" className="how-section"><div className="section-heading"><div><div className="tiny-kicker">ПУТЬ К СВОЕМУ ТИРУ</div><h2>КАК ПРОЙТИ ТИРТЕСТ<span className="heading-period">?</span></h2></div><Link href="/how-to-test" className="text-link">Читать гайд <ArrowRight size={15}/></Link></div><div className="how-grid">{[
        {num:'01',title:'Открой канал «пройти-тест»',desc:'Зайди в канал на Discord-сервере YouTiers или авторизуйся на сайте, чтобы привязать аккаунт.',image:'/images/how-to/step-01.png',alt:'Игрок открывает канал для прохождения тиртеста'},
        {num:'02',title:'Выбери тип тестирования',desc:'Выбери квалификационный тест для новых игроков или HT3+ для подтверждения высокого ранга.',image:'/images/how-to/step-02.png',alt:'Игрок выбирает тип тиртестирования'},
        {num:'03',title:'Очередь и получение тира',desc:'Встань в активную очередь. Когда тиртестер начнёт бой, тест откроется автоматически, а после матча тир появится в рейтинге.',image:'/images/how-to/step-03.png',alt:'Игрок получает тир после тестирования'},
      ].map((step,index)=><article className="how-card" style={{'--reveal-index':index} as React.CSSProperties} key={step.num}><div className="how-art"><img src={step.image} alt={step.alt}/></div><div className="how-card-content"><div className="how-card-top"><span>{step.num}</span><ArrowRight size={17}/></div><h3>{step.title}</h3><p>{step.desc}</p>{step.num==='01'&&<a className="how-sample how-discord" href="https://discord.gg/ehjd9WHVca" target="_blank" rel="noreferrer"><span className="how-sample-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.2 6.1A16 16 0 0 1 10.1 5l.4.9a12 12 0 0 1 3 0l.4-.9a16 16 0 0 1 2.9 1.1c1.8 2.6 2.3 5.2 2.1 7.8a12 12 0 0 1-3.6 1.9l-.8-1.3 1.1-.6a8.7 8.7 0 0 1-8.2 0l1.1.6-.8 1.3a12 12 0 0 1-3.6-1.9c-.2-2.6.3-5.2 2.1-7.8ZM9.3 11.2c-.6 0-1 .5-1 1.1s.4 1.1 1 1.1 1-.5 1-1.1-.4-1.1-1-1.1Zm5.4 0c-.6 0-1 .5-1 1.1s.4 1.1 1 1.1 1-.5 1-1.1-.4-1.1-1-1.1Z"/></svg></span><span><strong>Открыть Discord</strong><small>КАНАЛ ПРОЙТИ-ТЕСТ</small></span><ArrowRight size={15}/></a>}{step.num==='02'&&<div className="how-sample how-queue"><span className="how-sample-icon"><img src="/images/pvp-icons/sword.png" alt=""/></span><span><strong>SWORD <i>• ОТКРЫТА</i></strong><small>◷ 2/5　◉ 1 тестируется</small></span><ArrowRight size={15}/></div>}{step.num==='03'&&<div className="sample-result how-ranking"><div className="sample-avatar">M</div><div><span className="tiny-kicker">ТИР В РЕЙТИНГЕ</span><strong>meltase</strong></div><div className="sample-tier"><b>↗ HT1</b></div></div>}</div></article>)}</div></section>

      <section id="sections" className="directory-section"><div className="section-heading"><div><div className="tiny-kicker">ИССЛЕДУЙ YouTiers</div><h2>РАЗДЕЛЫ</h2></div><CircleHelp size={21}/></div><div className="directory-grid">{[
        ['Турниры','Сетки, расписание и результаты матчей.','tournament'],['Вики','Правила и регламенты всех режимов.','wiki'],['Команда','Тиртестеры и команда YouTiers.','team'],['Очереди','Открытые очереди на тиртест по режимам.','queue'],['Общий топ','Топ-100 игроков по очкам за тиры.','tournament'],['Кейсы','Ежедневные карточки игроков LT3 и стаффа.','queue'],
      ].map(([title,desc,skin],index)=><Link href={title==='Турниры'?'/tournaments':title==='Вики'?'/how-to-test':title==='Команда'?'/staff':title==='Общий топ'?'/top':title==='Кейсы'?'/cases':'/profile'} className={`directory-card${skin==='tournament'?' directory-card-tournament':''}`} style={{'--directory-index':index} as React.CSSProperties} key={title}><span className="directory-art"><img className="directory-player" src={`/images/directory/${skin}.png`} alt={`Minecraft-скин — ${title}`}/>{skin==='tournament'&&<img className="directory-trophy" src="/images/directory/trophy.png" alt="Кубок турнира"/>}</span><span className="directory-copy"><strong>{title}</strong><small>{desc}</small></span><ArrowRight className="directory-arrow" size={17}/></Link>)}</div></section>
      <section className="points-section"><div className="points-heading"><h2>СКОЛЬКО ОЧКОВ ДАЁТ ТИР</h2></div><div className="tier-chart" role="img" aria-label="Очки за тир: тир 1 — HT 60, LT 44; тир 2 — HT 28, LT 16; тир 3 — HT 10, LT 6; тир 4 — HT 4, LT 3; тир 5 — HT 2, LT 1">{[
        {tier:1,ht:60,lt:44,htColor:'#f5a000',ltColor:'#8180df'},
        {tier:2,ht:28,lt:16,htColor:'#e56a22',ltColor:'#478be8'},
        {tier:3,ht:10,lt:6,htColor:'#df3947',ltColor:'#08a8d7'},
        {tier:4,ht:4,lt:3,htColor:'#ce5d89',ltColor:'#20b88b'},
        {tier:5,ht:2,lt:1,htColor:'#a35ee4',ltColor:'#36b993'},
      ].map(group=><div className="tier-chart-group" key={group.tier}><div className="tier-chart-plot">{[{label:'HT',value:group.ht,color:group.htColor},{label:'LT',value:group.lt,color:group.ltColor}].map(rank=><div className="tier-chart-column" key={rank.label}><span className="tier-chart-value">{rank.value}</span><i className="tier-chart-bar" style={{'--bar-height':`${Math.max(rank.value*2.65,4)}px`,'--bar-color':rank.color} as React.CSSProperties}/></div>)}</div><div className="tier-chart-ranks"><b style={{color:group.htColor}}>HT</b><b style={{color:group.ltColor}}>LT</b></div><div className="tier-chart-label">ТИР {group.tier}</div></div>)}</div></section>
    </main>
    <footer className="at-footer"><Link href="/" className="at-logo"><span className="at-logo-mark">⚔</span><span>You<span>TIERS</span></span></Link><p>YouTiers — сообщество Minecraft PvP. Не является официальным продуктом Minecraft.</p><div><Link href="/tournaments">Турниры</Link><Link href="/top">Общий топ</Link><Link href="/staff">Команда</Link><Link href="/cases">Кейсы</Link><Link href="/profile">Профиль</Link>{canAdmin&&<Link href="/admin">Панель тестера</Link>}</div></footer>
    <nav className="mobile-mode-dock" aria-label="Режимы PvP">{pvpModes.slice(0,7).map((mode,i)=><button key={mode.slug} className={i===selected?'dock-mode selected':'dock-mode'} onClick={()=>{const next=modes.findIndex(m=>m.slug===mode.slug);choose(next<0?i:next)}}><span><img src={mode.icon} alt=""/></span><small>{mode.name}</small></button>)}</nav>
  </div>
}
