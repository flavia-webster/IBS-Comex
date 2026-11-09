# IBS Comex · Central Operacional

Painel interno de leitura do ClickUp para acompanhar Obras desde a cotação até a entrega e a quitação. O projeto é independente da mondigital e da Emagridez: frontend React/Vite, API Node/TypeScript e configuração exclusiva do workspace e espaço IBS.

## Estrutura

```text
apps/api/src/   Leitor ClickUp, normalização, indicadores, cache e rotas
apps/web/src/   Interface, filtros, detalhe da Obra e atualização automática
render.yaml     Um serviço Render para API e interface na mesma origem
```

O backend faz **somente GET** no ClickUp. A carteira de Obras consulta o espaço configurado. As páginas **Equipe** e **Clientes e países** compartilham uma leitura das tarefas visíveis ao token em todo o workspace IBS, incluindo o CRM. As leituras usam páginas de 100, deduplicação por ID, timeout, tentativas controladas e cache de 60 segundos. A interface atualiza a página aberta a cada 60 segundos e ao voltar para a aba. Em caso de falha, mostra a última leitura com aviso. Nenhuma automação muda fase, cria tarefa ou cobra alguém no ClickUp; o lembrete da proforma aparece como sinal no painel.

## Rodar localmente

Requer Node.js 20.19+ e npm 10+.

```bash
npm ci
npm run dev:api
```

Em outro terminal:

```bash
npm run dev:web
```

Abra `http://localhost:5173`. Em uma instalação nova, copie `apps/api/.env.example` para `apps/api/.env` antes de iniciar a API; o exemplo usa `DATA_SOURCE=mock` e exibe claramente Obras fictícias. Também é possível executar `npm run build && npm run start -w @ibs/api` e abrir `http://localhost:3001`, pois a API serve a interface compilada na mesma origem.

Esta cópia local já tem a conexão real configurada em `apps/api/.env` (arquivo ignorado pelo Git). Para abrir a prévia compilada, use `npm run build && npm run start -w @ibs/api` e acesse `http://localhost:3001`; **não é preciso criar usuário ou senha**. A opção `LOCAL_PREVIEW=true` limita o servidor ao próprio computador. Em outra instalação, configure `DATA_SOURCE=clickup` e `CLICKUP_TOKEN` da conta IBS. Para publicação, deixe `LOCAL_PREVIEW=false` e configure `APP_USER` e `APP_PASSWORD`. Os IDs do link fornecido já estão no exemplo: workspace `90171483177`, espaço `90177668619`. Não coloque o token no frontend nem em `VITE_API_BASE_URL`.

## Organização esperada no ClickUp

- Espaço: **Obras**.
- Uma pasta por Obra. A conta real usa variações como `Obra 272 | Cliente`, `Obra | 20260296 - Cliente` e `OBRA 20260298 - Cliente`.
- Uma lista `Acompanhamento da Obra` com o registro principal e, em algumas Obras, tarefas de apoio.
- Atividades dentro da pasta da Obra, com responsável e prazo quando registrados.

O leitor só exibe pastas cujo nome segue o padrão de Obra. A conexão real foi validada neste workspace. Pastas ainda sem tarefas aparecem no cadastro, após as Obras com atividade. O indicador **Obras com tarefas** conta somente pastas com tarefas visíveis; a lista **Obras** mantém todas as pastas cadastradas. O registro principal é identificado pelo número da Obra e pelo campo `Empresa`; as outras tarefas da mesma lista permanecem visíveis como atividades. Os indicadores de atividades na visão geral contam essas tarefas de apoio dentro das Obras; a página Equipe tem escopo mais amplo.

Campos reconhecidos no registro principal: `Empresa`, `Fase atual`, `Responsável principal`, `Próxima ação`, `Dono da ação`, `Data da próxima ação`, `Data de envio da proforma`, `Retorno da proforma`, `Situação financeira`, `Próximo vencimento` e `Documentos pendentes`. Algumas variações de nome estão mapeadas no normalizador. Na conta IBS, a fase vem normalmente do status da tarefa principal. Campos ausentes permanecem vazios. O painel pode usar a atividade aberta com prazo mais próximo como próxima ação **somente quando esse campo não estiver preenchido**.

As fases exibidas seguem os status encontrados na conta IBS: Cotação inicial → Em cotação → Comparativo enviado → Proforma enviada → Compra autorizada → Emitindo OC e aguardando mercadorias → Preparação da carga e documentações → Aguardando coleta → Embarcado → Concluída. A entrega não marca o financeiro como quitado.

## Página Equipe

O menu lateral permite ver **Todos** ou selecionar uma pessoa pelo ID do usuário ClickUp. Mostra a carteira completa de tarefas atribuídas em qualquer espaço do workspace IBS, com busca, filtros por status e prazo, e carregamento progressivo da lista. Tarefas compartilhadas aparecem para cada responsável. A lista de Obras considera apenas tarefas abertas vinculadas às pastas de Obras do espaço configurado. O bloco de prazos destaca vencidas, as que vencem hoje e as dos próximos sete dias, no fuso de São Paulo.

O ClickUp só retorna tarefas às quais o token tem acesso. Tarefas arquivadas e pessoas sem qualquer tarefa atribuída não entram nessa leitura. A página não consulta outras contas ou workspaces.

## Clientes e países

A quinta página lê os registros das listas **Contatos** e **Negociações** do espaço **CRM**. Consolida empresas pelo campo `Empresa`, reúne grafias equivalentes do mesmo país no campo `País` e mostra ranking geográfico, segmento, quantidade de contatos e negociações, data do último contato (quando preenchida) e Obras vinculadas. Uma Obra só é vinculada quando o seu campo `Empresa` corresponde ao cadastro do CRM. Registros sem empresa não são contados como clientes, e empresas sem país ficam fora do ranking, com contagem separada. O painel reúne clientes e potenciais clientes cadastrados; não presume que uma negociação foi fechada.

O ranking pode filtrar a tabela de empresas. Os botões **Exportar países** e **Exportar clientes** baixam arquivos CSV com cabeçalhos em português, compatíveis com Excel e outras planilhas. A exportação de clientes respeita os filtros de país e busca aplicados na tela.

## Endpoints e verificação

- `GET /api/health`: saúde do serviço; não retorna credenciais.
- `GET /api/dashboard`: carteira, atividades, indicadores e pendências.
- `GET /api/team`: pessoas com tarefas e carteira de tarefas atribuídas em todo o workspace IBS.
- `GET /api/clients`: empresas consolidadas e países do CRM IBS.
- `GET /api/works/:id`: detalhe de uma Obra.

```bash
npm test
npm run build
```

Em `DATA_SOURCE=clickup`, todas as páginas e dados, exceto a rota de saúde, exigem autenticação HTTP Basic fora da prévia local. Com `LOCAL_PREVIEW=true`, o servidor aceita conexões apenas em `127.0.0.1` e dispensa login. Use HTTPS ao publicar. O token ClickUp e a senha ficam apenas no ambiente do servidor. O dashboard não substitui permissões ou validação de dados dentro do ClickUp.

## Publicação no Render

O `render.yaml` cria um único serviço web. No primeiro Blueprint, informe `CLICKUP_TOKEN`, `APP_USER` e `APP_PASSWORD` como segredos. O build compila API e interface; a API serve ambos na mesma origem. O serviço só inicia no modo real se todas as credenciais obrigatórias estiverem presentes. A rota `/api/health` é usada no health check.

Ao publicar, configure os segredos no serviço Render separadamente da cópia local. Confira uma Obra com atividades, proforma, documentos e pagamento antes de usar os indicadores em gestão.
