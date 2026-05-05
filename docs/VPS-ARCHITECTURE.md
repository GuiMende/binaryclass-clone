# Arquitetura Atual da VPS

Este documento resume como a estrutura atual da VPS funciona hoje para servir de base ao novo produto. O objetivo aqui nao e copiar a interface existente, e sim entender os fluxos, as dependencias e os pontos de extensao para construirmos uma versao melhor.

## Visao Geral

Hoje a plataforma esta dividida em tres blocos principais:

1. `backend-vps`
   API principal em Node.js + Express + MySQL.
2. `binaryclass-clone`
   Novo frontend local que estamos construindo por cima da API real.
3. `planilha-gerenciamento-vps`
   Frontend separado da planilha de gerenciamento, tambem conectado ao mesmo backend.

O backend atual funciona como um hub central. Ele autentica usuarios, resolve o catalogo, verifica acesso aos produtos, entrega cursos, grava progresso e atende a planilha.

## Mapa de Sistemas

### 1. Area de membros

Responsavel por:

- autenticar usuarios
- carregar o catalogo de produtos
- liberar acessos
- carregar cursos e aulas
- registrar progresso
- expor estatisticas

Arquivos principais:

- [backend-vps/src/index.ts](C:/Users/guilh/Downloads/binaryclass-clone/backend-vps/src/index.ts)
- [backend-vps/src/routes/auth.ts](C:/Users/guilh/Downloads/binaryclass-clone/backend-vps/src/routes/auth.ts)
- [backend-vps/src/routes/products.ts](C:/Users/guilh/Downloads/binaryclass-clone/backend-vps/src/routes/products.ts)
- [backend-vps/src/routes/courses.ts](C:/Users/guilh/Downloads/binaryclass-clone/backend-vps/src/routes/courses.ts)
- [backend-vps/src/routes/stats.ts](C:/Users/guilh/Downloads/binaryclass-clone/backend-vps/src/routes/stats.ts)
- [backend-vps/src/routes/webhooks.ts](C:/Users/guilh/Downloads/binaryclass-clone/backend-vps/src/routes/webhooks.ts)

### 2. Admin

Responsavel por:

- login administrativo
- cadastro de produtos
- cadastro de modulos e aulas
- manutencao de usuarios

Arquivos principais:

- [backend-vps/src/routes/admin/auth.ts](C:/Users/guilh/Downloads/binaryclass-clone/backend-vps/src/routes/admin/auth.ts)
- [backend-vps/src/routes/admin/products.ts](C:/Users/guilh/Downloads/binaryclass-clone/backend-vps/src/routes/admin/products.ts)
- [backend-vps/src/routes/admin/courseContent.ts](C:/Users/guilh/Downloads/binaryclass-clone/backend-vps/src/routes/admin/courseContent.ts)
- [backend-vps/src/routes/admin/users.ts](C:/Users/guilh/Downloads/binaryclass-clone/backend-vps/src/routes/admin/users.ts)

### 3. Planilha de gerenciamento

Responsavel por:

- checar se o usuario logado possui o produto da planilha
- salvar configuracoes de risco
- registrar operacoes
- calcular metas diarias

Arquivos principais:

- [backend-vps/src/routes/planilha.ts](C:/Users/guilh/Downloads/binaryclass-clone/backend-vps/src/routes/planilha.ts)
- [planilha-gerenciamento-vps/src/App.tsx](C:/Users/guilh/Downloads/binaryclass-clone/planilha-gerenciamento-vps/src/App.tsx)
- [planilha-gerenciamento-vps/src/contexts/AuthContext.tsx](C:/Users/guilh/Downloads/binaryclass-clone/planilha-gerenciamento-vps/src/contexts/AuthContext.tsx)
- [planilha-gerenciamento-vps/src/contexts/OperationsContext.tsx](C:/Users/guilh/Downloads/binaryclass-clone/planilha-gerenciamento-vps/src/contexts/OperationsContext.tsx)

## Bancos de Dados

O backend usa tres bancos logicos distintos, configurados em [backend-vps/src/config.ts](C:/Users/guilh/Downloads/binaryclass-clone/backend-vps/src/config.ts).

### Banco principal de membros

Arquivo base: [backend-vps/src/db.ts](C:/Users/guilh/Downloads/binaryclass-clone/backend-vps/src/db.ts)

Tabelas principais:

- `users`
  guarda `document`, nome, email, telefone, status, `offer_ids`, `external_signup_completed` e origem UTM
- `lesson_progress`
  guarda o progresso de aulas por `user_id` e `lesson_id`

Responsabilidades:

- persistir usuarios vindos de webhook
- permitir login por documento
- servir como fonte de verdade dos acessos comprados
- armazenar o progresso das aulas

### Banco admin

Arquivo base: [backend-vps/src/adminDb.ts](C:/Users/guilh/Downloads/binaryclass-clone/backend-vps/src/adminDb.ts)

Tabelas principais:

- `admins`
- `admin_products`
- `admin_course_modules`
- `admin_course_lessons`

Responsabilidades:

- manter o catalogo oficial da plataforma
- dizer se um item e curso, mentoria, oferta ou global
- ligar ofertas a produtos atraves de `offer_id`, `linked_offer_ids`, `additional_offer_ids` e `hide_offer_ids`
- guardar a arvore de conteudo dos cursos

### Banco da planilha

Arquivo base: [backend-vps/src/planilhaDb.ts](C:/Users/guilh/Downloads/binaryclass-clone/backend-vps/src/planilhaDb.ts)

Tabelas principais:

- `user_settings`
- `operations`

Responsabilidades:

- armazenar configuracoes de metas e risco
- registrar operacoes do usuario
- gerar os dados usados no dashboard e no historico da planilha

## Como a Autenticacao Funciona

### Login da area de membros

Rotas:

- `POST /api/auth/login`
- `POST /api/auth/login-document`
- `POST /api/auth/login-guest`
- `GET /api/auth/me`

Fluxo:

1. o usuario autentica
2. a API gera um JWT com `userId`, `name`, `email`, `roles`, `products` e `document`
3. o frontend salva o token
4. as proximas rotas protegidas usam esse token via middleware

Observacao importante:

- o login por documento depende da tabela `users`
- a lista real de produtos do usuario e revalidada no banco em varias rotas
- isso significa que o token nao e a fonte final de permissao; o banco continua sendo

### Login do admin

Rota:

- `POST /api/admin/auth/login`

Fluxo:

1. o admin informa email e senha
2. a API valida contra `admins`
3. um JWT administrativo separado e gerado

## Como os Produtos Sao Resolvidos

Arquivo principal: [backend-vps/src/routes/products.ts](C:/Users/guilh/Downloads/binaryclass-clone/backend-vps/src/routes/products.ts)

Essa rota e uma das pecas mais importantes do sistema.

### O que ela faz

- busca o usuario autenticado
- recarrega `offer_ids` do banco
- consulta `admin_products`
- aplica regras de visibilidade
- devolve uma lista final de produtos com `hasAccess` e `accessUrl`

### Conceitos centrais

- `offer_id`
  identificador principal de uma oferta
- `linked_offer_ids`
  ofertas adicionais que tambem liberam um produto
- `additional_offer_ids`
  extensoes da regra de liberacao
- `hide_offer_ids`
  itens que escondem outros itens quando o usuario ja possui determinada oferta
- `is_global`
  item acessivel para todos
- `requires_external_signup`
  produto que exige um cadastro externo antes do uso

### Resultado pratico

A experiencia do catalogo nao e estatica. Ela e montada dinamicamente a partir da combinacao entre:

- produtos cadastrados no admin
- ofertas do usuario
- regras de exibicao e ocultacao

## Como os Cursos Funcionam

Arquivo principal: [backend-vps/src/routes/courses.ts](C:/Users/guilh/Downloads/binaryclass-clone/backend-vps/src/routes/courses.ts)

### Estrutura de conteudo

O modelo atual e:

- produto do tipo curso
- modulos do curso
- aulas do modulo
- materiais da aula

### Fluxo de acesso

1. o frontend chama `GET /api/courses/:courseKey/modules`
2. a API localiza o produto na tabela `admin_products`
3. verifica se o usuario possui acesso com base nas ofertas
4. busca modulos em `admin_course_modules`
5. busca aulas em `admin_course_lessons`
6. monta o payload final

### Progresso

A mesma rota tambem devolve:

- `watchedLessonIds`
- `watched` dentro de cada aula

E a API registra progresso em:

- `POST /api/courses/lessons/:lessonId/watched`

Isso foi o que permitiu integrarmos o dashboard e a pagina do curso no novo frontend local.

## Como as Estatisticas Funcionam

Arquivo principal: [backend-vps/src/routes/stats.ts](C:/Users/guilh/Downloads/binaryclass-clone/backend-vps/src/routes/stats.ts)

Rotas:

- `GET /api/stats`
- `GET /api/stats/online-users`
- `GET /api/stats/user-stats`

### O que cada uma entrega

- estatisticas publicas de alunos
- usuarios online simulados por uma funcao deterministica por faixa de tempo
- progresso individual do usuario autenticado

### Observacao

`/api/stats/user-stats` replica parte da logica de visibilidade dos produtos para calcular percentuais. Isso funciona, mas e um sinal de que a regra de negocio esta bem espalhada e merece consolidacao futura.

## Como o Webhook Alimenta o Sistema

Arquivo principal: [backend-vps/src/routes/webhooks.ts](C:/Users/guilh/Downloads/binaryclass-clone/backend-vps/src/routes/webhooks.ts)

Rota:

- `POST /api/webhooks/ingest`

### Papel do webhook

Ele recebe um payload externo com:

- dados do cliente
- status
- produtos comprados
- `offer_id`
- origem UTM

Depois disso, ele atualiza a tabela `users`.

### Impacto no sistema

Esse fluxo e o elo entre compra e acesso.

Sem o webhook:

- o usuario pode existir sem acesso
- o login por documento nao encontra produtos corretos
- o catalogo nao consegue refletir a compra real

## Como a Planilha se Integra

Arquivos principais:

- [backend-vps/src/routes/planilha.ts](C:/Users/guilh/Downloads/binaryclass-clone/backend-vps/src/routes/planilha.ts)
- [planilha-gerenciamento-vps/src/services/api.ts](C:/Users/guilh/Downloads/binaryclass-clone/planilha-gerenciamento-vps/src/services/api.ts)
- [planilha-gerenciamento-vps/src/contexts/AuthContext.tsx](C:/Users/guilh/Downloads/binaryclass-clone/planilha-gerenciamento-vps/src/contexts/AuthContext.tsx)

### Ponto mais importante

A planilha nao tem um login proprio. Ela reaproveita o token da area de membros.

### Como isso acontece

1. a area de membros salva o JWT em `localStorage`
2. a planilha le esse token
3. a planilha valida `/api/auth/me`
4. a planilha consulta `/api/planilha/access-check`
5. se o usuario tiver acesso, o app libera dashboard, historico e configuracoes

### Vantagem dessa abordagem

- login unificado
- menos duplicacao de autenticacao
- produtos filhos podem nascer conectados ao mesmo ecossistema

### Limite atual

O frontend da planilha ainda parece um produto separado, nao uma extensao natural da area de membros.

## Frontend Atual da Planilha

Arquivos principais:

- [planilha-gerenciamento-vps/src/App.tsx](C:/Users/guilh/Downloads/binaryclass-clone/planilha-gerenciamento-vps/src/App.tsx)
- [planilha-gerenciamento-vps/src/components/Layout.tsx](C:/Users/guilh/Downloads/binaryclass-clone/planilha-gerenciamento-vps/src/components/Layout.tsx)
- [planilha-gerenciamento-vps/src/pages/Dashboard.tsx](C:/Users/guilh/Downloads/binaryclass-clone/planilha-gerenciamento-vps/src/pages/Dashboard.tsx)
- [planilha-gerenciamento-vps/src/pages/History.tsx](C:/Users/guilh/Downloads/binaryclass-clone/planilha-gerenciamento-vps/src/pages/History.tsx)

### O que ele entrega

- dashboard com indicadores e graficos
- formulario para registrar operacoes
- historico virtualizado com filtros e exportacao CSV
- configuracoes de metas

### Como esta estruturado

- React Router para paginas
- contexto de auth para validacao da sessao
- contexto de operacoes para CRUD e metas
- axios com interceptor de token

### O que vale reaproveitar como ideia

- usar o backend como fonte unica de verdade
- separar autenticacao e operacoes em camadas
- manter o conceito de produto filho conectado ao mesmo token

### O que nao vale copiar

- layout visual atual
- excesso de logica nos componentes
- experiencia fragmentada em relacao a area de membros

## Principais Regras de Negocio Identificadas

As regras mais relevantes da VPS hoje sao:

- acesso nao e determinado apenas pelo token; o banco pode sobrescrever a lista de produtos
- produtos podem ser liberados por multiplas ofertas
- produtos podem esconder outros produtos
- cursos sao produtos comuns com um tipo especial e arvore de conteudo propria
- progresso de curso e vinculado ao usuario do banco principal
- a planilha depende do mesmo login da area de membros
- o admin e a fonte de cadastro de produtos e conteudo

## O Que Vale Manter na Nova Plataforma

- backend centralizado
- login unificado
- catalogo dinamico dirigido por banco
- progresso por usuario
- separacao entre membros, admin e planilha

## O Que Vale Melhorar

### 1. Centralizacao de regras

Hoje parte da logica de acesso esta duplicada em:

- `products.ts`
- `stats.ts`
- `planilha.ts`
- `courses.ts`

Idealmente, isso deve virar uma camada unica de autorizacao/catalogo.

### 2. Modelagem de ofertas

`offer_ids` em JSON resolve o problema rapido, mas dificulta:

- consultas relacionais
- auditoria
- relatorios
- manutencao de regras complexas

No futuro, pode valer migrar para tabelas relacionais de acesso por usuario.

### 3. Unificacao de experiencia

A area de membros, cursos e planilha deveriam parecer partes do mesmo produto.

### 4. Separacao frontend

O novo frontend pode manter uma arquitetura mais clara:

- camada de API
- estado de sessao
- estado de catalogo
- estado de cursos
- estado de ferramentas

## Direcao Recomendada para o Novo Frontend

Com base na VPS, a melhor estrategia e:

1. manter o backend atual como fonte de verdade
2. evoluir o frontend local gradualmente
3. tratar planilha, cursos e dashboard como modulos da mesma plataforma
4. melhorar UX, navegacao e identidade visual sem copiar a interface antiga
5. consolidar as integracoes mais importantes primeiro

## Proximos Passos Recomendados

### Curto prazo

- continuar evoluindo `binaryclass-clone` usando a API local
- integrar melhor dashboard, cursos e acessos
- decidir como a planilha entra na navegacao principal

### Medio prazo

- documentar todas as rotas em um arquivo de API
- mapear tabelas e dependencias entre bancos
- identificar regras duplicadas para futura consolidacao no backend

### Proximo passo pratico sugerido

Criar agora um destes itens:

1. um documento de rotas detalhado da API
2. um plano visual da nova plataforma unificada
3. a integracao da planilha dentro do frontend principal que estamos montando
