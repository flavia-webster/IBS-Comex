import { useEffect, useMemo, useState } from "react";
import type { ClientsSnapshot, Dashboard, Work } from "./types";
import { downloadCsv, updatedAt } from "./format";
import "./clients.css";
import "./links.css";

type Props = {
  data: Dashboard | null;
  clients: ClientsSnapshot | null;
  error: string | null;
  loading: boolean;
  refresh: () => void;
  onOpenWork: (work: Work) => void;
  onOpenClient: (clientId: string) => void;
};

type Group = {
  id: string;
  name: string;
  country: string | null;
  inCrm: boolean | null;
  works: Work[];
};

type View = "client" | "work";

const worksLabel = (count: number) => (count === 1 ? "1 Obra" : `${count} Obras`);
const byNumber = (a: Work, b: Work) =>
  (b.number || "").localeCompare(a.number || "") || a.name.localeCompare(b.name, "pt-BR");
const fold = (value: string) => value.toLocaleLowerCase("pt-BR");

const buckets = [
  { label: "1 Obra", test: (n: number) => n === 1 },
  { label: "2 Obras", test: (n: number) => n === 2 },
  { label: "3 a 4 Obras", test: (n: number) => n >= 3 && n <= 4 },
  { label: "5 ou mais", test: (n: number) => n >= 5 },
];

export default function LinksPage({
  data,
  clients,
  error,
  loading,
  refresh,
  onOpenWork,
  onOpenClient,
}: Props) {
  const [view, setView] = useState<View>("client");
  const [query, setQuery] = useState("");
  const [onlyUnlinked, setOnlyUnlinked] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [scrollTo, setScrollTo] = useState<string | null>(null);

  // Agrupa as Obras pelo cliente (mesma chave do CRM) e completa com nome, país e CRM do cadastro.
  const { groups, unlinked } = useMemo(() => {
    const info = new Map((clients?.clients || []).map((client) => [client.id, client]));
    const map = new Map<string, Group>();
    const loose: Work[] = [];
    for (const work of data?.works || []) {
      if (!work.clientId || !work.client) {
        loose.push(work);
        continue;
      }
      const known = info.get(work.clientId);
      const group = map.get(work.clientId) || {
        id: work.clientId,
        name: known?.name || work.client,
        country: known?.country || null,
        inCrm: known ? known.inCrm : null,
        works: [],
      };
      group.works.push(work);
      map.set(work.clientId, group);
    }
    for (const group of map.values()) group.works.sort(byNumber);
    return {
      groups: [...map.values()].sort(
        (a, b) => b.works.length - a.works.length || a.name.localeCompare(b.name, "pt-BR"),
      ),
      unlinked: loose.sort(byNumber),
    };
  }, [data, clients]);

  const linkedCount = groups.reduce((sum, group) => sum + group.works.length, 0);
  const outsideCrm = groups.filter((group) => group.inCrm === false).length;
  const maxWorks = groups[0]?.works.length || 1;
  const top = groups.slice(0, 10);
  const distribution = buckets.map((bucket) => ({
    ...bucket,
    clients: groups.filter((group) => bucket.test(group.works.length)).length,
  }));
  const maxBucket = Math.max(1, ...distribution.map((bucket) => bucket.clients));

  const q = fold(query.trim());
  const visibleGroups = useMemo(
    () =>
      groups.filter(
        (group) =>
          !q ||
          fold(
            `${group.name} ${group.country || ""} ${group.works
              .map((work) => `${work.number || ""} ${work.name}`)
              .join(" ")}`,
          ).includes(q),
      ),
    [groups, q],
  );
  const visibleWorks = useMemo(() => {
    const all = onlyUnlinked ? unlinked : [...(data?.works || [])].sort(byNumber);
    return all.filter(
      (work) =>
        !q ||
        fold(`${work.number || ""} ${work.name} ${work.client || ""} ${work.phase || ""}`).includes(
          q,
        ),
    );
  }, [data, unlinked, onlyUnlinked, q]);

  // Caminho Obra -> cliente dentro da própria página: troca para a visão por cliente e abre o card.
  const focusClient = (id: string) => {
    setView("client");
    setQuery("");
    setOpenId(id);
    setScrollTo(id);
  };
  useEffect(() => {
    if (!scrollTo || view !== "client") return;
    const timer = window.setTimeout(() => {
      document
        .getElementById(`link-${scrollTo}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      setScrollTo(null);
    }, 50);
    return () => window.clearTimeout(timer);
  }, [scrollTo, view]);

  const exportLinks = () =>
    downloadCsv(
      "ibs-vinculos-clientes-obras.csv",
      ["Nº da Obra", "Obra", "Fase", "Cliente", "Situação no CRM", "Obras do mesmo cliente"],
      [...(data?.works || [])].sort(byNumber).map((work) => {
        const group = work.clientId ? groups.find((item) => item.id === work.clientId) : undefined;
        return [
          work.number || "",
          work.name,
          work.phase || "Sem fase",
          group?.name || "Sem cliente",
          !group ? "" : group.inCrm === false ? "Fora do CRM" : "No CRM",
          group?.works.length || 0,
        ];
      }),
    );

  if (loading && !data)
    return (
      <div className="load-state">
        <div className="spinner" />
        <h2>Carregando vínculos</h2>
        <p>Cruzando clientes e Obras…</p>
      </div>
    );
  if (!data)
    return (
      <div className="load-state error-state">
        <h2>Não foi possível carregar os vínculos</h2>
        <p>{error}</p>
        <button onClick={refresh}>Tentar novamente</button>
      </div>
    );

  return (
    <div className="content clients-content links-content">
      <div className="clients-hero">
        <div>
          <span className="eyebrow light">VÍNCULOS / CLIENTES × OBRAS</span>
          <h1>
            Quem é dono <em>de cada Obra.</em>
          </h1>
          <p>
            Cada cliente com as Obras ligadas a ele e cada Obra com o seu cliente. Clique em um
            cliente para ver as Obras; clique no cliente de uma Obra para fazer o caminho inverso.
          </p>
          <small>
            ÚLTIMA ATUALIZAÇÃO {updatedAt(data.fetchedAt).toUpperCase()} · REFRESH AUTOMÁTICO / 60 S
          </small>
        </div>
        <div className="clients-hero-number" aria-hidden="true">
          <strong>{String(linkedCount).padStart(2, "0")}</strong>
          <span>OBRAS COM CLIENTE</span>
        </div>
      </div>
      {data.source === "mock" && (
        <div className="notice demo-notice">
          <strong>Ambiente de demonstração.</strong> Os clientes e Obras desta página são fictícios.
        </div>
      )}
      {(data.stale || error) && (
        <div className="notice stale-notice">
          <strong>Atualização pendente.</strong>{" "}
          {error || data.error || "Exibindo a última leitura disponível."}
        </div>
      )}
      <div className="clients-stats links-stats">
        <div>
          <small>CLIENTES COM OBRA</small>
          <strong>{groups.length}</strong>
          <span>empresas com ao menos 1 Obra</span>
        </div>
        <div>
          <small>OBRAS VINCULADAS</small>
          <strong>{linkedCount}</strong>
          <span>de {data.works.length} Obras no ClickUp</span>
        </div>
        <div>
          <small>OBRAS SEM CLIENTE</small>
          <strong>{unlinked.length}</strong>
          <span>campo Empresa vazio na Obra</span>
        </div>
        <div>
          <small>CLIENTES FORA DO CRM</small>
          <strong>{clients ? outsideCrm : "—"}</strong>
          <span>têm Obra, mas não estão no CRM</span>
        </div>
      </div>
      <div className="clients-grid">
        <section className="panel clients-ranking">
          <div className="clients-heading">
            <div>
              <span className="eyebrow">CARTEIRA DE OBRAS</span>
              <h2>Clientes com mais Obras</h2>
            </div>
            <button className="clients-export" onClick={exportLinks}>
              ↓ EXPORTAR VÍNCULOS
            </button>
          </div>
          <p className="clients-help">Clique em um cliente para abrir as Obras dele logo abaixo.</p>
          <div className="country-ranking">
            {top.map((group, index) => (
              <button
                key={group.id}
                className={openId === group.id ? "active" : ""}
                onClick={() => focusClient(group.id)}
              >
                <span className="country-rank">{String(index + 1).padStart(2, "0")}</span>
                <span className="country-visual">
                  <span className="country-name">{group.name}</span>
                  <span className="country-track">
                    <i style={{ width: `${(group.works.length / maxWorks) * 100}%` }} />
                  </span>
                </span>
                <strong>{group.works.length}</strong>
                <small>
                  {linkedCount ? Math.round((group.works.length / linkedCount) * 100) : 0}%
                </small>
              </button>
            ))}
          </div>
          {!top.length && (
            <p className="team-empty">Nenhuma Obra tem o campo Empresa preenchido ainda.</p>
          )}
        </section>
        <section className="panel clients-insights links-distribution">
          <span className="eyebrow">CONCENTRAÇÃO</span>
          <h2>Obras por cliente</h2>
          {distribution.map((bucket) => (
            <div key={bucket.label}>
              <b>{bucket.clients}</b>
              <span className="links-bucket">
                <span>
                  {bucket.clients === 1 ? "cliente" : "clientes"} com {bucket.label.toLowerCase()}
                </span>
                <i>
                  <em style={{ width: `${(bucket.clients / maxBucket) * 100}%` }} />
                </i>
              </span>
            </div>
          ))}
          <p>
            A Obra é ligada ao cliente pelo campo Empresa da tarefa principal da Obra, sem
            diferenciar acento, maiúscula ou pontuação. Obras sem Empresa aparecem como "sem
            cliente" e podem ser completadas no ClickUp.
          </p>
        </section>
      </div>
      <section className="panel clients-table-panel">
        <div className="clients-heading">
          <div>
            <span className="eyebrow">EXPLORAR VÍNCULOS</span>
            <h2>{view === "client" ? "Cliente → Obras" : "Obra → cliente"}</h2>
          </div>
          <div className="links-switch" role="tablist" aria-label="Sentido do vínculo">
            <button
              role="tab"
              aria-selected={view === "client"}
              className={view === "client" ? "selected" : ""}
              onClick={() => setView("client")}
            >
              POR CLIENTE
            </button>
            <button
              role="tab"
              aria-selected={view === "work"}
              className={view === "work" ? "selected" : ""}
              onClick={() => setView("work")}
            >
              POR OBRA
            </button>
          </div>
        </div>
        <div className="clients-filters">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={
              view === "client"
                ? "Buscar cliente, país ou nº da Obra"
                : "Buscar nº da Obra, nome, cliente ou fase"
            }
            aria-label="Buscar vínculos"
          />
          {view === "work" && (
            <label className="clients-toggle">
              <input
                type="checkbox"
                checked={onlyUnlinked}
                onChange={(event) => setOnlyUnlinked(event.target.checked)}
              />
              Só Obras sem cliente
            </label>
          )}
          <span>
            {view === "client"
              ? `${visibleGroups.length} DE ${groups.length} CLIENTES`
              : `${visibleWorks.length} DE ${onlyUnlinked ? unlinked.length : data.works.length} OBRAS`}
          </span>
        </div>

        {view === "client" ? (
          <div className="links-clients">
            {visibleGroups.map((group) => {
              const open = openId === group.id;
              return (
                <article
                  key={group.id}
                  id={`link-${group.id}`}
                  className={`links-client ${open ? "open" : ""}`}
                >
                  <button
                    className="links-client-head"
                    aria-expanded={open}
                    onClick={() => setOpenId(open ? null : group.id)}
                  >
                    <i aria-hidden="true">{open ? "▾" : "▸"}</i>
                    <strong>{group.name}</strong>
                    {group.inCrm === false && <em className="crm-missing">FORA DO CRM</em>}
                    <small>{group.country || ""}</small>
                    <b className="works-badge">{worksLabel(group.works.length)}</b>
                  </button>
                  {!open && (
                    <div className="links-chips" aria-hidden="true">
                      {group.works.slice(0, 6).map((work) => (
                        <span key={work.id}>{work.number || work.name}</span>
                      ))}
                      {group.works.length > 6 && <span>+{group.works.length - 6}</span>}
                    </div>
                  )}
                  {open && (
                    <div className="links-client-body">
                      {group.works.map((work) => (
                        <button key={work.id} onClick={() => onOpenWork(work)}>
                          <strong>{work.number || "—"}</strong>
                          <span>{work.name}</span>
                          <small>
                            {work.phase || "Sem fase"} · {work.primaryOwner || "Sem responsável"} ·
                            abrir Obra ↗
                          </small>
                        </button>
                      ))}
                      <button className="links-to-crm" onClick={() => onOpenClient(group.id)}>
                        Ver ficha completa em Clientes e países →
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
            {!visibleGroups.length && (
              <p className="team-empty">Nenhum cliente corresponde à busca.</p>
            )}
          </div>
        ) : (
          <div className="clients-table-scroll">
            <div className="links-table-head">
              <span>Nº</span>
              <span>OBRA</span>
              <span>FASE</span>
              <span>CLIENTE</span>
              <span>OBRAS DO CLIENTE</span>
            </div>
            {visibleWorks.map((work) => {
              const group = work.clientId
                ? groups.find((item) => item.id === work.clientId)
                : undefined;
              return (
                <div className="links-row" key={work.id}>
                  <strong className="links-number">{work.number || "—"}</strong>
                  <button className="links-work" onClick={() => onOpenWork(work)}>
                    {work.name} <span aria-hidden="true">↗</span>
                  </button>
                  <span className="links-phase">{work.phase || "Sem fase"}</span>
                  {group ? (
                    <button className="links-client-link" onClick={() => focusClient(group.id)}>
                      {group.name}
                      {group.inCrm === false && <em className="crm-missing">FORA DO CRM</em>}
                    </button>
                  ) : (
                    <span className="links-missing">Sem cliente</span>
                  )}
                  <span>
                    {group ? <b className="works-badge">{worksLabel(group.works.length)}</b> : "—"}
                  </span>
                </div>
              );
            })}
            {!visibleWorks.length && (
              <p className="team-empty">Nenhuma Obra corresponde à busca.</p>
            )}
          </div>
        )}
      </section>
      <footer className="footer">
        <span>
          IBS COMEX <b>/</b> VÍNCULOS CLIENTES × OBRAS
        </span>
        <span>FONTE: CLICKUP · ATUALIZAÇÃO A CADA 60 S</span>
      </footer>
    </div>
  );
}
