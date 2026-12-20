'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle, ArrowRight, Check, Copy, KeyRound, Loader2, Lock, ShieldCheck, Terminal, Trash2, UserRound,
} from 'lucide-react';

type ApiKey = {
  id: number;
  name: string;
  prefix: string;
  scope: 'read' | 'write';
  last_used_at: string | null;
  created_at: string;
  revoked_at: string | null;
};

type Me = { id: number; username: string; role: string } | null;

function formatDate(value: string | null) {
  if (!value) return '—';
  const date = new Date(value.includes('T') ? value : `${value.replace(' ', 'T')}Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

const endpoints = [
  {
    method: 'GET',
    path: '/api/tagger',
    title: 'Проверка ключа',
    description: 'Возвращает аккаунт, права ключа и доступные тебе режимы. Удобно вызывать при запуске мода.',
  },
  {
    method: 'GET',
    path: '/api/tagger/tiers',
    title: 'Тир-листы',
    description: 'Тир-листы Vanilla. Параметр ?mode=vanilla оставлен для совместимости.',
  },
  {
    method: 'GET',
    path: '/api/tagger/profile?player=Nick',
    title: 'Профиль игрока',
    description: 'Тиры, очки, место в общем топе и количество тестов.',
  },
  {
    method: 'POST',
    path: '/api/tagger/tests',
    title: 'Выдать тир',
    description: 'Завершает тест и переносит игрока в выбранный тир. Доступно только владельцу сети и тех-админу, нужен ключ с доступом «Запись».',
  },
  {
    method: 'POST',
    path: '/api/discord/tests',
    title: 'Discord-бот: выдать тир',
    description: 'Тот же результат теста для Discord-бота. Доступен только пользователю 2gut с ключом «Запись»; режим можно не указывать — по умолчанию Vanilla.',
  },
];

export function TaggerPage() {
  const [user, setUser] = useState<Me>(null);
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [canWrite, setCanWrite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('TierTagger');
  const [scope, setScope] = useState<'read' | 'write'>('read');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [freshKey, setFreshKey] = useState('');
  const [copied, setCopied] = useState('');
  const [origin, setOrigin] = useState('https://youtiers.vercel.app');

  useEffect(() => {
    setOrigin(window.location.origin);
    let current = true;
    Promise.all([
      fetch('/api/auth/me', { cache: 'no-store' }).then((response) => response.json()).catch(() => ({})),
      fetch('/api/account/api-keys', { cache: 'no-store' }).then((response) => response.json()).catch(() => ({})),
    ])
      .then(([me, list]) => {
        if (!current) return;
        setUser(me?.user || null);
        setKeys(Array.isArray(list?.keys) ? list.keys : []);
        setCanWrite(Boolean(list?.canWrite));
        if (list?.canWrite) setScope('write');
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, []);

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      setTimeout(() => setCopied(''), 1800);
    } catch {
      setNotice('Не удалось скопировать. Выдели текст вручную.');
    }
  }

  async function createKey(event: React.FormEvent) {
    event.preventDefault();
    setBusy('create');
    setNotice('');
    setFreshKey('');
    try {
      const response = await fetch('/api/account/api-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, scope }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice(data.error || 'Не удалось создать ключ.');
        return;
      }
      setFreshKey(data.key);
      setKeys((current) => [data.api_key, ...current]);
      setNotice('Ключ создан. Скопируй его — больше он не покажется.');
    } catch {
      setNotice('Сервер не ответил. Попробуй ещё раз.');
    } finally {
      setBusy('');
    }
  }

  async function revokeKey(id: number) {
    if (!window.confirm('Отозвать ключ? Мод сразу потеряет доступ.')) return;
    setBusy(`revoke-${id}`);
    setNotice('');
    try {
      const response = await fetch(`/api/account/api-keys/${id}`, { method: 'DELETE' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice(data.error || 'Не удалось отозвать ключ.');
        return;
      }
      setKeys((current) => current.map((key) => (key.id === id ? { ...key, revoked_at: new Date().toISOString() } : key)));
      setNotice('Ключ отозван.');
    } catch {
      setNotice('Сервер не ответил. Попробуй ещё раз.');
    } finally {
      setBusy('');
    }
  }

  const activeKeys = keys.filter((key) => !key.revoked_at);
  const curlExample = `curl ${origin}/api/tagger \\
  -H "Authorization: Bearer ytt_ТВОЙ_КЛЮЧ"`;

  return (
    <main className="tagger-page">
      <section className="tagger-hero">
        <div className="tagger-hero-glow" />
        <div className="tagger-hero-copy">
          <div className="eyebrow"><Terminal size={13} /> TIERTAGGER API</div>
          <h1>КЛЮЧ ДЛЯ <span>TIERTAGGER.</span></h1>
          <p>
            Создай персональный API-ключ, чтобы мод в игре показывал тиры YouTiers и мог записывать результаты
            тестов. Ключ привязан к твоему аккаунту и работает только с твоими правами.
          </p>
          <div className="tagger-hero-actions">
            <a href="#keys" className="tagger-primary"><KeyRound size={15} /> Мои ключи</a>
            <a href="#docs" className="tagger-secondary">Документация <ArrowRight size={14} /></a>
          </div>
        </div>
        <div className="tagger-hero-badge" aria-hidden="true">
          <KeyRound size={34} />
          <span>Bearer</span>
        </div>
      </section>

      {notice && <div className="tagger-notice" role="status"><Check size={14} />{notice}</div>}

      {loading ? (
        <section className="tagger-loading"><Loader2 size={20} className="spin" /> Загружаем ключи…</section>
      ) : user ? (
            <section id="keys" className="tagger-panel">
            <div className="tagger-panel-head">
              <div>
                <div className="eyebrow">ДОСТУП</div>
                <h2>API-ключи</h2>
                <p className="tagger-muted">
                  Аккаунт <strong>{user.username}</strong> · {user.role}. Активных ключей: {activeKeys.length} из 10.
                </p>
              </div>
              <ShieldCheck size={22} />
            </div>

            <form className="tagger-create" onSubmit={createKey}>
              <label>
                Название ключа
                <input value={name} onChange={(event) => setName(event.target.value)} maxLength={40} placeholder="TierTagger" required />
              </label>
              <label>
                Доступ
                <select value={scope} onChange={(event) => setScope(event.target.value as 'read' | 'write')}>
                  <option value="read">Чтение — только тиры и профили</option>
                  <option value="write" disabled={!canWrite}>Запись — плюс выдача тиров</option>
                </select>
              </label>
              <button type="submit" className="tagger-primary" disabled={busy === 'create' || activeKeys.length >= 10}>
                {busy === 'create' ? <Loader2 size={15} className="spin" /> : <KeyRound size={15} />}
                {busy === 'create' ? 'Создаём…' : 'Создать ключ'}
              </button>
            </form>
            {!canWrite && <p className="tagger-hint">Доступ «Запись» для выдачи тиров доступен только владельцу сети и тех-админу.</p>}

            {freshKey && (
              <div className="tagger-fresh">
                <div>
                  <div className="eyebrow"><AlertTriangle size={13} /> СОХРАНИ СЕЙЧАС</div>
                  <p>Ключ показывается один раз. Вставь его в настройки TierTagger.</p>
                </div>
                <div className="tagger-fresh-value">
                  <code>{freshKey}</code>
                  <button type="button" onClick={() => copy(freshKey, 'key')} aria-label="Скопировать ключ">
                    {copied === 'key' ? <Check size={15} /> : <Copy size={15} />}
                  </button>
                </div>
              </div>
            )}

            <div className="tagger-key-list">
              {keys.length === 0 ? (
                <div className="tagger-empty"><KeyRound size={20} /> Пока нет ключей. Создай первый для TierTagger.</div>
              ) : (
                keys.map((key) => (
                  <article className={`tagger-key${key.revoked_at ? ' revoked' : ''}`} key={key.id}>
                    <div className="tagger-key-main">
                      <span className="tagger-key-icon"><KeyRound size={16} /></span>
                      <div>
                        <strong>{key.name}</strong>
                        <code>{key.prefix}••••••••</code>
                      </div>
                    </div>
                    <div className="tagger-key-meta">
                      <span className={`tagger-scope ${key.scope}`}>{key.scope === 'write' ? canWrite ? 'Чтение + запись' : 'Выдача тиров отключена' : 'Чтение'}</span>
                      <span>Создан: {formatDate(key.created_at)}</span>
                      <span>Использован: {formatDate(key.last_used_at)}</span>
                    </div>
                    <div className="tagger-key-actions">
                      {key.revoked_at ? (
                        <span className="tagger-revoked">Отозван</span>
                      ) : (
                        <button type="button" onClick={() => revokeKey(key.id)} disabled={busy === `revoke-${key.id}`}>
                          {busy === `revoke-${key.id}` ? <Loader2 size={14} className="spin" /> : <Trash2 size={14} />}
                          Отозвать
                        </button>
                      )}
                    </div>
                  </article>
                ))
              )}
            </div>
          </section>
        ) : (
          <section id="keys" className="tagger-panel tagger-login">
            <div className="tagger-login-icon"><Lock size={22} /></div>
            <h2>Нужен аккаунт</h2>
            <p>API-ключи выдаются только зарегистрированным игрокам. Войди, чтобы создать ключ для мода.</p>
            <Link href="/profile" className="tagger-primary"><UserRound size={15} /> Войти в аккаунт</Link>
          </section>
        )}

          <section id="docs" className="tagger-panel tagger-docs">
            <div className="tagger-panel-head">
              <div>
                <div className="eyebrow">ПОДКЛЮЧЕНИЕ</div>
                <h2>Как пользоваться</h2>
                <p className="tagger-muted">Передавай ключ в заголовке <code>Authorization: Bearer …</code> или <code>X-API-Key</code>.</p>
              </div>
              <Terminal size={22} />
            </div>

            <div className="tagger-endpoints">
              {endpoints.map((endpoint) => (
                <article className="tagger-endpoint" key={`${endpoint.method}-${endpoint.path}`}>
                  <div className="tagger-endpoint-top">
                    <span className={`tagger-method ${endpoint.method.toLowerCase()}`}>{endpoint.method}</span>
                    <code>{endpoint.path}</code>
                  </div>
                  <strong>{endpoint.title}</strong>
                  <p>{endpoint.description}</p>
                </article>
              ))}
            </div>

            <div className="tagger-code-grid">
              <div className="tagger-code">
                <div className="tagger-code-head">
                  <span>Проверка ключа</span>
                  <button type="button" onClick={() => copy(curlExample, 'curl')} aria-label="Скопировать пример">
                    {copied === 'curl' ? <Check size={14} /> : <Copy size={14} />}
                  </button>
                </div>
                <pre>{curlExample}</pre>
              </div>
              <div className="tagger-code">
                <div className="tagger-code-head">
                  <span>Выдать тир</span>
                  <button
                    type="button"
                    onClick={() => copy(`curl -X POST ${origin}/api/tagger/tests \\
  -H "Authorization: Bearer ytt_ТВОЙ_КЛЮЧ" \\
  -H "Content-Type: application/json" \\
  -d '{"player":"Nick","mode":"vanilla","tier":"LT3"}'`, 'post')}
                    aria-label="Скопировать пример"
                  >
                    {copied === 'post' ? <Check size={14} /> : <Copy size={14} />}
                  </button>
                </div>
                <pre>{`curl -X POST ${origin}/api/tagger/tests \\
  -H "Authorization: Bearer ytt_ТВОЙ_КЛЮЧ" \\
  -H "Content-Type: application/json" \\
  -d '{"player":"Nick","mode":"vanilla","tier":"LT3"}'`}</pre>
              </div>
            </div>

            <div className="tagger-notes">
              <div><Lock size={15} /><span>Ключ хранится только в виде хеша. Если он попал в чужие руки — отзови его и создай новый.</span></div>
              <div><ShieldCheck size={15} /><span>Ключ с доступом «Запись» и выдачей тиров может создать только владелец сети или тех-админ.</span></div>
              <div><Terminal size={15} /><span>Для Discord-бота используй <code>POST /api/discord/tests</code> с ключом «Запись» аккаунта 2gut: <code>{'{"player":"Nick","tier":"LT3"}'}</code>.</span></div>
            </div>
          </section>
    </main>
  );
}
