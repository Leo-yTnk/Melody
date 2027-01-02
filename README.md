# Melody
Biblioteca musical pessoal e estúdio de áudio local. Versão 2.2.0.

## Executar
Não é necessário instalar dependências para usar o aplicativo.
Sirva a raiz do projeto por HTTP, por exemplo: `python3 -m http.server 8080` e abra http://localhost:8080/.
Para a versão de arquivo único, execute `python3 scripts/export-static.py`. O arquivo resultante pode ser aberto diretamente, com armazenamento conforme as permissões do navegador.

## Arquitetura
- `index.html`: documento, estrutura da interface e ordem de carregamento.
- `src/styles/`: base, componentes, movimento, superfícies, player, estúdio e design 2.0.
- `src/js/core/`: utilitários, IndexedDB, estado, ações, tradução, inicialização e diagnóstico.
- `src/js/audio/`: mídia, transporte, efeitos, reprodução, sessão, análise, transposição, EQ e masterização.
- `src/js/library/`: importação, metadados e prática.
- `src/js/ui/`: navegação, páginas, renderização e gestos.
- `src/js/main.js`: entrada e tratamento de falha de inicialização.

A aplicação usa JavaScript nativo, scripts clássicos deferidos e ordem explícita de dependências para preservar o estado compartilhado do original nesta migração. As folhas CSS preservam a ordem de cascata. Os arquivos são servidos diretamente, sem etapa de build. A API interna ainda não é isolada por ES modules.

## Dados e privacidade
O site não recebe músicas, capas, letras ou dados do usuário. Esses dados são armazenados no navegador em IndexedDB e localStorage; o motor de áudio opera localmente. O navegador isola dados por origem: arquivos da versão HTML anterior não aparecem automaticamente neste endereço. Exporte um backup completo na versão anterior e restaure-o no site (Ajustes > Armazenamento). Mantenha backups periódicos; o navegador pode remover dados locais.

## GitHub Pages
Em Settings > Pages, selecione Deploy from a branch, main, / (root), depois Save. O aplicativo utiliza caminhos relativos e funciona sob /Melody/. O arquivo .nojekyll impede processamento Jekyll.

## Verificação
`node scripts/check.mjs` verifica referências locais, sintaxe dos scripts e a política de conteúdo. A reprodução em segundo plano depende do navegador e do sistema operacional; teste no dispositivo de uso.

Também execute `node scripts/check-load.cjs` para verificar ordem de carregamento e dependências globais com DOM simulado. Este teste não substitui a execução em um navegador real.


## Design 2.0
Superfícies opacas, paleta terracota e neutros, página inicial editorial, atalhos compactos, resumo de coleção, biblioteca agrupada, controles de reprodução e estúdio consistentes. O motor de áudio e a estrutura de dados permanecem os mesmos.

## Design 2.1
Navegação em quatro áreas, página inicial sem painéis de indicadores, biblioteca por tarefa, ferramentas em lista, player ancorado na capa e transições compartilhadas de capa, título, controles e seleção de navegação. A versão estática mantém o mesmo código e não depende de conexão.

## Design 2.2
Destaque editorial e atalhos em cartões opacos, ferramentas de criação coloridas por função e listas agrupadas. Álbuns e faixas continuam com capas livres de painéis individuais. Transições de navegação usam somente uma seleção ou uma capa compartilhada, com transform/opacity; recálculos de geometria foram retirados das renderizações comuns, da animação da barra lateral e das entradas em cascata. Reordenação anima apenas linhas visíveis, e gestos preservam retorno elástico.
