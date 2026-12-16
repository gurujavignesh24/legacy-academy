import { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Save,
  Users,
} from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import { ACADEMY_BATCHES } from '../../types/academy.types';
import { getPreviewStudents } from '../../utils/previewStore';

type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LEAVE';

// Stored as: { "2026-12-16": { "stu-001": "PRESENT", "stu-002": "LEAVE" } }
type AttendanceStore = Record<string, Record<string, AttendanceStatus>>;

const ATTENDANCE_STORAGE_KEY = 'legacy_preview_attendance_v1';

function loadAttendanceStore(): AttendanceStore {
  try {
    const raw = localStorage.getItem(ATTENDANCE_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AttendanceStore) : {};
  } catch {
    return {};
  }
}

function saveAttendanceStore(data: AttendanceStore): void {
  localStorage.setItem(ATTENDANCE_STORAGE_KEY, JSON.stringify(data));
}

export default function AttendancePage() {
  const activeStudents = useMemo(
    () => getPreviewStudents().filter((s) => s.status === 'ACTIVE'),
    []
  );

  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [selectedBatch, setSelectedBatch] = useState<string>('ALL');
  const [store, setStore] = useState<AttendanceStore>(() =>
    loadAttendanceStore()
  );
  const [savedNotice, setSavedNotice] = useState('');

  const batchStudents = useMemo(() => {
    if (selectedBatch === 'ALL') return activeStudents;
    return activeStudents.filter((s) => s.batchName === selectedBatch);
  }, [activeStudents, selectedBatch]);

  const dateRecord = store[selectedDate] || {};

  const setStudentStatus = (studentId: string, status: AttendanceStatus) => {
    setSavedNotice('');
    setStore((prev) => ({
      ...prev,
      [selectedDate]: {
        ...(prev[selectedDate] || {}),
        [studentId]: status,
      },
    }));
  };

  const markAllPresent = () => {
    setSavedNotice('');
    const updatedForDate: Record<string, AttendanceStatus> = {
      ...(store[selectedDate] || {}),
    };
    batchStudents.forEach((student) => {
      updatedForDate[student.id] = 'PRESENT';
    });
    setStore((prev) => ({
      ...prev,
      [selectedDate]: updatedForDate,
    }));
  };

  const handleSaveSession = () => {
    saveAttendanceStore(store);
    setSavedNotice(
      `Attendance saved for ${selectedDate}. Re-saving updates the same session record (no duplicates created).`
    );
  };

  const summary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let leave = 0;
    batchStudents.forEach((student) => {
      const st = dateRecord[student.id];
      if (st === 'PRESENT') present += 1;
      else if (st === 'ABSENT') absent += 1;
      else if (st === 'LEAVE') leave += 1;
    });
    const marked = present + absent + leave;
    const percentage =
      batchStudents.length > 0
        ? Math.round((present / batchStudents.length) * 100)
        : 0;
    return {
      total: batchStudents.length,
      present,
      absent,
      leave,
      unmarked: batchStudents.length - marked,
      percentage,
    };
  }, [batchStudents, dateRecord]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-legacy-black">
            Daily Attendance
          </h2>
          <p className="text-sm text-legacy-muted">
            Mark batch-wise Present, Absent, or Leave records for active
            students
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={markAllPresent}
            className="h-10 px-4 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-legacy-black hover:bg-gray-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ClipboardCheck className="w-4 h-4 text-green-600" />
            <span>Mark All Present</span>
          </button>
          <button
            type="button"
            onClick={handleSaveSession}
            className="h-10 px-4 rounded-lg bg-legacy-red text-white text-xs font-semibold hover:bg-legacy-red-hover inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save Attendance</span>
          </button>
        </div>
      </div>

      {/* Filters Row */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-legacy-muted mb-1">
            Session Date
          </label>
          <div className="relative">
            <Calendar className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                setSelectedDate(e.target.value);
                setSavedNotice('');
              }}
              className="w-full h-11 pl-10 pr-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-legacy-muted mb-1">
            Filter Batch
          </label>
          <select
            value={selectedBatch}
            onChange={(e) => {
              setSelectedBatch(e.target.value);
              setSavedNotice('');
            }}
            className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:border-legacy-black"
          >
            <option value="ALL">All Active Batches</option>
            {ACADEMY_BATCHES.map((batch) => (
              <option key={batch} value={batch}>
                {batch}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Live Session Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-legacy-muted">Total Roster</p>
          <p className="text-xl font-extrabold text-legacy-black tabular-nums mt-1">
            {summary.total}
          </p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-green-700">Present</p>
          <p className="text-xl font-extrabold text-green-700 tabular-nums mt-1">
            {summary.present}
          </p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-legacy-red">Absent</p>
          <p className="text-xl font-extrabold text-legacy-red tabular-nums mt-1">
            {summary.absent}
          </p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-amber-700">On Leave</p>
          <p className="text-xl font-extrabold text-amber-700 tabular-nums mt-1">
            {summary.leave}
          </p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4 col-span-2 lg:col-span-1">
          <p className="text-xs font-semibold text-legacy-muted">
            Session Rate
          </p>
          <p className="text-xl font-extrabold text-legacy-black tabular-nums mt-1">
            {summary.percentage}%
          </p>
        </div>
      </div>

      {/* Saved Confirmation Banner */}
      {savedNotice && (
        <div className="flex items-start gap-2.5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-green-600" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Attendance Marking List */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wide text-legacy-muted inline-flex items-center gap-1.5">
            <Users className="w-4 h-4" />
            Active Students ({batchStudents.length})
          </span>
          {summary.unmarked > 0 && (
            <StatusBadge
              label={`${summary.unmarked} unmarked`}
              variant="warning"
            />
          )}
        </div>

        <div className="divide-y divide-gray-100">
          {batchStudents.map((student) => {
            const currentStatus = dateRecord[student.id];
            return (
              <div
                key={student.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-bold text-legacy-black">
                      {student.fullName}
                    </p>
                    <span className="text-xs font-mono text-legacy-muted">
                      {student.studentCode}
                    </span>
                    <StatusBadge label={student.beltLevel} variant="neutral" />
                  </div>
                  <p className="text-xs text-legacy-muted mt-0.5">
                    {student.batchName}
                  </p>
                </div>

                {/* Touch-Friendly 44px Status Controls */}
                <div className="grid grid-cols-3 gap-2 sm:w-72 shrink-0">
                  <button
                    type="button"
                    onClick={() => setStudentStatus(student.id, 'PRESENT')}
                    className={`h-11 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      currentStatus === 'PRESENT'
                        ? 'bg-green-600 text-white border-green-600'
                        : 'bg-white text-legacy-black border-gray-300 hover:bg-green-50'
                    }`}
                  >
                    Present
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudentStatus(student.id, 'ABSENT')}
                    className={`h-11 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      currentStatus === 'ABSENT'
                        ? 'bg-legacy-red text-white border-legacy-red'
                        : 'bg-white text-legacy-black border-gray-300 hover:bg-red-50'
                    }`}
                  >
                    Absent
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudentStatus(student.id, 'LEAVE')}
                    className={`h-11 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      currentStatus === 'LEAVE'
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-white text-legacy-black border-gray-300 hover:bg-amber-50'
                    }`}
                  >
                    Leave
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}