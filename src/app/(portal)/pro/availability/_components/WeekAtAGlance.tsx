"use client";

import { Building, CalendarCheck, ChevronLeft, ChevronRight, Clock, Coffee } from "lucide-react";

import { cn } from "@/lib/utils";
import { WEEKDAY_SHORT, dbWeekday, formatTime12, type DayPlan, type TimeRange } from "@/shared/availability/schedule";

export type GlanceDay = {
  date: string;
  /** The real plan for this date (date change / leave already applied over weekly hours). */
  plan: DayPlan;
  appointments: number;
  /** Booked appointments that don't fit this date's plan. */
  clashes: number;
  unsaved: boolean;
  isToday: boolean;
  isPast: boolean;
};

type Status = { label: string; className: string };

function statusFor(plan: DayPlan): Status {
  if (!plan.available) {
    return plan.reason === "leave"
      ? { label: "Leave", className: "bg-red-50 text-red-600 ring-red-200" }
      : { label: "Day off", className: "bg-neutral-100 text-neutral-500 ring-neutral-200" };
  }
  return plan.source === "date"
    ? { label: "Changed for this date", className: "bg-blue-50 text-[#254EDb] ring-[#254EDb]/25" }
    : { label: "Weekly hours", className: "bg-emerald-50 text-emerald-700 ring-emerald-200" };
}

/** "9:00 AM" → "9 AM", keeps "9:30 AM" — short enough for a small card. */
const shortTime = (t: string) => formatTime12(t).replace(":00 ", " ");
const range = (r: TimeRange) => `${shortTime(r.start)} – ${shortTime(r.end)}`;

function dayNumber(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function weekLabel(start: string, end: string): string {
  const s = new Date(`${start}T00:00:00`);
  const e = new Date(`${end}T00:00:00`);
  const sameMonth = s.getMonth() === e.getMonth();
  const left = s.toLocaleDateString("en-IN", sameMonth ? { day: "numeric" } : { day: "numeric", month: "short" });
  const right = e.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  return `${left} – ${right}`;
}

function Line({ icon, children, muted }: { icon: React.ReactNode; children: React.ReactNode; muted?: boolean }) {
  return (
    <div className={cn("flex items-start gap-1.5 text-[11px] leading-snug", muted ? "text-neutral-400" : "text-neutral-700")}>
      <span className="mt-[1px] shrink-0 text-neutral-400">{icon}</span>
      <span className="min-w-0 [&>span]:whitespace-nowrap">{children}</span>
    </div>
  );
}

export function WeekAtAGlance({
  days,
  isCurrentWeek,
  loading,
  onPrev,
  onNext,
  onThisWeek,
  onSelect,
  className,
}: {
  days: GlanceDay[];
  isCurrentWeek: boolean;
  loading?: boolean;
  onPrev: () => void;
  onNext: () => void;
  onThisWeek: () => void;
  onSelect: (date: string) => void;
  className?: string;
}) {
  const start = days[0]?.date;
  const end = days[days.length - 1]?.date;

  return (
    <section
      aria-label="This week at a glance"
      className={cn("rounded-xl border border-neutral-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:p-5", className)}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-neutral-900">This week at a glance</h2>
          {start && end && <p className="mt-0.5 text-xs text-neutral-500">{weekLabel(start, end)}</p>}
        </div>
        <div className="flex items-center gap-2">
          {!isCurrentWeek && (
            <button
              type="button"
              onClick={onThisWeek}
              className="h-8 rounded-lg border border-neutral-200 px-3 text-xs font-semibold text-neutral-700 transition-colors hover:bg-neutral-50"
            >
              This week
            </button>
          )}
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous week"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 text-neutral-600 transition-colors hover:bg-neutral-50"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Next week"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 text-neutral-600 transition-colors hover:bg-neutral-50"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className={cn("grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7", loading && "opacity-60")}>
        {days.map((day) => {
          const status = statusFor(day.plan);
          const plan = day.plan;
          return (
            <button
              key={day.date}
              type="button"
              disabled={day.isPast}
              onClick={() => onSelect(day.date)}
              title={day.isPast ? "Past date" : "Open this date in Specific dates & leave"}
              className={cn(
                "relative flex min-w-0 flex-col rounded-lg border p-3 text-left transition-colors",
                day.isToday ? "border-[#254EDb] ring-2 ring-[#254EDb]/20" : "border-neutral-200",
                day.isPast ? "cursor-not-allowed bg-neutral-50/60 opacity-60" : "hover:border-[#254EDb]/50 hover:bg-[#254EDb]/[0.02]",
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-500">
                  {WEEKDAY_SHORT[dbWeekday(day.date)]}
                  {day.unsaved && <span className="h-2 w-2 rounded-full bg-amber-500" title="Unsaved change" aria-label="Unsaved change" />}
                </span>
                {day.isToday && (
                  <span className="rounded bg-[#254EDb] px-1.5 py-px text-[9px] font-bold uppercase tracking-wide text-white">Today</span>
                )}
              </div>
              <span className="mt-0.5 text-sm font-semibold text-neutral-900">{dayNumber(day.date)}</span>

              <span className={cn("mt-2 inline-flex w-fit max-w-full rounded-md px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset", status.className)}>
                {status.label}
              </span>

              <div className="mb-3 mt-2.5 space-y-1.5">
                {plan.available ? (
                  <>
                    <Line icon={<Clock size={11} />}>
                      <span className="whitespace-nowrap font-semibold text-neutral-900">{range(plan)}</span>
                    </Line>
                    <Line icon={<Coffee size={11} />} muted={plan.breaks.length === 0}>
                      {plan.breaks.length === 0 ? "No breaks" : plan.breaks.map((b) => <span key={`${b.start}-${b.end}`} className="block">{range(b)}</span>)}
                    </Line>
                    <Line icon={<Building size={11} />} muted={plan.opTimings.length === 0}>
                      {plan.opTimings.length === 0 ? "No OP" : plan.opTimings.map((b) => <span key={`${b.start}-${b.end}`} className="block">OP {range(b)}</span>)}
                    </Line>
                  </>
                ) : (
                  <Line icon={<Clock size={11} />} muted>
                    Not available
                  </Line>
                )}
              </div>

              <div
                className={cn(
                  "mt-auto flex items-center gap-1.5 border-t border-neutral-100 pt-2 text-[11px] font-semibold",
                  day.clashes > 0 ? "text-red-600" : day.appointments > 0 ? "text-emerald-700" : "text-neutral-400",
                )}
              >
                <CalendarCheck size={12} className="shrink-0" />
                <span>
                  {day.appointments === 0 ? "No appointments" : `${day.appointments} appointment${day.appointments === 1 ? "" : "s"}`}
                  {day.clashes > 0 && ` · ${day.clashes} clash${day.clashes === 1 ? "" : "es"}`}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
