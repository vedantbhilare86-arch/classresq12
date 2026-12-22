import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  changeHistory,
  faculty,
  lectures,
  pendingProposals,
  rooms,
  users,
} from '../db/schema.ts';
import {
  generateRescheduleProposal,
  validateTimetable,
} from '../shared/scheduler.ts';
import {
  INITIAL_FACULTY,
  INITIAL_LECTURES,
  INITIAL_ROOMS,
} from '../shared/seedData.ts';
import {
  SLOT_META,
  TIME_SLOTS,
  type AnnouncementItem,
  type DashboardStats,
  type FacultyRecord,
  type HistoryRecord,
  type LectureRecord,
  type LectureType,
  type ParsedDisruption,
  type ProposedChange,
  type RescheduleProposal,
  type ResourceType,
  type RoomRecord,
  type RoomType,
  type TimeSlot,
  type WorkspaceState,
} from '../shared/types.ts';

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string
) {
  try {
    const cleanName = displayName?.trim() || email.split('@')[0] || 'Administrator';
    const [row] = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: cleanName,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();
    return row;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Unable to load administrator account.', { cause: error });
  }
}

export async function ensureUserSeeded(userId: number): Promise<void> {
  try {
    const existingLectures = await db
      .select({ id: lectures.id })
      .from(lectures)
      .where(eq(lectures.userId, userId))
      .limit(1);

    if (existingLectures.length > 0) return;

    const existingFaculty = await db
      .select({ id: faculty.id })
      .from(faculty)
      .where(eq(faculty.userId, userId))
      .limit(1);

    await db.transaction(async (tx) => {
      if (existingFaculty.length === 0) {
        await tx.insert(faculty).values(
          INITIAL_FACULTY.map((f) => ({
            userId,
            name: f.name,
            department: f.department,
            subjectsJson: JSON.stringify(f.subjects),
            availableSlotsJson: JSON.stringify(f.availableSlots),
            unavailableSlotsJson: '[]',
            unavailabilityReason: null,
          }))
        );
      }

      const existingRooms = await tx
        .select({ id: rooms.id })
        .from(rooms)
        .where(eq(rooms.userId, userId))
        .limit(1);

      if (existingRooms.length === 0) {
        await tx.insert(rooms).values(
          INITIAL_ROOMS.map((r) => ({
            userId,
            name: r.name,
            type: r.type,
            capacity: r.capacity,
            availableSlotsJson: JSON.stringify(r.availableSlots),
            unavailableSlotsJson: '[]',
            unavailabilityReason: null,
          }))
        );
      }

      await tx.insert(lectures).values(
        INITIAL_LECTURES.map((l) => ({
          userId,
          timeSlot: l.timeSlot,
          className: l.className,
          subject: l.subject,
          facultyName: l.facultyName,
          roomName: l.roomName,
          type: l.type,
          originalFaculty: null,
          originalRoom: null,
          isModified: false,
          modificationNote: null,
        }))
      );
    });
  } catch (error) {
    console.error('Database initial seed failed:', error);
    throw new Error('Unable to initialize workspace timetable data.', { cause: error });
  }
}

export async function resetUserWorkspace(userId: number): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(pendingProposals).where(eq(pendingProposals.userId, userId));
      await tx.delete(changeHistory).where(eq(changeHistory.userId, userId));
      await tx.delete(lectures).where(eq(lectures.userId, userId));
      await tx.delete(faculty).where(eq(faculty.userId, userId));
      await tx.delete(rooms).where(eq(rooms.userId, userId));

      await tx.insert(faculty).values(
        INITIAL_FACULTY.map((f) => ({
          userId,
          name: f.name,
          department: f.department,
          subjectsJson: JSON.stringify(f.subjects),
          availableSlotsJson: JSON.stringify(f.availableSlots),
          unavailableSlotsJson: '[]',
          unavailabilityReason: null,
        }))
      );

      await tx.insert(rooms).values(
        INITIAL_ROOMS.map((r) => ({
          userId,
          name: r.name,
          type: r.type,
          capacity: r.capacity,
          availableSlotsJson: JSON.stringify(r.availableSlots),
          unavailableSlotsJson: '[]',
          unavailabilityReason: null,
        }))
      );

      await tx.insert(lectures).values(
        INITIAL_LECTURES.map((l) => ({
          userId,
          timeSlot: l.timeSlot,
          className: l.className,
          subject: l.subject,
          facultyName: l.facultyName,
          roomName: l.roomName,
          type: l.type,
          originalFaculty: null,
          originalRoom: null,
          isModified: false,
          modificationNote: null,
        }))
      );
    });
  } catch (error) {
    console.error('Database reset failed:', error);
    throw new Error('Unable to reset timetable workspace.', { cause: error });
  }
}

function mapFacultyRow(r: typeof faculty.$inferSelect): FacultyRecord {
  return {
    id: r.id,
    name: r.name,
    department: r.department,
    subjects: safeJsonParse<string[]>(r.subjectsJson, []),
    availableSlots: safeJsonParse<TimeSlot[]>(r.availableSlotsJson, []),
    unavailableSlots: safeJsonParse<TimeSlot[]>(r.unavailableSlotsJson, []),
    unavailabilityReason: r.unavailabilityReason,
  };
}

function mapRoomRow(r: typeof rooms.$inferSelect): RoomRecord {
  return {
    id: r.id,
    name: r.name,
    type: (r.type === 'lab' ? 'lab' : 'classroom') as RoomType,
    capacity: r.capacity,
    availableSlots: safeJsonParse<TimeSlot[]>(r.availableSlotsJson, []),
    unavailableSlots: safeJsonParse<TimeSlot[]>(r.unavailableSlotsJson, []),
    unavailabilityReason: r.unavailabilityReason,
  };
}

function mapLectureRow(r: typeof lectures.$inferSelect): LectureRecord {
  return {
    id: r.id,
    timeSlot: r.timeSlot as TimeSlot,
    className: r.className,
    subject: r.subject,
    facultyName: r.facultyName,
    roomName: r.roomName,
    type: (r.type === 'lab' ? 'lab' : 'lecture') as LectureType,
    originalFaculty: r.originalFaculty,
    originalRoom: r.originalRoom,
    isModified: r.isModified,
    modificationNote: r.modificationNote,
    updatedAt: r.updatedAt.toISOString(),
  };
}

function computeStats(
  lectureList: LectureRecord[],
  facultyList: FacultyRecord[],
  roomList: RoomRecord[],
  historyList: HistoryRecord[]
): DashboardStats {
  const modifiedLectures = lectureList.filter((l) => l.isModified).length;

  const availableFaculty = facultyList.filter((f) => {
    return f.availableSlots.some((slot) => {
      if (f.unavailableSlots.includes(slot)) return false;
      const teaching = lectureList.some(
        (l) => l.timeSlot === slot && l.facultyName.toLowerCase() === f.name.toLowerCase()
      );
      return !teaching;
    });
  }).length;

  const availableClassrooms = roomList.filter((r) => {
    if (r.type !== 'classroom') return false;
    return r.availableSlots.some((slot) => {
      if (r.unavailableSlots.includes(slot)) return false;
      const occupied = lectureList.some(
        (l) => l.timeSlot === slot && l.roomName.toLowerCase() === r.name.toLowerCase()
      );
      return !occupied;
    });
  }).length;

  const availableLabs = roomList.filter((r) => {
    if (r.type !== 'lab') return false;
    return r.availableSlots.some((slot) => {
      if (r.unavailableSlots.includes(slot)) return false;
      const occupied = lectureList.some(
        (l) => l.timeSlot === slot && l.roomName.toLowerCase() === r.name.toLowerCase()
      );
      return !occupied;
    });
  }).length;

  const totalChanges = historyList.filter((h) => h.status === 'applied').length;

  return {
    totalLectures: lectureList.length,
    modifiedLectures,
    availableFaculty,
    totalFaculty: facultyList.length,
    availableRooms: availableClassrooms + availableLabs,
    availableClassrooms,
    availableLabs,
    totalRooms: roomList.length,
    totalChanges,
  };
}

export async function getWorkspaceData(userRow: typeof users.$inferSelect): Promise<WorkspaceState> {
  try {
    await ensureUserSeeded(userRow.id);

    const [facultyRows, roomRows, lectureRows, historyRows, proposalRows] =
      await Promise.all([
        db
          .select()
          .from(faculty)
          .where(eq(faculty.userId, userRow.id))
          .orderBy(asc(faculty.id)),
        db
          .select()
          .from(rooms)
          .where(eq(rooms.userId, userRow.id))
          .orderBy(asc(rooms.id)),
        db
          .select()
          .from(lectures)
          .where(eq(lectures.userId, userRow.id))
          .orderBy(asc(lectures.timeSlot), asc(lectures.className)),
        db
          .select()
          .from(changeHistory)
          .where(eq(changeHistory.userId, userRow.id))
          .orderBy(desc(changeHistory.createdAt)),
        db
          .select()
          .from(pendingProposals)
          .where(
            and(
              eq(pendingProposals.userId, userRow.id),
              eq(pendingProposals.status, 'pending')
            )
          )
          .orderBy(desc(pendingProposals.createdAt)),
      ]);

    const slotOrder = new Map<string, number>(TIME_SLOTS.map((s, i) => [s, i]));
    const mappedLectures = lectureRows
      .map(mapLectureRow)
      .sort((a, b) => {
        const diff = (slotOrder.get(a.timeSlot) ?? 0) - (slotOrder.get(b.timeSlot) ?? 0);
        if (diff !== 0) return diff;
        return a.className.localeCompare(b.className);
      });
    const mappedFaculty = facultyRows.map(mapFacultyRow);
    const mappedRooms = roomRows.map(mapRoomRow);
    const mappedHistory: HistoryRecord[] = historyRows.map((h) => ({
      id: h.id,
      disruptionMessage: h.disruptionMessage,
      resourceName: h.resourceName,
      resourceType: h.resourceType as ResourceType,
      startTime: h.startTime,
      endTime: h.endTime,
      changes: safeJsonParse<ProposedChange[]>(h.changesJson, []),
      announcements: safeJsonParse<AnnouncementItem[]>(h.announcementsJson, []),
      status: h.status as HistoryRecord['status'],
      summary: h.summary,
      parserSource: (h.parserSource === 'gemini' ? 'gemini' : 'fallback') as
        | 'gemini'
        | 'fallback',
      createdAt: h.createdAt.toISOString(),
    }));

    const mappedProposals: RescheduleProposal[] = [];
    for (const p of proposalRows) {
      const parsedProposal = safeJsonParse<RescheduleProposal | null>(
        p.proposalJson,
        null
      );
      if (parsedProposal) {
        mappedProposals.push({
          ...parsedProposal,
          proposalId: p.id,
        });
      }
    }

    return {
      user: {
        uid: userRow.uid,
        email: userRow.email,
        displayName: userRow.displayName ?? userRow.email.split('@')[0],
        department: userRow.department,
        institution: userRow.institution,
      },
      lectures: mappedLectures,
      faculty: mappedFaculty,
      rooms: mappedRooms,
      history: mappedHistory,
      stats: computeStats(mappedLectures, mappedFaculty, mappedRooms, mappedHistory),
      validationIssues: validateTimetable(mappedLectures, mappedFaculty, mappedRooms),
      pendingProposals: mappedProposals,
    };
  } catch (error) {
    console.error('Failed to fetch workspace state:', error);
    throw new Error('Unable to load timetable data.', { cause: error });
  }
}

export async function savePendingProposal(
  userId: number,
  proposal: RescheduleProposal
): Promise<RescheduleProposal> {
  try {
    const [inserted] = await db
      .insert(pendingProposals)
      .values({
        userId,
        disruptionMessage: proposal.disruptionMessage,
        parsedJson: JSON.stringify(proposal.parsed),
        proposalJson: JSON.stringify(proposal),
        status: 'pending',
      })
      .returning();

    return {
      ...proposal,
      proposalId: inserted.id,
    };
  } catch (error) {
    console.error('Failed to save proposal:', error);
    throw new Error('Unable to save rescheduling proposal.', { cause: error });
  }
}

export async function recordNoSolutionHistory(
  userId: number,
  proposal: RescheduleProposal
): Promise<void> {
  if (!proposal.parsed.resourceName || !proposal.parsed.resourceType) return;
  try {
    await db.insert(changeHistory).values({
      userId,
      disruptionMessage: proposal.disruptionMessage,
      resourceName: proposal.parsed.resourceName,
      resourceType: proposal.parsed.resourceType,
      startTime: proposal.parsed.startTime ?? 10,
      endTime: proposal.parsed.endTime ?? 13,
      changesJson: JSON.stringify(proposal.changes),
      announcementsJson: '[]',
      status: 'no_solution',
      summary: proposal.noSolutionExplanation ?? proposal.summary,
      parserSource: proposal.parsed.parserSource,
    });
  } catch (error) {
    console.error('Failed to log unresolved disruption:', error);
  }
}

export async function confirmProposalTransaction(
  userId: number,
  proposalId: number
): Promise<{ proposal: RescheduleProposal; announcements: AnnouncementItem[] }> {
  try {
    return await db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(pendingProposals)
        .where(
          and(
            eq(pendingProposals.id, proposalId),
            eq(pendingProposals.userId, userId),
            eq(pendingProposals.status, 'pending')
          )
        )
        .limit(1);

      if (!row) {
        throw new Error('PROPOSAL_NOT_FOUND');
      }

      const parsed = safeJsonParse<ParsedDisruption>(row.parsedJson, {
        needsClarification: true,
        resourceName: null,
        resourceType: null,
        startTime: null,
        endTime: null,
        affectedSlots: [],
        reason: '',
        parserSource: 'fallback',
        rawMessage: row.disruptionMessage,
      });

      // Re-read the LATEST timetable and resources to guarantee multi-disruption consistency
      const [facultyRows, roomRows, lectureRows] = await Promise.all([
        tx.select().from(faculty).where(eq(faculty.userId, userId)),
        tx.select().from(rooms).where(eq(rooms.userId, userId)),
        tx.select().from(lectures).where(eq(lectures.userId, userId)),
      ]);

      const currentFaculty = facultyRows.map(mapFacultyRow);
      const currentRooms = roomRows.map(mapRoomRow);
      const currentLectures = lectureRows.map(mapLectureRow);

      // Re-run deterministic validator & engine against latest DB state
      const freshProposal = generateRescheduleProposal(
        parsed,
        currentLectures,
        currentFaculty,
        currentRooms
      );

      if (freshProposal.status === 'no_solution' || freshProposal.status === 'needs_clarification') {
        throw new Error(
          freshProposal.noSolutionExplanation ||
            freshProposal.summary ||
            'Timetable changed before confirmation; proposal is no longer valid.'
        );
      }

      const affectedSlots = parsed.affectedSlots;

      // Persist unavailability on the disrupted resource (merging with prior unavailabilities!)
      if (parsed.resourceType === 'faculty' && parsed.resourceName) {
        const target = currentFaculty.find(
          (f) => f.name.toLowerCase() === parsed.resourceName!.toLowerCase()
        );
        if (target) {
          const merged = Array.from(new Set([...target.unavailableSlots, ...affectedSlots]));
          await tx
            .update(faculty)
            .set({
              unavailableSlotsJson: JSON.stringify(merged),
              unavailabilityReason: parsed.reason,
            })
            .where(and(eq(faculty.id, target.id), eq(faculty.userId, userId)));
        }
      } else if (
        (parsed.resourceType === 'room' || parsed.resourceType === 'lab') &&
        parsed.resourceName
      ) {
        const target = currentRooms.find(
          (r) => r.name.toLowerCase() === parsed.resourceName!.toLowerCase()
        );
        if (target) {
          const merged = Array.from(new Set([...target.unavailableSlots, ...affectedSlots]));
          await tx
            .update(rooms)
            .set({
              unavailableSlotsJson: JSON.stringify(merged),
              unavailabilityReason: parsed.reason,
            })
            .where(and(eq(rooms.id, target.id), eq(rooms.userId, userId)));
        }
      }

      // Apply each lecture update (preserving unchanged rows and original references)
      for (const ch of freshProposal.changes) {
        const existing = currentLectures.find((l) => l.id === ch.lectureId);
        if (!existing) continue;
        await tx
          .update(lectures)
          .set({
            facultyName: ch.newFaculty,
            roomName: ch.newRoom,
            originalFaculty: existing.originalFaculty ?? existing.facultyName,
            originalRoom: existing.originalRoom ?? existing.roomName,
            isModified: true,
            modificationNote: ch.reason,
            updatedAt: new Date(),
          })
          .where(and(eq(lectures.id, ch.lectureId), eq(lectures.userId, userId)));
      }

      // Mark proposal confirmed
      await tx
        .update(pendingProposals)
        .set({ status: 'confirmed' })
        .where(and(eq(pendingProposals.id, proposalId), eq(pendingProposals.userId, userId)));

      // Record change history
      const historyStatus: 'applied' | 'no_impact' =
        freshProposal.changes.length > 0 ? 'applied' : 'no_impact';

      await tx.insert(changeHistory).values({
        userId,
        disruptionMessage: row.disruptionMessage,
        resourceName: parsed.resourceName ?? 'Unknown',
        resourceType: parsed.resourceType ?? 'faculty',
        startTime: parsed.startTime ?? 10,
        endTime: parsed.endTime ?? 13,
        changesJson: JSON.stringify(freshProposal.changes),
        announcementsJson: JSON.stringify(freshProposal.announcements),
        status: historyStatus,
        summary: freshProposal.summary,
        parserSource: parsed.parserSource,
      });

      return {
        proposal: freshProposal,
        announcements: freshProposal.announcements,
      };
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'PROPOSAL_NOT_FOUND') {
      throw error;
    }
    if (error instanceof Error && error.message.includes('no longer valid')) {
      throw error;
    }
    console.error('Failed to confirm proposal:', error);
    throw new Error('Unable to apply timetable changes.', { cause: error });
  }
}

export async function cancelPendingProposal(
  userId: number,
  proposalId: number
): Promise<void> {
  try {
    await db
      .update(pendingProposals)
      .set({ status: 'cancelled' })
      .where(
        and(
          eq(pendingProposals.id, proposalId),
          eq(pendingProposals.userId, userId),
          eq(pendingProposals.status, 'pending')
        )
      );
  } catch (error) {
    console.error('Failed to cancel proposal:', error);
    throw new Error('Unable to cancel proposal.', { cause: error });
  }
}

export async function updateResourceAvailability(
  userId: number,
  resourceType: 'faculty' | 'room',
  resourceId: number,
  unavailableSlots: TimeSlot[],
  reason: string | null
): Promise<void> {
  const validSlots = unavailableSlots.filter((s) => s in SLOT_META);
  try {
    if (resourceType === 'faculty') {
      await db
        .update(faculty)
        .set({
          unavailableSlotsJson: JSON.stringify(validSlots),
          unavailabilityReason: validSlots.length > 0 ? reason || 'Marked unavailable' : null,
        })
        .where(and(eq(faculty.id, resourceId), eq(faculty.userId, userId)));
    } else {
      await db
        .update(rooms)
        .set({
          unavailableSlotsJson: JSON.stringify(validSlots),
          unavailabilityReason: validSlots.length > 0 ? reason || 'Marked unavailable' : null,
        })
        .where(and(eq(rooms.id, resourceId), eq(rooms.userId, userId)));
    }
  } catch (error) {
    console.error('Failed to update resource availability:', error);
    throw new Error('Unable to update availability.', { cause: error });
  }
}

export async function updateProfileSettings(
  userId: number,
  displayName: string,
  department: string,
  institution: string
): Promise<void> {
  try {
    await db
      .update(users)
      .set({
        displayName,
        department,
        institution,
      })
      .where(eq(users.id, userId));
  } catch (error) {
    console.error('Failed to update settings:', error);
    throw new Error('Unable to save administrator profile settings.', { cause: error });
  }
}
