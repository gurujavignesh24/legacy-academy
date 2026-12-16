import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import axios from 'axios';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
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

export default function BatchesTimetablePage() {
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [timetable, setTimetable] = useState<TimetableDay[]>([]);
  const [specialDates, setSpecialDates] = useState<SpecialDateItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [savingTimetable, setSavingTimetable] = useState(false);
  const [error, setError] = useState('');

  // Add batch inputs
  const [newBatchName, setNewBatchName] = useState('');
  const [newBatchTiming, setNewBatchTiming] = useState('');

  // Add holiday/special event inputs
  const [eventDate, setEventDate] = useState('');
  const [eventTitle, setEventTitle] = useState('');
  const [eventType, setEventType] = useState<'HOLIDAY' | 'SPECIAL_CLASS'>(
    'HOLIDAY'
  );

  const [savedBanner, setSavedBanner] = useState('');

  useEffect(() => {
    let mounted = true;

    api
      .get<{
        success: boolean;
        batches: BatchItem[];
        timetable: TimetableDay[];
        specialDates: SpecialDateItem[];
      }>('/schedule')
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
        setError(msg || 'Failed to load batches and timetable.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const updateDayFocus = (index: number, focus: string) => {
    setSavedBanner('');
    setTimetable((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, focus } : row))
    );
  };

  const toggleDayHoliday = (index: number) => {
    setSavedBanner('');
    setTimetable((prev) =>
      prev.map((row, idx) =>
        idx === index ? { ...row, isHoliday: !row.isHoliday } : row
      )
    );
  };

  const saveTimetable = async () => {
    setSavingTimetable(true);
    setError('');
    setSavedBanner('');

    try {
      const response = await api.put<{ success: boolean; message: string }>(
        '/schedule/timetable',
        {
          entries: timetable.map((t) => ({
            dayOfWeek: t.dayOfWeek,
            dayName: t.day,
            focus: t.focus,
            isHoliday: t.isHoliday,
          })),
        }
      );
      setSavedBanner(response.data.message);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to save weekly timetable.');
    } finally {
      setSavingTimetable(false);
    }
  };

  const handleAddBatch = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newBatchName.trim() || !newBatchTiming.trim()) return;
    setError('');

    try {
      const response = await api.post<{ success: boolean; batch: BatchItem }>(
        '/schedule/batches',
        {
          name: newBatchName.trim(),
          timing: newBatchTiming.trim(),
        }
      );
      setBatches((prev) => [...prev, response.data.batch]);
      setNewBatchName('');
      setNewBatchTiming('');
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to create batch.');
    }
  };

  const handleAddSpecialDate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!eventDate || !eventTitle.trim()) return;
    setError('');

    try {
      const response = await api.post<{
        success: boolean;
        event: SpecialDateItem;
      }>('/schedule/events', {
        date: eventDate,
        title: eventTitle.trim(),
        type: eventType,
      });
      setSpecialDates((prev) => [...prev, response.data.event]);
      setEventDate('');
      setEventTitle('');
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to add schedule entry.');
    }
  };

  const removeSpecialDate = async (id: string) => {
    setError('');
    try {
      await api.delete(`/schedule/events/${id}`);
      setSpecialDates((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to remove schedule entry.');
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-12 flex items-center justify-center gap-2 text-sm text-legacy-muted">
        <Loader2 className="w-5 h-5 animate-spin text-legacy-black" />
        <span>Loading batches and weekly schedule...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-legacy-black">
          Batches, Weekly Timetable &amp; Holidays
        </h2>
        <p className="text-sm text-legacy-muted">
          Manage class timings, edit the weekly karate training focus, and
          schedule academy holidays or special sessions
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

      {/* Section 1: Editable Weekly Timetable */}
      <section className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-legacy-black">
              Weekly Karate Training Structure
            </h3>
            <p className="text-xs text-legacy-muted">
              Edit any day&apos;s training focus below and click Save Timetable
            </p>
          </div>
          <button
            type="button"
            disabled={savingTimetable}
            onClick={saveTimetable}
            className="h-10 px-4 rounded-lg bg-legacy-red text-white text-xs font-semibold hover:bg-legacy-red-hover disabled:opacity-60 inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {savingTimetable ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>{savingTimetable ? 'Saving...' : 'Save Timetable'}</span>
          </button>
        </div>

        {savedBanner && (
          <div className="flex items-center gap-2 rounded-lg bg-green-50 border border-green-200 px-3.5 py-2.5 text-xs font-medium text-green-800">
            <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
            <span>{savedBanner}</span>
          </div>
        )}

        <div className="space-y-2.5">
          {timetable.map((row, idx) => (
            <div
              key={row.dayOfWeek}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center p-3 rounded-lg border border-gray-200 bg-gray-50/70"
            >
              <div className="sm:col-span-3 flex items-center justify-between sm:justify-start gap-2">
                <span className="text-sm font-bold text-legacy-black w-24">
                  {row.day}
                </span>
                <button
                  type="button"
                  onClick={() => toggleDayHoliday(idx)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                    row.isHoliday
                      ? 'bg-red-50 text-legacy-red border-red-200'
                      : 'bg-white text-legacy-black border-gray-300'
                  }`}
                >
                  {row.isHoliday ? 'Holiday' : 'Training Day'}
                </button>
              </div>
              <div className="sm:col-span-9">
                <input
                  type="text"
                  value={row.focus}
                  onChange={(e) => updateDayFocus(idx, e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-gray-300 bg-white text-sm text-legacy-black focus:outline-none focus:border-legacy-black"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 2: Batches + Holidays Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Batches Card */}
        <section className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-legacy-black">
              Active Batches
            </h3>
            <Clock className="w-4 h-4 text-legacy-muted" />
          </div>

          <div className="space-y-2.5">
            {batches.map((batch) => (
              <div
                key={batch.id}
                className="p-3.5 rounded-lg border border-gray-200 bg-gray-50/70 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-bold text-legacy-black">
                    {batch.name}
                  </p>
                  <p className="text-xs text-legacy-muted mt-0.5">
                    {batch.timing} • {batch.days}
                  </p>
                </div>
                <StatusBadge label={`Max ${batch.capacity}`} variant="neutral" />
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddBatch}
            className="pt-3 border-t border-gray-100 space-y-2.5"
          >
            <p className="text-xs font-bold uppercase tracking-wide text-legacy-muted">
              Add New Batch
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="Batch name (e.g., Morning Batch)"
                value={newBatchName}
                onChange={(e) => setNewBatchName(e.target.value)}
                className="h-10 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
              />
              <input
                type="text"
                placeholder="Timing (e.g., 6:00 AM – 7:00 AM)"
                value={newBatchTiming}
                onChange={(e) => setNewBatchTiming(e.target.value)}
                className="h-10 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
              />
            </div>
            <button
              type="submit"
              className="h-10 px-4 rounded-lg bg-legacy-black text-white text-xs font-semibold hover:bg-gray-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Batch</span>
            </button>
          </form>
        </section>

        {/* Holidays & Special Classes Card */}
        <section className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-legacy-black">
              Holidays &amp; Special Classes
            </h3>
            <Calendar className="w-4 h-4 text-legacy-muted" />
          </div>

          <div className="space-y-2.5">
            {specialDates.length === 0 ? (
              <p className="text-xs text-legacy-muted py-2">
                No holidays or special sessions scheduled yet.
              </p>
            ) : (
              specialDates.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-lg border border-gray-200 bg-gray-50/70 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-legacy-black">
                        {item.title}
                      </p>
                      <StatusBadge
                        label={
                          item.type === 'HOLIDAY' ? 'Holiday' : 'Special Class'
                        }
                        variant={item.type === 'HOLIDAY' ? 'danger' : 'dark'}
                      />
                    </div>
                    <p className="text-xs text-legacy-muted mt-0.5">
                      Date: {item.date}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Remove event"
                    onClick={() => removeSpecialDate(item.id)}
                    className="p-2 text-gray-400 hover:text-legacy-red cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleAddSpecialDate}
            className="pt-3 border-t border-gray-100 space-y-2.5"
          >
            <p className="text-xs font-bold uppercase tracking-wide text-legacy-muted">
              Schedule Holiday or Special Event
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="date"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="h-10 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
              />
              <select
                value={eventType}
                onChange={(e) =>
                  setEventType(e.target.value as 'HOLIDAY' | 'SPECIAL_CLASS')
                }
                className="h-10 px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:border-legacy-black"
              >
                <option value="HOLIDAY">Academy Holiday</option>
                <option value="SPECIAL_CLASS">Special Training Class</option>
              </select>
            </div>
            <input
              type="text"
              required
              placeholder="Title (e.g., Sankranti Holiday or Sunday Kata Camp)"
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
            />
            <button
              type="submit"
              className="h-10 px-4 rounded-lg bg-legacy-black text-white text-xs font-semibold hover:bg-gray-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Schedule Entry</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}