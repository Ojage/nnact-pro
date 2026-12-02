export interface PaginationProps {
  skip: number;
  take: number;
  total?: number;
  onSkipChange: (skip: number) => void;
}
