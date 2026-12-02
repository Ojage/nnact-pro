export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: string;
  orgId: string;
  mustChangePassword?: boolean;
  profilePictureUrl?: string | null;
  title?: string | null;
  about?: string | null;
}

export interface SessionUserSession {
  user: SessionUser | null;
  loading: boolean;
  signingOut: boolean;
  signOut: () => Promise<void>;
  setUser: (user: SessionUser | null) => void;
  refreshUser: () => Promise<void>;
}
