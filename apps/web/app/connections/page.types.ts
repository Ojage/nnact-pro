/**
 * Status is a lifecycle state, not a queue name: the raw enum read "CONNECTED"
 * / "DISCONNECTED" in caps, which is both ugly and ambiguous next to a channel
 * that is authenticated but not yet pointed at a Page.
 */
export type StatusView = { label: string; dot: string; text: string; chip: string };

export interface PageOption {
  id: string;
  name: string;
  picture?: string | null;
  canPublish: boolean;
  tasks?: string[];
}
