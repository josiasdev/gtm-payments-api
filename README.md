# GTM Payments API

## Nome, descricao e objetivo

A **gtm-payments-api** é uma API REST para criação, consulta e conciliação de transações de pagamento integrada ao ambiente sandbox da Juntos Se Faz. O objetivo do projeto e expor um fluxo de pagamentos consistente, com validacao de dados, persistencia em banco relacional, integracao com gateway externo por adapter, controle de estados da transação e processamento idempotente de webhooks.

## Tecnologias utilizadas e arquitetura adotada

### Tecnologias

- Node.js 20+
- NestJS 12
- TypeScript
- Prisma ORM
- PostgreSQL 16
- Jest e Supertest
- Swagger/OpenAPI (`@nestjs/swagger`)
- Docker e Docker Compose

### Arquitetura

A aplicacao segue organizacao modular do NestJS, com separacao por responsabilidades:

- **Camada HTTP (Controllers/DTOs)**: recebe requisições, valida payloads com `ValidationPipe` e `class-validator`, e expõe contratos Swagger.
- **Camada de aplicacao (Services)**: concentra regras de negócio, orquestracao de fluxo, mapeamento de status do gateway e decisão de sincronização.
- **Camada de persistencia (Repository/Prisma)**: `PaymentsRepository` encapsula acesso ao Prisma/PostgreSQL, mantendo consultas e atualizações de pagamento isoladas da regra de negócio.
- **Integracao externa (Adapter de Gateway)**: `GatewayModule` fornece `JuntosSeFazGatewayService`, adapter HTTP baseado em `@nestjs/axios` que centraliza autenticação, timeout, chamadas ao sandbox e tradução de erros de upstream.
- **Maquina de estados**: `payment-state-machine.ts` define estados finais (`PAID`, `FAILED`, `CANCELED`, `EXPIRED`) e regra de cancelamento (`canCancelPayment`), evitando transições invalidas.
- **Modulos principais**:
  - `AuthModule`: emissao de JWT de demonstração.
  - `PaymentsModule`: criacao, listagem, consulta, saldo e cancelamento de pagamentos.
  - `WebhooksModule`: recebimento e processamento idempotente de eventos do gateway.
  - `PrismaModule`: acesso ao banco.
- **Componentes globais**: `JwtAuthGuard` aplicado globalmente (rotas publicas usam `@Public()`), `GlobalExceptionFilter` para resposta de erro padronizada e `LoggingInterceptor` para log de requisicoes HTTP.

## Execução com Docker Compose

### Pré-requisitos

- Docker
- Docker Compose

### Passo a passo

1. Clone o repositorio e acesse a raiz do projeto.
2. Opcionalmente, crie um arquivo `.env` na raiz para sobrescrever valores padrao do `docker-compose.yml` (especialmente segredos e credenciais do gateway).
3. Suba a aplicacao e o banco:

```bash
docker compose up --build
```

4. Aguarde a inicializacao:
   - `postgres`: sobe com healthcheck.
   - `api`: executa `prisma migrate deploy` e inicia em modo producao.
5. Acesse:
   - API: `http://localhost:3000`
   - Swagger UI: `http://localhost:3000/docs`
6. Para encerrar:

```bash
docker compose down
```

Para remover tambem o volume do PostgreSQL:

```bash
docker compose down -v
```

## Execucao local sem Docker

### Pre-requisitos

- Node.js 20.19+ ou 22.12+
- npm
- PostgreSQL acessivel localmente

### Passo a passo

1. Instale as dependencias:

```bash
npm install
```

2. Configure as variaveis de ambiente:

```bash
cp .env.example .env
```

Edite `.env` com valores validos para seu ambiente local. Nao versione segredos.

3. Gere o client Prisma e aplique migracoes:

```bash
npx prisma generate
npx prisma migrate deploy
```

4. Inicie a aplicacao:

```bash
# desenvolvimento
npm run start:dev

# producao
npm run build
npm run start:prod
```

## Variaveis de ambiente

Tabela baseada em `.env.example`. Valores reais de segredo/credencial devem ser fornecidos por ambiente seguro e nao devem ser expostos em documentacao ou commits.

| Variavel | Obrigatoria | Descricao | Exemplo/valor de referencia |
|---|---|---|---|
| `NODE_ENV` | Nao | Ambiente de execucao da aplicacao. | `development` |
| `PORT` | Nao | Porta HTTP da API. | `3000` |
| `DATABASE_URL` | Sim | URL de conexao PostgreSQL usada pelo Prisma. | `postgresql://<user>:<password>@<host>:5432/<db>?schema=public` |
| `JWT_SECRET` | Sim | Segredo para assinar e validar JWT. | definir valor forte no ambiente |
| `JWT_EXPIRES_IN_SECONDS` | Nao | Tempo de expiracao do JWT em segundos (a aplicacao tambem aceita `JWT_EXPIRES_IN` como fallback). | `3600` |
| `JUNTOS_SE_FAZ_BASE_URL` | Sim | URL base do sandbox Juntos Se Faz. | `https://sandbox.juntosefaz.com.br/api` |
| `JUNTOS_SE_FAZ_API_KEY` | Sim | Credencial de API do gateway sandbox. | definir no ambiente |
| `JUNTOS_SE_FAZ_WEBHOOK_SECRET` | Sim | Segredo compartilhado para validar webhooks. | definir no ambiente |
| `JUNTOS_SE_FAZ_TIMEOUT_MS` | Nao | Timeout das chamadas HTTP ao gateway, em milissegundos. | `10000` |
| `JUNTOS_SE_FAZ_MOCK_ENABLED` | Nao | Habilita mock local do gateway para testes sem acesso ao sandbox (`true`/`false`). Nao substitui a integracao real. | `false` |
| `AUTH_DEMO_CLIENT_ID` | Nao | Client ID aceito pelo endpoint de token de demonstracao. | `demo-client` |
| `AUTH_DEMO_API_KEY` | Nao | API key aceita pelo endpoint de token de demonstracao. | `demo-api-key` |

Observacao: a validacao de boot exige `DATABASE_URL`, `JWT_SECRET`, `JUNTOS_SE_FAZ_BASE_URL`, `JUNTOS_SE_FAZ_API_KEY` e `JUNTOS_SE_FAZ_WEBHOOK_SECRET`. As credenciais de demonstracao possuem valores padrao locais (`demo-client` / `demo-api-key`) e devem ser sobrescritas por ambiente quando necessario. Para testes locais sem acesso ao sandbox, e possivel habilitar `JUNTOS_SE_FAZ_MOCK_ENABLED=true` (modo opcional, apenas para desenvolvimento/teste).

## Integracao escolhida: Juntos Se Faz Sandbox

A integracao implementada utiliza o sandbox da Juntos Se Faz por meio do adapter `JuntosSeFazGatewayService`. O servico envia `Authorization: Bearer <JUNTOS_SE_FAZ_API_KEY>`, aplica timeout configuravel e converte falhas de comunicacao/upstream em erros HTTP adequados.

### Fluxo de criacao de pagamento

1. Cliente autenticado chama `POST /payments` com `CreatePaymentDto`.
2. O campo `idempotencyKey` (body) e verificado no repositorio:
   - se ja existir pagamento com a mesma chave, a API retorna o registro existente;
   - em corrida de concorrencia, violacao unica (`P2002`) e tratada com nova leitura e retorno do registro existente.
3. A API chama o gateway `POST /payments` com valor em BRL (`amountCents / 100`), `currency=BRL`, `reference`, `method` e, opcionalmente, `status` quando `simulateStatus` e informado.
4. O status retornado pelo gateway e mapeado para o enum interno `PaymentStatus`.
5. O pagamento e persistido com `externalId`, `pixCopyPaste` (quando houver), `gatewayResponse` e status mapeado.

### Simulacao de status

No ambiente sandbox, o campo opcional `simulateStatus` no `POST /payments` permite solicitar status simulado ao gateway (`pending`, `approved`, `declined`, `failed`). O status final armazenado depende do mapeamento aplicado pelo servico.

### Consulta de pagamento e saldo

- `GET /payments/:id`: retorna pagamento por ID. Se o pagamento nao estiver em estado final e possuir `externalId`, a API consulta `GET /payments/:id` no gateway (com `reference`) para sincronizar status e `pixCopyPaste`.
- `GET /payments`: lista pagamentos com paginacao e filtros (`status`, `paymentMethod`, `orderReference`).
- `GET /payments/balance`: consulta saldo no gateway (`GET /balance`).

### Cancelamento/estorno

- `POST /payments/:id/cancel`: permitido apenas quando `canCancelPayment` retorna verdadeiro (estados nao finais: `PENDING`, `PROCESSING`).
- A API solicita refund no gateway (`POST /refunds`) e, em caso de sucesso, atualiza o pagamento local para `CANCELED`.
- Tentativa de cancelar pagamento em estado final retorna erro de regra de negocio (`422 Unprocessable Entity`).

### Webhook idempotente

- Endpoint: `POST /webhooks/juntos-se-faz` (publico).
- Autenticacao do webhook: header `x-webhook-secret` deve corresponder a `JUNTOS_SE_FAZ_WEBHOOK_SECRET`.
- Idempotencia: `eventId` e unico na tabela `webhook_events`. Se o evento ja foi processado, a API retorna `received: true, duplicated: true`.
- Processamento transacional:
  - registra evento;
  - busca pagamento por `externalId`;
  - ignora com `received: true, ignored: true` quando pagamento nao existe, estado ja e final ou status nao e mapeavel;
  - atualiza status do pagamento quando aplicavel; para `PAID`, preenche `paidAt` se ainda nao existir.
- Concorrencia: violacao unica (`P2002`) e tratada como duplicidade idempotente.

## Swagger UI e guia rapido de autenticacao

- Swagger UI: `http://localhost:3000/docs`
- Health check: `GET /health` (publico, verifica API/banco/gateway)
- Esquema de seguranca: Bearer JWT (`JWT-auth`).

### Obter token JWT

Endpoint:

```http
POST /auth/token
Content-Type: application/json
```

Body de exemplo:

```json
{
  "clientId": "demo-client",
  "apiKey": "demo-api-key"
}
```

Resposta de exemplo:

```json
{
  "access_token": "<jwt>",
  "token_type": "Bearer",
  "expires_in": 3600
}
```

No Swagger, clique em **Authorize**, informe o valor de `access_token` no campo Bearer e execute os endpoints protegidos de `Payments`.

## Testes

### Testes unitarios

```bash
npm test
```

### Testes E2E

```bash
npm run test:e2e
```

### Cobertura (opcional)

```bash
npm run test:cov
```

## Utilizacao de Inteligencia Artificial

Ferramentas utilizadas e etapas em que foram empregadas:

- **OpenCode**: agente de codificacao usado durante o desenvolvimento para inspecao do repositorio, planejamento por tarefas, geracao/ajuste de codigo, execucao de comandos de validacao e organizacao de commits/PRs.
- **Gemini**: modelo usado como apoio de revisao textual/tecnica e refinamento de documentacao, com validacao final humana antes da incorporacao.

Funcionalidades ou trechos especificos desenvolvidos com auxilio de IA e finalidade do uso:

- **Estrutura inicial de DTOs e documentacao Swagger/OpenAPI**: apoio na definicao de contratos de entrada/saida e anotacoes (`@Api*`) para tornar os endpoints testaveis no Swagger.
- **Adapter HTTP da integracao Juntos Se Faz**: apoio na estruturacao do `JuntosSeFazGatewayService` (chamadas, timeout, headers e mapeamento de erros de upstream) para isolar a integracao externa.
- **Maquina de estados e regras de idempotencia**: apoio na organizacao das transicoes de `PaymentStatus`, bloqueio de cancelamento em estado final e tratamento idempotente por `idempotencyKey`/`eventId`.
- **Testes unitarios e E2E**: apoio na criacao/ajuste de cenarios de sucesso, erro e regressao (auth, payments, webhooks e fluxo E2E), com execucao local para confirmacao.
- **Documentacao (`README.md`) e checklist de entrega**: apoio na consolidacao das instrucoes de execucao, variaveis de ambiente e evidencias de validacao.

Como o codigo foi revisado, validado e testado:

- Revisao manual das alteracoes geradas, com conferencia contra codigo-fonte (`controllers`, `services`, `DTOs`, `schema`, `docker-compose`, `.env.example`).
- Validacao automatizada com `npm run build`, `npm test` e `npm run test:e2e`.
- Validacao operacional com `docker compose up --build`, verificacao de `GET /health`, `GET /docs` e fluxo de autenticacao/listagem, seguida de `docker compose down`.
- Conferencia de seguranca: `.env` nao versionado, sem exposicao de segredos reais no codigo/documentacao, e webhook protegido por `x-webhook-secret`.
