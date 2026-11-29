# Professor no Gemini Pro — design (curto, aprovado em 2026-11-29)

**Por quê:** o usuário quer aulas mais longas e ricas no Gemini Pro (conversação, escrita, aulas) sem perder o progresso no FluencyOS.

**Approaches:** (A) copiar/colar prompt e resultado — escolhido; (B) chamar a API dentro do app — já existe no Free Talk, mas não dá acesso ao Gemini Pro nem ao modo de voz; (C) integração automática — não há API gratuita do Pro.

**Design:**
- Painel "Aulas com Gemini" em Treinar: 4 tipos (Conversação, Role-play, Escrita, Aula), tema opcional, "Copiar prompt", "Colar resultado".
- Cada tipo tem um prompt mestre próprio, personalizado com: nível do último teste, fase da trilha, até 10 frases mineradas recentes, missão da semana, tema.
- O professor termina com `FLUENCYOS-LESSON {json}`: `type, minutes, speakingMinutes, phrases[{en,pt}], levels{speaking?,writing?}, mistakes[], summary`.
- Colar → prévia → confirmar. Ao confirmar:
  - `speakingMinutes` somam em `speakSec`; se > 0, conta 1 prompt (vale como Speak Out do modo 15 min).
  - Frases viram cards novos (kind `produce`, tag `gemini`), contam em `mined`. Duplicadas (mesmo texto em inglês, ignorando caixa/pontuação) são puladas. Máx. 20 por aula.
  - A aula fica em `meta.lessons` (vai junto no backup/Gist). O nível mostrado em Progresso é o da última aula que trouxe nível, como "estimativa do Gemini", sem mexer no teste.
- Minhas decisões: minutos de escrita não contam como fala; o mesmo bloco colado duas vezes conta uma vez; bloco inválido mostra erro em português e não grava nada.

**Fora:** histórico com gráficos, aulas automáticas via API.
