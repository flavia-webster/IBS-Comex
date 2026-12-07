export type ClickUpField = {
  id?: string;
  name: string;
  value?: unknown;
  type_config?: {
    options?: Array<{ id: string; name?: string; label?: string; orderindex?: number }>;
  };
};
export type ClickUpTask = {
  id: string;
  name: string;
  url?: string;
  description?: string;
  status?: { status?: string; type?: string } | string;
  due_date?: string | null;
  date_closed?: string | null;
  date_updated?: string | null;
  assignees?: Array<{ id: number | string; username?: string; email?: string }>;
  space?: { id: string; name?: string };
  folder?: { id: string; name?: string };
  list?: { id: string; name?: string };
  custom_fields?: ClickUpField[];
  tags?: Array<{ name: string }>;
};
export type ClickUpFolder = {
  id: string;
  name: string;
  parent_folder?: string | { id: string } | null;
};
export type ClickUpSpace = { id: string; name: string };
export type SourceData = {
  folders: ClickUpFolder[];
  tasks: ClickUpTask[];
  spaces?: ClickUpSpace[];
};
export type TeamTask = {
  id: string;
  name: string;
  url: string | null;
  assigneeIds: string[];
  status: string;
  done: boolean;
  dueAt: string | null;
  deadline: "overdue" | "today" | "soon" | "later" | "none" | "done";
  spaceName: string;
  folderName: string | null;
  listName: string | null;
  workId: string | null;
  workName: string | null;
};
export type TeamMember = {
  id: string;
  name: string;
  total: number;
  active: number;
  overdue: number;
  dueSoon: number;
};
export type TeamSnapshot = {
  source: "mock" | "clickup";
  fetchedAt: string;
  stale: boolean;
  error: string | null;
  members: TeamMember[];
  tasks: TeamTask[];
};
export type Client = {
  id: string;
  name: string;
  country: string | null;
  segments: string[];
  deals: number;
  contacts: number;
  records: number;
  lastContactAt: string | null;
  /** false quando a empresa aparece só no campo Empresa de uma Obra, sem cadastro no CRM. */
  inCrm: boolean;
  works: Array<{ id: string; number: string | null; name: string; phase: string | null }>;
};
export type CountrySummary = {
  name: string;
  clients: number;
  deals: number;
  contacts: number;
  works: number;
};
export type ClientsSnapshot = {
  source: "mock" | "clickup";
  fetchedAt: string;
  stale: boolean;
  error: string | null;
  clients: Client[];
  countries: CountrySummary[];
  summary: {
    totalClients: number;
    countries: number;
    withoutCountry: number;
    records: number;
    linkedWorks: number;
    outsideCrm: number;
    worksWithoutClient: number;
  };
};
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
  taskCount: number;
  number: string | null;
  name: string;
  client: string | null;
  clientId: string | null;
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
    worksWithTasks: number;
    emptyFolders: number;
    openActivities: number;
    overdueActivities: number;
    unassignedActivities: number;
    pendingPayments: number;
    phaseCounts: Record<string, number>;
  };
};
