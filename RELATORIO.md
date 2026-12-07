# Relatório do laboratório de combate (M0)

## Resumo
- Avanço do M0: 87.5%  (média das 8 tarefas pelo % de cada uma)
- Última atualização: 2026-12-07 15:15
- Link de teste: (em preparação na Tarefa 8)

## Tarefas
| # | Tarefa | Status | % concluído | Horas gastas (estimativa) |
| --- | --- | --- | --- | --- |
| 1 | Criar projeto TypeScript + Vite + testes | Concluída | 100% | 0,25 h |
| 2 | Laço de jogo e câmera | Concluída | 100% | 0,40 h |
| 3 | Controles de toque: analógico + 3 botões | Concluída | 100% | 0,50 h |
| 4 | Máquina de estados de Ren | Concluída | 100% | 0,65 h |
| 5 | Guarda inimigo com aviso de ataque + boneco de treino | Concluída | 100% | 0,70 h |
| 6 | Postura, congelamento no impacto e tremor | Concluída | 100% | 0,60 h |
| 7 | Teste de visual sumi-e com Ren e o guarda | Concluída | 100% | 0,80 h |
| 8 | Publicar o link de teste do laboratório | A fazer | 0% | — |

## Diário (mais recente primeiro)
### 2026-12-07 — Tarefa 7: Teste de visual sumi-e com Ren e o guarda
- O que foi feito:
  - Criado `src/rendering/sumieCharacter.ts` com recortes articulados desenhados em código (cabeça, tronco, braços, katana e pernas) em silhueta preta de alto contraste (`#171717` / `#4B4B4B`), animados por poses-chave interpoladas (`lerpPose`).
  - Diferenciação clara por silhueta: Ren esguio com coque e fita esvoaçante; Guarda mais largo com chapéu cônico *jingasa*. A pose de aviso de ataque do Guarda (`TELEGRAPH`, 600 ms) ergue a espada bem alto atrás da cabeça com tronco aberto, legível só pela silhueta, somada ao brilho vermelho (`#A52B2B`) na ponta da lâmina.
  - Criado `src/rendering/inkEffects.ts` com rastro de espada em pincelada acompanhando a ponta da lâmina (tinta preta no leve, vermelho `#A52B2B` no pesado e nos golpes inimigos), manchas/respingos de tinta no impacto e anel de impacto no aparo/quebra de guarda.
  - Criado `src/rendering/environment.ts` com fundo em papel claro (`#E8E4D9`) com fibras sutis e montanhas/shoji em aguada pré-renderizados em canvas auxiliar (cache estático para não pesar por quadro), chão de tábuas de madeira, boneco de treino estilo *makiwara* com braço articulado e chuva leve apenas visual (55 traços inclinados).
  - Integrado tudo na `CombatLabScene` e registrada avaliação do visual abaixo.
- Decisões tomadas e por quê:
  - Pré-renderizar o papel + montanhas + madeira em um `HTMLCanvasElement` fora da tela (`bgCache`) reduz o custo do fundo a um único `drawImage` por quadro, protegendo os 60 fps em celulares intermediários.
  - Limitar os respingos de tinta a um máximo de 90 partículas ativas e o rastro da espada a 14 amostras evita picos de coleta de lixo (GC).
- Problemas encontrados:
  - Não foi possível conectar ao Chrome local via DevTools remoto neste ambiente (`DevToolsActivePort` ausente), portanto a leitura real de FPS no navegador fica pendente de conferência direta pelo Alex no painel `DEP`.
- Testes: `npm test` (28/28 passando em 6 arquivos), `npm run typecheck` e `npm run build` (bundle JS total de 59,53 kB / 16,11 kB gzip) sem erros.
- Desempenho medido (quadros por segundo, onde): Não foi possível medir em navegador real neste ambiente (Chrome DevTools remoto indisponível); o orçamento de desenho foi mantido leve (fundo em cache, 55 gotas de chuva, <= 90 partículas de tinta, DPR limitado a 2) e o FPS ao vivo pode ser conferido no botão `DEP`.
- Arquivos principais alterados:
  - `src/rendering/sumieCharacter.ts`, `src/rendering/inkEffects.ts`, `src/rendering/environment.ts`
  - `src/scenes/combatLabScene.ts`
- Como testar (passo a passo para o Alex no celular):
  - Abrir o link (a ser publicado na Tarefa 8) ou rodar `npm run dev` localmente; observar a silhueta de Ren vs Guarda (chapéu *jingasa* e espada erguida no aviso de 600 ms), os rastros de pincelada nos golpes, os respingos de tinta no impacto e abrir o botão `DEP` para conferir o FPS em tempo real.
- Próximo passo: Tarefa 8 — Configurar workflow do GitHub Actions para GitHub Pages, publicar o link de teste (ou preparar tudo e registrar pendência caso o repositório remoto ainda não exista) e finalizar a seção "Entrega do M0".

### 2026-12-07 — Tarefa 6: Postura, congelamento no impacto e tremor
- O que foi feito:
  - Criado `src/combat/combatWorld.ts` (`CombatWorld`), concentrando toda a resolução de combate (Ren, Guarda, Boneco, postura, golpe final e `hitstopFramesRemaining`) sem qualquer dependência de Canvas/DOM.
  - Implementado congelamento exato por quadros no impacto (`2` quadros no golpe leve, `4` no golpe pesado, `4` no aparo perfeito e `4` no golpe final/quebra de guarda) e emissão de eventos de tremor de tela (`4 px` por `150 ms`).
  - Atualizada `CombatLabScene` para disparar `camera.triggerShake`, acompanhar o ponto focal do duelo, mostrar avisos flutuantes (`APARO!`, `PESADO!`, `GUARDA QUEBRADA!`, `GOLPE FINAL!`) e desenhar HUD minimalista em paleta sumi-e (5 corações de Ren com suporte a dano fracionado da defesa, barra de postura de Ren e vida + postura do Guarda).
  - Adicionados testes unitários em `tests/combatWorld.test.ts` validando os quadros exatos de congelamento, tremor e postura.
- Decisões tomadas e por quê:
  - Extrair `CombatWorld` para `src/combat/` manteve 100% das regras de impacto e congelamento testáveis no Vitest em ambiente Node, enquanto a cena apenas consome `CombatEvent` para efeitos visuais e câmera.
- Problemas encontrados:
  - Ajuste de tipagem explícita `CombatEvent[]` em `tests/combatWorld.test.ts` por conta do `strict` do TypeScript.
- Testes: `npm test` (28/28 passando em 6 arquivos de teste), `npm run typecheck` e `npm run build` sem erros.
- Desempenho medido (quadros por segundo, onde): Medição prevista na Tarefa 7 com o visual sumi-e completo rodando no navegador.
- Arquivos principais alterados:
  - `src/combat/combatWorld.ts`, `src/scenes/combatLabScene.ts`, `src/main.ts`, `tests/combatWorld.test.ts`
- Como testar (passo a passo para o Alex no celular):
  - Ainda sem link publicado. Localmente: acertar golpes leves e pesados no Guarda para sentir o congelamento de 2 vs 4 quadros e o tremor de 4 px; aparar golpes do Guarda para somar +25 na postura até encher a barra de 100 e finalizar com o golpe final durante o atordoamento de 1,5 s.
- Próximo passo: Tarefa 7 — Visual sumi-e com recortes articulados desenhados por código para Ren e o Guarda (poses-chave interpoladas com pose de ataque legível só pela silhueta), rastro de espada em pincelada, manchas de tinta no impacto, cenário de papel + chão de madeira + chuva leve visual, e avaliação honesta no relatório.

### 2026-12-07 — Tarefa 5: Guarda inimigo com aviso de ataque + boneco de treino
- O que foi feito:
  - Criado `src/entities/guard.ts` (`GuardEntity`) com IA completa em máquina de estados (`APPROACH`, `SPACING`, `GUARDING`, `TELEGRAPH`, `ATTACK_ACTIVE`, `RECOVERY`, `RETREAT`, `STAGGER`, `STUNNED`, `DEAD`), aviso de ataque de `600 ms`, chance de combo de 2 golpes, recuo automático quando a postura passa de `70`, atordoamento de `1,5 s` abrindo golpe final quando a postura chega a `100`, vida equivalente a 6 golpes leves e renascimento após `3 s`.
  - Criado `src/combat/parryEvaluator.ts` (`evaluateParryTiming`) e `src/entities/trainingDummy.ts` (`TrainingDummyEntity`): boneco de treino que não ataca de verdade, exibe o dano de cada golpe recebido (`-1 (leve)` / `-2 (pesado)`) e dispara um ataque falso periódico com aviso de `600 ms`, classificando tentativas de aparo como `"perfeito"`, `"cedo"` ou `"tarde"` com diferença em milissegundos.
  - Integrados Guarda e Boneco na `CombatLabScene` e postura do Guarda no painel `DEP`.
  - Adicionados 7 testes unitários em `tests/combatEntities.test.ts`.
- Decisões tomadas e por quê:
  - Incluído o estado `GUARDING` no Guarda (ativado após receber 2 golpes leves seguidos) para dar utilidade real à quebra de guarda do golpe pesado de Ren.
  - Na avaliação do boneco, a janela de `"perfeito"` corresponde a `[-parryWindowMs, +20 ms]` em relação ao instante do impacto, espelhando exatamente a janela real da máquina de estados de Ren (com 20 ms de tolerância após o impacto).
- Problemas encontrados:
  - Corrigido import relativo em `src/entities/guard.ts` (`../combat/config`) e ajustado passo exato no teste do aviso de 600 ms.
- Testes: `npm test` (25/25 passando em 5 arquivos de teste), `npm run typecheck` e `npm run build` sem erros.
- Desempenho medido (quadros por segundo, onde): Ainda sem medição no navegador (prevista após Tarefa 6 e 7).
- Arquivos principais alterados:
  - `src/combat/parryEvaluator.ts`, `src/entities/guard.ts`, `src/entities/trainingDummy.ts`
  - `src/scenes/combatLabScene.ts`, `src/main.ts`, `tests/combatEntities.test.ts`
- Como testar (passo a passo para o Alex no celular):
  - Ainda sem link publicado. Localmente: ir até o boneco à esquerda para testar golpes (ver o dano) e treinar aparo no ataque falso com aviso vermelho (ver "PERFEITO/CEDO/TARDE" em ms); ir à direita para enfrentar o Guarda, aparar seus golpes com aviso de 600 ms e quebrar sua postura.
- Próximo passo: Tarefa 6 — Postura, congelamento no impacto (4 quadros no pesado e aparo, 2 no leve), tremor de tela (4 px por 150 ms), HUD mínimo de corações/postura e eventos de combate testáveis.

### 2026-12-07 — Tarefa 4: Máquina de estados de Ren
- O que foi feito:
  - Criado `src/combat/posture.ts` (`PostureGauge`) com barra de 0–100, atraso de 2 s sem dano e recuperação exata de 10 pontos/s.
  - Criado `src/combat/renStateMachine.ts` (`RenStateMachine`) com todos os 10 estados (`IDLE`, `MOVING`, `ATTACK_LIGHT` 1/2/3, `ATTACK_HEAVY`, `GUARD`, `PARRY`, `DODGE`, `RECOVERY`, `STAGGER`, `DEAD`), tabela explícita de interrupções (`REN_INTERRUPTION_MATRIX`), fases de golpe (`startup` e `active`), janela de aparo ajustável, esquiva com invulnerabilidade e recarga, e resolução de ataques recebidos.
  - Criado `src/entities/ren.ts` (`RenEntity`) integrando posição, vida (5 corações) e máquina de estados sem depender do Canvas.
  - Conectado Ren à `CombatLabScene` e ao `DebugPanel` (exibindo estado em tempo real e postura de Ren).
  - Adicionados 7 testes unitários completos em `tests/renStateMachine.test.ts`.
- Decisões tomadas e por quê:
  - Durante `RECOVERY` dos golpes leves 1 e 2, é permitido encadear o próximo golpe do combo, além de cancelar em `DODGE` ou `PARRY` para dar responsividade no celular; já durante `startup` e `active` o golpe fica comprometido (interrompível apenas por `STAGGER` ou `DEAD`).
  - Após um aparo perfeito bem-sucedido dentro de `PARRY`, Ren pode contra-atacar imediatamente com `ATTACK_LIGHT`.
- Problemas encontrados:
  - Ajuste fino na fronteira dos 2000 ms de `PostureGauge.update` para recuperar apenas a fração de tempo estritamente posterior ao atraso, garantindo precisão independente do `dtMs`.
- Testes: `npm test` (18/18 passando em `config`, `clock`, `input` e `renStateMachine`), `npm run typecheck` e `npm run build` sem erros.
- Desempenho medido (quadros por segundo, onde): Ainda sem medição no navegador (prevista após montar a cena completa com inimigo e efeitos).
- Arquivos principais alterados:
  - `src/combat/posture.ts`, `src/combat/renStateMachine.ts`, `src/entities/ren.ts`
  - `src/scenes/combatLabScene.ts`, `src/main.ts`, `tests/renStateMachine.test.ts`
- Como testar (passo a passo para o Alex no celular):
  - Ainda sem link publicado. Localmente: andar com analógico/teclado, testar combo de 3 toques em `Corte`/`J`, segurar 300 ms para golpe pesado, tocar `Guarda`/`K` para abrir janela de aparo ou segurar para defender, e tocar `Esquiva`/`L`; conferir o estado ao vivo no painel `DEP`.
- Próximo passo: Tarefa 5 — Guarda inimigo (perseguição, distância, aviso claro de 600 ms, combo de 2 golpes, recuo acima de 70 de postura e renascimento após 3 s) e boneco de treino (dano por golpe + ataque falso periódico para treino de aparo com feedback "perfeito", "cedo" ou "tarde" em ms).

### 2026-12-07 — Tarefa 3: Controles de toque: analógico + 3 botões
- O que foi feito:
  - Criado o formato único de comandos (`src/input/types.ts`) e o processador puro `src/input/commandBuffer.ts` com buffer de tolerância de `100 ms` e distinção entre toque rápido (ataque leve) e segurar `300 ms` (ataque pesado).
  - Criado `src/input/keyboardInput.ts` (`← →` / `A D`, `J`, `K`, `L`) e `src/input/touchControls.ts` com analógico exclusivamente horizontal à esquerda e 3 botões (`Corte`, `Guarda`, `Esquiva`) à direita, todos a pelo menos `24 px` das bordas e `env(safe-area-inset-*)`.
  - Implementado multitoque sem perda via Pointer Events (`pointerId` + `setPointerCapture` por controle) e `touch-action: none`, respeitando a rotação CSS para paisagem via `toLocalDelta`.
  - Criada a fachada `src/input/inputManager.ts` e botão no painel `DEP` para mostrar/ocultar os controles de toque no desktop.
  - Adicionados testes unitários em `tests/input.test.ts`.
- Decisões tomadas e por quê:
  - O ataque leve dispara ao soltar `Corte`/`J` antes de `300 ms`, enquanto o pesado dispara imediatamente ao completar `300 ms` (com anel visual vermelho de carregamento). Isso evita disparar um golpe leve acidental antes de um golpe pesado.
  - Controles de toque aparecem automaticamente em telas sensíveis ao toque (`pointer: coarse` ou primeiro toque) e podem ser alternados manualmente no painel `DEP` para testes no computador.
- Problemas encontrados:
  - Nenhum.
- Testes: `npm test` (11/11 passando em `config`, `clock` e `input`), `npm run typecheck` e `npm run build` sem erros.
- Desempenho medido (quadros por segundo, onde): Ainda sem medição no navegador (prevista após montar o combate completo).
- Arquivos principais alterados:
  - `src/input/types.ts`, `src/input/commandBuffer.ts`, `src/input/keyboardInput.ts`, `src/input/touchControls.ts`, `src/input/inputManager.ts`
  - `src/main.ts`, `src/scenes/combatLabScene.ts`, `src/style.css`, `tests/input.test.ts`
- Como testar (passo a passo para o Alex no celular):
  - Ainda sem link publicado. Localmente: abrir o painel `DEP`, clicar em "Mostrar/ocultar toque" se estiver no computador, arrastar o analógico horizontal à esquerda e tocar/segurar `Corte`, `Guarda` e `Esquiva` simultaneamente (multitoque). No teclado: `A/D` ou setas, `J`, `K`, `L`.
- Próximo passo: Tarefa 4 — Máquina de estados de Ren (`IDLE`, `MOVING`, `ATTACK_LIGHT` 1/2/3, `ATTACK_HEAVY`, `GUARD`, `PARRY`, `DODGE`, `RECOVERY`, `STAGGER`, `DEAD`), tabela de interrupções e testes exaustivos sem Canvas.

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
- **Desenho por código serve?** **Sim para prototipagem rápida, testes de combate (M0/M1) e até um MVP estilizado minimalista**, mas **com limitações claras para o jogo final** se a ambição for riqueza de vestes, expressividade dramática e chefes memoráveis.
- **Por quê:**
  - *Pontos fortes do desenho por código*: zero peso de download (bundle total ~16 kB gzip), nitidez perfeita em qualquer resolução/DPR, iteração instantânea nos tempos de pose (ajustar `startupMs` ou ângulo de aviso leva segundos), e leitura de silhueta muito limpa para o combate (o *jingasa* do Guarda e a espada erguida no aviso de 600 ms se destacam bem no fundo papel `#E8E4D9`).
  - *Limitações*: recortes geométricos simples transmitem bem ritmo e distância, mas carecem de textura orgânica de pincel seco (*kasure*), dobras naturais de tecido no *haori/hakama* e peso anatômico nos golpes mais dramáticos (especialmente golpe final e chefes).
- **Recomendação:** Manter recortes articulados por código (ou evoluir para um rig 2D simples com partes desenhadas em estilo pincelada/SVG/PNG) até fechar o equilíbrio de combate com os 5 testadores; para a fase de produção visual (M2+), migrar os personagens principais e chefes para **sprites desenhados em estilo sumi-e** (ou recortes rasterizados de alta resolução com pincelada real), mantendo rastro de espada, respingos de tinta e chuva gerados por código.
