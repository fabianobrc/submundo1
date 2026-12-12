# Changelog — Rei do Submundo (Overhaul Fases 0 a 4)

## Fase 0 — Higiene do Projeto
- Remoção do conflito de dependência do `esbuild` no `package.json`, adição de `react-is` e remoção de dependências não utilizadas no código (`@google/genai`, `express`, `dotenv`).
- Ativação de `"strict": true` em `tsconfig.json` sem uso de `any` ou `@ts-ignore`.
- Atualização de `vite.config.ts` substituindo `__dirname` por `import.meta.dirname`.
- Adição de `.aistudio/` ao `.gitignore`.
- Conversão das ilustrações de `src/assets/images/` para WebP e adição de `loading="lazy"` nos retratos fora da tela inicial.

## Fase 1 — Arquitetura, Determinismo e Testes
- Modularização de `src/utils/gameEngine.ts` em módulos coesos em `src/engine/` (`rng.ts`, `helpers.ts`, `fim-de-jogo.ts`, `economia.ts`, `financas.ts`, `politica.ts`, `ia-rivais.ts`, `espionagem.ts`, `combate.ts`, `eventos.ts`, `save.ts`, `turnos.ts`, `meta.ts`, `index.ts`).
- Decomposição de `advanceWeek` em passos puros nomeados e eliminação de efeitos colaterais em `evaluateEndConditions`, com `<React.StrictMode>` ativado em `src/main.tsx`.
- Substituição de `Math.random()` por `SeededRng` (Mulberry32) persistido em `rngState` e exibição da `Seed` na tela de fim de jogo.
- Migração de saves legados para a chave **v9** (`rei_do_submundo_save_v9_engine`) via `migrateGameState`.
- Criação da suíte Vitest em `src/engine/__tests__/gameEngine.test.ts` e do simulador headless `scripts/simulate.ts`.

## Fase 2 — Balanceamento & Caminhos de Vitória
- Rebalanceamento da economia de negócios, manutenção, passivo de Calor policial e defesa anti-snowball por tamanho de império.
- Progressão de ações semanais (`3 -> 4 -> 5` conforme territórios e respeito).
- Adição das condições de vitória **Império Financeiro** (`victory_financial`) e **Hegemonia Política** (`victory_political`), além de barra compacta de progresso dos 4 caminhos de vitória no HUD.

## Fase 3 — Loop "Só Mais um Turno" & Rejogabilidade
- **Objetivos Semanais**: 3 objetivos dinâmicos por semana com recompensa em Caixa, Respeito e redução de Calor.
- **Eventos em Cadeia e Jackpots**: +42 novos eventos em `src/data/engagementData.ts`, incluindo 6 eventos encadeados com consequência após ~8 semanas e 4 eventos raros de alto impacto.
- **Capítulos Narrativos de Facção**: 20 capítulos (4 por facção jogável) com bônus de progressão e modal dedicado no HUD.
- **Desafio Diário, Modo Caos, Loja de Legado & 32 Conquistas**: seed diária fixa (`DESAFIO-AAAA-MM-DD`), ranking local, 7 vantagens permanentes no Legado, 32 conquistas e estatísticas detalhadas por facção.
- **Cartão Compartilhável de Fim de Campanha**: gráfico lazy de Caixa/Patrimônio vs Calor, destaque do Momento Mais Épico e botão "Copiar Resumo".

## Fase 4 — Feedback Tátil, Áudio, Acessibilidade, Mobile & Bundle
- **Indicadores Flutuantes & Vibração Tátil**: deltas instantâneos no HUD, anel de captura no mapa e tremor sutil de combate respeitando o modo **Movimento Reduzido**.
- **Áudio por Categorias**: controles independentes para Interface, Combate e Caixa em `src/utils/soundFx.ts`.
- **Atalhos & Desfazer**: suporte a `Espaço` (avançar/fechar modal de resultado) e `1–4` (alternar abas principais), além de **Desfazer (1 passo)** dentro da semana atual e indicador `"Salvo agora"`.
- **Mapa Otimizado & Mobile (390px)**: nós SVG memoizados (`TerritoryNode`), arraste e zoom por pinça no toque e gaveta inferior móvel para ações rápidas do setor.
- **Code Splitting**: separação de chunks via `React.lazy` + `GameWorkspace` e `rolldownOptions.output.codeSplitting`, reduzindo o bundle inicial para ~102 kB.

## Tabela Comparativa de Simulação (`scripts/simulate.ts`, 30 partidas/célula = 570 partidas)

| Bot | Dificuldade | Antes (Vitórias %) | Antes (Med. Sem) | Depois (Vitórias %) | Depois (Med. Sem) |
| --- | --- | --- | --- | --- | --- |
| passivo | iniciante | 0.0% | — | 0.0% | 201 |
| passivo | veterano | 0.0% | — | 0.0% | 148 |
| passivo | implacavel | 0.0% | — | 0.0% | 87 |
| expansionista | iniciante | 0.0% | 6 (Calor) | 96.7% | 72 |
| expansionista | veterano | 0.0% | 6 (Calor) | 80.0% | 77 |
| expansionista | implacavel | 0.0% | 6 (Calor) | 50.0% | 91 |
| economico | iniciante | 0.0% | — (Calor) | 96.7% | 71 |
| economico | veterano | 0.0% | — (Calor) | 83.3% | 74 |
| economico | implacavel | 0.0% | — (Calor) | 43.3% | 88 |

**Por Facção (Veterano — Pós-overhaul):**
- Comando do Morro: Exp 60.0% · Eco 100.0% (Med. Vitória 72 sem.)
- Liga da Zona Oeste: Exp 86.7% · Eco 70.0% (Med. Vitória 79 sem.)
- Força Tática Metropolitana: Exp 86.7% · Eco 83.3% (Med. Vitória 79 sem.)
- Cúpula da Contravenção: Exp 86.7% · Eco 63.3% (Med. Vitória 74 sem.)
- Sindicato do Crédito: Exp 56.7% · Eco 90.0% (Med. Vitória 72 sem.)
- Integridade: 570/570 partidas com 0 `NaN`, 0 invariantes quebradas e 0 eventos inválidos.
