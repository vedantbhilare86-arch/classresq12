export type TimeSlot = '10-11' | '11-12' | '12-1';
export type LectureType = 'lecture' | 'lab';
export type RoomType = 'classroom' | 'lab';
export type ResourceType = 'faculty' | 'room' | 'lab';

export const TIME_SLOTS: TimeSlot[] = ['10-11', '11-12', '12-1'];

export const SLOT_META: Record<
  TimeSlot,
  { start: number; end: number; label: string; shortLabel: string; noticeLabel: string }
> = {
  '10-11': {
    start: 10,
    end: 11,
    label: '10:00 AM – 11:00 AM',
    shortLabel: '10–11',
    noticeLabel: '10 AM to 11 AM',
  },
  '11-12': {
    start: 11,
    end: 12,
    label: '11:00 AM – 12:00 PM',
    shortLabel: '11–12',
    noticeLabel: '11 AM to 12 PM',
  },
  '12-1': {
    start: 12,
    end: 13,
    label: '12:00 PM – 1:00 PM',
    shortLabel: '12–1',
    noticeLabel: '12 PM to 1 PM',
  },
};

export interface FacultyRecord {
  id: number;
  name: string;
  department: string;
  subjects: string[];
  availableSlots: TimeSlot[];
  unavailableSlots: TimeSlot[];
  unavailabilityReason: string | null;
}

export interface RoomRecord {
  id: number;
  name: string;
  type: RoomType;
  capacity: number;
  availableSlots: TimeSlot[];
  unavailableSlots: TimeSlot[];
  unavailabilityReason: string | null;
}

export interface LectureRecord {
  id: number;
  timeSlot: TimeSlot;
  className: string;
  subject: string;
  facultyName: string;
  roomName: string;
  type: LectureType;
  originalFaculty: string | null;
  originalRoom: string | null;
  isModified: boolean;
  modificationNote: string | null;
  updatedAt: string;
}

export interface ParsedDisruption {
  needsClarification: boolean;
  clarificationQuestion?: string;
  resourceName: string | null;
  resourceType: ResourceType | null;
  startTime: number | null; // 10, 11, 12, 13
  endTime: number | null;   // 10, 11, 12, 13
  affectedSlots: TimeSlot[];
  reason: string;
  parserSource: 'gemini' | 'fallback';
  rawMessage: string;
}

export interface ValidationIssue {
  code:
    | 'FACULTY_CLASH'
    | 'CLASS_CLASH'
    | 'ROOM_CLASH'
    | 'LAB_TYPE_MISMATCH'
    | 'FACULTY_UNAVAILABLE'
    | 'ROOM_UNAVAILABLE';
  timeSlot: TimeSlot;
  message: string;
  lectureIds: number[];
}

export interface ProposedChange {
  lectureId: number;
  timeSlot: TimeSlot;
  className: string;
  subject: string;
  type: LectureType;
  originalFaculty: string;
  newFaculty: string;
  originalRoom: string;
  newRoom: string;
  reason: string;
  resolved: boolean;
  conflictExplanation?: string;
}

export interface AnnouncementItem {
  className: string;
  message: string;
}

export interface RescheduleProposal {
  proposalId?: number;
  status: 'solution_found' | 'no_solution' | 'no_impact' | 'needs_clarification';
  disruptionMessage: string;
  parsed: ParsedDisruption;
  affectedLectures: LectureRecord[];
  changes: ProposedChange[];
  announcements: AnnouncementItem[];
  validationIssues: ValidationIssue[];
  summary: string;
  noSolutionExplanation?: string;
}

export interface HistoryRecord {
  id: number;
  disruptionMessage: string;
  resourceName: string;
  resourceType: ResourceType;
  startTime: number;
  endTime: number;
  changes: ProposedChange[];
  announcements: AnnouncementItem[];
  status: 'applied' | 'no_solution' | 'no_impact';
  summary: string;
  parserSource: 'gemini' | 'fallback';
  createdAt: string;
}

export interface DashboardStats {
  totalLectures: number;
  modifiedLectures: number;
  availableFaculty: number;
  totalFaculty: number;
  availableRooms: number;
  availableClassrooms: number;
  availableLabs: number;
  totalRooms: number;
  totalChanges: number;
}

export interface WorkspaceUser {
  uid: string;
  email: string;
  displayName: string;
  department: string;
  institution: string;
}

export interface WorkspaceState {
  user: WorkspaceUser;
  lectures: LectureRecord[];
  faculty: FacultyRecord[];
  rooms: RoomRecord[];
  history: HistoryRecord[];
  stats: DashboardStats;
  validationIssues: ValidationIssue[];
  pendingProposals: RescheduleProposal[];
}
