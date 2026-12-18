import { ProjectSummary, TimeEntryExt } from "./data.js";
import { formatDate, formatDuration, formatTime } from "./date.js";

export interface ProjectsPageView {
  projects: ProjectView[]
}

export interface ProjectView {
  name: string,
  oldestEntryDate: string,
  latestEntryDate: string,
  totalDuration: string,
  totalDays: string,
  activeDays: string,
  pctgActTot: string // activeDays / totalDays
}

export interface EntriesPageView {
  startDate: string,
  endDate: string,
  projects: ProjectSummaryView[],
  entriesPerDay: {
    date: string,
    totalDuration: string,
    entries: TimeEntryView[]
  }[]
}

export interface TimeEntryView {
  projectName: string | null,
  start: string,
  stop: string,
  duration: string,
  description: string
}

export interface ProjectSummaryView {
  projectName: string,
  totalDuration: string,
  totalDays: string,
  activeDays: string,
  pctgActTot: string, // activeDays / totalDays
  durPerDay: string,
  durPerAct: string,
  days: boolean[]
}

export function toView(t: TimeEntryExt): TimeEntryView {
  return {
    projectName: t.projectName,
    start: formatTime(t.start),
    stop: t.stop ? formatTime(t.stop) : formatTime(),
    duration: t.duration ? formatDuration(t.duration) : formatDuration(),
    description: t.description ?? ""
  };
}

export function pctgString(dividend: number, divisor: number): string {
  return divisor === 0 ? "-.-%" : (100 * (dividend / divisor)).toFixed(1);
}

export function summaryToView(p: ProjectSummary, totalDays: number): ProjectSummaryView {
  const tz = totalDays === 0;
  const az = p.activeDays === 0;
  const pctgActTot = pctgString(p.activeDays, totalDays);
  return {
    projectName: p.projectName,
    totalDuration: formatDuration(p.totalDuration),
    totalDays: totalDays.toString(),
    activeDays: p.activeDays.toString(),
    pctgActTot,
    durPerDay: tz ? formatDuration() : formatDuration(p.totalDuration / totalDays),
    durPerAct: az ? formatDuration() : formatDuration(p.totalDuration / p.activeDays),
    days: p.days
  }
}

export function groupTimeEntries(
  items: TimeEntryExt[]
): { date: string, totalDuration: string, entries: TimeEntryExt[] }[] {
  const groups = new Map<string, TimeEntryExt[]>();
  for (const item of items) {
    const key = formatDate(item.start);
    const bucket = groups.get(key);
    if (bucket) bucket.push(item);
    else groups.set(key, [item]);
  }

  return [...groups.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, bucket]) => {
      let allNull = true;
      const dur = formatDuration(bucket.reduce((p, c) => {
        if (c.duration !== null) allNull = false;
        return p + (c.duration ?? 0);
      }, 0))
      return {
        date,
        totalDuration: allNull ? formatDuration() : dur,
        entries: bucket
      }
    });
}
