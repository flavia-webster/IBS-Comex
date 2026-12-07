import { Fragment, useEffect, useMemo, useState } from "react";
import type { Client, ClientsSnapshot } from "./types";
import { updatedAt } from "./format";
import "./clients.css";

type Props = {
  data: ClientsSnapshot | null;
  error: string | null;
  loading: boolean;
  refresh: () => void;
  onOpenWork: (id: string) => void;
  /** Cliente a abrir ao chegar pela ficha de uma Obra (caminho Obra -> cliente). */
  focusClientId?: string | null;
  onFocusHandled?: () => void;
};

const worksLabel = (count: number) => (count === 1 ? "1 Obra" : `${count} Obras`);

const formatDate = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("pt-BR", {
        timeZone: "America/Sao_Paulo",
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(new Date(value))
    : "—";

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const cell = (value: string | number) => {
    const raw = String(value);
    const safe = /^[=+@\-\t\r]/.test(raw.trimStart()) ? `'${raw}` : raw;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const csv = [headers, ...rows].map((row) => row.map(cell).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

export default function ClientsPage({
  data,
  error,
  loading,
  refresh,
  onOpenWork,
  focusClientId,
  onFocusHandled,
}: Props) {
  const [country, setCountry] = useState("all");
  const [query, setQuery] = useState("");
  const [onlyWithWorks, setOnlyWithWorks] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showAllCountries, setShowAllCountries] = useState(false);
  const clients = useMemo(
    () =>
      (data?.clients || []).filter((client) => {
        if (onlyWithWorks && !client.works.length) return false;
        if (country === "unknown" && client.country) return false;
        if (country !== "all" && country !== "unknown" && client.country !== country) return false;
        const text = `${client.name} ${client.country || ""} ${client.segments.join(" ")} ${client.works
          .map((work) => `${work.number || ""} ${work.name}`)
          .join(" ")}`;
        return text.toLocaleLowerCase("pt-BR").includes(query.toLocaleLowerCase("pt-BR"));
      }),
    [data, country, query, onlyWithWorks],
  );

  // Chegando pela ficha de uma Obra: limpa os filtros, abre o cliente e leva a tela até ele.
  useEffect(() => {
    if (!focusClientId || !data) return;
    setCountry("all");
    setQuery("");
    setOnlyWithWorks(false);
    setSelectedId(focusClientId);
    onFocusHandled?.();
    window.setTimeout(
      () =>
        document
          .getElementById(`client-${focusClientId}`)
          ?.scrollIntoView({ behavior: "smooth", block: "start" }),
      50,
    );
  }, [focusClientId, data, onFocusHandled]);
  const ranked = showAllCountries ? data?.countries || [] : data?.countries.slice(0, 10) || [];
  const maxCount = data?.countries[0]?.clients || 1;
  const totalWithCountry = (data?.summary.totalClients || 0) - (data?.summary.withoutCountry || 0);

  const exportCountries = () => {
    if (!data) return;
    downloadCsv(
      "ibs-clientes-por-pais.csv",
      [
        "País",
        "Empresas",
        "% das empresas com país",
        "Negociações",
        "Contatos",
        "Obras vinculadas",
      ],
      data.countries.map((item) => [
        item.name,
        item.clients,
        totalWithCountry ? ((100 * item.clients) / totalWithCountry).toFixed(1) : "0",
        item.deals,
        item.contacts,
        item.works,
      ]),
    );
  };
  const exportClients = () =>
    downloadCsv(
      "ibs-detalhe-clientes.csv",
      [
        "Empresa",
        "País",
        "Segmento",
        "Negociações",
        "Contatos",
        "Obras vinculadas",
        "Último contato",
      ],
      clients.map((client) => [
        client.name,
        client.country || "Não informado",
        client.segments.join(" / "),
        client.deals,
        client.contacts,
        client.works.length,
        client.lastContactAt ? formatDate(client.lastContactAt) : "",
      ]),
    );

  if (loading && !data)
    return (
      <div className="load-state">
        <div className="spinner" />
        <h2>Carregando clientes</h2>
        <p>Consultando o CRM da IBS…</p>
      </div>
    );
  if (!data)
    return (
      <div className="load-state error-state">
        <h2>Não foi possível carregar clientes</h2>
        <p>{error}</p>
        <button onClick={refresh}>Tentar novamente</button>
      </div>
    );

  return (
    <div className="content clients-content">
      <div className="clients-hero">
        <div>
          <span className="eyebrow light">CRM / INTELIGÊNCIA COMERCIAL</span>
          <h1>
            Clientes e <em>mercados.</em>
          </h1>
          <p>
            Veja de quais países vêm as empresas do CRM, explore cada carteira e exporte as tabelas
            para sua planilha.
          </p>
          <small>
            ÚLTIMA ATUALIZAÇÃO {updatedAt(data.fetchedAt).toUpperCase()} · REFRESH AUTOMÁTICO / 60 S
          </small>
        </div>
        <div className="clients-hero-number" aria-hidden="true">
          <strong>{data.summary.countries.toString().padStart(2, "0")}</strong>
          <span>PAÍSES NO CRM</span>
        </div>
      </div>
      {data.source === "mock" && (
        <div className="notice demo-notice">
          <strong>Ambiente de demonstração.</strong> Os clientes e países desta página são
          fictícios.
        </div>
      )}
      {(data.stale || error) && (
        <div className="notice stale-notice">
          <strong>Atualização pendente.</strong>{" "}
          {error || data.error || "Exibindo a última leitura disponível."}
        </div>
      )}
      <div className="clients-stats">
        <div>
          <small>EMPRESAS NO CRM</small>
          <strong>{data.summary.totalClients}</strong>
          <span>nomes únicos cadastrados</span>
        </div>
        <div>
          <small>PAÍSES IDENTIFICADOS</small>
          <strong>{data.summary.countries}</strong>
          <span>origem informada no CRM</span>
        </div>
        <div>
          <small>SEM PAÍS</small>
          <strong>{data.summary.withoutCountry}</strong>
          <span>cadastros para completar</span>
        </div>
        <div>
          <small>OBRAS VINCULADAS</small>
          <strong>{data.summary.linkedWorks}</strong>
          <span>pela Empresa registrada</span>
        </div>
      </div>
      <div className="clients-grid">
        <section className="panel clients-ranking">
          <div className="clients-heading">
            <div>
              <span className="eyebrow">PANORAMA GEOGRÁFICO</span>
              <h2>Principais países</h2>
            </div>
            <button className="clients-export" onClick={exportCountries}>
              ↓ EXPORTAR PAÍSES
            </button>
          </div>
          <p className="clients-help">
            Empresas únicas por país. Clique em um país para filtrar a tabela.
          </p>
          <div className="country-ranking">
            {ranked.map((item, index) => (
              <button
                key={item.name}
                className={country === item.name ? "active" : ""}
                aria-pressed={country === item.name}
                onClick={() => setCountry(country === item.name ? "all" : item.name)}
              >
                <span className="country-rank">{String(index + 1).padStart(2, "0")}</span>
                <span className="country-visual">
                  <span className="country-name">{item.name}</span>
                  <span className="country-track">
                    <i style={{ width: `${(item.clients / maxCount) * 100}%` }} />
                  </span>
                </span>
                <strong>{item.clients}</strong>
                <small>
                  {totalWithCountry ? Math.round((item.clients / totalWithCountry) * 100) : 0}%
                </small>
              </button>
            ))}
          </div>
          {data.countries.length > 10 && (
            <button
              className="clients-show-all"
              onClick={() => setShowAllCountries(!showAllCountries)}
            >
              {showAllCountries
                ? "MOSTRAR OS 10 PRINCIPAIS"
                : `VER TODOS OS ${data.countries.length} PAÍSES`}{" "}
              →
            </button>
          )}
        </section>
        <section className="panel clients-insights">
          <span className="eyebrow">LEITURA DOS DADOS</span>
          <h2>O que compõe este painel</h2>
          <div>
            <b>{data.summary.records}</b>
            <span>registros de contatos e negociações com empresa identificada</span>
          </div>
          <div>
            <b>{totalWithCountry}</b>
            <span>empresas com país preenchido</span>
          </div>
          <div>
            <b>{data.summary.withoutCountry}</b>
            <span>empresas sem país; fora do ranking geográfico</span>
          </div>
          <div>
            <b>{data.summary.outsideCrm}</b>
            <span>empresas com Obra que ainda não estão no CRM</span>
          </div>
          <div>
            <b>{data.summary.worksWithoutClient}</b>
            <span>Obras sem o campo Empresa preenchido; sem cliente vinculado</span>
          </div>
          <p>
            País e empresa vêm dos campos do CRM. Negociações e contatos da mesma empresa são
            reunidos em uma linha. A Obra é ligada ao cliente pelo campo Empresa da tarefa principal
            (sem diferenciar acento, maiúscula ou pontuação). Clique em um cliente para ver as Obras
            dele; na ficha de uma Obra, clique no cliente para voltar aqui.
          </p>
        </section>
      </div>
      <section className="panel clients-table-panel">
        <div className="clients-heading">
          <div>
            <span className="eyebrow">CADASTRO CONSOLIDADO</span>
            <h2>Detalhe dos clientes</h2>
          </div>
          <button className="clients-export" onClick={exportClients}>
            ↓ EXPORTAR CLIENTES
          </button>
        </div>
        <div className="clients-filters">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar empresa, país, segmento ou nº da Obra"
            aria-label="Buscar clientes"
          />
          <label className="clients-toggle">
            <input
              type="checkbox"
              checked={onlyWithWorks}
              onChange={(event) => setOnlyWithWorks(event.target.checked)}
            />
            Só com Obras
          </label>
          <select
            value={country}
            onChange={(event) => setCountry(event.target.value)}
            aria-label="Filtrar país"
          >
            <option value="all">Todos os países</option>
            {data.countries.map((item) => (
              <option value={item.name} key={item.name}>
                {item.name}
              </option>
            ))}
            <option value="unknown">País não informado</option>
          </select>
          <span>
            {clients.length} DE {data.clients.length} EMPRESAS
          </span>
        </div>
        <div className="clients-table-scroll">
          <div className="clients-table-head">
            <span>EMPRESA</span>
            <span>PAÍS</span>
            <span>SEGMENTO</span>
            <span>NEGOCIAÇÕES</span>
            <span>CONTATOS</span>
            <span>OBRAS</span>
            <span>ÚLTIMO CONTATO</span>
          </div>
          {clients.map((client) => {
            const open = selectedId === client.id;
            return (
              <Fragment key={client.id}>
                <button
                  id={`client-${client.id}`}
                  className={`clients-row ${open ? "active" : ""}`}
                  aria-expanded={open}
                  onClick={() => setSelectedId(open ? null : client.id)}
                >
                  <strong className="cell-name">
                    <i aria-hidden="true">{open ? "▾" : "▸"}</i>
                    {client.name}
                    {!client.inCrm && <em className="crm-missing">FORA DO CRM</em>}
                  </strong>
                  <span className="cell-country">{client.country || "Não informado"}</span>
                  <span className="cell-segment">{client.segments.join(", ") || "—"}</span>
                  <span className="cell-number">{client.deals}</span>
                  <span className="cell-number">{client.contacts}</span>
                  <span className="cell-works">
                    <b className={client.works.length ? "works-badge" : "works-badge empty"}>
                      {worksLabel(client.works.length)}
                    </b>
                  </span>
                  <span className="cell-date">{formatDate(client.lastContactAt)}</span>
                </button>
                {open && <ClientDetail client={client} onOpenWork={onOpenWork} />}
              </Fragment>
            );
          })}
        </div>
        {!clients.length && <p className="team-empty">Nenhuma empresa corresponde aos filtros.</p>}
      </section>
      <footer className="footer">
        <span>
          IBS COMEX <b>/</b> CLIENTES E MERCADOS
        </span>
        <span>FONTE: CRM CLICKUP · ATUALIZAÇÃO A CADA 60 S</span>
      </footer>
    </div>
  );
}

function ClientDetail({
  client,
  onOpenWork,
}: {
  client: Client;
  onOpenWork: (id: string) => void;
}) {
  return (
    <div className="client-detail">
      <div>
        <span className="eyebrow">PERFIL DA EMPRESA</span>
        <h3>{client.name}</h3>
        <p>
          {client.country || "País não informado"} ·{" "}
          {client.segments.join(", ") || "Segmento não informado"}
        </p>
      </div>
      <div className="client-detail-metrics">
        <span>
          <b>{client.deals}</b> negociações
        </span>
        <span>
          <b>{client.contacts}</b> contatos
        </span>
        <span>
          <b>{client.works.length}</b>{" "}
          {client.works.length === 1 ? "Obra vinculada" : "Obras vinculadas"}
        </span>
      </div>
      {!client.inCrm && (
        <p className="client-detail-warning">
          Esta empresa aparece no campo Empresa de Obra(s), mas não tem negociação nem contato no
          CRM. Vale cadastrar no CRM com o mesmo nome.
        </p>
      )}
      <div className="client-detail-works">
        <h4>Obras vinculadas</h4>
        {client.works.length ? (
          client.works.map((work) => (
            <button key={work.id} onClick={() => onOpenWork(work.id)}>
              <strong>{work.number || "—"}</strong>
              <span>{work.name}</span>
              <small>{work.phase || "Sem fase"} · abrir Obra ↗</small>
            </button>
          ))
        ) : (
          <p className="client-detail-empty">
            Nenhuma Obra vinculada. A ligação acontece quando o campo Empresa da Obra tem o mesmo
            nome deste cliente.
          </p>
        )}
      </div>
    </div>
  );
}
