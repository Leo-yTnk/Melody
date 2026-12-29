'use strict';
const settingSections = {
    general: 'Geral',
    appearance: 'Aparência',
    playback: 'Reprodução',
    library: 'Biblioteca',
    audio: 'Áudio',
    storage: 'Armazenamento',
    access: 'Acessibilidade'
  },
  setIcons = {
    general: 'settings',
    appearance: 'album',
    playback: 'play',
    library: 'library',
    audio: 'studio',
    storage: 'disk',
    access: 'artist'
  };
function settings() {
  let k = S.route.arg,
    p = S.p;
  if (!settingSections[k]) {
    const sections = [
      ['general', 'appearance', 'access'],
      ['playback', 'audio'],
      ['library', 'storage']
    ];
    return head('Ajustes', B('Sobre o Melody', 'about', 'album')) + sections.map(keys =>
      '<div class="group">' + keys.map(key =>
        '<button class="setting" data-act="settingpage" ' + attr('key', key) + '>' +
        '<span class="flex"><span class="setting-glyph" ' + attr('kind', key) + '>' + ic(setIcons[key]) +
        '</span>' + esc(settingSections[key]) + '</span><span class="chev">' + ic('next') + '</span></button>'
      ).join('') + '</div>'
    ).join('');
  }
  let a = '';
  if (k === 'general') a = setting('Idioma da interface', sel('lang', p.lang || 'pt-BR', [['pt-BR', 'Português (Brasil)'], ['en', 'English']])) + setting('Abrir ao iniciar', sel('start', p.start, [['home', 'Início'], ['library', 'Biblioteca'], ['playlist', 'Playlists'], ['space', 'Workspace'], ['last', 'Última página']])) + setting('Barra lateral compacta', togglePref('fold')) + setting('Atalhos do início', B('Personalizar', 'shortcuts'));
  if (k === 'general') a += setting('Preferências do Melody', B('Redefinir configurações', 'resetsettings', '', 'btn'));
  if (k === 'appearance') a = '<div class="themes">' + ['Clara', 'Escura', 'Automática', 'Adaptativa'].map((n, i) => '<button data-act="themechoice" ' + attr('value', n) + ' aria-pressed="' + (p.theme === n) + '"><span class="sample t' + i + '"><i></i><b></b><b></b></span>' + n + '<span class="selmark">' + (p.theme === n ? ic('check') : '') + '</span></button>').join('') + '</div>' + setting('Cor de destaque', '<input type="color" data-pref="accent" value="' + esc(p.accent) + '">') + setting('Densidade', segments('Densidade', 'density', p.density, ['Normal', 'Compacta'])) + setting('Fundo personalizado', B('Escolher imagem', 'bg', 'folder')) + (S.bg ? setting('Imagem de fundo', B('Remover', 'removebg')) : '');
  if (k === 'access' || k === 'appearance') a += prefSlider('Tamanho do texto', 'size', p.size, 14, 22, 1, ' px') + setting('Reduzir movimento', togglePref('reduce')) + setting('Aumentar contraste', togglePref('contrast'));
  if (k === 'access') a += setting('Atalhos de teclado', B('Ver atalhos', 'keyboard'));
  if (k === 'playback') a = setting('Reprodução contínua', togglePref('continuous')) + setting('Retomar posição ao abrir', togglePref('resume')) + setting('Repetição', segments('Repetição', 'repeat', p.repeat || 'Desativada', ['Desativada', 'Faixa', 'Fila'])) + setting('Velocidade', sel('rate', p.rate, [.5, .75, 1, 1.25, 1.5, 2]));
  if (k === 'library') a = setting('Ignorar duplicatas', togglePref('dedup')) + setting('Arquivos e pastas', B('Importar', 'go', 'import', 'btn', 'data-key="import"')) + setting('Organização e metadados', B('Abrir biblioteca', 'go', 'library', 'btn', 'data-key="library"'));
  if (k === 'audio') a = processingControl() + setting('Normalizar volume', togglePref('normalize', 'Normalizar volume')) + setting('Equalização e presets', B('Abrir estúdio', 'go', 'studio', 'btn', 'data-key="studio"')) + setting('Analisador', B('Visualizar', 'go', 'vis', 'btn', 'data-key="vis"'));
  if (k === 'storage') a = setting('Arquivos de áudio', S.tracks.length) + setting('Tamanho dos arquivos', money(S.tracks.reduce((s, t) => s + t.size, 0))) + setting('Uso e quota do navegador', '<small id="quota">Consultando…</small>') + setting('Proteção contra remoção', B('Solicitar persistência', 'persist')) + setting('Backup com arquivos musicais', B('Exportar completo', 'backupfull', 'save')) + setting('Último backup completo gerado', '<small id="lastbackup">Consultando…</small>') + setting('Backup sem arquivos musicais', B('Exportar metadados', 'backupmeta', 'save')) + setting('Backup do Melody', B('Restaurar', 'restore', 'import')) + setting('Verificação local', B('Testar navegador', 'selftest', 'check')) + setting('Catálogo em JSON', B('Exportar', 'catalog')) + setting('Histórico de escuta', B('Limpar histórico', 'clearhistory'));
  return head(settingSections[k]) + '<div class="group">' + a + '</div>' + (k === 'storage' ? '<p class="help">O navegador pode remover dados locais. O backup completo inclui o áudio, capas, letras, loops, versões, playlists e configurações. O backup de metadados requer que os áudios correspondentes já estejam na biblioteca.</p>' : '');
}
function showBackupDate(output, date) {
  if (output) output.textContent = date ? new Date(date).toLocaleString(S.p.lang === 'en' ? 'en' : 'pt-BR') : 'Nenhum nesta biblioteca';
}
