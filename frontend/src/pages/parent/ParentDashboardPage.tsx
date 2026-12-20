import { useEffect, useState } from 'react';
import axios from 'axios';
import {
  AlertCircle,
  Award,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CreditCard,
  ExternalLink,
  FileText,
  Loader2,
  Medal,
  Megaphone,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import StatusBadge from '../../components/StatusBadge';
import api from '../../services/api';

type MedalValue = 'GOLD' | 'SILVER' | 'BRONZE' | 'PARTICIPATION';

interface BeltHistoryItem {
  id: string;
  beltLevel: string;
  achievedDate: string;
  certificateNumber: string;
  certificateUrl: string;
  remarks: string;
}

interface TournamentResultItem {
  id: string;
  category: string;
  medal: MedalValue;
  certificateUrl: string;
  remarks: string;
}

interface ChildTournamentItem {
  registrationId: string;
  id: string;
  name: string;
  date: string;
  venue: string;
  entryFee: number;
  status: string;
  categories: string[];
  permissionStatus: 'PENDING' | 'APPROVED' | 'DECLINED';
  feePaid: boolean;
  result: TournamentResultItem | null;
}

interface ChildAchievementItem {
  id: string;
  title: string;
  event: string;
  date: string;
  medal: string;
  issuedBy: string;
  certificateUrl: string;
}

interface ChildDashboardRecord {
  studentStatus: 'ACTIVE' | 'INACTIVE' | 'ON_LEAVE';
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
  beltHistory: BeltHistoryItem[];
  tournaments: ChildTournamentItem[];
  achievements: ChildAchievementItem[];
}

interface ParentDashboardPayload {
  childrenData: Record<string, ChildDashboardRecord>;
  weeklyTimetable: Array<{
    dayIndex: number;
    day: string;
    focus: string;
    isHoliday: boolean;
  }>;
  announcements: Array<{
    id: string;
    title: string;
    date: string;
    tag: string;
    message: string;
  }>;
}

interface CertificatePreviewState {
  title: string;
  subtitle?: string;
  url: string;
}

const EMPTY_CHILD_RECORD: ChildDashboardRecord = {
  studentStatus: 'ACTIVE',
  attendancePct: 100,
  presentDays: 0,
  totalSessions: 0,
  absentDays: 0,
  leaveDays: 0,
  feeStatus: 'PAID',
  monthlyFee: 500,
  pendingAmount: 0,
  lastPaidDate: 'No confirmed payments yet',
  nextBeltTarget: 'Next Belt',
  nextExamDate: 'TBD',
  beltHistory: [],
  tournaments: [],
  achievements: [],
};

function isPdfDataUrl(url: string): boolean {
  return (
    url.startsWith('data:application/pdf') ||
    url.toLowerCase().endsWith('.pdf')
  );
}

function getMedalBadgeVariant(
  medal: MedalValue
): 'success' | 'warning' | 'neutral' | 'danger' {
  if (medal === 'GOLD') return 'warning';
  if (medal === 'SILVER') return 'neutral';
  if (medal === 'BRONZE') return 'danger';
  return 'success';
}

function formatMedalLabel(medal: MedalValue): string {
  if (medal === 'GOLD') return 'Gold Medal';
  if (medal === 'SILVER') return 'Silver Medal';
  if (medal === 'BRONZE') return 'Bronze Medal';
  return 'Participation';
}

export default function ParentDashboardPage() {
  const { user, selectedChild, selectChild } = useAuth();
  const [dashboard, setDashboard] = useState<ParentDashboardPayload | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [certPreview, setCertPreview] =
    useState<CertificatePreviewState | null>(null);

  useEffect(() => {
    let mounted = true;

    api
      .get<{ success: boolean } & ParentDashboardPayload>('/dashboard/parent')
      .then((res) => {
        if (!mounted) return;
        setDashboard({
          childrenData: res.data.childrenData,
          weeklyTimetable: res.data.weeklyTimetable,
          announcements: res.data.announcements,
        });
      })
      .catch((err) => {
        if (!mounted) return;
        const msg = axios.isAxiosError(err)
          ? (err.response?.data as { message?: string })?.message
          : undefined;
        setError(msg || 'Failed to load family dashboard from server.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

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

  if (loading) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-12 flex items-center justify-center gap-2 text-sm text-legacy-muted">
        <Loader2 className="w-5 h-5 animate-spin text-legacy-black" />
        <span>Loading family training records...</span>
      </div>
    );
  }

  if (error || !dashboard) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
      >
        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-legacy-red" />
        <span>{error || 'Unable to load dashboard.'}</span>
      </div>
    );
  }

  const record =
    dashboard.childrenData[selectedChild.id] || EMPTY_CHILD_RECORD;
  const todayDayIndex = new Date().getDay();

  const handlePermissionApprove = async (registrationId: string) => {
    setApprovingId(registrationId);
    setError('');

    try {
      await api.patch(
        `/dashboard/parent/tournaments/${registrationId}/permission`
      );

      setDashboard((prev) => {
        if (!prev) return prev;
        const currentChild = prev.childrenData[selectedChild.id];
        if (!currentChild) return prev;

        return {
          ...prev,
          childrenData: {
            ...prev.childrenData,
            [selectedChild.id]: {
              ...currentChild,
              tournaments: currentChild.tournaments.map((t) =>
                t.registrationId === registrationId
                  ? { ...t, permissionStatus: 'APPROVED' }
                  : t
              ),
            },
          },
        };
      });
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Could not approve tournament permission.');
    } finally {
      setApprovingId(null);
    }
  };

  const pendingPermissionsCount = record.tournaments.filter(
    (t) => t.permissionStatus === 'PENDING'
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
              Viewing live training records for{' '}
              <strong className="text-legacy-black">
                {selectedChild.fullName}
              </strong>{' '}
              (
              <span className="font-mono text-xs">
                {selectedChild.studentCode}
              </span>
              )
            </p>
          </div>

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

      {/* Conditional Action Alerts */}
      {(record.feeStatus !== 'PAID' ||
        pendingPermissionsCount > 0 ||
        record.studentStatus === 'ON_LEAVE') && (
        <section className="space-y-2.5">
          {record.studentStatus === 'ON_LEAVE' && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5">
              <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-bold text-amber-900">
                  Student Currently Marked ON LEAVE
                </p>
                <p className="text-amber-800 mt-0.5">
                  Automatic monthly billing is paused for{' '}
                  {selectedChild.fullName} until regular classes resume.
                </p>
              </div>
            </div>
          )}

          {record.feeStatus !== 'PAID' && (
            <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5">
              <AlertCircle className="w-5 h-5 text-legacy-red shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-bold text-legacy-red">
                  Monthly Fee Pending — ₹{record.pendingAmount}
                </p>
                <p className="text-red-800/90 mt-0.5">
                  Monthly training fee for {selectedChild.fullName} is pending.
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
                  Review the tournaments section below to submit your approval
                  for {selectedChild.fullName}.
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
                {record.totalSessions === 0 ? '—' : `${record.attendancePct}%`}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-green-50 border border-green-100 flex items-center justify-center shrink-0">
              <ClipboardCheck className="w-5 h-5 text-green-700" />
            </div>
          </div>

          <div className="mt-3">
            <div className="w-full h-2 rounded-full bg-gray-100 overflow-hidden">
              <div
                style={{
                  width: `${record.totalSessions === 0 ? 0 : record.attendancePct}%`,
                }}
                className="h-full bg-legacy-black rounded-full transition-all"
              />
            </div>
            <p className="text-xs text-legacy-muted mt-2">
              {record.totalSessions === 0
                ? 'No sessions marked this month yet'
                : `${record.presentDays}/${record.totalSessions} sessions present • ${record.absentDays} absent • ${record.leaveDays} leave`}
            </p>
          </div>
        </div>

        {/* Monthly Fee Summary Card */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-legacy-muted">
                Monthly Fee Status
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

      {/* Belt Grade History & Certificates */}
      <section className="bg-white border border-gray-200 rounded-xl p-5">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-legacy-black">
              Belt Grade History &amp; Certificates
            </h2>
            <p className="text-xs text-legacy-muted mt-0.5">
              Every belt rank obtained by {selectedChild.fullName} with
              downloadable certificates
            </p>
          </div>
          <Award className="w-5 h-5 text-legacy-red shrink-0" />
        </div>

        {record.beltHistory.length === 0 ? (
          <p className="text-xs text-legacy-muted py-4">
            Official belt promotion records and certificates for{' '}
            {selectedChild.fullName} will appear here once recorded by the
            instructor.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {record.beltHistory.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl border border-gray-200 bg-gray-50/70 flex items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-legacy-black">
                      {item.beltLevel}
                    </span>
                    <StatusBadge label="Certified" variant="success" />
                  </div>
                  <p className="text-xs text-legacy-muted">
                    Awarded on {item.achievedDate}
                  </p>
                  {item.certificateNumber && (
                    <p className="text-xs font-mono text-legacy-muted">
                      Cert #: {item.certificateNumber}
                    </p>
                  )}
                  {item.remarks && (
                    <p className="text-xs text-legacy-muted">{item.remarks}</p>
                  )}
                </div>

                {item.certificateUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setCertPreview({
                        title: `${item.beltLevel} Certificate`,
                        subtitle: `${selectedChild.fullName} • ${item.achievedDate}`,
                        url: item.certificateUrl,
                      })
                    }
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-red-50 border border-red-200 text-legacy-red text-xs font-semibold hover:bg-legacy-red hover:text-white transition-colors shrink-0 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>View Cert</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Weekly Timetable + Tournaments */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Live Weekly Training Timetable */}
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
            {dashboard.weeklyTimetable.map((slot) => {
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
                        isToday
                          ? 'text-gray-100 font-medium'
                          : 'text-legacy-muted'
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

        {/* Tournaments: Permission, Entry Fee Status & Merit Certificates */}
        <div className="lg:col-span-5 bg-white border border-gray-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-bold text-legacy-black">
              Tournaments &amp; Results
            </h2>
            <Trophy className="w-5 h-5 text-legacy-black shrink-0" />
          </div>

          {record.tournaments.length === 0 ? (
            <p className="text-xs text-legacy-muted py-6 text-center">
              No tournament registrations for {selectedChild.fullName} right
              now.
            </p>
          ) : (
            <div className="space-y-3 flex-1">
              {record.tournaments.map((tournament) => {
                const approved = tournament.permissionStatus === 'APPROVED';
                return (
                  <div
                    key={tournament.registrationId}
                    className="p-4 rounded-xl border border-gray-200 bg-gray-50/80 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-legacy-black">
                          {tournament.name}
                        </p>
                        <p className="text-xs text-legacy-muted mt-0.5">
                          {tournament.date} • {tournament.venue}
                          {tournament.entryFee > 0
                            ? ` • ₹${tournament.entryFee}`
                            : ''}
                        </p>
                      </div>
                      <StatusBadge
                        label={tournament.feePaid ? 'Fee Paid' : 'Fee Unpaid'}
                        variant={tournament.feePaid ? 'success' : 'danger'}
                      />
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {tournament.categories.map((cat) => (
                        <StatusBadge key={cat} label={cat} variant="dark" />
                      ))}
                    </div>

                    {/* Per-Tournament Medal & Certificate */}
                    {tournament.result && (
                      <div className="p-3 rounded-lg bg-white border border-gray-200 flex items-center justify-between gap-2 flex-wrap">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <StatusBadge
                              label={formatMedalLabel(tournament.result.medal)}
                              variant={getMedalBadgeVariant(
                                tournament.result.medal
                              )}
                            />
                            <span className="text-xs font-semibold text-legacy-black">
                              {tournament.result.category}
                            </span>
                          </div>
                          {tournament.result.remarks && (
                            <p className="text-xs text-legacy-muted">
                              {tournament.result.remarks}
                            </p>
                          )}
                        </div>

                        {tournament.result.certificateUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setCertPreview({
                                title: `${tournament.name} — ${formatMedalLabel(tournament.result!.medal)}`,
                                subtitle: `${selectedChild.fullName} • ${tournament.result?.category}`,
                                url: tournament.result?.certificateUrl || '',
                              })
                            }
                            className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-red-50 border border-red-200 text-legacy-red text-xs font-semibold hover:bg-legacy-red hover:text-white transition-colors cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>View Cert</span>
                          </button>
                        )}
                      </div>
                    )}

                    <div className="pt-2 border-t border-gray-200">
                      {approved ? (
                        <div className="flex items-center gap-2 text-xs font-semibold text-green-700">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>
                            Parent Permission Approved for{' '}
                            {selectedChild.fullName}
                          </span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={approvingId === tournament.registrationId}
                          onClick={() =>
                            handlePermissionApprove(tournament.registrationId)
                          }
                          className="w-full h-10 rounded-lg bg-legacy-red text-white text-xs font-semibold hover:bg-legacy-red-hover disabled:opacity-60 transition-colors cursor-pointer"
                        >
                          {approvingId === tournament.registrationId
                            ? 'Saving Approval...'
                            : 'Approve Participation Permission'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Announcements + Extra Achievements & Certificates */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Academy Announcements */}
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-bold text-legacy-black">
              Academy Announcements
            </h2>
            <Megaphone className="w-5 h-5 text-legacy-muted shrink-0" />
          </div>

          {dashboard.announcements.length === 0 ? (
            <p className="text-xs text-legacy-muted py-4">
              No academy notices right now.
            </p>
          ) : (
            <div className="space-y-3">
              {dashboard.announcements.map((notice) => (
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
          )}
        </div>

        {/* Extra Achievements & Certificates */}
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-bold text-legacy-black">
              Other Achievements &amp; Awards
            </h2>
            <Medal className="w-5 h-5 text-legacy-red shrink-0" />
          </div>

          {record.achievements.length === 0 ? (
            <p className="text-xs text-legacy-muted py-4">
              Additional awards and seminar certificates for{' '}
              {selectedChild.fullName} will appear here once recorded.
            </p>
          ) : (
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
                      {item.issuedBy ? ` • ${item.issuedBy}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.certificateUrl ? (
                      <button
                        type="button"
                        onClick={() =>
                          setCertPreview({
                            title: item.title,
                            subtitle: `${item.event} • ${item.date}`,
                            url: item.certificateUrl,
                          })
                        }
                        className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-red-50 border border-red-200 text-legacy-red text-xs font-semibold hover:bg-legacy-red hover:text-white transition-colors cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>View Cert</span>
                      </button>
                    ) : (
                      <StatusBadge
                        label={item.medal}
                        variant={item.medal === 'Gold' ? 'warning' : 'success'}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Certificate Viewer Modal */}
      {certPreview && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-3.5 bg-legacy-black text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold truncate">
                  {certPreview.title}
                </h3>
                {certPreview.subtitle && (
                  <p className="text-xs text-gray-300 truncate">
                    {certPreview.subtitle}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={certPreview.url}
                  download={`${certPreview.title.replace(/\s+/g, '-').toLowerCase()}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open / Save</span>
                </a>
                <button
                  type="button"
                  aria-label="Close certificate preview"
                  onClick={() => setCertPreview(null)}
                  className="p-1.5 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-4 bg-gray-100 flex-1 overflow-auto flex items-center justify-center">
              {isPdfDataUrl(certPreview.url) ? (
                <iframe
                  title={certPreview.title}
                  src={certPreview.url}
                  className="w-full h-[70vh] rounded-lg border border-gray-300 bg-white"
                />
              ) : (
                <img
                  src={certPreview.url}
                  alt={certPreview.title}
                  className="max-w-full max-h-[72vh] object-contain rounded-lg shadow"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}