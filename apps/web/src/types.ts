export type Activity = {
  id: string;
  name: string;
  url: string | null;
  workId: string;
  list: string | null;
  status: string;
  done: boolean;
  owner: string[];
  dueAt: string | null;
  updatedAt: string | null;
  tags: string[];
};
export type Work = {
  id: string;
  number: string | null;
  name: string;
  client: string | null;
  phase: string | null;
  primaryOwner: string | null;
  nextAction: string | null;
  nextOwner: string | null;
  nextDueAt: string | null;
  proformaSentAt: string | null;
  proformaResponse: string | null;
  financialStatus: string | null;
  paymentDueAt: string | null;
  documentsPending: string[];
  activities: Activity[];
};
export type Alert = {
  id: string;
  level: "high" | "medium";
  kind:
    | "overdue"
    | "missing_owner"
    | "missing_due"
    | "missing_phase"
    | "proforma_followup"
    | "payment_due";
  workId: string;
  activityId?: string;
  message: string;
  dueAt?: string | null;
};
export type Dashboard = {
  source: "mock" | "clickup";
  fetchedAt: string;
  stale: boolean;
  error: string | null;
  works: Work[];
  alerts: Alert[];
  summary: {
    totalWorks: number;
    openActivities: number;
    overdueActivities: number;
    unassignedActivities: number;
    pendingPayments: number;
    phaseCounts: Record<string, number>;
  };
};
