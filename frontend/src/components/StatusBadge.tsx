type BadgeVariant = 'success' | 'warning' | 'danger' | 'neutral' | 'dark';

interface StatusBadgeProps {
  label: string;
  variant?: BadgeVariant;
}

const VARIANT_STYLES: Record<BadgeVariant, string> = {
  success: 'bg-green-50 text-green-700 border-green-200',
  warning: 'bg-amber-50 text-amber-700 border-amber-200',
  danger: 'bg-red-50 text-legacy-red border-red-200',
  neutral: 'bg-gray-100 text-gray-700 border-gray-200',
  dark: 'bg-legacy-black text-white border-legacy-black',
};

export default function StatusBadge({
  label,
  variant = 'neutral',
}: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${VARIANT_STYLES[variant]}`}
    >
      {label}
    </span>
  );
}