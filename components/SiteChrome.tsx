'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Menu, X } from 'lucide-react'

const navItems = [
  { href: '/tiers/vanilla', label: 'Тир-лист' },
  { href: '/queue', label: 'Очередь' },
  { href: '/top', label: 'Топ' },
  { href: '/staff', label: 'Команда' },
  { href: '/cases', label: 'Кейсы' },
  { href: '/tournaments', label: 'Турниры' },
  { href: '/rules', label: 'Правила' },
]

export function Header() {
  const [open, setOpen] = useState(false)
  const [user, setUser] = useState<{ username: string; role: string } | null>(null)
  const [canAdmin, setCanAdmin] = useState(false)
  const [maintenance, setMaintenance] = useState(false)
  const [lockdown, setLockdown] = useState(false)
  const [canManageLockdown, setCanManageLockdown] = useState(false)

  useEffect(() => {
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((response) => response.json())
      .then((data) => {
        const current = data.user || null
        setUser(current)
        setCanAdmin(['Tiertester', 'Manager', 'Senior Manager', 'Admin', 'Tech Admin', 'Owner'].includes(current?.role))
        setCanManageLockdown(['Owner', 'Tech Admin'].includes(current?.role))
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    fetch('/api/site-settings', { cache: 'no-store' })
      .then((response) => response.json())
      .then((data) => {
        setMaintenance(data.settings?.maintenance_banner === '1')
        setLockdown(data.settings?.site_lockdown === '1')
      })
      .catch(() => {})
  }, [])

  return (
    <>
      {lockdown && canManageLockdown && (
        <div className="maintenance-banner" role="status">
          <span className="maintenance-banner-dot" />
          Сайт закрыт для посетителей. Доступ есть только у владельца сети и тех-админа.
          <button
            type="button"
            className="maintenance-banner-action"
            onClick={async () => {
              await fetch('/api/site-settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ site_lockdown: '0' }) })
              window.location.reload()
            }}
          >
            Открыть сайт
          </button>
        </div>
      )}
      {maintenance && (
        <div className="maintenance-banner" role="status">
          <span className="maintenance-banner-dot" />
          Ведутся технические работы, сайт может лагать
        </div>
      )}
      <header className="nx-header">
        <div className="nx-header-inner">
          <Link href="/" className="nx-logo" aria-label="YouTiers — главная">
            <span className="nx-logo-mark">YT</span>
            <span>YouTiers</span>
          </Link>
          <nav className="nx-nav" aria-label="Основная навигация">
            {navItems.map((item) => (
              <Link key={item.href} href={item.href}>{item.label}</Link>
            ))}
          </nav>
          <div className="nx-header-actions">
            {canAdmin && <Link href="/admin" className="nx-header-link">Панель</Link>}
            <Link href="/profile" className="nx-header-link nx-header-login">{user ? user.username : 'Войти'}</Link>
            <button
              type="button"
              className="nx-burger"
              aria-label={open ? 'Закрыть меню' : 'Открыть меню'}
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
        {open && (
          <nav className="nx-mobile-nav" aria-label="Мобильная навигация">
            {navItems.map((item) => (
              <Link key={item.href} href={item.href} onClick={() => setOpen(false)}>{item.label}</Link>
            ))}
            {canAdmin && <Link href="/admin" onClick={() => setOpen(false)}>Панель</Link>}
            <Link href="/profile" onClick={() => setOpen(false)}>{user ? user.username : 'Войти'}</Link>
          </nav>
        )}
      </header>
    </>
  )
}

export function Footer() {
  return (
    <footer className="nx-footer">
      <div className="nx-footer-inner">
        <span>© 2026 YouTiers</span>
        <span>Minecraft PvP · Vanilla</span>
      </div>
    </footer>
  )
}
