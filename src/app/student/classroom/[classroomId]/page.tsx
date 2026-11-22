import { prisma } from '@/lib/prisma';
import { getUser } from '@/lib/auth';
import Link from 'next/link';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ClassroomStream } from '@/components/classroom/ClassroomStream';
import {
  UserCheck,
  FileText,
  Download,
  ClipboardList,
  AlarmClock,
  CheckCircle2,
  Layers,
  Brain,
  FlaskConical,
  Clock,
  Calendar,
  BookOpen,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';

export const instant = false;

export default async function StudentClassroomPage({ params }: { params: Promise<{ classroomId: string }> }) {
  const { classroomId } = await params;
  const payload = await getUser();
  if (!payload || payload.role !== 'STUDENT') {
    return <div className="p-8">Access Denied: Please log in as a student.</div>;
  }

  const enrollment = await prisma.enrollment.findFirst({
    where: { classroomId, userId: payload.userId },
    include: {
      classroom: {
        include: {
          subject: true,
          teacher: { select: { id: true, name: true, email: true } },
          classRep: { select: { id: true, name: true } },
          notes: { orderBy: { createdAt: 'desc' } },
          assignments: { orderBy: { dueDate: 'asc' } },
          tests: { orderBy: { startTime: 'asc' } },
          announcements: {
            include: { author: { select: { id: true, name: true, role: true } } },
            orderBy: { createdAt: 'desc' },
          },
          quizzes: { orderBy: { createdAt: 'desc' }, take: 5 },
        },
      },
    },
  });

  if (!enrollment) {
    return (
      <div className="p-8 max-w-lg mx-auto text-center space-y-4">
        <h2 className="text-xl font-bold text-foreground">Access Denied</h2>
        <p className="text-sm text-muted-foreground">You are not enrolled in this classroom.</p>
        <Link href="/student/classrooms" className="text-primary hover:underline font-medium inline-block text-sm">
          Return to My Classrooms
        </Link>
      </div>
    );
  }

  const cls = enrollment.classroom;
  const isClassRep = cls.classRepId === payload.userId;
  const now = new Date();

  // Fetch flashcards created by this student (from personal deck, related to notes here)
  const flashcards = await prisma.flashcard.findMany({
    where: { creatorId: payload.userId },
    orderBy: { nextReview: 'asc' },
    take: 10,
  });

  const dueFlashcards = flashcards.filter(f => new Date(f.nextReview) <= now);

  // Get test attempts by this student for tests in this classroom
  const testAttempts = await prisma.testAttempt.findMany({
    where: {
      studentId: payload.userId,
      testId: { in: cls.tests.map(t => t.id) },
    },
  });
  const attemptedTestIds = new Set(testAttempts.map(a => a.testId));

  // Categorize tests
  const upcomingTests = cls.tests.filter(t => new Date(t.startTime) > now);
  const liveTests = cls.tests.filter(t => new Date(t.startTime) <= now && new Date(t.endTime) > now);
  const pastTests = cls.tests.filter(t => new Date(t.endTime) <= now);

  // Assignment submissions by student
  const submissions = await prisma.submission.findMany({
    where: {
      studentId: payload.userId,
      assignmentId: { in: cls.assignments.map(a => a.id) },
    },
  });
  const submittedAssignmentIds = new Set(submissions.map(s => s.assignmentId));

  return (
    <div className="flex flex-col bg-background min-h-full">
      {/* Class Representative Banner */}
      {isClassRep && (
        <div className="bg-amber-100 border-b border-amber-300 px-6 py-2.5 text-xs text-amber-900 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              You are the designated <strong>Class Representative</strong> for this classroom. You have permission to post announcements.
            </span>
          </div>
          <Badge variant="secondary" className="bg-amber-200 text-amber-900 border-amber-400 text-2xs">
            Class Rep
          </Badge>
        </div>
      )}

      {/* Live Test Alert Banner */}
      {liveTests.length > 0 && (
        <div className="bg-destructive/10 border-b border-destructive/30 px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-2.5 w-2.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-destructive opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-destructive" />
            </span>
            <div>
              <p className="text-sm font-bold text-foreground">🔴 Live Exam Now: {liveTests[0].title}</p>
              <p className="text-xs text-muted-foreground">Ends at {new Date(liveTests[0].endTime).toLocaleTimeString()}</p>
            </div>
          </div>
          <Button size="sm" variant="destructive" render={<Link href={`/student/tests/${liveTests[0].id}`} className="gap-1.5 text-xs" />}>
            <AlarmClock className="h-3.5 w-3.5" /> Enter Exam Now
          </Button>
        </div>
      )}

      <main className="flex-1 p-6 md:p-8 max-w-7xl mx-auto w-full space-y-6">
        {/* Classroom Header */}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <Badge variant={cls.type === 'OFFICIAL' ? 'default' : 'secondary'} className="text-2xs font-semibold">
                {cls.type === 'OFFICIAL' ? 'Official Curriculum' : 'Extra Class'}
              </Badge>
              {cls.category && (
                <Badge variant="outline" className="text-2xs text-primary">{cls.category}</Badge>
              )}
              {isClassRep && (
                <Badge variant="secondary" className="gap-1 text-2xs bg-amber-100 text-amber-800 border-amber-300">
                  <UserCheck className="h-3 w-3" /> Class Representative
                </Badge>
              )}
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground">{cls.name}</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {cls.subject.name} ({cls.subject.code}) · Taught by <strong>{cls.teacher.name}</strong>
            </p>
          </div>
          {/* Quick Stats Row */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="text-center px-3 py-1.5 bg-muted rounded-lg">
              <p className="text-xs font-bold text-foreground">{cls.notes.filter(n => n.status === 'READY').length}</p>
              <p className="text-3xs text-muted-foreground">Notes</p>
            </div>
            <div className="text-center px-3 py-1.5 bg-muted rounded-lg">
              <p className="text-xs font-bold text-foreground">{cls.assignments.length}</p>
              <p className="text-3xs text-muted-foreground">Assignments</p>
            </div>
            <div className="text-center px-3 py-1.5 bg-muted rounded-lg">
              <p className="text-xs font-bold text-foreground">{cls.tests.length}</p>
              <p className="text-3xs text-muted-foreground">Tests</p>
            </div>
          </div>
        </div>

        <Tabs defaultValue="stream" className="w-full">
          <TabsList className="mb-4 flex flex-wrap h-auto gap-1 p-1">
            <TabsTrigger value="stream">Stream</TabsTrigger>
            <TabsTrigger value="notes">
              Notes & Materials
              {cls.notes.filter(n => n.status === 'READY').length > 0 && (
                <span className="ml-1.5 bg-primary text-primary-foreground text-3xs rounded-full px-1.5 py-0.5 font-bold">
                  {cls.notes.filter(n => n.status === 'READY').length}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="assignments">
              Assignments
              {cls.assignments.length > 0 && (
                <span className="ml-1.5 bg-primary text-primary-foreground text-3xs rounded-full px-1.5 py-0.5 font-bold">
                  {cls.assignments.length}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="tests">
              Tests
              {liveTests.length > 0 && (
                <span className="ml-1.5 bg-destructive text-white text-3xs rounded-full px-1.5 py-0.5 font-bold animate-pulse">
                  LIVE
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="flashcards">Flashcards</TabsTrigger>
          </TabsList>

          {/* ─── STREAM TAB ─── */}
          <TabsContent value="stream" className="space-y-4">
            <ClassroomStream
              classroomId={cls.id}
              initialAnnouncements={cls.announcements}
              canPost={isClassRep}
              isClassRep={isClassRep}
              userRoleName={isClassRep ? 'Class Representative' : 'Student'}
            />
          </TabsContent>

          {/* ─── NOTES TAB ─── */}
          <TabsContent value="notes">
            {cls.notes.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="p-10 text-center space-y-2">
                  <BookOpen className="h-8 w-8 mx-auto opacity-30" />
                  <p className="text-sm font-semibold text-foreground">No notes uploaded yet</p>
                  <p className="text-xs text-muted-foreground">Your teacher will upload lecture notes here. You can also use the AI Tutor for study help!</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {/* Group by unit */}
                {Array.from(new Set(cls.notes.map(n => n.unit || 'General'))).map(unit => (
                  <div key={unit} className="space-y-2">
                    <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{unit}</h3>
                    {cls.notes.filter(n => (n.unit || 'General') === unit).map(note => (
                      <Card key={note.id} className="border hover:shadow-sm transition-shadow">
                        <CardContent className="p-4 flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${
                              note.status === 'READY' ? 'bg-green-100 text-green-700' :
                              note.status === 'PROCESSING' ? 'bg-amber-100 text-amber-700' :
                              'bg-red-100 text-red-700'
                            }`}>
                              <FileText className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-sm text-foreground truncate">{note.title}</p>
                              {note.description && (
                                <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{note.description}</p>
                              )}
                              <div className="flex items-center gap-2 mt-1">
                                <Badge
                                  variant="outline"
                                  className={`text-3xs ${
                                    note.status === 'READY' ? 'text-green-700 border-green-300 bg-green-50' :
                                    note.status === 'PROCESSING' ? 'text-amber-700 border-amber-300 bg-amber-50' :
                                    'text-red-700 border-red-300 bg-red-50'
                                  }`}
                                >
                                  {note.status === 'READY' ? '✓ AI Ready' : note.status === 'PROCESSING' ? '⏳ Processing' : '⚠ Failed'}
                                </Badge>
                                <span className="text-3xs text-muted-foreground">
                                  {new Date(note.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {note.status === 'READY' && (
                              <Link href={`/student/ai-tutor?noteId=${note.id}`}>
                                <Button size="sm" variant="outline" className="h-8 text-2xs gap-1.5 text-primary border-primary/40 hover:bg-primary/5">
                                  <Brain className="h-3 w-3" /> Ask AI
                                </Button>
                              </Link>
                            )}
                            <a href={note.fileUrl} target="_blank" rel="noopener noreferrer">
                              <Button size="sm" variant="secondary" className="h-8 text-2xs gap-1.5">
                                <Download className="h-3 w-3" /> Download
                              </Button>
                            </a>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* ─── ASSIGNMENTS TAB ─── */}
          <TabsContent value="assignments">
            {cls.assignments.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="p-10 text-center space-y-2">
                  <ClipboardList className="h-8 w-8 mx-auto opacity-30" />
                  <p className="text-sm font-semibold text-foreground">No assignments yet</p>
                  <p className="text-xs text-muted-foreground">Assignments from your teacher will appear here.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {cls.assignments.map(a => {
                  const isDue = new Date(a.dueDate) < now;
                  const isSubmitted = submittedAssignmentIds.has(a.id);
                  return (
                    <Card key={a.id} className={`border ${isDue && !isSubmitted ? 'border-destructive/40 bg-destructive/5' : ''}`}>
                      <CardContent className="p-4 flex items-start justify-between gap-4">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                            isSubmitted ? 'bg-green-100 text-green-700' :
                            isDue ? 'bg-destructive/10 text-destructive' :
                            'bg-primary/10 text-primary'
                          }`}>
                            {isSubmitted ? <CheckCircle2 className="h-4 w-4" /> : isDue ? <AlertTriangle className="h-4 w-4" /> : <ClipboardList className="h-4 w-4" />}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-foreground">{a.title}</p>
                            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{a.instructions}</p>
                            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                              <div className="flex items-center gap-1 text-3xs text-muted-foreground">
                                <Calendar className="h-3 w-3" />
                                Due: {new Date(a.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                              </div>
                              <span className="text-3xs text-muted-foreground">· Max: {a.maxMarks} marks</span>
                              {a.allowLate && <Badge variant="outline" className="text-3xs text-amber-700 border-amber-300 bg-amber-50">Late submissions allowed</Badge>}
                              {a.aiHelpRule !== 'OFF' && <Badge variant="outline" className="text-3xs text-primary/80 border-primary/30 bg-primary/5">AI Help: {a.aiHelpRule === 'ALLOWED' ? 'Enabled' : 'Hints Only'}</Badge>}
                            </div>
                          </div>
                        </div>
                        <div className="shrink-0">
                          {isSubmitted ? (
                            <Badge variant="outline" className="text-2xs text-green-700 border-green-300 bg-green-50">
                              ✓ Submitted
                            </Badge>
                          ) : (
                            <Button size="sm" variant={isDue ? 'outline' : 'default'} className={`h-8 text-2xs gap-1.5 ${isDue ? 'border-destructive text-destructive hover:bg-destructive/5' : ''}`}>
                              <ArrowRight className="h-3 w-3" /> Submit
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* ─── TESTS TAB ─── */}
          <TabsContent value="tests">
            {cls.tests.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="p-10 text-center space-y-2">
                  <FlaskConical className="h-8 w-8 mx-auto opacity-30" />
                  <p className="text-sm font-semibold text-foreground">No tests scheduled</p>
                  <p className="text-xs text-muted-foreground">Upcoming class tests and CIA examinations will appear here.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {liveTests.length > 0 && (
                  <div>
                    <h3 className="text-xs font-bold text-destructive uppercase tracking-wider mb-2">🔴 Live Now</h3>
                    {liveTests.map(t => (
                      <Card key={t.id} className="border-destructive/40 bg-destructive/5">
                        <CardContent className="p-4 flex items-center justify-between">
                          <div>
                            <p className="font-bold text-sm text-foreground">{t.title}</p>
                            <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                              <Clock className="h-3.5 w-3.5" /> {t.durationMins} minutes
                              <span>· Ends {new Date(t.endTime).toLocaleTimeString()}</span>
                            </div>
                          </div>
                          <Button size="sm" variant="destructive" render={<Link href={`/student/tests/${t.id}`} className="gap-1.5 text-xs" />}>
                            <AlarmClock className="h-3.5 w-3.5" /> Enter Now
                          </Button>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
                {upcomingTests.length > 0 && (
                  <div>
                    <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">Upcoming</h3>
                    <div className="space-y-2">
                      {upcomingTests.map(t => (
                        <Card key={t.id} className="border">
                          <CardContent className="p-4 flex items-center justify-between">
                            <div>
                              <p className="font-semibold text-sm text-foreground">{t.title}</p>
                              <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground flex-wrap">
                                <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{new Date(t.startTime).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                                <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{new Date(t.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                <span>· {t.durationMins} mins</span>
                                <span>· {t.marksPerQuestion} mark/Q</span>
                                {t.negativeMarking > 0 && <Badge variant="outline" className="text-3xs text-destructive border-destructive/40">−{t.negativeMarking} penalty</Badge>}
                                {t.randomize && <Badge variant="outline" className="text-3xs">Randomized</Badge>}
                              </div>
                            </div>
                            <Badge variant="secondary" className="text-2xs shrink-0">Upcoming</Badge>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}
                {pastTests.length > 0 && (
                  <div>
                    <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">Completed</h3>
                    <div className="space-y-2">
                      {pastTests.map(t => {
                        const attempt = testAttempts.find(a => a.testId === t.id);
                        return (
                          <Card key={t.id} className="border opacity-80">
                            <CardContent className="p-4 flex items-center justify-between">
                              <div>
                                <p className="font-semibold text-sm text-foreground">{t.title}</p>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  {new Date(t.endTime).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} · {t.durationMins} mins
                                </p>
                              </div>
                              {attempt ? (
                                <div className="text-right">
                                  <p className="text-sm font-bold text-green-700">{attempt.score !== null ? `${attempt.score} pts` : 'Pending'}</p>
                                  <p className="text-3xs text-muted-foreground">{attempt.status}</p>
                                </div>
                              ) : (
                                <Badge variant="outline" className="text-2xs text-muted-foreground">Not Attempted</Badge>
                              )}
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          {/* ─── FLASHCARDS TAB ─── */}
          <TabsContent value="flashcards">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-foreground">Your Flashcard Deck</p>
                  <p className="text-xs text-muted-foreground">
                    {flashcards.length} cards · <span className={dueFlashcards.length > 0 ? 'text-amber-600 font-semibold' : 'text-green-600'}>{dueFlashcards.length} due for review</span>
                  </p>
                </div>
                <Link href="/student/flashcards">
                  <Button size="sm" className="gap-1.5 text-xs">
                    <Layers className="h-3.5 w-3.5" /> Review All Flashcards
                  </Button>
                </Link>
              </div>

              {flashcards.length === 0 ? (
                <Card className="border-dashed">
                  <CardContent className="p-10 text-center space-y-2">
                    <Layers className="h-8 w-8 mx-auto opacity-30" />
                    <p className="text-sm font-semibold text-foreground">No flashcards yet</p>
                    <p className="text-xs text-muted-foreground">Flashcards are auto-generated from uploaded notes. Visit the Study Space to create personal decks.</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {flashcards.slice(0, 6).map(fc => (
                    <Card key={fc.id} className={`border ${new Date(fc.nextReview) <= now ? 'border-amber-300 bg-amber-50/30' : ''}`}>
                      <CardHeader className="pb-1 pt-3 px-4">
                        <div className="flex items-center justify-between">
                          <Badge variant="outline" className="text-3xs">{fc.type}</Badge>
                          {new Date(fc.nextReview) <= now && (
                            <Badge variant="outline" className="text-3xs text-amber-700 border-amber-300 bg-amber-50">Due</Badge>
                          )}
                        </div>
                        <CardTitle className="text-xs font-semibold text-foreground mt-1 line-clamp-2">{fc.front}</CardTitle>
                      </CardHeader>
                      <CardContent className="px-4 pb-3">
                        <p className="text-xs text-muted-foreground line-clamp-2">{fc.back}</p>
                        <div className="flex items-center gap-2 mt-2 text-3xs text-muted-foreground">
                          <span>Ease: {fc.ease.toFixed(1)}</span>
                          <span>·</span>
                          <span>Reps: {fc.repetitions}</span>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
              {flashcards.length > 6 && (
                <p className="text-center text-xs text-muted-foreground">
                  Showing 6 of {flashcards.length} cards. <Link href="/student/flashcards" className="text-primary hover:underline">View all →</Link>
                </p>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
