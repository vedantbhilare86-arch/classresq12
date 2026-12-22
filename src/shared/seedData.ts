import type { LectureType, RoomType, TimeSlot } from './types.ts';

export interface SeedLecture {
  timeSlot: TimeSlot;
  className: string;
  subject: string;
  facultyName: string;
  roomName: string;
  type: LectureType;
}

export interface SeedFaculty {
  name: string;
  department: string;
  subjects: string[];
  availableSlots: TimeSlot[];
}

export interface SeedRoom {
  name: string;
  type: RoomType;
  capacity: number;
  availableSlots: TimeSlot[];
}

// Exact initial timetable specified in the project requirements
export const INITIAL_LECTURES: SeedLecture[] = [
  {
    timeSlot: '10-11',
    className: 'SY-A',
    subject: 'DSA',
    facultyName: 'Patil',
    roomName: '301',
    type: 'lecture',
  },
  {
    timeSlot: '11-12',
    className: 'SY-A',
    subject: 'DBMS Lab',
    facultyName: 'Kulkarni',
    roomName: 'Lab 2',
    type: 'lab',
  },
  {
    timeSlot: '11-12',
    className: 'SY-B',
    subject: 'DSA',
    facultyName: 'Patil',
    roomName: '302',
    type: 'lecture',
  },
  {
    timeSlot: '12-1',
    className: 'SY-B',
    subject: 'Maths',
    facultyName: 'Joshi',
    roomName: '302',
    type: 'lecture',
  },
];

// Exact initial faculty roster — never invent additional faculty
export const INITIAL_FACULTY: SeedFaculty[] = [
  {
    name: 'Patil',
    department: 'Computer Engineering',
    subjects: ['DSA'],
    availableSlots: ['10-11', '11-12'],
  },
  {
    name: 'Joshi',
    department: 'Applied Sciences',
    subjects: ['Maths'],
    // Explicitly available 10-12, plus currently assigned to SY-B Maths 12-1
    availableSlots: ['10-11', '11-12', '12-1'],
  },
  {
    name: 'Deshmukh',
    department: 'Computer Engineering',
    subjects: ['DSA', 'DBMS', 'DBMS Lab'],
    // Explicitly available 11-1
    availableSlots: ['11-12', '12-1'],
  },
  {
    name: 'Kulkarni',
    department: 'Computer Engineering',
    subjects: ['DBMS', 'DBMS Lab'],
    // Teaching DBMS Lab 11-12, explicitly available 12-1
    availableSlots: ['11-12', '12-1'],
  },
];

// Exact initial rooms and laboratories — never invent additional rooms
export const INITIAL_ROOMS: SeedRoom[] = [
  {
    name: '301',
    type: 'classroom',
    capacity: 60,
    availableSlots: ['10-11', '11-12', '12-1'],
  },
  {
    name: '302',
    type: 'classroom',
    capacity: 60,
    availableSlots: ['10-11', '11-12', '12-1'],
  },
  {
    name: 'Room 303',
    type: 'classroom',
    capacity: 60,
    // Explicitly available 10-1
    availableSlots: ['10-11', '11-12', '12-1'],
  },
  {
    name: 'Lab 1',
    type: 'lab',
    capacity: 30,
    // Explicitly available 12-1
    availableSlots: ['12-1'],
  },
  {
    name: 'Lab 2',
    type: 'lab',
    capacity: 30,
    // Currently hosting SY-A DBMS Lab 11-12
    availableSlots: ['11-12'],
  },
];

export const EXAMPLE_DISRUPTIONS = [
  'Patil sir is on leave after 11.',
  'Lab 2 computers are not working today.',
  'Room 303 is unavailable from 12.',
  'Kulkarni sir is absent between 11 and 12.',
];
