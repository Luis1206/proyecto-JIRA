import { create } from 'zustand';
import type { Member } from '../../entities/member/model/types';
import type { Lang } from '../../shared/i18n/translations';

interface AuthState {
  member: Member | null;
  initialized: boolean;
  lang: Lang;
  setMember: (member: Member | null) => void;
  setInitialized: (value: boolean) => void;
  setLang: (lang: Lang) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  member: null,
  initialized: false,
  lang: 'ES',
  setMember: (member) => set({ member }),
  setInitialized: (initialized) => set({ initialized }),
  setLang: (lang) => set({ lang }),
}));
