import { DEPARTMENTS, SEMESTERS } from './constants';

/**
 * Normalize legacy department/branch strings (e.g. "CSE", "Computer Science")
 * into canonical department codes (e.g. "CS").
 */
export function normalizeDepartment(input?: string | null): string {
  if (!input) return 'CS';
  const trimmed = input.trim();
  const upper = trimmed.toUpperCase();
  for (const dept of DEPARTMENTS) {
    if (dept.code === upper) return dept.code;
    if (dept.aliases.some((a) => a.toUpperCase() === upper)) {
      return dept.code;
    }
  }
  return trimmed;
}

export function getDepartmentLabel(code?: string | null): string {
  const normalized = normalizeDepartment(code);
  const found = DEPARTMENTS.find((d) => d.code === normalized);
  return found ? found.label : normalized;
}

/**
 * Normalize semester values such as 6, "6", "Sem 6", "Semester 6" -> "6".
 */
export function normalizeSemester(input?: string | number | null): string {
  if (input === null || input === undefined) return '1';
  const match = String(input).match(/(\d+)/);
  if (match && (SEMESTERS as readonly string[]).includes(match[1])) {
    return match[1];
  }
  return '1';
}

export function formatSemesterLabel(input?: string | number | null): string {
  return `Sem ${normalizeSemester(input)}`;
}

/**
 * Build deterministic timetable document ID: {DEPT}_{SEM}_{DAY}
 */
export function getTimetableDocId(department: string, semester: string | number, day: string): string {
  return `${normalizeDepartment(department)}_${normalizeSemester(semester)}_${day.trim()}`;
}

/**
 * Build legacy timetable document IDs for read compatibility during migration.
 */
export function getLegacyTimetableDocIds(department: string, semester: string | number, day: string): string[] {
  const sem = normalizeSemester(semester);
  const dept = normalizeDepartment(department);
  return [
    `${dept}_${sem}_${day}`,
    `${dept}_Sem ${sem}_${day}`,
  ];
}

/**
 * Get YYYY-MM-DD in local time.
 */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Get weekday name (Monday..Sunday) for a Date.
 */
export function getDayName(date: Date = new Date()): string {
  const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return names[date.getDay()];
}

/**
 * Safely convert Firestore Timestamp / Date / ISO string / number to Date | null.
 */
export function toSafeDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    const d = (value as { toDate: () => Date }).toDate();
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

/**
 * Validate external URL (allows only http/https).
 */
export function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}
