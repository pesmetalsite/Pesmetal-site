# PES Metal — Planilhas e conector MCP

## Instalação

Este módulo foi preparado sobre a revisão oficial `edfb9f49f57e429adcb69cb8404b624c0b46a8da`.
Frontend em `src` e cópia equivalente em `platform/apps/admin/src`; API em `platform/apps/api`.
Instalar as dependências (adicionado ExcelJS 4.4), validar com `npm run build` no frontend e `npm run typecheck` na API. Publicar a API Railway primeiro; depois o projeto Vercel que serve pesmetal.com.br. Não redirecionar DNS e não substituir o banco.
As migrações adicionam três tabelas (spreadsheets, mcp_keys, mcp_audit); não alteram as existentes.
No Railway, confirmar que a versão publicada retorna HTTP 401 sem chave em /mcp; verificar /health e, com sessão administrativa, as rotas /spreadsheets e /mcp-keys antes de atualizar o frontend.

## Conectar Claude

1. Abrir a guia Conexão IA do painel, como administrador.
2. Criar uma chave para Claude e copiá-la no momento da criação. Ela é armazenada no banco como hash.
3. No Claude, adicionar um conector personalizado remoto com o endpoint mostrado no painel (por padrão https://pesmetal-api-production.up.railway.app/mcp).
4. Usar autenticação por chave de API (Bearer ou cabeçalho x-api-key).
5. Verificar a lista de ferramentas e testar primeiro uma consulta, por exemplo listar_planilhas.
6. Revogar a chave pelo painel quando deixar de ser necessária. Nunca publicá-la. O painel registra nome da ferramenta, status e horário das ações.

O MCP usa JSON-RPC 2.0 sobre Streamable HTTP, com initialize, ping, tools/list e tools/call.
79 ferramentas usam os endpoints existentes e as novas rotas de planilhas. A chave só funciona com usuário administrativo ativo e não é aceita como JWT nas outras rotas.
Envios, exclusões, mudanças na automação e conexões pedem o parâmetro de confirmação. Isso complementa, não substitui, as aprovações de ferramentas no Claude.
Não expõe senhas, tokens, chaves de integrações, QR de pareamento, execução de SQL ou shell.
Pareamento físico do WhatsApp, credenciais, conexões externas e anexos de mensagens permanecem no painel. Não inclui o gerenciamento direto de contas Meta Ads, que depende de integração própria.
Não conectar uma chave administrativa a uma IA ou pessoa que não esteja autorizada a acessar os dados comerciais.

## Planilhas

Criação de arquivos com abas, visualização por cards, modelo Controle de serviços com os dez campos da referência, listas de status, formatação de reais, edição, copiar/colar, filtro simples, desfazer/refazer, renomear, duplicar, excluir, importação/exportação XLSX e CSV.
O modelo inicia vazio para não criar registros financeiros fictícios; importe o arquivo original para recuperar os registros.
As alterações são persistidas pelo servidor ao clicar em Salvar, com controle de revisão para evitar sobrescrever mudanças de outra sessão/MCP.
API tem CRUD geral e leitura/edição de intervalos de células. Limites: 5.000 linhas, 100 colunas, 30 abas e aproximadamente 950 KB por planilha.
Fórmulas locais: aritmética, referências A1, SUM/SOMA, AVERAGE/MÉDIA, MIN/MAX e COUNT. Não há compatibilidade integral com Excel (macros, pivôs, referências entre arquivos, gráficos, fórmulas avançadas e todas as regras condicionais não são suportadas). Importação XLSX conserva células, fórmulas, cores, negrito, largura, listas simples e parte dos formatos; CSV representa uma aba.
