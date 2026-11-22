import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('\n=== ALL CLASSROOMS ===');
  const classrooms = await prisma.classroom.findMany({
    include: {
      subject: true,
      teacher: { select: { name: true } },
      _count: { select: { enrollments: true, notes: true, tests: true, assignments: true, announcements: true } },
    },
    orderBy: { createdAt: 'asc' },
  });

  for (const c of classrooms) {
    console.log(`ID: ${c.id}`);
    console.log(`  Name: ${c.name} | Code: ${c.joinCode} | Sec: ${c.section} | Year: ${c.year}`);
    console.log(`  Subject: ${c.subject.name} (${c.subject.code}) | Teacher: ${c.teacher.name}`);
    console.log(`  Enrolled: ${c._count.enrollments} | Notes: ${c._count.notes} | Tests: ${c._count.tests} | Assignments: ${c._count.assignments} | Announcements: ${c._count.announcements}`);
    console.log(`  Created: ${c.createdAt.toISOString()}`);
    console.log('');
  }

  console.log('\n=== ALL USERS ===');
  const users = await prisma.user.findMany({
    select: { id: true, loginId: true, name: true, role: true, year: true, section: true },
    orderBy: { role: 'asc' },
  });
  for (const u of users) {
    console.log(`  ${u.role.padEnd(8)} | ${u.loginId.padEnd(16)} | ${u.name} | Y${u.year ?? '-'} Sec ${u.section ?? '-'}`);
  }

  console.log('\n=== ALL ENROLLMENTS ===');
  const enrollments = await prisma.enrollment.findMany({
    include: {
      user: { select: { loginId: true, name: true } },
      classroom: { select: { name: true, joinCode: true } },
    },
  });
  for (const e of enrollments) {
    console.log(`  ${e.user.loginId.padEnd(16)} enrolled in ${e.classroom.name} (${e.classroom.joinCode})`);
  }

  console.log(`\nTotal: ${classrooms.length} classrooms, ${users.length} users, ${enrollments.length} enrollments`);

  await prisma.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
