# Fase 4 — Conteúdo, sync por Gist, Gemini, publicação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Mais conteúdo sem perder progresso, sincronização entre aparelhos pelo GitHub Gist, conversa livre e correções com Gemini (opcional), e um workflow para publicar no GitHub Pages.

**Architecture:** `ensureSeeded` passa a acrescentar cards novos do seed a decks existentes. `src/data/gist.ts` (REST do GitHub, gist secreto com o backup JSON) e `src/data/gemini.ts` (REST do Gemini, resposta em JSON). Segredos (token e chave) ficam em `localStorage`, fora do backup. Tela nova `FreeTalk`; Speak Out ganha transcrição + correção quando há chave.

**Tech Stack:** o mesmo; `fetch` nativo; nenhuma dependência nova.

**Spec:** `DESIGN_PLAN.md` §7 (conteúdo), §8 (sync), §10 (decisões 1 e 4).

## Global Constraints

- Sem backend; GitHub Gist com Personal Access Token (escopo `gist`) informado em Ajustes.
- Gemini opcional: sem chave, tudo continua funcionando.
- Token e chave nunca entram no backup exportado nem em URLs.
- Interface em português, material em inglês.

## Review Focus

1. Dois aparelhos: enviar do aparelho B sem ter baixado o progresso do A não pode apagar o A em silêncio.
2. Token inválido, sem internet, limite do Gemini — mensagem clara em português, nada quebra.
3. Backup grande (> 1 MB) no Gist vem truncado na API — ler o `raw_url`.
4. Atualização do app com cards novos — progresso dos antigos intacto.
5. Chave/token não vazam no arquivo de backup.

### Task 1: Seed mescla em decks existentes
- [ ] Teste `src/data/db.test.ts`: deck existente com card alterado e outro ausente → `ensureSeeded()` devolve o ausente e mantém o alterado. FAIL → implementar → PASS.

### Task 2: Gist (`src/data/gist.ts`)
- `pushGist(token, { force })`, `pullGist(token)`, `remoteStatus(token)`; `lastSync` em localStorage.
- [ ] Teste com `fetch` simulado: push recusa quando o Gist é mais novo que `lastSync` (sem `force`); pull lê `raw_url` quando truncado.
- Ajustes: token, Enviar, Baixar (com confirmação). Envio automático ao sair de uma sessão; aviso em Hoje quando o Gist tem progresso mais novo.

### Task 3: Gemini (`src/data/gemini.ts`, `FreeTalk.tsx`, Speak Out)
- `askJson<T>(key, system, turns, schema)`; erros 400/403/429 em PT.
- Free Talk: microfone (M) ou texto → resposta falada + versão mais natural da sua frase + dica em PT; soma tempo de fala.
- Speak Out: com chave + reconhecimento, mostra o que foi entendido e "Corrigir com Gemini".

### Task 4: Conteúdo
- +240 cards (360), +8 episódios (16), +20 prompts (40). Testes de conteúdo atualizados.

### Task 5: Publicação
- `.github/workflows/deploy.yml` (GitHub Pages). Não publico nada: o usuário cria o repositório e faz o push.

### Task 6: Verificação
- build, testes, navegador desktop + mobile: Ajustes (campos, erros sem rede/token), Free Talk sem chave e com chave inválida, Treinar.
