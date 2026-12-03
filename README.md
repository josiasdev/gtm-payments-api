# GTM Payments API

API REST para criação, consulta e conciliação de transações de pagamento, integrada ao sandbox Juntos Se Faz.

## Tecnologias

- Node.js
- NestJS
- TypeScript
- Prisma
- PostgreSQL
- Jest e Supertest

## Configuração

### Pré-requisitos

- Node.js 20.19+ ou 22.12+
- npm
- PostgreSQL

### Instalação

```bash
npm install
```

### Variáveis de ambiente

A aplicação valida as variáveis obrigatórias no boot. Configure-as antes de iniciar:

| Variável | Descrição |
|---|---|
| `DATABASE_URL` | URL de conexão com o PostgreSQL |
| `JWT_SECRET` | Segredo usado para assinar e validar tokens JWT |
| `JUNTOS_SE_FAZ_BASE_URL` | URL base da integração Juntos Se Faz |
| `JUNTOS_SE_FAZ_API_KEY` | Chave de API da integração Juntos Se Faz |
| `JUNTOS_SE_FAZ_WEBHOOK_SECRET` | Segredo para validação de webhooks Juntos Se Faz |

Variáveis opcionais:

| Variável | Descrição | Padrão |
|---|---|---|
| `PORT` | Porta HTTP da API | `3000` |
| `AUTH_DEMO_CLIENT_ID` | Client ID aceito pelo endpoint de token de demonstração | `demo-client` |
| `AUTH_DEMO_API_KEY` | API key aceita pelo endpoint de token de demonstração | `demo-api-key` |
| `JWT_EXPIRES_IN_SECONDS` | Tempo de expiração do JWT em segundos | `3600` |

## Execução

```bash
# desenvolvimento
npm run start:dev

# produção
npm run build
npm run start:prod
```

Por padrão, a API roda em `http://localhost:3000` e a documentação Swagger em `http://localhost:3000/docs`.

## Autenticação

As rotas são protegidas por JWT por padrão. Rotas públicas precisam ser marcadas com `@Public()`.

Para obter um token de demonstração no Swagger UI, use o endpoint:

```http
POST /auth/token
Content-Type: application/json

{
  "clientId": "demo-client",
  "apiKey": "demo-api-key"
}
```

Resposta:

```json
{
  "access_token": "<jwt>",
  "token_type": "Bearer",
  "expires_in": 3600
}
```

No Swagger, use o valor de `access_token` no botão Authorize com o esquema Bearer.

## Observabilidade

- Erros HTTP passam pelo filtro global e retornam `statusCode`, `message`, `error`, `timestamp` e `path`, sem stack trace.
- Requisições HTTP são registradas pelo interceptor de logging com método, rota, status code e duração em milissegundos.

## Testes

```bash
# testes unitários
npm run test

# testes e2e
npm run test:e2e

# cobertura
npm run test:cov
```

## Scripts úteis

```bash
# lint
npm run lint

# format
npm run format
```
