# Prumo Feedback — guia para o Claude

App para líderes e RH prepararem, praticarem e conduzirem conversas de desenvolvimento (roteiros com IA, simulador por voz,
devolutivas, 1:1, PDI e mentor). Faz parte da família Prumo, mas é outro projeto: o app Prumo principal está em
`mateusdesleal-ops/prumo-app`.

**Leia o `LEIA-ME.md`**: endereços, publicação, pastas e configuração.

- Código em `src/`; `python3 src/build_web.py` gera `web/index.html` (o publicado). Push na `main` publica pelo GitHub Pages.
- Supabase: projeto `prumo-lider` (não é o mesmo do app Prumo). Funções `ai` (Gemini, Groq de reserva) e `live-token`.
- No plano gratuito do Gemini, use só casos fictícios nos testes.

## Decisões e recursos recentes

- Nome sempre "Prumo Feedback" (existe o Prumo Vida em Ordem). Nada de "IA" nos botões e textos do app.
- Espaço do liderado: tabela `lid_share` (RLS por e-mail confirmado; "Confirm email" ligado no Supabase). PDI, 1:1 e
  reconhecimentos são compartilhados automaticamente; o resumo de feedback só quando o líder envia.
- Gestor acima vê a equipe de baixo em "Liderados" e "Minha área"; registros feitos pelo supervisor.
- Treinar conversa: cada simulação sorteia reação, argumentos, contexto pessoal e ponto de virada (`VAR_RH`/`VAR_LID`
  em `src/app.sim.js`). No cenário personalizado e nos perfis criados pelo usuário, o que ele definiu tem prioridade;
  o sorteio só varia intensidade, contexto pessoal e um argumento extra.
- Planos e preços escondidos durante o acesso de teste (`ACESSO_LIVRE=true`).

## Sobre o Mateus e o jeito de trabalhar

- O dono é o Mateus. Fale sempre em português do Brasil, com respostas curtas e diretas. Ele não programa: entregue
  pronto, testado e publicado, e diga em uma linha o que mudou e onde ver.
- Teste antes de entregar: sirva a pasta com `python3 -m http.server` e use Playwright headless (largura de celular e
  computador, olhe as capturas, confira erros no console). Não use o Chrome do Mateus para conferir.
- **Nunca peça para o Mateus mandar senha, chave ou segredo no chat.** Ele mesmo cadastra no painel (Supabase, Vercel…).
  Nenhuma chave secreta vai para o repositório.
- Antes de qualquer mudança em banco de dados (migração), diga exatamente o que será criado, alterado ou apagado,
  garanta que nenhum dado se perca, faça backup e espere o ok.
- Nada que envie mensagem, e-mail ou publicação para outras pessoas sem mostrar antes ao Mateus.

## Memória compartilhada (mais de uma conta do Claude)

O Mateus usa mais de uma conta do Claude. As conversas não passam de uma conta para a outra; o que passa é este arquivo.
- Quando ele der uma regra nova, preferência ou decisão, ou quando algo novo for criado, **registre aqui** (uma linha,
  na seção certa) e faça commit + push no mesmo turno.
- Antes de começar, `git pull`: a outra conta pode ter mudado algo.
- Pendências em andamento: anote em "Pendências" e apague quando terminar.

## Pendências

- (nenhuma registrada)
