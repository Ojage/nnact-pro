export type NavLinkItemProps = {
  href: string;
  label: string;
  icon: string;
  tour?: string;
  active: boolean;
  onNavigate?: () => void;
  className?: string;
};
