export interface Args {
  command: string;
  name: string | null;
  json: boolean;
  quiet: boolean;
  follow: boolean;
  lines: number;
  config: string;
  home: string | null;
}
