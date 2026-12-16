import { useAuth } from '../../context/AuthContext';

interface ParentModuleViewProps {
  title: string;
  description: string;
}

export default function ParentModuleView({
  title,
  description,
}: ParentModuleViewProps) {
  const { selectedChild } = useAuth();

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-6 sm:p-8">
      <span className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-legacy-black mb-3">
        {selectedChild
          ? `Active Profile: ${selectedChild.fullName}`
          : 'Parent Portal'}
      </span>
      <h2 className="text-xl font-bold text-legacy-black">{title}</h2>
      <p className="text-sm text-legacy-muted mt-1.5 max-w-2xl">
        {description}
      </p>
    </div>
  );
}