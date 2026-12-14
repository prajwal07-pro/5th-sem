export const ROLES = ['student', 'teacher', 'guard', 'driver'] as const;
export type UserRole = (typeof ROLES)[number];

export const ACCOUNT_STATUSES = ['active', 'pending_approval', 'suspended'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export interface DepartmentDef {
  code: string;
  label: string;
  aliases: string[];
}

export const DEPARTMENTS: DepartmentDef[] = [
  { code: 'CS', label: 'Computer Science', aliases: ['CSE', 'Computer Science', 'Computer Science & Engineering', 'CS'] },
  { code: 'AI', label: 'AI & Machine Learning', aliases: ['AIML', 'AI', 'AI & ML', 'Artificial Intelligence'] },
  { code: 'EC', label: 'Electronics & Communication', aliases: ['ECE', 'EC', 'Electronics', 'Electronics & Communication'] },
  { code: 'EE', label: 'Electrical & Electronics', aliases: ['EEE', 'EE', 'Electrical'] },
  { code: 'ME', label: 'Mechanical Engineering', aliases: ['ME', 'MECH', 'Mechanical'] },
  { code: 'CE', label: 'Civil Engineering', aliases: ['CE', 'CIVIL', 'Civil'] },
];

export const SEMESTERS = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;
export type SemesterValue = (typeof SEMESTERS)[number];

export const DAYS_OF_WEEK = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;
export type DayOfWeek = (typeof DAYS_OF_WEEK)[number];

export const COLLECTIONS = {
  USERS: 'users',
  BIOMETRICS: 'biometrics',
  TIMETABLES: 'timetables',
  CLASS_SESSIONS: 'class_sessions',
  ATTENDANCE: 'attendance',
  ASSIGNMENTS: 'assignments',
  SUBMISSIONS: 'submissions',
  GATE_PASSES: 'gate_passes',
  BUSES: 'buses',
  CAREER_HUB: 'career_hub',
  ANNOUNCEMENTS: 'announcements',
  COMPLAINTS: 'complaints',
} as const;
