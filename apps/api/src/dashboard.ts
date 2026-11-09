import type { Alert, Dashboard, Work } from "./types.js";

const day = (iso: string) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((part) => part.type === type)?.value || "00";
  return `${get("year")}-${get("month")}-${get("day")}`;
};

export function buildDashboard(
  works: Work[],
  source: Dashboard["source"],
  now = new Date(),
): Dashboard {
  const today = day(now.toISOString());
  const alerts: Alert[] = [];
  let openActivities = 0;
  let overdueActivities = 0;
  let unassignedActivities = 0;
  let pendingPayments = 0;
  const phaseCounts: Record<string, number> = {};
  for (const work of works) {
    phaseCounts[work.phase || "Sem fase"] = (phaseCounts[work.phase || "Sem fase"] || 0) + 1;
    if (!work.phase)
      alerts.push({
        id: `phase-${work.id}`,
        level: "medium",
        kind: "missing_phase",
        workId: work.id,
        message: "Obra sem fase definida",
      });
    if (work.financialStatus && !/quitad|pago|liquidado/i.test(work.financialStatus))
      pendingPayments++;
    if (
      work.paymentDueAt &&
      day(work.paymentDueAt) < today &&
      !/quitad|pago|liquidado/i.test(work.financialStatus || "")
    ) {
      alerts.push({
        id: `payment-${work.id}`,
        level: "high",
        kind: "payment_due",
        workId: work.id,
        message: "Pagamento vencido ou sem quitação registrada",
        dueAt: work.paymentDueAt,
      });
    }
    if (
      work.proformaSentAt &&
      !work.proformaResponse &&
      now.getTime() - new Date(work.proformaSentAt).getTime() >= 7 * 86400000
    ) {
      alerts.push({
        id: `proforma-${work.id}`,
        level: "medium",
        kind: "proforma_followup",
        workId: work.id,
        message: "Cobrar retorno da proforma (7 dias após envio)",
        dueAt: work.proformaSentAt,
      });
    }
    for (const activity of work.activities.filter((x) => !x.done)) {
      openActivities++;
      if (!activity.owner.length) {
        unassignedActivities++;
        alerts.push({
          id: `owner-${activity.id}`,
          level: "high",
          kind: "missing_owner",
          workId: work.id,
          activityId: activity.id,
          message: `Sem responsável: ${activity.name}`,
        });
      }
      if (!activity.dueAt)
        alerts.push({
          id: `due-${activity.id}`,
          level: "medium",
          kind: "missing_due",
          workId: work.id,
          activityId: activity.id,
          message: `Sem prazo: ${activity.name}`,
        });
      else if (day(activity.dueAt) < today) {
        overdueActivities++;
        alerts.push({
          id: `overdue-${activity.id}`,
          level: "high",
          kind: "overdue",
          workId: work.id,
          activityId: activity.id,
          message: `Atividade vencida: ${activity.name}`,
          dueAt: activity.dueAt,
        });
      }
    }
  }
  alerts.sort((a, b) =>
    a.level === b.level
      ? (a.dueAt || "9999").localeCompare(b.dueAt || "9999")
      : a.level === "high"
        ? -1
        : 1,
  );
  return {
    source,
    fetchedAt: now.toISOString(),
    stale: false,
    error: null,
    works,
    alerts,
    summary: {
      totalWorks: works.length,
      openActivities,
      overdueActivities,
      unassignedActivities,
      pendingPayments,
      phaseCounts,
    },
  };
}
