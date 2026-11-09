# IBS Comex · Central Operacional

Painel interno de leitura do ClickUp para acompanhar Obras desde a cotação até a entrega e a quitação. O projeto é independente da mondigital e da Emagridez: frontend React/Vite, API Node/TypeScript e configuração exclusiva do workspace e espaço IBS.

## Estrutura

```text
apps/api/src/   Leitor ClickUp, normalização, indicadores, cache e rotas
apps/web/src/   Interface, filtros, detalhe da Obra e atualização automática
render.yaml     Um serviço Render para API e interface na mesma origem
```

O backend faz **somente GET** no ClickUp. Consulta as pastas do espaço configurado e as tarefas desse espaço, com páginas de 100, deduplicação por ID, timeout e tentativas controladas. A interface consulta `/api/dashboard` a cada 60 segundos e ao voltar para a aba. A API mantém cache por 60 segundos e mostra a última leitura com aviso caso a atualização falhe. Nenhuma automação muda fase, cria tarefa ou cobra alguém no ClickUp; o lembrete da proforma aparece como sinal no painel.

## Rodar localmente

Requer Node.js 20.19+ e npm 10+.

```bash
npm ci
cp apps/api/.env.example apps/api/.env
npm run dev:api
```

Em outro terminal:

```bash
npm run dev:web
```

Abra `http://localhost:5173`. O modo inicial é `DATA_SOURCE=mock` e exibe claramente Obras fictícias. Também é possível executar `npm run build && npm run start -w @ibs/api` e abrir `http://localhost:3001`, pois a API serve a interface compilada na mesma origem.

Para conectar a conta real, edite `apps/api/.env`: `DATA_SOURCE=clickup`, insira `CLICKUP_TOKEN` **da conta IBS** e defina `APP_USER` e `APP_PASSWORD` para proteger a central. Os IDs do link fornecido já estão no exemplo: workspace `90171483177`, espaço `90177668619`. Não coloque o token no frontend nem em `VITE_API_BASE_URL`.

## Organização esperada no ClickUp

- Espaço: **Obras**.
- Uma pasta por Obra com nome `Obra 272 | Cliente`.
- Uma lista `Acompanhamento da Obra` com o registro principal e os campos abaixo.
- Atividades em listas dentro da pasta da Obra, com responsável e prazo.

O leitor só exibe pastas cujo nome segue o padrão de Obra. Se a estrutura real da conta estiver diferente, adapte `apps/api/src/normalize.ts` antes de ativar o modo real. A conta IBS ainda precisa ser validada com um token autorizado; o conector ClickUp disponível nesta sessão não abriu esse workspace.

Campos reconhecidos no registro principal: `Fase atual`, `Responsável principal`, `Próxima ação`, `Dono da ação`, `Prazo da próxima ação`, `Data de envio da proforma`, `Situação do retorno da proforma`, `Situação financeira`, `Próximo vencimento` e `Documentos pendentes`. Algumas variações de nome estão mapeadas no normalizador. Campos ausentes permanecem vazios. O painel pode usar a atividade aberta com prazo mais próximo como próxima ação **somente quando esse campo não estiver preenchido**.

As fases exibidas seguem a proposta IBS: Cotação inicial → Em cotação → Proforma enviada → Compra autorizada → Emitindo OC e aguardando mercadorias → Preparação da carga e documentações → Aguardando coleta → Embarcado → Entregue no destino. A entrega não marca o financeiro como quitado.

## Endpoints e verificação

- `GET /api/health`: saúde do serviço; não retorna credenciais.
- `GET /api/dashboard`: carteira, atividades, indicadores e pendências.
- `GET /api/works/:id`: detalhe de uma Obra.

```bash
npm test
npm run build
```

Em `DATA_SOURCE=clickup`, todas as páginas e dados, exceto a rota de saúde, exigem autenticação HTTP Basic. Use HTTPS ao publicar. O token ClickUp e a senha ficam apenas no ambiente do servidor. O dashboard não substitui permissões ou validação de dados dentro do ClickUp.

## Publicação no Render

O `render.yaml` cria um único serviço web. No primeiro Blueprint, informe `CLICKUP_TOKEN`, `APP_USER` e `APP_PASSWORD` como segredos. O build compila API e interface; a API serve ambos na mesma origem. O serviço só inicia no modo real se todas as credenciais obrigatórias estiverem presentes. A rota `/api/health` é usada no health check.

Se o espaço IBS ainda não segue a organização por Obra, mantenha o projeto em modo mock até concluir e conferir uma Obra-modelo. Valide uma Obra com atividades, proforma, documentos e pagamento antes de usar os indicadores em gestão.
