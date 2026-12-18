import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import axios from 'axios';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Loader2,
  MapPin,
  Medal,
  Plus,
  Trash2,
  Trophy,
  UserPlus,
  X,
} from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import api from '../../services/api';

type TournamentLevel = 'DISTRICT' | 'STATE' | 'NATIONAL' | 'INVITATIONAL';
type TournamentStatus = 'UPCOMING' | 'ONGOING' | 'COMPLETED' | 'CANCELLED';
type PermissionStatus = 'PENDING' | 'APPROVED' | 'DECLINED';
type MedalType = 'GOLD' | 'SILVER' | 'BRONZE' | 'PARTICIPATION';

interface RegistrationResult {
  id: string;
  category: string;
  medal: MedalType;
  medalLabel: string;
  remarks: string;
}

interface TournamentRegItem {
  id: string;
  studentId: string;
  studentCode: string;
  studentName: string;
  beltLabel: string;
  categories: string[];
  parentPermission: PermissionStatus;
  feePaid: boolean;
  result: RegistrationResult | null;
}

interface TournamentItem {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  venue: string;
  level: TournamentLevel;
  levelLabel: string;
  registrationDeadline: string;
  entryFee: number;
  description: string;
  status: TournamentStatus;
  registrations: TournamentRegItem[];
}

interface StudentOption {
  id: string;
  studentCode: string;
  fullName: string;
  beltLabel: string;
}

const CATEGORY_OPTIONS = ['Kata', 'Kumite', 'Team Kata', 'Weapon Kata'];

export default function TournamentsPage() {
  const [tournaments, setTournaments] = useState<TournamentItem[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Create Tournament Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [venue, setVenue] = useState('');
  const [level, setLevel] = useState<TournamentLevel>('DISTRICT');
  const [entryFee, setEntryFee] = useState('500');
  const [description, setDescription] = useState('');

  // Register Student Inline Form
  const [regStudentId, setRegStudentId] = useState('');
  const [regCategories, setRegCategories] = useState<string[]>([
    'Kata',
    'Kumite',
  ]);

  // Medal Result Modal
  const [resultReg, setResultReg] = useState<TournamentRegItem | null>(null);
  const [resultCategory, setResultCategory] = useState('Kata');
  const [resultMedal, setResultMedal] = useState<MedalType>('GOLD');
  const [resultRemarks, setResultRemarks] = useState('');

  const loadData = async (preferredId?: string) => {
    try {
      const res = await api.get<{
        success: boolean;
        tournaments: TournamentItem[];
        students: StudentOption[];
      }>('/tournaments');

      setTournaments(res.data.tournaments);
      setStudents(res.data.students);

      const nextSelected =
        preferredId ||
        (res.data.tournaments.some((t) => t.id === selectedId)
          ? selectedId
          : res.data.tournaments[0]?.id || '');
      setSelectedId(nextSelected);

      if (res.data.students.length > 0 && !regStudentId) {
        setRegStudentId(res.data.students[0].id);
      }
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to load tournaments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedTournament =
    tournaments.find((t) => t.id === selectedId) || null;

  const toggleCategory = (cat: string) => {
    setRegCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleCreateTournament = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim() || !startDate || !venue.trim()) return;

    setSubmitting(true);
    setError('');
    setNotice('');

    try {
      const res = await api.post<{
        success: boolean;
        tournament: TournamentItem;
      }>('/tournaments', {
        name: name.trim(),
        startDate,
        endDate: endDate || '',
        venue: venue.trim(),
        level,
        entryFee: Number(entryFee) || 0,
        description: description.trim(),
      });

      setShowCreateModal(false);
      setName('');
      setStartDate('');
      setEndDate('');
      setVenue('');
      setDescription('');
      setNotice(`Created "${res.data.tournament.name}" in PostgreSQL.`);
      await loadData(res.data.tournament.id);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to create tournament.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (
    tournamentId: string,
    status: TournamentStatus
  ) => {
    setError('');
    try {
      await api.patch(`/tournaments/${tournamentId}/status`, { status });
      setTournaments((prev) =>
        prev.map((t) => (t.id === tournamentId ? { ...t, status } : t))
      );
    } catch {
      setError('Failed to update tournament status.');
    }
  };

  const handleRegisterStudent = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedTournament || !regStudentId) return;
    if (regCategories.length === 0) {
      setError('Select at least one category (Kata, Kumite, etc.).');
      return;
    }

    setSubmitting(true);
    setError('');
    setNotice('');

    try {
      const res = await api.post<{
        success: boolean;
        registration: TournamentRegItem;
      }>(`/tournaments/${selectedTournament.id}/registrations`, {
        studentId: regStudentId,
        categories: regCategories,
      });

      setTournaments((prev) =>
        prev.map((t) =>
          t.id === selectedTournament.id
            ? { ...t, registrations: [...t.registrations, res.data.registration] }
            : t
        )
      );
      setNotice(
        `Registered ${res.data.registration.studentName}. Parent permission request is now live on their Parent Portal.`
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

  const handleToggleFeePaid = async (reg: TournamentRegItem) => {
    if (!selectedTournament) return;
    setError('');
    const nextVal = !reg.feePaid;

    try {
      await api.patch(`/tournaments/registrations/${reg.id}/fee`, {
        feePaid: nextVal,
      });
      setTournaments((prev) =>
        prev.map((t) =>
          t.id === selectedTournament.id
            ? {
                ...t,
                registrations: t.registrations.map((r) =>
                  r.id === reg.id ? { ...r, feePaid: nextVal } : r
                ),
              }
            : t
        )
      );
    } catch {
      setError('Failed to update entry fee status.');
    }
  };

  const openResultModal = (reg: TournamentRegItem) => {
    setResultReg(reg);
    setResultCategory(reg.result?.category || reg.categories[0] || 'Kata');
    setResultMedal(reg.result?.medal || 'GOLD');
    setResultRemarks(reg.result?.remarks || '');
  };

  const handleSaveResult = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!resultReg || !selectedTournament) return;

    setSubmitting(true);
    setError('');
    setNotice('');

    try {
      const res = await api.post<{
        success: boolean;
        result: RegistrationResult;
      }>(`/tournaments/registrations/${resultReg.id}/result`, {
        category: resultCategory.trim(),
        medal: resultMedal,
        remarks: resultRemarks.trim(),
      });

      setTournaments((prev) =>
        prev.map((t) =>
          t.id === selectedTournament.id
            ? {
                ...t,
                registrations: t.registrations.map((r) =>
                  r.id === resultReg.id ? { ...r, result: res.data.result } : r
                ),
              }
            : t
        )
      );
      setResultReg(null);
      setNotice(
        `Saved ${res.data.result.medalLabel} result for ${resultReg.studentName} and synced to Achievements!`
      );
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to save medal result.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveRegistration = async (regId: string) => {
    if (!selectedTournament) return;
    setError('');
    try {
      await api.delete(`/tournaments/registrations/${regId}`);
      setTournaments((prev) =>
        prev.map((t) =>
          t.id === selectedTournament.id
            ? {
                ...t,
                registrations: t.registrations.filter((r) => r.id !== regId),
              }
            : t
        )
      );
    } catch {
      setError('Failed to remove student from tournament.');
    }
  };

  const getStatusBadge = (status: TournamentStatus) => {
    if (status === 'UPCOMING') return 'warning';
    if (status === 'ONGOING') return 'dark';
    if (status === 'COMPLETED') return 'success';
    return 'danger';
  };

  const getPermissionBadge = (perm: PermissionStatus) => {
    if (perm === 'APPROVED') return 'success';
    if (perm === 'DECLINED') return 'danger';
    return 'warning';
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-legacy-black">
            Tournaments &amp; Competitions
          </h2>
          <p className="text-sm text-legacy-muted">
            Organize District to National entries, track parent permissions, and
            record Kata &amp; Kumite medals
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg bg-legacy-red text-white text-sm font-semibold hover:bg-legacy-red-hover cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Create Tournament</span>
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
          <span>Loading tournaments...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Tournaments List */}
          <section className="lg:col-span-4 bg-white border border-gray-200 rounded-xl p-4 space-y-3 h-fit">
            <h3 className="text-sm font-bold uppercase tracking-wide text-legacy-muted px-1">
              Events ({tournaments.length})
            </h3>

            {tournaments.length === 0 ? (
              <p className="text-xs text-legacy-muted p-4 text-center">
                No tournaments created yet.
              </p>
            ) : (
              <div className="space-y-2">
                {tournaments.map((t) => {
                  const isSelected = t.id === selectedId;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedId(t.id)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-legacy-black text-white border-legacy-black'
                          : 'bg-gray-50/70 text-legacy-black border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-bold leading-snug">
                          {t.name}
                        </p>
                        <StatusBadge
                          label={t.status}
                          variant={getStatusBadge(t.status)}
                        />
                      </div>
                      <p
                        className={`text-xs mt-1.5 flex items-center gap-1.5 flex-wrap ${
                          isSelected ? 'text-gray-300' : 'text-legacy-muted'
                        }`}
                      >
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.startDate}</span>
                        <span>•</span>
                        <span>{t.levelLabel}</span>
                        <span>•</span>
                        <span>{t.registrations.length} entries</span>
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right Column: Selected Tournament Roster & Medals */}
          <section className="lg:col-span-8 bg-white border border-gray-200 rounded-xl p-5 space-y-5">
            {!selectedTournament ? (
              <div className="p-10 text-center space-y-2">
                <Trophy className="w-8 h-8 text-gray-300 mx-auto" />
                <p className="text-sm font-semibold text-legacy-black">
                  Select a tournament to manage entries and medals
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-4 border-b border-gray-100">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-lg font-bold text-legacy-black">
                        {selectedTournament.name}
                      </h3>
                      <StatusBadge
                        label={selectedTournament.levelLabel}
                        variant="dark"
                      />
                    </div>
                    <p className="text-xs text-legacy-muted mt-1.5 flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {selectedTournament.startDate}
                        {selectedTournament.endDate
                          ? ` to ${selectedTournament.endDate}`
                          : ''}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {selectedTournament.venue}
                      </span>
                      <span>
                        Entry Fee:{' '}
                        {selectedTournament.entryFee > 0
                          ? `₹${selectedTournament.entryFee}`
                          : 'Free'}
                      </span>
                    </p>
                    {selectedTournament.description && (
                      <p className="text-xs text-legacy-muted mt-2">
                        {selectedTournament.description}
                      </p>
                    )}
                  </div>

                  <select
                    aria-label="Tournament status"
                    value={selectedTournament.status}
                    onChange={(e) =>
                      handleStatusChange(
                        selectedTournament.id,
                        e.target.value as TournamentStatus
                      )
                    }
                    className="h-9 px-3 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-legacy-black focus:outline-none focus:border-legacy-black shrink-0"
                  >
                    <option value="UPCOMING">Status: Upcoming</option>
                    <option value="ONGOING">Status: Ongoing</option>
                    <option value="COMPLETED">Status: Completed</option>
                    <option value="CANCELLED">Status: Cancelled</option>
                  </select>
                </div>

                {/* Register Student Form */}
                <form
                  onSubmit={handleRegisterStudent}
                  className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    <div className="sm:col-span-8">
                      <label className="block text-xs font-semibold text-legacy-black mb-1">
                        Select Student to Register
                      </label>
                      <select
                        value={regStudentId}
                        onChange={(e) => setRegStudentId(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border border-gray-300 bg-white text-xs focus:outline-none focus:border-legacy-black"
                      >
                        {students.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.fullName} ({s.studentCode} • {s.beltLabel})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-4">
                      <button
                        type="submit"
                        disabled={submitting || students.length === 0}
                        className="w-full h-10 px-3 rounded-lg bg-legacy-black text-white text-xs font-semibold hover:bg-gray-800 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Add Entry</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-legacy-muted">
                      Categories:
                    </span>
                    {CATEGORY_OPTIONS.map((cat) => {
                      const active = regCategories.includes(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => toggleCategory(cat)}
                          className={`px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                            active
                              ? 'bg-legacy-red text-white border-legacy-red'
                              : 'bg-white text-legacy-black border-gray-300 hover:bg-gray-100'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </form>

                {/* Registered Competitors */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-legacy-muted">
                    Registered Competitors (
                    {selectedTournament.registrations.length})
                  </h4>

                  {selectedTournament.registrations.length === 0 ? (
                    <p className="text-xs text-legacy-muted py-6 text-center border border-dashed border-gray-200 rounded-xl">
                      No students registered for this tournament yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden">
                      {selectedTournament.registrations.map((reg) => (
                        <div
                          key={reg.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white"
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-sm font-bold text-legacy-black">
                                {reg.studentName}
                              </p>
                              <span className="text-xs font-mono text-legacy-muted">
                                {reg.studentCode}
                              </span>
                              <StatusBadge
                                label={reg.beltLabel}
                                variant="neutral"
                              />
                              <StatusBadge
                                label={`Parent: ${reg.parentPermission}`}
                                variant={getPermissionBadge(
                                  reg.parentPermission
                                )}
                              />
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap">
                              {reg.categories.map((cat) => (
                                <StatusBadge
                                  key={cat}
                                  label={cat}
                                  variant="dark"
                                />
                              ))}
                              {reg.result && (
                                <StatusBadge
                                  label={`${reg.result.medalLabel} (${reg.result.category})`}
                                  variant={
                                    reg.result.medal === 'GOLD'
                                      ? 'warning'
                                      : reg.result.medal === 'PARTICIPATION'
                                        ? 'neutral'
                                        : 'success'
                                  }
                                />
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 flex-wrap shrink-0">
                            <button
                              type="button"
                              onClick={() => handleToggleFeePaid(reg)}
                              className={`h-9 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                                reg.feePaid
                                  ? 'bg-green-50 text-green-700 border-green-200'
                                  : 'bg-white text-legacy-muted border-gray-300 hover:bg-gray-50'
                              }`}
                            >
                              {reg.feePaid ? 'Fee Paid' : 'Mark Fee Paid'}
                            </button>

                            <button
                              type="button"
                              onClick={() => openResultModal(reg)}
                              className="h-9 px-3 rounded-lg bg-legacy-black text-white text-xs font-semibold hover:bg-gray-800 inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Medal className="w-3.5 h-3.5" />
                              <span>
                                {reg.result ? 'Edit Medal' : 'Add Result'}
                              </span>
                            </button>

                            <button
                              type="button"
                              title="Remove registration"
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

      {/* Create Tournament Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-gray-200 p-6 shadow-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-legacy-black">
                Create Tournament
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

            <form onSubmit={handleCreateTournament} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Tournament Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., AP State Shorinryu Championship 2027"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-legacy-black mb-1">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-legacy-black mb-1">
                    End Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Venue *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Swarna Bharathi Indoor Stadium, Visakhapatnam"
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-legacy-black mb-1">
                    Competition Level *
                  </label>
                  <select
                    value={level}
                    onChange={(e) =>
                      setLevel(e.target.value as TournamentLevel)
                    }
                    className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:border-legacy-black"
                  >
                    <option value="DISTRICT">District Level</option>
                    <option value="STATE">State Level</option>
                    <option value="NATIONAL">National Level</option>
                    <option value="INVITATIONAL">Invitational</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-legacy-black mb-1">
                    Entry Fee (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={entryFee}
                    onChange={(e) => setEntryFee(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Instructions / Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="Reporting time, protective gear, gi requirements..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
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
                  {submitting ? 'Creating...' : 'Create Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Medal Result Modal */}
      {resultReg && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-gray-200 p-6 shadow-lg">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold text-legacy-black">
                Record Tournament Result
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setResultReg(null)}
                className="p-1 text-gray-400 hover:text-legacy-black cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-legacy-muted mb-4">
              Competitor: <strong>{resultReg.studentName}</strong> (
              {resultReg.studentCode})
            </p>

            <form onSubmit={handleSaveResult} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Event Category *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Sub-Junior Kumite (-35kg) or Kata"
                  value={resultCategory}
                  onChange={(e) => setResultCategory(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Medal / Award *
                </label>
                <select
                  value={resultMedal}
                  onChange={(e) => setResultMedal(e.target.value as MedalType)}
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:border-legacy-black"
                >
                  <option value="GOLD">Gold Medal (1st Place)</option>
                  <option value="SILVER">Silver Medal (2nd Place)</option>
                  <option value="BRONZE">Bronze Medal (3rd Place)</option>
                  <option value="PARTICIPATION">Participation Certificate</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Remarks (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g., Qualified for State Finals"
                  value={resultRemarks}
                  onChange={(e) => setResultRemarks(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                />
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setResultReg(null)}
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