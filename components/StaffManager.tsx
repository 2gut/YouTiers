'use client';

import { useEffect, useState } from 'react';
import { Check, Save, Users } from 'lucide-react';

type Mode = { id: number; name: string; slug: string };
type StaffMember = {
  id: number;
  username: string;
  role: string;
  display_role: string;
  avatar_url: string | null;
  mode_ids: number[];
};

export function StaffManager({ setNotice }: { setNotice: (message: string) => void }) {
  const [modes, setModes] = useState<Mode[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [selected, setSelected] = useState<Record<number, number[]>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<number | null>(null);

  useEffect(() => {
    let current = true;
    fetch('/api/admin/staff', { cache: 'no-store' })
      .then((response) => response.json())
      .then((payload) => {
        if (!current) return;
        if (payload.error) throw new Error(payload.error);
        const nextStaff: StaffMember[] = payload.staff || [];
        setModes(payload.modes || []);
        setStaff(nextStaff);
        setSelected(Object.fromEntries(nextStaff.map((member) => [member.id, member.mode_ids || []])));
      })
      .catch((reason) => {
        if (current) setNotice(reason?.message || 'Не удалось загрузить команду.');
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [setNotice]);

  function toggle(userId: number, modeId: number) {
    setSelected((current) => {
      const list = current[userId] || [];
      return {
        ...current,
        [userId]: list.includes(modeId) ? list.filter((id) => id !== modeId) : [...list, modeId],
      };
    });
  }

  async function save(member: StaffMember) {
    setSaving(member.id);
    try {
      const response = await fetch('/api/admin/staff', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: member.id, mode_ids: selected[member.id] || [] }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Не удалось сохранить режимы.');
      setNotice(`Режимы участника ${member.username} сохранены.`);
    } catch (reason: any) {
      setNotice(reason?.message || 'Не удалось сохранить режимы.');
    } finally {
      setSaving(null);
    }
  }

  if (loading) return <div className="admin-loading"><span className="top-loading-orb" />Загружаем команду…</div>;

  return (
    <section className="admin-staff">
      <div className="admin-panel-heading">
        <div>
          <div className="eyebrow">УПРАВЛЕНИЕ КОМАНДОЙ</div>
          <h2>СТАФФ И РЕЖИМЫ</h2>
          <p>Отметь режимы, на которых участник команды проводит тесты или помогает игрокам. Владелец, администратор, тех-админ, модератор и хелпер сети видны на всех режимах автоматически.</p>
        </div>
        <Users size={22} />
      </div>

      <div className="admin-staff-list">
        {staff.map((member) => (
          <article className="admin-staff-row" key={member.id}>
            <div className="admin-staff-identity">
              <img src={`https://mc-heads.net/avatar/${encodeURIComponent(member.username)}/48`} alt="" />
              <div>
                <strong>{member.username}</strong>
                <span>{member.display_role}</span>
              </div>
            </div>
            {member.role === 'Moderator' || member.role === 'Helper' ? (
              <p className="admin-support-note">Поддержка сети в Discord — режимы не назначаются.</p>
            ) : (
              <>
                <div className="admin-mode-picks">
                  {modes.map((mode) => {
                    const active = (selected[member.id] || []).includes(mode.id);
                    return (
                      <button
                        type="button"
                        key={mode.id}
                        className={active ? 'active' : ''}
                        onClick={() => toggle(member.id, mode.id)}
                        aria-pressed={active}
                      >
                        {active && <Check size={12} />}{mode.name}
                      </button>
                    );
                  })}
                </div>
                <button className="admin-save-button" onClick={() => save(member)} disabled={saving === member.id}>
                  <Save size={14} /> {saving === member.id ? 'Сохраняем…' : 'Сохранить'}
                </button>
              </>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
