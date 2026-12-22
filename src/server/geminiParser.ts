import { GoogleGenAI } from '@google/genai';
import {
  getAffectedSlots,
  matchResource,
  normalizeHour,
  parseDisruptionLocally,
} from '../shared/scheduler.ts';
import type {
  FacultyRecord,
  LectureRecord,
  ParsedDisruption,
  RoomRecord,
} from '../shared/types.ts';

const apiKey = process.env['GEMINI_API_KEY'];

const ai = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const DISRUPTION_SCHEMA = {
  type: 'object',
  properties: {
    needsClarification: {
      type: 'boolean',
      description:
        'True only if the message does not clearly identify any faculty member, room, or laboratory, or is genuinely ambiguous.',
    },
    clarificationQuestion: {
      type: 'string',
      description: 'Short helpful question asking the administrator to clarify when needsClarification is true.',
    },
    resourceName: {
      type: 'string',
      description:
        'Exact matching resource name from the provided faculty or rooms list (e.g., "Patil", "Kulkarni", "Joshi", "Deshmukh", "301", "302", "Room 303", "Lab 1", "Lab 2"). Empty string if unclear.',
    },
    resourceType: {
      type: 'string',
      description: 'One of "faculty", "room", "lab", or "" if unclear.',
    },
    startTime: {
      type: 'integer',
      description: 'Start hour in 24h range 10..13 (use 13 for 1 PM). Use 10 for "today"/"all day".',
    },
    endTime: {
      type: 'integer',
      description: 'End hour in 24h range 10..13 (use 13 for 1 PM). Use 13 for "after 11", "from 12", or "today".',
    },
    reason: {
      type: 'string',
      description: 'Concise neutral reason for unavailability (e.g., "Patil is on leave", "Lab 2 computers are not working").',
    },
  },
  required: [
    'needsClarification',
    'clarificationQuestion',
    'resourceName',
    'resourceType',
    'startTime',
    'endTime',
    'reason',
  ],
};

export async function parseDisruptionWithGeminiOrFallback(
  rawMessage: string,
  facultyList: FacultyRecord[],
  roomList: RoomRecord[],
  currentLectures: LectureRecord[]
): Promise<ParsedDisruption> {
  const trimmed = rawMessage.trim();

  if (!ai) {
    return parseDisruptionLocally(trimmed, facultyList, roomList);
  }

  try {
    const context = JSON.stringify({
      faculty: facultyList.map((f) => ({
        name: f.name,
        subjects: f.subjects,
        availableSlots: f.availableSlots,
        unavailableSlots: f.unavailableSlots,
      })),
      rooms: roomList.map((r) => ({
        name: r.name,
        type: r.type,
        availableSlots: r.availableSlots,
        unavailableSlots: r.unavailableSlots,
      })),
      timetable: currentLectures.map((l) => ({
        timeSlot: l.timeSlot,
        className: l.className,
        subject: l.subject,
        facultyName: l.facultyName,
        roomName: l.roomName,
        type: l.type,
      })),
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: [
        'You extract structured timetable disruption parameters for a university schedule system.',
        'The college schedule runs from 10 AM (10) to 1 PM (13) with slots 10-11, 11-12, and 12-1 (12 to 13).',
        'Interpret "1" or "1 PM" as 13.',
        'Interpret "after 11" or "from 11" as startTime=11, endTime=13.',
        'Interpret "after 12" or "from 12" as startTime=12, endTime=13.',
        'Interpret "today" or "all day" or unqualified room/faculty absence as startTime=10, endTime=13.',
        'Interpret "between 11 and 12" as startTime=11, endTime=12.',
        'Only match resources that actually exist in the provided JSON context.',
        'Set needsClarification=true if no valid faculty, room, or lab can be identified.',
      ].join(' '),
      input: `Context:\n${context}\n\nAdministrator message:\n"${trimmed}"`,
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: DISRUPTION_SCHEMA,
      },
      store: false,
    });

    const rawJson = interaction.output_text?.trim();
    if (!rawJson) {
      return parseDisruptionLocally(trimmed, facultyList, roomList);
    }

    const parsed = JSON.parse(rawJson) as {
      needsClarification?: boolean;
      clarificationQuestion?: string;
      resourceName?: string;
      resourceType?: string;
      startTime?: number;
      endTime?: number;
      reason?: string;
    };

    if (parsed.needsClarification) {
      return {
        needsClarification: true,
        clarificationQuestion:
          parsed.clarificationQuestion ||
          'Please specify which faculty member, classroom, or laboratory is unavailable and the affected time window.',
        resourceName: null,
        resourceType: null,
        startTime: null,
        endTime: null,
        affectedSlots: [],
        reason: trimmed,
        parserSource: 'gemini',
        rawMessage: trimmed,
      };
    }

    const matched = matchResource(parsed.resourceName, facultyList, roomList);
    if (!matched) {
      // Cross-check with deterministic local parser before failing
      const localCheck = parseDisruptionLocally(trimmed, facultyList, roomList);
      return localCheck;
    }

    const startTime = normalizeHour(parsed.startTime) ?? 10;
    let endTime = normalizeHour(parsed.endTime) ?? 13;
    if (endTime <= startTime) {
      endTime = Math.min(13, startTime + 1);
    }

    return {
      needsClarification: false,
      resourceName: matched.name,
      resourceType: matched.type,
      startTime,
      endTime,
      affectedSlots: getAffectedSlots(startTime, endTime),
      reason: parsed.reason?.trim() || `${matched.name} is unavailable`,
      parserSource: 'gemini',
      rawMessage: trimmed,
    };
  } catch (error) {
    console.warn('Gemini parsing unavailable, using local deterministic parser:', error);
    return parseDisruptionLocally(trimmed, facultyList, roomList);
  }
}
