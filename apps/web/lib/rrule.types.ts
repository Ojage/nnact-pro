/* ponytail: lightweight RRULE parser — handles the common recurrence patterns
   field-service jobs need (daily/weekly/monthly). No library dep.
   Ceiling: no BYSETPOS, no EXDATE, no WKST, no timezone-aware UNTIL.
   Upgrade: install rrule.js when complex recurrence is needed. */
export interface ParsedRRule {
  freq: "DAILY" | "WEEKLY" | "MONTHLY";
  interval: number;
  byDay?: string[];   /* MO,TU,WE,TH,FR,SA,SU */
  byMonthDay?: number[];
  count?: number;
  until?: Date;
}
