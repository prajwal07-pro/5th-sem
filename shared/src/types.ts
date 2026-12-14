import type { AccountStatus, UserRole } from './constants';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  studentId?: string;
  employeeId?: string;
  department: string;
  semester?: string;
  profilePhoto?: string;
  hasBiometric?: boolean;
  accountStatus: AccountStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BiometricRecord {
  uid: string;
  faceDescriptor: number[];
  modelVersion: string;
  consentGiven: boolean;
  updatedAt?: unknown;
}

export interface TimetableSlot {
  slotId: string;
  subject: string;
  teacherUid: string;
  teacherName: string;
  room: string;
  startTime: string;
  endTime: string;
}

export interface TimetableDoc {
  id?: string;
  department: string;
  semester: string;
  section?: string;
  day: string;
  slots: TimetableSlot[];
  updatedBy: string;
  updatedAt?: unknown;
}

export type ClassSessionStatus = 'ON' | 'OFF' | 'SUBSTITUTE';

export interface ClassSessionDoc {
  sessionId: string;
  date: string; // YYYY-MM-DD
  slotId: string;
  department: string;
  semester: string;
  subject: string;
  teacherUid: string;
  teacherName: string;
  room: string;
  startTime: string;
  endTime: string;
  status: ClassSessionStatus;
  substituteTeacherUid?: string;
  substituteTeacherName?: string;
  updatedAt?: unknown;
}

export interface AttendanceRecord {
  id?: string;
  studentUid: string;
  studentId?: string;
  studentName: string;
  teacherUid: string;
  sessionId: string;
  subjectId: string;
  subjectName: string;
  department: string;
  semester: string;
  date: string; // YYYY-MM-DD
  status: 'present' | 'absent';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AssignmentDoc {
  id?: string;
  title: string;
  description: string;
  subject: string;
  department: string;
  semester: string;
  teacherUid: string;
  teacherName: string;
  dueDate: unknown;
  attachments?: string[];
  status?: 'active' | 'archived';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SubmissionDoc {
  id?: string;
  assignmentId: string;
  studentUid: string;
  studentName: string;
  status: 'submitted' | 'completed';
  fileUrl?: string;
  feedback?: string;
  submittedAt?: unknown;
  updatedAt?: unknown;
}

export type GatePassStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'COMPLETED';

export interface GatePassDoc {
  id?: string;
  studentUid: string;
  studentName: string;
  studentId?: string;
  department: string;
  semester?: string;
  reason: string;
  outTime: unknown;
  expectedReturn: unknown;
  status: GatePassStatus;
  approvedByUid?: string;
  approvedByName?: string;
  approvedAt?: unknown;
  guardUid?: string;
  guardName?: string;
  actualExitTime?: unknown;
  actualReturnTime?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type BusStatus = 'MOVING' | 'STOPPED';

export interface BusDoc {
  id?: string;
  busId: string;
  busNumber: string;
  route: string;
  assignedDriverUid?: string;
  driverName?: string;
  activeTripId?: string | null;
  currentLocation: { lat: number; lng: number } | null;
  speed?: number | null;
  status: BusStatus;
  eta?: string | null;
  lastLocationUpdate?: unknown;
}

export interface CareerEventDoc {
  id?: string;
  title: string;
  type: 'hackathon' | 'workshop' | 'techfest' | 'placement' | 'mentorship';
  content: string;
  date?: unknown;
  venue?: string;
  eligibility?: string;
  links: string[];
  imageUrl?: string;
  postedByUid: string;
  postedByName: string;
  createdAt?: unknown;
}

export interface AnnouncementDoc {
  id?: string;
  title: string;
  content: string;
  priority: 'normal' | 'high' | 'urgent';
  targetAudience: string;
  authorUid: string;
  authorName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ComplaintDoc {
  id?: string;
  studentUid?: string | null;
  studentName?: string | null;
  department?: string;
  semester?: string;
  category: 'infrastructure' | 'academic' | 'ragging' | 'other';
  title?: string;
  description: string;
  isAnonymous: boolean;
  status: 'submitted' | 'in-review' | 'resolved';
  resolvedByUid?: string;
  resolvedByName?: string;
  resolutionNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
