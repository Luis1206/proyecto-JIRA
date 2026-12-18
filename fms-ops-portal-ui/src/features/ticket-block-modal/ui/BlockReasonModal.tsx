import { Flag } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface BlockReasonModalProps {
  areaCode: string;
  ticketNumber: string;
  subject: string;
  reason: string;
  isPending: boolean;
  onReasonChange: (value: string) => void;
  onConfirm: () => void;
  onClose: () => void;
}

export function BlockReasonModal({
  areaCode,
  ticketNumber,
  subject,
  reason,
  isPending,
  onReasonChange,
  onConfirm,
  onClose,
}: BlockReasonModalProps) {
  const { t } = useTranslation();

  const quickPresets = [
    t('blockModal.preset1'),
    t('blockModal.preset2'),
    t('blockModal.preset3'),
  ];

  return (
    <div
      className="fixed inset-0 bg-black/40 backdrop-blur-[1px] z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xl w-full max-w-md overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-red-50 border-b border-red-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-red-600 text-white flex items-center justify-center">
              <Flag className="w-3.5 h-3.5" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-red-900">{t('blockModal.title')}</h3>
              <p className="text-[11px] text-red-700 font-mono">
                {areaCode} · {ticketNumber}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-red-700 hover:bg-red-100 rounded-lg px-2 py-1 text-xs font-bold"
          >
            ✕
          </button>
        </div>

        <div className="p-5 space-y-3">
          <p className="text-xs text-[#1A2421] font-medium leading-snug">{subject}</p>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold text-[#1A2421]">
              {t('blockModal.reasonLabel')} <span className="text-red-600">*</span>
            </label>
            <textarea
              rows={3}
              autoFocus
              value={reason}
              onChange={(e) => onReasonChange(e.target.value)}
              placeholder={t('blockModal.placeholder')}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8F7] focus:bg-white focus:outline-none focus:border-red-500 p-2.5 text-xs resize-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {quickPresets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onReasonChange(preset)}
                className="text-[10px] px-2 py-1 rounded-full bg-[#F6F8F7] hover:bg-red-50 border border-[#E2E8F0] hover:border-red-200 text-[#5F6C68] hover:text-red-700 transition"
              >
                + {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="px-5 py-3 bg-[#F6F8F7] border-t border-[#E2E8F0] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-gray-50 text-[#5F6C68] font-semibold text-xs transition"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!reason.trim() || isPending}
            className="px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white font-semibold text-xs transition"
          >
            {t('blockModal.confirm')}
          </button>
        </div>
      </div>
    </div>
  );
}
