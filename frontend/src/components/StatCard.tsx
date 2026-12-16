import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle: string;
  icon: LucideIcon;
  highlight?: 'default' | 'danger' | 'success';
}

export default function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  highlight = 'default',
}: StatCardProps) {
  const iconBoxStyle =
    highlight === 'danger'
      ? 'bg-red-50 text-legacy-red border-red-100'
      : highlight === 'success'
        ? 'bg-green-50 text-green-700 border-green-100'
        : 'bg-gray-100 text-legacy-black border-gray-200';

  const valueColor =
    highlight === 'danger' ? 'text-legacy-red' : 'text-legacy-black';

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-legacy-muted">
          {title}
        </p>
        <p className={`mt-2 text-2xl font-extrabold tabular-nums ${valueColor}`}>
          {value}
        </p>
        <p className="mt-1 text-xs text-legacy-muted truncate">{subtitle}</p>
      </div>
      <div
        className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${iconBoxStyle}`}
      >
        <Icon className="w-5 h-5" />
      </div>
    </div>
  );
}