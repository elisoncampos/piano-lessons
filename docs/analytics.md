# Medição da Diatônica

O aplicativo carrega o contêiner Web `GTM-PQKPMTFC` em `piano-lessons-delta.vercel.app` após o aceite de estatísticas. Em outro domínio sem `VITE_GTM_ID` ou em prévia estática, o recurso permanece desligado. O ID de medição GA4 pertence à configuração do GTM. Não instale uma segunda tag pelo HTML.

## Contrato de eventos

O GTM inicializa a tag nativa Google Analytics. O aplicativo enfileira comandos `gtag("event", nome, parâmetros)` no `dataLayer` com destino ao fluxo `G-70800WT6LF`. Não crie outro acionador para reenviar esses eventos. Os campos comuns são `page_location`, `page_referrer` e `page_title`. Os caminhos de aulas e músicas são agrupados e não identificam arquivos importados.

| Evento GA4 | Momento | Parâmetros adicionais |
| --- | --- | --- |
| page_view | Entrada ou mudança de tela, sem contar âncoras | — |
| cta_click | Clique de acesso na landing | action = login ou register |
| demo_control | Reprodução ou pausa manual na landing | action = play ou pause |
| sign_up | Cadastro confirmado pelo servidor | method = email |
| login | Login confirmado pelo servidor | method = email |
| song_start | Início de uma execução, sem retomadas de pausa | hands, mode |
| sheet_toggle | Mostrar ou ocultar a partitura no player | action = show ou hide |
| activity_complete | Atividade aceita pelo diário | activity_type = lesson, song, chord, scale ou quiz |
| daily_goal_reached | Cruzamento da meta diária | — |
| level_up | Avanço de nível | — |

## Validação de publicação

- Configure a tag do Google com `send_page_view=false`. Desligue o acompanhamento automático de mudanças no histórico e as interações automáticas de formulários no fluxo Web. Verifique no modo de prévia do GTM que apenas uma tag de evento envia cada visualização.
- Use os campos saneados do aplicativo para localização, referência e título. Não use a URL bruta, texto de formulários, nomes de arquivo, identificadores de usuário ou variáveis da câmera e do MIDI.
- Em um navegador limpo, confirme que recusar impede o carregamento do contêiner. Em Privacidade, aceite e confira a primeira visualização. Retire o aceite e verifique que não são enviados novos eventos de uso.
- Confira no DebugView a sequência da landing ao cadastro e da prática à conclusão. Diferencie clique de cadastro de cadastro concluído. Compare os tipos de atividade no relatório usando a dimensão de evento `activity_type`.
