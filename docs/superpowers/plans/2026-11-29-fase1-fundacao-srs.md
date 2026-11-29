# FluencyOS Fase 1 — Fundação + SRS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** PWA instalável, dark mode premium, com deck de cards em inglês já populado, revisão FSRS com áudio TTS e atalhos, e backup Exportar/Importar JSON.

**Architecture:** SPA React sem roteador (estado de aba simples). Lógica pura em `src/core/` testada com Vitest; persistência em IndexedDB via Dexie em `src/data/`; áudio em `src/speech/`. Conteúdo seed em JSON importado no primeiro uso.

**Tech Stack:** Vite + React 19 + TypeScript, Dexie 4, ts-fsrs, vite-plugin-pwa, Vitest (+ fake-indexeddb nos testes de dados).

**Spec:** `DESIGN_PLAN.md`

## Global Constraints

- UI, orientações e feedback em **português**; todo material de estudo em **inglês**.
- Dark mode grafite azulado; destaque `#7C8CFF`; acerto verde; atenção âmbar; fonte Inter com `font-variant-numeric: tabular-nums`.
- Atalhos no notebook: `Espaço` virar/ouvir, `1–4` avaliar, `R` repetir áudio, `S` alternar velocidade, `M` gravar (M fica para a Fase 2).
- Celular: ações principais na metade inferior da tela; navegação por barra inferior.
- Transições 150–250 ms; respeitar `prefers-reduced-motion`.
- Sem biblioteca de animação, sem roteador, sem backend.
- Sotaque padrão `en-US`.

## Review Focus

1. **Navegador sem `speechSynthesis` ou sem vozes en-*** → a revisão funciona só com texto e mostra aviso discreto; nada quebra. (Task 4)
2. **Arquivo de backup inválido, de outra versão ou corrompido** → importação recusada com mensagem em PT, dados atuais intactos. (Task 3)
3. **Atalhos disparando enquanto o foco está num input** (ex.: Ajustes) → atalhos ignorados quando o alvo é input/textarea. (Task 4)
4. **Zero cards devidos** → tela de conclusão com próxima revisão, não tela vazia. (Task 4)
5. **Volume de novos cards no primeiro dia** (deck inteiro é "novo") → limite de 20 novos/dia; o resto fica para os próximos dias. (Task 2)

---

### Task 1: Scaffold, design system e app shell

**Files:**
- Create: projeto Vite `react-ts` na raiz; `vite.config.ts` (PWA + Vitest), `src/main.tsx`, `src/App.tsx`, `src/ui/tokens.css`, `src/ui/app.css`, `src/ui/Shell.tsx`, `public/icon.svg`
- Create: `.gitignore`, git init

**Interfaces:**
- Produces: `type Tab = 'today' | 'review' | 'train' | 'progress' | 'settings'`; `<Shell tab onTab>{children}</Shell>` — sidebar ≥ 900 px, barra inferior abaixo disso.

- [ ] Step 1: `npm create vite@latest . -- --template react-ts`, instalar `dexie ts-fsrs` e dev `vite-plugin-pwa vitest fake-indexeddb`.
- [ ] Step 2: Configurar PWA (manifest: name "FluencyOS", `theme_color`/`background_color` = fundo, `display: standalone`, ícone SVG) e `test.environment = 'node'`.
- [ ] Step 3: Tokens CSS (fundo, superfícies 1–3, borda, texto 1–3, destaque, ok, warn, raios, espaçamentos, durações) e Shell com 5 abas (Hoje, Revisar, Treinar, Progresso, Ajustes); Treinar e Progresso mostram "Em breve — Fase 2/3".
- [ ] Step 4: `npm run build` → sem erros. Commit `feat: scaffold, design system e shell`.

### Task 2: Motor SRS (FSRS)

**Files:**
- Create: `src/core/srs.ts`, `src/core/srs.test.ts`

**Interfaces:**
- Produces:
  - `type Rating = 1 | 2 | 3 | 4` (Errei, Difícil, Bom, Fácil)
  - `interface StudyCard { id: string; en: string; pt: string; kind: 'listen' | 'produce'; level: string; tags: string[]; srs: import('ts-fsrs').Card; introducedOn?: string }`
  - `rate(card: StudyCard, rating: Rating, now: Date): StudyCard`
  - `buildQueue(cards: StudyCard[], now: Date, newPerDay = 20, introducedToday = 0): StudyCard[]` — devidos primeiro (mais atrasados antes), depois novos até o limite.
  - `nextDue(cards: StudyCard[]): Date | null`

- [ ] Step 1: Testes: `rate(..., 3)` em card novo agenda `due > now`; `rate(..., 1)` agenda antes de `rate(..., 4)`; `buildQueue` com 50 novos retorna 20; com `introducedToday = 15` retorna 5 novos; devidos vêm antes dos novos; card com `due` no futuro não entra; `nextDue([])` é `null`.
- [ ] Step 2: `npx vitest run src/core/srs.test.ts` → FAIL.
- [ ] Step 3: Implementar com `fsrs()` / `createEmptyCard` do ts-fsrs (`enable_fuzz: false` nos testes via parâmetro padrão do módulo).
- [ ] Step 4: Testes → PASS. Commit `feat: motor SRS com FSRS`.

### Task 3: Banco local, seed e backup

**Files:**
- Create: `src/data/db.ts`, `src/data/backup.ts`, `src/data/backup.test.ts`, `src/content/cards.json`

**Interfaces:**
- Consumes: `StudyCard`, `createEmptyCard`.
- Produces:
  - `db` (Dexie `FluencyDB`): `cards: Table<StudyCard, string>`, `reviews: Table<{ id?: number; cardId: string; rating: Rating; at: number }>`, `meta: Table<{ key: string; value: unknown }, string>`
  - `ensureSeeded(): Promise<void>` — popula `cards.json` só se `cards` estiver vazio.
  - `interface Backup { app: 'FluencyOS'; version: 1; exportedAt: string; cards: StudyCard[]; reviews: ...[]; meta: ...[] }`
  - `exportBackup(): Promise<Backup>`; `parseBackup(raw: string): Backup` (lança `Error` com mensagem PT); `importBackup(b: Backup): Promise<void>` (transação: limpa e regrava; datas do `srs` revividas como `Date`).
- Conteúdo: ~120 cards de frases/chunks conversacionais (A2–C1), metade `listen`, metade `produce`, temas: trabalho/reuniões, tecnologia, viagens, small talk, cotidiano.

- [ ] Step 1: Testes (fake-indexeddb): export → import → cards iguais e `srs.due instanceof Date`; `parseBackup('{')` lança "Arquivo inválido"; `parseBackup` de JSON com `app` diferente ou `version` ≠ 1 lança; import falho mantém dados anteriores; `ensureSeeded` duas vezes não duplica.
- [ ] Step 2: Rodar → FAIL. Step 3: Implementar. Step 4: Rodar → PASS.
- [ ] Step 5: Commit `feat: banco local, seed e backup JSON`.

### Task 4: Áudio e tela de revisão

**Files:**
- Create: `src/speech/tts.ts`, `src/features/Review.tsx`, `src/features/Today.tsx`, `src/features/Settings.tsx`, `src/ui/useHotkeys.ts`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `buildQueue`, `rate`, `nextDue`, `db`, `exportBackup`, `parseBackup`, `importBackup`.
- Produces:
  - `ttsAvailable(): boolean`; `speak(text: string, rate?: number): void` (escolhe voz `en-US`, preferindo nomes com "Natural"/"Google"/"Neural"; cancela fala anterior).
  - `useHotkeys(map: Record<string, () => void>)` — ignora eventos com alvo input/textarea/contentEditable.

Comportamento:
- **listen:** frente = botão de áudio grande (toca ao abrir); verso = EN + PT.
- **produce:** frente = PT + "Diga em inglês em voz alta"; verso = EN e toca áudio.
- `Espaço`: frente → vira; verso → repete áudio. `1–4` avaliam (só no verso). `R` repete. `S` alterna 1.0x ↔ 0.8x (mostra chip).
- Celular: barra inferior fixa com "Mostrar resposta" e depois 4 botões (Errei/Difícil/Bom/Fácil) com intervalo previsto.
- Fim da fila: "Sessão concluída", total revisado e data da próxima revisão.
- Hoje: saudação, contagem de devidos/novos, botão primário "Começar revisão".
- Ajustes: Exportar (download `fluencyos-backup-AAAA-MM-DD.json`), Importar (input file + confirmação), velocidade padrão.

- [ ] Step 1: Implementar; `npm run build` sem erros; `npx vitest run` verde.
- [ ] Step 2: Verificar no navegador em 375×812 e 1440×900: revisar 3 cards por atalhos e por toque, exportar e reimportar, recarregar e conferir progresso mantido.
- [ ] Step 3: Commit `feat: revisão com áudio, atalhos, hoje e ajustes`.
