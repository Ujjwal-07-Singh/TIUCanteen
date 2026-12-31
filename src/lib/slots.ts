export const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function formatSlotLabel(startTime: string, endTime: string): string {
  return `${startTime} – ${endTime}`;
}

export function parseSlotTimes(
  target: string | { startTime: string; endTime: string }
): { startTime: string; endTime: string } | null {
  if (typeof target !== "string") {
    if (
      TIME_24H_REGEX.test(target.startTime) &&
      TIME_24H_REGEX.test(target.endTime)
    ) {
      return target;
    }
    return null;
  }

  const match = target.match(/([01]\d|2[0-3]):([0-5]\d)\s*[–-]\s*([01]\d|2[0-3]):([0-5]\d)/);
  if (!match) return null;
  return {
    startTime: `${match[1]}:${match[2]}`,
    endTime: `${match[3]}:${match[4]}`,
  };
}

export function formatCountdownDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
  }
  if (mins > 0) {
    return `${mins}m ${String(secs).padStart(2, "0")}s`;
  }
  return `${secs}s`;
}

export interface SlotCountdown {
  state: "upcoming" | "active" | "ended";
  secondsRemaining: number;
  label: string;
}

function atLocalTime(base: Date, hhmm: string, addDays = 0): Date {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate() + addDays,
    h,
    m,
    0,
    0
  );
}

/**
 * Compute remaining time until a daily college break slot starts or closes.
 */
export function computeSlotCountdown(
  target: string | { startTime: string; endTime: string },
  now: Date = new Date()
): SlotCountdown | null {
  const times = parseSlotTimes(target);
  if (!times) return null;

  const start = atLocalTime(now, times.startTime);
  const end = atLocalTime(now, times.endTime);
  if (end.getTime() <= start.getTime()) return null;

  if (now.getTime() < start.getTime()) {
    const secs = Math.max(1, Math.ceil((start.getTime() - now.getTime()) / 1000));
    return {
      state: "upcoming",
      secondsRemaining: secs,
      label: `Starts in ${formatCountdownDuration(secs)}`,
    };
  }

  if (now.getTime() < end.getTime()) {
    const secs = Math.max(1, Math.ceil((end.getTime() - now.getTime()) / 1000));
    return {
      state: "active",
      secondsRemaining: secs,
      label: `Open now · ${formatCountdownDuration(secs)} left`,
    };
  }

  const tomorrowStart = atLocalTime(now, times.startTime, 1);
  const secs = Math.max(
    1,
    Math.ceil((tomorrowStart.getTime() - now.getTime()) / 1000)
  );
  return {
    state: "ended",
    secondsRemaining: secs,
    label: `Ended today · next in ${formatCountdownDuration(secs)}`,
  };
}
