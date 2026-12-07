import { useCallback, useEffect, useMemo, useState } from "react";
import { loadDashboard } from "./api";
import TeamPage from "./TeamPage";
import { useTeam } from "./useTeam";
import ClientsPage from "./ClientsPage";
import { useClients } from "./useClients";
import LinksPage from "./LinksPage";
import type { Alert, Dashboard, Work } from "./types";
import { updatedAt } from "./format";

type Page = "overview" | "works" | "alerts" | "team" | "clients" | "links";
const phases = [
  "Cotação inicial",
  "Em cotação",
  "Comparativo enviado",
  "Proforma enviada",
  "Compra autorizada",
  "Emitindo OC e aguardando mercadorias",
  "Preparação da carga e documentações",
  "Aguardando coleta",
  "Embarcado",
  "Entregue no destino",
  "Concluída",
];
const date = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("pt-BR", {
        timeZone: "America/Sao_Paulo",
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(new Date(value))
    : "Sem prazo";
const count = (value: number) => new Intl.NumberFormat("pt-BR").format(value);
const label = (value: string | null) => value || "Não informado";
const iconPaths: Record<string, string> = {
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  box: "M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10",
  crew: "M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 20v-2a4 4 0 0 0-3-3.87M16 2.13a4 4 0 0 1 0 7.75",
  globe:
    "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM2 12h20M12 2c2.5 2.7 3.8 6 3.8 10S14.5 19.3 12 22M12 2C9.5 4.7 8.2 8 8.2 12S9.5 19.3 12 22",
  alert: "M12 3L2 21h20L12 3zM12 9v5M12 18h.01",
  sync: "M20 7V3h-4M4 17v4h4M20 7a8 8 0 0 0-14-2M4 17a8 8 0 0 0 14 2",
  expand: "M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  link: "M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zm6-2 4 4",
};
function Icon({ name, size = 18 }: { name: keyof typeof iconPaths; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={iconPaths[name]} />
    </svg>
  );
}

function useDashboard(active: boolean) {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const refresh = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setRefreshing(true);
    try {
      const next = await loadDashboard(signal);
      setData(next);
      setError(null);
    } catch (cause) {
      if (!(cause instanceof DOMException && cause.name === "AbortError"))
        setError(cause instanceof Error ? cause.message : "Falha ao atualizar dados");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);
  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    let timer: number;
    let stopped = false;
    let running = false;
    const poll = async () => {
      if (stopped || running) return;
      if (document.hidden) {
        timer = window.setTimeout(poll, 60_000);
        return;
      }
      running = true;
      await refresh(controller.signal);
      running = false;
      if (!stopped) timer = window.setTimeout(poll, 60_000);
    };
    void poll();
    const onVisible = () => {
      if (!document.hidden) {
        clearTimeout(timer);
        void poll();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      controller.abort();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [active, refresh]);
  return { data, error, loading, refreshing, refresh };
}

function Stat({
  label: title,
  value,
  hint,
  accent,
}: {
  label: string;
  value: number;
  hint: string;
  accent: string;
}) {
  return (
    <div className={`stat stat-${accent}`}>
      <div className="stat-top">
        <span>{title}</span>
        <i />
      </div>
      <strong>{count(value)}</strong>
      <small>{hint}</small>
    </div>
  );
}

function SourcePill({
  data,
  error,
}: {
  data: Pick<Dashboard, "source" | "stale" | "fetchedAt">;
  error: string | null;
}) {
  const stale = data.stale || Boolean(error);
  return (
    <>
      <span
        className="updated-stamp"
        title="Data e hora da última leitura do ClickUp (horário de Brasília)"
      >
        <small>ÚLTIMA ATUALIZAÇÃO</small>
        <time dateTime={data.fetchedAt}>{updatedAt(data.fetchedAt)}</time>
      </span>
      <span className={`source-pill ${stale ? "stale" : data.source === "mock" ? "demo" : "live"}`}>
        <i />
        {stale
          ? "DADOS DESATUALIZADOS"
          : data.source === "mock"
            ? "MODO DEMONSTRAÇÃO"
            : "CLICKUP CONECTADO"}
      </span>
    </>
  );
}

function PhaseFlow({ data, onPhase }: { data: Dashboard; onPhase: (phase: string) => void }) {
  const unphasedWithTasks = Math.max(
    0,
    (data.summary.phaseCounts["Sem fase"] || 0) - data.summary.emptyFolders,
  );
  return (
    <section className="panel phase-panel">
      <div className="section-heading">
        <div>
          <span className="eyebrow">FLUXO OPERACIONAL</span>
          <h2>Jornada das Obras</h2>
        </div>
        <small>DA COTAÇÃO À ENTREGA</small>
      </div>
      <div className="phase-flow">
        {phases.map((phase, index) => (
          <button
            className={`phase-item ${data.summary.phaseCounts[phase] ? "active" : ""}`}
            key={phase}
            onClick={() => onPhase(phase)}
          >
            <span className="phase-index">{String(index + 1).padStart(2, "0")}</span>
            <strong>{phase}</strong>
            <b>{data.summary.phaseCounts[phase] || 0}</b>
          </button>
        ))}
      </div>
      {data.summary.emptyFolders > 0 && (
        <p className="phase-note">
          {data.summary.emptyFolders} pastas ainda sem tarefas visíveis no ClickUp.
        </p>
      )}
      {unphasedWithTasks > 0 && (
        <p className="phase-note">{unphasedWithTasks} Obras com tarefas e sem fase definida.</p>
      )}
    </section>
  );
}

function WorkRow({ work, onOpen }: { work: Work; onOpen: (work: Work) => void }) {
  const open = work.activities.filter((activity) => !activity.done).length;
  return (
    <button className="work-row" onClick={() => onOpen(work)}>
      <div className="work-number">{work.number || "—"}</div>
      <div className="work-name">
        <strong>{work.client || work.name}</strong>
        <small>{work.name}</small>
      </div>
      <div className="work-phase">
        <span>{work.taskCount ? label(work.phase) : "Sem tarefas visíveis"}</span>
      </div>
      <div className="work-action">
        <strong>{label(work.nextAction)}</strong>
        <small>{label(work.nextOwner)}</small>
      </div>
      <div className="work-date">{date(work.nextDueAt)}</div>
      <div className="work-open">{open} abertas</div>
      <Icon name="arrow" size={17} />
    </button>
  );
}

function AlertRow({
  alert,
  work,
  onOpen,
}: {
  alert: Alert;
  work: Work | undefined;
  onOpen: (work: Work) => void;
}) {
  return (
    <button className="alert-row" onClick={() => work && onOpen(work)}>
      <span className={`alert-marker ${alert.level}`} />
      <div>
        <strong>{alert.message}</strong>
        <small>{work?.name || "Obra não encontrada"}</small>
      </div>
      <span className="alert-date">{alert.dueAt ? date(alert.dueAt) : "CADASTRO"}</span>
      <Icon name="arrow" size={16} />
    </button>
  );
}

function WorkDetail({
  work,
  sameClient,
  onClose,
  onOpenWork,
  onOpenClient,
}: {
  work: Work;
  sameClient: Work[];
  onClose: () => void;
  onOpenWork: (work: Work) => void;
  onOpenClient: (clientId: string) => void;
}) {
  const open = work.activities.filter((activity) => !activity.done);
  return (
    <div className="drawer-backdrop" onMouseDown={onClose}>
      <aside
        className="drawer"
        onMouseDown={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`Detalhes de ${work.name}`}
      >
        <div className="drawer-head">
          <div>
            <span className="eyebrow">REGISTRO DA OBRA</span>
            <h2>{work.name}</h2>
          </div>
          <button className="close-button" onClick={onClose} aria-label="Fechar detalhes">
            ×
          </button>
        </div>
        <div className="detail-phase">
          {work.taskCount ? label(work.phase) : "Sem tarefas visíveis"}
        </div>
        <div className="detail-grid">
          <div>
            <small>CLIENTE</small>
            {work.clientId ? (
              <button
                className="detail-client-link"
                onClick={() => onOpenClient(work.clientId!)}
                title="Abrir a ficha do cliente com todas as Obras vinculadas"
              >
                {work.client} ↗
              </button>
            ) : (
              <strong>{label(work.client)}</strong>
            )}
          </div>
          <div>
            <small>RESPONSÁVEL PRINCIPAL</small>
            <strong>{label(work.primaryOwner)}</strong>
          </div>
          <div>
            <small>PRÓXIMA AÇÃO</small>
            <strong>{label(work.nextAction)}</strong>
          </div>
          <div>
            <small>DONO DA AÇÃO</small>
            <strong>{label(work.nextOwner)}</strong>
          </div>
          <div>
            <small>PRAZO</small>
            <strong>{date(work.nextDueAt)}</strong>
          </div>
          <div>
            <small>SITUAÇÃO FINANCEIRA</small>
            <strong>{label(work.financialStatus)}</strong>
          </div>
          <div>
            <small>PRÓXIMO VENCIMENTO</small>
            <strong>{date(work.paymentDueAt)}</strong>
          </div>
          <div>
            <small>PROFORMA ENVIADA</small>
            <strong>{date(work.proformaSentAt)}</strong>
          </div>
        </div>
        {work.clientId && (
          <div className="drawer-section">
            <h3>
              Obras deste cliente <span>{sameClient.length + 1}</span>
            </h3>
            {sameClient.length ? (
              <div className="related-works">
                {sameClient.map((item) => (
                  <button key={item.id} onClick={() => onOpenWork(item)}>
                    <strong>{item.number || "—"}</strong>
                    <span>{item.name}</span>
                    <small>{item.taskCount ? label(item.phase) : "Sem tarefas"} ↗</small>
                  </button>
                ))}
              </div>
            ) : (
              <p>Esta é a única Obra vinculada a {work.client}.</p>
            )}
          </div>
        )}
        <div className="drawer-section">
          <h3>
            Documentos pendentes <span>{work.documentsPending.length}</span>
          </h3>
          {work.documentsPending.length ? (
            <div className="tag-list">
              {work.documentsPending.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
          ) : (
            <p>Sem documentos pendentes registrados.</p>
          )}
        </div>
        <div className="drawer-section">
          <h3>
            Atividades abertas <span>{open.length}</span>
          </h3>
          {open.length ? (
            open.map((activity) => (
              <div className="detail-task" key={activity.id}>
                <div>
                  <strong>{activity.name}</strong>
                  <small>
                    {activity.owner.join(" + ") || "Sem responsável"} · {date(activity.dueAt)} ·{" "}
                    {activity.status}
                  </small>
                </div>
                {activity.url ? (
                  <a
                    href={activity.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Abrir ${activity.name} no ClickUp`}
                  >
                    ↗
                  </a>
                ) : null}
              </div>
            ))
          ) : (
            <p>Nenhuma atividade aberta.</p>
          )}
        </div>
      </aside>
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState<Page>("overview");
  const { data, error, loading, refreshing, refresh } = useDashboard(
    page !== "team" && page !== "clients",
  );
  const team = useTeam(page === "team");
  const clients = useClients(page === "clients" || page === "links");
  const [query, setQuery] = useState("");
  const [phase, setPhase] = useState("todas");
  const [selected, setSelected] = useState<Work | null>(null);
  const [tv, setTv] = useState(false);
  const works = useMemo(
    () =>
      (data?.works || []).filter(
        (work) =>
          (phase === "todas" || (work.phase || "Sem fase") === phase) &&
          `${work.name} ${work.client || ""} ${work.nextAction || ""}`
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [data, query, phase],
  );
  const featured = works.slice(0, page === "works" ? undefined : 5);
  const workById = useMemo(() => new Map(data?.works.map((work) => [work.id, work]) || []), [data]);
  const openWork = (work: Work) => setSelected(work);
  const choosePhase = (value: string) => {
    setPhase(value);
    setPage("works");
  };
  const openTeamWork = (id: string) => {
    const work = workById.get(id);
    if (work) setSelected(work);
    else setPage("works");
  };
  const [focusClientId, setFocusClientId] = useState<string | null>(null);
  const openClient = (clientId: string) => {
    setSelected(null);
    setFocusClientId(clientId);
    setPage("clients");
  };
  const sameClient = useMemo(
    () =>
      selected?.clientId
        ? (data?.works || []).filter(
            (work) => work.clientId === selected.clientId && work.id !== selected.id,
          )
        : [],
    [data, selected],
  );

  return (
    <div className={`app-shell ${tv ? "tv-mode" : ""}`}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            IBS<span>↗</span>
          </div>
          <div>
            <strong>IBS COMEX</strong>
            <small>CENTRAL OPERACIONAL</small>
          </div>
        </div>
        <div className="side-label">PAINEL DE CONTROLE</div>
        <nav aria-label="Navegação principal">
          <button
            className={page === "overview" ? "selected" : ""}
            onClick={() => setPage("overview")}
          >
            <Icon name="grid" />
            Visão geral
          </button>
          <button className={page === "works" ? "selected" : ""} onClick={() => setPage("works")}>
            <Icon name="box" />
            Obras
          </button>
          <button className={page === "team" ? "selected" : ""} onClick={() => setPage("team")}>
            <Icon name="crew" />
            Equipe
          </button>
          <button
            className={page === "clients" ? "selected" : ""}
            onClick={() => setPage("clients")}
          >
            <Icon name="globe" />
            Clientes e países
          </button>
          <button className={page === "links" ? "selected" : ""} onClick={() => setPage("links")}>
            <Icon name="link" />
            Clientes × Obras
          </button>
          <button className={page === "alerts" ? "selected" : ""} onClick={() => setPage("alerts")}>
            <Icon name="alert" />
            Pendências <span>{data?.alerts.length || 0}</span>
          </button>
        </nav>
        <div className="sidebar-foot">
          <div className="orbit-mark">
            <span>01</span>
            <i />
          </div>
          <p>
            Uma Obra.
            <br />
            Um histórico.
            <br />
            Uma próxima ação.
          </p>
          <small>IBS COMEX / OPERAÇÕES</small>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div className="breadcrumb">
            OPERAÇÃO <span>/</span>{" "}
            {page === "overview"
              ? "VISÃO GERAL"
              : page === "works"
                ? "OBRAS"
                : page === "team"
                  ? "EQUIPE"
                  : page === "clients"
                    ? "CLIENTES E PAÍSES"
                    : page === "links"
                      ? "CLIENTES × OBRAS"
                      : "PENDÊNCIAS"}
          </div>
          <div className="top-actions">
            {page === "team"
              ? team.data && <SourcePill data={team.data} error={team.error} />
              : page === "clients"
                ? clients.data && <SourcePill data={clients.data} error={clients.error} />
                : data && <SourcePill data={data} error={error} />}
            <button
              className="icon-button"
              onClick={() =>
                void (page === "team"
                  ? team.refresh()
                  : page === "clients"
                    ? clients.refresh()
                    : page === "links"
                      ? Promise.all([refresh(), clients.refresh()])
                      : refresh())
              }
              disabled={
                page === "team"
                  ? team.refreshing
                  : page === "clients"
                    ? clients.refreshing
                    : refreshing
              }
              title="Atualizar agora"
              aria-label="Atualizar agora"
            >
              <Icon name="sync" />
            </button>
            <button className="tv-button" onClick={() => setTv((value) => !value)}>
              <Icon name="expand" size={15} />
              {tv ? "SAIR DO TV" : "MODO TV"}
            </button>
          </div>
        </header>
        {page === "team" ? (
          <TeamPage
            data={team.data}
            error={team.error}
            loading={team.loading}
            refresh={() => void team.refresh()}
            onOpenWork={openTeamWork}
          />
        ) : page === "clients" ? (
          <ClientsPage
            data={clients.data}
            error={clients.error}
            loading={clients.loading}
            refresh={() => void clients.refresh()}
            onOpenWork={openTeamWork}
            focusClientId={focusClientId}
            onFocusHandled={() => setFocusClientId(null)}
          />
        ) : page === "links" ? (
          <LinksPage
            data={data}
            clients={clients.data}
            error={error}
            loading={loading}
            refresh={() => void refresh()}
            onOpenWork={openWork}
            onOpenClient={openClient}
          />
        ) : loading && !data ? (
          <div className="load-state">
            <div className="spinner" />
            <h2>Carregando operação</h2>
            <p>Consultando a base da IBS Comex…</p>
          </div>
        ) : !data ? (
          <div className="load-state error-state">
            <Icon name="alert" size={36} />
            <h2>Não foi possível carregar a central</h2>
            <p>{error}</p>
            <button onClick={() => void refresh()}>Tentar novamente</button>
          </div>
        ) : (
          <>
            <div className="content">
              <div className="hero">
                <div className="hero-copy">
                  <div className="eyebrow light">INTELIGÊNCIA OPERACIONAL / IBS COMEX</div>
                  <h1>
                    {page === "overview" ? (
                      <>
                        Cada Obra,
                        <br />
                        <em>sob controle.</em>
                      </>
                    ) : page === "works" ? (
                      <>
                        Uma carteira.
                        <br />
                        <em>Todo o percurso.</em>
                      </>
                    ) : (
                      <>
                        O que pede
                        <br />
                        <em>ação agora.</em>
                      </>
                    )}
                  </h1>
                  <p>
                    Da cotação à entrega e à quitação. Fase, responsável, prazo e próximo passo no
                    mesmo lugar.
                  </p>
                  <div className="hero-meta">
                    <span>ÚLTIMA ATUALIZAÇÃO {updatedAt(data.fetchedAt).toUpperCase()}</span>
                    <span>REFRESH AUTOMÁTICO / 60 S</span>
                  </div>
                </div>
                <div className="hero-art" aria-hidden="true">
                  <div className="art-ring ring-one" />
                  <div className="art-ring ring-two" />
                  <div className="art-cross">+</div>
                  <span className="art-coordinate top">26°42' S</span>
                  <span className="art-coordinate bottom">48°35' W</span>
                  <div className="art-center">
                    <small>COM TAREFAS</small>
                    <strong>{data.summary.worksWithTasks}</strong>
                    <span>OBRAS</span>
                  </div>
                </div>
              </div>
              {data.source === "mock" && (
                <div className="notice demo-notice">
                  <strong>Ambiente de demonstração.</strong> As Obras e atividades exibidas são
                  fictícias. Configure a conta ClickUp da IBS na API para exibir dados reais.
                </div>
              )}
              {(data.stale || error) && (
                <div className="notice stale-notice">
                  <strong>Atualização pendente.</strong>{" "}
                  {error ||
                    data.error ||
                    "O ClickUp não respondeu; exibindo a última leitura disponível."}
                </div>
              )}
              <div className="stats-grid">
                <Stat
                  label="OBRAS COM TAREFAS"
                  value={data.summary.worksWithTasks}
                  hint={`de ${data.summary.totalWorks} pastas cadastradas`}
                  accent="blue"
                />
                <Stat
                  label="ATIVIDADES ABERTAS"
                  value={data.summary.openActivities}
                  hint="tarefas de apoio nas Obras"
                  accent="teal"
                />
                <Stat
                  label="ATIVIDADES VENCIDAS"
                  value={data.summary.overdueActivities}
                  hint="tarefas de apoio nas Obras"
                  accent="coral"
                />
                <Stat
                  label="SEM RESPONSÁVEL"
                  value={data.summary.unassignedActivities}
                  hint="tarefas de apoio nas Obras"
                  accent="amber"
                />
              </div>
              {page === "overview" && (
                <>
                  <PhaseFlow data={data} onPhase={choosePhase} />
                  <div className="overview-grid">
                    <section className="panel">
                      <div className="section-heading">
                        <div>
                          <span className="eyebrow">CARTEIRA</span>
                          <h2>Obras em foco</h2>
                        </div>
                        <button className="text-action" onClick={() => setPage("works")}>
                          VER TODAS <Icon name="arrow" size={15} />
                        </button>
                      </div>
                      <div className="compact-work-list">
                        {data.works.slice(0, 5).map((work) => (
                          <button key={work.id} onClick={() => openWork(work)}>
                            <span>{work.number || "—"}</span>
                            <div>
                              <strong>{work.client || work.name}</strong>
                              <small>{label(work.phase)}</small>
                            </div>
                            <b>{date(work.nextDueAt)}</b>
                            <Icon name="arrow" size={15} />
                          </button>
                        ))}
                      </div>
                    </section>
                    <section className="panel attention-panel">
                      <div className="section-heading">
                        <div>
                          <span className="eyebrow">SINAIS DE ATENÇÃO</span>
                          <h2>Fila de ação</h2>
                        </div>
                        <span className="count-badge">{data.alerts.length}</span>
                      </div>
                      <div>
                        {data.alerts.slice(0, 5).map((alert) => (
                          <AlertRow
                            key={alert.id}
                            alert={alert}
                            work={workById.get(alert.workId)}
                            onOpen={openWork}
                          />
                        ))}
                      </div>
                      {!data.alerts.length && (
                        <p className="empty-message">Nenhuma pendência detectada.</p>
                      )}
                      <button className="panel-footer-link" onClick={() => setPage("alerts")}>
                        VER TODAS AS PENDÊNCIAS <Icon name="arrow" size={15} />
                      </button>
                    </section>
                  </div>
                </>
              )}
              {page === "works" && (
                <section className="panel work-panel">
                  <div className="section-heading">
                    <div>
                      <span className="eyebrow">CARTEIRA DE OBRAS</span>
                      <h2>Visão consolidada</h2>
                    </div>
                    <span className="section-meta">
                      {works.length} DE {data.works.length} OBRAS
                    </span>
                  </div>
                  <div className="filters">
                    <label className="search-box">
                      <Icon name="search" size={17} />
                      <input
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Buscar por Obra, cliente ou ação"
                      />
                    </label>
                    <select
                      value={phase}
                      onChange={(event) => setPhase(event.target.value)}
                      aria-label="Filtrar por fase"
                    >
                      <option value="todas">Todas as fases</option>
                      {[
                        ...new Set([
                          ...phases,
                          ...data.works.map((work) => work.phase || "Sem fase"),
                        ]),
                      ].map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="work-table">
                    <div className="work-table-head">
                      <span>Nº</span>
                      <span>OBRA / CLIENTE</span>
                      <span>FASE ATUAL</span>
                      <span>PRÓXIMA AÇÃO</span>
                      <span>PRAZO</span>
                      <span>ATIVIDADES</span>
                      <span />
                    </div>
                    {featured.map((work) => (
                      <WorkRow key={work.id} work={work} onOpen={openWork} />
                    ))}
                  </div>
                  {!works.length && (
                    <p className="empty-message">Nenhuma Obra corresponde aos filtros.</p>
                  )}
                </section>
              )}
              {page === "alerts" && (
                <section className="panel alerts-panel">
                  <div className="section-heading">
                    <div>
                      <span className="eyebrow">AÇÃO E QUALIDADE DOS DADOS</span>
                      <h2>Pendências da operação</h2>
                    </div>
                    <span className="section-meta">{data.alerts.length} SINAIS</span>
                  </div>
                  <div className="alert-legend">
                    <span>
                      <i className="high" /> PRIORIDADE ALTA
                    </span>
                    <span>
                      <i className="medium" /> REVISAR CADASTRO OU RETORNO
                    </span>
                  </div>
                  <div className="full-alert-list">
                    {data.alerts.map((alert) => (
                      <AlertRow
                        key={alert.id}
                        alert={alert}
                        work={workById.get(alert.workId)}
                        onOpen={openWork}
                      />
                    ))}
                  </div>
                  {!data.alerts.length && (
                    <p className="empty-message">Nenhuma pendência detectada.</p>
                  )}
                </section>
              )}
              <footer className="footer">
                <span>
                  IBS COMEX <b>/</b> CENTRAL OPERACIONAL
                </span>
                <span>LEITURA DO CLICKUP · ATUALIZAÇÃO A CADA 60 S</span>
              </footer>
            </div>
          </>
        )}
      </main>
      {selected && (
        <WorkDetail
          work={selected}
          sameClient={sameClient}
          onClose={() => setSelected(null)}
          onOpenWork={openWork}
          onOpenClient={openClient}
        />
      )}
    </div>
  );
}
