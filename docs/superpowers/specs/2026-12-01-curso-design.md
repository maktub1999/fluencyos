# Curso (caminho A1 → C1) — desenho curto

**Por quê:** a Teoria eram trilhas soltas. O usuário quer uma progressão completa, com sequência lógica e várias atividades em blocos curtos, no estilo de um curso guiado.

**Referências:** a estrutura aberta do LibreLingo (Curso → Módulos → Habilidades, com frases que têm versões alternativas e exercícios gerados a partir delas) e a mecânica que o Duolingo descreve publicamente (caminho que libera em ordem, lições curtas, XP, teste para pular). Não entra nenhum conteúdo nem código copiado de outro app.

**Abordagens consideradas:**
1. Escolhida: uma trilha única por níveis, com exercícios gerados a partir das frases de cada unidade.
2. Descartada: manter as trilhas soltas com uma ordem sugerida, porque não cria progressão.
3. Descartada: gerar as lições com o Gemini na hora, porque perde o offline.

**Desenho:**
- **Conteúdo:**
  - Em `src/content/course/<seção>.json`: seção → unidades. Cada unidade tem título, objetivo e dica (regra e erro comum, com ligação opcional a uma lição da Teoria).
  - Cada unidade também tem as palavras no formato `en|pt` e cerca de 12 frases `{en, pt, alt?}`.
- **Estrutura:**
  - Cada unidade tem 4 lições e 1 revisão.
  - Desbloqueio linear.
  - O progresso fica em meta `course:<unitId>`, com o número de lições feitas (0–5).
- **Lição:** cerca de 10 exercícios gerados por `lessonExercises(unit, n, rand)`.
  - Tipos: escolher a tradução, montar a frase com banco de palavras, ouvir e montar, ouvir e digitar, lacuna, pares e falar.
  - A dificuldade sobe da lição 1 para a 4.
  - O exercício errado volta uma vez no fim.
- **Correção:** `normalize` e `compareWords` do ditado. A resposta é aceita contra `en` ou qualquer `alt`, ignorando caixa, pontuação e contrações.
- **XP:** 10 por lição, mais 5 se você acertar tudo de primeira. Fica guardado em meta `xp` e no `DayLog.xp`.
- **Palavras:** ao concluir a lição 1 de uma unidade, as palavras dela entram no deck da aba Palavras.
- **Teste para pular uma seção:** 15 exercícios difíceis com frases da seção inteira. Com 80% ou mais de acerto, a seção inteira fica concluída.
- **Aba:** "Teoria" vira "Curso". As 44 lições antigas continuam disponíveis como "Biblioteca", e as marcas de lida são mantidas.

**Fora do escopo:** vidas, ranking e loja.

**Etapas:**
1. Motor + seções A1 e A2.
2. Seções B1 e B2.
3. Seção C1 e acabamento.
