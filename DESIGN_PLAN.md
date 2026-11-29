# FluencyOS — Design Plan (v1.0, aprovado)

> Status: **aprovado em 2026-11-29**. Decisões finais na seção 10.

---

## 0. A tese do produto em uma frase

**Você já tem o inglês "no olho"; o FluencyOS transfere esse inglês para o ouvido e para a boca.**
O gargalo não é vocabulário — é que você conhece a *forma escrita* das palavras, mas não a *forma sonora real* (reduzida, ligada, rápida) e não tem *automatismo* para produzir frases sem montar na cabeça. Todo o app é desenhado contra esses dois gargalos.

---

## 1. O que eu entendi do seu perfil (alinhamento)

| Ponto | O que entendi |
|---|---|
| Nível | Leitura forte, vocabulário passivo amplo (provável B2–C1 em leitura) |
| Gargalo 1 | **Listening** em velocidade nativa — perde as palavras que "conhece" quando faladas rápido |
| Gargalo 2 | **Speaking** espontâneo — trava, traduz mentalmente, demora a formar frases |
| Ama | Anki / repetição espaçada — quer como pilar, não como enfeite |
| Quer | Abrir o app e saber **exatamente o que fazer hoje**, com metas diárias/semanais/mensais que puxam |
| Ritmo | Fluência conversacional "em poucos meses" → plano intensivo de ~90 dias |
| Dispositivos | Celular, tablet, notebook → PWA responsivo + sync fácil e gratuita |
| Visual | Dark mode premium, calmo, estilo Linear/Notion/Arc, micro-interações, zero poluição |
| Idioma | UI e feedback em português; todo o conteúdo de estudo em inglês |
| IA | Grátis por padrão (Web Speech API); Gemini opcional via API key |

---

## 2. Pesquisa: o que a ciência de SLA diz para o seu caso

Síntese da literatura consolidada de Aquisição de Segunda Língua aplicada ao perfil "leitor forte → falante/ouvinte travado":

1. **Os 4 strands de Paul Nation** — um programa equilibrado divide o tempo entre: input com foco no sentido, output com foco no sentido, estudo da língua (forma) e **desenvolvimento de fluência** (praticar o que já sabe, mais rápido). Seu perfil tem excesso do 3º e falta do 2º e 4º. → O método diário força os 4, com peso em output e fluência.
2. **Listening é decodificação, não só vocabulário (John Field)** — leitores fortes falham no *bottom-up*: não reconhecem palavras conhecidas na fala conectada (elisão, linking, weak forms: *"gonna", "whaddaya", "kinda", "I'd've"*). A cura é treino explícito de percepção: **ditado**, comparação lenta/normal e um módulo de **Connected Speech**.
3. **Ditado (dictation) e transcrição** — um dos exercícios mais eficazes para listening intensivo: força a percepção de cada palavra e revela exatamente onde o ouvido falha (o app mostra o diff palavra a palavra).
4. **Shadowing (Hamada, Kadota)** — repetir o áudio junto/logo após o nativo melhora percepção *e* prosódia. Combina listening + speaking num só exercício.
5. **Output Hypothesis (Merrill Swain)** — falar revela lacunas que ler nunca revela ("noticing the gap"). Precisa de produção forçada, não só reconhecimento.
6. **Skill Acquisition Theory (DeKeyser)** — conhecimento declarativo vira automático com **prática de recuperação rápida e repetida**. Por isso os cards de produção são *falados* e cronometrados, não só lidos.
7. **Abordagem Lexical / chunks (Michael Lewis)** — falantes fluentes montam frases com blocos prontos (*"the thing is…", "I was about to…", "it turns out that…"*). Os cards são **frases e chunks**, não palavras soltas.
8. **Técnica 4/3/2 (Nation & Maurice)** — falar sobre o mesmo tema em 4, 3 e 2 minutos aumenta velocidade e reduz pausas. Vira o exercício de fala livre.
9. **Repetição espaçada + recuperação ativa** — o melhor custo-benefício da memória. Uso o **FSRS** (algoritmo moderno do Anki, ~20–30% menos revisões que o SM-2 para a mesma retenção).
10. **Input compreensível em volume (Krashen) + i+1** — histórias e diálogos levemente acima do nível, primeiro sem texto, depois com.

**Conclusão pedagógica:** o dia ideal para você é *ouvido primeiro, boca sempre, texto por último*.

---

## 3. Benchmarking: o que roubar de cada um

| App | O que faz de genial | Como entra no FluencyOS |
|---|---|---|
| **Anki** | FSRS, controle total, cards infinitos | Motor SRS com FSRS; atalhos Espaço / 1-4; deck próprio editável |
| **Speak** | Você fala desde o 1º minuto; drills "diga isso" com IA | Cards de **produção falada** (PT → você fala em EN → reconhecimento de voz confere) |
| **LingQ** | Minerar palavras/frases desconhecidas de conteúdo real | Toque em qualquer frase do transcript → vira card com áudio ("**Mine**") |
| **Clozemaster** | Volume massivo de cloze em contexto | Cards de **cloze auditivo** (ouve a frase, completa a lacuna) |
| **ELSA Speak** | Feedback de pronúncia em nível de som | Score de pronúncia por palavra (reconhecimento de voz) + Gemini opcional para feedback detalhado |
| **Babbel** | Diálogos realistas e estruturados | Episódios de diálogo como espinha do listening |
| **Duolingo** | Loop de hábito: streak, metas, quests, celebração | Sistema de metas D/S/M, streak com "freeze", missões semanais, micro-celebrações |
| **Speechling** | Grava você vs. nativo, lado a lado | Shadowing com gravação (MediaRecorder) e playback A/B |
| **YouGlish** | Ouvir uma palavra em vídeos reais de nativos | Botão "Ouvir no mundo real" → abre YouGlish com a frase/chunk |

**A fusão:** um único fluxo diário guiado — *Revisar → Ouvir → Decodificar → Sombrear → Falar → Minerar* — em que cada etapa alimenta o deck SRS.

---

## 4. O Método Diário: "The Daily Loop" (~40 min padrão, ajustável)

O app abre direto na tela **Hoje**, com um único botão grande: **Começar sessão**. Cada bloco aparece em sequência, com barra de progresso.

| # | Bloco | Tempo | O que acontece | Strand |
|---|---|---|---|---|
| 1 | **Warm-up SRS** | 10 min | Cards devidos do FSRS. Tipos: *Listen-first* (ouve → entende → vira), *Cloze auditivo*, *Produção falada* (PT → fala EN) | Forma + Fluência |
| 2 | **Listening Episode** | 8 min | Diálogo/história do dia. 1ª escuta sem texto → 3 perguntas de compreensão → 2ª escuta | Input |
| 3 | **Decode (Ditado)** | 7 min | 5–8 trechos difíceis do episódio: ouve, digita, vê diff palavra a palavra. Erros de fala conectada viram dica ("*'want to' → 'wanna'*") | Forma (percepção) |
| 4 | **Shadowing** | 5 min | Frase a frase: ouve → repete → grava → compara A/B → score de reconhecimento | Fluência + pronúncia |
| 5 | **Speak Out** | 8 min | Prompts guiados com chunks do dia + **4/3/2** recontando o episódio. Com Gemini: roleplay conversacional com correções | Output |
| 6 | **Mine & Close** | 2 min | Revisa frases que você marcou → entram no deck. Resumo do dia + celebração | — |

**Regras inteligentes:**
- Se tem muitos cards atrasados, o bloco 1 é limitado (não deixa o SRS engolir o dia).
- Velocidade do áudio progride automaticamente: 0.85x → 1.0x → 1.15x conforme sua taxa de acerto no ditado.
- Dia corrido? **Modo 15 min** (SRS + Shadowing + 1 prompt de fala) conta para o streak.

**Formas dinâmicas extras (fora do loop, aba "Treinar"):**
- **Connected Speech Lab** — ~40 padrões de fala reduzida com pares lento/rápido.
- **Speed Ladder** — mesma frase em 0.75x / 1x / 1.25x / 1.5x, você sobe a escada.
- **Minimal Pairs** — *ship/sheep, live/leave, work/walk* (problemas típicos de brasileiros).
- **Rapid Fire** — 60 s respondendo perguntas curtas em voz alta (automatismo).
- **Free Talk (Gemini)** — conversa livre por voz sobre temas do seu interesse.

---

## 5. Teste de Proficiência (onboarding, ~15 min; reteste mensal)

| Seção | Formato | Mede |
|---|---|---|
| **Vocabulário passivo** | Teste sim/não de reconhecimento com pseudopalavras (estilo LexTALE), ~40 itens | Tamanho de vocabulário receptivo |
| **Listening** | Itens calibrados A2→C1, em velocidades crescentes: ditado curto + múltipla escolha de compreensão; adaptativo (sobe/desce de nível) | CEFR de listening + velocidade máxima compreendida |
| **Speaking** | (a) leitura em voz alta de 3 frases; (b) 3 perguntas para responder livremente por 30–45 s | Precisão de reconhecimento, palavras por minuto, pausas longas, variedade de chunks |

**Resultado:** perfil por habilidade (ex.: *Leitura C1 · Listening B1 · Speaking B1-*) e o ponto de partida do plano de 90 dias. Sem Gemini, o speaking usa métricas objetivas (WPM, pausas, % de palavras reconhecidas); com Gemini, ganha avaliação qualitativa (gramática, naturalidade).

---

## 6. Sistema de Metas

| Horizonte | Meta | Exemplo |
|---|---|---|
| **Diária** | Completar o Daily Loop (ou Modo 15 min) | ✓ Loop · 40 cards · 5 min falando |
| **Semanal** | Consistência + volume + 1 missão | 5/7 dias · 30 frases mineradas · 30 min de fala · Missão: "Explique seu trabalho em 2 min sem travar" |
| **Mensal** | Ganho medido no reteste | Listening B1 → B2 · compreender episódios a 1.0x · WPM falando 90 → 110 |

Mecânicas de engajamento (sem infantilizar): streak com 1 "freeze" por semana, anel de progresso diário, heatmap anual de estudo (estilo GitHub), trilha de 90 dias em fases (Decodificar → Automatizar → Conversar), celebração sutil (haptic + animação) ao fechar metas.

---

## 7. Conteúdo pronto no Dia 1

Tudo escrito originalmente para o app (sem material protegido), com inglês natural e coloquial real:

- **~600 cards** de frases/chunks de alta frequência conversacional, níveis A2–C1, com tradução PT e tags.
- **30 episódios** (diálogos e histórias curtas de 1–3 min) em contextos reais: trabalho, reuniões, viagens, small talk, restaurantes, problemas cotidianos, tecnologia.
- **~40 padrões de Connected Speech** com exemplos.
- **~60 prompts de fala** e missões semanais para 12 semanas.
- **Banco do teste de proficiência** calibrado.
- Áudio via TTS do navegador (vozes "Natural" do Edge/Chrome são muito boas); com Gemini, conteúdo novo pode ser gerado sob demanda.

> Limitação honesta: TTS não é um nativo gravado. Para expor você a vozes reais e variadas, o app liga cada chunk ao YouGlish (vídeos reais) e permite colar links/transcrições próprias para minerar.

---

## 8. Abordagens de arquitetura consideradas

| Abordagem | Prós | Contras |
|---|---|---|
| **A. PWA local-first** (React + Vite + TS, dados no IndexedDB, sync por arquivo/nuvem gratuita) ⭐ | Instantâneo, offline, grátis para sempre, sem login, dados seus | Sync não é "mágico" em tempo real sem um serviço externo |
| B. Next.js + Supabase (backend com login) | Sync automático real entre dispositivos | Login, backend para manter, limites do plano grátis, mais atrito e mais lento para construir |
| C. HTML único, JS puro | Simplicíssimo de hospedar | Não escala com esse volume de mecânicas, conteúdo e testes |

**Recomendação: A.** Atende "carregamento instantâneo", "grátis" e "sem atrito"; o sync fica como camada plugável (ver pergunta 1).

### Stack (decisão minha)
- **React 19 + TypeScript + Vite** — rápido, tipado, ecossistema maduro.
- **vite-plugin-pwa** — instalável no celular/tablet/notebook, funciona offline.
- **Dexie (IndexedDB)** — banco local robusto.
- **ts-fsrs** — algoritmo FSRS oficial em TypeScript.
- **CSS com design tokens próprios** (variáveis) + transições CSS — controle fino da estética e micro-interações sem dependência extra.
- **Web Speech API** (TTS + SpeechRecognition) + **MediaRecorder** (gravação para shadowing).
- **Gemini API opcional** — chamada direta do navegador com a sua key salva localmente.
- **Sync:** Exportar/Importar JSON (1 clique) + GitHub Gist privado via Personal Access Token (escopo `gist`), salvo só no aparelho.
- **Testes:** Vitest (lógica crítica) + verificação de fluxos no navegador em viewport mobile e desktop.
- **Hospedagem:** GitHub Pages ou Cloudflare Pages (HTTPS grátis — obrigatório para PWA e microfone no celular).

### Arquitetura
```
src/
  core/        # lógica pura e testada: fsrs, scheduler do Daily Loop, metas, scoring, diff de ditado, placement
  data/        # Dexie schema, repositórios, import/export, sync adapters
  content/     # conteúdo seed (JSON): cards, episódios, connected speech, prompts, banco do teste
  speech/      # wrappers TTS / STT / gravação, com fallbacks por navegador
  ai/          # adapter Gemini (opcional)
  features/    # today, session, review, listening, decode, shadowing, speak, train, test, goals, settings
  ui/          # design system: tokens, componentes, motion
```

### Design visual (proposta)
- Fundo grafite azulado (não preto puro), superfícies em camadas sutis, texto off-white, 1 cor de destaque.
- Tipografia: **Inter** (UI) + números tabulares; frases de estudo em tamanho generoso.
- Mobile: ações principais na metade inferior (zona do polegar), avaliação SRS em barra inferior.
- Desktop: atalhos — `Espaço` virar/ouvir, `1–4` avaliar, `R` repetir áudio, `S` alternar velocidade, `M` gravar, `Enter` confirmar.
- Movimento: transições de 150–250 ms, cards com flip/slide, feedback de acerto discreto e satisfatório; respeita "reduzir movimento".

---

## 9. Como vou construir e testar (fluxo Superpowers)

1. **Brainstorming** (agora) → alinhamento e aprovação deste design.
2. **Design final** com suas respostas + revisão por um "builder check" (um revisor lê o doc antes da implementação).
3. **writing-plans** → plano de implementação em tarefas pequenas e verificáveis.
4. **Repositório git** + branch isolada.
5. **Execução disciplinada por fases**, com **TDD** na lógica crítica:
   - **F1 Fundação + SRS:** design system, PWA shell, banco local, navegação, FSRS, tela de revisão com atalhos e TTS, Exportar/Importar JSON, primeiro lote de cards.
   - **F2 Listening:** episódios, Ditado com diff, Shadowing com gravação, Connected Speech, fallback de microfone.
   - **F3 Rotina:** teste de proficiência, gerador do Daily Loop (40 min / 15 min), metas D/S/M, streak com freeze, trilha de 90 dias.
   - **F4 Conteúdo + nuvem:** conteúdo seed completo, Sync via Gist, Gemini (Free Talk e correções), polimento.
6. **Verificação a cada fase**: testes passando, checagem no navegador em 375 px e 1440 px, auditoria PWA.
7. **Code review** ao fim de cada fase → correções → próxima fase.

---

## 10. Decisões finais

**Suas (2026-11-29):**
1. **Sync:** local-first; Exportar/Importar JSON em 1 clique como padrão + Sync opcional via GitHub Gist com Personal Access Token nas Configurações. Sem backend.
2. **Ritmo:** Daily Loop de ~40 min + Modo Rápido de 15 min que preserva o streak; metas diárias, semanais e plano de 90 dias com flexibilidade (1 freeze/semana).
3. **Visual:** dark mode grafite azulado, fonte limpa, números tabulares, zero poluição; atalhos `Espaço`, `1–4`, `R`, `S`, `M` no notebook; controles na parte inferior no celular.
4. **Áudio/IA:** Web Speech API como base gratuita, com aviso claro e alternativa (digitar / autoavaliar) quando o navegador limitar o microfone; campo para API key do Gemini nas Configurações ativa Free Talk e correções.
5. **Ferramentas:** instalar Node.js LTS e Git no notebook para manter a stack aprovada.

**Minhas (pode corrigir):**
- **Cor de destaque:** índigo suave (`#7C8CFF`), verde para acerto, âmbar para atenção.
- **Sotaque:** americano como padrão (voz configurável).
- **Temas do conteúdo:** trabalho e reuniões, tecnologia, viagens, small talk e vida cotidiana.
- **Hospedagem:** GitHub Pages, configurada na Fase 4 (até lá roda localmente).
- **Cortes deliberados:** Speed Ladder e Rapid Fire viram modos das telas existentes, não telas novas; sem biblioteca de animação.
- **Sem modo claro** na v1.
