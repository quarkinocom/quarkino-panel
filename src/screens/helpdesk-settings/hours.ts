import type { Answer } from "@/lib/api/shapes";
import { toLatinDigits } from "@/lib/format";

/** A team's live chat hours: as the server keeps them, and as they are typed. */

export type Settings = Answer<"getHelpdeskDepartmentSettings">["settings"];
export type OfficeHours = NonNullable<Settings["officeHours"]>;
type Interval = readonly number[];

export const DAYS = ["sat", "sun", "mon", "tue", "wed", "thu", "fri"] as const;
export type Day = (typeof DAYS)[number];

/** Each day's hours as they are typed. An empty one is a day off. */
export type Week = Readonly<Partial<Record<Day, string>>>;
/** A date whose hours are not its weekday's. */
export interface DateHours {
  date: string | null;
  hours: string;
}

export const isWeek = (raw: unknown): raw is Week =>
  typeof raw === "object" && raw !== null && !Array.isArray(raw);
export const isDates = (raw: unknown): raw is DateHours[] => Array.isArray(raw);

const MIDNIGHT = 24 * 60;
/** The core takes these many intervals in one day. */
const MOST = 12;

export type HoursProblem = "hours-unreadable" | "hours-backwards" | "hours-overlap";

/** `09:00-13:00, 14:00-18:00` as minutes of the day, or what is wrong with it. */
export function readHours(typed: string): { intervals: number[][] } | { problem: HoursProblem } {
  const parts = toLatinDigits(typed)
    .split(/[,،;؛]/)
    .map((part) => part.trim())
    .filter(Boolean);
  const intervals: number[][] = [];
  for (const part of parts) {
    const said = /^(\d{1,2}):(\d{2})\s*(?:-|–|—|تا|to)\s*(\d{1,2}):(\d{2})$/.exec(part);
    if (!said) return { problem: "hours-unreadable" };
    const [fromHour = 0, fromMinute = 0, toHour = 0, toMinute = 0] = said.slice(1).map(Number);
    const start = fromHour * 60 + fromMinute;
    const end = toHour * 60 + toMinute;
    if (fromMinute > 59 || toMinute > 59 || start > MIDNIGHT || end > MIDNIGHT)
      return { problem: "hours-unreadable" };
    if (end <= start) return { problem: "hours-backwards" };
    intervals.push([start, end]);
  }
  if (intervals.length > MOST) return { problem: "hours-unreadable" };
  intervals.sort(([a = 0], [b = 0]) => a - b);
  const overlap = intervals.some(([start = 0], at) => at > 0 && start < intervals[at - 1]![1]!);
  return overlap ? { problem: "hours-overlap" } : { intervals };
}

const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

export const hoursText = (intervals: readonly Interval[] | undefined): string =>
  (intervals ?? []).map(([start = 0, end = 0]) => `${clock(start)}-${clock(end)}`).join(", ");

export const weekOf = (hours: Settings["officeHours"]): Week =>
  Object.fromEntries(DAYS.map((day) => [day, hoursText(hours?.weekly[day])]));

export const datesOf = (hours: Settings["officeHours"]): DateHours[] =>
  (hours?.holidays ?? []).map(({ date, intervals }) => ({ date, hours: hoursText(intervals) }));

const problemOf = (typed: string): HoursProblem | null => {
  const read = readHours(typed);
  return "problem" in read ? read.problem : null;
};
const intervalsOf = (typed: string): number[][] => {
  const read = readHours(typed);
  return "intervals" in read ? read.intervals : [];
};

export const isWeekEmpty = (week: Week): boolean => DAYS.every((day) => !week[day]?.trim());

export const weekProblems = (week: Week): Partial<Record<Day, HoursProblem>> =>
  Object.fromEntries(
    DAYS.flatMap((day) => {
      const problem = problemOf(week[day] ?? "");
      return problem ? [[day, problem]] : [];
    }),
  );

export type DateProblem = HoursProblem | "date-missing" | "date-twice";

/** What is wrong with each date, by its place; `null` for one that is right. */
export const dateProblems = (dates: readonly DateHours[]): (DateProblem | null)[] =>
  dates.map(({ date, hours }, at) => {
    if (!date) return "date-missing";
    if (dates.findIndex((one) => one.date === date) < at) return "date-twice";
    return problemOf(hours);
  });

/**
 * What is sent: `null` where nothing is written, which is always open. Dates that differ
 * from a week nobody wrote differ from one that is open throughout, so that is what the
 * week says: left out, every other day would be a day off.
 */
export function officeHoursOf(
  timeZone: string,
  week: Week,
  dates: readonly DateHours[],
): OfficeHours | null {
  const open = isWeekEmpty(week);
  if (open && dates.length === 0) return null;
  const weekly = Object.fromEntries(
    DAYS.flatMap((day): [Day, number[][]][] => {
      if (open) return [[day, [[0, MIDNIGHT]]]];
      const intervals = intervalsOf(week[day] ?? "");
      return intervals.length > 0 ? [[day, intervals]] : [];
    }),
  );
  return {
    timeZone,
    weekly,
    ...(dates.length > 0 && {
      holidays: dates.map(({ date, hours }) => ({
        date: date ?? "",
        intervals: intervalsOf(hours),
      })),
    }),
  };
}

/** Where in the hours a refusal points: `weekly.sat.0`, `holidays.2.date`. */
export function placeOf(at: unknown): { day?: Day; date?: number } {
  const [part, which] = typeof at === "string" ? at.split(".") : [];
  if (part === "weekly" && DAYS.some((day) => day === which)) return { day: which as Day };
  if (part === "holidays" && which && /^\d+$/.test(which)) return { date: Number(which) };
  return {};
}
