export type Role = 'ADMIN' | 'LEADER' | 'MEMBER';

export interface Member {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  areaCode: string;
  areaCodes?: string[];
  mustChangePassword: boolean;
  active: boolean;
  createdAt: string;
}

export interface Area {
  code: string;
  name: string;
  active: boolean;
}
