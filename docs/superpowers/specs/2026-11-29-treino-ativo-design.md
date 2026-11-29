# Treino ativo — design curto (aprovado em 2026-11-29: "faça 1,2,3 e 4")

**Por quê:** atacar as duas dificuldades do usuário — ouvir fala rápida e falar sem travar — e aproveitar os erros que o Gemini já aponta.

**Approach:** uma extensão das telas existentes, sem dependência nova. Alternativa descartada: telas novas para cada item (mais código, mais navegação).

1. **Erros viram cards.** O professor devolve `mistakes: [{wrong, right}]` (o parser também aceita `"errado → certo"`). Cada correção vira um card `produce`: frente `Corrija: "<wrong>"`, verso `<right>`, tag `erro`. Máx. 10 por aula. Também deduplicado pelo texto em inglês.
2. **Ouvido rápido.** No episódio, o chip de velocidade alterna 0.8× → 1× → 1.25× → 1.5×. No ditado, botões "1× · 1.25× · 1.5×" tocam a mesma frase na velocidade escolhida. Ajustes ganham 1.25× e 1.5× como velocidade padrão.
3. **Resposta em 5 s.** No Speak Out (aba Prompts), o chip "⚡ 5 s" (lembrado entre sessões) faz a fala começar sozinha depois de 5 s de contagem.
4. **Diário falado.** Nova aba "Diário" no Speak Out, também aberta por um painel em Treinar: 1 turno de até 90 s sobre o dia. A correção do Gemini (já existente) passa a devolver também até 3 frases úteis `{en, pt}`, com o botão "Mandar para o deck" — vale para qualquer correção do Speak Out.

**Minhas decisões:** cards de erro e de diário contam como frases mineradas; sem chave do Gemini, o diário ainda conta o tempo de fala, mas avisa que a correção precisa da chave.

**Fora:** gravação de áudio do diário e histórico do diário.
