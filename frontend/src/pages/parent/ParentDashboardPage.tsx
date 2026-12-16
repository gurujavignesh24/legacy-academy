import { useState } from 'react';
import {
  AlertCircle,
  Award,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CreditCard,
  Medal,
  Megaphone,
  Trophy,
  User,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import StatusBadge from '../../components/StatusBadge';

interface ChildDashboardRecord {
  attendancePct: number;
  presentDays: number;
  totalSessions: number;
  absentDays: number;
  leaveDays: number;
  feeStatus: 'PAID' | 'PENDING' | 'OVERDUE';
  monthlyFee: number;
  pendingAmount: number;
  lastPaidDate: string;
  nextBeltTarget: string;
  nextExamDate: string;
  tournaments: Array<{
    id: string;
    name: string;
    date: string;
    venue: string;
    categories: string[];
    defaultApproved: boolean;
  }>;
  achievements: Array<{
    id: string;
    title: string;
    event: string;
    date: string;
    medal: string;
  }>;
}

// Phase 4 preview records per linked child (connected to live PostgreSQL API in Phase 7)
const CHILD_RECORDS: Record<string, ChildDashboardRecord> = {
  'stu-001': {
    attendancePct: 92,
    presentDays: 22,
    totalSessions: 24,
    absentDays: 1,
    leaveDays: 1,
    feeStatus: 'PAID',
    monthlyFee: 500,
    pendingAmount: 0,
    lastPaidDate: 'Dec 04, 2026',
    nextBeltTarget: 'Orange Belt',
    nextExamDate: 'Dec 28, 2026',
    tournaments: [
      {
        id: 'trn-001',
        name: 'District Open Karate Championship',
        date: 'Jan 18, 2027',
        venue: 'Port Stadium Indoor Hall, Visakhapatnam',
        categories: ['Kata', 'Kumite'],
        defaultApproved: false,
      },
    ],
    achievements: [
      {
        id: 'ach-001',
        title: 'Gold Medal – Sub-Junior Kata',
        event: 'Visakhapatnam Invitational Cup',
        date: 'Oct 2026',
        medal: 'Gold',
      },
      {
        id: 'ach-002',
        title: 'Yellow Belt Promotion Certificate',
        event: 'APIOSSKA Official Grading',
        date: 'Aug 2026',
        medal: 'Certified',
      },
    ],
  },
  'stu-002': {
    attendancePct: 88,
    presentDays: 21,
    totalSessions: 24,
    absentDays: 2,
    leaveDays: 1,
    feeStatus: 'PENDING',
    monthlyFee: 500,
    pendingAmount: 500,
    lastPaidDate: 'Nov 06, 2026',
    nextBeltTarget: 'Yellow Belt',
    nextExamDate: 'Dec 28, 2026',
    tournaments: [
      {
        id: 'trn-001',
        name: 'District Open Karate Championship',
        date: 'Jan 18, 2027',
        venue: 'Port Stadium Indoor Hall, Visakhapatnam',
        categories: ['Kata'],
        defaultApproved: true,
      },
    ],
    achievements: [
      {
        id: 'ach-003',
        title: 'Best Discipline Award – Beginner Batch',
        event: 'Legacy Academy Monthly Recognition',
        date: 'Nov 2026',
        medal: 'Merit',
      },
    ],
  },
};

const WEEKLY_TIMETABLE = [
  { dayIndex: 1, day: 'Monday', focus: 'Stretching, punches and blocks' },
  { dayIndex: 2, day: 'Tuesday', focus: 'Kata practice' },
  { dayIndex: 3, day: 'Wednesday', focus: 'Kata checking' },
  { dayIndex: 4, day: 'Thursday', focus: 'Kumite practice' },
  { dayIndex: 5, day: 'Friday', focus: 'Kumite movement checking' },
  { dayIndex: 6, day: 'Saturday', focus: 'Running, games and warm-up activities' },
  {
    dayIndex: 0,
    day: 'Sunday',
    focus: 'Holiday (unless a special event is scheduled)',
    isHoliday: true,
  },
];

const ACADEMY_ANNOUNCEMENTS = [
  {
    id: 'ann-1',
    title: 'Belt Exam Practice — Extra Kata Session',
    date: 'Dec 14, 2026',
    tag: 'All Batches',
    message:
      'Students appearing for the Dec 28 grading should arrive 15 minutes early on Wednesday for Kata checking.',
  },
  {
    id: 'ann-2',
    title: 'New Year Holiday Notice',
    date: 'Dec 12, 2026',
    tag: 'Holiday',
    message:
      'The academy will remain closed on January 1, 2027. Regular evening classes resume on January 2.',
  },
];

export default function ParentDashboardPage() {
  const { user, selectedChild, selectChild } = useAuth();
  const [approvedMap, setApprovedMap] = useState<Record<string, boolean>>({});

  if (!selectedChild) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-8 text-center">
        <p className="text-base font-semibold text-legacy-black">
          No students are currently linked to this parent account.
        </p>
        <p className="text-sm text-legacy-muted mt-1">
          Please contact your academy instructor to link your child&apos;s
          profile.
        </p>
      </div>
    );
  }

  const record = CHILD_RECORDS[selectedChild.id] || CHILD_RECORDS['stu-001'];
  const todayDayIndex = new Date().getDay();

  const isTournamentApproved = (
    tournamentId: string,
    defaultApproved: boolean
  ) => {
    const key = `${selectedChild.id}_${tournamentId}`;
    return key in approvedMap ? approvedMap[key] : defaultApproved;
  };

  const handlePermissionApprove = (tournamentId: string) => {
    const key = `${selectedChild.id}_${tournamentId}`;
    setApprovedMap((prev) => ({ ...prev, [key]: true }));
  };

  const pendingPermissionsCount = record.tournaments.filter(
    (t) => !isTournamentApproved(t.id, t.defaultApproved)
  ).length;

  return (
    <div className="space-y-6">
      {/* Welcome Banner + Multi-Child Profile Switcher */}
      <section className="bg-white border border-gray-200 rounded-xl p-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-legacy-muted">
              Welcome Back
            </p>
            <h1 className="text-xl sm:text-2xl font-extrabold text-legacy-black mt-0.5">
              {user?.fullName}
            </h1>
            <p className="text-sm text-legacy-muted mt-1">
              Viewing training records for{' '}
              <strong className="text-legacy-black">
                {selectedChild.fullName}
              </strong>{' '}
              (<span className="font-mono text-xs">{selectedChild.studentCode}</span>)
            </p>
          </div>

          {/* Child Profile Switcher */}
          {user?.children && user.children.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-legacy-muted">
                Linked Children ({user.children.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {user.children.map((child) => {
                  const isSelected = child.id === selectedChild.id;
                  return (
                    <button
                      key={child.id}
                      type="button"
                      onClick={() => selectChild(child.id)}
                      className={`inline-flex items-center gap-2 h-10 px-3.5 rounded-lg text-sm font-semibold border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-legacy-black text-white border-legacy-black'
                          : 'bg-gray-50 text-legacy-black border-gray-300 hover:bg-gray-100'
                      }`}
                    >
                      <User className="w-4 h-4 shrink-0" />
                      <span>{child.fullName}</span>
                      <span
                        className={`text-[11px] px-1.5 py-0.5 rounded ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-white text-legacy-muted border border-gray-200'
                        }`}
                      >
                        {child.beltLevel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Conditional Action Alerts (Pending Fee or Tournament Permission) */}
      {(record.feeStatus !== 'PAID' || pendingPermissionsCount > 0) && (
        <section className="space-y-2.5">
          {record.feeStatus !== 'PAID' && (
            <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5">
              <AlertCircle className="w-5 h-5 text-legacy-red shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-bold text-legacy-red">
                  Monthly Fee Pending — ₹{record.pendingAmount}
                </p>
                <p className="text-red-800/90 mt-0.5">
                  December monthly fee for {selectedChild.fullName} is pending.
                  Please pay via direct UPI/PhonePe or at the dojo and notify
                  the instructor for confirmation.
                </p>
              </div>
            </div>
          )}

          {pendingPermissionsCount > 0 && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5">
              <Trophy className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-bold text-amber-900">
                  Tournament Participation Permission Requested
                </p>
                <p className="text-amber-800 mt-0.5">
                  Review the upcoming tournament section below to submit your
                  approval for {selectedChild.fullName}.
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Core Progress Summary Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Belt & Batch Card */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-legacy-muted">
                Current Belt Rank
              </p>
              <p className="text-xl font-extrabold text-legacy-black mt-1.5">
                {selectedChild.beltLevel}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5 text-legacy-black" />
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-gray-100 space-y-1 text-xs text-legacy-muted">
            <p className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-legacy-black" />
              <span>
                <strong className="text-legacy-black">
                  {selectedChild.batchName}
                </strong>{' '}
                ({selectedChild.batchTiming})
              </span>
            </p>
            <p>
              Next Grading: <strong>{record.nextBeltTarget}</strong> (
              {record.nextExamDate})
            </p>
          </div>
        </div>

        {/* Attendance Summary Card */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-legacy-muted">
                Monthly Attendance
              </p>
              <p className="text-xl font-extrabold text-legacy-black tabular-nums mt-1.5">
                {record.attendancePct}%
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-green-50 border border-green-100 flex items-center justify-center shrink-0">
              <ClipboardCheck className="w-5 h-5 text-green-700" />
            </div>
          </div>

          <div className="mt-3">
            <div className="w-full h-2 rounded-full bg-gray-100 overflow-hidden">
              <div
                style={{ width: `${record.attendancePct}%` }}
                className="h-full bg-legacy-black rounded-full transition-all"
              />
            </div>
            <p className="text-xs text-legacy-muted mt-2">
              {record.presentDays}/{record.totalSessions} sessions present •{' '}
              {record.absentDays} absent • {record.leaveDays} leave
            </p>
          </div>
        </div>

        {/* Fee Payment Summary Card */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-legacy-muted">
                Fee Status
              </p>
              <div className="mt-2">
                <StatusBadge
                  label={
                    record.feeStatus === 'PAID'
                      ? 'PAID – UP TO DATE'
                      : `PENDING ₹${record.pendingAmount}`
                  }
                  variant={record.feeStatus === 'PAID' ? 'success' : 'danger'}
                />
              </div>
            </div>
            <div
              className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${
                record.feeStatus === 'PAID'
                  ? 'bg-green-50 border-green-100 text-green-700'
                  : 'bg-red-50 border-red-100 text-legacy-red'
              }`}
            >
              <CreditCard className="w-5 h-5" />
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-gray-100 text-xs text-legacy-muted space-y-1">
            <p>
              Monthly Fee:{' '}
              <strong className="text-legacy-black tabular-nums">
                ₹{record.monthlyFee}
              </strong>
            </p>
            <p>Last Confirmed Payment: {record.lastPaidDate}</p>
          </div>
        </div>
      </section>

      {/* Weekly Timetable + Upcoming Tournaments */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Weekly Training Timetable */}
        <div className="lg:col-span-7 bg-white border border-gray-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-legacy-black">
                Weekly Training Timetable
              </h2>
              <p className="text-xs text-legacy-muted mt-0.5">
                {selectedChild.batchName} • {selectedChild.batchTiming}
              </p>
            </div>
            <Calendar className="w-5 h-5 text-legacy-muted shrink-0" />
          </div>

          <div className="divide-y divide-gray-100">
            {WEEKLY_TIMETABLE.map((slot) => {
              const isToday = slot.dayIndex === todayDayIndex;
              return (
                <div
                  key={slot.day}
                  className={`py-2.5 px-3 rounded-lg flex items-center justify-between gap-3 ${
                    isToday ? 'bg-legacy-black text-white my-1' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-24 shrink-0 text-xs font-bold uppercase tracking-wide ${
                        isToday
                          ? 'text-white'
                          : slot.isHoliday
                            ? 'text-legacy-red'
                            : 'text-legacy-black'
                      }`}
                    >
                      {slot.day}
                    </span>
                    <span
                      className={`text-sm ${
                        isToday ? 'text-gray-100 font-medium' : 'text-legacy-muted'
                      }`}
                    >
                      {slot.focus}
                    </span>
                  </div>
                  {isToday && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-legacy-red text-white shrink-0">
                      TODAY
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Upcoming Tournaments & Parent Permission */}
        <div className="lg:col-span-5 bg-white border border-gray-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-bold text-legacy-black">
              Upcoming Tournaments
            </h2>
            <Trophy className="w-5 h-5 text-legacy-black shrink-0" />
          </div>

          <div className="space-y-3 flex-1">
            {record.tournaments.map((tournament) => {
              const approved = isTournamentApproved(
                tournament.id,
                tournament.defaultApproved
              );
              return (
                <div
                  key={tournament.id}
                  className="p-4 rounded-xl border border-gray-200 bg-gray-50/80 space-y-3"
                >
                  <div>
                    <p className="text-sm font-bold text-legacy-black">
                      {tournament.name}
                    </p>
                    <p className="text-xs text-legacy-muted mt-1">
                      {tournament.date} • {tournament.venue}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {tournament.categories.map((cat) => (
                      <StatusBadge key={cat} label={cat} variant="dark" />
                    ))}
                  </div>

                  <div className="pt-2 border-t border-gray-200">
                    {approved ? (
                      <div className="flex items-center gap-2 text-xs font-semibold text-green-700">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          Parent Participation Permission Approved for{' '}
                          {selectedChild.fullName}
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handlePermissionApprove(tournament.id)}
                        className="w-full h-10 rounded-lg bg-legacy-red text-white text-xs font-semibold hover:bg-legacy-red-hover transition-colors cursor-pointer"
                      >
                        Approve Participation Permission
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Announcements + Achievements & Certificates */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Academy Announcements */}
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-bold text-legacy-black">
              Academy Announcements
            </h2>
            <Megaphone className="w-5 h-5 text-legacy-muted shrink-0" />
          </div>

          <div className="space-y-3">
            {ACADEMY_ANNOUNCEMENTS.map((notice) => (
              <div
                key={notice.id}
                className="p-3.5 rounded-lg border border-gray-200 bg-gray-50/70"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <p className="text-sm font-semibold text-legacy-black">
                    {notice.title}
                  </p>
                  <StatusBadge label={notice.tag} variant="neutral" />
                </div>
                <p className="text-xs text-legacy-muted leading-relaxed">
                  {notice.message}
                </p>
                <p className="text-[11px] font-medium text-gray-400 mt-2">
                  {notice.date}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Achievements & Certificates */}
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-bold text-legacy-black">
              Achievements &amp; Certificates
            </h2>
            <Medal className="w-5 h-5 text-legacy-red shrink-0" />
          </div>

          <div className="space-y-3">
            {record.achievements.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-lg border border-gray-200 bg-gray-50/70 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-legacy-black">
                    {item.title}
                  </p>
                  <p className="text-xs text-legacy-muted mt-0.5">
                    {item.event} • {item.date}
                  </p>
                </div>
                <StatusBadge
                  label={item.medal}
                  variant={item.medal === 'Gold' ? 'warning' : 'success'}
                />
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}