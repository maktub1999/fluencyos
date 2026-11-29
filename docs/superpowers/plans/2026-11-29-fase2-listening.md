# FluencyOS Fase 2 — Listening, Ditado e Shadowing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A aba Treinar ganha episódios de diálogo com o fluxo Ouvir → Perguntas → Transcript (minerar frases) → Ditado → Shadowing, e um Connected Speech Lab; Hoje passa a sugerir o episódio do dia.

**Architecture:** Lógica pura e testada em `src/core/` (comparação do ditado, progresso dos episódios, mineração). Voz em `src/speech/` (diálogo com 2 vozes, reconhecimento, gravação), cada um com detecção de suporte e mensagem em PT. Telas em `src/features/`, abertas como focus mode a partir de `App.tsx`.

**Tech Stack:** a da Fase 1; nenhuma dependência nova.

**Spec:** `DESIGN_PLAN.md` (seções 4, 7 e 10.4)

## Global Constraints

- Todas as da Fase 1 (idioma, visual, atalhos, polegar, sem novas dependências).
- Atalhos: `Espaço` tocar/pausar, `R` repetir, `S` velocidade 1.0x/0.8x, `M` gravar/parar, `Enter` confirmar/avançar.
- Microfone: sem SpeechRecognition → grava e pede autoavaliação; sem microfone → explica e deixa autoavaliar. Nada trava.
- Episódio concluído salvo em `meta` com a chave `episode:<id>`.

## Review Focus

1. **Ditado com contrações, números e pontuação** ("I'm" vs "I am", "3" vs "three", sem vírgula) → contam como acerto. (Task 1)
2. **Microfone negado ou navegador sem reconhecimento (Firefox)** → mensagem PT e autoavaliação. (Task 3)
3. **Sair no meio do episódio** (Esc) → para áudio e gravação, nada salvo como concluído. (Task 4)
4. **Minerar a mesma frase duas vezes** → não duplica o card. (Task 2)
5. **Todos os episódios concluídos** → Hoje sugere o menos recente para revisitar. (Task 2)

---

### Task 1: Comparação do ditado

**Files:** Create `src/core/dictation.ts`, `src/core/dictation.test.ts`

**Interfaces — Produces:**
- `normalize(text: string): string[]` — minúsculas, apóstrofos unificados, pontuação removida, contrações e formas reduzidas expandidas (`I'm`→`i am`, `n't`→`not`, `can't`→`can not`, `won't`→`will not`, `'ll`/`'ve`/`'re`/`'d`, `it's/that's/what's/...`→`is`, `gonna`/`wanna`/`gotta`/`kinda`), números 0–20 por extenso.
- `compareWords(expected: string, typed: string): { tokens: { word: string; ok: boolean }[]; score: number }` — LCS sobre os tokens normalizados; `score` = acertos / total esperado (0–1).

- [ ] Testes: idêntico → score 1; `"I'm gonna call you"` vs `"i am going to call you"` → 1; `"I have 3 kids."` vs `"I have three kids"` → 1; palavra faltando marca só ela `ok: false`; palavra extra digitada não reduz o score; vazio → 0.
- [ ] RED → implementar → GREEN.

### Task 2: Episódios, mineração e conteúdo

**Files:** Create `src/core/episodes.ts`, `src/core/episodes.test.ts`, `src/content/episodes.json`, `src/content/connected.json`

**Interfaces — Produces:**
- `interface Line { s: 0 | 1; name: string; en: string; pt: string }`
- `interface Episode { id: string; title: string; level: string; topic: string; lines: Line[]; questions: { q: string; options: string[]; answer: number }[]; dictation: number[]; shadow: number[] }`
- `interface EpisodeResult { at: number; comp: number; dict: number; shadow: number | null }`
- `pickEpisode(eps: Episode[], results: Record<string, EpisodeResult>): Episode` — primeiro não concluído na ordem do arquivo; se todos concluídos, o de `at` mais antigo.
- `minedCard(ep: Episode, i: number): CardSeed` — id `m-<ep.id>-<i>`, `kind: 'listen'`, tags `['mined', ep.topic]`; o chamador grava com `db.cards.add` só se o id não existir.
- `interface Pattern { id: string; label: string; tip: string; examples: string[] }`
- Conteúdo: 8 episódios (A2–C1; trabalho, tecnologia, viagens, small talk, cotidiano), 3 perguntas cada, 4 linhas de ditado, 3 de shadowing; 20 padrões de connected speech com 3 exemplos cada.

- [ ] Testes: `pickEpisode` sem resultados → o primeiro; com o 1º concluído → o 2º; todos concluídos → o de `at` mais antigo; `minedCard` gera id estável; todo episódio do JSON tem índices de ditado/shadowing válidos e `answer` dentro de `options`.
- [ ] RED → implementar → GREEN.

### Task 3: Camada de voz

**Files:** Modify `src/speech/tts.ts`; Create `src/speech/stt.ts`, `src/speech/recorder.ts`

**Interfaces — Produces:**
- `speakAsync(text: string, rate?: number, voiceIndex?: 0 | 1): Promise<void>` — resolve ao terminar ou ao ser cancelado; `voiceIndex 1` usa uma segunda voz en-* diferente da principal, quando houver.
- `stopSpeaking(): void`
- `sttAvailable(): boolean`; `recognize(): { result: Promise<string>; stop(): void }` — rejeita com `Error` de mensagem PT (`not-allowed`, `no-speech`, `network`, outros).
- `recordingAvailable(): boolean`; `startRecording(): Promise<{ stop(): Promise<string> }>` — `stop` devolve um object URL; rejeita com mensagem PT se o microfone for negado.

- [ ] Verificação: `npm run build` sem erros (APIs de navegador; verificadas no navegador na Task 5).

### Task 4: Telas

**Files:** Create `src/features/Train.tsx`, `src/features/Episode.tsx`, `src/features/Lab.tsx`; Modify `src/App.tsx`, `src/features/Today.tsx`, `src/ui/app.css`

- `Train`: cartão "Episódio do dia" + lista de episódios (título, nível, tópico, ✓ e score se concluído) + cartão "Connected Speech Lab".
- `Episode` (focus mode, barra de etapas): **Ouvir** (sem texto, play/pausa, velocidade) → **Perguntas** (3 múltipla escolha, feedback imediato) → **Transcript** (tocar linha, mostrar PT, minerar `+`) → **Ditado** (toca, digita, Enter compara e mostra palavras perdidas em vermelho, Enter avança) → **Shadowing** (toca, `M` grava; score do reconhecimento; ouvir original vs. minha gravação; autoavaliação se não houver reconhecimento) → **Resumo** (salva `EpisodeResult`).
- `Lab`: lista de padrões; cada exemplo toca em 0.7x e 1.0x, texto revelável.
- `Today`: os itens Listening/Ditado/Shadowing do Daily Loop ficam ativos; novo painel "Episódio do dia" abre o episódio.
- `App`: estado `focus: null | { kind: 'review' } | { kind: 'episode'; id: string } | { kind: 'lab' }`.

- [ ] `npm run build` e `npx vitest run` verdes.

### Task 5: Verificação

- [ ] No navegador (1440×900 e 375×812): episódio completo por teclado; ditado com contração aceita; minerar duas vezes não duplica; Esc no meio não marca concluído; Lab toca exemplos; console sem erros.
- [ ] Commit `feat: Fase 2 - episódios, ditado, shadowing e connected speech`.
