'use client';

import { useEffect, useState } from 'react';

function format(value: string, timeZone?: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Дата не указана';
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(date);
}

export function TournamentDate({ value }: { value: string }) {
  const [label, setLabel] = useState(() => format(value, 'Europe/Moscow'));

  useEffect(() => {
    setLabel(format(value));
  }, [value]);

  return (
    <time dateTime={value} suppressHydrationWarning>
      {label}
    </time>
  );
}
