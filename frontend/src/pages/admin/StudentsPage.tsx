import { useEffect, useMemo, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import {
  AlertCircle,
  Award,
  Camera,
  Check,
  ClipboardCheck,
  CreditCard,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  Mail,
  Medal,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  Trophy,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import api from '../../services/api';
import { BELT_LEVELS } from '../../types/academy.types';
import type { BatchOption, StudentRecord } from '../../types/academy.types';

type StudentStatusValue = 'ACTIVE' | 'INACTIVE' | 'ON_LEAVE';
type MedalValue = 'GOLD' | 'SILVER' | 'BRONZE' | 'PARTICIPATION';
type PermissionValue = 'PENDING' | 'APPROVED' | 'DECLINED';

interface StudentWithFee extends Omit<StudentRecord, 'status'> {
  status: StudentStatusValue;
  monthlyFee?: number;
}

interface EditStudentFormState {
  fullName: string;
  dateOfBirth: string;
  gender: 'Male' | 'Female' | 'Other';
  beltLevel: string;
  batchId: string;
  status: StudentStatusValue;
  monthlyFee: string;
  emergencyContact: string;
  address: string;
  medicalNotes: string;
  photoUrl: string;
}

interface BeltHistoryEntry {
  id: string;
  beltLevel: string;
  achievedDate: string;
  certificateNumber: string;
  certificateUrl: string;
  remarks: string;
}

interface TournamentResultEntry {
  id: string;
  category: string;
  medal: MedalValue;
  certificateUrl: string;
  remarks: string;
}

interface StudentTournamentRegistration {
  id: string;
  tournamentId: string;
  tournamentName: string;
  startDate: string;
  venue: string;
  level: string;
  entryFee: number;
  status: string;
  categories: string[];
  parentPermission: PermissionValue;
  feePaid: boolean;
  result: TournamentResultEntry | null;
}

interface AvailableTournamentOption {
  id: string;
  name: string;
  startDate: string;
  venue: string;
  level: string;
  entryFee: number;
  status: string;
}

interface AchievementEntry {
  id: string;
  title: string;
  eventName: string;
  achievedDate: string;
  category: string;
  issuedBy: string;
  certificateUrl: string;
}

interface CertificatePreviewState {
  title: string;
  subtitle?: string;
  url: string;
}

type ProfileTab =
  | 'personal'
  | 'belt'
  | 'attendance'
  | 'fees'
  | 'tournaments'
  | 'achievements';

function getStatusBadgeVariant(
  status: StudentStatusValue
): 'success' | 'warning' | 'neutral' {
  if (status === 'ACTIVE') return 'success';
  if (status === 'ON_LEAVE') return 'warning';
  return 'neutral';
}

function getStatusLabel(status: StudentStatusValue): string {
  if (status === 'ON_LEAVE') return 'ON LEAVE';
  return status;
}

function getMedalBadgeVariant(
  medal: MedalValue
): 'success' | 'warning' | 'neutral' | 'danger' {
  if (medal === 'GOLD') return 'warning';
  if (medal === 'SILVER') return 'neutral';
  if (medal === 'BRONZE') return 'danger';
  return 'success';
}

function getPermissionBadgeVariant(
  status: PermissionValue
): 'success' | 'warning' | 'danger' {
  if (status === 'APPROVED') return 'success';
  if (status === 'DECLINED') return 'danger';
  return 'warning';
}

function isPdfDataUrl(url: string): boolean {
  return (
    url.startsWith('data:application/pdf') ||
    url.toLowerCase().endsWith('.pdf')
  );
}

export default function StudentsPage() {
  const [students, setStudents] = useState<StudentWithFee[]>([]);
  const [batches, setBatches] = useState<BatchOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [studentToDelete, setStudentToDelete] = useState<StudentWithFee | null>(
    null
  );
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Monthly Fee edit state (inside Profile -> Fees tab)
  const [editingFeeValue, setEditingFeeValue] = useState('500');
  const [savingFee, setSavingFee] = useState(false);
  const [feeSaveMessage, setFeeSaveMessage] = useState('');

  // Full Student Edit Modal state
  const [editingStudent, setEditingStudent] = useState<StudentWithFee | null>(
    null
  );
  const [editForm, setEditForm] = useState<EditStudentFormState>({
    fullName: '',
    dateOfBirth: '',
    gender: 'Male',
    beltLevel: 'White Belt',
    batchId: '',
    status: 'ACTIVE',
    monthlyFee: '500',
    emergencyContact: '',
    address: '',
    medicalNotes: '',
    photoUrl: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Filters & Drawer state
  const [searchQuery, setSearchQuery] = useState('');
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [beltFilter, setBeltFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | StudentStatusValue>(
    'ALL'
  );
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    null
  );
  const [activeTab, setActiveTab] = useState<ProfileTab>('personal');

  // Certificate Viewer Modal
  const [certPreview, setCertPreview] =
    useState<CertificatePreviewState | null>(null);

  // Belt History tab state
  const [beltHistory, setBeltHistory] = useState<BeltHistoryEntry[]>([]);
  const [loadingBelt, setLoadingBelt] = useState(false);
  const [savingBelt, setSavingBelt] = useState(false);
  const [beltForm, setBeltForm] = useState({
    beltLevel: 'Yellow Belt',
    achievedDate: new Date().toISOString().split('T')[0],
    certificateNumber: '',
    certificateUrl: '',
    remarks: '',
    updateCurrentBelt: true,
  });

  // Tournaments tab state
  const [tournamentRegs, setTournamentRegs] = useState<
    StudentTournamentRegistration[]
  >([]);
  const [availableTournaments, setAvailableTournaments] = useState<
    AvailableTournamentOption[]
  >([]);
  const [loadingTournaments, setLoadingTournaments] = useState(false);
  const [savingTournamentReg, setSavingTournamentReg] = useState(false);
  const [togglingFeeRegId, setTogglingFeeRegId] = useState<string | null>(null);
  const [regForm, setRegForm] = useState({
    tournamentId: '',
    kata: true,
    kumite: false,
    feePaid: false,
  });

  // Per-tournament result & certificate editor state
  const [editingResultReg, setEditingResultReg] =
    useState<StudentTournamentRegistration | null>(null);
  const [resultForm, setResultForm] = useState<{
    category: string;
    medal: MedalValue;
    certificateUrl: string;
    remarks: string;
  }>({
    category: 'Kata',
    medal: 'PARTICIPATION',
    certificateUrl: '',
    remarks: '',
  });
  const [savingResult, setSavingResult] = useState(false);

  // Achievements tab state
  const [achievements, setAchievements] = useState<AchievementEntry[]>([]);
  const [loadingAchievements, setLoadingAchievements] = useState(false);
  const [savingAchievement, setSavingAchievement] = useState(false);
  const [achievementForm, setAchievementForm] = useState({
    title: '',
    eventName: '',
    achievedDate: new Date().toISOString().split('T')[0],
    category: '',
    issuedBy: 'APIOSSKA',
    certificateUrl: '',
  });

  useEffect(() => {
    let mounted = true;

    api
      .get<{
        success: boolean;
        students: StudentWithFee[];
        batches: BatchOption[];
      }>('/students')
      .then((response) => {
        if (!mounted) return;
        setStudents(response.data.students);
        setBatches(response.data.batches);
        setError('');
      })
      .catch((err) => {
        if (!mounted) return;
        const msg = axios.isAxiosError(err)
          ? (err.response?.data as { message?: string })?.message
          : undefined;
        setError(msg || 'Failed to load students from server.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Load tab data whenever student or tab changes
  useEffect(() => {
    if (!selectedStudentId) return;
    let mounted = true;

    if (activeTab === 'belt') {
      setLoadingBelt(true);
      api
        .get<{ success: boolean; history: BeltHistoryEntry[] }>(
          `/students/${selectedStudentId}/belt-history`
        )
        .then((res) => {
          if (mounted) setBeltHistory(res.data.history);
        })
        .catch(() => {
          if (mounted) setError('Failed to load belt history.');
        })
        .finally(() => {
          if (mounted) setLoadingBelt(false);
        });
    } else if (activeTab === 'tournaments') {
      setLoadingTournaments(true);
      api
        .get<{
          success: boolean;
          registrations: StudentTournamentRegistration[];
          availableTournaments: AvailableTournamentOption[];
        }>(`/students/${selectedStudentId}/tournaments`)
        .then((res) => {
          if (!mounted) return;
          setTournamentRegs(res.data.registrations);
          setAvailableTournaments(res.data.availableTournaments);
          if (res.data.availableTournaments.length > 0 && !regForm.tournamentId) {
            setRegForm((prev) => ({
              ...prev,
              tournamentId: res.data.availableTournaments[0].id,
            }));
          }
        })
        .catch(() => {
          if (mounted) setError('Failed to load tournament records.');
        })
        .finally(() => {
          if (mounted) setLoadingTournaments(false);
        });
    } else if (activeTab === 'achievements') {
      setLoadingAchievements(true);
      api
        .get<{ success: boolean; achievements: AchievementEntry[] }>(
          `/students/${selectedStudentId}/achievements`
        )
        .then((res) => {
          if (mounted) setAchievements(res.data.achievements);
        })
        .catch(() => {
          if (mounted) setError('Failed to load achievements.');
        })
        .finally(() => {
          if (mounted) setLoadingAchievements(false);
        });
    }

    return () => {
      mounted = false;
    };
  }, [selectedStudentId, activeTab]);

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
        batchFilter === 'ALL' || student.batchId === batchFilter;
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

  const readCertificateFile = (
    e: ChangeEvent<HTMLInputElement>,
    onLoaded: (dataUrl: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setError('Certificate file must be smaller than 3 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onLoaded(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleStatusChange = async (
    student: StudentWithFee,
    nextStatus: StudentStatusValue
  ) => {
    if (student.status === nextStatus) return;
    setUpdatingStatusId(student.id);
    setError('');

    try {
      await api.patch(`/students/${student.id}/status`, { status: nextStatus });
      setStudents((prev) =>
        prev.map((s) =>
          s.id === student.id ? { ...s, status: nextStatus } : s
        )
      );
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Unable to update student status.');
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const openEditModal = (student: StudentWithFee) => {
    setEditingStudent(student);
    setEditForm({
      fullName: student.fullName,
      dateOfBirth: student.dateOfBirth,
      gender: student.gender,
      beltLevel: student.beltLevel,
      batchId: student.batchId || '',
      status: student.status,
      monthlyFee: String(student.monthlyFee ?? 500),
      emergencyContact: student.emergencyContact || '',
      address: student.address || '',
      medicalNotes:
        student.medicalNotes === 'None' ? '' : student.medicalNotes || '',
      photoUrl: student.photoUrl || '',
    });
    setError('');
  };

  const handleEditPhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('Photo must be smaller than 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEditForm((prev) => ({ ...prev, photoUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveStudentEdit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingStudent) return;

    const numericFee = Number(editForm.monthlyFee);
    if (Number.isNaN(numericFee) || numericFee < 0) {
      setError('Monthly fee must be 0 or greater.');
      return;
    }

    setSavingEdit(true);
    setError('');

    try {
      const res = await api.patch<{
        success: boolean;
        student: StudentWithFee;
      }>(`/students/${editingStudent.id}`, {
        fullName: editForm.fullName.trim(),
        dateOfBirth: editForm.dateOfBirth,
        gender: editForm.gender,
        beltLevel: editForm.beltLevel,
        batchId: editForm.batchId,
        status: editForm.status,
        monthlyFee: Math.round(numericFee),
        emergencyContact: editForm.emergencyContact.trim(),
        address: editForm.address.trim(),
        medicalNotes: editForm.medicalNotes.trim() || 'None',
        photoUrl: editForm.photoUrl || null,
      });

      const updated = res.data.student;
      setStudents((prev) =>
        prev.map((s) => (s.id === updated.id ? updated : s))
      );
      if (selectedStudentId === updated.id) {
        setEditingFeeValue(String(updated.monthlyFee ?? 500));
      }
      setEditingStudent(null);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Unable to save student changes.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleUpdateMonthlyFee = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedStudent) return;

    const numericFee = Number(editingFeeValue);
    if (Number.isNaN(numericFee) || numericFee < 0) {
      setError('Monthly fee must be 0 or greater.');
      return;
    }

    setSavingFee(true);
    setError('');
    setFeeSaveMessage('');

    try {
      const res = await api.patch<{
        success: boolean;
        student: { id: string; monthlyFee: number };
      }>(`/students/${selectedStudent.id}/monthly-fee`, {
        monthlyFee: Math.round(numericFee),
      });

      const updatedFee = res.data.student.monthlyFee;
      setStudents((prev) =>
        prev.map((s) =>
          s.id === selectedStudent.id ? { ...s, monthlyFee: updatedFee } : s
        )
      );
      setEditingFeeValue(String(updatedFee));
      setFeeSaveMessage(
        `Monthly fee updated to ₹${updatedFee.toLocaleString('en-IN')}.`
      );
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Unable to update monthly fee.');
    } finally {
      setSavingFee(false);
    }
  };

  const handleDeleteStudent = async () => {
    if (!studentToDelete) return;
    setDeletingId(studentToDelete.id);
    setError('');

    try {
      await api.delete(`/students/${studentToDelete.id}`);
      setStudents((prev) => prev.filter((s) => s.id !== studentToDelete.id));
      if (selectedStudentId === studentToDelete.id) {
        setSelectedStudentId(null);
      }
      setStudentToDelete(null);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Unable to delete student.');
    } finally {
      setDeletingId(null);
    }
  };

  // --- Belt History Handlers ---
  const handleAddBeltHistory = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedStudent) return;
    setSavingBelt(true);
    setError('');

    try {
      const res = await api.post<{
        success: boolean;
        entry: BeltHistoryEntry;
        updatedBeltLevel?: StudentWithFee['beltLevel'];
      }>(`/students/${selectedStudent.id}/belt-history`, {
        beltLevel: beltForm.beltLevel,
        achievedDate: beltForm.achievedDate,
        certificateNumber: beltForm.certificateNumber.trim(),
        certificateUrl: beltForm.certificateUrl || null,
        remarks: beltForm.remarks.trim(),
        updateCurrentBelt: beltForm.updateCurrentBelt,
      });

      setBeltHistory((prev) => [res.data.entry, ...prev]);
      if (res.data.updatedBeltLevel) {
        const nextBelt = res.data.updatedBeltLevel;
        setStudents((prev) =>
          prev.map((s) =>
            s.id === selectedStudent.id ? { ...s, beltLevel: nextBelt } : s
          )
        );
      }
      setBeltForm({
        beltLevel: beltForm.beltLevel,
        achievedDate: new Date().toISOString().split('T')[0],
        certificateNumber: '',
        certificateUrl: '',
        remarks: '',
        updateCurrentBelt: true,
      });
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to add belt record.');
    } finally {
      setSavingBelt(false);
    }
  };

  const handleDeleteBeltHistory = async (historyId: string) => {
    if (!selectedStudent) return;
    try {
      await api.delete(
        `/students/${selectedStudent.id}/belt-history/${historyId}`
      );
      setBeltHistory((prev) => prev.filter((h) => h.id !== historyId));
    } catch {
      setError('Failed to delete belt history entry.');
    }
  };

  // --- Tournament Handlers ---
  const handleRegisterTournament = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedStudent || !regForm.tournamentId) return;

    const categories: string[] = [];
    if (regForm.kata) categories.push('Kata');
    if (regForm.kumite) categories.push('Kumite');
    if (categories.length === 0) {
      setError('Please select at least Kata or Kumite.');
      return;
    }

    setSavingTournamentReg(true);
    setError('');

    try {
      const res = await api.post<{
        success: boolean;
        registration: StudentTournamentRegistration;
      }>(`/students/${selectedStudent.id}/tournaments`, {
        tournamentId: regForm.tournamentId,
        categories,
        feePaid: regForm.feePaid,
      });

      const saved = res.data.registration;
      setTournamentRegs((prev) => {
        const exists = prev.some((r) => r.id === saved.id);
        return exists
          ? prev.map((r) => (r.id === saved.id ? saved : r))
          : [saved, ...prev];
      });
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to register student for tournament.');
    } finally {
      setSavingTournamentReg(false);
    }
  };

  const handleToggleTournamentFee = async (
    reg: StudentTournamentRegistration
  ) => {
    if (!selectedStudent) return;
    setTogglingFeeRegId(reg.id);
    setError('');

    try {
      const res = await api.patch<{
        success: boolean;
        registration: StudentTournamentRegistration;
      }>(`/students/${selectedStudent.id}/tournaments/${reg.id}`, {
        feePaid: !reg.feePaid,
      });

      setTournamentRegs((prev) =>
        prev.map((r) => (r.id === reg.id ? res.data.registration : r))
      );
    } catch {
      setError('Failed to update tournament fee status.');
    } finally {
      setTogglingFeeRegId(null);
    }
  };

  const openResultEditor = (reg: StudentTournamentRegistration) => {
    setEditingResultReg(reg);
    setResultForm({
      category: reg.result?.category || reg.categories.join(' & ') || 'Kata',
      medal: reg.result?.medal || 'PARTICIPATION',
      certificateUrl: reg.result?.certificateUrl || '',
      remarks: reg.result?.remarks || '',
    });
  };

  const handleSaveTournamentResult = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedStudent || !editingResultReg) return;
    setSavingResult(true);
    setError('');

    try {
      const res = await api.put<{
        success: boolean;
        result: TournamentResultEntry;
      }>(
        `/students/${selectedStudent.id}/tournaments/${editingResultReg.id}/result`,
        {
          category: resultForm.category.trim(),
          medal: resultForm.medal,
          certificateUrl: resultForm.certificateUrl || null,
          remarks: resultForm.remarks.trim(),
        }
      );

      setTournamentRegs((prev) =>
        prev.map((r) =>
          r.id === editingResultReg.id ? { ...r, result: res.data.result } : r
        )
      );
      setEditingResultReg(null);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to save tournament result.');
    } finally {
      setSavingResult(false);
    }
  };

  // --- Achievement Handlers ---
  const handleAddAchievement = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedStudent) return;
    setSavingAchievement(true);
    setError('');

    try {
      const res = await api.post<{
        success: boolean;
        achievement: AchievementEntry;
      }>(`/students/${selectedStudent.id}/achievements`, {
        title: achievementForm.title.trim(),
        eventName: achievementForm.eventName.trim(),
        achievedDate: achievementForm.achievedDate,
        category: achievementForm.category.trim(),
        issuedBy: achievementForm.issuedBy.trim(),
        certificateUrl: achievementForm.certificateUrl || null,
      });

      setAchievements((prev) => [res.data.achievement, ...prev]);
      setAchievementForm({
        title: '',
        eventName: '',
        achievedDate: new Date().toISOString().split('T')[0],
        category: '',
        issuedBy: 'APIOSSKA',
        certificateUrl: '',
      });
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to save achievement.');
    } finally {
      setSavingAchievement(false);
    }
  };

  const handleDeleteAchievement = async (achievementId: string) => {
    if (!selectedStudent) return;
    try {
      await api.delete(
        `/students/${selectedStudent.id}/achievements/${achievementId}`
      );
      setAchievements((prev) => prev.filter((a) => a.id !== achievementId));
    } catch {
      setError('Failed to delete achievement.');
    }
  };

  const openProfile = (student: StudentWithFee) => {
    setSelectedStudentId(student.id);
    setEditingFeeValue(String(student.monthlyFee ?? 500));
    setFeeSaveMessage('');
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
            {loading
              ? 'Syncing with PostgreSQL database...'
              : `Showing ${filteredStudents.length} of ${students.length} enrolled students`}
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

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-legacy-red" />
          <span>{error}</span>
        </div>
      )}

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
            {batches.map((batch) => (
              <option key={batch.id} value={batch.id}>
                {batch.label}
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
              setStatusFilter(e.target.value as 'ALL' | StudentStatusValue)
            }
            className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:border-legacy-black"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Only</option>
            <option value="ON_LEAVE">On Leave Only</option>
            <option value="INACTIVE">Inactive Only</option>
          </select>
        </div>
      </div>

      {/* Loading State */}
      {loading ? (
        <div className="bg-white border border-gray-200 rounded-xl p-12 flex flex-col items-center justify-center gap-2 text-legacy-muted">
          <Loader2 className="w-6 h-6 animate-spin text-legacy-black" />
          <p className="text-sm font-medium">Loading student directory...</p>
        </div>
      ) : filteredStudents.length === 0 ? (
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
                        <div className="space-y-1">
                          <StatusBadge
                            label={student.feeStatus}
                            variant={getFeeBadgeVariant(student.feeStatus)}
                          />
                          <p className="text-xs font-semibold text-legacy-muted tabular-nums">
                            ₹{(student.monthlyFee ?? 500).toLocaleString('en-IN')}/mo
                          </p>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge
                          label={getStatusLabel(student.status)}
                          variant={getStatusBadgeVariant(student.status)}
                        />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openProfile(student)}
                            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-legacy-black hover:bg-legacy-black hover:text-white transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Profile</span>
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${student.fullName}`}
                            onClick={() => setStudentToDelete(student)}
                            className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-red-200 bg-white text-legacy-red hover:bg-legacy-red hover:text-white transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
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
                    label={getStatusLabel(student.status)}
                    variant={getStatusBadgeVariant(student.status)}
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <StatusBadge label={student.beltLevel} variant="neutral" />
                  <StatusBadge
                    label={`Fee: ${student.feeStatus}`}
                    variant={getFeeBadgeVariant(student.feeStatus)}
                  />
                  <StatusBadge
                    label={`₹${(student.monthlyFee ?? 500).toLocaleString('en-IN')}/mo`}
                    variant="neutral"
                  />
                </div>

                <p className="text-xs text-legacy-muted">
                  {student.batchName} • Parent: {student.parentName} (
                  {student.parentPhone})
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openProfile(student)}
                    className="flex-1 h-10 rounded-lg bg-legacy-black text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-4 h-4" />
                    <span>View Full Profile</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${student.fullName}`}
                    onClick={() => setStudentToDelete(student)}
                    className="h-10 px-3 rounded-lg border border-red-200 bg-red-50 text-legacy-red text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-legacy-red hover:text-white transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Student Profile Detail Drawer */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
          <div className="w-full max-w-xl bg-white h-full overflow-y-auto flex flex-col shadow-xl">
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

            <div className="px-5 py-3 bg-gray-50 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <StatusBadge
                  label={getStatusLabel(selectedStudent.status)}
                  variant={getStatusBadgeVariant(selectedStudent.status)}
                />
                <span className="text-xs text-legacy-muted">
                  Admitted {selectedStudent.admissionDate}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Change student status"
                  disabled={updatingStatusId === selectedStudent.id}
                  value={selectedStudent.status}
                  onChange={(e) =>
                    handleStatusChange(
                      selectedStudent,
                      e.target.value as StudentStatusValue
                    )
                  }
                  className="h-9 px-2.5 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-legacy-black focus:outline-none focus:border-legacy-black disabled:opacity-60 cursor-pointer"
                >
                  <option value="ACTIVE">Active (Billed)</option>
                  <option value="ON_LEAVE">On Leave (Paused)</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
                <button
                  type="button"
                  onClick={() => openEditModal(selectedStudent)}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-legacy-black hover:bg-legacy-black hover:text-white transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStudentToDelete(selectedStudent)}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-legacy-red hover:bg-legacy-red hover:text-white transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </div>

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

            <div className="p-5 space-y-4 flex-1">
              {/* PERSONAL TAB */}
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
                        Monthly Fee
                      </span>
                      <strong className="text-legacy-black tabular-nums">
                        ₹
                        {(selectedStudent.monthlyFee ?? 500).toLocaleString(
                          'en-IN'
                        )}{' '}
                        / month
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

              {/* BELT HISTORY TAB */}
              {activeTab === 'belt' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl border border-gray-200 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-bold text-legacy-black">
                      <Award className="w-4 h-4 text-legacy-red" />
                      <span>Current Rank</span>
                    </div>
                    <StatusBadge
                      label={selectedStudent.beltLevel}
                      variant="neutral"
                    />
                  </div>

                  {/* Add Belt Promotion Form */}
                  <form
                    onSubmit={handleAddBeltHistory}
                    className="p-4 rounded-xl border border-gray-200 bg-gray-50/70 space-y-3"
                  >
                    <p className="text-xs font-bold uppercase tracking-wide text-legacy-black">
                      Record Belt Grade &amp; Certificate
                    </p>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-legacy-black mb-1">
                          Obtained Belt *
                        </label>
                        <select
                          value={beltForm.beltLevel}
                          onChange={(e) =>
                            setBeltForm((prev) => ({
                              ...prev,
                              beltLevel: e.target.value,
                            }))
                          }
                          className="w-full h-10 px-2.5 rounded-lg border border-gray-300 bg-white text-xs font-semibold focus:outline-none focus:border-legacy-black"
                        >
                          {BELT_LEVELS.map((belt) => (
                            <option key={belt} value={belt}>
                              {belt}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-legacy-black mb-1">
                          Grading Date *
                        </label>
                        <input
                          type="date"
                          required
                          value={beltForm.achievedDate}
                          onChange={(e) =>
                            setBeltForm((prev) => ({
                              ...prev,
                              achievedDate: e.target.value,
                            }))
                          }
                          className="w-full h-10 px-2.5 rounded-lg border border-gray-300 bg-white text-xs focus:outline-none focus:border-legacy-black"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-legacy-black mb-1">
                          Certificate No.
                        </label>
                        <input
                          type="text"
                          placeholder="e.g., APIOSSKA-2026-014"
                          value={beltForm.certificateNumber}
                          onChange={(e) =>
                            setBeltForm((prev) => ({
                              ...prev,
                              certificateNumber: e.target.value,
                            }))
                          }
                          className="w-full h-10 px-2.5 rounded-lg border border-gray-300 bg-white text-xs focus:outline-none focus:border-legacy-black"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-legacy-black mb-1">
                          Certificate File (Image / PDF)
                        </label>
                        <label className="flex items-center justify-center gap-1.5 h-10 px-2.5 rounded-lg border border-dashed border-gray-400 bg-white text-xs font-semibold text-legacy-black hover:bg-gray-50 cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          <span>
                            {beltForm.certificateUrl
                              ? 'File Attached ✓'
                              : 'Upload Certificate'}
                          </span>
                          <input
                            type="file"
                            accept="image/*,application/pdf"
                            onChange={(e) =>
                              readCertificateFile(e, (url) =>
                                setBeltForm((prev) => ({
                                  ...prev,
                                  certificateUrl: url,
                                }))
                              )
                            }
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>

                    <input
                      type="text"
                      placeholder="Remarks (optional, e.g., Passed with distinction)"
                      value={beltForm.remarks}
                      onChange={(e) =>
                        setBeltForm((prev) => ({
                          ...prev,
                          remarks: e.target.value,
                        }))
                      }
                      className="w-full h-10 px-3 rounded-lg border border-gray-300 bg-white text-xs focus:outline-none focus:border-legacy-black"
                    />

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <label className="inline-flex items-center gap-2 text-xs text-legacy-black cursor-pointer">
                        <input
                          type="checkbox"
                          checked={beltForm.updateCurrentBelt}
                          onChange={(e) =>
                            setBeltForm((prev) => ({
                              ...prev,
                              updateCurrentBelt: e.target.checked,
                            }))
                          }
                          className="rounded border-gray-300"
                        />
                        <span>Set as current belt</span>
                      </label>

                      <button
                        type="submit"
                        disabled={savingBelt}
                        className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-legacy-black text-white text-xs font-semibold hover:bg-gray-800 disabled:opacity-60 cursor-pointer"
                      >
                        {savingBelt ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                        <span>Save Belt Grade</span>
                      </button>
                    </div>
                  </form>

                  {/* Belt History List */}
                  {loadingBelt ? (
                    <div className="py-8 flex items-center justify-center gap-2 text-xs text-legacy-muted">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading belt history...</span>
                    </div>
                  ) : beltHistory.length === 0 ? (
                    <div className="p-6 rounded-xl border border-dashed border-gray-300 text-center text-xs text-legacy-muted">
                      No belt grading records saved yet. Add a belt grade above
                      to store its certificate.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {beltHistory.map((item) => (
                        <div
                          key={item.id}
                          className="p-3.5 rounded-xl border border-gray-200 bg-white flex items-start justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-bold text-legacy-black">
                                {item.beltLevel}
                              </span>
                              <span className="text-xs text-legacy-muted">
                                {item.achievedDate}
                              </span>
                            </div>
                            {item.certificateNumber && (
                              <p className="text-xs font-mono text-legacy-muted">
                                Cert #: {item.certificateNumber}
                              </p>
                            )}
                            {item.remarks && (
                              <p className="text-xs text-legacy-muted">
                                {item.remarks}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {item.certificateUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  setCertPreview({
                                    title: `${item.beltLevel} Certificate`,
                                    subtitle: `${selectedStudent.fullName} • ${item.achievedDate}`,
                                    url: item.certificateUrl,
                                  })
                                }
                                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-red-50 border border-red-200 text-legacy-red text-xs font-semibold hover:bg-legacy-red hover:text-white transition-colors cursor-pointer"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                <span>View Cert</span>
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label="Delete belt record"
                              onClick={() => handleDeleteBeltHistory(item.id)}
                              className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-gray-200 text-gray-500 hover:text-legacy-red hover:border-red-200 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ATTENDANCE TAB */}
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

              {/* FEES TAB */}
              {activeTab === 'fees' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl border border-gray-200 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <CreditCard className="w-4 h-4 text-legacy-black" />
                      <span className="text-sm font-bold text-legacy-black">
                        Overall Fee Status
                      </span>
                    </div>
                    <StatusBadge
                      label={selectedStudent.feeStatus}
                      variant={getFeeBadgeVariant(selectedStudent.feeStatus)}
                    />
                  </div>

                  {selectedStudent.status === 'ON_LEAVE' && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                      This student is currently <strong>ON LEAVE</strong>.
                      Automatic monthly billing is paused until you switch them
                      back to <strong>ACTIVE</strong>.
                    </div>
                  )}

                  <form
                    onSubmit={handleUpdateMonthlyFee}
                    className="p-4 rounded-xl border border-gray-200 space-y-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-legacy-black">
                        Recurring Monthly Fee (₹)
                      </p>
                      <p className="text-xs text-legacy-muted mt-0.5">
                        This amount is automatically added to Pending on the 1st
                        of every month while the student is ACTIVE.
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        required
                        value={editingFeeValue}
                        onChange={(e) => {
                          setEditingFeeValue(e.target.value);
                          setFeeSaveMessage('');
                        }}
                        className="flex-1 h-10 px-3 rounded-lg border border-gray-300 text-sm font-semibold tabular-nums focus:outline-none focus:border-legacy-black"
                      />
                      <button
                        type="submit"
                        disabled={savingFee}
                        className="h-10 px-4 rounded-lg bg-legacy-black text-white text-xs font-semibold hover:bg-gray-800 disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {savingFee ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Saving...</span>
                          </>
                        ) : (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Update Fee</span>
                          </>
                        )}
                      </button>
                    </div>

                    {feeSaveMessage && (
                      <p className="text-xs font-semibold text-green-700">
                        {feeSaveMessage}
                      </p>
                    )}
                  </form>
                </div>
              )}

              {/* TOURNAMENTS TAB */}
              {activeTab === 'tournaments' && (
                <div className="space-y-4">
                  {/* Register Student into a Tournament */}
                  <form
                    onSubmit={handleRegisterTournament}
                    className="p-4 rounded-xl border border-gray-200 bg-gray-50/70 space-y-3"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-legacy-black">
                      <Trophy className="w-4 h-4 text-legacy-red" />
                      <span>Add Tournament Participation</span>
                    </div>

                    {availableTournaments.length === 0 ? (
                      <p className="text-xs text-legacy-muted">
                        No tournaments created yet. Create a tournament on the
                        Tournaments page first, then enroll students here.
                      </p>
                    ) : (
                      <>
                        <select
                          aria-label="Select Tournament"
                          value={regForm.tournamentId}
                          onChange={(e) =>
                            setRegForm((prev) => ({
                              ...prev,
                              tournamentId: e.target.value,
                            }))
                          }
                          className="w-full h-10 px-3 rounded-lg border border-gray-300 bg-white text-xs font-semibold focus:outline-none focus:border-legacy-black"
                        >
                          {availableTournaments.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name} ({t.startDate} • ₹{t.entryFee})
                            </option>
                          ))}
                        </select>

                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-4 text-xs font-semibold text-legacy-black">
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={regForm.kata}
                                onChange={(e) =>
                                  setRegForm((prev) => ({
                                    ...prev,
                                    kata: e.target.checked,
                                  }))
                                }
                              />
                              <span>Kata</span>
                            </label>
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={regForm.kumite}
                                onChange={(e) =>
                                  setRegForm((prev) => ({
                                    ...prev,
                                    kumite: e.target.checked,
                                  }))
                                }
                              />
                              <span>Kumite</span>
                            </label>
                            <label className="inline-flex items-center gap-1.5 cursor-pointer text-green-700">
                              <input
                                type="checkbox"
                                checked={regForm.feePaid}
                                onChange={(e) =>
                                  setRegForm((prev) => ({
                                    ...prev,
                                    feePaid: e.target.checked,
                                  }))
                                }
                              />
                              <span>Fee Paid</span>
                            </label>
                          </div>

                          <button
                            type="submit"
                            disabled={savingTournamentReg}
                            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-legacy-black text-white text-xs font-semibold hover:bg-gray-800 disabled:opacity-60 cursor-pointer"
                          >
                            {savingTournamentReg ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Plus className="w-3.5 h-3.5" />
                            )}
                            <span>Enroll</span>
                          </button>
                        </div>
                      </>
                    )}
                  </form>

                  {/* Per-Tournament Participation List */}
                  {loadingTournaments ? (
                    <div className="py-8 flex items-center justify-center gap-2 text-xs text-legacy-muted">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading tournament history...</span>
                    </div>
                  ) : tournamentRegs.length === 0 ? (
                    <div className="p-6 rounded-xl border border-dashed border-gray-300 text-center text-xs text-legacy-muted">
                      This student has not participated in any tournament yet.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {tournamentRegs.map((reg) => (
                        <div
                          key={reg.id}
                          className="p-4 rounded-xl border border-gray-200 bg-white space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-bold text-legacy-black">
                                {reg.tournamentName}
                              </p>
                              <p className="text-xs text-legacy-muted">
                                {reg.startDate} • {reg.venue} • Entry: ₹
                                {reg.entryFee}
                              </p>
                            </div>
                            <StatusBadge
                              label={`Parent: ${reg.parentPermission}`}
                              variant={getPermissionBadgeVariant(
                                reg.parentPermission
                              )}
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {reg.categories.map((cat) => (
                              <StatusBadge
                                key={cat}
                                label={cat}
                                variant="neutral"
                              />
                            ))}

                            <button
                              type="button"
                              disabled={togglingFeeRegId === reg.id}
                              onClick={() => handleToggleTournamentFee(reg)}
                              className={`h-7 px-2.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                                reg.feePaid
                                  ? 'bg-green-50 text-green-700 border-green-200 hover:bg-green-100'
                                  : 'bg-red-50 text-legacy-red border-red-200 hover:bg-red-100'
                              }`}
                            >
                              {togglingFeeRegId === reg.id
                                ? 'Updating...'
                                : reg.feePaid
                                  ? '✓ Fee Paid'
                                  : '✕ Fee Unpaid (Mark Paid)'}
                            </button>
                          </div>

                          {/* Per-Tournament Result & Merit/Participation Certificate */}
                          <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
                            {reg.result ? (
                              <div className="flex items-center gap-2 flex-wrap">
                                <StatusBadge
                                  label={reg.result.medal}
                                  variant={getMedalBadgeVariant(
                                    reg.result.medal
                                  )}
                                />
                                <span className="text-xs font-semibold text-legacy-black">
                                  {reg.result.category}
                                </span>
                                {reg.result.remarks && (
                                  <span className="text-xs text-legacy-muted">
                                    — {reg.result.remarks}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-legacy-muted">
                                No medal or certificate attached yet.
                              </span>
                            )}

                            <div className="flex items-center gap-1.5">
                              {reg.result?.certificateUrl && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCertPreview({
                                      title: `${reg.tournamentName} (${reg.result?.medal})`,
                                      subtitle: `${selectedStudent.fullName} • ${reg.result?.category}`,
                                      url: reg.result!.certificateUrl,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-red-50 border border-red-200 text-legacy-red text-xs font-semibold hover:bg-legacy-red hover:text-white transition-colors cursor-pointer"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  <span>View Cert</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openResultEditor(reg)}
                                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-legacy-black hover:bg-legacy-black hover:text-white transition-colors cursor-pointer"
                              >
                                <Medal className="w-3.5 h-3.5" />
                                <span>
                                  {reg.result
                                    ? 'Edit Result'
                                    : 'Add Result & Cert'}
                                </span>
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ACHIEVEMENTS TAB */}
              {activeTab === 'achievements' && (
                <div className="space-y-4">
                  <form
                    onSubmit={handleAddAchievement}
                    className="p-4 rounded-xl border border-gray-200 bg-gray-50/70 space-y-3"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-legacy-black">
                      <Medal className="w-4 h-4 text-legacy-red" />
                      <span>Add Extra Achievement / Certificate</span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="col-span-2">
                        <input
                          type="text"
                          required
                          placeholder="Title (e.g., Best Fighter Award / Seminar Certificate) *"
                          value={achievementForm.title}
                          onChange={(e) =>
                            setAchievementForm((prev) => ({
                              ...prev,
                              title: e.target.value,
                            }))
                          }
                          className="w-full h-10 px-3 rounded-lg border border-gray-300 bg-white text-xs focus:outline-none focus:border-legacy-black"
                        />
                      </div>

                      <input
                        type="text"
                        required
                        placeholder="Event Name *"
                        value={achievementForm.eventName}
                        onChange={(e) =>
                          setAchievementForm((prev) => ({
                            ...prev,
                            eventName: e.target.value,
                          }))
                        }
                        className="w-full h-10 px-3 rounded-lg border border-gray-300 bg-white text-xs focus:outline-none focus:border-legacy-black"
                      />

                      <input
                        type="date"
                        required
                        value={achievementForm.achievedDate}
                        onChange={(e) =>
                          setAchievementForm((prev) => ({
                            ...prev,
                            achievedDate: e.target.value,
                          }))
                        }
                        className="w-full h-10 px-3 rounded-lg border border-gray-300 bg-white text-xs focus:outline-none focus:border-legacy-black"
                      />

                      <input
                        type="text"
                        placeholder="Issued By (e.g., APIOSSKA)"
                        value={achievementForm.issuedBy}
                        onChange={(e) =>
                          setAchievementForm((prev) => ({
                            ...prev,
                            issuedBy: e.target.value,
                          }))
                        }
                        className="w-full h-10 px-3 rounded-lg border border-gray-300 bg-white text-xs focus:outline-none focus:border-legacy-black"
                      />

                      <label className="flex items-center justify-center gap-1.5 h-10 px-2.5 rounded-lg border border-dashed border-gray-400 bg-white text-xs font-semibold text-legacy-black hover:bg-gray-50 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {achievementForm.certificateUrl
                            ? 'File Attached ✓'
                            : 'Upload Cert'}
                        </span>
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          onChange={(e) =>
                            readCertificateFile(e, (url) =>
                              setAchievementForm((prev) => ({
                                ...prev,
                                certificateUrl: url,
                              }))
                            )
                          }
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={savingAchievement}
                        className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-legacy-black text-white text-xs font-semibold hover:bg-gray-800 disabled:opacity-60 cursor-pointer"
                      >
                        {savingAchievement ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                        <span>Save Achievement</span>
                      </button>
                    </div>
                  </form>

                  {loadingAchievements ? (
                    <div className="py-8 flex items-center justify-center gap-2 text-xs text-legacy-muted">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading achievements...</span>
                    </div>
                  ) : achievements.length === 0 ? (
                    <div className="p-6 rounded-xl border border-dashed border-gray-300 text-center text-xs text-legacy-muted">
                      No extra achievements added yet.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {achievements.map((item) => (
                        <div
                          key={item.id}
                          className="p-3.5 rounded-xl border border-gray-200 bg-white flex items-start justify-between gap-3"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <p className="text-sm font-bold text-legacy-black">
                              {item.title}
                            </p>
                            <p className="text-xs text-legacy-muted">
                              {item.eventName} • {item.achievedDate}
                              {item.issuedBy ? ` • ${item.issuedBy}` : ''}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {item.certificateUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  setCertPreview({
                                    title: item.title,
                                    subtitle: `${item.eventName} • ${item.achievedDate}`,
                                    url: item.certificateUrl,
                                  })
                                }
                                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-red-50 border border-red-200 text-legacy-red text-xs font-semibold hover:bg-legacy-red hover:text-white transition-colors cursor-pointer"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                <span>View Cert</span>
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label="Delete achievement"
                              onClick={() => handleDeleteAchievement(item.id)}
                              className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-gray-200 text-gray-500 hover:text-legacy-red hover:border-red-200 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Per-Tournament Result & Merit/Participation Certificate Modal */}
      {editingResultReg && (
        <div className="fixed inset-0 z-[65] bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-legacy-black">
                  Tournament Result &amp; Certificate
                </h3>
                <p className="text-xs text-legacy-muted">
                  {editingResultReg.tournamentName}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close result editor"
                onClick={() => setEditingResultReg(null)}
                className="p-1 text-gray-400 hover:text-legacy-black cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTournamentResult} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Event Category *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Kata, Kumite -45kg"
                  value={resultForm.category}
                  onChange={(e) =>
                    setResultForm((prev) => ({
                      ...prev,
                      category: e.target.value,
                    }))
                  }
                  className="w-full h-10 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Outcome / Medal *
                </label>
                <select
                  value={resultForm.medal}
                  onChange={(e) =>
                    setResultForm((prev) => ({
                      ...prev,
                      medal: e.target.value as MedalValue,
                    }))
                  }
                  className="w-full h-10 px-3 rounded-lg border border-gray-300 bg-white text-sm font-semibold focus:outline-none focus:border-legacy-black"
                >
                  <option value="GOLD">Gold Medal</option>
                  <option value="SILVER">Silver Medal</option>
                  <option value="BRONZE">Bronze Medal</option>
                  <option value="PARTICIPATION">Participation</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Merit / Participation Certificate (Image or PDF)
                </label>
                <div className="flex items-center gap-2">
                  <label className="flex-1 flex items-center justify-center gap-1.5 h-10 px-3 rounded-lg border border-dashed border-gray-400 bg-gray-50 text-xs font-semibold text-legacy-black hover:bg-gray-100 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {resultForm.certificateUrl
                        ? 'Certificate Attached ✓ (Replace)'
                        : 'Upload Certificate'}
                    </span>
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      onChange={(e) =>
                        readCertificateFile(e, (url) =>
                          setResultForm((prev) => ({
                            ...prev,
                            certificateUrl: url,
                          }))
                        )
                      }
                      className="hidden"
                    />
                  </label>
                  {resultForm.certificateUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setResultForm((prev) => ({
                          ...prev,
                          certificateUrl: '',
                        }))
                      }
                      className="h-10 px-3 rounded-lg border border-red-200 text-xs font-semibold text-legacy-red hover:bg-red-50 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Remarks
                </label>
                <input
                  type="text"
                  placeholder="Optional notes"
                  value={resultForm.remarks}
                  onChange={(e) =>
                    setResultForm((prev) => ({
                      ...prev,
                      remarks: e.target.value,
                    }))
                  }
                  className="w-full h-10 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                />
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={savingResult}
                  onClick={() => setEditingResultReg(null)}
                  className="flex-1 h-10 rounded-lg border border-gray-300 text-xs font-semibold text-legacy-black hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingResult}
                  className="flex-1 h-10 rounded-lg bg-legacy-red text-white text-xs font-semibold hover:bg-legacy-red-hover disabled:opacity-60 cursor-pointer"
                >
                  {savingResult ? 'Saving...' : 'Save Result'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Certificate Preview Modal */}
      {certPreview && (
        <div className="fixed inset-0 z-[70] bg-black/75 flex items-center justify-center p-4">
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

      {/* Full Edit Student Modal */}
      {editingStudent && (
        <div className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-gray-200 p-6 my-8">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-bold text-legacy-black">
                  Edit Student Profile
                </h3>
                <p className="text-xs font-mono text-legacy-muted">
                  {editingStudent.studentCode}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close edit modal"
                onClick={() => setEditingStudent(null)}
                className="p-1 text-gray-400 hover:text-legacy-black cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStudentEdit} className="space-y-4">
              {/* Photo Upload */}
              <div className="flex items-center gap-4">
                {editForm.photoUrl ? (
                  <img
                    src={editForm.photoUrl}
                    alt={editForm.fullName}
                    className="w-14 h-14 rounded-full object-cover border border-gray-200 shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-legacy-black text-white text-lg font-bold flex items-center justify-center shrink-0">
                    {(editForm.fullName || 'S').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-legacy-black hover:bg-gray-50 cursor-pointer">
                    <Camera className="w-3.5 h-3.5" />
                    <span>Change Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleEditPhotoChange}
                      className="hidden"
                    />
                  </label>
                  {editForm.photoUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditForm((prev) => ({ ...prev, photoUrl: '' }))
                      }
                      className="h-9 px-3 rounded-lg border border-red-200 text-xs font-semibold text-legacy-red hover:bg-red-50 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-legacy-black mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.fullName}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        fullName: e.target.value,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-legacy-black mb-1">
                    Date of Birth *
                  </label>
                  <input
                    type="date"
                    required
                    value={editForm.dateOfBirth}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        dateOfBirth: e.target.value,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-legacy-black mb-1">
                    Gender *
                  </label>
                  <select
                    value={editForm.gender}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        gender: e.target.value as 'Male' | 'Female' | 'Other',
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:border-legacy-black"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-legacy-black mb-1">
                    Belt Level *
                  </label>
                  <select
                    value={editForm.beltLevel}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        beltLevel: e.target.value,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:border-legacy-black"
                  >
                    {BELT_LEVELS.map((belt) => (
                      <option key={belt} value={belt}>
                        {belt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-legacy-black mb-1">
                    Assigned Batch
                  </label>
                  <select
                    value={editForm.batchId}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        batchId: e.target.value,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:border-legacy-black"
                  >
                    <option value="">Unassigned</option>
                    {batches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-legacy-black mb-1">
                    Status *
                  </label>
                  <select
                    value={editForm.status}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        status: e.target.value as StudentStatusValue,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:border-legacy-black"
                  >
                    <option value="ACTIVE">Active (Billed)</option>
                    <option value="ON_LEAVE">On Leave (Paused)</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-legacy-black mb-1">
                    Monthly Fee (₹) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editForm.monthlyFee}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        monthlyFee: e.target.value,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-legacy-black mb-1">
                    Emergency Contact
                  </label>
                  <input
                    type="text"
                    value={editForm.emergencyContact}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        emergencyContact: e.target.value,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-legacy-black mb-1">
                    Address
                  </label>
                  <input
                    type="text"
                    value={editForm.address}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        address: e.target.value,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-legacy-black mb-1">
                    Medical Notes
                  </label>
                  <input
                    type="text"
                    placeholder="Allergies, injuries, or leave blank for None"
                    value={editForm.medicalNotes}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        medicalNotes: e.target.value,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                  />
                </div>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setEditingStudent(null)}
                  className="flex-1 h-11 rounded-lg border border-gray-300 text-sm font-semibold text-legacy-black hover:bg-gray-50 disabled:opacity-60 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="flex-1 h-11 rounded-lg bg-legacy-black text-white text-sm font-semibold hover:bg-gray-800 disabled:opacity-60 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {savingEdit ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Save Changes</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {studentToDelete && (
        <div className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-200 p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-red-100 text-legacy-red flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-legacy-black">
                  Delete Student Permanently?
                </h3>
                <p className="text-sm text-legacy-muted mt-1">
                  Are you sure you want to delete{' '}
                  <strong className="text-legacy-black">
                    {studentToDelete.fullName}
                  </strong>{' '}
                  ({studentToDelete.studentCode})? This permanently removes
                  their attendance, fee records, belt history, and tournament
                  entries.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingId === studentToDelete.id}
                onClick={() => setStudentToDelete(null)}
                className="h-10 px-4 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-legacy-black hover:bg-gray-50 disabled:opacity-60 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingId === studentToDelete.id}
                onClick={handleDeleteStudent}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-legacy-red text-white text-xs font-semibold hover:bg-legacy-red-hover disabled:opacity-60 cursor-pointer"
              >
                {deletingId === studentToDelete.id ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Yes, Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}