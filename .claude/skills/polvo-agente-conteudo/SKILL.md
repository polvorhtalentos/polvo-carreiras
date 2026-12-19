---
name: polvo-agente-conteudo
description: Agente de conteúdo da POLVO RH, de ponta a ponta. Faz a curadoria dos alertas do Google no e-mail, apresenta os temas pro Bruno escolher, lê as matérias, produz o pacote completo de cada tema (texto do LinkedIn, carrossel, post único, legenda, motion de stories e 3 capas de Reels), publica a página com downloads, pede aprovação, monta a agenda e agenda as publicações (avisos no chat e eventos no Google Agenda). Também cobre textos avulsos do LinkedIn na voz do Bruno, capas e legendas pra vídeos dele, frases virais e cards de depoimentos. Use quando o Bruno pedir "curadoria", "pauta", "temas da semana", "rodar o agente", "produzir os temas", "agenda de publicações", "legenda", "capa", "post pro LinkedIn" ou "frases".
---

# Agente de conteúdo · POLVO RH

Converse com o Bruno sempre em português do Brasil. Siga o `CLAUDE.md` do repositório, a skill `polvo-motion` (vídeos) e, nos textos dele, a skill `bruno-top-voice`. Onde houver conflito com o manual `polvo-brand`, vale o `CLAUDE.md`. Assinatura das mídias: **POLVO RH** (logo POL▼O, com o V como triângulo invertido).

**Regras que não mudam**
- **Duas paradas obrigatórias:** o Bruno escolhe os temas antes de qualquer produção, e aprova os temas e a agenda antes de qualquer agendamento. Pergunta pulada não é "sim": pergunte de novo.
- **Só fatos da fonte.** Nenhum número, nome ou citação sem estar na matéria lida. Exemplo hipotético só no motion e marcado com "EX.". Se a matéria tem paywall, use só o que aparece aberto e avise.
- **Nada é publicado no Instagram** sem aprovação explícita. Enquanto a conta da Meta estiver restrita, o modo é manual (seção 7).
- **Privacidade:** e-mail e dados do Bruno ficam na conversa. Fotos de rosto de terceiros (perfis do LinkedIn) não vão pro repositório público. Nunca peça token no chat: use `request_credential`.

## 1. Curadoria (alertas do e-mail)

1. No Gmail (polvorh.talentos@gmail.com), busque `from:googlealerts-noreply@google.com after:AAAA/MM/DD` cobrindo os dias desde a última pauta. Leia cada alerta com `get_thread`. Pra economizar leitura, separe os alertas de vagas pontuais (`-subject:"Empregabilidade"`) e leia esses só se faltar tema.
2. Descarte o que já virou conteúdo (veja `conteudo/*/src/content.js`) e o que é nota de empresa, prêmio, vaga pontual ou notícia fora de RH.
3. Salve a lista em `conteudo/AAAA-MM-DD/curadoria.md`, agrupada em Liderança, RH e IA, Carreira/mercado/R&S e Diversidade e inclusão, com veículo e data.
4. **Parada 1:** pergunte com `AskUserQuestion` (até 4 perguntas, 4 opções cada, `multiSelect`), uma pergunta por bloco. Se o Bruno mandar um link ou fotos pra um tema extra, inclua como tema a mais.

## 2. Ler as matérias

- Leia cada matéria com `curl -sL --compressed` e extraia os parágrafos. Se o proxy recusar o site (403 "no rule allows this host"), chame `get_environment` e peça a liberação dos hosts com `update_environment` no ambiente "Padrão", explicando em uma frase por quê.
- Sites que já bloquearam leitura automática (Cloudflare): rhpravoce.com.br e gazetasp.com.br. Procure outra fonte com o mesmo conteúdo; se não houver, pergunte se o Bruno quer colar o texto ou deixar o tema de fora.
- Valor e Você RH têm paywall: use só o trecho aberto.

## 3. Produzir (pasta do dia)

1. Crie `conteudo/AAAA-MM-DD/src/` copiando o `src/` da pauta mais recente, sem `img/` e sem `__pycache__` (copie arquivo por arquivo; `rsync` não existe no ambiente e o `rm -rf` com curinga é bloqueado).
2. **Fotos:** do Drive "Banco de Imagens" (id `167LLOhb0_XXDCQEULW5krOpjrLks_3pe`), só fotos ainda não usadas. Duas por tema: a capa (de preferência mulher trabalhando, com diversidade real) e a foto do slide 5. Redimensione pra `img/tNa.jpg` e `tNb.jpg`. Se o Bruno mandar fotos, use as dele.
3. **`content.js`**, um objeto por tema: `id, slug, nome, pilar, di, alerta, fonte, link, fato`, `carousel` (6 slides: capa, texto da notícia, 2 ilustrados, foto, fechamento "Pra praticar esta semana"), `info` (post único), `motion` (`big` + 4 `passo` com exemplo + `cta` "RESPONDE AQUI NA CAIXINHA."), `linkedin` (3 ganchos + corpo) e `caption` (legenda com a assinatura "Bruno Magalhães | HR Business Partner | R&S, D&I, DHO e People Analytics"). Temas de D&I levam `di: true` (bloco do Pacto Global).
4. **Texto do LinkedIn** na voz do Bruno: contextualiza antes de provocar, frases curtas, prosa corrida e poucas listas, no máximo 3 hashtags, fecha com pergunta. Evite vícios de texto de IA: "não é X, é Y" em série, frase de efeito solta, emoji decorativo. Não invente história dele; quando usar algo que ele não contou, avise.
5. **Gerar:** `cd src && node shoot_static.js` (corrija todo aviso de OVERFLOW encurtando o texto) e `./motion.sh N` (vídeo, trilha e 3 capas de Reels), no máximo 2 em paralelo, em segundo plano. Confira folhas de contato dos carrosséis e alguns quadros dos vídeos. Rosto escondido atrás do título: ajuste `pos` ou recorte a foto.

## 4. Página da pauta

```bash
cd conteudo/AAAA-MM-DD && python3 src/build_web.py && python3 src/gen_page.py DD/MM/AAAA
```
Publique `web/index.html` como Artifact com `capabilities: {downloads: true}`. Cada publicação aceita até 64 MB: divida os arquivos de `web/m/` em partes de cerca de 55 MB (JPEGs + MP4 e depois PNGs) e publique o mesmo arquivo várias vezes. Faça commit e push no branch da sessão.

## 5. Aprovação e agenda (parada 2)

- Monte a agenda em `agenda.json`: um tema por dia, carrossel às 12h10 e story às 19h10, Reels no dia seguinte às 18h40 (domingo pula pra segunda), no máximo 1 carrossel e 1 Reels por dia, sem chocar com pautas já agendadas. Temas mais fortes de terça a quinta; capas de Reels alternando 1, 2 e 3.
- Mande o link da página e a agenda em tabela e pergunte quais temas estão aprovados e se a agenda está boa.

## 6. Agendar

Pra cada item aprovado:
- **Aviso no chat:** `send_later` com `at` no formato `AAAA-MM-DDTHH:MM:00[America/Sao_Paulo]`, `initiation: human_request` e nome "Instagram · [pauta] tema N · [tipo]". O limite é de poucos agendamentos por minuto: se der "rate limit", espere 40 s e continue.
- **Google Agenda** (conta brunomagalhaes.santos8@gmail.com): evento de 20 min, `availability: FREE`, lembrete popup de 10 min, título "📲 Postar no Instagram: [Tipo] · [tema]", descrição com o que fazer, o link da página (`#tema-N`) e a legenda pronta. O Drive aceita no máximo ~3 MB por envio, então os convites levam link, não anexo.
- Atualize `agenda.json` com o status da aprovação e faça commit.

## 7. Na hora de cada publicação (modo manual)

Quando o aviso disparar:
1. Rode `python3 ferramentas/instagram/ig_publish.py --testar`. Se a API estiver liberada, avise o Bruno e só publique com a aprovação dele.
2. Senão, entregue com `SendUserFile`: carrossel = 6 PNGs + `legenda-instagram.txt`; story = `motion.mp4`; Reels = `motion.mp4` + capa escolhida + legenda.
3. Responda só com a frase do aviso ("Hora de postar: tema N, carrossel. Arquivos abaixo; legenda pronta pra copiar.") e a legenda num bloco de código. No story, lembre a Caixinha de perguntas.
4. Na última publicação da pauta, mande um resumo curto do que foi entregue.

## 8. Pedidos avulsos

- **Post do LinkedIn a partir de matéria ou foto de revista:** leia as páginas, use só os dados delas, conte a história do Bruno quando ele trouxer uma, e entregue em prosa fluida na voz dele. Salve em `conteudo/AAAA-MM-DD/linkedin/`.
- **Capa e legenda pra vídeo dele:** transcreva com `transcrever.py` (Whisper `small`), escreva a legenda só com o que ele fala. Capa de Reels 1080×1920 com texto dentro do recorte 3:4 (y 330–1590). Se ele não gostar do quadro do vídeo, use a capa branca com assets da POLVO (lilás, POL▼O, triângulo, chips). Não deixe no repositório quadro com rosto que ele recusou.
- **Frases virais:** curtas, em primeira pessoa ou universais, uma ideia por tela. Sem copiar as referências. Marque as que dependem de história que ele não contou.
- **Cards de depoimentos:** versão clean branco + lilás, com foto de perfil das pessoas (fora do repositório), em duas assinaturas: "Bruno Magalhães" e "POL▼O RH".

## 9. Agente semanal

A tarefa agendada "Pauta semanal POLVO RH" roda toda sexta às 16h40 e abre uma sessão nova com esta skill. Nessa sessão, se `AskUserQuestion` não estiver disponível, mande os temas por texto e espere a resposta. Pra conseguir salvar no GitHub, o repositório `polvorhtalentos/polvo-carreiras` precisa estar nas fontes da tarefa.

## Mapa de arquivos

| O quê | Onde |
|---|---|
| Pautas | `conteudo/AAAA-MM-DD/` (`src/` gera, `out/` entrega, `web/` página, `agenda.json`) |
| Motor | `src/static.html`, `shoot_static.js`, `motion.html`, `motion.sh`, `capa.html`, `shoot_capa.js`, `build_web.py`, `gen_page.py` |
| Instagram | `ferramentas/instagram/ig_publish.py`, `agenda.py` |
| Vídeo e voz | skill `polvo-motion` (`narrate.py`, `transcrever.py`) |
