# ARGUS AI — Governança de agentes de IA

Plataforma para **enviar, revisar e liberar agentes de inteligência artificial** dentro de uma empresa.
Usuários cadastram agentes (nome, modelo de IA, descrição e instruções/prompt); revisores **validam** ou
**vetam** cada envio por meio de um ticket. Agentes validados ficam **liberados para todos**, com as
ressalvas definidas pelo revisor.

> Projeto acadêmico · Engenharia de Software

🌐 **Teste online, sem instalar nada:** https://rodovalho1501.github.io/argus-ai/

📘 **Manual em PDF:** [docs/Manual-ARGUS.pdf](docs/Manual-ARGUS.pdf) — como acessar, usar (com prints de todas as telas) e rodar no seu computador.
Resumo em texto: [COMO_TESTAR.md](COMO_TESTAR.md).

🛠️ **Documento técnico (Word):** [docs/Documento-Tecnico-ARGUS.docx](docs/Documento-Tecnico-ARGUS.docx) — arquitetura, tecnologias, dados, API, segurança e decisões de projeto.

## Funcionalidades

**Usuário**
- Enviar um agente para revisão (com upload das instruções a partir de um arquivo `.md`).
- Acompanhar seus agentes em *Meus agentes*: status (`Em revisão`, `Vetado`, `Liberado`) e a resposta da revisão
  (ticket, justificativa, ressalvas, revisor e data).
- **Editar e reenviar** um agente vetado — um novo ticket é aberto automaticamente.
- Consultar os agentes *Liberados para todos* e suas instruções.
- Consultar o catálogo de *Sites e modelos* permitidos.

**Revisor**
- Fila de **Revisões** pendentes, com contador no menu e indicação de reenvio (mostra a revisão anterior).
- Validar ou vetar com justificativa obrigatória e ressalvas opcionais.
- Ao vetar, decidir se o autor **pode ou não reenviar** o agente (“Sem nova revisão”).
- Histórico de revisões concluídas.
- Cadastrar e remover modelos de IA do catálogo (modelos já usados por agentes não podem ser removidos).

## Regras de negócio

| Regra | Onde |
|---|---|
| Todo envio ou reenvio abre um ticket com uma cópia (snapshot) do agente enviado | `src/services/agents.js` |
| Apenas agentes **vetados** e com reenvio permitido podem ser editados e reenviados | `agents.resubmit` |
| Um revisor **não pode revisar o próprio agente** | `reviews.decide` |
| Um ticket só pode ser decidido uma vez | `reviews.decide` |
| Validar → agente `liberado`; vetar → agente `vetado` | `reviews.decide` |
| Agentes em revisão/vetados só são visíveis ao autor e aos revisores | `agents.getVisible` |
| Somente revisores cadastram/removem modelos e acessam a fila | `requireRole('revisor')` |

## Stack

- **Backend:** Node.js 22.13+ · Express 5 · SQLite nativo (`node:sqlite`) — sem ORM e sem dependências nativas.
- **Frontend:** HTML, CSS e JavaScript (ES Modules) sem etapa de build — SPA com roteamento por hash.
- **Testes:** `node:test` com testes de integração da API (13 cenários).
- **Versão online:** GitHub Pages. As mesmas regras de negócio (`src/services` + `src/api.js`) rodam no navegador com SQLite em WebAssembly ([sql.js](https://sql.js.org)); o build é feito por `npm run build:pages` e publicado automaticamente pelo GitHub Actions a cada push na `main`. Na versão online, os dados ficam salvos no navegador de cada visitante.

## Como rodar

```bash
npm install
npm start            # http://localhost:3000
```

Na primeira execução o banco `data/argus.db` é criado com dados de demonstração.
Na tela inicial, escolha um perfil:

| Perfil | Papel |
|---|---|
| Marya Laura Menezes | Usuário |
| Breno Cardoso Vieira | Usuário |
| Karen Quézia Oliveira | Revisor |
| Felipe Jaber Andrade | Revisor |

Outros comandos:

```bash
npm run dev     # reinicia o servidor ao salvar arquivos
npm test        # roda os testes
npm run reset   # apaga o banco e recria os dados de demonstração
```

Variáveis de ambiente opcionais: `PORT` (padrão `3000`) e `ARGUS_DB` (caminho do banco).

## Estrutura

```
src/
  server.js            # ponto de entrada
  app.js               # montagem do Express, erros e arquivos estáticos
  routes.js            # rotas REST (/api)
  auth.js              # sessão por cookie e controle de papéis
  db.js                # schema SQLite e transações
  seed.js              # dados de demonstração
  validation.js        # validação de entrada
  services/            # regras de negócio (agentes, revisões, catálogo, usuários)
public/
  index.html
  css/styles.css
  js/app.js            # layout, menu e roteamento
  js/api.js            # cliente da API
  js/ui.js             # modais, toasts, badges e utilitários
  js/pages/            # login, agentes, revisões, sites e modelos
test/api.test.js
```

## API

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/users` | Perfis de demonstração |
| POST | `/api/session` | Entrar (`{ userId }`) |
| DELETE | `/api/session` | Sair |
| GET | `/api/me` | Usuário logado |
| GET | `/api/models` | Catálogo de modelos |
| POST | `/api/models` | Cadastrar modelo *(revisor)* |
| DELETE | `/api/models/:id` | Remover modelo *(revisor)* |
| GET | `/api/agents` | Meus agentes (`?scope=released` para os liberados) |
| GET | `/api/agents/:id` | Detalhes e histórico de tickets |
| POST | `/api/agents` | Enviar agente para revisão |
| PUT | `/api/agents/:id` | Editar e reenviar agente vetado |
| GET | `/api/tickets` | Fila de revisão (`?status=decided` para concluídas) *(revisor)* |
| POST | `/api/tickets/:id/decision` | Validar ou vetar (`{ decision, justification, caveats, allowResubmit }`) *(revisor)* |

## Modelo de dados

```
users (id, name, email, role)
sessions (token, user_id, created_at)
models (id, provider, name, url, created_by, created_at)
agents (id, owner_id, name, description, instructions, model_id, status, created_at, updated_at)
tickets (id, agent_id, submitted_by, agent_name, description, instructions, model_id,
         status, justification, caveats, allow_resubmit, reviewer_id, created_at, reviewed_at)
```

> A autenticação usa perfis de demonstração (sem senha), adequada para apresentação acadêmica.
> Para produção, substitua `POST /api/session` por um provedor de identidade (SSO/OAuth).
