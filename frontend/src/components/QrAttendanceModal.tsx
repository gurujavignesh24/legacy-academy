import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import axios from 'axios';
import { Camera, CheckCircle2, Loader2, QrCode, X } from 'lucide-react';
import api from '../services/api';

interface QrAttendanceModalProps {
  date: string;
  onClose: () => void;
  onCheckedIn: (studentId: string, studentName: string) => void;
}

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (opts?: { formats?: string[] }) => BarcodeDetectorLike;
  }
}

export default function QrAttendanceModal({
  date,
  onClose,
  onCheckedIn,
}: QrAttendanceModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastCodeRef = useRef<string>('');

  const [manualCode, setManualCode] = useState('');
  const [cameraStatus, setCameraStatus] = useState<
    'starting' | 'active' | 'unsupported' | 'denied'
  >('starting');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const submitCheckIn = async (rawCode: string) => {
    const cleaned = rawCode.trim();
    if (!cleaned || submitting) return;

    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await api.post<{
        success: boolean;
        message: string;
        student: { id: string; studentCode: string; fullName: string };
      }>('/attendance/check-in', { code: cleaned, date });

      setFeedback({ type: 'success', text: res.data.message });
      setManualCode('');
      onCheckedIn(res.data.student.id, res.data.student.fullName);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setFeedback({
        type: 'error',
        text: msg || 'Could not check in student.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    let rafId = 0;

    async function startCamera() {
      if (
        !navigator.mediaDevices?.getUserMedia ||
        typeof window.BarcodeDetector === 'undefined'
      ) {
        if (!cancelled) setCameraStatus('unsupported');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraStatus('active');

        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });

        const scanLoop = async () => {
          if (cancelled || !videoRef.current) return;
          try {
            if (videoRef.current.readyState >= 2) {
              const codes = await detector.detect(videoRef.current);
              const value = codes[0]?.rawValue?.trim();
              if (value && value !== lastCodeRef.current) {
                lastCodeRef.current = value;
                await submitCheckIn(value);
                setTimeout(() => {
                  lastCodeRef.current = '';
                }, 2500);
              }
            }
          } catch {
            // Ignore transient frame errors
          }
          rafId = requestAnimationFrame(scanLoop);
        };

        rafId = requestAnimationFrame(scanLoop);
      } catch {
        if (!cancelled) setCameraStatus('denied');
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitCheckIn(manualCode);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl overflow-hidden shadow-2xl border border-gray-200">
        <div className="px-5 py-3.5 bg-legacy-black text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <QrCode className="w-4 h-4 text-legacy-red" />
            <h3 className="text-sm font-bold">QR Attendance Check-In ({date})</h3>
          </div>
          <button
            type="button"
            aria-label="Close QR scanner"
            onClick={onClose}
            className="p-1 text-gray-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-xl overflow-hidden bg-gray-950 border border-gray-800 aspect-[4/3] relative flex items-center justify-center">
            {cameraStatus === 'active' || cameraStatus === 'starting' ? (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                {cameraStatus === 'starting' && (
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center gap-2 text-xs text-white">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Starting camera...</span>
                  </div>
                )}
              </>
            ) : (
              <div className="p-6 text-center text-gray-300 space-y-1.5">
                <Camera className="w-7 h-7 mx-auto text-gray-400" />
                <p className="text-xs font-semibold">
                  {cameraStatus === 'denied'
                    ? 'Camera permission denied'
                    : 'Live QR camera scanning not supported in this browser'}
                </p>
                <p className="text-[11px] text-gray-400">
                  Use the Student ID / QR text input below to check in.
                </p>
              </div>
            )}
          </div>

          {feedback && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2 border ${
                feedback.type === 'success'
                  ? 'bg-green-50 border-green-200 text-green-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {feedback.type === 'success' && (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <form onSubmit={handleManualSubmit} className="flex gap-2">
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Scan or enter LEG-2026-001"
              className="flex-1 h-11 px-3 rounded-lg border border-gray-300 text-sm font-mono focus:outline-none focus:border-legacy-black"
            />
            <button
              type="submit"
              disabled={submitting || !manualCode.trim()}
              className="h-11 px-4 rounded-lg bg-legacy-red text-white text-xs font-bold hover:bg-legacy-red-hover disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Checking...' : 'Check In'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}