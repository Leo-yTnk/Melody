'use strict';

init().catch(e => {
  shell();
  $('#page').innerHTML = head('Melody') + empty('Não foi possível iniciar o Melody', 'O navegador não conseguiu carregar a biblioteca. ' + e.message, 'disk');
});

