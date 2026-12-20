'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Footer, Header } from './SiteChrome'

type SiteSettings = {
  total_players: string
  total_tests: string
  total_modes: string
  current_mode_players: string
  current_mode_tests: string
  maintenance_banner: string
  site_lockdown: string
}

const emptySettings: SiteSettings = {
  total_players: '0',
  total_tests: '0',
  total_modes: '1',
  current_mode_players: '0',
  current_mode_tests: '0',
  maintenance_banner: '0',
  site_lockdown: '0',
}

const tierGroups = [
  { tier: 1, ht: 60, lt: 44 },
  { tier: 2, ht: 28, lt: 16 },
  { tier: 3, ht: 10, lt: 6 },
  { tier: 4, ht: 4, lt: 3 },
  { tier: 5, ht: 2, lt: 1 },
]

const steps = [
  { num: '01', title: 'Запишись на тест', text: 'Напиши тиртестеру в Discord-сервере YouTiers и договорись о матче в Vanilla.' },
  { num: '02', title: 'Сыграй тест', text: 'Тиртестер проведёт матч и оценит механику, решения и стабильность.' },
  { num: '03', title: 'Получи тир', text: 'Результат сразу появится в тир-листе и в общем топе игроков.' },
]

const sections = [
  { title: 'Тир-лист Vanilla', text: 'Рейтинг игроков в режиме Vanilla.', href: '/tiers/vanilla' },
  { title: 'Общий топ', text: 'Топ-100 игроков по очкам за тиры.', href: '/top' },
  { title: 'Как пройти тиртест', text: 'Короткий гайд по шагам.', href: '/how-to-test' },
  { title: 'Команда', text: 'Тиртестеры и стафф YouTiers.', href: '/staff' },
  { title: 'Кейсы', text: 'Ежедневные карточки игроков LT3 и стаффа.', href: '/cases' },
  { title: 'Турниры', text: 'Сетки, расписание и результаты матчей.', href: '/tournaments' },
  { title: 'Правила', text: 'Пункты и наказания проекта.', href: '/rules' },
]

export default function Home() {
  const [settings, setSettings] = useState<SiteSettings>(emptySettings)

  useEffect(() => {
    fetch('/api/site-settings', { cache: 'no-store' })
      .then((response) => response.json())
      .then((data) => { if (data.settings) setSettings(data.settings) })
      .catch(() => {})
  }, [])

  return (
    <div className="nx-page">
      <Header />
      <main className="nx-home">
        <section className="nx-hero">
          <div className="nx-hero-copy">
            <div className="nx-eyebrow">MINECRAFT PVP · VANILLA</div>
            <h1>Тир-лист <span>Vanilla</span></h1>
            <p className="nx-lead">
              Честные тиртесты, рейтинг игроков и путь от LT5 до HT1.
              Один режим, одна таблица, никаких лишних правил.
            </p>
            <div className="nx-hero-links">
              <Link href="/tiers/vanilla">Открыть тир-лист <span>→</span></Link>
              <Link href="/how-to-test">Как пройти тиртест <span>→</span></Link>
            </div>
            <dl className="nx-stats">
              <div><dt>Игроков в рейтинге</dt><dd>{settings.total_players}</dd></div>
              <div><dt>Проведено тестов</dt><dd>{settings.total_tests}</dd></div>
              <div><dt>Тиртестов за месяц</dt><dd>{settings.current_mode_tests}</dd></div>
            </dl>
          </div>
          <div className="nx-hero-art" aria-hidden="true">
            <img src="/images/modes/vanilla.png" alt="" />
            <div className="nx-hero-art-glow" />
          </div>
        </section>

        <section className="nx-section" aria-labelledby="nx-points-title">
          <div className="nx-section-head">
            <div className="nx-eyebrow">СИСТЕМА ОЧКОВ</div>
            <h2 id="nx-points-title">Сколько даёт тир</h2>
          </div>
          <div className="nx-points-grid">
            {tierGroups.map((group) => (
              <div className="nx-points-card" key={group.tier}>
                <span className="nx-points-tier">Тир {group.tier}</span>
                <div className="nx-points-row"><span>HT</span><b>{group.ht}</b></div>
                <div className="nx-points-row"><span>LT</span><b>{group.lt}</b></div>
              </div>
            ))}
          </div>
        </section>

        <section className="nx-section" aria-labelledby="nx-steps-title">
          <div className="nx-section-head">
            <div className="nx-eyebrow">ПУТЬ К ТИРУ</div>
            <h2 id="nx-steps-title">Как пройти тиртест</h2>
          </div>
          <div className="nx-steps">
            {steps.map((step) => (
              <article className="nx-step" key={step.num}>
                <span className="nx-step-num">{step.num}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="nx-section" aria-labelledby="nx-sections-title">
          <div className="nx-section-head">
            <div className="nx-eyebrow">НАВИГАЦИЯ</div>
            <h2 id="nx-sections-title">Разделы</h2>
          </div>
          <div className="nx-links">
            {sections.map((item) => (
              <Link className="nx-link-row" href={item.href} key={item.href}>
                <span>
                  <strong>{item.title}</strong>
                  <small>{item.text}</small>
                </span>
                <span className="nx-link-arrow">→</span>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
