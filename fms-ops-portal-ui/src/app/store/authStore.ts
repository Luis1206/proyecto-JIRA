import { create } from 'zustand';
import type { Member } from '../../entities/member/model/types';
import { applyAppLang, getSavedLang, type AppLang } from '../../shared/i18n/config';

interface AuthState {
  member: Member | null;
  initialized: boolean;
  lang: AppLang;
  setMember: (member: Member | null) => void;
  setInitialized: (initialized: boolean) => void;
  setLang: (lang: AppLang) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  member: null,
  initialized: false,
  lang: getSavedLang(),
  setMember: (member) => set({ member }),
  setInitialized: (initialized) => set({ initialized }),
  setLang: (lang) => {
    applyAppLang(lang);
    set({ lang });
  },
}));
