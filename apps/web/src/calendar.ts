import { allowed, kinds, type Reminder, type Target } from "@mk/contracts/reminders";

export type CalendarItem = { reminder: Reminder; target: Target };

export function upcoming(items: Reminder[], targets: Target[], now: number) {
  const byKey = new Map(targets.map((t) => [t.key, t]));
  return items.flatMap((reminder) => {
    const target = byKey.get(reminder.target);
    const due = Date.parse(reminder.dueAt);
    return target && !reminder.firedAt && due > now && allowed(target, reminder.kind, due)
      ? [{ reminder, target }]
      : [];
  });
}

function utc(date: Date) {
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

function escapeText(text: string) {
  return text.replace(/[\r\n]+/g, " ").replace(/[\\;,]/g, "\\$&");
}

// RFC 5545 limits each physical line to 75 octets, including the continuation space.
function fold(line: string) {
  const encoder = new TextEncoder();
  let length = 0;
  let result = "";
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (length + bytes > 75) {
      result += "\r\n ";
      length = 1;
    }
    result += char;
    length += bytes;
  }
  return result;
}

export function calendar(items: CalendarItem[], details: boolean, now: Date) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Magangkuy//Pengingat//ID"];
  for (const { reminder, target } of items) {
    const kind = kinds[reminder.kind];
    const title = details ? `${kind} · ${target.title} · ${target.company}` : `${kind} · Magangkuy`;
    const uid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(reminder.id)
      ? reminder.id
      : crypto.randomUUID();
    lines.push(
      "BEGIN:VEVENT",
      `UID:${uid}@magangkuy.xyz`,
      `DTSTAMP:${utc(now)}`,
      `DTSTART:${utc(new Date(reminder.dueAt))}`,
      "TRANSP:TRANSPARENT",
      "CLASS:PRIVATE",
      `SUMMARY:${escapeText(title)}`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "TRIGGER:PT0S",
      `DESCRIPTION:${kind} · Magangkuy`,
      "END:VALARM",
      "END:VEVENT",
    );
  }
  return `${[...lines, "END:VCALENDAR"].map(fold).join("\r\n")}\r\n`;
}
