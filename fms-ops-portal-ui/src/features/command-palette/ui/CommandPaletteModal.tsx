import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export interface CommandPaletteItem {
  label: string;
  category: string;
  to: string;
}

interface CommandPaletteModalProps {
  open: boolean;
  query: string;
  items: CommandPaletteItem[];
  onQueryChange: (q: string) => void;
  onSelect: (to: string) => void;
  onClose: () => void;
}

export function CommandPaletteModal({
  open,
  query,
  items,
  onQueryChange,
  onSelect,
  onClose,
}: CommandPaletteModalProps) {
  const { t } = useTranslation();
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 bg-black/45 backdrop-blur-[1px] z-50 flex items-start justify-center pt-20 sm:pt-28 px-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-[#E2E6E4] shadow-2xl w-full max-w-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#EEF1EF] flex items-center gap-3">
          <Search className="w-4 h-4 text-[#0F4C3A] shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && items.length > 0) {
                onSelect(items[0].to);
              }
            }}
            placeholder={t('commandPalette.placeholder')}
            className="flex-1 text-sm text-[#1A2421] placeholder-[#5F6C68] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#F7F8F7] border border-[#E2E6E4] text-[#5F6C68] hover:text-[#1A2421]"
          >
            ESC
          </button>
        </div>

        <div className="p-2 max-h-72 overflow-y-auto text-xs space-y-1">
          {items.length === 0 ? (
            <div className="py-6 text-center text-[#5F6C68]">
              {t('commandPalette.empty', { query })}
            </div>
          ) : (
            items.map((item) => (
              <button
                key={`${item.category}-${item.to}`}
                type="button"
                onClick={() => onSelect(item.to)}
                className="w-full px-3 py-2 rounded-lg hover:bg-[#EAF3F0]/70 flex items-center justify-between text-left transition"
              >
                <span className="font-medium text-[#1A2421]">{item.label}</span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#F7F8F7] border border-[#E2E6E4] text-[#5F6C68]">
                  {item.category}
                </span>
              </button>
            ))
          )}
        </div>

        <div className="px-4 py-2 bg-[#F7F8F7] border-t border-[#EEF1EF] flex items-center justify-between text-[11px] text-[#5F6C68]">
          <span>{t('commandPalette.footerTitle')}</span>
          <span>{t('commandPalette.footerHint')}</span>
        </div>
      </div>
    </div>
  );
}
