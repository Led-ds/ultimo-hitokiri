# Relatório do laboratório de combate (M0)

## Resumo
- Avanço do M0: 25%  (média das 8 tarefas pelo % de cada uma)
- Última atualização: 2026-12-07 15:03
- Link de teste: (ainda não publicado — previsto para a Tarefa 8)

## Tarefas
| # | Tarefa | Status | % concluído | Horas gastas (estimativa) |
| --- | --- | --- | --- | --- |
| 1 | Criar projeto TypeScript + Vite + testes | Concluída | 100% | 0,25 h |
| 2 | Laço de jogo e câmera | Concluída | 100% | 0,40 h |
| 3 | Controles de toque: analógico + 3 botões | A fazer | 0% | — |
| 4 | Máquina de estados de Ren | A fazer | 0% | — |
| 5 | Guarda inimigo com aviso de ataque + boneco de treino | A fazer | 0% | — |
| 6 | Postura, congelamento no impacto e tremor | A fazer | 0% | — |
| 7 | Teste de visual sumi-e com Ren e o guarda | A fazer | 0% | — |
| 8 | Publicar o link de teste do laboratório | A fazer | 0% | — |

## Diário (mais recente primeiro)
### 2026-12-07 — Tarefa 2: Laço de jogo e câmera
- O que foi feito:
  - Criado `src/core/clock.ts` (`FixedStepClock`) com acumulador de passo fixo em 60 Hz (`16,67 ms`), limite de delta máximo (`100 ms`), pausa limpa e medição de FPS.
  - Criado `src/core/scene.ts` (`Scene`, `SceneManager`) e `src/core/gameLoop.ts` (`GameLoop`) com `requestAnimationFrame` e pausa automática via `visibilitychange`.
  - Criado `src/rendering/camera.ts` (`Camera2D`) com zoom adaptativo para telas largas, preenchimento inferior para controles de toque e suporte a tremor de tela.
  - Criado `src/rendering/viewport.ts` (`ViewportController`) com rotação automática para paisagem via CSS (`.rot.rotated`), opção de desligar e `devicePixelRatio` limitado a 2.
  - Criada cena inicial `src/scenes/combatLabScene.ts` e painel de depuração compacto `src/ui/debugPanel.ts` (botão `DEP` no canto superior direito com FPS, postura, estado, janela de aparo e opção de rotação).
  - Adicionados testes unitários em `tests/clock.test.ts`.
- Decisões tomadas e por quê:
  - Reaproveitado o padrão de `.rot.rotated` e `toLocalDelta` de `O Guardião Relutante.html`, separado em módulo próprio (`ViewportController`) para evitar acoplamento.
  - Limitado `devicePixelRatio` em 2 para manter 60 fps estáveis em celulares intermediários com telas de alta densidade.
- Problemas encontrados:
  - No teste do tremor da câmera, o último passo produzia `-0` quando a magnitude zerava; corrigido retornando imediatamente ao encerrar `shakeRemainingMs`.
- Testes: `npm test` (7/7 passando em `tests/config.test.ts` e `tests/clock.test.ts`), `npm run typecheck` e `npm run build` sem erros.
- Desempenho medido (quadros por segundo, onde): Ainda sem medição no navegador (medição prevista após montar a cena jogável).
- Arquivos principais alterados:
  - `src/core/clock.ts`, `src/core/scene.ts`, `src/core/gameLoop.ts`
  - `src/rendering/camera.ts`, `src/rendering/viewport.ts`
  - `src/scenes/combatLabScene.ts`, `src/ui/debugPanel.ts`
  - `src/main.ts`, `src/style.css`, `tests/clock.test.ts`
- Como testar (passo a passo para o Alex no celular):
  - Ainda sem link publicado. Localmente no computador: `npm run dev`, abrir no navegador, clicar em `DEP` no canto superior direito para ver FPS e alternar a opção "Girar paisagem"; trocar de aba pausa o relógio sem salto ao voltar.
- Próximo passo: Tarefa 3 — Controles de toque (analógico horizontal à esquerda + 3 botões Corte, Guarda e Esquiva à direita, Pointer Events multitoque e entrada unificada com teclado).

### 2026-12-07 — Tarefa 1: Criar projeto TypeScript + Vite + testes
- O que foi feito:
  - Inicializado repositório Git na branch `main` e criado `.gitignore`.
  - Configurado projeto com Vite, TypeScript em modo `strict` e Vitest, sem dependências externas extras.
  - Criada a estrutura de pastas prevista (`src/core`, `src/input`, `src/combat`, `src/entities`, `src/rendering`, `src/scenes`, `src/ui`, `tests`).
  - Criado o arquivo central `src/combat/config.ts` com todos os valores iniciais da especificação.
  - Criada tela inicial mínima em Canvas 2D e suíte de testes inicial (`tests/config.test.ts`).
- Decisões tomadas e por quê:
  - `base: './'` no `vite.config.ts` para compatibilidade com GitHub Pages.
  - `environment: 'node'` no Vitest para manter a lógica de combate independente de Canvas e DOM.
- Problemas encontrados:
  - Nenhum problema técnico após instalação dos pacotes.
- Testes: `npm test` (2/2 passando), `npm run typecheck` e `npm run build` sem erros.
- Desempenho medido (quadros por segundo, onde): Não aplicável nesta tarefa.
- Arquivos principais alterados:
  - `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `.gitignore`, `index.html`, `src/style.css`, `src/main.ts`, `src/combat/config.ts`, `tests/config.test.ts`
- Como testar (passo a passo para o Alex no celular):
  - Ainda sem link publicado. Localmente: `npm run dev` e abrir no navegador.
- Próximo passo: Tarefa 2 — Laço de jogo e câmera.

## Pendências para o Alex
- Nenhuma até o momento.

## Avaliação do visual (tarefa 7)
- (A ser preenchida ao concluir a Tarefa 7.)
