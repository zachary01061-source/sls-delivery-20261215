import { integer, real, sqliteTable, text, uniqueIndex, index } from "drizzle-orm/sqlite-core";

export const sessions = sqliteTable("sessions", {
  token: text("token").primaryKey(), name: text("name").notNull(), expires: integer("expires").notNull()
});
export const activity = sqliteTable("activity", {
  seq: integer("seq").primaryKey({autoIncrement:true}),
  eventId: text("event_id").notNull(), name: text("name").notNull(),
  kind: text("kind").notNull(), createdAt: text("created_at").notNull(), payload: text("payload").notNull()
}, t => [uniqueIndex("activity_once").on(t.name,t.kind,t.eventId), index("activity_owner").on(t.name,t.seq)]);

export const studentAccounts = sqliteTable("student_accounts", {
  name: text("name").primaryKey(),
  keyHash: text("key_hash").notNull(),
  position: integer("position").notNull()
});
export const historicalAttempts = sqliteTable("historical_attempts", {
  seq: integer("seq").primaryKey({autoIncrement:true}),
  name: text("name").notNull(),
  unitId: text("unit_id").notNull(),
  position: integer("position").notNull(),
  payload: text("payload").notNull()
}, t => [uniqueIndex("historical_owner_unit").on(t.name,t.unitId)]);

export const graduationTargets = sqliteTable("graduation_targets", {
  name: text("name").primaryKey().references(() => studentAccounts.name),
  target: real("target").notNull(),
});
export const mockExams = sqliteTable("mock_exams", {
  seq: integer("seq").primaryKey({autoIncrement:true}),
  id: text("id").notNull(),
  name: text("name").notNull().references(() => studentAccounts.name),
  date: text("date").notNull(),
  source: text("source").notNull(),
  batch: text("batch"),
  listening: real("listening").notNull(),
  reading: real("reading").notNull(),
  writing: real("writing").notNull(),
  speaking: real("speaking").notNull(),
}, t => [uniqueIndex("mock_exam_request").on(t.name,t.id), index("mock_exam_owner_date").on(t.name,t.date)]);

export const markingJobs = sqliteTable("marking_jobs", {
  attemptSeq: integer("attempt_seq").primaryKey().references(() => activity.seq,{onDelete:"cascade"}),
  state: text("state").notNull(),
  lease: text("lease").notNull(),
  expires: integer("expires").notNull(),
  receipt: text("receipt").notNull(),
  updatedAt: text("updated_at").notNull()
});

export const teacherReviews = sqliteTable("teacher_reviews", {
  attemptSeq: integer("attempt_seq").primaryKey().references(() => activity.seq,{onDelete:"cascade"}),
  version: integer("version").notNull(),
  revision: integer("revision").notNull(),
  mutationId: text("mutation_id").notNull(),
  draft: text("draft"),
  published: text("published"),
  updatedAt: text("updated_at").notNull()
});
export const reviewAudit = sqliteTable("review_audit", {
  seq: integer("seq").primaryKey({autoIncrement:true}),
  attemptSeq: integer("attempt_seq").notNull().references(() => activity.seq,{onDelete:"cascade"}),
  version: integer("version").notNull(),
  revision: integer("revision").notNull(),
  mutationId: text("mutation_id").notNull(),
  action: text("action").notNull(),
  actor: text("actor").notNull(),
  createdAt: text("created_at").notNull(),
  snapshot: text("snapshot").notNull()
}, t=>[uniqueIndex("review_audit_version").on(t.attemptSeq,t.version),uniqueIndex("review_request_once").on(t.attemptSeq,t.mutationId)]);

export const loginPasswords = sqliteTable("login_passwords", {
  name:text("name").primaryKey(),
  salt:text("salt").notNull(),
  verifier:text("verifier").notNull(),
  changed:integer("changed").notNull().default(0)
});
export const loginWindows = sqliteTable("login_windows", {
  bucket:text("bucket").primaryKey(),
  attempts:integer("attempts").notNull(),
  until:integer("until").notNull()
});

export const bankEnrollment = sqliteTable("bank_enrollment", {
  name:text("name").primaryKey(),
  classKey:text("class_key").notNull()
});

export const bankSsoRedemptions = sqliteTable("bank_sso_redemptions", {
  ticket:text("ticket").primaryKey(),
  sessionHash:text("session_hash").notNull(),
  expires:integer("expires").notNull()
}, t=>[index("bank_sso_expiry").on(t.expires)]);

export const vocabularyAssignments=sqliteTable("vocabulary_assignments",{
  id:text("id").primaryKey(),
  day:text("day").notNull(),
  unitId:text("unit_id").notNull(),
  assignedBy:text("assigned_by").notNull(),
  createdAt:text("created_at").notNull()
},t=>[uniqueIndex("vocab_day_unit").on(t.day,t.unitId)]);

export const classHomeworkVersions=sqliteTable("class_homework_versions",{
  day:text("day").notNull(),
  revision:integer("revision").notNull(),
  items:text("items").notNull(),
  author:text("author").notNull(),
  publishedAt:text("published_at").notNull()
},t=>[uniqueIndex("class_homework_day_revision").on(t.day,t.revision)]);

export const classHomeworkWeekends=sqliteTable("class_homework_weekends",{
  startDay:text("start_day").primaryKey(),
  endDay:text("end_day").notNull().unique(),
  sourceDay:text("source_day").notNull(),
  sourceRevision:integer("source_revision").notNull(),
  operationId:text("operation_id").notNull()
});

export const classHomeworkLinks=sqliteTable("class_homework_links",{
  id:text("id").primaryKey(),
  day:text("day").notNull()
});

export const classHomeworkSubmissions=sqliteTable("class_homework_submissions",{
  assignmentId:text("assignment_id").notNull().references(()=>classHomeworkLinks.id),
  attemptSeq:integer("attempt_seq").primaryKey().references(()=>activity.seq,{onDelete:"cascade"})
},t=>[index("class_homework_submitted").on(t.assignmentId)]);

export const dotHeardParts=sqliteTable("dot_heard_parts",{
  attemptSeq:integer("attempt_seq").notNull().references(()=>activity.seq,{onDelete:"cascade"}),
  recordingHash:text("recording_hash").notNull(),
  part:integer("part").notNull(),
  parts:integer("parts").notNull()
},t=>[uniqueIndex("dot_heard_recording_part").on(t.attemptSeq,t.recordingHash,t.part)]);


export const weeklyNoteAssignments = sqliteTable('weekly_note_assignments', {
  id:text('id').primaryKey(), classId:text('classId').notNull(), week:integer('week').notNull(),
  title:text('title').notNull(), subject:text('subject').notNull(), instructions:text('instructions').notNull(),
  dueDate:text('dueDate').notNull().default(''), minEntries:integer('minEntries').notNull().default(1),
  active:integer('active').notNull().default(1), revision:integer('revision').notNull().default(1),
  studentIds:text('studentIds').notNull(), authorId:text('authorId').notNull(), authorName:text('authorName').notNull(),
  createdAt:integer('createdAt').notNull(), updatedAt:integer('updatedAt').notNull()
}, t=>[uniqueIndex('weekly_note_class_week').on(t.classId,t.week)]);

export const weeklyNoteDrafts = sqliteTable('weekly_note_drafts', {
  assignmentId:text('assignmentId').notNull(), studentId:text('studentId').notNull(),
  version:integer('version').notNull().default(1), content:text('content').notNull(), updatedAt:integer('updatedAt').notNull()
}, t=>[uniqueIndex('weekly_note_draft_owner').on(t.assignmentId,t.studentId)]);

export const weeklyNoteSubmissions = sqliteTable('weekly_note_submissions', {
  id:text('id').primaryKey(), assignmentId:text('assignmentId').notNull(), studentId:text('studentId').notNull(),
  version:integer('version').notNull(), draftVersion:integer('draftVersion').notNull(), content:text('content').notNull(),
  submittedAt:integer('submittedAt').notNull(), status:text('status').notNull().default('submitted'),
  feedback:text('feedback').notNull().default(''), reviewedAt:integer('reviewedAt').notNull().default(0),
  reviewedByName:text('reviewedByName').notNull().default(''), reviewVersion:integer('reviewVersion').notNull().default(0),
  late:integer('late').notNull().default(0)
}, t=>[uniqueIndex('weekly_note_submission_version').on(t.assignmentId,t.studentId,t.version),
  uniqueIndex('weekly_note_submission_draft').on(t.assignmentId,t.studentId,t.draftVersion),
  index('weekly_note_student_history').on(t.studentId,t.submittedAt)]);
