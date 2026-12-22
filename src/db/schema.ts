import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  department: text('department').notNull().default('Computer Engineering'),
  institution: text('institution')
    .notNull()
    .default('AIgnite Institute of Technology'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const faculty = pgTable('faculty', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  department: text('department').notNull(),
  subjectsJson: text('subjects_json').notNull(),
  availableSlotsJson: text('available_slots_json').notNull(),
  unavailableSlotsJson: text('unavailable_slots_json').notNull().default('[]'),
  unavailabilityReason: text('unavailability_reason'),
});

export const rooms = pgTable('rooms', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  type: text('type').notNull(), // 'classroom' | 'lab'
  capacity: integer('capacity').notNull().default(60),
  availableSlotsJson: text('available_slots_json').notNull(),
  unavailableSlotsJson: text('unavailable_slots_json').notNull().default('[]'),
  unavailabilityReason: text('unavailability_reason'),
});

export const lectures = pgTable('lectures', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  timeSlot: text('time_slot').notNull(), // '10-11' | '11-12' | '12-1'
  className: text('class_name').notNull(),
  subject: text('subject').notNull(),
  facultyName: text('faculty_name').notNull(),
  roomName: text('room_name').notNull(),
  type: text('type').notNull().default('lecture'), // 'lecture' | 'lab'
  originalFaculty: text('original_faculty'),
  originalRoom: text('original_room'),
  isModified: boolean('is_modified').notNull().default(false),
  modificationNote: text('modification_note'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const changeHistory = pgTable('change_history', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  disruptionMessage: text('disruption_message').notNull(),
  resourceName: text('resource_name').notNull(),
  resourceType: text('resource_type').notNull(), // 'faculty' | 'room' | 'lab'
  startTime: integer('start_time').notNull(),
  endTime: integer('end_time').notNull(),
  changesJson: text('changes_json').notNull(),
  announcementsJson: text('announcements_json').notNull(),
  status: text('status').notNull(), // 'applied' | 'no_solution' | 'no_impact'
  summary: text('summary').notNull(),
  parserSource: text('parser_source').notNull().default('gemini'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const pendingProposals = pgTable('pending_proposals', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  disruptionMessage: text('disruption_message').notNull(),
  parsedJson: text('parsed_json').notNull(),
  proposalJson: text('proposal_json').notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'confirmed' | 'cancelled'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
