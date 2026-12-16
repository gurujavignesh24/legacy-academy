import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  ClipboardCheck,
  CreditCard,
  Eye,
  Mail,
  Medal,
  Phone,
  Search,
  Trophy,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import { ACADEMY_BATCHES, BELT_LEVELS } from '../../types/academy.types';
import type { StudentRecord } from '../../types/academy.types';
import {
  getPreviewStudents,
  savePreviewStudents,
} from '../../utils/previewStore';

type ProfileTab =
  | 'personal'
  | 'belt'
  | 'attendance'
  | 'fees'
  | 'tournaments'
  | 'achievements';

export default function StudentsPage() {
  const [students, setStudents] = useState<StudentRecord[]>(() =>
    getPreviewStudents()
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [beltFilter, setBeltFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>(
    'ALL'
  );
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    null
  );
  const [activeTab, setActiveTab] = useState<ProfileTab>('personal');

  const filteredStudents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return students.filter((student) => {
      const matchesSearch =
        !query ||
        student.fullName.toLowerCase().includes(query) ||
        student.studentCode.toLowerCase().includes(query) ||
        student.parentName.toLowerCase().includes(query) ||
        student.parentPhone.includes(query);

      const matchesBatch =
        batchFilter === 'ALL' || student.batchName === batchFilter;
      const matchesBelt =
        beltFilter === 'ALL' || student.beltLevel === beltFilter;
      const matchesStatus =
        statusFilter === 'ALL' || student.status === statusFilter;

      return matchesSearch && matchesBatch && matchesBelt && matchesStatus;
    });
  }, [students, searchQuery, batchFilter, beltFilter, statusFilter]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) ?? null,
    [students, selectedStudentId]
  );

  const toggleStudentStatus = (studentId: string) => {
    const updated = students.map((student) =>
      student.id === studentId
        ? {
            ...student,
            status:
              student.status === 'ACTIVE'
                ? ('INACTIVE' as const)
                : ('ACTIVE' as const),
          }
        : student
    );
    setStudents(updated);
    savePreviewStudents(updated);
  };

  const openProfile = (studentId: string) => {
    setSelectedStudentId(studentId);
    setActiveTab('personal');
  };

  const getFeeBadgeVariant = (status: StudentRecord['feeStatus']) => {
    if (status === 'PAID') return 'success';
    if (status === 'PENDING') return 'warning';
    return 'danger';
  };

  return (
    <div className="space-y-5">
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-legacy-black">
            Student Directory
          </h2>
          <p className="text-sm text-legacy-muted">
            Showing {filteredStudents.length} of {students.length} enrolled
            students
          </p>
        </div>

        <Link
          to="/admin/admissions"
          className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg bg-legacy-red text-white text-sm font-semibold hover:bg-legacy-red-hover transition-colors"
        >
          <UserPlus className="w-4 h-4" />
          <span>New Admission</span>
        </Link>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-5 relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by student name, ID, parent name or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-11 pl-10 pr-3.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
          />
        </div>

        <div className="md:col-span-3">
          <select
            aria-label="Filter by Batch"
            value={batchFilter}
            onChange={(e) => setBatchFilter(e.target.value)}
            className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:border-legacy-black"
          >
            <option value="ALL">All Batches</option>
            {ACADEMY_BATCHES.map((batch) => (
              <option key={batch} value={batch}>
                {batch}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            aria-label="Filter by Belt"
            value={beltFilter}
            onChange={(e) => setBeltFilter(e.target.value)}
            className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:border-legacy-black"
          >
            <option value="ALL">All Belts</option>
            {BELT_LEVELS.map((belt) => (
              <option key={belt} value={belt}>
                {belt}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            aria-label="Filter by Status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')
            }
            className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:border-legacy-black"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
          </select>
        </div>
      </div>

      {/* Empty Search Result */}
      {filteredStudents.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-10 text-center">
          <p className="text-base font-semibold text-legacy-black">
            No matching students found
          </p>
          <p className="text-sm text-legacy-muted mt-1">
            Try clearing your filters or register a new student.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hidden md:block bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold uppercase tracking-wide text-legacy-muted">
                    <th className="py-3.5 px-4">Student</th>
                    <th className="py-3.5 px-4">Belt</th>
                    <th className="py-3.5 px-4">Batch</th>
                    <th className="py-3.5 px-4">Parent Contact</th>
                    <th className="py-3.5 px-4">Fee</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {filteredStudents.map((student) => (
                    <tr
                      key={student.id}
                      className="hover:bg-gray-50/80 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          {student.photoUrl ? (
                            <img
                              src={student.photoUrl}
                              alt={student.fullName}
                              className="w-9 h-9 rounded-full object-cover border border-gray-200 shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-legacy-black text-white text-xs font-bold flex items-center justify-center shrink-0">
                              {student.fullName.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <p className="font-semibold text-legacy-black">
                              {student.fullName}
                            </p>
                            <p className="text-xs font-mono text-legacy-muted">
                              {student.studentCode}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge label={student.beltLevel} variant="neutral" />
                      </td>
                      <td className="py-3.5 px-4 text-xs text-legacy-muted">
                        {student.batchName}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-legacy-black text-xs">
                          {student.parentName}
                        </p>
                        <p className="text-xs text-legacy-muted tabular-nums">
                          {student.parentPhone}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge
                          label={student.feeStatus}
                          variant={getFeeBadgeVariant(student.feeStatus)}
                        />
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge
                          label={student.status}
                          variant={
                            student.status === 'ACTIVE' ? 'success' : 'neutral'
                          }
                        />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openProfile(student.id)}
                          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-legacy-black hover:bg-legacy-black hover:text-white transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Profile</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden space-y-3">
            {filteredStudents.map((student) => (
              <div
                key={student.id}
                className="bg-white border border-gray-200 rounded-xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {student.photoUrl ? (
                      <img
                        src={student.photoUrl}
                        alt={student.fullName}
                        className="w-10 h-10 rounded-full object-cover border border-gray-200 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-legacy-black text-white text-sm font-bold flex items-center justify-center shrink-0">
                        {student.fullName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-bold text-legacy-black truncate">
                        {student.fullName}
                      </p>
                      <p className="text-xs font-mono text-legacy-muted">
                        {student.studentCode}
                      </p>
                    </div>
                  </div>
                  <StatusBadge
                    label={student.status}
                    variant={student.status === 'ACTIVE' ? 'success' : 'neutral'}
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <StatusBadge label={student.beltLevel} variant="neutral" />
                  <StatusBadge
                    label={`Fee: ${student.feeStatus}`}
                    variant={getFeeBadgeVariant(student.feeStatus)}
                  />
                </div>

                <p className="text-xs text-legacy-muted">
                  {student.batchName} • Parent: {student.parentName} (
                  {student.parentPhone})
                </p>

                <button
                  type="button"
                  onClick={() => openProfile(student.id)}
                  className="w-full h-10 rounded-lg bg-legacy-black text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                  <span>View Full Profile</span>
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Student Profile Detail Drawer / Modal */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
          <div className="w-full max-w-xl bg-white h-full overflow-y-auto flex flex-col shadow-xl">
            {/* Drawer Header */}
            <div className="sticky top-0 bg-legacy-black text-white px-5 py-4 flex items-center justify-between gap-3 z-10">
              <div className="flex items-center gap-3 min-w-0">
                {selectedStudent.photoUrl ? (
                  <img
                    src={selectedStudent.photoUrl}
                    alt={selectedStudent.fullName}
                    className="w-11 h-11 rounded-full object-cover border border-white/30 shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-legacy-red text-white text-base font-bold flex items-center justify-center shrink-0">
                    {selectedStudent.fullName.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <h3 className="text-base font-bold truncate">
                    {selectedStudent.fullName}
                  </h3>
                  <p className="text-xs text-gray-300 font-mono">
                    {selectedStudent.studentCode} • {selectedStudent.beltLevel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close student profile"
                onClick={() => setSelectedStudentId(null)}
                className="p-2 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Active / Inactive Soft-Status Bar */}
            <div className="px-5 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <StatusBadge
                  label={selectedStudent.status}
                  variant={
                    selectedStudent.status === 'ACTIVE' ? 'success' : 'neutral'
                  }
                />
                <span className="text-xs text-legacy-muted">
                  Admitted {selectedStudent.admissionDate}
                </span>
              </div>
              <button
                type="button"
                onClick={() => toggleStudentStatus(selectedStudent.id)}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-legacy-black hover:bg-gray-100 cursor-pointer"
              >
                {selectedStudent.status === 'ACTIVE' ? (
                  <>
                    <UserX className="w-3.5 h-3.5 text-legacy-red" />
                    <span>Mark Inactive</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="w-3.5 h-3.5 text-green-600" />
                    <span>Reactivate</span>
                  </>
                )}
              </button>
            </div>

            {/* Profile Sub-Tabs */}
            <div className="px-5 pt-3 border-b border-gray-200 flex gap-1 overflow-x-auto">
              {(
                [
                  { id: 'personal', label: 'Personal' },
                  { id: 'belt', label: 'Belt History' },
                  { id: 'attendance', label: 'Attendance' },
                  { id: 'fees', label: 'Fees' },
                  { id: 'tournaments', label: 'Tournaments' },
                  { id: 'achievements', label: 'Achievements' },
                ] as Array<{ id: ProfileTab; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-2 text-xs font-semibold border-b-2 whitespace-nowrap cursor-pointer transition-colors ${
                    activeTab === tab.id
                      ? 'border-legacy-red text-legacy-red'
                      : 'border-transparent text-legacy-muted hover:text-legacy-black'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className="p-5 space-y-4 flex-1">
              {activeTab === 'personal' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="p-3 rounded-lg bg-gray-50 border border-gray-200">
                      <p className="text-xs text-legacy-muted">Date of Birth</p>
                      <p className="font-semibold text-legacy-black mt-0.5">
                        {selectedStudent.dateOfBirth}
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-gray-50 border border-gray-200">
                      <p className="text-xs text-legacy-muted">Gender</p>
                      <p className="font-semibold text-legacy-black mt-0.5">
                        {selectedStudent.gender}
                      </p>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-gray-200 space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wide text-legacy-muted">
                      Linked Parent Account
                    </p>
                    <p className="text-sm font-bold text-legacy-black">
                      {selectedStudent.parentName}
                    </p>
                    <div className="flex flex-wrap gap-4 text-xs text-legacy-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-legacy-black" />
                        {selectedStudent.parentPhone}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-legacy-black" />
                        {selectedStudent.parentEmail}
                      </span>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-gray-200 space-y-2 text-sm">
                    <p>
                      <span className="text-xs text-legacy-muted block">
                        Assigned Batch
                      </span>
                      <strong className="text-legacy-black">
                        {selectedStudent.batchName}
                      </strong>
                    </p>
                    <p>
                      <span className="text-xs text-legacy-muted block">
                        Emergency Contact
                      </span>
                      <strong className="text-legacy-black tabular-nums">
                        {selectedStudent.emergencyContact}
                      </strong>
                    </p>
                    <p>
                      <span className="text-xs text-legacy-muted block">
                        Address
                      </span>
                      <span className="text-legacy-black">
                        {selectedStudent.address}
                      </span>
                    </p>
                    <p>
                      <span className="text-xs text-legacy-muted block">
                        Medical Notes
                      </span>
                      <span className="text-legacy-black">
                        {selectedStudent.medicalNotes || 'None'}
                      </span>
                    </p>
                  </div>
                </div>
              )}

              {activeTab === 'belt' && (
                <div className="p-4 rounded-xl border border-gray-200 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-legacy-black">
                    <Award className="w-4 h-4 text-legacy-red" />
                    <span>Current Rank: {selectedStudent.beltLevel}</span>
                  </div>
                  <p className="text-xs text-legacy-muted">
                    Full historical belt examination logs (practical + written
                    scores) will sync directly from PostgreSQL in Phase 7.
                  </p>
                </div>
              )}

              {activeTab === 'attendance' && (
                <div className="p-4 rounded-xl border border-gray-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-sm font-bold text-legacy-black">
                      <ClipboardCheck className="w-4 h-4 text-green-600" />
                      Monthly Attendance Rate
                    </span>
                    <span className="text-lg font-extrabold tabular-nums text-legacy-black">
                      {selectedStudent.monthlyAttendancePct}%
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-gray-100 overflow-hidden">
                    <div
                      style={{
                        width: `${selectedStudent.monthlyAttendancePct}%`,
                      }}
                      className="h-full bg-legacy-black rounded-full"
                    />
                  </div>
                </div>
              )}

              {activeTab === 'fees' && (
                <div className="p-4 rounded-xl border border-gray-200 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <CreditCard className="w-4 h-4 text-legacy-black" />
                    <span className="text-sm font-bold text-legacy-black">
                      Current Month Fee Status
                    </span>
                  </div>
                  <StatusBadge
                    label={selectedStudent.feeStatus}
                    variant={getFeeBadgeVariant(selectedStudent.feeStatus)}
                  />
                </div>
              )}

              {activeTab === 'tournaments' && (
                <div className="p-4 rounded-xl border border-gray-200 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-legacy-black">
                    <Trophy className="w-4 h-4 text-legacy-black" />
                    <span>Tournament Participation</span>
                  </div>
                  <p className="text-xs text-legacy-muted">
                    Registered Kata &amp; Kumite entries and parent permission
                    records will display here once connected to the backend.
                  </p>
                </div>
              )}

              {activeTab === 'achievements' && (
                <div className="p-4 rounded-xl border border-gray-200 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-legacy-black">
                    <Medal className="w-4 h-4 text-legacy-red" />
                    <span>Medals &amp; Certificates</span>
                  </div>
                  <p className="text-xs text-legacy-muted">
                    Uploaded tournament certificates and belt diplomas appear in
                    this tab for both instructor and parent visibility.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}