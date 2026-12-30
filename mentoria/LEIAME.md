# POLVO RH Mentoria

App da mentoria: cada pessoa abre com um link próprio, sem senha, e quem conduz a mentoria cuida de tudo por um painel com senha.

- App: `https://polvorhtalentos.github.io/polvo-carreiras/mentoria/`
- Painel: o mesmo endereço com `#admin` no final
- Demonstração: o mesmo endereço com `?demo` no final

O app fica no GitHub Pages. Os dados ficam numa Planilha Google sua, que só você abre. **Nunca coloque dados de cliente neste repositório: ele é público.**

## Ligar o app (uma vez só)

1. Crie uma Planilha Google vazia, na conta que vai guardar os dados. Sugestão de nome: `POLVO Mentoria (dados)`. Não compartilhe.
2. Na planilha, abra **Extensões > Apps Script**. Apague o que estiver lá, cole todo o conteúdo de [`servidor/Codigo.js`](servidor/Codigo.js) e salve.
3. No Apps Script, abra **Configurações do projeto** e confira se o fuso é `America/Sao_Paulo`.
4. Volte pra planilha e recarregue. Vai aparecer o menu **POLVO Mentoria**. Use **1. Preparar planilha** (o Google pede autorização na primeira vez) e depois **2. Definir senha do painel**. Use uma senha longa, que você não use em outro lugar.
5. No Apps Script, clique em **Implantar > Nova implantação > App da Web**. Em *Executar como*, escolha **Eu**. Em *Quem pode acessar*, escolha **Qualquer pessoa**. Copie a URL, que termina em `/exec`.
6. Cole a URL em [`js/config.js`](js/config.js), entre as aspas de `P.API_URL`.

"Qualquer pessoa" vale só pro programa responder ao app. A planilha continua fechada, e o programa só entrega dados com o link de uma pessoa ou com a sua senha.

Quando `Codigo.js` mudar, cole de novo e use **Implantar > Gerenciar implantações > Editar > Nova versão**. Assim a URL não muda.

## Usar no dia a dia

1. **Pessoas > Nova pessoa.** Cadastre nome e alvo.
2. **Conteúdo.** Importe o arquivo pronto (formato em [`MODELO.md`](MODELO.md)) ou preencha bloco por bloco. Bloco vazio não aparece pra pessoa.
3. **Vagas.** Inclua uma, várias de uma vez ou a mesma pra várias pessoas.
4. **Testes.** Libere o DISC ou a Roda da carreira e escolha se a pessoa vê o resultado.
5. **Ver como cliente.** Confira. Nada é salvo na prévia.
6. **Acesso.** Copie o link ou a mensagem pronta e envie.

Se um link vazar, use **Acesso > Gerar link novo**. O antigo para na hora.

## Bom saber

- Quem tem o link entra. Por isso ele é longo, individual e pode ser trocado ou pausado.
- O que a pessoa muda sem internet fica no aparelho e sobe quando a conexão volta.
- A senha errada oito vezes bloqueia o painel por um tempo.
- Pra guardar uma cópia, use **Arquivo > Fazer uma cópia** na planilha ou **Baixar cópia** no conteúdo da pessoa.
- O DISC e a Roda são ferramentas de conversa. Não são avaliação psicológica nem clínica.

## Pra quem mexe no código

Sem etapa de build. `servidor/Codigo.js` é o servidor, e `js/simulador.js` imita os serviços do Google pra demonstração e pros testes. Testes: `node --test mentoria/testes/*.test.js`.
