export type ApiMember = {
  id: string;
  name: string;
  avatar: string;
  games: string[];
  free_time: string[];
  personality: string;
  categories: string[];
  note: string;
  x: number;
  y: number;
  created_at: number;
  updated_at: number;
};

export type ApiLink = {
  id: string;
  from_member: string;
  to_member: string;
  label: string;
};

export type NetworkResponse = {
  ok: boolean;
  data: {
    members: ApiMember[];
    links: ApiLink[];
    updatedAt: number;
  };
};
