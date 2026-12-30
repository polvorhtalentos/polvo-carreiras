# Formato do conteúdo

Use este formato pra pedir ao Claude o material de uma pessoa. O resultado entra em **Pessoa > Conteúdo > Importar arquivo** ou **Colar texto**.

Pedido sugerido: "Monte o conteúdo da mentoria desta pessoa seguindo `mentoria/MODELO.md` e me entregue o arquivo JSON."

```json
{ "conteudo": { "inicio": { }, "perfil": { } }, "vagas": [ ] }
```

Regras:

- Só os blocos presentes no arquivo são trocados. Os outros ficam como estão.
- Ao atualizar um bloco, parta da cópia baixada no painel e mantenha os `id`. É por eles que o app lembra o que a pessoa já marcou.
- `**negrito**` e `[texto](https://link)` funcionam nos textos.
- `[campo]` entre colchetes vira um espaço pra pessoa preencher. Use quando faltar um dado. Nunca invente número, empresa, vaga ou link.
- Fale com "você".

## Vagas

Cada vaga: `titulo` (obrigatório), `empresa`, `local`, `modelo` (Presencial, Híbrido, Remoto), `contrato`, `salario`, `link`, `aderencia` (Alta, Média, Baixa), `motivo` (por que combina), `atencao`, `fonte`, `origem` (`job hunter` ou `busca ativa`), `incluida_em` e `verificada_em` (AAAA-MM-DD). Sem `incluida_em`, vale a data de hoje. Link repetido pra mesma pessoa não entra duas vezes.

Pra busca ativa, há dois caminhos:

1. O Claude entrega a lista em JSON ou em tabela e você cola em **Vagas > Incluir em lote**.
2. O Claude escreve direto na aba `vagas` da planilha. Basta uma linha nova com `cliente` (nome igual ao cadastro), `titulo` e as outras colunas que souber. Deixe `id` e `cliente_id` vazios: o app completa.

Pedido sugerido: "Faça uma busca ativa de vagas pra [nome], com o alvo do cadastro. Só vagas reais, com página aberta e conferida hoje. Inclua na aba vagas da planilha com origem busca ativa."

## Blocos

### `inicio` (Início)

- `titulo`: Título de abertura, texto
- `lead`: Texto de abertura, texto longo
- `aderencia`: Aderência ao alvo, objeto com
  - `valor`: De 0 a 100, número
  - `alvo`: Vaga-alvo, texto
  - `partes`: lista de partes, cada item com
    - `t`: Nome, texto
    - `v`: Percentual, número
  - `nota`: Observação, texto longo
- `stats`: lista de números de destaque, cada item com
  - `v`: Número, texto
  - `t`: O que significa, texto
- `citacao`: Frase de destaque, texto longo
- `materiais`: lista de materiais (currículos, planilhas), cada item com
  - `t`: Nome do botão, texto
  - `u`: Link, texto

### `diagnostico` (Diagnóstico)

- `titulo`: Título, texto
- `intro`: Introdução, texto longo
- `destaque`: Ponto mais importante, texto longo
- `itens`: lista de avaliação por campo, cada item com
  - `campo`: Campo, texto
  - `nota`: Nota (Reescrever, Ajustar, Manter)
  - `hoje`: Como está hoje, texto longo
  - `texto`: Análise, texto longo
- `confirmar`: lista de preciso que você me confirme, cada item com
  - `t`: Assunto, texto
  - `d`: Pergunta, texto longo

### `perfil` (Textos do perfil)

- `titulo`: Título, texto
- `intro`: Introdução, texto longo
- `ordem`: Ordem recomendada ou aviso, texto longo
- `passos`: lista de ajustes, cada item com
  - `titulo`: O que ajustar, texto
  - `nota`: Nota (Reescrever, Ajustar, Manter)
  - `como`: Onde mexer, lista de textos
  - `antes`: Como está hoje, texto longo
  - `texto`: Texto novo, texto longo
  - `limite`: Limite de caracteres, número
  - `obs`: Observação, texto longo
- `experiencias`: lista de experiências, cada item com
  - `cargo`: Cargo, texto
  - `empresa`: Empresa, texto
  - `periodo`: Período, texto
  - `local`: Local, texto
  - `texto`: Descrição, texto longo
  - `competencias`: Competências, lista de textos
  - `nova`: Ainda não está no perfil, true ou false
  - `obs`: Observação, texto longo
- `extras`: lista de outros textos prontos, cada item com
  - `t`: Nome, texto
  - `texto`: Texto, texto longo
  - `limite`: Limite de caracteres, número

### `imagem` (Foto e banner)

- `titulo`: Título, texto
- `intro`: Introdução, texto longo
- `banner`: Banner atual, objeto com
  - `nota`: Nota (Reescrever, Ajustar, Manter)
  - `texto`: Análise, texto longo
- `foto`: Foto atual, objeto com
  - `nota`: Nota (Reescrever, Ajustar, Manter)
  - `texto`: Análise, texto longo
- `banners`: lista de banners prontos, cada item com
  - `t`: Nome, texto
  - `l1`: Primeira linha, texto
  - `l2`: Segunda linha, em destaque, texto
  - `s`: Linha de apoio, texto
  - `fundo`: Cor do fundo, texto
  - `texto`: Cor do texto, texto
  - `destaque`: Cor de destaque, texto
  - `recomendado`: Recomendado, true ou false
- `referencias`: lista de referências de foto, cada item com
  - `t`: Nome, texto
  - `nota`: Nota, texto
  - `funciona`: O que funciona, lista de textos
  - `ajustar`: O que ajustar, lista de textos
- `recomendacao`: Recomendação, texto longo
- `passos`: lista de como tirar a foto, cada item com
  - `t`: Passo, texto
  - `d`: Detalhe, texto longo
- `dicas`: lista de dicas, cada item com
  - `t`: Dica, texto
  - `d`: Detalhe, texto longo
- `evitar`: O que evitar, lista de textos

### `plano` (Plano 30-60-90)

- `titulo`: Título, texto
- `intro`: Introdução, texto longo
- `fases`: lista de fases, cada item com
  - `nome`: Período, texto
  - `titulo`: Foco, texto
  - `itens`: Tarefas, lista de textos
- `metas`: lista de metas da semana, cada item com
  - `n`: Quantidade, número
  - `t`: Meta, texto

### `pdi` (PDI)

- `titulo`: Título, texto
- `intro`: Introdução, texto longo
- `itens`: lista de itens, cada item com
  - `gap`: O que desenvolver, texto
  - `acao`: Ação, texto longo
  - `prazo`: Prazo, texto
  - `prioridade`: Prioridade (Alta, Média, Baixa)
- `radar`: Radar de competências, objeto com
  - `eixos`: lista de competências, cada item com
    - `nome`: Nome, texto
    - `hoje`: Hoje, de 0 a 10, número
    - `alvo`: Alvo, de 0 a 10, número

### `trilha` (Trilha)

- `titulo`: Título, texto
- `intro`: Introdução, texto longo
- `fases`: lista de fases, cada item com
  - `periodo`: Período, texto
  - `texto`: Texto, texto longo
  - `chips`: Marcos, lista de textos

### `salarios` (Cargos e salários)

- `titulo`: Título, texto
- `intro`: Introdução, texto longo
- `cargos`: lista de cargos, cada item com
  - `cargo`: Cargo, texto
  - `min`: Mínimo, número
  - `max`: Máximo, número
  - `grupo`: Momento (agora, futuro)
  - `alvo`: É o alvo principal, true ou false
  - `nota`: Observação, texto longo
- `ancora`: Âncora de negociação, texto longo
- `alerta`: Alerta sobre “a combinar”, texto longo
- `fontes`: Fontes, texto longo

### `buscas` (Buscas de vagas)

- `intro`: Observação, texto longo
- `rotina`: Rotina sugerida, texto longo
- `links`: lista de buscas ao vivo, cada item com
  - `t`: Nome do botão, texto
  - `u`: Link, texto
- `oculto`: lista de vagas que viram post, cada item com
  - `t`: Nome do botão, texto
  - `u`: Link, texto
- `booleanas`: lista de buscas com operadores, cada item com
  - `t`: Nome, texto
  - `s`: Busca, texto longo

### `rede` (Rede)

- `titulo`: Título, texto
- `intro`: Introdução, texto longo
- `modelos`: lista de modelos de convite, cada item com
  - `t`: Nome, texto
  - `texto`: Texto, texto longo
  - `limite`: Limite de caracteres, número
- `buscas`: lista de buscas ativas, cada item com
  - `t`: Nome do botão, texto
  - `u`: Link, texto
- `seguir`: lista de pra seguir, cada item com
  - `t`: Nome, texto
  - `u`: Link, texto
  - `d`: Por que seguir, texto

### `entrevista` (Entrevista)

- `titulo`: Título, texto
- `intro`: Introdução, texto longo
- `alerta`: Ponto de atenção, texto longo
- `perguntas`: lista de perguntas, cada item com
  - `tema`: Tema, texto
  - `p`: Pergunta, texto longo
  - `avalia`: O que avaliam, texto longo

### `sessoes` (Sessões)

- `itens`: lista de sessões, cada item com
  - `data`: Data, data AAAA-MM-DD
  - `titulo`: Título, texto
  - `resumo`: Resumo, texto longo
  - `combinados`: Combinados, lista de textos
  - `link`: Link (vídeo, documento), texto
