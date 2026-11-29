# Fase 3 — Rotina: teste de nível, Daily Loop 40/15, metas, streak, 90 dias, Speak Out

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O app diz exatamente o que fazer hoje (40 min ou 15 min), mede o dia, a semana e o mês, mantém o streak com 1 freeze/semana e posiciona o usuário com um teste de nível.

**Architecture:** Lógica pura e testada em `src/core/goals.ts` e `src/core/placement.ts`. Um registro por dia em `meta` (`log:YYYY-MM-DD`) guarda frases mineradas, segundos falando, prompts e o status do dia. `computeToday()` em `db.ts` é a única fonte do estado de hoje (Today e Progresso usam). Telas novas: `SpeakOut`, `Placement`, `Progress`.

**Tech Stack:** o mesmo da Fase 1–2 (React 19, Dexie 4, ts-fsrs, Vitest). Nenhuma dependência nova.

**Spec:** `DESIGN_PLAN.md` §4 (Daily Loop), §5 (Teste), §6 (Metas), §10 (Decisões).

## Global Constraints

- Interface em português; material de estudo em inglês.
- Daily Loop ~40 min + Modo 15 min que preserva o streak; 1 freeze por semana.
- Atalhos: Espaço, 1–4, R, S, M; controles na zona do polegar no mobile.
- Sem backend, sem dependências novas; tudo local (IndexedDB).
- Sem microfone/reconhecimento: tudo continua utilizável (fallback claro).

## Review Focus

1. Dia sem nada devido no SRS (fila vazia) — o bloco de revisão conta como feito, não trava o streak.
2. Streak atravessando a virada de semana e 2 faltas na mesma semana — a segunda quebra.
3. Hoje ainda não feito — o streak mostra o valor de ontem, não zero.
4. Teste de nível sem reconhecimento de voz — speaking fica "—", o resto salva.
5. Muitos cards atrasados — a revisão do loop é limitada (80 no modo 40, 30 no modo 15).

---

### Task 1: Metas e streak (`src/core/goals.ts`)

**Produces:**
- `type DayStatus = 'quick' | 'full'`; `interface DayLog { mined: number; speakSec: number; prompts: number; status?: DayStatus }`
- `REVIEW_CAP = { full: 80, quick: 30 }`
- `dayStatus(x: { reviews: number; pending: number; episode: boolean; prompts: number; speakSec: number }): DayStatus | null` — SRS feito = `pending === 0 || reviews >= cap`; full = SRS(80) + episódio + `speakSec >= 180`; quick = SRS(30) + `prompts >= 1`.
- `weekDays(d: Date): string[]` — 7 `dayKey`, segunda→domingo.
- `streak(days: Record<string, DayStatus | undefined>, today: Date): { current: number; frozen: string[] }` — conta para trás a partir de hoje (ou de ontem se hoje não está feito); um dia vazio por semana vira freeze; não congela antes do primeiro dia feito.
- `trackPosition(doneDays: number): { day: number; phase: string; focus: string }` — dia = min(doneDays+1, 90); fases de 30 dias: Decodificar, Automatizar, Conversar.

- [ ] Testes em `src/core/goals.test.ts` (fila vazia conta; quick vs full; streak com freeze; 2 faltas na semana quebram; hoje não feito não zera; trilha dia 31 = Automatizar). Rodar → FAIL.
- [ ] Implementar. `npm test` → PASS.

### Task 2: Teste de nível (`src/core/placement.ts`, `src/content/placement.json`)

**Produces:**
- `lexScore(items: { real: boolean; yes: boolean }[]): number` — média LexTALE de % acerto em palavras e em pseudopalavras (0–100). `lexLevel(score)`: <60 B1, <80 B2, senão C1.
- `LEVELS = ['A2','B1','B2','C1']`; `nextBlock(r: Partial<Record<Level, number>>): Level | null` — começa em B1, passa (≥0.7) sobe, falha sem nenhum passe desce, para quando não há para onde ir. `listeningLevel(r): string` — maior nível aprovado, ou 'A1'.
- `wpm(text, sec)`; `speakingLevel(wpm, acc): string` — <60 A2, <90 B1, <120 B2, senão C1; acc < 0.6 desce um.
- JSON: 40 itens lex (27 reais / 13 pseudo), 3 frases por nível de listening, 3 frases de leitura, 3 perguntas abertas.

- [ ] Testes em `src/core/placement.test.ts` (lexScore 100 / 50 sim-pra-tudo; nextBlock sequências; speakingLevel; conteúdo válido). FAIL → implementar → PASS.

### Task 3: Dados do dia (`src/data/db.ts`)

- `getPrefixed<T>(prefix)` (getEpisodeResults passa a usar); `bumpLog(patch: Partial<Record<'mined'|'speakSec'|'prompts', number>>)` atômico; `computeToday(now, mode)` → `{ reviews, pending, episode, log, status, upgraded }` e grava `status` quando melhora.
- Episode: minerar chama `bumpLog({ mined: 1 })`.
- `recognize(continuous = false)` em `stt.ts` para respostas livres.

### Task 4: Speak Out (`src/features/SpeakOut.tsx`, `src/content/speak.json`)

- ~20 prompts `{ id, level, q, pt, chunks[3] }` + 12 missões semanais `{ title, detail }`.
- Prompts: 3 (modo 40) ou 1 (modo 15) do dia, timer 60 s, `M` inicia/para; ao parar soma `speakSec` e `prompts`. Aba 4/3/2: recontar o episódio do dia em 4, 3 e 2 min.

### Task 5: Telas (Today, Progress, Placement, App, Review)

- Today: alternador 40/15 (`meta.mode`), loop com Revisão (limitada), Episódio (só 40), Speak Out; streak no topo; celebração quando o status do dia sobe; convite ao teste se não houver.
- Review: prop `limit`.
- Progress: streak + freezes, semana (7 pontos), metas semanais (5/7 dias, 30 frases, 30 min de fala, missão), trilha 90 dias, perfil do teste e reteste, heatmap de 12 semanas.
- Placement: intro → vocabulário (1 Conheço / 2 Não) → listening adaptativo (ditado, 0.9/1.0/1.1/1.2x) → speaking (se houver STT) → resultado; salva em `meta.placements` (lista).

### Task 6: Verificação

- `npm run build`, `npm test`; navegador 1440×900 e 375×812: Today 40/15, Speak Out com timer, Progresso, teste de nível até o resultado (speaking pulado sem mic).
