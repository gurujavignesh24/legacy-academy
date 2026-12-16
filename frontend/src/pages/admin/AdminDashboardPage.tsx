import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import {
  AlertCircle,
  Award,
  Calendar,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  Loader2,
  Megaphone,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import api from '../../services/api';

interface AdminDashboardData {
  kpis: {
    totalStudents: number;
    activeStudents: number;
    batchBreakdown: string;
    presentToday: number;
    absentToday: number;
    leaveToday: number;
    attendanceRateToday: number;
    pendingFeeAmount: number;
    pendingStudentsCount: number;
  };
  monthlyAnalytics: Array<{
    month: string;
    attendancePct: number;
    feeCollectionPct: number;
  }>;
  upcomingEvents: Array<{
    id: string;
    title: string;
    date: string;
    category: string;
    detail: string;
    type: 'exam' | 'tournament' | 'holiday';
  }>;
  recentAdmissions: Array<{
    id: string;
    name: string;
    batch: string;
    belt: string;
    date: string;
    status: 'ACTIVE' | 'INACTIVE';
  }>;
  recentAnnouncements: Array<{
    id: string;
    title: string;
    target: string;
    date: string;
    summary: string;
  }>;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;

    api
      .get<{ success: boolean } & AdminDashboardData>('/dashboard/admin')
      .then((res) => {
        if (!mounted) return;
        setData({
          kpis: res.data.kpis,
          monthlyAnalytics: res.data.monthlyAnalytics,
          upcomingEvents: res.data.upcomingEvents,
          recentAdmissions: res.data.recentAdmissions,
          recentAnnouncements: res.data.recentAnnouncements,
        });
      })
      .catch((err) => {
        if (!mounted) return;
        const msg = axios.isAxiosError(err)
          ? (err.response?.data as { message?: string })?.message
          : undefined;
        setError(msg || 'Failed to load dashboard summary.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-12 flex items-center justify-center gap-2 text-sm text-legacy-muted">
        <Loader2 className="w-5 h-5 animate-spin text-legacy-black" />
        <span>Loading live academy dashboard...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
      >
        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-legacy-red" />
        <span>{error || 'Unable to display dashboard.'}</span>
      </div>
    );
  }

  const {
    kpis,
    monthlyAnalytics,
    upcomingEvents,
    recentAdmissions,
    recentAnnouncements,
  } = data;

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

      {/* Live KPI Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Students"
          value={kpis.totalStudents}
          subtitle="All registered academy students"
          icon={Users}
        />
        <StatCard
          title="Active Students"
          value={kpis.activeStudents}
          subtitle={kpis.batchBreakdown}
          icon={UserCheck}
          highlight="success"
        />
        <StatCard
          title="Today's Attendance"
          value={`${kpis.presentToday} / ${kpis.activeStudents}`}
          subtitle={`${kpis.attendanceRateToday}% present • ${kpis.absentToday} absent • ${kpis.leaveToday} leave`}
          icon={ClipboardCheck}
        />
        <StatCard
          title="Pending Monthly Fees"
          value={`₹${kpis.pendingFeeAmount.toLocaleString('en-IN')}`}
          subtitle={
            kpis.pendingStudentsCount === 0
              ? 'All monthly fees cleared'
              : `${kpis.pendingStudentsCount} student${kpis.pendingStudentsCount > 1 ? 's' : ''} pending`
          }
          icon={CreditCard}
          highlight={kpis.pendingFeeAmount > 0 ? 'danger' : 'success'}
        />
      </section>

      {/* Analytics + Upcoming Events */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Attendance & Monthly Fee Analytics */}
        <div className="lg:col-span-7 bg-white border border-gray-200 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-bold text-legacy-black">
                Attendance &amp; Fee Collection Overview
              </h2>
              <p className="text-xs text-legacy-muted mt-0.5">
                Last 6 months live performance (%)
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
            {monthlyAnalytics.map((row) => (
              <div
                key={row.month}
                className="flex flex-col items-center h-full justify-end gap-2"
              >
                <div className="w-full flex items-end justify-center gap-1.5 h-36">
                  <div
                    title={`Attendance: ${row.attendancePct}%`}
                    style={{ height: `${Math.max(row.attendancePct, 4)}%` }}
                    className={`w-3.5 sm:w-4 rounded-t transition-all ${
                      row.attendancePct > 0 ? 'bg-legacy-black' : 'bg-gray-200'
                    }`}
                  />
                  <div
                    title={`Fees Collected: ${row.feeCollectionPct}%`}
                    style={{ height: `${Math.max(row.feeCollectionPct, 4)}%` }}
                    className={`w-3.5 sm:w-4 rounded-t transition-all ${
                      row.feeCollectionPct > 0 ? 'bg-legacy-red' : 'bg-gray-200'
                    }`}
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
              to="/admin/batches"
              className="text-xs font-semibold text-legacy-red hover:underline inline-flex items-center gap-0.5"
            >
              Schedule <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {upcomingEvents.length === 0 ? (
            <p className="text-xs text-legacy-muted py-6 text-center">
              No upcoming exams, tournaments, or holidays scheduled yet.
            </p>
          ) : (
            <div className="space-y-3 flex-1">
              {upcomingEvents.map((event) => (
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
                    <p className="text-sm font-semibold text-legacy-black truncate">
                      {event.title}
                    </p>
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
          )}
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

          {recentAdmissions.length === 0 ? (
            <p className="text-xs text-legacy-muted py-4">
              No students admitted yet.
            </p>
          ) : (
            <div className="divide-y divide-gray-100">
              {recentAdmissions.map((student) => (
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
          )}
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

          {recentAnnouncements.length === 0 ? (
            <p className="text-xs text-legacy-muted py-4">
              No announcements published yet.
            </p>
          ) : (
            <div className="space-y-3">
              {recentAnnouncements.map((item) => (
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
          )}
        </div>
      </section>
    </div>
  );
}