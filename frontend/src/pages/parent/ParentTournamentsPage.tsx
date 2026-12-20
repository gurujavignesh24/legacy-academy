import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  MapPin,
  Medal,
  Trophy,
  User,
  X,
  XCircle,
} from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';

type PermissionStatus = 'PENDING' | 'APPROVED' | 'DECLINED';

interface ParentTournamentEntry {
  registrationId: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  tournamentId: string;
  tournamentName: string;
  startDate: string;
  endDate: string;
  venue: string;
  levelLabel: string;
  entryFee: number;
  status: string;
  categories: string[];
  parentPermission: PermissionStatus;
  feePaid: boolean;
  result: {
    category: string;
    medal: string;
    medalLabel: string;
    certificateUrl?: string;
    remarks: string;
  } | null;
}

interface CertificatePreviewState {
  title: string;
  subtitle?: string;
  url: string;
}

function isPdfDataUrl(url: string): boolean {
  return (
    url.startsWith('data:application/pdf') ||
    url.toLowerCase().endsWith('.pdf')
  );
}

export default function ParentTournamentsPage() {
  const { user, selectedChild, selectChild } = useAuth();
  const [entries, setEntries] = useState<ParentTournamentEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [certPreview, setCertPreview] =
    useState<CertificatePreviewState | null>(null);

  useEffect(() => {
    let mounted = true;

    api
      .get<{ success: boolean; entries: ParentTournamentEntry[] }>(
        '/tournaments/parent'
      )
      .then((res) => {
        if (!mounted) return;
        setEntries(res.data.entries);
      })
      .catch((err) => {
        if (!mounted) return;
        const msg = axios.isAxiosError(err)
          ? (err.response?.data as { message?: string })?.message
          : undefined;
        setError(msg || 'Failed to load tournament records.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const visibleEntries = useMemo(() => {
    if (!selectedChild) return entries;
    return entries.filter((e) => e.studentId === selectedChild.id);
  }, [entries, selectedChild]);

  const handlePermission = async (
    registrationId: string,
    permission: 'APPROVED' | 'DECLINED'
  ) => {
    setUpdatingId(registrationId);
    setError('');

    try {
      await api.patch(
        `/tournaments/parent/registrations/${registrationId}/permission`,
        { permission }
      );
      setEntries((prev) =>
        prev.map((item) =>
          item.registrationId === registrationId
            ? { ...item, parentPermission: permission }
            : item
        )
      );
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Unable to update tournament permission.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-legacy-black">
            Tournaments &amp; Permissions
          </h2>
          <p className="text-sm text-legacy-muted">
            Approve competition participation, check entry fee status, and view
            merit or participation certificates
          </p>
        </div>

        {user?.children && user.children.length > 1 && selectedChild && (
          <div className="flex flex-wrap gap-2">
            {user.children.map((child) => {
              const active = child.id === selectedChild.id;
              return (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => selectChild(child.id)}
                  className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
                    active
                      ? 'bg-legacy-black text-white border-legacy-black'
                      : 'bg-white text-legacy-black border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>{child.fullName}</span>
                </button>
              );
            })}
          </div>
        )}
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

      {loading ? (
        <div className="bg-white border border-gray-200 rounded-xl p-12 flex items-center justify-center gap-2 text-sm text-legacy-muted">
          <Loader2 className="w-5 h-5 animate-spin text-legacy-black" />
          <span>Loading tournament registrations...</span>
        </div>
      ) : visibleEntries.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-10 text-center space-y-2">
          <Trophy className="w-8 h-8 text-gray-300 mx-auto" />
          <p className="text-sm font-semibold text-legacy-black">
            No tournament registrations yet
          </p>
          <p className="text-xs text-legacy-muted">
            When your instructor enters {selectedChild?.fullName || 'your child'}{' '}
            into a tournament, it will appear here for permission approval.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleEntries.map((item) => (
            <div
              key={item.registrationId}
              className="bg-white border border-gray-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-legacy-black">
                      {item.tournamentName}
                    </h3>
                    <p className="text-xs text-legacy-muted mt-1 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {item.startDate}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {item.venue}
                      </span>
                    </p>
                  </div>
                  <StatusBadge label={item.levelLabel} variant="dark" />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {item.categories.map((cat) => (
                    <StatusBadge key={cat} label={cat} variant="neutral" />
                  ))}
                  <StatusBadge
                    label={
                      item.entryFee > 0
                        ? item.feePaid
                          ? `Entry Fee ₹${item.entryFee} Paid`
                          : `Entry Fee ₹${item.entryFee} Unpaid`
                        : item.feePaid
                          ? 'Fee Paid'
                          : 'Fee Unpaid'
                    }
                    variant={item.feePaid ? 'success' : 'danger'}
                  />
                </div>

                {item.result && (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-xs text-amber-900">
                      <Medal className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>
                        <strong>{item.result.medalLabel}</strong> in{' '}
                        {item.result.category}
                        {item.result.remarks ? ` — ${item.result.remarks}` : ''}
                      </span>
                    </div>

                    {item.result.certificateUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setCertPreview({
                            title: `${item.tournamentName} — ${item.result?.medalLabel}`,
                            subtitle: `${item.studentName} • ${item.result?.category}`,
                            url: item.result?.certificateUrl || '',
                          })
                        }
                        className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-white border border-red-200 text-legacy-red text-xs font-semibold hover:bg-legacy-red hover:text-white transition-colors cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>View Cert</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-gray-100">
                {item.parentPermission === 'APPROVED' ? (
                  <div className="flex items-center gap-2 text-xs font-semibold text-green-700">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Participation Permission Approved</span>
                  </div>
                ) : item.parentPermission === 'DECLINED' ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-legacy-red">
                      <XCircle className="w-4 h-4 shrink-0" />
                      Participation Declined
                    </span>
                    <button
                      type="button"
                      disabled={updatingId === item.registrationId}
                      onClick={() =>
                        handlePermission(item.registrationId, 'APPROVED')
                      }
                      className="text-xs font-semibold text-legacy-black underline cursor-pointer"
                    >
                      Change to Approve
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={updatingId === item.registrationId}
                      onClick={() =>
                        handlePermission(item.registrationId, 'APPROVED')
                      }
                      className="flex-1 h-10 rounded-lg bg-legacy-red text-white text-xs font-semibold hover:bg-legacy-red-hover disabled:opacity-60 cursor-pointer"
                    >
                      {updatingId === item.registrationId
                        ? 'Saving...'
                        : 'Approve Permission'}
                    </button>
                    <button
                      type="button"
                      disabled={updatingId === item.registrationId}
                      onClick={() =>
                        handlePermission(item.registrationId, 'DECLINED')
                      }
                      className="h-10 px-4 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-legacy-black hover:bg-gray-50 disabled:opacity-60 cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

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