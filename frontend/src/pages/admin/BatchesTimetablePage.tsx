import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';

interface BatchItem {
  id: string;
  name: string;
  timing: string;
  days: string;
  capacity: number;
}

interface TimetableDay {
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

const TIMETABLE_STORAGE_KEY = 'legacy_preview_timetable_v1';
const BATCHES_STORAGE_KEY = 'legacy_preview_batches_v1';
const HOLIDAYS_STORAGE_KEY = 'legacy_preview_holidays_v1';

const DEFAULT_BATCHES: BatchItem[] = [
  {
    id: 'batch-a',
    name: 'Evening Batch A',
    timing: '6:00 PM – 7:00 PM',
    days: 'Monday – Saturday',
    capacity: 20,
  },
  {
    id: 'batch-b',
    name: 'Evening Batch B',
    timing: '7:00 PM – 8:00 PM',
    days: 'Monday – Saturday',
    capacity: 20,
  },
];

const DEFAULT_TIMETABLE: TimetableDay[] = [
  { day: 'Monday', focus: 'Stretching, punches and blocks', isHoliday: false },
  { day: 'Tuesday', focus: 'Kata practice', isHoliday: false },
  { day: 'Wednesday', focus: 'Kata checking', isHoliday: false },
  { day: 'Thursday', focus: 'Kumite practice', isHoliday: false },
  { day: 'Friday', focus: 'Kumite movement checking', isHoliday: false },
  {
    day: 'Saturday',
    focus: 'Running, games and warm-up activities',
    isHoliday: false,
  },
  {
    day: 'Sunday',
    focus: 'Holiday (unless a special event is scheduled)',
    isHoliday: true,
  },
];

const DEFAULT_SPECIAL_DATES: SpecialDateItem[] = [
  {
    id: 'sp-1',
    date: '2026-12-27',
    title: 'Sunday Special Kata Revision for Belt Exam',
    type: 'SPECIAL_CLASS',
  },
  {
    id: 'sp-2',
    date: '2027-01-01',
    title: 'New Year Academy Holiday',
    type: 'HOLIDAY',
  },
];

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function BatchesTimetablePage() {
  const [batches, setBatches] = useState<BatchItem[]>(() =>
    loadFromStorage(BATCHES_STORAGE_KEY, DEFAULT_BATCHES)
  );
  const [timetable, setTimetable] = useState<TimetableDay[]>(() =>
    loadFromStorage(TIMETABLE_STORAGE_KEY, DEFAULT_TIMETABLE)
  );
  const [specialDates, setSpecialDates] = useState<SpecialDateItem[]>(() =>
    loadFromStorage(HOLIDAYS_STORAGE_KEY, DEFAULT_SPECIAL_DATES)
  );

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

  const saveTimetable = () => {
    localStorage.setItem(TIMETABLE_STORAGE_KEY, JSON.stringify(timetable));
    setSavedBanner(
      'Weekly training timetable saved and synced for instructor and parent views.'
    );
  };

  const handleAddBatch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newBatchName.trim() || !newBatchTiming.trim()) return;
    const updated: BatchItem[] = [
      ...batches,
      {
        id: `batch-${Date.now()}`,
        name: newBatchName.trim(),
        timing: newBatchTiming.trim(),
        days: 'Monday – Saturday',
        capacity: 20,
      },
    ];
    setBatches(updated);
    localStorage.setItem(BATCHES_STORAGE_KEY, JSON.stringify(updated));
    setNewBatchName('');
    setNewBatchTiming('');
  };

  const handleAddSpecialDate = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!eventDate || !eventTitle.trim()) return;
    const updated: SpecialDateItem[] = [
      ...specialDates,
      {
        id: `sp-${Date.now()}`,
        date: eventDate,
        title: eventTitle.trim(),
        type: eventType,
      },
    ];
    setSpecialDates(updated);
    localStorage.setItem(HOLIDAYS_STORAGE_KEY, JSON.stringify(updated));
    setEventDate('');
    setEventTitle('');
  };

  const removeSpecialDate = (id: string) => {
    const updated = specialDates.filter((item) => item.id !== id);
    setSpecialDates(updated);
    localStorage.setItem(HOLIDAYS_STORAGE_KEY, JSON.stringify(updated));
  };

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
            onClick={saveTimetable}
            className="h-10 px-4 rounded-lg bg-legacy-red text-white text-xs font-semibold hover:bg-legacy-red-hover inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save Timetable</span>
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
              key={row.day}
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
            {specialDates.map((item) => (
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
            ))}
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