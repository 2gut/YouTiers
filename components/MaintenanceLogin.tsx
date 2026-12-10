'use client';

import { useState } from 'react';
import { KeyRound, Loader2 } from 'lucide-react';

export function MaintenanceLogin() {
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Не удалось войти.');
      if (data.user?.role !== 'Owner' && data.user?.role !== 'Tech Admin') {
        await fetch('/api/auth/logout', { method: 'POST' });
        throw new Error('Пока сайт закрыт, доступ есть только у владельца сети и тех-админа.');
      }
      window.location.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось войти.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="maintenance-staff">
      <summary><KeyRound size={15} /> Вход для команды</summary>
      <form onSubmit={submit}>
        <p>Только владелец сети и тех-админ могут войти во время технических работ.</p>
        <label>
          Ник или email
          <input
            value={login}
            onChange={(event) => setLogin(event.target.value)}
            autoComplete="username"
            required
          />
        </label>
        <label>
          Пароль
          <input
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        <button type="submit" disabled={busy}>
          {busy ? <Loader2 size={15} className="maintenance-spin" /> : <KeyRound size={15} />}
          {busy ? 'Проверяем…' : 'Войти'}
        </button>
        {error && <p className="maintenance-error" role="alert">{error}</p>}
      </form>
    </details>
  );
}
