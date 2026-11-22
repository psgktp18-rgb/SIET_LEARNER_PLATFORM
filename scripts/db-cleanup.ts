import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🧹 Cleaning up duplicate/stale data...\n');

  // 1. Old classrooms that predate our demo seed — they have 0 data, just noise
  const staleClassroomCodes = ['DSA-01', 'OOP-02', 'KMUDCZ'];

  for (const code of staleClassroomCodes) {
    const cls = await prisma.classroom.findUnique({ where: { joinCode: code } });
    if (cls) {
      // Remove enrollments first (cascade should handle but being explicit)
      await prisma.enrollment.deleteMany({ where: { classroomId: cls.id } });
      await prisma.classroom.delete({ where: { id: cls.id } });
      console.log(`  ✅ Deleted stale classroom: ${cls.name} (${code})`);
    } else {
      console.log(`  ⏭️  Classroom ${code} not found, skipping.`);
    }
  }

  // 2. Stale teacher "fm" (loginId: 12) — not part of our demo
  const staleTeacher = await prisma.user.findUnique({ where: { loginId: '12' } });
  if (staleTeacher) {
    // Check no classrooms reference this teacher
    const teacherClassrooms = await prisma.classroom.count({ where: { teacherId: staleTeacher.id } });
    if (teacherClassrooms === 0) {
      await prisma.user.delete({ where: { id: staleTeacher.id } });
      console.log(`  ✅ Deleted stale teacher: ${staleTeacher.name} (loginId: 12)`);
    } else {
      console.log(`  ⚠️  Stale teacher "fm" still owns ${teacherClassrooms} classrooms, skipping.`);
    }
  }

  // 3. Fix HOD name (seed used upsert, so if HOD-CSE existed from earlier it kept old name)
  await prisma.user.update({
    where: { loginId: 'HOD-CSE' },
    data: { name: 'Dr. Rajeshkumar S' },
  }).catch(() => {});

  // 4. Fix Teacher name
  await prisma.user.update({
    where: { loginId: 'T101' },
    data: { name: 'Mrs. Priya Subramaniam' },
  }).catch(() => {});

  // 5. Fix student 1 name
  await prisma.user.update({
    where: { loginId: '714024243219' },
    data: { name: 'Vasanth Kumar R' },
  }).catch(() => {});

  console.log('\n✅ Cleanup complete! Running audit...\n');

  // Quick post-cleanup audit
  const classrooms = await prisma.classroom.findMany({
    include: { subject: true, _count: { select: { enrollments: true } } },
  });
  console.log('Remaining classrooms:');
  for (const c of classrooms) {
    console.log(`  ${c.joinCode} | ${c.name} | ${c._count.enrollments} students`);
  }

  const users = await prisma.user.findMany({
    select: { loginId: true, name: true, role: true },
    orderBy: { role: 'asc' },
  });
  console.log('\nRemaining users:');
  for (const u of users) {
    console.log(`  ${u.role.padEnd(8)} | ${u.loginId.padEnd(16)} | ${u.name}`);
  }

  await prisma.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
