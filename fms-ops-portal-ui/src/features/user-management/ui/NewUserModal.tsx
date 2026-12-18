import type { FormEvent } from 'react';
import { Copy, RefreshCw, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Area, Role } from '../../../entities/member/model/types';

interface NewUserModalProps {
  open: boolean;
  isLeader: boolean;
  leaderAreaCode?: string;
  areas: Area[];
  username: string;
  displayName: string;
  role: Role;
  selectedAreaCodes: string[];
  password: string;
  error: string | null;
  isPending: boolean;
  onUsernameChange: (v: string) => void;
  onDisplayNameChange: (v: string) => void;
  onRoleChange: (v: Role) => void;
  onToggleArea: (code: string) => void;
  onToggleAllAreas: () => void;
  onPasswordChange: (v: string) => void;
  onRegeneratePassword: () => void;
  onCopyPassword: () => void;
  onSubmit: (e: FormEvent) => void;
  onClose: () => void;
}

export function NewUserModal({
  open,
  isLeader,
  leaderAreaCode,
  areas,
  username,
  displayName,
  role,
  selectedAreaCodes,
  password,
  error,
  isPending,
  onUsernameChange,
  onDisplayNameChange,
  onRoleChange,
  onToggleArea,
  onToggleAllAreas,
  onPasswordChange,
  onRegeneratePassword,
  onCopyPassword,
  onSubmit,
  onClose,
}: NewUserModalProps) {
  const { t } = useTranslation();
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 bg-black/45 backdrop-blur-[1px] z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-[#E2E6E4] shadow-2xl w-full max-w-md overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#EEF1EF] bg-[#F7F8F7] flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#1A2421]">{t('usersAdmin.newUser')}</h2>
            <p className="text-[11px] text-[#5F6C68]">{t('usersAdmin.modalSubtitle')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#5F6C68] hover:text-[#1A2421] hover:bg-gray-200/70 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={onSubmit} autoComplete="off" className="p-6 space-y-4 text-xs">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">{error}</div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#1A2421] mb-1">{t('usersAdmin.usernameLabel')}</label>
              <input
                required
                type="text"
                name="fms-new-user"
                autoComplete="off"
                value={username}
                onChange={(e) => onUsernameChange(e.target.value)}
                placeholder={t('usersAdmin.usernamePlaceholder')}
                className="w-full px-3 py-2 rounded-lg border border-[#E2E6E4] font-mono focus:outline-none focus:border-[#0F4C3A]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1A2421] mb-1">{t('usersAdmin.roleLabel')}</label>
              <select
                value={role}
                onChange={(e) => onRoleChange(e.target.value as Role)}
                className="w-full px-2.5 py-2 rounded-lg border border-[#E2E6E4] bg-white font-semibold focus:outline-none focus:border-[#0F4C3A]"
              >
                <option value="MEMBER">MEMBER</option>
                <option value="LEADER">LEADER</option>
                {!isLeader && <option value="ADMIN">ADMIN</option>}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#1A2421] mb-1">{t('usersAdmin.fullNameLabel')}</label>
            <input
              required
              type="text"
              name="fms-new-fullname"
              autoComplete="off"
              value={displayName}
              onChange={(e) => onDisplayNameChange(e.target.value)}
              placeholder={t('usersAdmin.fullNamePlaceholder')}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E6E4] focus:outline-none focus:border-[#0F4C3A]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block font-semibold text-[#1A2421]">{t('usersAdmin.assignedAreas')} *</label>
              {!isLeader && areas.length > 1 && (
                <button
                  type="button"
                  onClick={onToggleAllAreas}
                  className="text-[11px] font-semibold text-[#0F4C3A] hover:underline"
                >
                  {selectedAreaCodes.length === areas.length ? t('usersAdmin.keepOne') : t('usersAdmin.selectAll')}
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {areas.map((a) => {
                const effectiveAreas = isLeader ? [leaderAreaCode ?? 'FTS'] : selectedAreaCodes;
                const selected = effectiveAreas.includes(a.code);
                return (
                  <button
                    key={a.code}
                    type="button"
                    disabled={isLeader}
                    onClick={() => onToggleArea(a.code)}
                    className={`px-3 py-1 rounded-full border text-xs font-semibold transition disabled:opacity-60 ${
                      selected
                        ? 'bg-[#0F4C3A] text-white border-[#0F4C3A]'
                        : 'bg-[#F7F8F7] text-[#5F6C68] border-[#E2E6E4] hover:border-[#0F4C3A]/40'
                    }`}
                  >
                    {selected ? '✓ ' : ''}
                    {a.code}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F7F8F7] border border-[#E2E6E4] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="font-semibold text-[#1A2421]">{t('usersAdmin.tempPwdLabel')}</label>
              <button
                type="button"
                onClick={onRegeneratePassword}
                className="text-[11px] font-semibold text-[#0F4C3A] hover:underline inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" /> {t('usersAdmin.regenerate')}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                name="fms-temp-pwd"
                autoComplete="new-password"
                value={password}
                onChange={(e) => onPasswordChange(e.target.value)}
                minLength={10}
                required
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#E2E6E4] bg-white font-mono font-bold text-[#1A2421] text-xs select-all focus:outline-none focus:border-[#0F4C3A]"
              />
              <button
                type="button"
                onClick={onCopyPassword}
                className="px-3 py-1.5 rounded-lg bg-white border border-[#E2E6E4] hover:bg-gray-50 font-semibold text-[#1A2421] transition inline-flex items-center gap-1"
              >
                <Copy className="w-3 h-3" /> {t('usersAdmin.copy')}
              </button>
            </div>
            <p className="text-[11px] text-[#5F6C68]">{t('usersAdmin.tempPwdHint')}</p>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#EEF1EF]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#E2E6E4] bg-white hover:bg-gray-50 font-medium text-[#1A2421]"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0A3629] disabled:opacity-50 text-white font-semibold shadow-2xs"
            >
              {isPending ? t('usersAdmin.creating') : t('usersAdmin.createUser')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
