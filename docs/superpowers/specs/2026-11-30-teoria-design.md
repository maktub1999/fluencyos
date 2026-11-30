# Teoria — design (aprovado em 2026-11-30)

## Por quê
O usuário (brasileiro) não entende a fala rápida e não vê os conceitos por trás das frases. Quer um estudo "verticalizado" da teoria, com mapas mentais intuitivos para celular, variações de tempos verbais, formação de palavras e exemplos de tudo.

## O que é
- Nova 5ª aba **Teoria** com 5 trilhas em ordem: Fala rápida (~8), Tempos verbais (~12), Phrasal verbs (~10), Chunks (~5), Formação de palavras (~6).
- Lição: regra em 2–3 linhas, **mapa mental** (árvore vertical; tocar num galho mostra significado, exemplo e 🔊), exemplos com 🔊 e tradução, erro comum do brasileiro, botão "✓ Lida".
- Progresso: meta `theory:<id>` = true; cada trilha mostra lidas/total.
- Conteúdo escrito no app (JSON em `src/content/theory/`), carregado só quando a aba abre (componente lazy), precacheado pelo SW.

## Abordagens
- **Escolhida:** aba própria com trilhas e lições escritas no app.
- Menor (recusada): seção dentro de Treinar só com Fala rápida e Tempos verbais.
- Gerada pela Gem (recusada): sem offline e sem qualidade estável.

## Fora do escopo
Testes no fim da lição, mandar exemplos ao deck, ligar a folha 💡 à lição relacionada.

## Restrições
UI em português; exemplos em inglês com `lang="en"`; funciona offline; mapa legível em 375 px.
