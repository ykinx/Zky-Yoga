export type UserRole = 'admin' | 'tutor' | 'member';

export type DayOfWeek = 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat';
export type SessionType = 'pagi' | 'sore';

export type MemberStatus = 'active' | 'inactive' | 'expired';

export interface Tutor {
  id: string;
  name: string;
  email: string;
  phone: string;
  specialties?: string[];
  bio: string;
  avatarUrl: string;
  active?: boolean;
}

export interface MembershipHistoryRecord {
  id: string;
  memberId: string;
  memberName: string;
  action: "renewal" | "payment";
  previousValidUntil?: string;
  newValidUntil?: string;
  monthsAdded?: number;
  amount?: number;
  paymentMethod?: "cash" | "transfer" | "other";
  paymentDate?: string;
  notes?: string;
  createdAt: string;
  createdBy: string;
}

export interface PaymentRecord {
  id: string;
  memberId: string;
  memberName: string;
  amount: number;
  paymentMethod: "cash" | "transfer" | "other";
  paymentDate: string;
  notes: string;
  createdAt: string;
  createdBy: string;
}

export interface Member {
  id: string;
  name: string;
  email: string;
  phone: string;
  status: MemberStatus;
  joinDate: string; // YYYY-MM-DD
  membershipValidUntil: string; // YYYY-MM-DD
  regularQuota: number; // Max 10 classes per month
  compensationQuota: number; // accumulated from cancelled classes
  totalAttended: number;
  avatarUrl?: string;
  notes?: string;
  archivedAt?: string;
  archivedBy?: string;
  authWasDisabled?: boolean;
}

export interface StudioHoliday {
  id: string;
  date: string;
  name: string;
  createdAt: string;
  createdBy: string;
}

export interface AuditLogRecord {
  id: string;
  actorId: string;
  actorEmail: string;
  actorRole: UserRole;
  action: string;
  entityType: "member" | "tutor" | "session" | "attendance" | "schedule" | "holiday";
  entityId: string;
  summary: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  level: "info" | "warning";
  createdAt: string;
}

export interface WeeklyScheduleTemplate {
  id: string;
  dayOfWeek: DayOfWeek;
  sessionType: SessionType;
  timeRange: string; // e.g. "07:30 - 09:00"
  className: string; // e.g. "Morning Vinyasa Flow"
  tutorId: string;
  room: string;
  maxCapacity: number;
  level: 'Semua Level' | 'Pemula' | 'Menengah' | 'Lanjutan';
  description: string;
}

export type ClassSessionStatus = 'scheduled' | 'active' | 'completed' | 'cancelled';

export interface DailyClassSession {
  id: string;
  templateId: string;
  date: string; // YYYY-MM-DD
  dayOfWeek: DayOfWeek;
  sessionType: SessionType;
  timeRange: string;
  className: string;
  tutorId: string;
  tutorName: string;
  room: string;
  maxCapacity: number;
  status: ClassSessionStatus;
  qrCodeToken: string;
  qrCodeActive: boolean; // Activated for attendance, deactivated once session ends
  cancelReason?: string;
  cancelledAt?: string;
  cancelledBy?: {
    role: UserRole;
    name: string;
  };
}

export interface AttendanceRecord {
  id: string;
  sessionId: string;
  sessionDate: string;
  sessionType: SessionType;
  className: string;
  tutorName: string;
  memberId: string;
  memberName: string;
  memberEmail: string;
  checkInTime: string; // ISO string
  quotaTypeUsed: 'reguler' | 'kompensasi';
  verifiedBy: 'qr_scanner' | 'manual_admin' | 'manual_tutor';
}

export interface CompensationRecord {
  id: string;
  memberId: string;
  sessionId: string;
  className: string;
  sourceReason: string;
  quotaGranted: number; // usually 1
  grantedDate: string; // YYYY-MM-DD
  validUntil: string; // YYYY-MM-DD (typically 60 days)
  status: 'available' | 'used' | 'expired' | 'adjusted';
  usedAt?: string;
  usedInSessionId?: string;
  adjustedAt?: string;
  adjustmentReason?: string;
}

export interface AutomatedSystemLog {
  id: string;
  timestamp: string;
  category: 
    | 'quota_automation'
    | 'monthly_reset'
    | 'quota_expiry'
    | 'compensation_calc'
    | 'qr_validation'
    | 'duplicate_prevention'
    | 'membership_validation'
    | 'rbac_check';
  title: string;
  detail: string;
  status: 'success' | 'warning' | 'info';
}
