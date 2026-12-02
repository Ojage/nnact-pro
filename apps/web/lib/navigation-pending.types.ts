export type NavigationPendingState = {
  pending: boolean;
  pendingHref: string | null;
};

export type NavListener = (state: NavigationPendingState) => void;
