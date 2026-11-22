/**
 * Demo Seed Script for Project Review
 * Run: npx tsx scripts/seed-demo.ts
 *
 * IDEMPOTENT — safe to run multiple times. Cleans old data before re-creating.
 *
 * Creates:
 *  - 1 HOD, 1 Teacher, 3 Students (demo accounts)
 *  - 2 Classrooms (Data Structures CSE-A, OOP CSE-A)
 *  - Enrollments for all 3 students
 *  - 4 Announcements in stream
 *  - 4 Notes (PDF stubs marked READY so they show)
 *  - 2 Assignments (one upcoming, one past due)
 *  - 2 Tests (1 upcoming CIA-1, 1 past quiz with score)
 *  - Student Marks for CIA components
 *  - 5 Completed Attendance sessions
 *  - 5 Flashcards per student
 *  - 1 Exam (End Semester) for countdown
 *  - Point Ledger entries, Mentoring notes, Notices, Doubt Wall posts
 */

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}

async function main() {
  console.log('🌱 Starting demo seed for project review...\n');

  // ══════════════════════════════════════════════════════════════════════════════
  // STEP 0: CLEANUP — Remove stale old data & wipe demo classroom child records
  // ══════════════════════════════════════════════════════════════════════════════
  console.log('🧹 Step 0: Cleaning up stale and duplicate data...');

  // Delete stale classrooms from prior seeds (they have no useful data)
  for (const code of ['DSA-01', 'OOP-02', 'KMUDCZ']) {
    const stale = await prisma.classroom.findUnique({ where: { joinCode: code } });
    if (stale) {
      await prisma.enrollment.deleteMany({ where: { classroomId: stale.id } });
      await prisma.classroom.delete({ where: { id: stale.id } });
      console.log(`  Removed stale classroom: ${code}`);
    }
  }

  // Delete stale teacher accounts not part of our demo
  const staleTeacher = await prisma.user.findUnique({ where: { loginId: '12' } });
  if (staleTeacher) {
    const ownedCls = await prisma.classroom.count({ where: { teacherId: staleTeacher.id } });
    if (ownedCls === 0) {
      await prisma.user.delete({ where: { id: staleTeacher.id } });
      console.log('  Removed stale teacher: fm (loginId: 12)');
    }
  }

  // Wipe all CHILD data from our two demo classrooms so re-running is clean
  // (Classrooms, users, enrollments themselves are upserted so they're fine)
  for (const joinCode of ['DS3CSE', 'OOP3CS']) {
    const cls = await prisma.classroom.findUnique({ where: { joinCode } });
    if (cls) {
      // Delete in correct order to respect foreign key constraints
      // TestAnswer → TestAttempt → TestQuestion → Test
      const tests = await prisma.test.findMany({ where: { classroomId: cls.id }, select: { id: true } });
      const testIds = tests.map(t => t.id);
      if (testIds.length > 0) {
        await prisma.testAnswer.deleteMany({ where: { attempt: { testId: { in: testIds } } } });
        await prisma.testAttempt.deleteMany({ where: { testId: { in: testIds } } });
        await prisma.testQuestion.deleteMany({ where: { testId: { in: testIds } } });
      }
      await prisma.test.deleteMany({ where: { classroomId: cls.id } });

      // Submission → Assignment
      const assignments = await prisma.assignment.findMany({ where: { classroomId: cls.id }, select: { id: true } });
      if (assignments.length > 0) {
        await prisma.submission.deleteMany({ where: { assignmentId: { in: assignments.map(a => a.id) } } });
      }
      await prisma.assignment.deleteMany({ where: { classroomId: cls.id } });

      // NoteChunk → Question → Note
      const notes = await prisma.note.findMany({ where: { classroomId: cls.id }, select: { id: true } });
      if (notes.length > 0) {
        const noteIds = notes.map(n => n.id);
        await prisma.noteChunk.deleteMany({ where: { noteId: { in: noteIds } } });
        await prisma.question.deleteMany({ where: { noteId: { in: noteIds } } });
      }
      await prisma.note.deleteMany({ where: { classroomId: cls.id } });

      // DoubtWallReply → DoubtWallPost
      const posts = await prisma.doubtWallPost.findMany({ where: { classroomId: cls.id }, select: { id: true } });
      if (posts.length > 0) {
        await prisma.doubtWallReply.deleteMany({ where: { postId: { in: posts.map(p => p.id) } } });
      }
      await prisma.doubtWallPost.deleteMany({ where: { classroomId: cls.id } });

      // Other child tables
      await prisma.announcement.deleteMany({ where: { classroomId: cls.id } });
      await prisma.doubtTicket.deleteMany({ where: { classroomId: cls.id } });
      await prisma.meeting.deleteMany({ where: { classroomId: cls.id } });
      await prisma.studentMark.deleteMany({ where: { classroomId: cls.id } });

      console.log(`  Wiped child data for classroom: ${joinCode}`);
    }
  }

  // Clean student-owned data that gets re-created each run
  const studentLoginIds = ['714024243219', '714024243220', '714024243221'];
  const existingStudents = await prisma.user.findMany({ where: { loginId: { in: studentLoginIds } } });
  const existingStudentIds = existingStudents.map(s => s.id);
  if (existingStudentIds.length > 0) {
    await prisma.flashcard.deleteMany({ where: { creatorId: { in: existingStudentIds } } });
    await prisma.pointLedger.deleteMany({ where: { userId: { in: existingStudentIds } } });
    await prisma.mentoringNote.deleteMany({ where: { studentId: { in: existingStudentIds } } });
  }

  // Clean notices from HOD
  const hodUser = await prisma.user.findUnique({ where: { loginId: 'HOD-CSE' } });
  if (hodUser) {
    await prisma.notice.deleteMany({ where: { authorId: hodUser.id } });
  }

  console.log('  ✅ Cleanup complete\n');

  // ══════════════════════════════════════════════════════════════════════════════
  // STEP 1: USERS
  // ══════════════════════════════════════════════════════════════════════════════

  const cseDept = await prisma.department.findUnique({ where: { code: 'CSE' } });
  if (!cseDept) throw new Error('CSE department not found. Run main seed first: npx prisma db seed');

  const dsSubject = await prisma.subject.findUnique({ where: { code: 'CS8391' } });
  const oopSubject = await prisma.subject.findUnique({ where: { code: 'CS8392' } });
  if (!dsSubject || !oopSubject) throw new Error('Subjects not found. Run main seed first.');

  // HOD
  const hod = await prisma.user.upsert({
    where: { loginId: 'HOD-CSE' },
    update: { name: 'Dr. Rajeshkumar S', isHod: true },
    create: {
      loginId: 'HOD-CSE',
      passwordHash: await hashPassword('password123'),
      name: 'Dr. Rajeshkumar S',
      role: 'HOD',
      isHod: true,
      email: 'hod.cse@siet.ac.in',
      departmentId: cseDept.id,
      mustChangePassword: false,
      lastLoginAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
    },
  });
  console.log('✅ HOD:', hod.name);

  // Teacher
  const teacher = await prisma.user.upsert({
    where: { loginId: 'T101' },
    update: { name: 'Mrs. Priya Subramaniam' },
    create: {
      loginId: 'T101',
      passwordHash: await hashPassword('password123'),
      name: 'Mrs. Priya Subramaniam',
      role: 'TEACHER',
      email: 'priya.s@siet.ac.in',
      departmentId: cseDept.id,
      mustChangePassword: false,
      lastLoginAt: new Date(Date.now() - 1 * 60 * 60 * 1000),
    },
  });
  console.log('✅ Teacher:', teacher.name);

  // Students
  const studentData = [
    { loginId: '714024243219', name: 'Vasanth Kumar R', section: 'A', wantsStudyBuddy: true },
    { loginId: '714024243220', name: 'Ananya Krishnaswamy', section: 'A', wantsStudyBuddy: false },
    { loginId: '714024243221', name: 'Mohammed Irfan K', section: 'A', wantsStudyBuddy: true },
  ];

  const students = [];
  for (const sd of studentData) {
    const s = await prisma.user.upsert({
      where: { loginId: sd.loginId },
      update: { name: sd.name },
      create: {
        loginId: sd.loginId,
        passwordHash: await hashPassword('password123'),
        name: sd.name,
        role: 'STUDENT',
        departmentId: cseDept.id,
        year: 3,
        section: sd.section,
        mustChangePassword: false,
        wantsStudyBuddy: sd.wantsStudyBuddy,
        lastLoginAt: new Date(Date.now() - Math.random() * 3 * 60 * 60 * 1000),
      },
    });
    students.push(s);
  }
  console.log(`✅ ${students.length} Students created`);

  // Connect HOD to CSE department
  await prisma.user.update({
    where: { id: hod.id },
    data: { departments: { connect: { id: cseDept.id } } },
  }).catch(() => {});

  // ══════════════════════════════════════════════════════════════════════════════
  // STEP 2: CLASSROOMS & ENROLLMENTS
  // ══════════════════════════════════════════════════════════════════════════════

  const dsClassroom = await prisma.classroom.upsert({
    where: { joinCode: 'DS3CSE' },
    update: { teacherId: teacher.id },
    create: {
      name: 'CS8391 - Data Structures (CSE-A)',
      subjectId: dsSubject.id,
      departmentId: cseDept.id,
      year: 3,
      section: 'A',
      joinCode: 'DS3CSE',
      teacherId: teacher.id,
      bannerColor: '#004d00',
      type: 'OFFICIAL',
      createdById: teacher.id,
    },
  });

  const oopClassroom = await prisma.classroom.upsert({
    where: { joinCode: 'OOP3CS' },
    update: { teacherId: teacher.id },
    create: {
      name: 'CS8392 - Object Oriented Programming (CSE-A)',
      subjectId: oopSubject.id,
      departmentId: cseDept.id,
      year: 3,
      section: 'A',
      joinCode: 'OOP3CS',
      teacherId: teacher.id,
      bannerColor: '#1a3a6b',
      type: 'OFFICIAL',
      createdById: teacher.id,
    },
  });
  console.log('✅ Classrooms: DS3CSE, OOP3CS');

  for (const student of students) {
    for (const cls of [dsClassroom, oopClassroom]) {
      await prisma.enrollment.upsert({
        where: { userId_classroomId: { userId: student.id, classroomId: cls.id } },
        update: {},
        create: { userId: student.id, classroomId: cls.id },
      });
    }
  }
  console.log('✅ Enrollments created');

  // ══════════════════════════════════════════════════════════════════════════════
  // STEP 3: CLASSROOM CONTENT
  // ══════════════════════════════════════════════════════════════════════════════

  // Announcements
  const announcements = [
    { title: '📅 CIA-1 Exam Scheduled for November 7th', content: 'Dear students, the CIA-1 examination for Data Structures (Unit 1 & 2) is scheduled on 07/11/2026 from 9:00 AM to 11:00 AM. Syllabus: Arrays, Linked Lists, Stacks and Queues. All the best!', classroomId: dsClassroom.id, createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) },
    { title: '📤 Assignment 1: Linked List Implementation', content: 'Assignment 1 has been posted. You are required to implement a Doubly Linked List with insert, delete, and reverse operations in C. Submission deadline: 10/11/2026.', classroomId: dsClassroom.id, createdAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000) },
    { title: '📖 Unit 2 Notes Uploaded', content: 'The Unit 2 lecture notes on Stacks, Queues, and their applications have been uploaded. The AI Tutor is enabled for this classroom — feel free to ask doubts!', classroomId: dsClassroom.id, createdAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000) },
    { title: '🧪 OOP Lab: Constructor Overloading Task', content: 'Next week lab session will focus on Constructor Overloading and Copy Constructors in C++. Please come prepared with your lab record.', classroomId: oopClassroom.id, createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000) },
  ];
  for (const ann of announcements) {
    await prisma.announcement.create({ data: { title: ann.title, content: ann.content, authorId: teacher.id, classroomId: ann.classroomId, createdAt: ann.createdAt, updatedAt: ann.createdAt } });
  }
  console.log('✅ 4 Announcements');

  // Notes
  const notesData = [
    { title: 'Unit 1 - Arrays and Linked Lists', description: 'Introduction to linear data structures, array operations, singly linked list, doubly linked list, and circular linked list with C implementations.', fileUrl: '/uploads/demo/unit1-ds.pdf', fileType: 'application/pdf', classroomId: dsClassroom.id, unit: 'Unit 1' },
    { title: 'Unit 2 - Stacks and Queues', description: 'Stack ADT, infix to postfix conversion, queue ADT, circular queue, priority queue and deque with applications.', fileUrl: '/uploads/demo/unit2-ds.pdf', fileType: 'application/pdf', classroomId: dsClassroom.id, unit: 'Unit 2' },
    { title: 'Unit 3 - Trees', description: 'Binary trees, binary search trees, tree traversals, AVL trees and heap data structure.', fileUrl: '/uploads/demo/unit3-ds.pdf', fileType: 'application/pdf', classroomId: dsClassroom.id, unit: 'Unit 3' },
    { title: 'OOP Unit 1 - Classes and Objects', description: 'Introduction to OOP, classes, objects, constructors, destructors, and access specifiers in C++.', fileUrl: '/uploads/demo/oop-unit1.pdf', fileType: 'application/pdf', classroomId: oopClassroom.id, unit: 'Unit 1' },
  ];
  const notes = [];
  for (const n of notesData) {
    const note = await prisma.note.create({ data: { title: n.title, description: n.description, fileUrl: n.fileUrl, fileType: n.fileType, classroomId: n.classroomId, uploaderId: teacher.id, unit: n.unit, status: 'READY', createdAt: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000), updatedAt: new Date() } });
    notes.push(note);
  }
  for (const note of notes.slice(0, 2)) {
    await prisma.noteChunk.createMany({ data: [
      { noteId: note.id, content: `${note.title}: A data structure organizes data for efficient access and update. Arrays use contiguous memory. Linked lists use pointers.`, pageNumber: 1 },
      { noteId: note.id, content: 'Key operations: Insertion, Deletion, Traversal, Search. Array access O(1). Linked list head insertion O(1), search O(n).', pageNumber: 2 },
    ]});
  }
  console.log('✅ 4 Notes + chunks');

  // Questions
  const dsNote = notes[0];
  for (const q of [
    { type: 'MCQ', difficulty: 'EASY', text: 'Which data structure uses LIFO (Last In First Out) principle?', options: JSON.stringify(['Queue', 'Stack', 'Linked List', 'Tree']), correctAnswer: 'Stack', explanation: 'A stack follows LIFO.', topicTag: 'Stack' },
    { type: 'MCQ', difficulty: 'MEDIUM', text: 'Time complexity of inserting at the beginning of a singly linked list?', options: JSON.stringify(['O(n)', 'O(log n)', 'O(1)', 'O(n²)']), correctAnswer: 'O(1)', explanation: 'Only the head pointer is updated.', topicTag: 'Linked List' },
    { type: 'MCQ', difficulty: 'MEDIUM', text: 'Which traversal visits the root node first?', options: JSON.stringify(['Inorder', 'Preorder', 'Postorder', 'Level order']), correctAnswer: 'Preorder', explanation: 'Preorder: Root → Left → Right.', topicTag: 'Trees' },
  ]) {
    await prisma.question.create({ data: { ...q, noteId: dsNote.id, status: 'APPROVED' } });
  }
  console.log('✅ 3 MCQ Questions');

  // Assignments
  const assignment1 = await prisma.assignment.create({ data: { title: 'Assignment 1: Linked List Implementation in C', instructions: 'Implement a Doubly Linked List with insert, delete, reverse, display operations. Submit a .c file.', dueDate: new Date(Date.now() + 9 * 24 * 60 * 60 * 1000), maxMarks: 20, allowLate: false, classroomId: dsClassroom.id, teacherId: teacher.id, aiHelpRule: 'HINTS_ONLY' } });
  await prisma.assignment.create({ data: { title: 'Assignment 2: Stack Applications', instructions: 'Implement: (1) Balanced parenthesis checker, (2) Infix to Postfix conversion. Include test cases.', dueDate: new Date(Date.now() + 16 * 24 * 60 * 60 * 1000), maxMarks: 20, allowLate: true, latePenalty: 10, classroomId: dsClassroom.id, teacherId: teacher.id, aiHelpRule: 'ALLOWED' } });
  await prisma.submission.create({ data: { assignmentId: assignment1.id, studentId: students[0].id, textContent: 'Implemented all DLL operations. Code attached.', status: 'SUBMITTED', submittedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000) } });
  console.log('✅ 2 Assignments + 1 submission');

  // Tests
  const now = new Date();
  const testStart = new Date(now.getTime() + 6 * 24 * 60 * 60 * 1000);
  testStart.setHours(9, 0, 0, 0);
  await prisma.test.create({ data: { title: 'CIA - 1 : Data Structures (Unit 1 & 2)', classroomId: dsClassroom.id, teacherId: teacher.id, durationMins: 90, startTime: testStart, endTime: new Date(testStart.getTime() + 2 * 60 * 60 * 1000), marksPerQuestion: 2, negativeMarking: 0, randomize: true, allAtOnce: true } });

  const pastTestStart = new Date(now.getTime() - 20 * 24 * 60 * 60 * 1000);
  const pastTest = await prisma.test.create({ data: { title: 'Quiz 1 : Linked Lists & Arrays', classroomId: dsClassroom.id, teacherId: teacher.id, durationMins: 30, startTime: pastTestStart, endTime: new Date(pastTestStart.getTime() + 30 * 60 * 1000), marksPerQuestion: 1, negativeMarking: 0, randomize: false, allAtOnce: true } });
  await prisma.testAttempt.create({ data: { testId: pastTest.id, studentId: students[0].id, startTime: pastTestStart, endTime: new Date(pastTestStart.getTime() + 25 * 60 * 1000), status: 'SUBMITTED', score: 8 } });
  console.log('✅ 2 Tests (1 upcoming, 1 past with score)');

  // Marks
  let marksScheme = await prisma.subjectMarksScheme.findUnique({ where: { subjectId: dsSubject.id }, include: { components: true } });
  if (!marksScheme) {
    marksScheme = await prisma.subjectMarksScheme.create({ data: { subjectId: dsSubject.id, totalMaxMarks: 100, components: { create: [ { name: 'CIA 1', maxMarks: 30, weightage: 30 }, { name: 'CIA 2', maxMarks: 30, weightage: 30 }, { name: 'Assignment', maxMarks: 20, weightage: 20 }, { name: 'Attendance', maxMarks: 20, weightage: 20 } ] } }, include: { components: true } });
  }
  const components = marksScheme.components;
  const markValues = [[26, 24, 18, 19], [22, 20, 16, 17], [18, 15, null, 16]];
  for (let si = 0; si < students.length; si++) {
    for (let ci = 0; ci < components.length; ci++) {
      const v = markValues[si][ci];
      if (v === null) continue;
      await prisma.studentMark.upsert({ where: { componentId_studentId_classroomId: { componentId: components[ci].id, studentId: students[si].id, classroomId: dsClassroom.id } }, update: { marks: v }, create: { componentId: components[ci].id, studentId: students[si].id, classroomId: dsClassroom.id, marks: v } });
    }
  }
  console.log('✅ Marks scheme + student marks');

  // Attendance (5 sessions)
  for (const dayOffset of [-25, -20, -15, -10, -5]) {
    const mDate = new Date(); mDate.setDate(mDate.getDate() + dayOffset); mDate.setHours(10, 0, 0, 0);
    const meeting = await prisma.meeting.create({ data: { title: `DS Lecture ${Math.abs(dayOffset / 5) + 1}`, classroomId: dsClassroom.id, teacherId: teacher.id, scheduledFor: mDate, status: 'COMPLETED', roomName: `ds-${Date.now()}-${dayOffset}` } });
    const attends = [true, dayOffset !== -10, [-25, -20, -5].includes(dayOffset)];
    for (let si = 0; si < students.length; si++) {
      if (attends[si]) {
        await prisma.attendance.create({ data: { meetingId: meeting.id, studentId: students[si].id, joinTime: mDate, leaveTime: new Date(mDate.getTime() + 50 * 60 * 1000), durationMins: 50 } });
      }
    }
  }
  console.log('✅ 5 Attendance sessions');

  // Flashcards (5 per student)
  const flashcardsData = [
    { front: 'What is a Stack?', back: 'A linear data structure following LIFO. Elements inserted and removed from the top.', type: 'CONCEPT' },
    { front: 'Time complexity of Binary Search?', back: 'O(log n) — halves the search space each step.', type: 'FORMULA' },
    { front: 'DLL vs SLL', back: 'DLL has both next and prev pointers. SLL only has next.', type: 'CONCEPT' },
    { front: 'What is a Queue?', back: 'FIFO data structure. Elements enter at rear, leave from front.', type: 'CONCEPT' },
    { front: 'Inorder traversal of BST', back: 'Left → Root → Right. Always produces sorted output.', type: 'TERM' },
  ];
  for (const student of students) {
    for (const fc of flashcardsData) {
      await prisma.flashcard.create({ data: { front: fc.front, back: fc.back, type: fc.type, creatorId: student.id, nextReview: new Date(Date.now() - 60 * 60 * 1000), interval: 1, ease: 2.5, repetitions: 1 } });
    }
  }
  console.log('✅ 15 Flashcards (5 per student)');

  // Points
  await prisma.pointLedger.createMany({ data: [
    { userId: students[0].id, points: 50, reason: 'Submitted Assignment 1 on time' },
    { userId: students[0].id, points: 30, reason: 'Completed Quiz 1 — Score 8/10' },
    { userId: students[0].id, points: 20, reason: 'First 5 flashcards reviewed' },
    { userId: students[1].id, points: 30, reason: 'Completed Quiz 1 — Score 6/10' },
    { userId: students[1].id, points: 20, reason: 'First flashcard set created' },
    { userId: students[2].id, points: 15, reason: 'Joined classroom' },
  ]});
  console.log('✅ Point ledger');

  // Exam countdown
  const existingExam = await prisma.exam.findFirst({ where: { title: 'Anna University End Semester Examination 2026' } });
  if (!existingExam) {
    await prisma.exam.create({ data: { title: 'Anna University End Semester Examination 2026', description: 'III Year CSE — End Semester Examinations.', date: new Date('2026-11-25T09:00:00.000Z') } });
  }
  console.log('✅ End Semester Exam');

  // Doubt Wall
  const doubtPost = await prisma.doubtWallPost.create({ data: { classroomId: dsClassroom.id, studentId: students[1].id, title: 'Confused about circular queue implementation', content: 'How do we differentiate between full and empty in a circular queue?', upvotes: 4 } });
  await prisma.doubtWallReply.create({ data: { postId: doubtPost.id, authorId: teacher.id, content: 'Keep one slot empty. Full: (rear+1)%size == front. Empty: front == rear. Or use a count variable.', isAccepted: true, upvotes: 6 } });
  console.log('✅ Doubt wall');

  // Mentoring
  await prisma.mentoringNote.create({ data: { studentId: students[2].id, mentorId: teacher.id, notes: 'Mohammed Irfan — attendance concerns (60%). Advised to attend regularly. Needs to focus on Unit 2.' } });
  console.log('✅ Mentoring note');

  // Notices
  await prisma.notice.create({ data: { title: '🏆 TechFest 2026 — Registration Open', content: 'Annual Technical Symposium on 15th Nov 2026. Events: Code Sprint, Paper Presentation, Project Expo, Robotics. Free for all SIET students.', departmentId: cseDept.id, year: 3, authorId: hod.id, eventDate: new Date('2026-11-15T09:00:00.000Z'), registrationLink: 'https://techfest.siet.ac.in' } });
  await prisma.notice.create({ data: { title: '📢 End Semester Hall Ticket Distribution', content: 'Hall tickets for Anna University End Sem (Nov 2026) available from 20th Nov. Clear all dues first.', departmentId: cseDept.id, authorId: hod.id, eventDate: new Date('2026-11-20T09:00:00.000Z') } });
  console.log('✅ 2 Notices');

  // Doubt ticket
  await prisma.doubtTicket.create({ data: { classroomId: dsClassroom.id, studentId: students[0].id, question: 'What is the difference between BFS and DFS?', botContext: 'Unit 3 - Trees', status: 'RESOLVED', teacherReply: 'BFS uses queue (level-by-level). DFS uses stack/recursion (depth-first).' } });
  console.log('✅ Doubt ticket');

  // ══════════════════════════════════════════════════════════════════════════════
  console.log('\n🎉 Demo seed complete!\n');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('LOGIN CREDENTIALS (password: password123)');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🏢 HOD       → HOD-CSE');
  console.log('👨‍🏫 Teacher   → T101');
  console.log('🎓 Student 1 → 714024243219  (Vasanth Kumar R)');
  console.log('🎓 Student 2 → 714024243220  (Ananya Krishnaswamy)');
  console.log('🎓 Student 3 → 714024243221  (Mohammed Irfan K)');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📚 2 Classrooms · 4 Notes · 2 Assignments · 2 Tests');
  console.log('📊 5 Attendance sessions · 15 Flashcards · 100+50+15 XP');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
}

main()
  .catch((e) => { console.error('❌ Demo seed failed:', e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
