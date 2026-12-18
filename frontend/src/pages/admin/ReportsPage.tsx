import { useEffect, useState } from 'react';
import axios from 'axios';
import {
  AlertCircle,
  Award,
  ClipboardCheck,
  CreditCard,
  Download,
  Loader2,
  Printer,
  Trophy,
  Users,
} from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import api from '../../services/api';

type ReportTab = 'fees' | 'attendance' | 'students' | 'exams' | 'tournaments';

interface ReportsPayload {
  month: string;
  kpis: {
    totalStudents: number;
    activeStudents: number;
    avgAttendancePct: number;
    collectedTotal: number;
    pendingTotal: number;
    examsPassed: number;
    totalMedals: number;
    goldCount: number;
    silverCount: number;
    bronzeCount: number;
  };
  studentRows: Array<{
    studentCode: string;
    fullName: string;
    beltLabel: string;
    batchName: string;
    parentName: string;
    parentPhone: string;
    admissionDate: string;
    status: string;
  }>;
  attendanceRows: Array<{
    studentCode: string;
    fullName: string;
    batchName: string;
    status: string;
    present: number;
    absent: number;
    leave: number;
    total: number;
    attendancePct: number;
  }>;
  feeRows: Array<{
    id: string;
    studentCode: string;
    studentName: string;
    billingMonth: string;
    billingLabel: string;
    amount: number;
    dueDate: string;
    status: string;
    paymentDate: string;
    paymentMethod: string;
    referenceNote: string;
  }>;
  examRows: Array<{
    examTitle: string;
    examDate: string;
    studentCode: string;
    studentName: string;
    currentBelt: string;
    targetBelt: string;
    writtenScore: string;
    practicalScore: string;
    result: string;
  }>;
  tournamentRows: Array<{
    tournamentName: string;
    startDate: string;
    level: string;
    studentCode: string;
    studentName: string;
    categories: string;
    parentPermission: string;
    feePaid: string;
    medal: string;
  }>;
}

function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>
) {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  );
  const [activeTab, setActiveTab] = useState<ReportTab>('fees');
  const [data, setData] = useState<ReportsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError('');

    api
      .get<{ success: boolean } & ReportsPayload>('/reports/summary', {
        params: { month: selectedMonth },
      })
      .then((res) => {
        if (!mounted) return;
        setData({
          month: res.data.month,
          kpis: res.data.kpis,
          studentRows: res.data.studentRows,
          attendanceRows: res.data.attendanceRows,
          feeRows: res.data.feeRows,
          examRows: res.data.examRows,
          tournamentRows: res.data.tournamentRows,
        });
      })
      .catch((err) => {
        if (!mounted) return;
        const msg = axios.isAxiosError(err)
          ? (err.response?.data as { message?: string })?.message
          : undefined;
        setError(msg || 'Failed to load reports from database.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [selectedMonth]);

  const handleExportCurrentTab = () => {
    if (!data) return;

    if (activeTab === 'fees') {
      downloadCsv(
        `legacy-monthly-fees-${data.month}.csv`,
        [
          'Student ID',
          'Student Name',
          'Billing Month',
          'Amount (INR)',
          'Due Date',
          'Status',
          'Payment Date',
          'Method',
          'Reference',
        ],
        data.feeRows.map((r) => [
          r.studentCode,
          r.studentName,
          r.billingLabel,
          r.amount,
          r.dueDate,
          r.status,
          r.paymentDate,
          r.paymentMethod,
          r.referenceNote,
        ])
      );
    } else if (activeTab === 'attendance') {
      downloadCsv(
        `legacy-attendance-${data.month}.csv`,
        [
          'Student ID',
          'Student Name',
          'Batch',
          'Present',
          'Absent',
          'Leave',
          'Total Sessions',
          'Attendance %',
        ],
        data.attendanceRows.map((r) => [
          r.studentCode,
          r.fullName,
          r.batchName,
          r.present,
          r.absent,
          r.leave,
          r.total,
          `${r.attendancePct}%`,
        ])
      );
    } else if (activeTab === 'students') {
      downloadCsv(
        `legacy-students-roster.csv`,
        [
          'Student ID',
          'Student Name',
          'Belt Rank',
          'Batch',
          'Parent Name',
          'Parent Phone',
          'Admission Date',
          'Status',
        ],
        data.studentRows.map((r) => [
          r.studentCode,
          r.fullName,
          r.beltLabel,
          r.batchName,
          r.parentName,
          r.parentPhone,
          r.admissionDate,
          r.status,
        ])
      );
    } else if (activeTab === 'exams') {
      downloadCsv(
        `legacy-belt-exams.csv`,
        [
          'Exam Title',
          'Exam Date',
          'Student ID',
          'Student Name',
          'Current Belt',
          'Target Belt',
          'Written',
          'Practical',
          'Result',
        ],
        data.examRows.map((r) => [
          r.examTitle,
          r.examDate,
          r.studentCode,
          r.studentName,
          r.currentBelt,
          r.targetBelt,
          r.writtenScore,
          r.practicalScore,
          r.result,
        ])
      );
    } else {
      downloadCsv(
        `legacy-tournaments.csv`,
        [
          'Tournament',
          'Date',
          'Level',
          'Student ID',
          'Student Name',
          'Categories',
          'Parent Permission',
          'Entry Fee',
          'Medal',
        ],
        data.tournamentRows.map((r) => [
          r.tournamentName,
          r.startDate,
          r.level,
          r.studentCode,
          r.studentName,
          r.categories,
          r.parentPermission,
          r.feePaid,
          r.medal,
        ])
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Header + Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-legacy-black">
            Reports &amp; CSV Export
          </h2>
          <p className="text-sm text-legacy-muted">
            Review live academy reports and download Excel-ready CSV sheets or
            print PDF summaries
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            aria-label="Select report month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="h-10 px-3 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-legacy-black focus:outline-none focus:border-legacy-black"
          />
          <button
            type="button"
            onClick={() => window.print()}
            className="h-10 px-3.5 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-legacy-black hover:bg-gray-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print / PDF</span>
          </button>
          <button
            type="button"
            disabled={!data}
            onClick={handleExportCurrentTab}
            className="h-10 px-4 rounded-lg bg-legacy-red text-white text-xs font-semibold hover:bg-legacy-red-hover disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-legacy-red" />
          <span>{error}</span>
        </div>
      )}

      {loading || !data ? (
        <div className="bg-white border border-gray-200 rounded-xl p-12 flex items-center justify-center gap-2 text-sm text-legacy-muted">
          <Loader2 className="w-5 h-5 animate-spin text-legacy-black" />
          <span>Generating live academy reports...</span>
        </div>
      ) : (
        <>
          {/* Summary KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <p className="text-xs font-semibold text-legacy-muted flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" /> Active Students
              </p>
              <p className="text-xl font-extrabold text-legacy-black tabular-nums mt-1">
                {data.kpis.activeStudents} / {data.kpis.totalStudents}
              </p>
            </div>

            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <p className="text-xs font-semibold text-legacy-muted flex items-center gap-1.5">
                <ClipboardCheck className="w-3.5 h-3.5" /> Month Attendance
              </p>
              <p className="text-xl font-extrabold text-legacy-black tabular-nums mt-1">
                {data.kpis.avgAttendancePct}%
              </p>
            </div>

            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <p className="text-xs font-semibold text-green-700 flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5" /> Fees Collected
              </p>
              <p className="text-xl font-extrabold text-green-700 tabular-nums mt-1">
                ₹{data.kpis.collectedTotal.toLocaleString('en-IN')}
              </p>
            </div>

            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <p className="text-xs font-semibold text-legacy-red flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5" /> Pending Dues
              </p>
              <p className="text-xl font-extrabold text-legacy-red tabular-nums mt-1">
                ₹{data.kpis.pendingTotal.toLocaleString('en-IN')}
              </p>
            </div>

            <div className="bg-white border border-gray-200 rounded-xl p-4 col-span-2 lg:col-span-1">
              <p className="text-xs font-semibold text-amber-700 flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5" /> Medals Won
              </p>
              <p className="text-xl font-extrabold text-legacy-black tabular-nums mt-1">
                {data.kpis.totalMedals}{' '}
                <span className="text-xs font-medium text-legacy-muted">
                  ({data.kpis.goldCount}G / {data.kpis.silverCount}S /{' '}
                  {data.kpis.bronzeCount}B)
                </span>
              </p>
            </div>
          </div>

          {/* Report Tabs */}
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className="px-4 pt-3 border-b border-gray-200 flex gap-2 overflow-x-auto">
              {(
                [
                  { id: 'fees', label: `Monthly Fees (${data.feeRows.length})` },
                  {
                    id: 'attendance',
                    label: `Attendance ${data.month} (${data.attendanceRows.length})`,
                  },
                  {
                    id: 'students',
                    label: `Student Roster (${data.studentRows.length})`,
                  },
                  {
                    id: 'exams',
                    label: `Belt Exams (${data.examRows.length})`,
                  },
                  {
                    id: 'tournaments',
                    label: `Tournaments (${data.tournamentRows.length})`,
                  },
                ] as Array<{ id: ReportTab; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap cursor-pointer ${
                    activeTab === tab.id
                      ? 'border-legacy-red text-legacy-red'
                      : 'border-transparent text-legacy-muted hover:text-legacy-black'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="overflow-x-auto">
              {activeTab === 'fees' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200 text-legacy-muted uppercase">
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Billing Month</th>
                      <th className="py-3 px-4">Amount</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Paid On</th>
                      <th className="py-3 px-4">Method / Ref</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {data.feeRows.map((row) => (
                      <tr key={row.id}>
                        <td className="py-3 px-4 font-semibold text-legacy-black">
                          {row.studentName}{' '}
                          <span className="font-mono font-normal text-legacy-muted">
                            ({row.studentCode})
                          </span>
                        </td>
                        <td className="py-3 px-4">{row.billingLabel}</td>
                        <td className="py-3 px-4 font-bold tabular-nums">
                          ₹{row.amount}
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge
                            label={row.status}
                            variant={
                              row.status === 'PAID'
                                ? 'success'
                                : row.status === 'PENDING'
                                  ? 'warning'
                                  : 'danger'
                            }
                          />
                        </td>
                        <td className="py-3 px-4">{row.paymentDate}</td>
                        <td className="py-3 px-4 text-legacy-muted">
                          {row.paymentMethod}
                          {row.referenceNote !== '—'
                            ? ` (${row.referenceNote})`
                            : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {activeTab === 'attendance' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200 text-legacy-muted uppercase">
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Batch</th>
                      <th className="py-3 px-4">Present</th>
                      <th className="py-3 px-4">Absent</th>
                      <th className="py-3 px-4">Leave</th>
                      <th className="py-3 px-4">Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {data.attendanceRows.map((row) => (
                      <tr key={row.studentCode}>
                        <td className="py-3 px-4 font-semibold text-legacy-black">
                          {row.fullName}{' '}
                          <span className="font-mono font-normal text-legacy-muted">
                            ({row.studentCode})
                          </span>
                        </td>
                        <td className="py-3 px-4 text-legacy-muted">
                          {row.batchName}
                        </td>
                        <td className="py-3 px-4 font-bold text-green-700 tabular-nums">
                          {row.present}
                        </td>
                        <td className="py-3 px-4 font-bold text-legacy-red tabular-nums">
                          {row.absent}
                        </td>
                        <td className="py-3 px-4 font-bold text-amber-700 tabular-nums">
                          {row.leave}
                        </td>
                        <td className="py-3 px-4 font-bold tabular-nums">
                          {row.total > 0 ? `${row.attendancePct}%` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {activeTab === 'students' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200 text-legacy-muted uppercase">
                      <th className="py-3 px-4">ID</th>
                      <th className="py-3 px-4">Name</th>
                      <th className="py-3 px-4">Belt</th>
                      <th className="py-3 px-4">Batch</th>
                      <th className="py-3 px-4">Parent Contact</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {data.studentRows.map((row) => (
                      <tr key={row.studentCode}>
                        <td className="py-3 px-4 font-mono">{row.studentCode}</td>
                        <td className="py-3 px-4 font-semibold text-legacy-black">
                          {row.fullName}
                        </td>
                        <td className="py-3 px-4">{row.beltLabel}</td>
                        <td className="py-3 px-4 text-legacy-muted">
                          {row.batchName}
                        </td>
                        <td className="py-3 px-4">
                          {row.parentName} ({row.parentPhone})
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge
                            label={row.status}
                            variant={
                              row.status === 'ACTIVE' ? 'success' : 'neutral'
                            }
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {activeTab === 'exams' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200 text-legacy-muted uppercase">
                      <th className="py-3 px-4">Exam</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Grading</th>
                      <th className="py-3 px-4">Scores (W / P)</th>
                      <th className="py-3 px-4">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {data.examRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-8 text-center text-legacy-muted"
                        >
                          <Award className="w-6 h-6 mx-auto mb-1 text-gray-300" />
                          No belt exam registrations recorded yet.
                        </td>
                      </tr>
                    ) : (
                      data.examRows.map((row, idx) => (
                        <tr key={`${row.studentCode}-${idx}`}>
                          <td className="py-3 px-4 font-semibold text-legacy-black">
                            {row.examTitle}
                          </td>
                          <td className="py-3 px-4">{row.examDate}</td>
                          <td className="py-3 px-4">
                            {row.studentName} ({row.studentCode})
                          </td>
                          <td className="py-3 px-4">
                            {row.currentBelt} → {row.targetBelt}
                          </td>
                          <td className="py-3 px-4 tabular-nums">
                            {row.writtenScore} / {row.practicalScore}
                          </td>
                          <td className="py-3 px-4">
                            <StatusBadge
                              label={row.result}
                              variant={
                                row.result === 'PASS'
                                  ? 'success'
                                  : row.result === 'FAIL'
                                    ? 'danger'
                                    : 'neutral'
                              }
                            />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {activeTab === 'tournaments' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200 text-legacy-muted uppercase">
                      <th className="py-3 px-4">Tournament</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Categories</th>
                      <th className="py-3 px-4">Permission</th>
                      <th className="py-3 px-4">Medal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {data.tournamentRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-8 text-center text-legacy-muted"
                        >
                          No tournament entries recorded yet.
                        </td>
                      </tr>
                    ) : (
                      data.tournamentRows.map((row, idx) => (
                        <tr key={`${row.studentCode}-${idx}`}>
                          <td className="py-3 px-4 font-semibold text-legacy-black">
                            {row.tournamentName}
                          </td>
                          <td className="py-3 px-4">{row.startDate}</td>
                          <td className="py-3 px-4">
                            {row.studentName} ({row.studentCode})
                          </td>
                          <td className="py-3 px-4">{row.categories}</td>
                          <td className="py-3 px-4">
                            <StatusBadge
                              label={row.parentPermission}
                              variant={
                                row.parentPermission === 'APPROVED'
                                  ? 'success'
                                  : row.parentPermission === 'DECLINED'
                                    ? 'danger'
                                    : 'warning'
                              }
                            />
                          </td>
                          <td className="py-3 px-4 font-bold">{row.medal}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}