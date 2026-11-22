import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🔧 Seeding remaining items (notices + doubt ticket)...');

  const cseDept = await prisma.department.findUnique({ where: { code: 'CSE' } });
  const hod = await prisma.user.findUnique({ where: { loginId: 'HOD-CSE' } });
  const student1 = await prisma.user.findUnique({ where: { loginId: '714024243219' } });
  const dsClassroom = await prisma.classroom.findUnique({ where: { joinCode: 'DS3CSE' } });

  if (!cseDept || !hod || !student1 || !dsClassroom) {
    throw new Error('Missing prerequisite data. Run seed-demo.ts first.');
  }

  // Clean existing notices from HOD (idempotent)
  await prisma.notice.deleteMany({ where: { authorId: hod.id } });
  await prisma.doubtTicket.deleteMany({ where: { classroomId: dsClassroom.id, studentId: student1.id } });

  await prisma.notice.create({
    data: {
      title: '🏆 TechFest 2026 — Registration Open',
      content: 'Annual Technical Symposium on 15th Nov 2026. Events: Code Sprint, Paper Presentation, Project Expo, Robotics. Free for all SIET students.',
      departmentId: cseDept.id,
      year: 3,
      authorId: hod.id,
      eventDate: new Date('2026-11-15T09:00:00.000Z'),
      registrationLink: 'https://techfest.siet.ac.in',
    },
  });
  console.log('✅ Notice 1: TechFest');

  await prisma.notice.create({
    data: {
      title: '📢 End Semester Hall Ticket Distribution',
      content: 'Hall tickets for Anna University End Sem (Nov 2026) available from 20th Nov. Clear all dues first.',
      departmentId: cseDept.id,
      authorId: hod.id,
      eventDate: new Date('2026-11-20T09:00:00.000Z'),
    },
  });
  console.log('✅ Notice 2: Hall Tickets');

  await prisma.doubtTicket.create({
    data: {
      classroomId: dsClassroom.id,
      studentId: student1.id,
      question: 'What is the difference between BFS and DFS?',
      botContext: 'Unit 3 - Trees',
      status: 'RESOLVED',
      teacherReply: 'BFS uses queue (level-by-level). DFS uses stack/recursion (depth-first).',
    },
  });
  console.log('✅ Doubt ticket');

  console.log('\n🎉 All remaining items seeded successfully!');
  await prisma.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
