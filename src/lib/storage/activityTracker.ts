/**
 * Writing activity log: how many words were added on each day, kept in this
 * browser and shown on the Writing insights page.
 */

const ACTIVITY_KEY = "quill_activity_log_v1";
/** Set once the sample days that older versions added have been removed. */
const SAMPLES_REMOVED_KEY = "quill_activity_samples_removed";

export interface DayActivity {
  /** YYYY-MM-DD, in local time. */
  date: string;
  wordsWritten: number;
}

type ActivityLog = Record<string, DayActivity>;

function dateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * Versions up to 1.8 filled an empty log with ten invented days. They follow a
 * fixed formula that counts back from the first day of use, so they can be
 * recognised exactly and removed without touching real entries.
 */
export function removeSampleDays(log: ActivityLog): ActivityLog {
  const first = Object.keys(log).sort()[0];
  if (!first) return log;
  const [year, month, day] = first.split("-").map(Number);
  const result = { ...log };
  for (let daysAgo = 27; daysAgo > 0; daysAgo -= 3) {
    const key = dateKey(new Date(year, month - 1, day + 27 - daysAgo));
    if (log[key]?.wordsWritten !== 120 + ((daysAgo * 37) % 380)) return log;
    delete result[key];
  }
  // The first day itself started at 120 and may hold real words on top of that.
  const start = dateKey(new Date(year, month - 1, day + 27));
  if (log[start]?.wordsWritten === 120) delete result[start];
  return result;
}

function read(): ActivityLog {
  if (typeof window === "undefined") return {};
  try {
    const log = JSON.parse(localStorage.getItem(ACTIVITY_KEY) || "{}") || {};
    if (localStorage.getItem(SAMPLES_REMOVED_KEY)) return log;
    const cleaned = removeSampleDays(log);
    localStorage.setItem(ACTIVITY_KEY, JSON.stringify(cleaned));
    localStorage.setItem(SAMPLES_REMOVED_KEY, "true");
    return cleaned;
  } catch {
    return {};
  }
}

export const activityTracker = {
  /** Add words to today's total. Removing text never lowers it. */
  logWords(added: number): void {
    if (typeof window === "undefined" || added <= 0) return;
    const today = dateKey(new Date());
    const log = read();
    log[today] = {
      date: today,
      wordsWritten: (log[today]?.wordsWritten || 0) + added,
    };
    try {
      localStorage.setItem(ACTIVITY_KEY, JSON.stringify(log));
    } catch (error) {
      console.error("Failed to save writing activity", error);
    }
  },

  /** One entry per day, oldest first, ending today. */
  getDays(count: number): DayActivity[] {
    const log = read();
    const today = new Date();
    return Array.from({ length: count }, (_, i) => {
      const date = dateKey(
        new Date(today.getFullYear(), today.getMonth(), today.getDate() - (count - 1 - i))
      );
      return log[date] || { date, wordsWritten: 0 };
    });
  },
};
