# Visual "vivo" + personalização — design curto

**Por quê:** o app funciona, mas parece estático. O usuário quer que pareça vivo: saudação que muda, progresso em destaque, sensação de avanço. E quer ajustar o app a si.

**Objetivos:** sentir avanço ao abrir e ao terminar cada etapa; ajustar nome, cor e ritmo sem mexer em código.
**Não-objetivos:** XP/níveis/conquistas (opção C, fica para depois se faltar avanço); light mode; biblioteca de animação.
**Anti-objetivos:** animação que atrasa o estudo (nada > 400 ms no caminho do usuário); quebrar quem usa "reduzir movimento".

## Abordagens
- **A. CSS + React, sem dependência nova** — escolhida pelo usuário.
- B. framer-motion — ~40 KB e mais código; descartada.
- C. XP/níveis — regra nova para inventar; adiada.

## Visual vivo (Hoje é o centro)
1. **Saudação por hora e estado do dia**, com o nome: "Bora começar, <nome>" / "Falta só o Speak Out" / "Dia fechado. Até amanhã!" / madrugada "Ainda acordado?". Função pura `greet(hour, state, name)` testada.
2. **Anel do dia** no hero: etapas feitas / total (SVG, anima ao abrir e ao concluir).
3. **Trilha sempre visível** em Hoje: "Dia N de 90 · fase" com barra (usa `trackPosition`).
4. **Streak com chama** que pulsa no dia em que foi mantido.
5. **Números que sobem** (revisados, minutos) e **barras que enchem** ao montar (Hoje e Progresso).
6. **Transição entre abas** (fade + leve subida) e **efeito ao concluir item** do loop (check que "pinga").
7. **Comemoração ao fechar o dia**: confete leve em CSS (sem lib), uma vez por dia.
8. Tudo desligado com `prefers-reduced-motion`.

## Personalização (nova seção "Seu app" no topo de Ajustes)
- **Nome** (saudação).
- **Cor de destaque**: 5 opções (azul atual, verde, âmbar, rosa, violeta) — troca `--accent`, `--accent-2`, `--accent-soft`.
- **Cards novos por dia**: 10 / 20 / 30 (hoje fixo em 20; `buildQueue` já aceita o parâmetro).
- **Metas da semana**: dias (3–7), frases mineradas, minutos falando (hoje fixos 5/30/30 em Progress).
- **Modo padrão do Daily Loop**: 40 ou 15 min (já existe o toggle; vira preferência visível).
- Voz e velocidade continuam em "Áudio".
- Tudo salvo em `meta` (IndexedDB) → entra no backup e no Gist.

## Decidido por mim (o usuário pode corrigir)
- Lista de personalização acima; cores pré-definidas em vez de seletor livre (garante contraste).
- Confete só em CSS; sem som.

## Para o construtor
- Durações e curvas exatas, desenho do anel, posição do confete.
