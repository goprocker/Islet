const test = require("node:test");
const assert = require("node:assert");
const { nextEvent } = require("../src/calendar");

const now = new Date("2026-10-28T09:00:00Z");
const ME = "me@example.com";
const cal = (events, head = `X-WR-CALNAME:${ME}\n`) => `BEGIN:VCALENDAR\n${head}${events}END:VCALENDAR`;
const ev = (start, summary, extra = "") =>
  `BEGIN:VEVENT\nUID:${summary}\nDTSTART:${start}\nSUMMARY:${summary}\n${extra}END:VEVENT\n`;
const attendee = (email, partstat) => `ATTENDEE;CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=${partstat};CN=${email};X-NUM-GUESTS=0:mailto:${email}\n`;

test("an event the owner declined is skipped for the next one", () => {
  const ics = cal(ev("20261028T100000Z", "Declined", attendee(ME, "DECLINED")) + ev("20261028T120000Z", "Kept", attendee(ME, "ACCEPTED")));
  assert.strictEqual(nextEvent(ics, now).title, "Kept");
});

test("someone else declining doesn't hide the event", () => {
  const ics = cal(ev("20261028T100000Z", "Mine", attendee("other@example.com", "DECLINED") + attendee(ME, "ACCEPTED")));
  assert.strictEqual(nextEvent(ics, now).title, "Mine");
});

test("the address is matched without regard to case, and through a folded line", () => {
  const folded = `ATTENDEE;PARTSTAT=DECLINED;CN=Me:mailto:\n Me@Example.COM\n`;
  assert.strictEqual(nextEvent(cal(ev("20261028T100000Z", "Declined", folded)), now), null);
});

test("the owner comes from a Google private iCal link when the feed doesn't name it", () => {
  const ics = cal(ev("20261028T100000Z", "Declined", attendee(ME, "DECLINED")), "X-WR-CALNAME:Work\n");
  const url = "https://calendar.google.com/calendar/ical/me%40example.com/private-abc123/basic.ics";
  assert.strictEqual(nextEvent(ics, now, url), null);
});

test("with no known owner, nothing is hidden", () => {
  const ics = cal(ev("20261028T100000Z", "Unknown", attendee(ME, "DECLINED")), "X-WR-CALNAME:Work\n");
  assert.strictEqual(nextEvent(ics, now).title, "Unknown");
});

test("one declined date of a series is skipped, the series goes on", () => {
  const series = `BEGIN:VEVENT\nUID:standup\nDTSTART:20261026T100000Z\nRRULE:FREQ=DAILY\nSUMMARY:Standup\n${attendee(ME, "ACCEPTED")}END:VEVENT\n`;
  const declinedDay = `BEGIN:VEVENT\nUID:standup\nRECURRENCE-ID:20261028T100000Z\nDTSTART:20261028T100000Z\nSUMMARY:Standup\n${attendee(ME, "DECLINED")}END:VEVENT\n`;
  // the declined 10:00 today isn't offered (tomorrow's is past the 24-hour window)...
  assert.strictEqual(nextEvent(cal(series + declinedDay), now), null);
  // ...and once it has passed, tomorrow's still is
  assert.strictEqual(nextEvent(cal(series + declinedDay), new Date("2026-10-28T10:30:00Z")).start, Date.parse("2026-10-29T10:00:00Z"));
});

test("TENTATIVE and NEEDS-ACTION events are still shown", () => {
  assert.strictEqual(nextEvent(cal(ev("20261028T100000Z", "Maybe", attendee(ME, "TENTATIVE"))), now).title, "Maybe");
  assert.strictEqual(nextEvent(cal(ev("20261028T100000Z", "Unanswered", attendee(ME, "NEEDS-ACTION"))), now).title, "Unanswered");
});
