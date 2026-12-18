import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import axios from 'axios';
import {
  AlertCircle,
  Award,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  MapPin,
  Plus,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import api from '../../services/api';

type ExamStatus = 'UPCOMING' | 'COMPLETED' | 'CANCELLED';
type ExamResult = 'PENDING' | 'PASS' | 'FAIL';

interface ExamRegistration {
  id: string;
  studentId: string;
  studentCode: string;
  studentName: string;
  currentBelt: string;
  currentBeltLabel: string;
  targetBelt: string;
  targetBeltLabel: string;
  practicalScore: number | null;
  writtenScore: number | null;
  result: ExamResult;
  remarks: string;
}

interface BeltExamItem {
  id: string;
  title: string;
  examDate: string;
  venue: string;
  examFee: number;
  description: string;
  status: ExamStatus;
  registrations: ExamRegistration[];
}

interface StudentExamOption {
  id: string;
  studentCode: string;
  fullName: string;
  currentBelt: string;
  currentBeltLabel: string;
  nextBelt: string;
  nextBeltLabel: string;
}

const BELT_ENUM_OPTIONS = [
  { value: 'WHITE', label: 'White Belt' },
  { value: 'YELLOW', label: 'Yellow Belt' },
  { value: 'ORANGE', label: 'Orange Belt' },
  { value: 'GREEN', label: 'Green Belt' },
  { value: 'BLUE', label: 'Blue Belt' },
  { value: 'PURPLE', label: 'Purple Belt' },
  { value: 'BROWN', label: 'Brown Belt' },
  { value: 'BLACK', label: 'Black Belt' },
];

export default function BeltExamsPage() {
  const [exams, setExams] = useState<BeltExamItem[]>([]);
  const [students, setStudents] = useState<StudentExamOption[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Create Exam Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState('');
  const [newVenue, setNewVenue] = useState('Legacy Martial Arts Dojo');
  const [newFee, setNewFee] = useState('500');
  const [newDesc, setNewDesc] = useState('');

  // Register Student Inline Form
  const [regStudentId, setRegStudentId] = useState('');
  const [regTargetBelt, setRegTargetBelt] = useState('YELLOW');

  // Grade Student Modal
  const [gradingReg, setGradingReg] = useState<ExamRegistration | null>(null);
  const [practicalScore, setPracticalScore] = useState('');
  const [writtenScore, setWrittenScore] = useState('');
  const [gradeResult, setGradeResult] = useState<ExamResult>('PASS');
  const [gradeRemarks, setGradeRemarks] = useState('');

  const loadData = async (preferredExamId?: string) => {
    try {
      const res = await api.get<{
        success: boolean;
        exams: BeltExamItem[];
        students: StudentExamOption[];
      }>('/belt-exams');

      setExams(res.data.exams);
      setStudents(res.data.students);

      const nextSelected =
        preferredExamId ||
        (res.data.exams.some((e) => e.id === selectedExamId)
          ? selectedExamId
          : res.data.exams[0]?.id || '');
      setSelectedExamId(nextSelected);

      if (res.data.students.length > 0 && !regStudentId) {
        setRegStudentId(res.data.students[0].id);
        setRegTargetBelt(res.data.students[0].nextBelt);
      }
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to load belt examinations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedExam = exams.find((e) => e.id === selectedExamId) || null;

  const handleStudentDropdownChange = (studentId: string) => {
    setRegStudentId(studentId);
    const found = students.find((s) => s.id === studentId);
    if (found) setRegTargetBelt(found.nextBelt);
  };

  const handleCreateExam = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDate) return;

    setSubmitting(true);
    setError('');
    setNotice('');

    try {
      const res = await api.post<{ success: boolean; exam: BeltExamItem }>(
        '/belt-exams',
        {
          title: newTitle.trim(),
          examDate: newDate,
          venue: newVenue.trim(),
          examFee: Number(newFee) || 0,
          description: newDesc.trim(),
        }
      );

      setShowCreateModal(false);
      setNewTitle('');
      setNewDate('');
      setNewDesc('');
      setNotice(`Scheduled "${res.data.exam.title}" in PostgreSQL.`);
      await loadData(res.data.exam.id);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to create belt exam.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (examId: string, status: ExamStatus) => {
    setError('');
    try {
      await api.patch(`/belt-exams/${examId}/status`, { status });
      setExams((prev) =>
        prev.map((e) => (e.id === examId ? { ...e, status } : e))
      );
    } catch {
      setError('Unable to update exam status.');
    }
  };

  const handleRegisterStudent = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedExam || !regStudentId) return;

    setSubmitting(true);
    setError('');
    setNotice('');

    try {
      const res = await api.post<{
        success: boolean;
        registration: ExamRegistration;
      }>(`/belt-exams/${selectedExam.id}/registrations`, {
        studentId: regStudentId,
        targetBelt: regTargetBelt,
      });

      setExams((prev) =>
        prev.map((exam) =>
          exam.id === selectedExam.id
            ? {
                ...exam,
                registrations: [...exam.registrations, res.data.registration],
              }
            : exam
        )
      );
      setNotice(
        `Registered ${res.data.registration.studentName} for ${res.data.registration.targetBeltLabel} grading.`
      );
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Could not register student.');
    } finally {
      setSubmitting(false);
    }
  };

  const openGradeModal = (reg: ExamRegistration) => {
    setGradingReg(reg);
    setPracticalScore(
      reg.practicalScore !== null ? String(reg.practicalScore) : ''
    );
    setWrittenScore(reg.writtenScore !== null ? String(reg.writtenScore) : '');
    setGradeResult(reg.result === 'PENDING' ? 'PASS' : reg.result);
    setGradeRemarks(reg.remarks || '');
  };

  const handleSaveGrade = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!gradingReg) return;

    setSubmitting(true);
    setError('');
    setNotice('');

    try {
      const res = await api.patch<{
        success: boolean;
        promoted: boolean;
      }>(`/belt-exams/registrations/${gradingReg.id}/grade`, {
        practicalScore:
          practicalScore.trim() === '' ? null : Number(practicalScore),
        writtenScore: writtenScore.trim() === '' ? null : Number(writtenScore),
        result: gradeResult,
        remarks: gradeRemarks.trim(),
      });

      setGradingReg(null);
      setNotice(
        res.data.promoted
          ? `${gradingReg.studentName} passed and was automatically promoted to ${gradingReg.targetBeltLabel}!`
          : `Saved exam result for ${gradingReg.studentName}.`
      );
      await loadData(selectedExamId);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to save exam grade.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveRegistration = async (regId: string) => {
    if (!selectedExam) return;
    setError('');
    try {
      await api.delete(`/belt-exams/registrations/${regId}`);
      setExams((prev) =>
        prev.map((exam) =>
          exam.id === selectedExam.id
            ? {
                ...exam,
                registrations: exam.registrations.filter((r) => r.id !== regId),
              }
            : exam
        )
      );
    } catch {
      setError('Failed to remove student registration.');
    }
  };

  const getExamBadge = (status: ExamStatus) => {
    if (status === 'UPCOMING') return 'warning';
    if (status === 'COMPLETED') return 'success';
    return 'danger';
  };

  const getResultBadge = (result: ExamResult) => {
    if (result === 'PASS') return 'success';
    if (result === 'FAIL') return 'danger';
    return 'neutral';
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-legacy-black">
            Belt Examinations &amp; Promotions
          </h2>
          <p className="text-sm text-legacy-muted">
            Schedule official APIOSSKA belt gradings, record written &amp;
            practical scores, and promote passing students
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg bg-legacy-red text-white text-sm font-semibold hover:bg-legacy-red-hover cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Schedule Belt Exam</span>
        </button>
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

      {notice && (
        <div className="flex items-start gap-2.5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-green-600" />
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-gray-200 rounded-xl p-12 flex items-center justify-center gap-2 text-sm text-legacy-muted">
          <Loader2 className="w-5 h-5 animate-spin text-legacy-black" />
          <span>Loading belt examinations...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Exams List */}
          <section className="lg:col-span-4 bg-white border border-gray-200 rounded-xl p-4 space-y-3 h-fit">
            <h3 className="text-sm font-bold uppercase tracking-wide text-legacy-muted px-1">
              Exam Sessions ({exams.length})
            </h3>

            {exams.length === 0 ? (
              <p className="text-xs text-legacy-muted p-4 text-center">
                No belt exams scheduled yet. Click &ldquo;Schedule Belt
                Exam&rdquo; to create one.
              </p>
            ) : (
              <div className="space-y-2">
                {exams.map((exam) => {
                  const isSelected = exam.id === selectedExamId;
                  return (
                    <button
                      key={exam.id}
                      type="button"
                      onClick={() => setSelectedExamId(exam.id)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-legacy-black text-white border-legacy-black'
                          : 'bg-gray-50/70 text-legacy-black border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-bold leading-snug">
                          {exam.title}
                        </p>
                        <StatusBadge
                          label={exam.status}
                          variant={getExamBadge(exam.status)}
                        />
                      </div>
                      <p
                        className={`text-xs mt-1.5 flex items-center gap-1.5 ${
                          isSelected ? 'text-gray-300' : 'text-legacy-muted'
                        }`}
                      >
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span>{exam.examDate}</span>
                        <span>•</span>
                        <span>{exam.registrations.length} candidates</span>
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right Column: Selected Exam Candidates & Grading */}
          <section className="lg:col-span-8 bg-white border border-gray-200 rounded-xl p-5 space-y-5">
            {!selectedExam ? (
              <div className="p-10 text-center space-y-2">
                <Award className="w-8 h-8 text-gray-300 mx-auto" />
                <p className="text-sm font-semibold text-legacy-black">
                  Select a belt exam to manage candidates
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-4 border-b border-gray-100">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-lg font-bold text-legacy-black">
                        {selectedExam.title}
                      </h3>
                      <StatusBadge
                        label={selectedExam.status}
                        variant={getExamBadge(selectedExam.status)}
                      />
                    </div>
                    <p className="text-xs text-legacy-muted mt-1 flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {selectedExam.examDate}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {selectedExam.venue}
                      </span>
                      {selectedExam.examFee > 0 && (
                        <span>Exam Fee: ₹{selectedExam.examFee}</span>
                      )}
                    </p>
                    {selectedExam.description && (
                      <p className="text-xs text-legacy-muted mt-2">
                        {selectedExam.description}
                      </p>
                    )}
                  </div>

                  <select
                    aria-label="Exam status"
                    value={selectedExam.status}
                    onChange={(e) =>
                      handleStatusChange(
                        selectedExam.id,
                        e.target.value as ExamStatus
                      )
                    }
                    className="h-9 px-3 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-legacy-black focus:outline-none focus:border-legacy-black shrink-0"
                  >
                    <option value="UPCOMING">Status: Upcoming</option>
                    <option value="COMPLETED">Status: Completed</option>
                    <option value="CANCELLED">Status: Cancelled</option>
                  </select>
                </div>

                {/* Add Candidate Bar */}
                <form
                  onSubmit={handleRegisterStudent}
                  className="p-4 rounded-xl bg-gray-50 border border-gray-200 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                >
                  <div className="sm:col-span-5">
                    <label className="block text-xs font-semibold text-legacy-black mb-1">
                      Register Student
                    </label>
                    <select
                      value={regStudentId}
                      onChange={(e) =>
                        handleStudentDropdownChange(e.target.value)
                      }
                      className="w-full h-10 px-3 rounded-lg border border-gray-300 bg-white text-xs focus:outline-none focus:border-legacy-black"
                    >
                      {students.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.fullName} ({s.currentBeltLabel})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-4">
                    <label className="block text-xs font-semibold text-legacy-black mb-1">
                      Testing For Belt
                    </label>
                    <select
                      value={regTargetBelt}
                      onChange={(e) => setRegTargetBelt(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-gray-300 bg-white text-xs focus:outline-none focus:border-legacy-black"
                    >
                      {BELT_ENUM_OPTIONS.map((b) => (
                        <option key={b.value} value={b.value}>
                          {b.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <button
                      type="submit"
                      disabled={submitting || students.length === 0}
                      className="w-full h-10 px-3 rounded-lg bg-legacy-black text-white text-xs font-semibold hover:bg-gray-800 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Add Candidate</span>
                    </button>
                  </div>
                </form>

                {/* Registered Candidates List */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-legacy-muted">
                    Registered Candidates ({selectedExam.registrations.length})
                  </h4>

                  {selectedExam.registrations.length === 0 ? (
                    <p className="text-xs text-legacy-muted py-6 text-center border border-dashed border-gray-200 rounded-xl">
                      No students registered for this exam yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden">
                      {selectedExam.registrations.map((reg) => (
                        <div
                          key={reg.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-sm font-bold text-legacy-black">
                                {reg.studentName}
                              </p>
                              <span className="text-xs font-mono text-legacy-muted">
                                {reg.studentCode}
                              </span>
                              <StatusBadge
                                label={reg.result}
                                variant={getResultBadge(reg.result)}
                              />
                            </div>
                            <p className="text-xs text-legacy-muted">
                              {reg.currentBeltLabel} →{' '}
                              <strong className="text-legacy-black">
                                {reg.targetBeltLabel}
                              </strong>
                              {reg.writtenScore !== null ||
                              reg.practicalScore !== null
                                ? ` • Written: ${reg.writtenScore ?? '—'}/100 • Practical: ${reg.practicalScore ?? '—'}/100`
                                : ''}
                            </p>
                            {reg.remarks && (
                              <p className="text-xs text-gray-500">
                                Remarks: {reg.remarks}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => openGradeModal(reg)}
                              className="h-9 px-3 rounded-lg bg-legacy-red text-white text-xs font-semibold hover:bg-legacy-red-hover inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <ClipboardCheck className="w-3.5 h-3.5" />
                              <span>
                                {reg.result === 'PENDING'
                                  ? 'Record Result'
                                  : 'Update Grade'}
                              </span>
                            </button>
                            <button
                              type="button"
                              title="Remove candidate"
                              onClick={() => handleRemoveRegistration(reg.id)}
                              className="p-2 rounded-lg border border-gray-200 text-gray-400 hover:text-legacy-red cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* Create Belt Exam Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-gray-200 p-6 shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-legacy-black">
                Schedule Belt Exam
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowCreateModal(false)}
                className="p-1 text-gray-400 hover:text-legacy-black cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateExam} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Exam Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Q1 2027 Color Belt Grading"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-legacy-black mb-1">
                    Exam Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-legacy-black mb-1">
                    Exam Fee (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={newFee}
                    onChange={(e) => setNewFee(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Venue
                </label>
                <input
                  type="text"
                  value={newVenue}
                  onChange={(e) => setNewVenue(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Notes / Syllabus Scope
                </label>
                <textarea
                  rows={2}
                  placeholder="Kihon, Kata, Kumite & pre-grading written test"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="w-full p-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                />
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 h-11 rounded-lg border border-gray-300 text-sm font-semibold text-legacy-black hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 h-11 rounded-lg bg-legacy-red text-white text-sm font-semibold hover:bg-legacy-red-hover disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Scheduling...' : 'Create Exam'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Result & Promote Belt Modal */}
      {gradingReg && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-gray-200 p-6 shadow-lg">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold text-legacy-black">
                Record Grading Result
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setGradingReg(null)}
                className="p-1 text-gray-400 hover:text-legacy-black cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-legacy-muted mb-4">
              <strong>{gradingReg.studentName}</strong> (
              {gradingReg.currentBeltLabel} →{' '}
              <strong>{gradingReg.targetBeltLabel}</strong>)
            </p>

            <form onSubmit={handleSaveGrade} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-legacy-black mb-1">
                    Written Score (0–100)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    placeholder="e.g., 85"
                    value={writtenScore}
                    onChange={(e) => setWrittenScore(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-legacy-black mb-1">
                    Practical Score (0–100)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    placeholder="e.g., 92"
                    value={practicalScore}
                    onChange={(e) => setPracticalScore(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Final Result *
                </label>
                <select
                  value={gradeResult}
                  onChange={(e) => setGradeResult(e.target.value as ExamResult)}
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:border-legacy-black"
                >
                  <option value="PASS">PASS (Auto-Promote Belt Rank)</option>
                  <option value="FAIL">FAIL (Retain Current Belt)</option>
                  <option value="PENDING">PENDING</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Examiner Remarks
                </label>
                <input
                  type="text"
                  placeholder="e.g., Strong Pinan Shodan kata & clean stances"
                  value={gradeRemarks}
                  onChange={(e) => setGradeRemarks(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                />
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setGradingReg(null)}
                  className="flex-1 h-11 rounded-lg border border-gray-300 text-sm font-semibold text-legacy-black hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 h-11 rounded-lg bg-green-600 text-white text-sm font-semibold hover:bg-green-700 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Saving...' : 'Save Result'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}