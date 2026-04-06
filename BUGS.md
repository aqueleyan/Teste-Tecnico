# BUGS.md — Bugs encontrados e corrigidos

---

## B1 — Configuração / Segurança: ValidationPipe ausente

**Localização:** `backend-nest/src/main.ts`, linha 11

**Descrição:**
O `ValidationPipe` do NestJS não estava registrado como pipe global. Sem ele, os decorators de validação do `class-validator` nos DTOs (como `@IsNotEmpty`, `@IsString`, `@IsEmail`, etc.) eram completamente ignorados, permitindo que qualquer payload — inclusive vazio ou com campos inválidos — fosse aceito sem erro. Isso comprometia tanto a integridade dos dados quanto a segurança da API.

**Como reproduzir:**
Enviar um POST para qualquer rota protegida por DTO (ex.: `POST /v1/auth/login` com body vazio `{}`) — a requisição era processada normalmente sem retornar erros de validação.

**Solução:**
Adicionado `app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }))` na função `bootstrap()`. A opção `whitelist: true` remove automaticamente propriedades não declaradas no DTO, e `transform: true` converte os tipos dos campos recebidos para os tipos esperados pelo DTO.

---

## B2 — Autenticação: Rota de login protegida por JWT

**Localização:** `backend-nest/src/auth/aplicacao/controller/Auth.controller.ts`, linha 16

**Descrição:**
O decorator `@UseGuards(JwtAuthGuard)` estava aplicado na rota `POST /v1/auth/login`. Isso exigia um token JWT válido para acessar o endpoint de login — criando um paradoxo onde o usuário precisava de um token para obter um token. A requisição era rejeitada pelo guard antes mesmo de chegar à lógica de autenticação, independentemente das credenciais enviadas.

**Como reproduzir:**
Enviar `POST /v1/auth/login` com as credenciais corretas (`admin@consultaveicular.com` / `admin123`) — a API retornava `401 Unauthorized` sem sequer avaliar o email e senha.

**Solução:**
Remover o `@UseGuards(JwtAuthGuard)` da rota de login. Esse endpoint é o ponto de entrada para usuários não autenticados e deve ser público. As demais rotas protegidas continuam usando o guard normalmente.

---

## B3 — Geral: Endpoint de débitos por placa retorna todos os débitos sem filtrar

**Localização:** `backend-nest/src/debito/aplicacao/service/Debito.service.ts`, linha 33

**Descrição:**
A chamada `this.veiculoRepository.buscarPorPlaca(placa.toUpperCase())` não possuía `await`. Como `buscarPorPlaca` é um método assíncrono, o retorno era um objeto `Promise` — que é sempre truthy. Isso fazia com que a checagem `if (!veiculo)` nunca lançasse 404, e `(veiculo as any).id` resultasse em `undefined`. No repositório, `command.veiculoId` chegava como `undefined`, a cláusula `WHERE` não era adicionada à query e **todos os débitos do banco eram retornados**, independente da placa informada.

**Como reproduzir:**
Enviar `GET /v1/debitos/veiculo/ABC1D234` (ou qualquer placa válida) — a API retornava a lista completa de débitos de todos os veículos ao invés de filtrar apenas os débitos daquela placa.

**Solução:**
Adicionar `await` antes da chamada a `buscarPorPlaca()`, garantindo que a Promise seja resolvida e o objeto `Veiculo` (ou `null`) seja corretamente atribuído à variável. Com isso, o `veiculoId` é passado corretamente ao repositório e a query filtra os débitos pela placa.

---

## B4 — Regra de negócio: Cálculo de juros sobre valor com multa

**Localização:** `backend-nest/src/debito/aplicacao/service/Debito.service.ts`, linha 22

**Descrição:**
No método `calcularTotais`, os juros eram calculados sobre `valorComMulta` (valor original + multa) ao invés do valor original do débito. Isso fazia com que os juros incidissem também sobre a multa, gerando uma cobrança a mais. A documentação do controller indica claramente "valor + multa + juros" — ou seja, multa e juros são parcelas independentes, ambas sobre o valor base.

**Como reproduzir:**
Consultar qualquer débito que possua `percentualMulta` e `percentualJuros` > 0. Exemplo: para um débito de R$1000 com 10% de multa e 5% de juros, a API retornava R$1155 (juros de R$55 sobre R$1100) quando o correto seria R$1150 (juros de R$50 sobre R$1000).

**Solução:**
Alterar o cálculo de `valorJuros` para usar `debito.valor` em vez de `valorComMulta`, e recalcular `valorTotal` como `debito.valor + valorMulta + valorJuros`. Assim ambas as parcelas são calculadas independentemente sobre o valor original.

---

## B5 — HTTP: Status code de criação de veículo incorreto

**Localização:** `backend-nest/src/veiculo/aplicacao/controller/Veiculo.controller.ts`, linha 43

**Descrição:**
O endpoint `POST /v1/veiculos` possuía o decorator `@HttpCode(200)`, forçando o retorno com status **200 OK** ao criar um veículo. O padrão HTTP para criação de recursos é **201 Created**, que inclusive é o comportamento padrão do NestJS para rotas `@Post()`. O próprio decorator `@ApiCreatedResponse` na linha anterior já documentava a resposta como 201, gerando inconsistência entre a documentação Swagger e o comportamento real da API.

**Como reproduzir:**
Enviar `POST /v1/veiculos` com um body válido — a resposta retornava status 200 ao invés de 201.

**Solução:**
Remover o `@HttpCode(200)`, permitindo que o NestJS use o status 201 padrão para `@Post()`. Também removido o import não utilizado de `HttpCode`.

---

## B6 — Filtro: Filtrar débitos por `status` ou `tipo` não tem efeito

**Localização:** `backend-nest/src/debito/infra/repository/Debito.repository.ts`, linhas 19-22

**Descrição:**
No método `listar` do repositório de débitos, o filtro por `tipo` existia mas estava **comentado** — o bloco `if (command.tipo)` estava presente, porém a linha `query.andWhere(...)` dentro dele estava comentada, tornando o filtro inoperante. Já o filtro por `status` simplesmente não existia no código, apesar de o `FiltrarDebitosCommand` aceitar ambos os parâmetros (`tipo` e `status`) via query string.

**Como reproduzir:**
Enviar `GET /v1/debitos/veiculo/ABC1D234?tipo=MULTA` ou `?status=VENCIDO` — a API retornava todos os débitos do veículo sem aplicar nenhum filtro, ignorando completamente os parâmetros.

**Solução:**
Descomentada a linha do `andWhere` para o filtro de `tipo` (a estrutura já estava parcialmente pronta, apenas comentada) e adicionado um novo bloco `if (command.status)` com `query.andWhere('d.status = :status', { status: command.status })` para implementar o filtro por status que estava ausente.

---

## F1 — Frontend: Login com credenciais inválidas recarrega a página sem exibir erro

**Localização:** `frontend/src/lib/api.ts`, linhas 21-25

**Descrição:**
O interceptor de resposta do Axios capturava qualquer erro 401 e executava `window.location.href = '/login'`, recarregando a página. Quando o usuário errava email ou senha na tela de login, o backend retornava 401, o interceptor removia o cookie e redirecionava para `/login` — recarregando a página com os campos zerados. Isso impedia que a exceção chegasse ao `catch` do `handleSubmit` em `login/page.tsx`, onde a mensagem "E-mail ou senha inválidos" seria exibida.

**Como reproduzir:**
Acessar `/login` e submeter credenciais incorretas — a página recarregava com os campos vazios e nenhuma mensagem de erro era mostrada ao usuário.

**Solução:**
Adicionada a condição `window.location.pathname !== '/login'` no interceptor, para que o redirecionamento só ocorra fora da página de login. Na própria página de login, o erro 401 agora propaga normalmente até o `catch`, exibindo a mensagem de feedback ao usuário.

---

## F2 — Frontend: Interfaces com snake_case incompatíveis com o backend NestJS

**Localização:** `frontend/src/lib/api.ts`, interfaces `Veiculo` (linha 34) e `DebitoCalculado` (linha 45)

**Descrição:**
As interfaces TypeScript do frontend usavam convenção snake_case (`valor_total`, `valor_multa`, `valor_juros`, `criado_em`, etc.) enquanto o backend NestJS retorna os campos em camelCase (`valorTotal`, `valorMulta`, `valorJuros`, `criadoEm`, etc.). Isso fazia com que propriedades como `debito.valor_total` fossem `undefined` em tempo de execução, causando um `TypeError: Cannot read properties of undefined (reading 'toLocaleString')` ao acessar a tela de detalhes do veículo.

**Como reproduzir:**
Fazer login e clicar em "Ver detalhes" de qualquer veículo — a página quebrava com erro de `toLocaleString` em `DebitosList.tsx`, pois `debito.valor_total` era `undefined`.

**Solução:**
Corrigidas as interfaces `Veiculo` e `DebitoCalculado` em `api.ts` para usar camelCase, alinhando com o retorno real do backend NestJS. Atualizadas também as referências em `DebitosList.tsx` e `veiculo/[placa]/page.tsx`.

---

## F3 — Frontend: Composição do valor do débito sem contexto claro

**Localização:** `frontend/src/components/DebitosList.tsx`, linhas 64-81

**Descrição:**
Na tela de detalhes do veículo, cada débito exibia o valor total em destaque e, abaixo, os valores de multa e juros com um símbolo "+" na frente — sem exibir o valor base. Isso dava a entender que o valor em destaque era o valor base e que multa e juros seriam somados a ele, quando na verdade o valor em destaque já era o total (valor + multa + juros). A ausência do valor base tornava impossível entender a composição real.

**Como reproduzir:**
Acessar a tela de detalhes de qualquer veículo com débitos que possuam multa ou juros — os valores exibidos eram confusos por não mostrarem o valor base.

**Solução:**
Adicionada a exibição do valor base do débito abaixo do total, deixando explícita a composição: valor base, multa e juros. Os labels foram ajustados para identificar cada parcela.

---

# Funcionalidades implementadas

---

## 2.1 — Filtro avançado de veículos

**Localização:** `backend-nest/src/veiculo/infra/repository/Veiculo.repository.ts`, método `listar()`

**Descrição:**
O endpoint `GET /v1/veiculos` aceitava os query params `proprietario`, `modelo`, `anoMin` e `anoMax` via `FiltrarVeiculosCommand`, mas o repositório desestruturava esses valores e os ignorava completamente — a listagem sempre retornava todos os veículos paginados, sem aplicar nenhum filtro.

**O que foi implementado:**
- Filtro por `proprietario`: busca parcial case-insensitive com `LOWER()` + `LIKE` (ex: `?proprietario=silva` encontra "João da Silva")
- Filtro por `modelo`: busca parcial case-insensitive com `LOWER()` + `LIKE` (ex: `?modelo=civic` encontra "Honda Civic")
- Filtro por `anoMin`: cláusula `ano >= :anoMin` para limite inferior do intervalo
- Filtro por `anoMax`: cláusula `ano <= :anoMax` para limite superior do intervalo
- Todos os filtros são combináveis e opcionais — encadeados via `andWhere` condicional
- Substituído `Promise.all` (que compartilhava um QueryBuilder mutável entre data e count) por `getManyAndCount()`, corrigindo a contagem total para refletir os filtros aplicados
- Adicionado `@Type(() => Number)` nos campos `anoMin` e `anoMax` do DTO `FiltrarVeiculosCommand`, pois query params chegam como string e sem o transformer o `class-validator` rejeitava valores numéricos válidos

**Arquivos modificados:**
- `backend-nest/src/veiculo/infra/repository/Veiculo.repository.ts`
- `backend-nest/src/veiculo/dominio/command/FiltrarVeiculos.command.ts`

---

## 2.2 — Quitar débito

**Localização:** `backend-nest/src/debito/aplicacao/service/Debito.service.ts`, método `quitar()`

**Descrição:**
O endpoint `PATCH /v1/debitos/:id/quitar` já existia no controller mas o método do service apenas lançava `NotImplementedException`.

**O que foi implementado:**
1. Busca o débito pelo `id` via `debitoRepository.buscarPorId()` — retorna **404 Not Found** se inexistente
2. Verifica se o status já é `PAGO` — retorna **409 Conflict** com mensagem `"O Débito já está quitado"` se sim
3. Atualiza o status para `PAGO` via `debitoRepository.atualizar()`

Débitos com status `PENDENTE` ou `VENCIDO` são aceitos para quitação. Reutiliza métodos já existentes no repositório sem criar lógica duplicada.

**Arquivo modificado:**
- `backend-nest/src/debito/aplicacao/service/Debito.service.ts`

---

## 2.3 — Resumo de débitos por placa

**Localização:** `backend-nest/src/debito/aplicacao/service/Debito.service.ts`, método `resumo()`

**Descrição:**
O endpoint `GET /v1/debitos/resumo?placa=XXX` já existia no controller mas o método do service apenas lançava `NotImplementedException`.

**O que foi implementado:**
1. Busca o veículo por placa (normalizada para maiúsculas) — retorna **404 Not Found** se inexistente
2. Busca todos os débitos do veículo via `debitoRepository.buscarPorVeiculoId()`
3. Calcula valores com multa e juros reutilizando o método `calcularTotais()` já existente no service
4. Agrupa o `valorTotal` calculado por tipo de débito no campo `porTipo`
5. Retorna o `ResumoDebitosQuery` completo: `placa`, `proprietario`, `totalDebitos`, `valorTotal` e `porTipo`

Os valores retornados em `valorTotal` e `porTipo` usam os valores calculados (com multa e juros), não o valor bruto — conforme especificado nos requisitos. Para veículos sem débitos, retorna `totalDebitos: 0`, `valorTotal: 0` e `porTipo: {}`.

**Arquivo modificado:**
- `backend-nest/src/debito/aplicacao/service/Debito.service.ts`

---

## 2.4 — Relatório de inadimplência

**Localização:** `backend-nest/src/relatorio/aplicacao/service/Relatorio.service.ts`, método `inadimplencia()`

**Descrição:**
O endpoint `GET /v1/relatorios/inadimplencia` já existia no controller mas o método do service apenas lançava `NotImplementedException`.

**O que foi implementado:**
1. Busca todos os débitos com status `VENCIDO` carregando a relation `veiculo` (evita N+1 queries)
2. Calcula o valor total de cada débito com multa e juros: `valor + (valor × percentualMulta/100) + (valor × percentualJuros/100)`
3. Agrupa os débitos por veículo usando `Map<veiculoId, Item>` — complexidade O(n)
4. Para cada veículo: acumula `totalDebitosVencidos` (contagem) e `valorTotalVencido` (soma dos valores calculados)
5. Ordena a lista por `valorTotalVencido` decrescente
6. Retorna `RelatorioInadimplenciaQuery` com `veiculos[]`, `totalVeiculos` e `valorTotalGeral`

Apenas débitos com status `VENCIDO` são contabilizados. Veículos com débitos mistos (PENDENTE + VENCIDO) aparecem no relatório apenas com a parcela vencida. Se não houver débitos vencidos, retorna lista vazia com totalizadores zerados.

**Arquivo modificado:**
- `backend-nest/src/relatorio/aplicacao/service/Relatorio.service.ts`

---

## 2.5 — Paginação na listagem de veículos (frontend)

**Localização:** `frontend/src/components/Paginacao.tsx` (novo) e `frontend/src/app/page.tsx`

**Descrição:**
A API já retornava `{ data, total, page, limit }` e o componente `page.tsx` possuía os estados `paginaAtual` e `totalRegistros`, mas `paginaAtual` não tinha setter — estava hardcoded em 1 — e não havia componente de paginação. A navegação entre páginas era impossível.

**O que foi implementado:**
1. Criado componente `Paginacao.tsx` com props `paginaAtual`, `totalPaginas` e `onMudar` (callback)
2. Exibe botões **Anterior / Próximo** e números de páginas com tamanho fixo
3. "Anterior" desabilitado na primeira página, "Próximo" desabilitado na última
4. Página ativa destacada em azul (`bg-blue-700`), demais com borda cinza
5. Retorna `null` quando `totalPaginas <= 1` (sem paginação desnecessária)
6. Componente posicionado num `<footer>` sticky no rodapé com `backdrop-blur`, sempre visível
7. Em `page.tsx`: adicionado `setPaginaAtual` ao estado e integrado o componente. O `useEffect` já dependia de `paginaAtual`, então a troca de página re-busca os dados automaticamente

**Arquivos modificados:**
- `frontend/src/components/Paginacao.tsx` (novo)
- `frontend/src/app/page.tsx`

---

## 2.6 — Botão "Quitar" débito (frontend)

**Localização:** `frontend/src/components/DebitosList.tsx` e `frontend/src/app/veiculo/[placa]/page.tsx`

**Descrição:**
Na tela de detalhes do veículo, a lista de débitos não oferecia nenhuma ação. Débitos pendentes ou vencidos não podiam ser quitados pelo frontend.

**O que foi implementado:**
1. Adicionado prop opcional `onQuitar` ao componente `DebitosList` — mantém retrocompatibilidade
2. Botão "Quitar" compacto exibido na coluna de valores de cada débito com status `PENDENTE` ou `VENCIDO`
3. Estado de loading individual por débito (`quitando: number | null`) — apenas o botão clicado mostra "Quitando..."
4. Ao clicar, chama `PATCH /v1/debitos/:id/quitar` e re-busca a lista completa de débitos sem recarregar a página
5. Mensagem de feedback inline (verde para sucesso, vermelho para erro) abaixo do botão
6. Débitos com status `PAGO` não exibem botão
7. Após quitação, os valores totais em aberto recalculam automaticamente (derivados do array de débitos)

**Arquivos modificados:**
- `frontend/src/components/DebitosList.tsx`
- `frontend/src/app/veiculo/[placa]/page.tsx`

---

# Melhorias

---

## M1 — Testes unitários para `calcularTotais` em `DebitoService`

**Localização:** `backend-nest/src/debito/aplicacao/service/Debito.service.spec.ts` (novo)

**Descrição:**
O projeto não possuía nenhuma infraestrutura de testes — sem Jest, sem configuração, sem arquivos `.spec.ts`. O método `calcularTotais` é uma função pura central ao domínio financeiro: calcula `valorMulta`, `valorJuros` e `valorTotal` a partir do valor base e dos percentuais do débito. Por ser usado em praticamente todos os endpoints de débitos (`listarPorPlaca`, `buscarPorId`, `criar`, `resumo`), qualquer regressão nele compromete todo o módulo.

**O que foi implementado:**

1. **Infraestrutura de testes:**
   - Instalados `jest`, `ts-jest` e `@types/jest` como devDependencies
   - Criado `jest.config.ts` com preset `ts-jest` e `moduleNameMapper` espelhando os path aliases do `tsconfig.json`
   - Adicionados scripts `test`, `test:watch` e `test:cov` ao `package.json`
   - Adicionado `"jest"` ao campo `types` do `tsconfig.json` para resolver diagnósticos do editor

2. **13 casos de teste organizados em 6 grupos semânticos:**
   - **Sem acréscimos:** percentuais zerados retornam valorTotal igual ao valor base
   - **Apenas multa:** juros zero, somente multa calculada
   - **Apenas juros:** multa zero, somente juros calculados
   - **Multa e juros:** ambos percentuais positivos, cálculos independentes sobre o valor base
   - **Casos limítrofes:** valor base zero, percentuais fracionários (2.5%, 1.75%), valores elevados (~R$1M) e valor em centavos (R$0,01) — com `toBeCloseTo` para precisão de ponto flutuante
   - **Integridade estrutural:** preservação de todos os campos originais do débito no retorno (`toMatchObject`) e cálculo correto para todos os tipos de débito via `it.each(TipoDebito)`

3. **Abordagem:**
   - Factory `criarDebito()` com `Partial<Debito>` — defaults com `valor: 1000` (aritmética mental trivial) e percentuais em zero (cada teste opta explicitamente no que testa)
   - Service instanciado diretamente (`new DebitoService(null, null)`) sem `TestingModule` — comunica que `calcularTotais` é pura e não depende de infraestrutura

**Arquivos criados/modificados:**
- `backend-nest/jest.config.ts` (novo)
- `backend-nest/src/debito/aplicacao/service/Debito.service.spec.ts` (novo)
- `backend-nest/package.json` (scripts de teste)
- `backend-nest/tsconfig.json` (`types: ["node", "jest"]`)

---

## M2 — Tratamento de erro global no NestJS (exception filter)

**Localização:** `backend-nest/src/compartilhado/` (novo módulo)

**Descrição:**
O projeto não possuía tratamento centralizado de exceções. Cada erro não capturado era tratado pelo handler padrão do NestJS, que retorna respostas com formato inconsistente e sem informações úteis como caminho, método HTTP ou timestamp. Erros de banco de dados (TypeORM) vazavam detalhes internos diretamente na resposta, comprometendo segurança e experiência do consumidor da API.

**O que foi implementado:**

1. **Exception filter global (`TratamentoGlobalExcecoesFilter`):**
   - Decorado com `@Catch()` para interceptar **todas** as exceções da aplicação
   - Trata 4 categorias de exceção com respostas apropriadas:
     - `HttpException` (NestJS): preserva status code e mensagem original, incluindo arrays de validação do `ValidationPipe`
     - `QueryFailedError` (TypeORM): detecta violações de restrição (UNIQUE, FOREIGN KEY, NOT NULL) via regex e retorna **409 Conflict** com mensagem genérica — demais erros de query retornam 500 sem vazar detalhes
     - `EntityNotFoundError` (TypeORM): retorna **404 Not Found**
     - Fallback genérico: retorna **500 Internal Server Error** com mensagem fixa `"Erro interno do servidor"`
   - Logging estruturado: erros 5xx logados com stack trace (`logger.error`), erros 4xx logados como warning (`logger.warn`)
   - Usa `HttpAdapterHost` (não `HttpAdapter` direto) para compatibilidade com qualquer adaptador HTTP

2. **DTO de resposta padronizada (`RespostaErro`):**
   - Campos: `codigoStatus`, `erro`, `mensagem` (string ou array), `caminho`, `metodo`, `timestamp`
   - Decorado com `@ApiProperty` para documentação automática no Swagger

3. **Módulo compartilhado (`CompartilhadoModule`):**
   - Registra o filter globalmente via token `APP_FILTER` — sem necessidade de `app.useGlobalFilters()` no `main.ts`
   - Importado no `AppModule` para ativação automática

**Arquivos criados/modificados:**
- `backend-nest/src/compartilhado/filtros/TratamentoGlobalExcecoes.filter.ts` (novo)
- `backend-nest/src/compartilhado/dominio/query/RespostaErro.query.ts` (novo)
- `backend-nest/src/compartilhado/Compartilhado.module.ts` (novo)
- `backend-nest/src/app.module.ts` (import do `CompartilhadoModule`)

---

## M3 — Validação de placa centralizada no backend-nest

**Localização:** `backend-nest/src/compartilhado/` (novos artefatos)

**Descrição:**
A validação de formato de placa veicular (regex) existia apenas no DTO `CriarVeiculoDto` via `@Matches`, enquanto a normalização para uppercase (`.toUpperCase()`) estava duplicada em 4 pontos distintos: `Debito.service.ts` (linhas 31 e 95) e `Veiculo.repository.ts` (linhas 45 e 55). Route params (`GET /veiculos/:placa`, `GET /debitos/veiculo/:placa`) e query params (`GET /debitos/resumo?placa=`) não possuíam nenhuma validação de formato — qualquer string era aceita e só falhava silenciosamente ao não encontrar o veículo no banco.

**O que foi implementado:**

1. **Constante centralizada (`PlacaVeicular.constante.ts`):**
   - Single source of truth para o regex `/^[A-Za-z]{3}[\d][A-Za-z0-9][\d]{2}$/` e a mensagem de erro
   - Suporta formato antigo (ABC1234) e Mercosul (ABC1D23)

2. **Pipe de validação (`PlacaVeicularPipe`):**
   - `PipeTransform<string, string>` que normaliza para uppercase e valida contra o regex
   - Lança `BadRequestException` com mensagem descritiva se o formato for inválido
   - Aplicado inline nos controllers via `@Param('placa', PlacaVeicularPipe)` e `@Query('placa', PlacaVeicularPipe)` — mesmo padrão de `ParseIntPipe` já usado no projeto

3. **Decorador class-validator (`@EhPlacaVeicular()`):**
   - Registrado via `registerDecorator` para uso em DTOs
   - Substitui o `@Matches(regex)` inline no `CriarVeiculoDto`, acoplado ao `@Transform` para normalização no body

4. **Remoção de duplicação:**
   - Eliminados `.toUpperCase()` de `Debito.service.ts` e `Veiculo.repository.ts` — a normalização agora ocorre uma única vez na camada de entrada (pipe ou transform)

**Arquivos criados:**
- `backend-nest/src/compartilhado/dominio/constantes/PlacaVeicular.constante.ts`
- `backend-nest/src/compartilhado/pipes/PlacaVeicular.pipe.ts`
- `backend-nest/src/compartilhado/dominio/decoradores/EhPlacaVeicular.decorador.ts`

**Arquivos modificados:**
- `backend-nest/src/veiculo/dominio/dto/CriarVeiculo.dto.ts` (`@Matches` → `@Transform` + `@EhPlacaVeicular`)
- `backend-nest/src/veiculo/aplicacao/controller/Veiculo.controller.ts` (pipe no `@Param`)
- `backend-nest/src/debito/aplicacao/controller/Debito.controller.ts` (pipe no `@Param` e `@Query`)
- `backend-nest/src/debito/aplicacao/service/Debito.service.ts` (removido `.toUpperCase()`)
- `backend-nest/src/veiculo/infra/repository/Veiculo.repository.ts` (removido `.toUpperCase()`)

---

## M4 — Feedback visual no frontend quando a API retorna erro

**Localização:** `frontend/src/` (múltiplos arquivos novos e modificados)

**Descrição:**
O frontend tratava erros de forma inconsistente: mensagens genéricas inline em algumas páginas, falhas silenciosas em componentes (`VeiculoCard` engolia erros e exibia "Sem débitos" ao invés de sinalizar falha), e nenhum feedback de sucesso para ações como "Quitar". Erros de infraestrutura (500, rede offline) não tinham nenhum tratamento visual — o usuário simplesmente não era informado.

**O que foi implementado:**

1. **Sistema de toast notifications sem dependências externas:**
   - `ToastContext.tsx`: React Context com Provider, estado de toasts, deduplicação (mesmo tipo + mensagem não gera toast repetido), limite de 5 toasts simultâneos
   - `useToast()`: hook que expõe `mostrarToast(tipo, mensagem)` e `removerToast(id)`
   - 4 variantes visuais: `sucesso` (verde), `erro` (vermelho), `aviso` (amarelo), `info` (azul)

2. **Componente `ToastItem` com UX refinada:**
   - Animação de entrada (slide-in da direita) e saída (slide-out para direita com fade) via CSS transitions
   - Auto-dismiss configurável por tipo (5s sucesso/info, 8s erro/aviso)
   - Hover pausa o timer — permite ler mensagens longas sem que desapareçam
   - Barra de progresso animada no rodapé indicando tempo restante
   - Botão de fechar manual com `aria-label`
   - Ícones SVG inline por variante (check, X, warning, info)

3. **Acessibilidade (ARIA):**
   - Toasts de erro/aviso: `role="alert" aria-live="assertive"` (anúncio imediato)
   - Toasts de sucesso/info: `role="status" aria-live="polite"` (anúncio não intrusivo)
   - `@media (prefers-reduced-motion: reduce)` desativa animações
   - Contraste WCAG AA em todas as variantes

4. **Integração com interceptor Axios (`api.ts`):**
   - Bridge singleton (`toast-global.ts`) conecta Axios (fora do React) ao Context
   - Erros **500**: toast "Erro interno do servidor"
   - Erros **403**: toast "Você não tem permissão para esta ação"
   - **Sem conexão** (network error): toast "Sem conexão com o servidor"
   - Erros 400/404/409/422: NÃO toastados (tratados localmente pelas páginas)
   - 401: mantém comportamento existente (logout + redirect)

5. **Integração nos componentes:**
   - `VeiculoCard.tsx`: substitui falha silenciosa por toast de erro + indicador visual "Erro ao carregar" no card
   - `DebitosList.tsx`: toast de sucesso/erro ao quitar débito (complementa mensagem inline existente)
   - `veiculo/[placa]/page.tsx`: toast de aviso se o refetch falha após quitação bem-sucedida

6. **Arquitetura:**
   - `Providers.tsx` como client boundary no `layout.tsx` (layout permanece server component)
   - `ToastContainer` via `createPortal` em `document.body` (posição `fixed top-4 right-4 z-50`)
   - Guarda `montado` pós-mount evita hydration mismatch com o portal

**Arquivos criados:**
- `frontend/src/lib/toast-global.ts`
- `frontend/src/contexts/ToastContext.tsx`
- `frontend/src/components/Toast/ToastItem.tsx`
- `frontend/src/components/Toast/ToastContainer.tsx`
- `frontend/src/components/Providers.tsx`

**Arquivos modificados:**
- `frontend/src/app/layout.tsx` (wraps children em `<Providers>`)
- `frontend/src/app/globals.css` (keyframes `encolher`, `prefers-reduced-motion`)
- `frontend/src/lib/api.ts` (interceptor com toast global para 500/403/rede)
- `frontend/src/components/VeiculoCard.tsx` (toast + indicador visual de erro)
- `frontend/src/components/DebitosList.tsx` (toast sucesso/erro ao quitar)
- `frontend/src/app/veiculo/[placa]/page.tsx` (toast aviso no refetch pós-quitar)
