import { prisma } from '@/lib/prisma';
import { getUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Bell, Calendar, ExternalLink, Tag } from 'lucide-react';

export const instant = false;

export default async function NoticesPage() {
  const payload = await getUser();
  if (!payload || payload.role !== 'STUDENT') return redirect('/login');

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { departmentId: true, year: true },
  });

  // Fetch notices for this student's department + year, plus global notices
  const notices = await prisma.notice.findMany({
    where: {
      OR: [
        { departmentId: null, year: null }, // global
        { departmentId: user?.departmentId ?? undefined },
        { year: user?.year ?? undefined },
      ],
    },
    include: { author: { select: { name: true, role: true } } },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });

  return (
    <div className="space-y-6 p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Bell className="h-6 w-6 text-primary" /> Notice Board
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Official announcements from your department and college administration
          </p>
        </div>
        <Badge variant="outline" className="text-xs px-3 py-1">
          {notices.length} notice{notices.length !== 1 ? 's' : ''}
        </Badge>
      </div>

      {notices.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="p-12 text-center space-y-2">
            <Bell className="h-10 w-10 mx-auto opacity-20" />
            <p className="text-sm font-semibold text-foreground">No notices yet</p>
            <p className="text-xs text-muted-foreground">Your HOD and Admin will post important notices here.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {notices.map((notice) => {
            const isUpcoming = notice.eventDate && new Date(notice.eventDate) > new Date();
            const daysUntilEvent = notice.eventDate
              ? Math.ceil((new Date(notice.eventDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
              : null;

            return (
              <Card key={notice.id} className={`border transition-shadow hover:shadow-sm ${isUpcoming ? 'border-primary/30 bg-primary/[0.02]' : ''}`}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      {isUpcoming && daysUntilEvent !== null && daysUntilEvent <= 7 && (
                        <Badge className="text-2xs bg-destructive text-white animate-pulse">
                          In {daysUntilEvent} day{daysUntilEvent !== 1 ? 's' : ''}
                        </Badge>
                      )}
                      {isUpcoming && daysUntilEvent !== null && daysUntilEvent > 7 && (
                        <Badge variant="outline" className="text-2xs text-primary border-primary/40">
                          Upcoming Event
                        </Badge>
                      )}
                      <Badge variant="secondary" className="text-2xs">
                        {notice.author.role === 'HOD' ? '🏢 HOD' : notice.author.role === 'ADMIN' ? '🛠 Admin' : '📢 Notice'}
                      </Badge>
                    </div>
                    <span className="text-3xs text-muted-foreground shrink-0">
                      {new Date(notice.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                  </div>
                  <CardTitle className="text-base font-bold text-foreground leading-snug mt-1">
                    {notice.title}
                  </CardTitle>
                  <p className="text-3xs text-muted-foreground">Posted by {notice.author.name}</p>
                </CardHeader>
                <CardContent className="pt-0 space-y-3">
                  <p className="text-sm text-muted-foreground leading-relaxed">{notice.content}</p>

                  <div className="flex items-center gap-3 flex-wrap">
                    {notice.eventDate && (
                      <div className="flex items-center gap-1.5 text-xs text-foreground font-medium">
                        <Calendar className="h-3.5 w-3.5 text-primary" />
                        Event Date: {new Date(notice.eventDate).toLocaleDateString('en-IN', {
                          weekday: 'short', day: 'numeric', month: 'long', year: 'numeric'
                        })}
                      </div>
                    )}
                    {notice.registrationLink && (
                      <a
                        href={notice.registrationLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex"
                      >
                        <Button size="sm" variant="default" className="h-7 text-2xs gap-1.5">
                          <ExternalLink className="h-3 w-3" /> Register for Event
                        </Button>
                      </a>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
