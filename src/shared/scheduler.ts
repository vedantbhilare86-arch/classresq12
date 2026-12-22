import {
  SLOT_META,
  TIME_SLOTS,
  type AnnouncementItem,
  type FacultyRecord,
  type LectureRecord,
  type ParsedDisruption,
  type ProposedChange,
  type RescheduleProposal,
  type ResourceType,
  type RoomRecord,
  type TimeSlot,
  type ValidationIssue,
} from './types.ts';

export function normalizeHour(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const n = typeof value === 'number' ? value : Number.parseInt(String(value), 10);
  if (Number.isNaN(n)) return null;
  // College morning/midday window is 10 AM (10) through 1 PM (13)
  if (n === 1) return 13;
  if (n >= 10 && n <= 13) return n;
  if (n >= 13 && n <= 18) return 13;
  if (n < 10 && n >= 7) return 10;
  return null;
}

export function formatHour(hour: number): string {
  if (hour === 12) return '12:00 PM';
  if (hour === 13 || hour === 1) return '1:00 PM';
  if (hour > 12) return `${hour - 12}:00 PM`;
  return `${hour}:00 AM`;
}

export function formatShortHour(hour: number): string {
  if (hour === 12) return '12 PM';
  if (hour === 13 || hour === 1) return '1 PM';
  if (hour > 12) return `${hour - 12} PM`;
  return `${hour} AM`;
}

export function getAffectedSlots(startHour: number, endHour: number): TimeSlot[] {
  const s = normalizeHour(startHour) ?? 10;
  let e = normalizeHour(endHour) ?? 13;
  if (e <= s) {
    e = Math.min(13, s + 1);
  }
  return TIME_SLOTS.filter((slot) => {
    const meta = SLOT_META[slot];
    return meta.start < e && meta.end > s;
  });
}

function canonicalFacultyName(raw: string, facultyList: FacultyRecord[]): string | null {
  const cleaned = raw
    .toLowerCase()
    .replace(/\b(prof|professor|dr|mr|mrs|ms|sir|madam|ma'am|maam)\b\.?/gi, '')
    .trim();
  if (!cleaned) return null;
  const match = facultyList.find(
    (f) =>
      f.name.toLowerCase() === cleaned ||
      cleaned.includes(f.name.toLowerCase()) ||
      f.name.toLowerCase().includes(cleaned)
  );
  return match ? match.name : null;
}

function canonicalRoomName(raw: string, roomList: RoomRecord[]): RoomRecord | null {
  const cleaned = raw.toLowerCase().trim();
  if (!cleaned) return null;

  // Direct match first
  const exact = roomList.find((r) => r.name.toLowerCase() === cleaned);
  if (exact) return exact;

  // Normalize "room 301" vs "301", "lab2" vs "Lab 2", "laboratory 2" vs "Lab 2"
  const normalizedInput = cleaned
    .replace(/laboratory/g, 'lab')
    .replace(/classroom/g, 'room')
    .replace(/\s+/g, '');

  const match = roomList.find((r) => {
    const nr = r.name.toLowerCase().replace(/\s+/g, '');
    if (nr === normalizedInput) return true;
    const strippedInput = normalizedInput.replace(/^room/, '');
    const strippedRoom = nr.replace(/^room/, '');
    if (strippedInput && strippedInput === strippedRoom && r.type === 'classroom') {
      return true;
    }
    return false;
  });
  return match ?? null;
}

export function matchResource(
  rawName: string | null | undefined,
  facultyList: FacultyRecord[],
  roomList: RoomRecord[]
): { name: string; type: ResourceType } | null {
  if (!rawName) return null;
  const fac = canonicalFacultyName(rawName, facultyList);
  if (fac) return { name: fac, type: 'faculty' };
  const room = canonicalRoomName(rawName, roomList);
  if (room) return { name: room.name, type: room.type === 'lab' ? 'lab' : 'room' };
  return null;
}

/**
 * Deterministic local fallback parser for natural-language timetable disruptions.
 * Works completely offline without external AI API calls.
 */
export function parseDisruptionLocally(
  rawMessage: string,
  facultyList: FacultyRecord[],
  roomList: RoomRecord[]
): ParsedDisruption {
  const message = rawMessage.trim();
  const lower = message.toLowerCase();

  // 1. Identify resource
  let resourceName: string | null = null;
  let resourceType: ResourceType | null = null;

  for (const f of facultyList) {
    const regex = new RegExp(`\\b${escapeRegex(f.name)}\\b`, 'i');
    if (regex.test(lower)) {
      resourceName = f.name;
      resourceType = 'faculty';
      break;
    }
  }

  if (!resourceName) {
    // Prefer matching labs before bare room numbers so "Lab 2" is unambiguous
    const sortedRooms = [...roomList].sort((a, b) => b.name.length - a.name.length);
    for (const r of sortedRooms) {
      const escaped = escapeRegex(r.name);
      const regex = new RegExp(`\\b${escaped}\\b`, 'i');
      if (regex.test(lower)) {
        resourceName = r.name;
        resourceType = r.type === 'lab' ? 'lab' : 'room';
        break;
      }
      // Handle "lab2" / "laboratory 2"
      if (r.type === 'lab') {
        const num = r.name.replace(/\D+/g, '');
        if (num && new RegExp(`\\b(?:lab|laboratory)\\s*${num}\\b`, 'i').test(lower)) {
          resourceName = r.name;
          resourceType = 'lab';
          break;
        }
      } else {
        const num = r.name.replace(/\D+/g, '');
        if (num && new RegExp(`\\b(?:room|class(?:room)?)\\s*${num}\\b`, 'i').test(lower)) {
          resourceName = r.name;
          resourceType = 'room';
          break;
        }
      }
    }
  }

  // Check for ambiguous/missing resource
  if (!resourceName || !resourceType) {
    const facNames = facultyList.map((f) => f.name).join(', ');
    const roomNames = roomList.map((r) => r.name).join(', ');
    return {
      needsClarification: true,
      clarificationQuestion: `I couldn't identify which resource is unavailable. Please mention a faculty member (${facNames}) or a room/lab (${roomNames}), along with the affected time window.`,
      resourceName: null,
      resourceType: null,
      startTime: null,
      endTime: null,
      affectedSlots: [],
      reason: message,
      parserSource: 'fallback',
      rawMessage: message,
    };
  }

  // 2. Parse time window
  let startTime = 10;
  let endTime = 13;

  const betweenMatch = lower.match(
    /(?:between|from)\s*(\d{1,2})(?::00)?\s*(?:am|pm)?\s*(?:and|to|-|–)\s*(\d{1,2})(?::00)?\s*(?:am|pm)?/i
  );
  const rangeMatch = lower.match(/\b(10|11|12|1)\s*(?:-|–|to)\s*(11|12|1|13)\b/i);
  const afterMatch = lower.match(
    /(?:after|from|starting(?:\s+at)?|since)\s*(\d{1,2})(?::00)?\s*(?:am|pm)?(?:\s*onwards?)?/i
  );
  const beforeMatch = lower.match(/(?:before|until|till|upto|up\s+to)\s*(\d{1,2})(?::00)?/i);

  if (betweenMatch) {
    startTime = normalizeHour(betweenMatch[1]) ?? 10;
    endTime = normalizeHour(betweenMatch[2]) ?? 13;
  } else if (rangeMatch) {
    startTime = normalizeHour(rangeMatch[1]) ?? 10;
    endTime = normalizeHour(rangeMatch[2]) ?? 13;
  } else if (afterMatch) {
    startTime = normalizeHour(afterMatch[1]) ?? 10;
    endTime = 13;
  } else if (beforeMatch) {
    startTime = 10;
    endTime = normalizeHour(beforeMatch[1]) ?? 13;
  } else if (/\b(?:today|all\s*day|full\s*day|entire\s*day|whole\s*day)\b/i.test(lower)) {
    startTime = 10;
    endTime = 13;
  } else {
    // Check if an explicit single hour was mentioned without preposition
    const isUnqualified = !/\b(unavailable|leave|absent|not working|broken|closed|busy|out)\b/i.test(
      lower
    );
    if (isUnqualified && lower.split(/\s+/).length < 4) {
      return {
        needsClarification: true,
        clarificationQuestion: `For how long is ${resourceName} unavailable? Please specify a time window (for example: "after 11", "between 11 and 12", or "today").`,
        resourceName,
        resourceType,
        startTime: null,
        endTime: null,
        affectedSlots: [],
        reason: message,
        parserSource: 'fallback',
        rawMessage: message,
      };
    }
    startTime = 10;
    endTime = 13;
  }

  if (endTime <= startTime) {
    endTime = Math.min(13, startTime + 1);
  }

  const affectedSlots = getAffectedSlots(startTime, endTime);

  return {
    needsClarification: false,
    resourceName,
    resourceType,
    startTime,
    endTime,
    affectedSlots,
    reason: summarizeDisruptionReason(message, resourceName, resourceType),
    parserSource: 'fallback',
    rawMessage: message,
  };
}

function summarizeDisruptionReason(
  message: string,
  resourceName: string,
  resourceType: ResourceType
): string {
  const lower = message.toLowerCase();
  if (lower.includes('leave')) return `${resourceName} is on leave`;
  if (lower.includes('absent')) return `${resourceName} is absent`;
  if (lower.includes('not working') || lower.includes('computer') || lower.includes('broken')) {
    return `${resourceName} equipment is out of service`;
  }
  if (lower.includes('maintenance') || lower.includes('repair')) {
    return `${resourceName} is under maintenance`;
  }
  if (resourceType === 'faculty') return `${resourceName} is unavailable`;
  return `${resourceName} is unavailable`;
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function subjectsCompatible(facultySubjects: string[], lectureSubject: string): boolean {
  const target = lectureSubject.toLowerCase().trim();
  const baseTarget = target.replace(/\s+lab$/i, '').trim();
  return facultySubjects.some((s) => {
    const sub = s.toLowerCase().trim();
    const baseSub = sub.replace(/\s+lab$/i, '').trim();
    return sub === target || baseSub === baseTarget;
  });
}

function exactSubjectMatch(facultySubjects: string[], lectureSubject: string): boolean {
  const target = lectureSubject.toLowerCase().trim();
  return facultySubjects.some((s) => s.toLowerCase().trim() === target);
}

/**
 * Strict, independent timetable validator.
 * Checks ALL 6 constraints across the entire timetable.
 */
export function validateTimetable(
  lectures: LectureRecord[],
  facultyList: FacultyRecord[],
  roomList: RoomRecord[]
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const facultyMap = new Map(facultyList.map((f) => [f.name.toLowerCase(), f]));
  const roomMap = new Map(roomList.map((r) => [r.name.toLowerCase(), r]));

  for (const slot of TIME_SLOTS) {
    const slotLectures = lectures.filter((l) => l.timeSlot === slot);

    // 1. Faculty double-booking
    const byFaculty = new Map<string, LectureRecord[]>();
    for (const l of slotLectures) {
      const key = l.facultyName.toLowerCase();
      const arr = byFaculty.get(key) ?? [];
      arr.push(l);
      byFaculty.set(key, arr);
    }
    for (const [, list] of byFaculty) {
      if (list.length > 1) {
        issues.push({
          code: 'FACULTY_CLASH',
          timeSlot: slot,
          message: `${list[0].facultyName} is assigned to ${list.length} classes simultaneously (${list.map((x) => `${x.className} ${x.subject}`).join(', ')}) at ${SLOT_META[slot].label}.`,
          lectureIds: list.map((x) => x.id),
        });
      }
    }

    // 2. Class double-booking
    const byClass = new Map<string, LectureRecord[]>();
    for (const l of slotLectures) {
      const key = l.className.toLowerCase();
      const arr = byClass.get(key) ?? [];
      arr.push(l);
      byClass.set(key, arr);
    }
    for (const [, list] of byClass) {
      if (list.length > 1) {
        issues.push({
          code: 'CLASS_CLASH',
          timeSlot: slot,
          message: `${list[0].className} has ${list.length} overlapping lectures (${list.map((x) => x.subject).join(', ')}) at ${SLOT_META[slot].label}.`,
          lectureIds: list.map((x) => x.id),
        });
      }
    }

    // 3. Room double-booking
    const byRoom = new Map<string, LectureRecord[]>();
    for (const l of slotLectures) {
      const key = l.roomName.toLowerCase();
      const arr = byRoom.get(key) ?? [];
      arr.push(l);
      byRoom.set(key, arr);
    }
    for (const [, list] of byRoom) {
      if (list.length > 1) {
        issues.push({
          code: 'ROOM_CLASH',
          timeSlot: slot,
          message: `${list[0].roomName} is double-booked (${list.map((x) => `${x.className} ${x.subject}`).join(', ')}) at ${SLOT_META[slot].label}.`,
          lectureIds: list.map((x) => x.id),
        });
      }
    }

    // 4–6. Per-lecture lab compatibility and availability checks
    for (const l of slotLectures) {
      const fac = facultyMap.get(l.facultyName.toLowerCase());
      const room = roomMap.get(l.roomName.toLowerCase());

      if (l.type === 'lab' && (!room || room.type !== 'lab')) {
        issues.push({
          code: 'LAB_TYPE_MISMATCH',
          timeSlot: slot,
          message: `${l.className} ${l.subject} requires a laboratory, but is assigned to ${l.roomName}.`,
          lectureIds: [l.id],
        });
      }

      if (fac && fac.unavailableSlots.includes(slot)) {
        issues.push({
          code: 'FACULTY_UNAVAILABLE',
          timeSlot: slot,
          message: `${fac.name} is marked unavailable during ${SLOT_META[slot].label}.`,
          lectureIds: [l.id],
        });
      }

      if (room && room.unavailableSlots.includes(slot)) {
        issues.push({
          code: 'ROOM_UNAVAILABLE',
          timeSlot: slot,
          message: `${room.name} is marked unavailable during ${SLOT_META[slot].label}.`,
          lectureIds: [l.id],
        });
      }
    }
  }

  return issues;
}

export function generateStudentAnnouncements(changes: ProposedChange[]): AnnouncementItem[] {
  const byClass = new Map<string, ProposedChange[]>();
  for (const c of changes) {
    if (!c.resolved) continue;
    const arr = byClass.get(c.className) ?? [];
    arr.push(c);
    byClass.set(c.className, arr);
  }

  const announcements: AnnouncementItem[] = [];
  for (const [className, items] of byClass) {
    if (items.length === 1) {
      const c = items[0];
      const slotNotice = SLOT_META[c.timeSlot].noticeLabel;
      const roomDisplay = c.newRoom.toLowerCase().includes('lab') ||
        c.newRoom.toLowerCase().includes('room')
        ? c.newRoom
        : `Room ${c.newRoom}`;
      const sessionWord = c.type === 'lab' ? 'session' : 'lecture';
      const facultyDisplay = c.newFaculty.endsWith('Sir') || c.newFaculty.endsWith('Madam')
        ? c.newFaculty
        : `${c.newFaculty} Sir`;

      announcements.push({
        className,
        message: `Attention ${className} Students!\n\nYour ${c.subject} ${sessionWord} from ${slotNotice} will now be conducted by ${facultyDisplay} in ${roomDisplay}.\n\nPlease take note of the updated schedule.`,
      });
    } else {
      const lines = items.map((c) => {
        const slotNotice = SLOT_META[c.timeSlot].noticeLabel;
        const roomDisplay = c.newRoom.toLowerCase().includes('lab') ||
          c.newRoom.toLowerCase().includes('room')
          ? c.newRoom
          : `Room ${c.newRoom}`;
        const sessionWord = c.type === 'lab' ? 'session' : 'lecture';
        return `- ${c.subject} ${sessionWord} (${slotNotice}): Conducted by ${c.newFaculty} Sir in ${roomDisplay}.`;
      });

      announcements.push({
        className,
        message: `Attention ${className} Students!\n\nPlease note the following updates to today's schedule:\n${lines.join('\n')}\n\nPlease plan accordingly.`,
      });
    }
  }

  return announcements;
}

/**
 * Deterministic Smart Rescheduling Engine.
 * Operates completely independently of the AI parser.
 * Uses the latest persisted timetable and existing unavailability records.
 */
export function generateRescheduleProposal(
  parsed: ParsedDisruption,
  currentLectures: LectureRecord[],
  facultyList: FacultyRecord[],
  roomList: RoomRecord[]
): RescheduleProposal {
  if (parsed.needsClarification || !parsed.resourceName || !parsed.resourceType) {
    return {
      status: 'needs_clarification',
      disruptionMessage: parsed.rawMessage,
      parsed,
      affectedLectures: [],
      changes: [],
      announcements: [],
      validationIssues: [],
      summary: parsed.clarificationQuestion ?? 'Please clarify the disruption details.',
    };
  }

  const affectedSlots = parsed.affectedSlots.length > 0
    ? parsed.affectedSlots
    : getAffectedSlots(parsed.startTime ?? 10, parsed.endTime ?? 13);

  // Clone faculty & rooms with the new disruption applied (preserving all prior unavailabilities)
  const projectedFaculty: FacultyRecord[] = facultyList.map((f) => {
    if (
      parsed.resourceType === 'faculty' &&
      f.name.toLowerCase() === parsed.resourceName!.toLowerCase()
    ) {
      const merged = Array.from(new Set([...f.unavailableSlots, ...affectedSlots]));
      return {
        ...f,
        unavailableSlots: merged,
        unavailabilityReason: parsed.reason,
      };
    }
    return { ...f, unavailableSlots: [...f.unavailableSlots] };
  });

  const projectedRooms: RoomRecord[] = roomList.map((r) => {
    if (
      (parsed.resourceType === 'room' || parsed.resourceType === 'lab') &&
      r.name.toLowerCase() === parsed.resourceName!.toLowerCase()
    ) {
      const merged = Array.from(new Set([...r.unavailableSlots, ...affectedSlots]));
      return {
        ...r,
        unavailableSlots: merged,
        unavailabilityReason: parsed.reason,
      };
    }
    return { ...r, unavailableSlots: [...r.unavailableSlots] };
  });

  // Identify affected lectures in the latest timetable
  const affectedLectures = currentLectures.filter((l) => {
    if (!affectedSlots.includes(l.timeSlot)) return false;
    if (parsed.resourceType === 'faculty') {
      return l.facultyName.toLowerCase() === parsed.resourceName!.toLowerCase();
    }
    return l.roomName.toLowerCase() === parsed.resourceName!.toLowerCase();
  });

  const windowLabel = `${formatShortHour(parsed.startTime ?? 10)} to ${formatShortHour(
    parsed.endTime ?? 13
  )}`;

  // No lectures impacted right now — still note unavailability cleanly
  if (affectedLectures.length === 0) {
    return {
      status: 'no_impact',
      disruptionMessage: parsed.rawMessage,
      parsed,
      affectedLectures: [],
      changes: [],
      announcements: [],
      validationIssues: validateTimetable(currentLectures, projectedFaculty, projectedRooms),
      summary: `No scheduled lectures use ${parsed.resourceName} between ${windowLabel}. ${parsed.resourceName} will be marked unavailable for this window so future assignments avoid it.`,
    };
  }

  // Work on a mutable copy of the complete timetable to ensure sequential assignments don't clash
  const workingLectures: LectureRecord[] = currentLectures.map((l) => ({ ...l }));
  const changes: ProposedChange[] = [];
  const unresolvedReasons: string[] = [];

  for (const original of affectedLectures) {
    const slot = original.timeSlot;
    const slotLabel = SLOT_META[slot].label;
    const targetIdx = workingLectures.findIndex((l) => l.id === original.id);
    if (targetIdx === -1) continue;

    let selectedFaculty = original.facultyName;
    let selectedRoom = original.roomName;
    const reasonParts: string[] = [];
    let resolved = true;
    let conflictExplanation: string | undefined;

    // 1. Check if faculty must be replaced
    if (parsed.resourceType === 'faculty') {
      const busyFaculty = new Set(
        workingLectures
          .filter((l) => l.timeSlot === slot && l.id !== original.id)
          .map((l) => l.facultyName.toLowerCase())
      );

      const loadCount = (name: string) =>
        workingLectures.filter((l) => l.facultyName.toLowerCase() === name.toLowerCase()).length;

      const eligibleFaculty = projectedFaculty
        .filter((f) => f.name.toLowerCase() !== original.facultyName.toLowerCase())
        .filter((f) => f.availableSlots.includes(slot))
        .filter((f) => !f.unavailableSlots.includes(slot))
        .filter((f) => !busyFaculty.has(f.name.toLowerCase()))
        .filter((f) => subjectsCompatible(f.subjects, original.subject))
        .sort((a, b) => {
          const exactA = exactSubjectMatch(a.subjects, original.subject) ? 0 : 1;
          const exactB = exactSubjectMatch(b.subjects, original.subject) ? 0 : 1;
          if (exactA !== exactB) return exactA - exactB;
          const loadDiff = loadCount(a.name) - loadCount(b.name);
          if (loadDiff !== 0) return loadDiff;
          return a.name.localeCompare(b.name);
        });

      if (eligibleFaculty.length === 0) {
        resolved = false;
        // Build a clear explanation of WHY no faculty is available
        const details: string[] = [];
        for (const f of projectedFaculty) {
          if (f.name.toLowerCase() === original.facultyName.toLowerCase()) {
            details.push(`${f.name} is unavailable (${parsed.reason})`);
          } else if (f.unavailableSlots.includes(slot)) {
            details.push(`${f.name} is already marked unavailable during ${slotLabel}`);
          } else if (!f.availableSlots.includes(slot)) {
            details.push(`${f.name} is not scheduled as available during ${slotLabel}`);
          } else if (busyFaculty.has(f.name.toLowerCase())) {
            const busyWith = workingLectures.find(
              (l) => l.timeSlot === slot && l.id !== original.id && l.facultyName.toLowerCase() === f.name.toLowerCase()
            );
            details.push(
              `${f.name} is already teaching ${busyWith?.className} ${busyWith?.subject} at ${slotLabel}`
            );
          } else if (!subjectsCompatible(f.subjects, original.subject)) {
            details.push(
              `${f.name} does not teach ${original.subject} (assigned subjects: ${f.subjects.join(', ')})`
            );
          }
        }
        conflictExplanation = `No eligible replacement faculty is available for ${original.className} ${original.subject} (${slotLabel}). ${details.join('; ')}.`;
        unresolvedReasons.push(conflictExplanation);
      } else {
        const chosen = eligibleFaculty[0];
        selectedFaculty = chosen.name;
        reasonParts.push(
          `${chosen.name} is available during ${slotLabel}, teaches ${original.subject}, and has no schedule clash.`
        );
      }
    }

    // 2. Check if room must be replaced
    if (parsed.resourceType === 'room' || parsed.resourceType === 'lab') {
      const occupiedRooms = new Set(
        workingLectures
          .filter((l) => l.timeSlot === slot && l.id !== original.id)
          .map((l) => l.roomName.toLowerCase())
      );

      const requiredType = original.type === 'lab' ? 'lab' : 'classroom';
      const roomUseCount = (name: string) =>
        workingLectures.filter((l) => l.roomName.toLowerCase() === name.toLowerCase()).length;

      const eligibleRooms = projectedRooms
        .filter((r) => r.name.toLowerCase() !== original.roomName.toLowerCase())
        .filter((r) => r.type === requiredType)
        .filter((r) => r.availableSlots.includes(slot))
        .filter((r) => !r.unavailableSlots.includes(slot))
        .filter((r) => !occupiedRooms.has(r.name.toLowerCase()))
        .sort((a, b) => {
          const diff = roomUseCount(a.name) - roomUseCount(b.name);
          if (diff !== 0) return diff;
          return a.name.localeCompare(b.name);
        });

      if (eligibleRooms.length === 0) {
        resolved = false;
        const details: string[] = [];
        const otherSameType = projectedRooms.filter(
          (r) => r.type === requiredType && r.name.toLowerCase() !== original.roomName.toLowerCase()
        );
        if (otherSameType.length === 0) {
          details.push(`No other ${requiredType === 'lab' ? 'laboratory' : 'classroom'} exists in the campus inventory`);
        } else {
          for (const r of otherSameType) {
            if (r.unavailableSlots.includes(slot)) {
              details.push(`${r.name} is marked unavailable during ${slotLabel}`);
            } else if (!r.availableSlots.includes(slot)) {
              const openAt = r.availableSlots.map((s) => SLOT_META[s].label).join(', ');
              details.push(`${r.name} is only available during ${openAt}`);
            } else if (occupiedRooms.has(r.name.toLowerCase())) {
              const host = workingLectures.find(
                (l) => l.timeSlot === slot && l.id !== original.id && l.roomName.toLowerCase() === r.name.toLowerCase()
              );
              details.push(`${r.name} is occupied by ${host?.className} ${host?.subject} at ${slotLabel}`);
            }
          }
        }
        if (original.type === 'lab') {
          details.push('regular classrooms cannot host laboratory sessions');
        }
        conflictExplanation = `No compatible ${requiredType === 'lab' ? 'laboratory' : 'classroom'} is available for ${original.className} ${original.subject} at ${slotLabel}. ${details.join('; ')}.`;
        unresolvedReasons.push(conflictExplanation);
      } else {
        const chosen = eligibleRooms[0];
        selectedRoom = chosen.name;
        reasonParts.push(
          `${chosen.name} is a compatible ${chosen.type === 'lab' ? 'laboratory' : 'classroom'} that is free during ${slotLabel}.`
        );
      }
    }

    // Apply candidate change to working timetable so subsequent affected lectures respect it
    if (resolved) {
      workingLectures[targetIdx] = {
        ...workingLectures[targetIdx],
        facultyName: selectedFaculty,
        roomName: selectedRoom,
        isModified: true,
      };
      if (parsed.resourceType === 'faculty') {
        reasonParts.push(`${original.roomName} remains available with no room clash.`);
      } else {
        reasonParts.push(`${original.facultyName} remains available to conduct the session.`);
      }
    }

    changes.push({
      lectureId: original.id,
      timeSlot: original.timeSlot,
      className: original.className,
      subject: original.subject,
      type: original.type,
      originalFaculty: original.facultyName,
      newFaculty: selectedFaculty,
      originalRoom: original.roomName,
      newRoom: selectedRoom,
      reason: resolved ? reasonParts.join(' ') : conflictExplanation ?? 'No valid replacement found.',
      resolved,
      conflictExplanation,
    });
  }

  // Final full-timetable clash validation
  const validationIssues = validateTimetable(workingLectures, projectedFaculty, projectedRooms);
  const allResolved = changes.every((c) => c.resolved);

  if (!allResolved || validationIssues.length > 0) {
    const explanationParts = [
      ...unresolvedReasons,
      ...validationIssues.map((v) => v.message),
    ];
    return {
      status: 'no_solution',
      disruptionMessage: parsed.rawMessage,
      parsed,
      affectedLectures,
      changes,
      announcements: [],
      validationIssues,
      summary: 'NO VALID SOLUTION FOUND',
      noSolutionExplanation:
        Array.from(new Set(explanationParts)).join(' ') ||
        `${parsed.resourceName} is unavailable and no clash-free replacement exists.`,
    };
  }

  const announcements = generateStudentAnnouncements(changes);
  return {
    status: 'solution_found',
    disruptionMessage: parsed.rawMessage,
    parsed,
    affectedLectures,
    changes,
    announcements,
    validationIssues: [],
    summary: `Found valid clash-free replacement for ${changes.length} affected ${
      changes.length === 1 ? 'lecture' : 'lectures'
    }.`,
  };
}
