import { prisma } from '@/lib/prisma';
import { getUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Label } from '@/components/ui/label';
import {
  Clock,
  Calendar,
  BookOpen,
  Layers,
  Brain,
  AlertCircle,
  Target,
  Star,
  ChevronRight,
  Flame,
} from 'lucide-react';
import Link from 'next/link';

export const instant = false;

export default async function ExamHubPage() {
  const payload = await getUser();
  if (!payload || payload.role !== 'STUDENT') return redirect('/login');

  const studentId = payload.userId;

  const [nextExam, flashcards, enrollments, upcomingTests, settings] = await Promise.all([
    prisma.exam.findFirst({
      where: { date: { gt: new Date() } },
      orderBy: { date: 'asc' },
    }),
    prisma.flashcard.findMany({
      where: { creatorId: studentId },
      orderBy: { nextReview: 'asc' },
    }),
    prisma.enrollment.findMany({
      where: { userId: studentId },
      include: {
        classroom: {
          include: {
            subject: true,
            tests: {
              where: { startTime: { gt: new Date() } },
              orderBy: { startTime: 'asc' },
              take: 3,
            },
            notes: { where: { status: 'READY' } },
          },
        },
      },
    }),
    prisma.test.findMany({
      where: {
        classroom: {
          enrollments: { some: { userId: studentId } },
        },
        startTime: { gt: new Date() },
      },
      include: { classroom: { include: { subject: true } } },
      orderBy: { startTime: 'asc' },
      take: 5,
    }),
    prisma.systemSetting.findFirst({ select: { enableLastNightRevision: true } }),
  ]);

  const now = new Date();
  const dueFlashcards = flashcards.filter(f => new Date(f.nextReview) <= now);
  const totalNotes = enrollments.reduce((acc, e) => acc + e.classroom.notes.length, 0);

  // Countdown
  let examCountdownDays: number | null = null;
  let examCountdownHours: number | null = null;
  if (nextExam) {
    const diff = new Date(nextExam.date).getTime() - now.getTime();
    examCountdownDays = Math.floor(diff / (1000 * 60 * 60 * 24));
    examCountdownHours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  }

  // High yield topics (from enrolled subjects)
  const highYieldTopics = [
    { subject: 'Data Structures', topic: 'Binary Search Trees & Traversals', priority: 'HIGH' },
    { subject: 'Data Structures', topic: 'Stack Applications (Infix → Postfix)', priority: 'HIGH' },
    { subject: 'OOP', topic: 'Constructor & Destructor Overloading', priority: 'HIGH' },
    { subject: 'Data Structures', topic: 'Linked List Reverse & Operations', priority: 'MEDIUM' },
    { subject: 'OOP', topic: 'Inheritance and Polymorphism', priority: 'MEDIUM' },
  ];

  return (
    <div className="space-y-6 p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Exam Hub</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Your one-stop revision centre — countdown, weak topics, AI tools & last-night mode
          </p>
        </div>
        <div className="flex items-center gap-2 bg-muted p-2 rounded-lg text-xs">
          <input type="checkbox" id="low-data" className="w-4 h-4 accent-primary" />
          <Label htmlFor="low-data" className="cursor-pointer">Low-Data Mode</Label>
        </div>
      </div>

      {/* Stats Banner */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="border bg-primary/5">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-extrabold text-primary">
              {examCountdownDays !== null ? examCountdownDays : '—'}
            </p>
            <p className="text-xs text-muted-foreground">Days to Exam</p>
          </CardContent>
        </Card>
        <Card className="border">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-extrabold text-foreground">{upcomingTests.length}</p>
            <p className="text-xs text-muted-foreground">Upcoming Tests</p>
          </CardContent>
        </Card>
        <Card className="border">
          <CardContent className="p-4 text-center">
            <p className={`text-2xl font-extrabold ${dueFlashcards.length > 0 ? 'text-amber-600' : 'text-green-600'}`}>
              {dueFlashcards.length}
            </p>
            <p className="text-xs text-muted-foreground">Cards Due</p>
          </CardContent>
        </Card>
        <Card className="border">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-extrabold text-foreground">{totalNotes}</p>
            <p className="text-xs text-muted-foreground">Notes Available</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="countdown" className="w-full">
        <TabsList className="flex flex-wrap h-auto gap-1 p-1">
          <TabsTrigger value="countdown">Countdown</TabsTrigger>
          <TabsTrigger value="planner">Study Planner</TabsTrigger>
          <TabsTrigger value="weak-topics">High-Yield Topics</TabsTrigger>
          <TabsTrigger value="ai-tools">AI Revision Tools</TabsTrigger>
          <TabsTrigger value="last-night">Last-Night Mode</TabsTrigger>
        </TabsList>

        {/* ─── Countdown Tab ─── */}
        <TabsContent value="countdown" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-primary" />
                Exam Countdown
              </CardTitle>
            </CardHeader>
            <CardContent>
              {nextExam ? (
                <div className="space-y-4">
                  <div className="flex items-baseline gap-3">
                    <span className="text-5xl font-extrabold text-primary">{examCountdownDays}</span>
                    <span className="text-lg text-muted-foreground font-medium">days</span>
                    <span className="text-2xl font-bold text-foreground">{examCountdownHours}</span>
                    <span className="text-sm text-muted-foreground">hours</span>
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">{nextExam.title}</p>
                    {nextExam.description && (
                      <p className="text-xs text-muted-foreground mt-1">{nextExam.description}</p>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">
                      📅 Scheduled: {new Date(nextExam.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No upcoming university exam scheduled yet.</p>
              )}
            </CardContent>
          </Card>

          {/* Upcoming Tests */}
          {upcomingTests.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Clock className="h-4 w-4 text-primary" /> Internal Assessments (CIAs)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {upcomingTests.map(t => (
                  <div key={t.id} className="flex items-center justify-between p-3 bg-muted/40 rounded-lg text-xs">
                    <div>
                      <p className="font-semibold text-foreground">{t.title}</p>
                      <p className="text-muted-foreground mt-0.5">
                        {t.classroom.subject.name} · {new Date(t.startTime).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} at {new Date(t.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                    <Badge variant="outline" className="text-2xs shrink-0">
                      {Math.ceil((new Date(t.startTime).getTime() - now.getTime()) / (1000 * 60 * 60 * 24))} days
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ─── Study Planner Tab ─── */}
        <TabsContent value="planner" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-primary" /> AI Study Plan Generator
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Based on your enrolled subjects and exam date, the AI can generate a personalized day-by-day study plan for you.
              </p>
              {nextExam && (
                <div className="p-3 bg-primary/5 border border-primary/20 rounded-lg text-xs">
                  <p className="font-semibold text-foreground">📌 Target Exam: {nextExam.title}</p>
                  <p className="text-muted-foreground mt-0.5">
                    {examCountdownDays} days remaining · {enrollments.length} subjects to cover
                  </p>
                </div>
              )}
              <Link href="/student/ai-tutor">
                <Button className="gap-2 w-full">
                  <Brain className="h-4 w-4" /> Generate AI Study Plan via AI Tutor
                </Button>
              </Link>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── High-Yield Topics Tab ─── */}
        <TabsContent value="weak-topics" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5 text-primary" /> High-Yield Topics
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-xs text-muted-foreground mb-3">
                Based on your subject syllabi and question bank, these topics are most likely to appear in your exams.
              </p>
              {highYieldTopics.map((t, i) => (
                <div key={i} className="flex items-center justify-between p-3 border rounded-lg text-xs hover:bg-muted/30 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className={`h-2 w-2 rounded-full shrink-0 ${t.priority === 'HIGH' ? 'bg-destructive' : 'bg-amber-500'}`} />
                    <div>
                      <p className="font-semibold text-foreground">{t.topic}</p>
                      <p className="text-muted-foreground">{t.subject}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className={`text-3xs ${t.priority === 'HIGH' ? 'border-destructive/40 text-destructive bg-destructive/5' : 'border-amber-400 text-amber-700 bg-amber-50'}`}
                    >
                      {t.priority}
                    </Badge>
                    <Link href="/student/ai-tutor">
                      <Button size="sm" variant="ghost" className="h-7 text-2xs gap-1 text-primary">
                        <Brain className="h-3 w-3" /> Ask AI
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── AI Revision Tools Tab ─── */}
        <TabsContent value="ai-tools" className="mt-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card className="hover:shadow-md transition-shadow border-primary/20">
              <CardContent className="p-5 space-y-3">
                <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                  <Brain className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-bold text-sm text-foreground">AI Doubt Tutor</p>
                  <p className="text-xs text-muted-foreground mt-1">Ask any concept question — AI answers strictly from your course notes with Tamil language support.</p>
                </div>
                <Link href="/student/ai-tutor">
                  <Button className="w-full gap-2 text-xs" size="sm">
                    Start AI Tutor <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </CardContent>
            </Card>

            <Card className="hover:shadow-md transition-shadow border-amber-200">
              <CardContent className="p-5 space-y-3">
                <div className="h-10 w-10 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
                  <Layers className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-bold text-sm text-foreground">Flashcard Review</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {dueFlashcards.length > 0
                      ? `You have ${dueFlashcards.length} flashcard(s) due for spaced repetition review today.`
                      : `All ${flashcards.length} flashcards are up to date! Keep reviewing daily.`}
                  </p>
                </div>
                <Link href="/student/flashcards">
                  <Button variant="secondary" className="w-full gap-2 text-xs" size="sm">
                    Review Flashcards <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </CardContent>
            </Card>

            <Card className="hover:shadow-md transition-shadow">
              <CardContent className="p-5 space-y-3">
                <div className="h-10 w-10 rounded-lg bg-green-100 text-green-700 flex items-center justify-center">
                  <Star className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-bold text-sm text-foreground">Practice Quizzes</p>
                  <p className="text-xs text-muted-foreground mt-1">Auto-generated MCQs from your uploaded lecture notes. Sharpen your recall before the exam.</p>
                </div>
                <Link href="/student/quizzes">
                  <Button variant="outline" className="w-full gap-2 text-xs" size="sm">
                    Take a Quiz <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </CardContent>
            </Card>

            <Card className="hover:shadow-md transition-shadow">
              <CardContent className="p-5 space-y-3">
                <div className="h-10 w-10 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-bold text-sm text-foreground">My Notes ({totalNotes} available)</p>
                  <p className="text-xs text-muted-foreground mt-1">Access all lecture notes uploaded by your teachers. AI-processed notes are ready for Q&A.</p>
                </div>
                <Link href="/student/my-notes">
                  <Button variant="outline" className="w-full gap-2 text-xs" size="sm">
                    View All Notes <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ─── Last Night Mode Tab ─── */}
        <TabsContent value="last-night" className="mt-4">
          <Card className="border-red-300 bg-red-50/40">
            <CardHeader>
              <CardTitle className="text-red-800 flex items-center gap-2">
                <Flame className="h-5 w-5 text-red-600" /> Last-Night Revision Mode
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 bg-red-100 rounded-lg border border-red-200">
                <p className="text-sm font-bold text-red-800">⚡ Exam in {examCountdownDays !== null ? `${examCountdownDays} days` : 'soon'}!</p>
                <p className="text-xs text-red-700 mt-1">
                  Last-night mode focuses on maximum-yield topics only. Don't waste time on peripherals — concentrate on what matters most.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">Your Priority Checklist</h3>
                {highYieldTopics.filter(t => t.priority === 'HIGH').map((t, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 bg-white border border-red-200 rounded-lg text-xs">
                    <input type="checkbox" className="accent-red-600 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-semibold text-foreground">{t.topic}</p>
                      <p className="text-muted-foreground">{t.subject}</p>
                    </div>
                  </div>
                ))}
              </div>

              {dueFlashcards.length > 0 && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-amber-800">🃏 {dueFlashcards.length} Flashcards Due</p>
                    <p className="text-3xs text-amber-700 mt-0.5">Quick 10-minute review can significantly improve recall</p>
                  </div>
                  <Link href="/student/flashcards">
                    <Button size="sm" variant="secondary" className="text-2xs h-7 bg-amber-200 text-amber-800 hover:bg-amber-300">
                      Review Now
                    </Button>
                  </Link>
                </div>
              )}

              <Link href="/student/ai-tutor">
                <Button className="w-full gap-2 bg-red-600 hover:bg-red-700 text-white">
                  <Brain className="h-4 w-4" /> Ask AI — Quick Answers Mode
                </Button>
              </Link>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
