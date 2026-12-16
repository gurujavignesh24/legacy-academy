import { Link } from 'react-router-dom';
import {
  Award,
  Calendar,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  Megaphone,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';

// Preview data for Phase 4 UI layout (connected to live PostgreSQL data in Phase 7)
const MONTHLY_ANALYTICS = [
  { month: 'Jul', attendancePct: 86, feeCollectionPct: 92 },
  { month: 'Aug', attendancePct: 89, feeCollectionPct: 95 },
  { month: 'Sep', attendancePct: 84, feeCollectionPct: 88 },
  { month: 'Oct', attendancePct: 91, feeCollectionPct: 96 },
  { month: 'Nov', attendancePct: 88, feeCollectionPct: 90 },
  { month: 'Dec', attendancePct: 92, feeCollectionPct: 84 },
];

const UPCOMING_EVENTS = [
  {
    id: 'evt-1',
    title: 'Quarterly Belt Grading Examination',
    date: 'Dec 28, 2026',
    category: 'Belt Exam',
    detail: '14 eligible students (White to Green Belt)',
    type: 'exam' as const,
  },
  {
    id: 'evt-2',
    title: 'District Open Karate Championship',
    date: 'Jan 18, 2027',
    category: 'Tournament',
    detail: 'Kata & Kumite — Parent permissions open',
    type: 'tournament' as const,
  },
  {
    id: 'evt-3',
    title: 'New Year Academy Holiday',
    date: 'Jan 01, 2027',
    category: 'Holiday',
    detail: 'No evening sessions scheduled',
    type: 'holiday' as const,
  },
];

const RECENT_ADMISSIONS = [
  {
    id: 'LEG-2026-025',
    name: 'Karthik Reddy',
    batch: 'Evening Batch A (6–7 PM)',
    belt: 'White Belt',
    date: 'Dec 12, 2026',
    status: 'ACTIVE' as const,
  },
  {
    id: 'LEG-2026-024',
    name: 'Sneha Rao',
    batch: 'Evening Batch B (7–8 PM)',
    belt: 'White Belt',
    date: 'Dec 09, 2026',
    status: 'ACTIVE' as const,
  },
  {
    id: 'LEG-2026-023',
    name: 'Rohan Varma',
    batch: 'Evening Batch A (6–7 PM)',
    belt: 'Yellow Belt',
    date: 'Dec 04, 2026',
    status: 'ACTIVE' as const,
  },
];

const RECENT_ANNOUNCEMENTS = [
  {
    id: 'ann-1',
    title: 'Belt Exam Practice — Extra Kata Session',
    target: 'All Batches',
    date: 'Dec 14, 2026',
    summary:
      'Students appearing for the Dec 28 grading should arrive 15 minutes early on Wednesday for Kata checking.',
  },
  {
    id: 'ann-2',
    title: 'December Monthly Fee Reminder',
    target: 'Pending Parents',
    date: 'Dec 10, 2026',
    summary:
      'Kindly clear pending monthly academy fees before the 15th and confirm payment details with the instructor.',
  },
];

export default function AdminDashboardPage() {
  return (
    <div className="space-y-6">
      {/* Quick Action Bar */}
      <section className="flex flex-wrap items-center gap-2.5">
        <Link
          to="/admin/admissions"
          className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-legacy-red text-white text-sm font-semibold hover:bg-legacy-red-hover transition-colors"
        >
          <UserPlus className="w-4 h-4" />
          <span>New Admission</span>
        </Link>

        <Link
          to="/admin/attendance"
          className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-legacy-black text-white text-sm font-semibold hover:bg-gray-800 transition-colors"
        >
          <ClipboardCheck className="w-4 h-4" />
          <span>Mark Attendance</span>
        </Link>

        <Link
          to="/admin/fees"
          className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-white border border-gray-300 text-legacy-black text-sm font-semibold hover:bg-gray-50 transition-colors"
        >
          <CreditCard className="w-4 h-4" />
          <span>Record Fee</span>
        </Link>

        <Link
          to="/admin/announcements"
          className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-white border border-gray-300 text-legacy-black text-sm font-semibold hover:bg-gray-50 transition-colors"
        >
          <Megaphone className="w-4 h-4" />
          <span>Post Announcement</span>
        </Link>
      </section>

      {/* KPI Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Students"
          value={28}
          subtitle="All registered academy students"
          icon={Users}
        />
        <StatCard
          title="Active Students"
          value={24}
          subtitle="14 Batch A • 10 Batch B"
          icon={UserCheck}
          highlight="success"
        />
        <StatCard
          title="Today's Attendance"
          value="22 / 24"
          subtitle="91.7% present • 1 absent • 1 leave"
          icon={ClipboardCheck}
        />
        <StatCard
          title="Pending Fees"
          value="₹2,000"
          subtitle="4 students pending this month"
          icon={CreditCard}
          highlight="danger"
        />
      </section>

      {/* Analytics + Upcoming Events */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Attendance & Fee Analytics */}
        <div className="lg:col-span-7 bg-white border border-gray-200 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-bold text-legacy-black">
                Attendance &amp; Fee Collection Overview
              </h2>
              <p className="text-xs text-legacy-muted mt-0.5">
                Last 6 months performance (%)
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium text-legacy-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-legacy-black" />
                Attendance
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-legacy-red" />
                Fees Collected
              </span>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-3 items-end h-48 pt-4 border-b border-gray-100">
            {MONTHLY_ANALYTICS.map((row) => (
              <div
                key={row.month}
                className="flex flex-col items-center h-full justify-end gap-2"
              >
                <div className="w-full flex items-end justify-center gap-1.5 h-36">
                  <div
                    title={`Attendance: ${row.attendancePct}%`}
                    style={{ height: `${row.attendancePct}%` }}
                    className="w-3.5 sm:w-4 rounded-t bg-legacy-black transition-all"
                  />
                  <div
                    title={`Fees Collected: ${row.feeCollectionPct}%`}
                    style={{ height: `${row.feeCollectionPct}%` }}
                    className="w-3.5 sm:w-4 rounded-t bg-legacy-red transition-all"
                  />
                </div>
                <span className="text-xs font-semibold text-legacy-muted pb-1">
                  {row.month}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Upcoming Events */}
        <div className="lg:col-span-5 bg-white border border-gray-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-legacy-black">
              Upcoming Events
            </h2>
            <Link
              to="/admin/tournaments"
              className="text-xs font-semibold text-legacy-red hover:underline inline-flex items-center gap-0.5"
            >
              View all <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-3 flex-1">
            {UPCOMING_EVENTS.map((event) => (
              <div
                key={event.id}
                className="p-3.5 rounded-lg border border-gray-200 bg-gray-50/70 flex items-start gap-3"
              >
                <div className="w-9 h-9 rounded-lg bg-white border border-gray-200 flex items-center justify-center shrink-0">
                  {event.type === 'exam' ? (
                    <Award className="w-4 h-4 text-legacy-red" />
                  ) : event.type === 'tournament' ? (
                    <Trophy className="w-4 h-4 text-legacy-black" />
                  ) : (
                    <Calendar className="w-4 h-4 text-legacy-muted" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-legacy-black truncate">
                      {event.title}
                    </p>
                  </div>
                  <p className="text-xs text-legacy-muted mt-0.5">
                    {event.detail}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <StatusBadge
                      label={event.category}
                      variant={
                        event.type === 'exam'
                          ? 'danger'
                          : event.type === 'tournament'
                            ? 'dark'
                            : 'neutral'
                      }
                    />
                    <span className="text-xs font-medium text-legacy-muted">
                      {event.date}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recent Admissions + Recent Announcements */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Recent Admissions */}
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-legacy-black">
              Recent Admissions
            </h2>
            <Link
              to="/admin/students"
              className="text-xs font-semibold text-legacy-red hover:underline inline-flex items-center gap-0.5"
            >
              Student directory <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-gray-100">
            {RECENT_ADMISSIONS.map((student) => (
              <div
                key={student.id}
                className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-legacy-black truncate">
                    {student.name}
                  </p>
                  <p className="text-xs text-legacy-muted mt-0.5">
                    <span className="font-mono">{student.id}</span> •{' '}
                    {student.batch}
                  </p>
                </div>
                <div className="text-right shrink-0 space-y-1">
                  <StatusBadge label={student.belt} variant="neutral" />
                  <p className="text-[11px] text-legacy-muted">
                    {student.date}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Announcements */}
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-legacy-black">
              Recent Announcements
            </h2>
            <Link
              to="/admin/announcements"
              className="text-xs font-semibold text-legacy-red hover:underline inline-flex items-center gap-0.5"
            >
              Manage <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {RECENT_ANNOUNCEMENTS.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-lg border border-gray-200 bg-gray-50/70"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <p className="text-sm font-semibold text-legacy-black">
                    {item.title}
                  </p>
                  <StatusBadge label={item.target} variant="neutral" />
                </div>
                <p className="text-xs text-legacy-muted leading-relaxed">
                  {item.summary}
                </p>
                <p className="text-[11px] font-medium text-gray-400 mt-2">
                  Published {item.date}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}