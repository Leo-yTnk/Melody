# Melody
Biblioteca musical pessoal e estúdio de áudio local. Versão base: 1.7.0.

## Executar
Não é necessário instalar dependências para usar o aplicativo.
Sirva a raiz do projeto por HTTP, por exemplo: `python3 -m http.server 8080` e abra http://localhost:8080/.
Não abra o HTML diretamente pelo sistema de arquivos.

## Arquitetura
- `index.html`: documento, estrutura da interface e ordem de carregamento.
- `src/styles/`: base, componentes, movimento, superfícies, player e estúdio.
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
