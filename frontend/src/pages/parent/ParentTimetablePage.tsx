import { useEffect, useState } from 'react';
import axios from 'axios';
import {
  AlertCircle,
  Calendar,
  Clock,
  Loader2,
  Sparkles,
  User,
} from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';

interface BatchItem {
  id: string;
  name: string;
  timing: string;
  days: string;
  capacity: number;
}

interface TimetableDay {
  dayOfWeek: number;
  day: string;
  focus: string;
  isHoliday: boolean;
}

interface SpecialDateItem {
  id: string;
  date: string;
  title: string;
  type: 'HOLIDAY' | 'SPECIAL_CLASS';
}

export default function ParentTimetablePage() {
  const { user, selectedChild, selectChild } = useAuth();
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [timetable, setTimetable] = useState<TimetableDay[]>([]);
  const [specialDates, setSpecialDates] = useState<SpecialDateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;

    api
      .get<{
        success: boolean;
        batches: BatchItem[];
        timetable: TimetableDay[];
        specialDates: SpecialDateItem[];
      }>('/schedule/parent')
      .then((res) => {
        if (!mounted) return;
        setBatches(res.data.batches);
        setTimetable(res.data.timetable);
        setSpecialDates(res.data.specialDates);
      })
      .catch((err) => {
        if (!mounted) return;
        const msg = axios.isAxiosError(err)
          ? (err.response?.data as { message?: string })?.message
          : undefined;
        setError(msg || 'Failed to load class timetable and holidays.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const todayDayIndex = new Date().getDay();

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-legacy-black">
            Weekly Timetable &amp; Holidays
          </h2>
          <p className="text-sm text-legacy-muted">
            Batch timings, daily karate training focus, and upcoming academy
            holidays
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

      {selectedChild && (
        <div className="bg-legacy-black text-white rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <p className="text-xs text-gray-300 uppercase tracking-wide font-semibold">
              Assigned Batch for {selectedChild.fullName}
            </p>
            <p className="text-base font-bold mt-0.5">
              {selectedChild.batchName}
            </p>
          </div>
          <div className="inline-flex items-center gap-2 text-sm font-semibold bg-white/10 px-3.5 py-2 rounded-lg w-fit">
            <Clock className="w-4 h-4 text-legacy-red" />
            <span>{selectedChild.batchTiming}</span>
          </div>
        </div>
      )}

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
          <span>Loading weekly schedule...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Weekly Curriculum */}
          <section className="lg:col-span-7 bg-white border border-gray-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-legacy-black">
                Monday – Sunday Training Focus
              </h3>
              <Calendar className="w-5 h-5 text-legacy-muted" />
            </div>

            <div className="divide-y divide-gray-100">
              {timetable.map((slot) => {
                const isToday = slot.dayOfWeek === todayDayIndex;
                return (
                  <div
                    key={slot.dayOfWeek}
                    className={`py-3 px-3.5 rounded-lg flex items-center justify-between gap-3 ${
                      isToday ? 'bg-legacy-black text-white my-1' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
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

                    <div className="shrink-0">
                      {isToday ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-legacy-red text-white">
                          TODAY
                        </span>
                      ) : slot.isHoliday ? (
                        <StatusBadge label="Holiday" variant="danger" />
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Right Column: Holidays + All Batches */}
          <div className="lg:col-span-5 space-y-5">
            <section className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-legacy-black">
                  Upcoming Holidays &amp; Special Classes
                </h3>
                <Sparkles className="w-4 h-4 text-legacy-red" />
              </div>

              {specialDates.length === 0 ? (
                <p className="text-xs text-legacy-muted py-4">
                  No holidays or special training sessions scheduled right now.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {specialDates.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-lg border border-gray-200 bg-gray-50/70 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-legacy-black">
                          {item.title}
                        </p>
                        <StatusBadge
                          label={
                            item.type === 'HOLIDAY'
                              ? 'Holiday'
                              : 'Special Class'
                          }
                          variant={item.type === 'HOLIDAY' ? 'danger' : 'dark'}
                        />
                      </div>
                      <p className="text-xs text-legacy-muted">
                        Date: {item.date}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-legacy-black">
                  All Academy Batches
                </h3>
                <Clock className="w-4 h-4 text-legacy-muted" />
              </div>

              <div className="space-y-2.5">
                {batches.map((batch) => (
                  <div
                    key={batch.id}
                    className="p-3 rounded-lg border border-gray-200 bg-gray-50/70"
                  >
                    <p className="text-sm font-bold text-legacy-black">
                      {batch.name}
                    </p>
                    <p className="text-xs text-legacy-muted mt-0.5">
                      {batch.timing} • {batch.days}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}