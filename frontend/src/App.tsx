import { CheckCircle2, ShieldCheck, Smartphone } from 'lucide-react';

export default function App() {
  return (
    <div className="min-h-screen bg-legacy-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-gray-200 rounded-2xl p-8 text-center shadow-sm">
        <div className="mx-auto w-24 h-24 rounded-full overflow-hidden border-2 border-legacy-black bg-black mb-5 flex items-center justify-center">
          <img
            src="/legacy-logo.jpeg"
            alt="LEGACY Martial Arts Academy Logo"
            className="w-full h-full object-cover"
          />
        </div>

        <h1 className="text-2xl font-extrabold tracking-tight text-legacy-black">
          LEGACY
        </h1>
        <p className="text-sm font-medium text-legacy-muted mt-1">
          Martial Arts Academy Management System
        </p>

        <div className="mt-6 space-y-3 text-left">
          <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50 border border-gray-200">
            <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
            <span className="text-sm font-medium text-legacy-black">
              React + TypeScript + Tailwind CSS Ready
            </span>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50 border border-gray-200">
            <ShieldCheck className="w-5 h-5 text-legacy-red shrink-0" />
            <span className="text-sm font-medium text-legacy-black">
              Role-Based Admin &amp; Parent Architecture
            </span>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50 border border-gray-200">
            <Smartphone className="w-5 h-5 text-legacy-black shrink-0" />
            <span className="text-sm font-medium text-legacy-black">
              Web + Android (Capacitor) Ready
            </span>
          </div>
        </div>

        <button
          type="button"
          className="mt-6 w-full h-11 rounded-lg bg-legacy-black text-white text-sm font-semibold hover:bg-gray-800 transition-colors cursor-pointer"
        >
          Frontend Environment Verified
        </button>
      </div>
    </div>
  );
}