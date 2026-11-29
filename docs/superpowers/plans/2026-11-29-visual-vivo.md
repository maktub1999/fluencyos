# Visual vivo + personalização Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** fazer Hoje/Progresso parecerem vivos (saudação por estado, anel do dia, trilha, chama, contadores, barras, confete) e adicionar "Seu app" em Ajustes (nome, cor, cards novos/dia, metas da semana).

**Architecture:** lógica pura em `src/core/prefs.ts` (tipo, padrões, cores, `greet`); preferências em `meta['prefs']` (IndexedDB → backup/Gist); cor aplicada trocando 3 variáveis CSS no `<html>`; animações em CSS puro, desligadas por `prefers-reduced-motion`.

**Tech Stack:** React 19, TypeScript, Dexie, Vitest. Nenhuma dependência nova.

**Spec:** `docs/superpowers/specs/2026-11-29-visual-vivo-design.md`

## Global Constraints
- Interface em PT-BR; nenhuma dependência nova.
- Nenhuma animação > 400 ms no caminho do estudo; tudo some com `prefers-reduced-motion` (tokens.css já zera `--med`).
- Preferências só em `meta` (entram no backup); sem chave/tokens nelas.
- Effects React sempre com chaves (`scrollTo`/`scrollIntoView` devolvem Promise neste navegador).

## Review Focus
- Usuário sem `prefs` salvo (instalação antiga) → padrões (nome vazio, azul, 20/dia, metas 5/30/30), sem erro.
- Backup antigo sem `prefs` importado → mesmos padrões.
- Nome com espaços/vazio → saudação sem vírgula pendurada.
- Cor escolhida persiste depois de recarregar (aplicada no boot, antes da primeira tela).
- Confete aparece só na transição para "dia fechado" (`upgraded`), não a cada abertura.

---

### Task 1: núcleo de preferências e saudação
**Files:** Create `src/core/prefs.ts`, `src/core/prefs.test.ts`.
**Produces:**
- `interface Prefs { name: string; accent: AccentId; newPerDay: 10|20|30; goals: { days: number; mined: number; speakMin: number } }`
- `DEFAULT_PREFS: Prefs` = `{ name: '', accent: 'blue', newPerDay: 20, goals: { days: 5, mined: 30, speakMin: 30 } }`
- `ACCENTS: Record<AccentId, { label: string; accent: string; accent2: string; soft: string }>` com ids `blue` (valores atuais de tokens.css), `green`, `amber`, `pink`, `violet`.
- `withDefaults(p: Partial<Prefs> | null): Prefs` (mescla rasa + `goals` mesclado).
- `greet(hour: number, left: string[], total: number, name: string): { title: string; sub: string }`, onde `left` são rótulos do que falta ("a revisão", "o episódio", "o Speak Out").

- [ ] Teste: `greet(8, ['a revisão','o Speak Out'], 2, 'Ana')` → title `Bom dia, Ana.`, sub `Bora começar o dia.`; `greet(15, ['o Speak Out'], 3, '')` → title `Boa tarde.`, sub `Falta só o Speak Out.`; `greet(20, ['o episódio','o Speak Out'], 3, '')` → sub `1 de 3 feito. Continue assim.`; `greet(21, [], 3, 'Ana')` → title `Dia fechado, Ana!`; `greet(2, ['a revisão'], 2, '  ')` → title `Madrugada de estudo.` (nome só espaços = sem nome); `withDefaults(null)` == DEFAULT_PREFS; `withDefaults({ goals: { days: 7 } } as any).goals` == `{ days: 7, mined: 30, speakMin: 30 }`; todos os ACCENTS têm `accent` em `#rrggbb`.
- [ ] Rodar `npx vitest run src/core/prefs.test.ts` → FAIL (módulo não existe).
- [ ] Implementar. Regras: hora < 5 → "Madrugada de estudo"; < 12 Bom dia; < 18 Boa tarde; senão Boa noite. Nada feito → sub "Bora começar o dia."; 1 faltando → "Falta só X."; vários → "N de T feito(s). Continue assim."; tudo feito → title "Dia fechado[, nome]!", sub "Até amanhã. Seu streak está garantido."
- [ ] Rodar → PASS. Commit `feat: preferências e saudação por estado do dia`.

### Task 2: preferências ligadas ao app + "Seu app" em Ajustes
**Files:** Modify `src/data/db.ts` (`getPrefs(): Promise<Prefs>` = `withDefaults(await getMeta('prefs', null))`, `setPrefs(p: Prefs)`; `computeToday` usa `prefs.newPerDay` e devolve `prefs`); Create `src/ui/theme.ts` (`applyAccent(id: AccentId): void` escreve `--accent`, `--accent-2`, `--accent-soft` em `document.documentElement.style`); Modify `src/App.tsx` (boot: `getPrefs().then(p => applyAccent(p.accent))` no mesmo `Promise.all`); Modify `src/features/Settings.tsx` (seção "Seu app" primeiro: input nome (salva no blur/Enter), 5 bolinhas de cor (radio, aria-label com o nome da cor), select cards novos 10/20/30, 3 inputs numéricos de metas com min 1); Modify `src/features/Progress.tsx` (`WEEK_GOALS` → `prefs.goals`).
- [ ] Teste em `src/data/backup.test.ts` (já usa fake-indexeddb): `computeToday` com `setPrefs({...DEFAULT_PREFS, newPerDay: 10})` numa base nova → `queue.length === 10`; sem prefs → 20.
- [ ] Rodar → FAIL. Implementar. Rodar suíte inteira → PASS. Commit `feat: Seu app em Ajustes (nome, cor, cards/dia, metas)`.

### Task 3: Hoje vivo
**Files:** Create `src/ui/Ring.tsx` (`Ring({ value, total })`: SVG 64px, arco com `stroke-dasharray`, texto "v/t" no centro, `role="img"` + aria-label "v de t etapas"), `src/ui/CountUp.tsx` (`CountUp({ to, suffix? })`: conta de 0 até `to` em ~600 ms via `requestAnimationFrame`; com reduced-motion mostra direto); Modify `src/features/Today.tsx` (h1 = `greet().title`, parágrafo `greet().sub`; Ring no hero; linha da trilha "Dia N de 90 · fase" com barra (mesma conta de Progress: `trackPosition(doneDays - (hoje feito ? 1 : 0))`); chip do streak com 🔥 e classe `is-lit` quando hoje está feito; stats com CountUp); `src/ui/app.css`.
- [ ] Verificação visual (sem lógica nova além de `greet`, já testada): navegador 375×812 e desktop, sem erros no console.
- [ ] Commit `feat: Hoje vivo (saudação, anel, trilha, chama, contadores)`.

### Task 4: movimento
**Files:** `src/ui/app.css`, `src/features/Today.tsx`, `src/features/Progress.tsx`.
- Barras (`.progress span`, `.track-seg > span`, barra da trilha em Hoje) crescem ao montar: `animation: grow 700ms var(--ease)` com `transform-origin: left` e `scaleX(0)→1`.
- Item do loop concluído: o ponto vira ✓ com `pop`.
- Chama `is-lit`: pulso suave (2 vezes, não infinito).
- Confete: quando `s.upgraded`, renderiza `<div className="confetti" aria-hidden>` com 24 `<i>` de cores/posições/atrasos por CSS custom properties, some em 1.6 s (fora do caminho: `pointer-events:none`).
- Tudo dentro de `@media (prefers-reduced-motion: reduce)` → `animation: none`.
- [ ] Verificação no navegador (forçar `upgraded` via estado dev não é necessário: completar o modo 15 min como na Fase 3). Commit `feat: movimento (barras, check, chama, confete)`.

### Task 5: verificação final
- [ ] `npm test`, `npm run build` verdes; navegador mobile e desktop: Hoje, Progresso, Ajustes (trocar cor, nome, metas, recarregar e conferir persistência). Ledger + resumo.
