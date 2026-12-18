import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { AlertCircle, Loader2, Megaphone, Pin, Search } from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import api from '../../services/api';

interface ParentAnnouncement {
  id: string;
  title: string;
  message: string;
  targetScope: 'ALL' | 'BATCH' | 'PENDING_FEES';
  targetLabel: string;
  isPinned: boolean;
  publishedBy: string;
  createdAt: string;
}

export default function ParentAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<ParentAnnouncement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let mounted = true;

    api
      .get<{ success: boolean; announcements: ParentAnnouncement[] }>(
        '/announcements/parent'
      )
      .then((res) => {
        if (!mounted) return;
        setAnnouncements(res.data.announcements);
      })
      .catch((err) => {
        if (!mounted) return;
        const msg = axios.isAxiosError(err)
          ? (err.response?.data as { message?: string })?.message
          : undefined;
        setError(msg || 'Failed to load academy announcements.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const filteredAnnouncements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return announcements;
    return announcements.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q) ||
        item.targetLabel.toLowerCase().includes(q)
    );
  }, [announcements, searchQuery]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-legacy-black">
          Academy Announcements
        </h2>
        <p className="text-sm text-legacy-muted">
          Official instructor notices, belt exam updates, and holiday schedules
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

      {/* Search Bar */}
      <div className="bg-white border border-gray-200 rounded-xl p-4">
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search announcements by title or keyword..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-11 pl-10 pr-3.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
          />
        </div>
      </div>

      {/* Announcements List */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
        {loading ? (
          <div className="p-8 flex items-center justify-center gap-2 text-sm text-legacy-muted">
            <Loader2 className="w-5 h-5 animate-spin text-legacy-black" />
            <span>Loading announcements...</span>
          </div>
        ) : filteredAnnouncements.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <Megaphone className="w-8 h-8 text-gray-300 mx-auto" />
            <p className="text-sm font-semibold text-legacy-black">
              No announcements found
            </p>
            <p className="text-xs text-legacy-muted">
              New notices from your instructor will appear here automatically.
            </p>
          </div>
        ) : (
          filteredAnnouncements.map((item) => (
            <article
              key={item.id}
              className={`p-4 rounded-xl border space-y-2 ${
                item.isPinned
                  ? 'border-legacy-black bg-gray-50'
                  : 'border-gray-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  {item.isPinned && (
                    <Pin className="w-4 h-4 text-legacy-red shrink-0" />
                  )}
                  <h3 className="text-sm font-bold text-legacy-black">
                    {item.title}
                  </h3>
                  {item.isPinned && (
                    <StatusBadge label="Pinned" variant="dark" />
                  )}
                </div>
                <StatusBadge
                  label={item.targetLabel}
                  variant={
                    item.targetScope === 'PENDING_FEES' ? 'danger' : 'neutral'
                  }
                />
              </div>

              <p className="text-sm text-legacy-muted leading-relaxed">
                {item.message}
              </p>

              <p className="text-[11px] font-medium text-gray-400">
                Published {item.createdAt} • {item.publishedBy}
              </p>
            </article>
          ))
        )}
      </div>
    </div>
  );
}