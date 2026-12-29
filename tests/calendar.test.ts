import { expect, it } from "vitest";
import { type CalendarItem, calendar, upcoming } from "../apps/web/src/calendar";

const now = new Date("2026-12-21T01:00:00Z");
const { reminder, target }: CalendarItem = {
  reminder: {
    id: "00000000-0000-4000-8000-000000000001",
    target: "app:private",
    kind: "interview",
    dueAt: "2026-12-22T00:30:00+07:00",
    zone: "Asia/Jakarta",
    firedAt: null,
    readAt: null,
  },
  target: {
    key: "app:private",
    title: "Desainer",
    company: "Karsa",
    path: "/lamaran/private",
    apply: true,
    closes: null,
    inactive: false,
  },
};

it("keeps only future, active reminders with a matching target", () => {
  const items = [
    reminder,
    { ...reminder, firedAt: now.toISOString() },
    { ...reminder, dueAt: now.toISOString() },
    { ...reminder, target: "job:missing" },
  ];
  expect(upcoming(items, [target], +now)).toEqual([{ reminder, target }]);
  expect(upcoming(items, [{ ...target, inactive: true }], +now)).toEqual([]);
  expect(
    upcoming([{ ...reminder, kind: "apply" }], [{ ...target, closes: +now + 1 }], +now),
  ).toEqual([]);
});
it("uses the previous UTC day at 00:30 WIB and leaves private fields out", () => {
  const data = calendar([{ reminder, target }], false, now);
  expect(data).toContain("DTSTART:20261221T173000Z\r\n");
  expect(data).toContain("SUMMARY:Wawancara · Magangkuy");
  expect(data).toContain("UID:00000000-0000-4000-8000-000000000001@magangkuy.xyz");
  expect(data).toContain("TRIGGER:PT0S");
  expect(data).not.toMatch(/Desainer|Karsa|private/);
  expect(data.endsWith("END:VCALENDAR\r\n")).toBe(true);
});
it("escapes calendar text and folds UTF-8 without splitting characters", () => {
  const title = "🎓".repeat(34);
  const data = calendar(
    [
      {
        reminder: { ...reminder, id: "bad\r\nX-FAKE:1" },
        target: { ...target, title, company: "A, B; C\\D\r\nEND:VEVENT" },
      },
    ],
    true,
    now,
  );
  for (const line of data.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
  expect(data.replaceAll("\r\n ", "")).toContain(`${title} · A\\, B\\; C\\\\D END:VEVENT`);
  expect(data.match(/^END:VEVENT$/gm)).toHaveLength(1);
  expect(data).not.toContain("X-FAKE");
});
