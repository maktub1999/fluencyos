# Professor no Gemini Pro — plano

**Spec:** docs/superpowers/specs/2026-11-29-professor-gemini-design.md
**Execução:** inline (native), suíte `npx vitest run`.

## Global Constraints
- Sem dependência nova. UI em português, prompts em inglês.
- Nada grava se o bloco for inválido.

## Review Focus
- Bloco dentro de ```json fences ou com texto antes/depois → aceito.
- Bloco sem marcador mas com JSON válido → aceito.
- Frase com en vazio, campos com tipo errado → descartados/erro claro.
- Mesmo bloco colado duas vezes → segunda vez não soma nada.
- Clipboard bloqueado → o prompt aparece para copiar à mão.

### Task 1: `src/core/lesson.ts` + testes
- `LESSON_TYPES` (`conversation | roleplay | writing | class`) com rótulo e descrição.
- `buildPrompt(type, ctx: { level?: string; phase: string; mission: string; phrases: string[]; topic?: string }): string` — termina pedindo o bloco `FLUENCYOS-LESSON`.
- `parseLesson(text): Lesson` — lança `Error` em português. Normaliza: minutos 0..240 inteiros, frases ≤ 20 com en/pt não vazios (≤ 200 chars), níveis só A1..C2, summary ≤ 500, mistakes ≤ 10.
- `lessonId(l)` estável para deduplicar.
- Testes: aceita fences/texto ao redor; sem marcador; rejeita lixo/tipo inválido; corta frases; descarta nível inválido; prompt de cada tipo contém marcador e contexto.

### Task 2: `importLesson(lesson, now)` em `src/data/db.ts` + teste
- Uma transação rw (cards, meta): se `lessonId` já está em `meta.lessons`, retorna `{ added: 0, duplicate: true }`.
- Adiciona cards `g-<hash en>` pulando en já existente no deck (normalizado), `bumpLog({ speakSec, prompts, mined })`, grava a aula.
- Teste: soma minutos/frases, pula duplicata de seed, segundo import não soma.

### Task 3: UI
- `src/features/GeminiLessons.tsx` no Treinar; nível do Gemini em Progresso.
- Verificar no navegador (5174), commitar.
