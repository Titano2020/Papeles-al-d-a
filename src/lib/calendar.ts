export interface CalendarReminderItem {
  id: string;
  title: string;
  ownerLabel: string;
  expiryDate: string; // YYYY-MM-DD
  description?: string;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function toIcsDate(isoDate: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) return null;
  return `${match[1]}${match[2]}${match[3]}`;
}

function nextDayIcsDate(isoDate: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) return null;
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + 1));
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

function currentUtcStamp(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const h = String(now.getUTCHours()).padStart(2, '0');
  const min = String(now.getUTCMinutes()).padStart(2, '0');
  const s = String(now.getUTCSeconds()).padStart(2, '0');
  return `${y}${m}${d}T${h}${min}${s}Z`;
}

function safeFileSlug(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'recordatorio';
}

export function buildIcsCalendar(items: CalendarReminderItem[]): string {
  const dtStamp = currentUtcStamp();
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Papeles al Dia//Recordatorios Vehiculares//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Papeles al Día - Vencimientos',
  ];

  for (const item of items) {
    const start = toIcsDate(item.expiryDate);
    const end = nextDayIcsDate(item.expiryDate);
    if (!start || !end) continue;

    const summary = `Vence: ${item.title} (${item.ownerLabel})`;
    const description =
      item.description ||
      `Recordatorio creado desde Papeles al Día.\nDocumento: ${item.title}\nDetalle: ${item.ownerLabel}\nFecha de vencimiento: ${item.expiryDate}`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:${safeFileSlug(item.id)}-${start}@papelesaldia.local`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;VALUE=DATE:${start}`,
      `DTEND;VALUE=DATE:${end}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(`En 30 días vence: ${item.title} (${item.ownerLabel})`)}`,
      'TRIGGER:-P30D',
      'END:VALARM',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(`En 7 días vence: ${item.title} (${item.ownerLabel})`)}`,
      'TRIGGER:-P7D',
      'END:VALARM',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

export function downloadIcsReminders(
  items: CalendarReminderItem[],
  fileNameBase: string
): boolean {
  const validItems = items.filter((item) => Boolean(toIcsDate(item.expiryDate)));
  if (validItems.length === 0) return false;

  const content = buildIcsCalendar(validItems);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${safeFileSlug(fileNameBase)}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
