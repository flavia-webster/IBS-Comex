import { updatedAt } from "./format";
import { useEffect, useMemo, useState } from "react";
import type { TeamSnapshot, TeamTask } from "./types";
import "./team.css";

const formatDate = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("pt-BR", {
        timeZone: "America/Sao_Paulo",
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(new Date(value))
    : "Sem prazo";

const dueLabel: Record<TeamTask["deadline"], string> = {
  overdue: "VENCIDA",
  today: "VENCE HOJE",
  soon: "PRÓXIMOS 7 DIAS",
  later: "NO PRAZO",
  none: "SEM PRAZO",
  done: "CONCLUÍDA",
};

type Props = {
  data: TeamSnapshot | null;
  error: string | null;
  loading: boolean;
  refresh: () => void;
  onOpenWork: (id: string) => void;
};

export default function TeamPage({ data, error, loading, refresh, onOpenWork }: Props) {
  const [memberId, setMemberId] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dueFilter, setDueFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(100);
  const membersById = useMemo(
    () => new Map(data?.members.map((member) => [member.id, member.name]) || []),
    [data],
  );
  const selectedMember = data?.members.find((member) => member.id === memberId);
  const tasks = useMemo(
    () =>
      (data?.tasks || []).filter(
        (task) => memberId === "all" || task.assigneeIds.includes(memberId),
      ),
    [data, memberId],
  );
  const active = tasks.filter((task) => !task.done);
  const overdue = active.filter((task) => task.deadline === "overdue");
  const dueSoon = active.filter((task) => task.deadline === "today" || task.deadline === "soon");
  const dueFocus = [...overdue, ...dueSoon];
  const works = useMemo(() => {
    const grouped = new Map<
      string,
      { id: string; name: string; count: number; overdue: number; next: string | null }
    >();
    for (const task of tasks) {
      if (task.done || !task.workId || !task.workName) continue;
      const work = grouped.get(task.workId) || {
        id: task.workId,
        name: task.workName,
        count: 0,
        overdue: 0,
        next: null,
      };
      work.count++;
      if (task.deadline === "overdue") work.overdue++;
      if (task.dueAt && (!work.next || task.dueAt < work.next)) work.next = task.dueAt;
      grouped.set(work.id, work);
    }
    return [...grouped.values()].sort(
      (a, b) =>
        b.overdue - a.overdue ||
        (a.next || "9999").localeCompare(b.next || "9999") ||
        a.name.localeCompare(b.name, "pt-BR"),
    );
  }, [tasks]);
  const filtered = useMemo(
    () =>
      tasks.filter((task) => {
        if (statusFilter === "active" && task.done) return false;
        if (statusFilter === "done" && !task.done) return false;
        if (dueFilter === "urgent" && !["overdue", "today", "soon"].includes(task.deadline))
          return false;
        if (dueFilter !== "all" && dueFilter !== "urgent" && task.deadline !== dueFilter)
          return false;
        const names = task.assigneeIds.map((id) => membersById.get(id) || id).join(" ");
        return `${task.name} ${task.spaceName} ${task.folderName || ""} ${task.listName || ""} ${names}`
          .toLocaleLowerCase("pt-BR")
          .includes(query.toLocaleLowerCase("pt-BR"));
      }),
    [tasks, statusFilter, dueFilter, query, membersById],
  );

  useEffect(() => setVisible(100), [memberId, statusFilter, dueFilter, query]);
  useEffect(() => {
    if (memberId !== "all" && data && !data.members.some((member) => member.id === memberId))
      setMemberId("all");
  }, [data, memberId]);

  if (loading && !data)
    return (
      <div className="load-state">
        <div className="spinner" />
        <h2>Carregando equipe</h2>
        <p>Consultando tarefas do workspace IBS…</p>
      </div>
    );
  if (!data)
    return (
      <div className="load-state error-state">
        <h2>Não foi possível carregar a equipe</h2>
        <p>{error}</p>
        <button onClick={refresh}>Tentar novamente</button>
      </div>
    );

  return (
    <div className="content team-content">
      <div className="team-hero">
        <div>
          <span className="eyebrow light">EQUIPE / TODO O WORKSPACE IBS</span>
          <h1>
            Trabalho de todos.
            <br />
            <em>Clareza para cada pessoa.</em>
          </h1>
          <p>
            Obras, outros espaços e fases em uma única leitura. Veja quem está com cada tarefa e o
            que precisa sair primeiro.
          </p>
          <small>
            ÚLTIMA ATUALIZAÇÃO {updatedAt(data.fetchedAt).toUpperCase()} · REFRESH AUTOMÁTICO / 60 S
          </small>
        </div>
        <div className="team-hero-figure" aria-hidden="true">
          <span>{data.members.length.toString().padStart(2, "0")}</span>
          <i>PESSOAS COM TAREFAS</i>
        </div>
      </div>
      {data.source === "mock" && (
        <div className="notice demo-notice">
          <strong>Ambiente de demonstração.</strong> Pessoas, Obras e tarefas desta página são
          fictícias.
        </div>
      )}
      {(data.stale || error) && (
        <div className="notice stale-notice">
          <strong>Atualização pendente.</strong>{" "}
          {error || data.error || "Exibindo a última leitura disponível."}
        </div>
      )}
      <div className="team-stats">
        <div>
          <small>TAREFAS NO RECORTE</small>
          <strong>{tasks.length}</strong>
          <span>inclui concluídas</span>
        </div>
        <div>
          <small>ATIVAS</small>
          <strong>{active.length}</strong>
          <span>em qualquer espaço</span>
        </div>
        <div>
          <small>VENCIDAS</small>
          <strong>{overdue.length}</strong>
          <span>pedem ação</span>
        </div>
        <div>
          <small>VENCENDO</small>
          <strong>{dueSoon.length}</strong>
          <span>hoje ou em 7 dias</span>
        </div>
      </div>
      <div className="team-layout">
        <aside className="panel team-roster">
          <div className="team-panel-title">
            <span className="eyebrow">EQUIPE</span>
            <h2>Selecionar pessoa</h2>
          </div>
          <select
            aria-label="Selecionar pessoa"
            value={memberId}
            onChange={(event) => setMemberId(event.target.value)}
          >
            <option value="all">Todos · {data.tasks.length} tarefas</option>
            {data.members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name} · {member.total}
              </option>
            ))}
          </select>
          <div className="team-member-list">
            <button
              className={memberId === "all" ? "active" : ""}
              onClick={() => setMemberId("all")}
            >
              <span className="team-avatar all">◎</span>
              <span>
                <strong>Todos</strong>
                <small>{data.tasks.length} tarefas no workspace</small>
              </span>
            </button>
            {data.members.map((member) => (
              <button
                className={memberId === member.id ? "active" : ""}
                key={member.id}
                onClick={() => setMemberId(member.id)}
              >
                <span className="team-avatar">
                  {member.name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((part) => part[0])
                    .join("")
                    .toUpperCase()}
                </span>
                <span>
                  <strong>{member.name}</strong>
                  <small>
                    {member.active} ativas · {member.overdue} vencidas
                  </small>
                </span>
              </button>
            ))}
          </div>
          <p className="team-scope-note">
            A lista reúne pessoas com tarefas atribuídas que o token conectado consegue acessar.
            Inclui tarefas concluídas e subtarefas.
          </p>
        </aside>
        <div className="team-main">
          <section className="panel team-summary">
            <div className="team-panel-title">
              <span className="eyebrow">
                {selectedMember ? "VISÃO INDIVIDUAL" : "VISÃO DA EQUIPE"}
              </span>
              <h2>{selectedMember?.name || "Todas as pessoas"}</h2>
            </div>
            <p>
              {selectedMember
                ? `${selectedMember.total} tarefas atribuídas no workspace, em qualquer espaço ou fase.`
                : `${data.members.length} pessoas com tarefas atribuídas. Selecione alguém para ver a carteira individual.`}
            </p>
            <div className="team-mini-metrics">
              <span>
                <b>{active.length}</b> ATIVAS
              </span>
              <span>
                <b>{overdue.length}</b> VENCIDAS
              </span>
              <span>
                <b>{dueSoon.length}</b> VENCENDO
              </span>
              <span>
                <b>{works.length}</b> OBRAS ATIVAS
              </span>
            </div>
          </section>
          <div className="team-two-col">
            <section className="panel team-works">
              <div className="team-panel-title">
                <span className="eyebrow">VÍNCULOS ATIVOS</span>
                <h2>Obras com tarefas ativas</h2>
              </div>
              {works.length ? (
                <div className="team-work-list">
                  {works.map((work) => (
                    <button key={work.id} onClick={() => onOpenWork(work.id)}>
                      <span className="team-work-index">
                        {work.name.match(/Obra\s*(?:\|\s*)?(\d{2,})/i)?.[1] || "—"}
                      </span>
                      <span>
                        <strong>{work.name}</strong>
                        <small>
                          {work.count} tarefa{work.count === 1 ? "" : "s"} ativa
                          {work.count === 1 ? "" : "s"}
                          {work.overdue
                            ? ` · ${work.overdue} vencida${work.overdue === 1 ? "" : "s"}`
                            : ""}
                        </small>
                      </span>
                      <span className="team-work-date">{formatDate(work.next)}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="team-empty">Nenhuma Obra com tarefa ativa neste recorte.</p>
              )}
            </section>
            <section className="panel team-due">
              <div className="team-panel-title">
                <span className="eyebrow">PRAZOS EM FOCO</span>
                <h2>O que está vencendo</h2>
              </div>
              <p className="team-subtitle">Vencidas, hoje e próximos 7 dias.</p>
              {dueFocus.length ? (
                <div className="team-due-list">
                  {dueFocus.slice(0, 8).map((task) => (
                    <div key={task.id}>
                      <span className={`team-deadline ${task.deadline}`}>
                        {dueLabel[task.deadline]}
                      </span>
                      <strong>{task.name}</strong>
                      <small>
                        {task.workName || task.spaceName} · {formatDate(task.dueAt)}
                      </small>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="team-empty">Nenhum prazo nessa janela.</p>
              )}
              {dueFocus.length > 8 && (
                <button className="team-more-link" onClick={() => setDueFilter("urgent")}>
                  VER TODOS OS {dueFocus.length} PRAZOS EM FOCO →
                </button>
              )}
            </section>
          </div>
        </div>
      </div>
      <section className="panel team-task-panel">
        <div className="section-heading">
          <div>
            <span className="eyebrow">CARTEIRA COMPLETA</span>
            <h2>Todas as tarefas</h2>
          </div>
          <span className="section-meta">
            {filtered.length} DE {tasks.length} NO RECORTE
          </span>
        </div>
        <div className="team-filters">
          <input
            aria-label="Buscar tarefas"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar tarefa, Obra, espaço ou pessoa"
          />
          <select
            aria-label="Filtrar status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="all">Todos os status</option>
            <option value="active">Ativas</option>
            <option value="done">Concluídas</option>
          </select>
          <select
            aria-label="Filtrar prazo"
            value={dueFilter}
            onChange={(event) => setDueFilter(event.target.value)}
          >
            <option value="all">Todos os prazos</option>
            <option value="urgent">Vencidas e próximos 7 dias</option>
            <option value="overdue">Vencidas</option>
            <option value="today">Vencem hoje</option>
            <option value="soon">Próximos 7 dias</option>
            <option value="none">Sem prazo</option>
          </select>
        </div>
        <div className="team-table">
          <div className="team-table-head">
            <span>TAREFA / RESPONSÁVEL</span>
            <span>LOCALIZAÇÃO</span>
            <span>STATUS</span>
            <span>PRAZO</span>
            <span>LINK</span>
          </div>
          {filtered.slice(0, visible).map((task) => (
            <div className="team-task-row" key={task.id}>
              <div>
                <strong>{task.name}</strong>
                <small>{task.assigneeIds.map((id) => membersById.get(id) || id).join(" + ")}</small>
              </div>
              <div>
                <strong>{task.workName || task.folderName || task.spaceName}</strong>
                <small>
                  {task.spaceName}
                  {task.listName ? ` / ${task.listName}` : ""}
                </small>
              </div>
              <span className="team-status">{task.status}</span>
              <div>
                <span className={`team-deadline ${task.deadline}`}>{dueLabel[task.deadline]}</span>
                <small>{formatDate(task.dueAt)}</small>
              </div>
              {task.url ? (
                <a
                  href={task.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Abrir ${task.name} no ClickUp`}
                >
                  ABRIR ↗
                </a>
              ) : (
                <span className="team-no-link">DEMO</span>
              )}
            </div>
          ))}
        </div>
        {filtered.length === 0 && (
          <p className="team-empty">Nenhuma tarefa corresponde aos filtros.</p>
        )}
        {filtered.length > visible && (
          <button className="team-load-more" onClick={() => setVisible((current) => current + 100)}>
            MOSTRAR MAIS · {filtered.length - visible} RESTANTES
          </button>
        )}
      </section>
      <footer className="footer">
        <span>
          IBS COMEX <b>/</b> EQUIPE
        </span>
        <span>TAREFAS VISÍVEIS AO TOKEN DO WORKSPACE · ATUALIZAÇÃO A CADA 60 S</span>
      </footer>
    </div>
  );
}
