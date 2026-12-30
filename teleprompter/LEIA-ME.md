# Teleprompter POLVO

Página pra ler o roteiro de cada motion em tela cheia, com o gravador de áudio do celular rodando por trás. Também abre numa janela flutuante.

Pra incluir um motion novo:

1. Crie `roteiros/NOME.json` com `id`, `titulo`, `duracao` e `falas` (`t` é o início e `d` a duração da fala, em segundos, contados do primeiro quadro do motion).
2. Rode `node gerar.js roteiros/NOME.json`. O vídeo sai em `videos/NOME.mp4`, sem áudio, com 12 s de contagem antes.
3. Acrescente o motion em `MOTIONS`, no `index.html`, o mais novo primeiro.
