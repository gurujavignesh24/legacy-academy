import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import axios from 'axios';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Megaphone,
  Pin,
  Plus,
  Trash2,
} from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import api from '../../services/api';

type AnnouncementScope = 'ALL' | 'BATCH' | 'PENDING_FEES';

interface AnnouncementItem {
  id: string;
  title: string;
  message: string;
  targetScope: AnnouncementScope;
  targetLabel: string;
  isPinned: boolean;
  publishedBy: string;
  createdAt: string;
}

interface BatchOption {
  id: string;
  label: string;
}

export default function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [batches, setBatches] = useState<BatchOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Form state
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [targetScope, setTargetScope] = useState<AnnouncementScope>('ALL');
  const [targetBatchId, setTargetBatchId] = useState('');
  const [isPinned, setIsPinned] = useState(false);

  useEffect(() => {
    let mounted = true;

    api
      .get<{
        success: boolean;
        announcements: AnnouncementItem[];
        batches: BatchOption[];
      }>('/announcements')
      .then((res) => {
        if (!mounted) return;
        setAnnouncements(res.data.announcements);
        setBatches(res.data.batches);
        if (res.data.batches.length > 0) {
          setTargetBatchId(res.data.batches[0].id);
        }
      })
      .catch((err) => {
        if (!mounted) return;
        const msg = axios.isAxiosError(err)
          ? (err.response?.data as { message?: string })?.message
          : undefined;
        setError(msg || 'Failed to load announcements.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const handlePublish = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;

    setSubmitting(true);
    setError('');
    setSuccessMsg('');

    try {
      const response = await api.post<{
        success: boolean;
        announcement: AnnouncementItem;
      }>('/announcements', {
        title: title.trim(),
        message: message.trim(),
        targetScope,
        targetBatchId: targetScope === 'BATCH' ? targetBatchId : null,
        isPinned,
      });

      const created = response.data.announcement;
      setAnnouncements((prev) =>
        created.isPinned ? [created, ...prev] : [...prev, created].sort((a, b) => Number(b.isPinned) - Number(a.isPinned))
      );

      setTitle('');
      setMessage('');
      setTargetScope('ALL');
      setIsPinned(false);
      setSuccessMsg('Announcement published and synced to Admin & Parent portals.');
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to publish announcement.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePin = async (id: string) => {
    setError('');
    try {
      const response = await api.patch<{
        success: boolean;
        announcement: { id: string; isPinned: boolean };
      }>(`/announcements/${id}/pin`);

      setAnnouncements((prev) =>
        prev
          .map((item) =>
            item.id === id
              ? { ...item, isPinned: response.data.announcement.isPinned }
              : item
          )
          .sort((a, b) => Number(b.isPinned) - Number(a.isPinned))
      );
    } catch {
      setError('Unable to update pin status.');
    }
  };

  const handleDelete = async (id: string) => {
    setError('');
    try {
      await api.delete(`/announcements/${id}`);
      setAnnouncements((prev) => prev.filter((item) => item.id !== id));
    } catch {
      setError('Unable to delete announcement.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-legacy-black">
          Academy Announcements
        </h2>
        <p className="text-sm text-legacy-muted">
          Publish notices for parents and batches—pinned updates appear first on
          every dashboard
        </p>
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

      {successMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-green-600" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Publish Form */}
        <section className="lg:col-span-5 bg-white border border-gray-200 rounded-xl p-5 h-fit">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-gray-100">
            <Megaphone className="w-4 h-4 text-legacy-red" />
            <h3 className="text-base font-bold text-legacy-black">
              Post New Notice
            </h3>
          </div>

          <form onSubmit={handlePublish} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-legacy-black mb-1.5">
                Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Sunday Extra Kata Practice"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-legacy-black mb-1.5">
                Audience *
              </label>
              <select
                value={targetScope}
                onChange={(e) =>
                  setTargetScope(e.target.value as AnnouncementScope)
                }
                className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:border-legacy-black"
              >
                <option value="ALL">All Batches &amp; Parents</option>
                <option value="BATCH">Specific Batch Only</option>
                <option value="PENDING_FEES">Pending-Fee Parents</option>
              </select>
            </div>

            {targetScope === 'BATCH' && (
              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1.5">
                  Select Target Batch *
                </label>
                <select
                  value={targetBatchId}
                  onChange={(e) => setTargetBatchId(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:border-legacy-black"
                >
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-legacy-black mb-1.5">
                Message *
              </label>
              <textarea
                rows={4}
                required
                placeholder="Write clear timing, dress code, or venue instructions..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full p-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-legacy-black cursor-pointer">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="w-4 h-4 rounded border-gray-300 accent-legacy-red"
              />
              <span>Pin this notice to the top</span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-lg bg-legacy-red text-white text-sm font-semibold hover:bg-legacy-red-hover disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              <span>{submitting ? 'Publishing...' : 'Publish Announcement'}</span>
            </button>
          </form>
        </section>

        {/* Published Announcements List */}
        <section className="lg:col-span-7 bg-white border border-gray-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <h3 className="text-base font-bold text-legacy-black">
              Published Notices ({announcements.length})
            </h3>
          </div>

          {loading ? (
            <div className="p-8 flex items-center justify-center gap-2 text-sm text-legacy-muted">
              <Loader2 className="w-5 h-5 animate-spin text-legacy-black" />
              <span>Loading announcements...</span>
            </div>
          ) : announcements.length === 0 ? (
            <p className="text-sm text-legacy-muted py-6 text-center">
              No announcements posted yet.
            </p>
          ) : (
            <div className="space-y-3">
              {announcements.map((item) => (
                <div
                  key={item.id}
                  className={`p-4 rounded-xl border space-y-2 ${
                    item.isPinned
                      ? 'border-legacy-black bg-gray-50'
                      : 'border-gray-200 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-bold text-legacy-black">
                          {item.title}
                        </h4>
                        {item.isPinned && (
                          <StatusBadge label="Pinned" variant="dark" />
                        )}
                        <StatusBadge
                          label={item.targetLabel}
                          variant={
                            item.targetScope === 'PENDING_FEES'
                              ? 'danger'
                              : 'neutral'
                          }
                        />
                      </div>
                      <p className="text-xs text-legacy-muted leading-relaxed">
                        {item.message}
                      </p>
                      <p className="text-[11px] text-gray-400">
                        Posted {item.createdAt} by {item.publishedBy}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        title={item.isPinned ? 'Unpin notice' : 'Pin notice'}
                        onClick={() => handleTogglePin(item.id)}
                        className={`p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                          item.isPinned
                            ? 'bg-legacy-black text-white border-legacy-black'
                            : 'bg-white text-gray-500 border-gray-200 hover:text-legacy-black'
                        }`}
                      >
                        <Pin className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        title="Delete announcement"
                        onClick={() => handleDelete(item.id)}
                        className="p-2 rounded-lg border border-gray-200 text-gray-400 hover:text-legacy-red hover:border-red-200 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}