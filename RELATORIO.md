# M1 — Infraestrutura do app

## Resumo
- Avanço do M1: 100% (5 de 5 tarefas concluídas)
- Última atualização: 2026-12-07 23:24
- Link de teste: https://led-ds.github.io/ultimo-hitokiri/

## Tarefas
| # | Tarefa | Status | % concluído | Horas gastas (estimativa) |
| --- | --- | --- | --- | --- |
| 1 | Menus, pausa e Ajustes | Concluída | 100% | 0,55 h |
| 2 | Salvamento e código de salvamento | Concluída | 100% | 0,55 h |
| 3 | PWA: manifesto, service worker, instalação e offline | Concluída | 100% | 0,65 h |
| 4 | Rotação automática e áreas seguras do iPhone | Concluída | 100% | 0,40 h |
| 5 | Contador de acessos anônimo | Concluída | 100% | 0,35 h |

## Diário (mais recente primeiro)
### 2026-12-07 — Tarefa 5: Contador de acessos anônimo
- O que foi feito:
  - Criado `src/app/analytics.ts` (`AnonymousAnalytics`, `isDoNotTrackEnabled`, `buildGoatCounterEventUrl`) integrado ao **GoatCounter** (sem cookies, sem script externo e sem nenhum dado pessoal).
  - Lê o código do site de `VITE_GOATCOUNTER_CODE`; quando vazio, permanece 100% desligado (zero requisições). Respeita `navigator.doNotTrack`, `window.doNotTrack` e `Global Privacy Control`.
  - Instrumentados os 6 eventos anônimos em `src/main.ts` e `src/scenes/verticalSliceScene.ts`: `app_open`, `play_start`, `duel_reached`, `slice_finished`, `feedback_opened` e `app_installed`.
  - Adicionados 3 testes unitários em `tests/analytics.test.ts`.
- Testes: `npm test` (74/74 passando em 20 suítes), `npm run typecheck` e `npm run build` sem erros.
- Arquivos principais alterados:
  - `src/app/analytics.ts`, `src/scenes/verticalSliceScene.ts`, `src/main.ts`, `tests/analytics.test.ts`

### 2026-12-07 — Tarefa 4: Rotação automática e áreas seguras do iPhone
- O que foi feito:
  - Revisados os novos menus (`app-menu-layer`, `title-panel`, `menu-card`, `pause-trigger`, `sound-toggle`, `update-banner`) com respeito integral a `env(safe-area-inset-*)` nas laterais e rolagem interna suave em telas baixas/instaladas (`-webkit-overflow-scrolling: touch`, `max-height: calc(100% - 8px)`).
  - Ampliado `playwright.config.ts` e `e2e/iphone-safari.spec.ts` para rodar nos dois perfis WebKit (`iPhone 13 landscape` e `iPhone 13` em pé com rotação automática `.rot.rotated`), validando manifesto PWA, recarga real **offline** (`context.setOffline(true)`), anti-zoom em `Guarda`, ocultação dos controles fora da luta e gerando capturas do menu inicial, pausa e Ajustes em paisagem e em pé (`menu-inicial.png`, `pausa.png`, `ajustes.png`, `menu-inicial-em-pe.png`, `pausa-em-pe.png`, `ajustes-em-pe.png`, além de `duelo.png`, `escolha.png` e `tela-final.png`).
- Testes: `npm test` (71/71 passando em 19 suítes), `npm run typecheck` e `npm run build` sem erros; execução WebKit completa prevista no push final do M1.
- Arquivos principais alterados:
  - `src/style.css`, `playwright.config.ts`, `e2e/iphone-safari.spec.ts`

### 2026-12-07 — Tarefa 3: PWA: manifesto, service worker, instalação e offline
- O que foi feito:
  - Instalado e configurado `vite-plugin-pwa` em `vite.config.ts`: manifesto com `name: "O Último Hitokiri"`, `short_name: "Hitokiri"`, `display: "fullscreen"` (com `display_override: ["fullscreen", "standalone"]`), `orientation: "landscape"`, cores `#171717` / `#E8E4D9`, `start_url` e `scope` em `/ultimo-hitokiri/`.
  - Criado script `scripts/generateIcons.mjs` (Node puro, sem imagens de terceiros) gerando os ícones PNG a partir da silhueta da cabeça e coque do Ren pintado sobre o papel `#E8E4D9`: `icon-192.png`, `icon-512.png`, `icon-192-maskable.png`, `icon-512-maskable.png` e `apple-touch-icon-180.png` (referenciado em `index.html`).
  - Configurado Service Worker (`generateSW`, `registerType: 'prompt'`) com precache completo do jogo (`17` entradas / `214,52 KiB`), `NetworkFirst` para navegação (`index.html`) e cache versionado pelo hash do commit (`cleanupOutdatedCaches: true`).
  - Criado `src/app/pwaManager.ts` com aviso discreto **"Nova versão disponível · Atualizar"**, integração com o botão **Verificar atualização** nos Ajustes e convite de instalação exibido somente após terminar a fatia vertical (com fluxos específicos para Android/Chrome via `beforeinstallprompt`, iPhone/Safari com instrução ilustrada e navegador interno do Instagram/WhatsApp com botão **Copiar link**, sempre com opção **"Agora não"**).
  - Adicionados testes unitários em `tests/pwaManager.test.ts`.
- Testes: `npm test` (71/71 passando em 19 suítes), `npm run typecheck` e `npm run build` (gerando `dist/manifest.webmanifest` e `dist/sw.js`) sem erros.
- Arquivos principais alterados:
  - `vite.config.ts`, `index.html`, `scripts/generateIcons.mjs`, `public/icons/*.png`, `src/app/pwaManager.ts`, `src/vite-env.d.ts`, `src/main.ts`, `src/style.css`, `tests/pwaManager.test.ts`, `package.json`, `package-lock.json`

### 2026-12-07 — Tarefa 2: Salvamento e código de salvamento
- O que foi feito:
  - Criado `src/app/saveManager.ts` (`SaveManager`, `migrateSaveData`, `encodeSaveCode`, `decodeSaveCode`, `createIndexedDbMirror`):
    - Objeto único salvo com versão de formato (`schemaVersion: 2`), progresso (`completedJourneys`, `completedStages`), escolhas (`escolhas.j1_sasaki` e futuras), recordes (`bestDuelReactionMs`, `fastestClearMs`, `totalCompletions`) e ajustes.
    - Espelhamento automático em `localStorage` (`uh.save.v1`) e `IndexedDB` (`ultimo_hitokiri_db`), carregando sempre a cópia mais recente (`updatedAtMs`) para proteger o progresso contra limpeza do Safari.
    - Migração transparente de dados pré-M1 (`escolhas.j1_sasaki`, `uh.settings.v1`) e de formato v1 para v2.
    - **Código de salvamento** em Ajustes (`UH1-<base64url>.<checksum FNV-1a>`): **Copiar código** gera o texto curto e **Colar código** valida integridade e recusa códigos corrompidos/inválidos com mensagem clara.
  - Adicionados 3 testes unitários em `tests/saveManager.test.ts` (salvar/carregar cópia mais recente, migração v1→v2, código válido e recusa de código adulterado/inválido).
- Testes: `npm test` (68/68 passando em 18 suítes), `npm run typecheck` e `npm run build` sem erros.
- Arquivos principais alterados:
  - `src/app/saveManager.ts`, `src/scenes/verticalSliceScene.ts`, `src/main.ts`, `tests/saveManager.test.ts`

### 2026-12-07 — Tarefa 1: Menus, pausa e Ajustes
- O que foi feito:
  - Criada a cena de tela inicial `src/scenes/titleScene.ts` (ponte na chuva com Ren pintado ao fundo) e os overlays em `src/ui/appMenus.ts` no estilo do jogo (papel `#E8E4D9`, tinta `#171717`, vermelho `#A52B2B` só no botão principal, botões grandes para o polegar):
    - **Tela inicial:** título *O Último Hitokiri* em pincelada, **Jogar** (ou **Continuar** quando há progresso), **Ajustes** e **Sobre**.
    - **Pausa:** botão discreto `II` no canto durante a luta (e `Esc`/`P` no computador) com **Continuar**, **Reiniciar**, **Ajustes** e **Menu inicial**, pausando jogo e som de verdade.
    - **Ajustes** (`src/app/settingsStore.ts`): volumes separados de música e efeitos (`musicBusGain` e `sfxBusGain` em `src/audio/soundEngine.ts`), efeitos de filme (Normal/Reduzido), janela de aparo (Acessível 300 ms / Padrão 220 ms / Veterano 150 ms), controles na tela (Automático/Sempre/Nunca), girar para paisagem em pé (Ligado/Desligado) e botão **Verificar atualização** (conectado ao Service Worker na Tarefa 3).
    - **Sobre:** versão (hash do commit), créditos (*Desenvolvido por Alex Soares*), aviso histórico/ficcional e aviso de contador de acessos anônimo.
  - Painel `DEP` agora só aparece com `?debug=1` na URL.
  - Adicionados testes unitários em `tests/appSettings.test.ts`.
- Testes: `npm test` (65/65 passando em 17 suítes), `npm run typecheck` e `npm run build` sem erros.
- Arquivos principais alterados:
  - `src/app/settingsStore.ts`, `src/audio/soundEngine.ts`, `src/input/touchControls.ts`, `src/scenes/titleScene.ts`, `src/ui/appMenus.ts`, `src/main.ts`, `src/style.css`, `tests/appSettings.test.ts`

## Pendências para o Alex (M1)
- **Conta GoatCounter (`VITE_GOATCOUNTER_CODE`):** criar uma conta gratuita em https://www.goatcounter.com/, escolher o código do site (ex.: `ultimo-hitokiri`) e cadastrar `VITE_GOATCOUNTER_CODE` nas variáveis do repositório (**Settings → Secrets and variables → Actions → Variables**) para ativar o contador anônimo no próximo deploy. Até lá, ele permanece completamente desligado.
- **Confirmação em iPhone físico instalado (Tela de Início):** validar no aparelho real a instalação via *Compartilhar → Adicionar à Tela de Início*, o modo tela cheia sem barra do Safari e a abertura offline no modo avião.

## Entrega do M1
- **Link publicado:** https://led-ds.github.io/ultimo-hitokiri/ *(depuração: `?debug=1` · galeria: `?stage=gallery` · questionário: `?stage=feedback`)*
- **Workflow / artefato WebKit (`capturas-iphone-webkit`):** https://github.com/Led-ds/ultimo-hitokiri/actions/runs/47970665615
- **O que funciona (validado por 74 testes unitários em 20 suítes + E2E Playwright WebKit em `iPhone 13` paisagem e em pé):**
  - **Menus, pausa e Ajustes:** tela inicial com Ren pintado na ponte sob chuva (*O Último Hitokiri*, **Jogar**/**Continuar**, **Ajustes**, **Sobre**), pausa real de jogo e som (`II` na tela / `Esc` ou `P` no PC), ajustes persistidos (volumes separados de música/efeitos, efeitos de filme, janela de aparo, controles na tela, rotação automática e verificar atualização), painel `DEP` restrito a `?debug=1`.
  - **Salvamento e código de salvamento:** objeto único versionado (`schemaVersion: 2`) salvo em `localStorage` + cópia em `IndexedDB` escolhendo sempre a mais recente, migração automática de v1/pré-M1 e código portátil `UH1-<base64url>.<checksum>` em Ajustes com validação de integridade.
  - **PWA completo e offline:** manifesto válido (`O Último Hitokiri` / `Hitokiri`, `fullscreen` + `standalone`, `landscape`), 5 ícones PNG gerados por script a partir do Ren pintado (`192`, `512`, `maskable` e Apple `180`), Service Worker com precache completo (`215,82 KiB`) e `NetworkFirst` em navegação, aviso de nova versão e convite de instalação pós-jogo (Android/Chrome, iPhone/Safari e navegador interno do Instagram/WhatsApp com *Copiar link*). **Recarga offline validada no WebKit (`context.setOffline(true)`).**
  - **Rotação automática e áreas seguras:** validados em WebKit paisagem (`844x390` / `805x368`) e em pé (`390x844` com `.rot.rotated`), com anti-zoom no botão `Guarda` (`visualViewport.scale === 1`).
  - **Contador de acessos anônimo:** GoatCounter sem cookies pronto em `src/app/analytics.ts` com os 6 eventos anônimos e respeito a `Do Not Track`, aguardando apenas `VITE_GOATCOUNTER_CODE`.
- **Capturas geradas no WebKit (salvas em `docs/capturas/`):**
  - Paisagem (`844x390` / `805x368`): `menu-inicial.png`, `pausa.png`, `ajustes.png`, `duelo.png`, `escolha.png`, `tela-final.png`
  - Em pé com rotação automática (`390x844`): `menu-inicial-em-pe.png`, `pausa-em-pe.png`, `ajustes-em-pe.png`
- **O que falta:**
  - Ativar `VITE_GOATCOUNTER_CODE` nas variáveis do repositório quando o Alex criar a conta do GoatCounter.
  - Conferir a instalação e o modo offline em um iPhone físico (as validações até aqui foram feitas em Playwright WebKit no GitHub Actions, não em aparelho físico).

---

# M0.2 — Visual de Ren e controles de PC

## Resumo
- Avanço: 100% (5 de 5 tarefas concluídas)
- Última atualização: 2026-12-07 20:58
- Link de teste: https://led-ds.github.io/ultimo-hitokiri/ (Galeria de Poses: https://led-ds.github.io/ultimo-hitokiri/?stage=gallery · Questionário com dados de exemplo: https://led-ds.github.io/ultimo-hitokiri/?stage=feedback)

## Tarefas
| # | Tarefa | Status | % concluído | Horas gastas (estimativa) |
| --- | --- | --- | --- | --- |
| 1 | Teste visual de Ren em peças pintadas | Concluída | 100% | 0,55 h |
| 2 | Controles de teclado e mouse no PC | Concluída | 100% | 0,45 h |
| 3 | Visual pintado do Sasaki e do guarda | Concluída | 100% | 0,55 h |
| 4 | Questionário dos testadores no jogo | Concluída | 100% | 0,55 h |
| 5 | Corrigir zoom do iPhone e sobreposição dos controles | Concluída | 100% | 0,60 h |

## Diário (mais recente primeiro)
### 2026-12-07 — Tarefa 5: Corrigir zoom do iPhone e sobreposição dos controles
- Problema relatado pelo 1º testador (iPhone Safari, paisagem `805x368`, versão `7135ff5`): zoom acidental ao tocar rapidamente no botão `Guarda`, layout que não recompunha, controles de toque aparecendo por cima da tela final e largada queimada no duelo.
- O que foi feito:
  - **Camadas anti-zoom no iPhone:** atualizado `index.html` (`maximum-scale=1, user-scalable=no, viewport-fit=cover`), aplicado `touch-action: none`, `position: fixed`, `height: 100dvh`, `overscroll-behavior: none` e bloqueio de seleção/highlight no `src/style.css` (`touch-action: manipulation` nos botões de telas/overlays), e bloqueio em JS para `gesturestart`/`gesturechange`/`gestureend`, `dblclick` (`src/rendering/viewport.ts`) e `touchend` com `{ passive: false }` nos botões de luta e analógico (`src/input/touchControls.ts`) sem afetar os Pointer Events.
  - **Recomposição por `visualViewport`:** `ViewportController` agora escuta `resize`, `orientationchange`, `visualViewport.resize` e `visualViewport.scroll`, recompondo `.app` e o canvas a partir de `visualViewport.width`/`height` (e `offsetLeft`/`offsetTop` se `visualViewport.scale > 1`) e respeitando `env(safe-area-inset-*)` nas laterais em paisagem.
  - **Controles de toque somente durante a luta:** `TouchControls` passou a exigir `enabled && gameplayActive` (controlado via `input.setContext('combat' | 'menu_or_card')`), garantindo que os botões de luta apareçam **apenas** em `BRIDGE_GUARDS`, `REFLEX_DUEL`, `BOSS_FIGHT` (e no Laboratório M0) e fiquem ocultos em cartelas, fala final, escolha, questionário, tela final (`?stage=end`) e Galeria de Poses.
  - **Duelo de reflexo mais claro:** adicionada fase inicial `INTRO` de `2 s` exibindo *"Espere o sinal vermelho e toque em Corte"* (ou *"aperte J ou clique"* no PC), período inicial de `500 ms` ignorando toques residuais, regra estrita de que **só Corte conta** durante a espera (Guarda, Esquiva e analógico são ignorados sem queimar a largada), e registro separado no questionário (`"queimou com Corte"` e quantidade de toques ignorados).
  - **Playwright WebKit no GitHub Actions:** atualizado `.github/workflows/deploy-pages.yml` para rodar `npx playwright install --with-deps webkit` e `npx playwright test` (`e2e/iphone-safari.spec.ts`) **antes do deploy**, publicando `docs/capturas/` como artefato `capturas-iphone-webkit` e bloqueando o deploy caso o teste falhe.
- O que foi testado e onde:
  - **Vitest (Node):** `npm test` (**63/63 testes passando** em 16 suítes), `npm run typecheck` e `npm run build` (`42,25 kB` gzip) sem erros.
  - **Playwright WebKit (motor Safari) no GitHub Actions (`ubuntu-latest`, run `#47950572354`):** **PASSOU** (`iPhone 13 landscape` e `805x368`). Validado automaticamente:
    1. Dois toques rápidos no botão `Guarda` durante o duelo mantiveram `visualViewport.scale === 1` e dimensões de `#app` inalteradas.
    2. Controles de toque visíveis durante o duelo e **ocultos** na cena da escolha e na tela final (`805x368`).
    3. Botões `Poupar`, `Golpe final`, `Responder pesquisa (< 1 min)` e `Jogar de novo` 100% dentro da área visível sem corte nem sobreposição.
  - **Capturas reais geradas no WebKit (inspecionadas e salvas no repositório + artefato `capturas-iphone-webkit` do workflow `#47950572354`):**
    - `docs/capturas/duelo.png` — Ren e Sasaki enquadrados juntos na ponte com instrução *"Espere o sinal vermelho e toque em Corte"* inteira abaixo da faixa preta e controles ativos.
    - `docs/capturas/escolha.png` — Ren e Sasaki de joelhos enquadrados juntos, fala final inteira, botões *Poupar* e *Golpe final* inteiros e controles de toque ocultos.
    - `docs/capturas/tela-final.png` (`805x368`) — Cartela final com moldura, botões *Responder pesquisa (< 1 min)* e *Jogar de novo* inteiros e zero controles de toque por cima.
  - **Observação honesta:** a validação foi executada em **Playwright WebKit (`iPhone 13 landscape` / `805x368`) no GitHub Actions**, não em um aparelho iPhone físico; vale uma rodada rápida de confirmação no iPhone real do testador.
- Arquivos principais alterados:
  - `index.html`, `src/style.css`, `src/rendering/viewport.ts`, `src/input/touchControls.ts`, `src/input/inputManager.ts`, `src/combat/reflexDuel.ts`, `src/scenes/verticalSliceScene.ts`, `src/feedback/playtestTelemetry.ts`, `src/main.ts`, `playwright.config.ts`, `e2e/iphone-safari.spec.ts`, `tests/sasakiAndDuel.test.ts`, `tests/playtestFeedback.test.ts`

### 2026-12-07 — Tarefa 4: Questionário dos testadores no jogo
- O que foi feito:
  - Criado `src/feedback/playtestTelemetry.ts` (`PlaytestTelemetry`, `formatPlaytestReport`, `buildWhatsAppUrl`, `createSampleTelemetry`) para coleta estritamente em memória e sem nenhum dado pessoal: tempo total, quedas por trecho (`guardas da ponte`, `Sasaki fase 1/2/3`), aparos tentados/perfeitos/cedo/tarde com médias em ms, tempo de reação/queima no duelo, escolha final, FPS médio e mínimo em janelas de 1 s, tipo curto de aparelho (`Android`, `iPhone`, `computador` + resolução) e modo de entrada (`Toque` ou `Teclado e mouse`).
  - Criada a tela de perguntas `src/ui/feedbackOverlay.ts` no visual do jogo (papel `#E8E4D9`, tinta `#171717`, vermelho `#A52B2B` só para destaque), com 1 pergunta por vez, botões grandes e opção de pular para todas as 6 perguntas, seguida de resumo com **Enviar respostas pelo WhatsApp** (`https://wa.me/?text=...` truncando comentário longo se necessário para manter a URL segura `<= 1900` caracteres), **Copiar respostas** e **Jogar de novo**.
  - Injetado o hash curto do commit no build via `vite.config.ts` (`__APP_COMMIT_HASH__`, usando `GITHUB_SHA` no CI ou `git rev-parse --short HEAD` localmente).
  - Instrumentada a `VerticalSliceScene` e `src/main.ts` com o botão **Responder pesquisa (< 1 min)** após a cartela final e adicionado o atalho `?stage=feedback` que abre o questionário direto com dados de exemplo.
  - Adicionados 3 testes unitários em `tests/playtestFeedback.test.ts` validando contadores, médias, formatação com acentos e limite máximo do link do WhatsApp.
- Testes: `npm test` (62/62 passando em 16 suítes), `npm run typecheck` e `npm run build` (`41,34 kB` gzip) sem erros. Não testado em navegador ou celular real neste ambiente.
- Arquivos principais alterados:
  - `src/feedback/playtestTelemetry.ts`, `src/ui/feedbackOverlay.ts`, `src/scenes/verticalSliceScene.ts`, `src/main.ts`, `src/style.css`, `vite.config.ts`, `src/vite-env.d.ts`, `tests/playtestFeedback.test.ts`

### 2026-12-07 — Tarefa 3: Visual pintado do Sasaki e do guarda
- O que foi feito:
  - Generalizado o rig em `src/rendering/paintedRig.ts` (`REN_PARTS`, `SASAKI_PARTS`, `GUARD_PARTS` e `drawPaintedCharacter`) sem duplicar o código do esqueleto; `src/rendering/renPaintedRig.ts` passou a delegar diretamente para `paintedRig.ts`.
  - Todos os `Path2D` dos 3 personagens são pré-compilados uma única vez em `compiledCache` (zero alocação de caminhos por quadro, protegendo os 60 fps mesmo na Fase 3 de Sasaki com Ren + Sasaki + 2 guardas na tela).
  - **Capitão Sasaki** (`sasaki-caminho-3.svg`): *haori* cinza `#4B4B4B` com faixa clara `#E8E4D9` nos ombros e nas barras das mangas, gola interna preta com V branco, *obi* cinza `#96938D`, *hakama* preta com dobras duplas `#4B4B4B`, faixa branca na testa (*hachimaki*) com duas pontas soltas que balançam levemente conforme o movimento, barba curta, bigode e sobrancelha marcada, postura ereta e escala `1,09`.
  - **Guarda da Milícia** (`guarda-caminho-3.svg`): chapéu cônico largo (*jingasa*) com pino no topo e cordão no queixo, jaqueta curta `#4B4B4B` com cordas claras cruzadas (*tasuki*) no peito, mangas amarradas mais estreitas com faixa clara no pulso, *hakama* cinza mais clara `#5A5A5A` com dobras `#2E2E2E`, *obi* preto `#171717` e espada mais curta sem trançado.
  - Revisada a legibilidade do aviso de ataque só pela silhueta: tanto a preparação da investida do Sasaki quanto o aviso de `600 ms` do Guarda mantêm grande deslocamento de lâmina + brilho vermelho na ponta.
  - Atualizada a **Galeria de Poses** (`src/scenes/poseGalleryScene.ts`, acessível em `https://led-ds.github.io/ultimo-hitokiri/?stage=gallery`) mostrando os três personagens pintados lado a lado (em 3 faixas: Ren, Sasaki e Guarda) com a 1ª coluna dedicada ao visual antigo (geométrico) de cada um para comparação imediata.
  - Adicionada suíte `tests/paintedRig.test.ts` (3 testes).
- Testes: `npm test` (59/59 passando em 15 suítes), `npm run typecheck` e `npm run build` (`37,49 kB` gzip) sem erros. Não testado em navegador ou celular real neste ambiente.
- Arquivos principais alterados:
  - `src/rendering/paintedRig.ts`, `src/rendering/renPaintedRig.ts`, `src/rendering/sumieCharacter.ts`, `src/scenes/poseGalleryScene.ts`, `tests/paintedRig.test.ts`

### 2026-12-07 — Tarefa 2: Controles de teclado e mouse no PC
- O que foi feito:
  - Criado `src/input/pcControls.ts` com mapeamento completo de teclado (`A/D` ou `←/→` andar, `J` ataque leve/pesado, `K` guarda/aparo, `L` / `Espaço` / `Shift` esquiva, `Esc` / `P` pausar/voltar, `Enter` / `Espaço` confirmar) e `MouseInput` restrito ao canvas (clique esquerdo = ataque leve/pesado com os mesmos `300 ms`, clique direito = aparo/defesa, bloqueando `contextmenu` sobre o canvas).
  - Integrados teclado, mouse e toque no `InputManager` (`src/input/inputManager.ts`) passando pelo mesmo `commandBuffer` (`100 ms`).
  - Resolvida a ambiguidade da tecla **Espaço** por contexto de cena (`input.setContext('combat' | 'menu_or_card')`): durante a ponte, o duelo de reflexo e a luta contra Sasaki, **Espaço** executa **esquiva**; nas cartelas, fala final e escolha, **Espaço** atua apenas como **confirmar/avançar** (sem disparar esquiva).
  - No computador (`pointer: fine`), os botões de toque ficam escondidos por padrão (no celular nada muda) e uma dica discreta de teclas aparece no canto inferior esquerdo durante **8 segundos no começo** e sempre que o jogo estiver em **pausa** (`Esc` ou `P`).
  - Adicionados 3 testes unitários em `tests/pcControls.test.ts`.
- Testes: `npm test` (56/56 passando em 14 suítes), `npm run typecheck` e `npm run build` (`35,09 kB` gzip) sem erros. Não testado em navegador ou celular real neste ambiente.
- Arquivos principais alterados:
  - `src/input/pcControls.ts`, `src/input/keyboardInput.ts`, `src/input/inputManager.ts`, `src/scenes/verticalSliceScene.ts`, `src/main.ts`, `src/style.css`, `tests/pcControls.test.ts`

### 2026-12-07 — Tarefa 1: Teste visual de Ren em peças pintadas
- O que foi feito:
  - Criado `src/rendering/renPaintedRig.ts` convertendo os caminhos SVG da referência (`ren-caminho-3.svg`) em `Path2D` pré-compilados uma única vez (zero recriação por quadro para proteger 60 fps), presos às articulações existentes de `sumieCharacter.ts` e `characterAnimator.ts` sem alterar nenhum tempo de combate.
  - Preservada a linguagem visual da referência: rosto de perfil com contorno, cabelo e coque, kimono preto com gola branca em V (`#E8E4D9`), mangas largas articuladas em 2 segmentos (braço e antebraço), faixa vermelha *obi* (`#A52B2B`), *hakama* dividida em perna esquerda e direita com dobras `#4B4B4B` e pés `#171717`, bainha com detalhe vermelho na cintura e espada curva com empunhadura trançada e guarda oval.
  - Mantidos Sasaki e o Guarda intactos no estilo anterior até aprovação do Ren pelo autor.
  - Atualizada a **Galeria de Poses** (`src/scenes/poseGalleryScene.ts`) para exibir **Ren novo (peças pintadas)** lado a lado com **Ren antigo (geométrico)** e Sasaki, e adicionado o atalho `?stage=gallery` em `src/main.ts`.
  - Adicionados testes em `tests/renPaintedRig.test.ts`.
- Testes: `npm test` (53/53 passando em 13 suítes), `npm run typecheck` e `npm run build` sem erros. Não testado em navegador ou celular real neste ambiente.
- Arquivos principais alterados:
  - `src/rendering/renPaintedRig.ts`, `src/rendering/sumieCharacter.ts`, `src/scenes/poseGalleryScene.ts`, `src/main.ts`, `tests/renPaintedRig.test.ts`

## Pendências para o Alex (M0.2 — Visual de Ren e controles de PC)
- **Peças complementares criadas no mesmo estilo de `ren-caminho-3.svg`:**
  1. `hakamaHipBridge`: ponte central de tecido na altura do quadril da *hakama* para evitar frestas entre as duas pernas durante corrida, esquiva e golpes amplos.
  2. `backArmSleeve` + mão de trás: manga larga articulada em 2 segmentos e mão clara contornada para o braço de trás (a referência mostra apenas o perfil da manga esquerda colada ao tronco).
  3. `frontForearmSleeve`: divisão da manga da frente em segmento superior + antebraço/boca de manga para dobrar naturalmente em todos os estados de combate.
- **Observação de caminho dos arquivos de referência:** os SVGs (`ren-caminho-3.svg`, `sasaki-caminho-3.svg` e `guarda-caminho-3.svg`) estavam na raiz do repositório e não na subpasta `referencia/`; foram usados diretamente os arquivos da raiz.
- **Peças extras criadas para Sasaki e Guarda (mesmo estilo das referências):**
  - `hakamaHipBridge`: ponte central de tecido no quadril para Sasaki (`#171717`) e Guarda (`#5A5A5A`), evitando frestas durante corrida, esquiva e golpes amplos.
  - `backArmSleeve` + mão de trás: manga articulada em 2 segmentos (manga larga com barra clara `#E8E4D9` no Sasaki; manga amarrada mais estreita com faixa clara no pulso no Guarda) + mão clara contornada.
  - `frontForearmSleeve`: segmento de antebraço/boca de manga para dobrar naturalmente em todas as poses de ataque, aviso, atordoado e de joelhos.

---

# M0.2 — Correção rápida antes da validação com testadores

## Resumo
- Avanço do M0.2: 100% (1 de 1 tarefa concluída)
- Última atualização: 2026-12-07 19:21
- Link de teste: https://led-ds.github.io/ultimo-hitokiri/

## Tarefas
| # | Tarefa | Status | % concluído | Horas gastas (estimativa) |
| --- | --- | --- | --- | --- |
| 1 | Corrigir o enquadramento do duelo | Concluída | 100% | 0,40 h |

## Diário (mais recente primeiro)
### 2026-12-07 — Tarefa 1: Corrigir o enquadramento do duelo
- Causa raiz identificada:
  - `Camera2D` usava `worldWidth = 960` fixo no construtor (`COMBAT_CONFIG.world.width`), prendendo `camera.x` em `0` (`maxX = 960 - 960 = 0`) mesmo na ponte de `2400 px` do M0.1. Assim, ao posicionar o duelo no meio da ponte (`Ren = 1110`, `Sasaki = 1330`), o enquadramento ficava deslocado/cortado; o mesmo risco existia na fala final e na cena da escolha.
- O que foi feito:
  - Adicionado `setWorldWidth(width)`, `computeTwoCharacterFraming(...)`, `frameTwoCharacters(...)` e `setZoomTarget(targetZoom, durationMs)` em `src/rendering/camera.ts`.
  - Durante o duelo de reflexo (`REFLEX_DUEL`), a câmera enquadra Ren e Sasaki juntos, centrada no ponto médio entre os dois, garantindo margem de pelo menos `10%` da largura da tela em cada lado e afastando o zoom (`zoom < 1`) automaticamente se os dois não couberem.
  - Na volta para a luta (`BOSS_FIGHT`), a câmera retorna ao enquadramento normal (`zoom = 1`) com transição suave de `400 ms`.
  - Aplicado o mesmo enquadramento (`frameTwoCharacters`) na **fala final de Sasaki** (`SASAKI_SPEECH`) e na **cena da escolha** (`CHOICE`), além de atualizar `BridgeEnvironment` e `VerticalSliceScene` para respeitarem `camera.zoom`.
  - Reposicionados os textos do duelo, o sinal vermelho (`CORTE!`), o tempo de reação (`REAÇÃO: XXX ms`) e a caixa da fala final de Sasaki para a área segura entre as faixas pretas de cinema (`letterbox`), evitando qualquer corte em telas baixas como `858x306`.
  - Adicionados atalhos opcionais de depuração via query string (`?stage=duel`, `?stage=speech`, `?stage=choice`) para inspeção direta das cenas.
  - Criada suíte `tests/cameraFraming.test.ts` (4 testes) validando o enquadramento dos dois personagens com margem `>= 10%`, o zoom out quando distantes, a transição de `400 ms` e a área segura dos textos nas 4 proporções (`844x390`, `390x844`, `858x306` e `1280x720`).
- Limitação de teste visual neste ambiente:
  - Não foi possível abrir o navegador Chrome neste ambiente (`DevToolsActivePort` ausente e sem binário local de Chromium), portanto a verificação das 4 proporções (`844x390`, `390x844`, `858x306`, `1280x720`) foi validada matematicamente via Vitest/Node e fica pendente de confirmação visual rápida no navegador/celular pelo Alex (podendo abrir direto `https://led-ds.github.io/ultimo-hitokiri/?stage=duel` e `?stage=choice`).
- Testes: `npm test` (51/51 passando em 12 suítes), `npm run typecheck` e `npm run build` sem erros.
- Arquivos principais alterados:
  - `src/rendering/camera.ts`, `src/rendering/bridgeEnvironment.ts`, `src/scenes/verticalSliceScene.ts`, `tests/cameraFraming.test.ts`, `RELATORIO.md`

---

# M0.1 — Fatia vertical

## Resumo
- Avanço do M0.1: 100% (6 de 6 tarefas concluídas)
- Última atualização: 2026-12-07 19:05
- Link de teste: https://led-ds.github.io/ultimo-hitokiri/

## Tarefas
| # | Tarefa | Status | % concluído | Horas gastas (estimativa) |
| --- | --- | --- | --- | --- |
| 1 | Fichas visuais de Ren e Sasaki | Concluída | 100% | 0,30 h |
| 2 | Animações de Ren | Concluída | 100% | 0,30 h |
| 3 | Cenário da ponte com chuva | Concluída | 100% | 0,40 h |
| 4 | Chefe Sasaki com duelo de reflexo | Concluída | 100% | 0,85 h |
| 5 | Efeito de filme antigo e uma cartela | Concluída | 100% | 0,40 h |
| 6 | Som: chuva, tambores e impactos | Concluída | 100% | 0,55 h |

## Diário (mais recente primeiro)
### 2026-12-07 — Tarefa 6: Som: chuva, tambores e impactos
- O que foi feito:
  - Criado `src/audio/soundEngine.ts` (`SoundEngine`), 100% Web Audio sem arquivos externos: chuva contínua (ruído filtrado), vento no duelo de reflexo, passos de madeira, tambores graves (*taiko*) entrando automaticamente na Fase 2 da luta contra Sasaki, e impactos distintos para golpe leve, pesado, golpe defendido, **aparo perfeito** (som metálico seco), sinal do duelo e golpe final.
  - Implementado destravamento de áudio no primeiro toque compatível com iPhone/Safari: `navigator.audioSession.type = 'playback'` quando disponível, `AudioContext.resume()`, buffer silencioso de 1 amostra e elemento `<audio>` silencioso em loop (WAV PCM gerado em memória), seguindo o padrão de `O Guardião Relutante.html`.
  - Adicionado botão compacto `SOM` / `MUDO` no canto superior direito ao lado de `DEP`, além de pausa limpa de áudio via `visibilitychange`.
  - Adicionados 3 testes unitários em `tests/soundEngine.test.ts`.
- Testes: `npm test` (47/47 passando em 11 suítes), `npm run typecheck` e `npm run build` (bundle JS total `31,50 kB` gzip) sem erros.
- Arquivos principais alterados:
  - `src/audio/soundEngine.ts`, `src/main.ts`, `src/style.css`, `tests/soundEngine.test.ts`

### 2026-12-07 — Tarefa 5: Efeito de filme antigo e uma cartela
- O que foi feito:
  - Criado `src/rendering/filmGrainOverlay.ts` (`FilmGrainOverlay`) com textura de granulado `160 × 160` gerada uma única vez em canvas fora da tela e repetida com deslocamento pseudoaleatório a cada 2 quadros.
  - Adicionados riscos verticais ocasionais de película, vinheta radial de bordas escurecidas em cache offscreen, oscilação de brilho estritamente limitada a no máximo `2%` (`<= 0.02`) e faixas pretas cinematográficas (*letterbox*) interpoladas suavemente nas cartelas, duelo de reflexo, fala final, escolha e desfechos.
  - Consolidadas as três cartelas (abertura, intermediária e fim) com texto branco centralizado em fonte com serifa, moldura dupla fina sobre fundo preto, entrada/saída suaves e duração de `3 s` ou toque na tela.
  - Adicionada opção **Reduzir efeitos** no painel `DEP` (`src/ui/debugPanel.ts`), desligando granulado/riscos/oscilação e reduzindo gotas/respingos de chuva na ponte.
  - Adicionados testes unitários em `tests/filmEffect.test.ts`.
- Testes: `npm test` (44/44 passando em 10 suítes), `npm run typecheck` e `npm run build` sem erros.
- Arquivos principais alterados:
  - `src/rendering/filmGrainOverlay.ts`, `src/ui/debugPanel.ts`, `src/main.ts`, `tests/filmEffect.test.ts`

### 2026-12-07 — Tarefa 4: Chefe Sasaki com duelo de reflexo
- O que foi feito:
  - Criado `src/entities/sasaki.ts` (`SasakiEntity`) com as 3 fases exatas: vida equivalente a 14 golpes leves, postura 100 com +20 no aparo perfeito, Fase 1 (investida com aviso de `700 ms` atravessando metade da tela), Fase 2 (série de 3 cortes com `600 ms` / `350 ms` e guarda aberta de `1,2 s` após o 3º corte, alternando com investida), Fase 3 (invocação única de 2 guardas e avisos acelerados para `550 ms`), golpe final cinematográfico tirando `25%` da vida com zoom + `8` quadros de congelamento + mancha grande de tinta, e queda de joelhos com vida `0` (Sasaki não morre na luta).
  - Criado `src/combat/reflexDuel.ts` (`ReflexDuel`, `saveSasakiChoice`, `loadSasakiChoice`): espera aleatória de `2` a `5 s`, lampejo vermelho, reação em ms exibida por `1 s`, vitória dando `50%` de postura inicial a Sasaki, largada queimada fazendo Sasaki atacar primeiro, e persistência em `localStorage` na chave `escolhas.j1_sasaki` (`poupou` / `matou`).
  - Criada `src/scenes/verticalSliceScene.ts` (`VerticalSliceScene`) com toda a sequência da seção 2: cartela de abertura → 2 guardas na ponte (um de cada vez) → cartela intermediária → duelo de reflexo → luta de 3 fases contra Sasaki → fala final de joelhos → botões grandes *Poupar* / *Golpe final* → desfecho (*pincelada vermelha em tela preta* ou *Ren embainhando e partindo*) → cartela final com botão *Jogar de novo*.
  - Definida a Fatia Vertical (`M0.1`) como cena padrão em `src/main.ts`, mantendo `Laboratório M0` e `Galeria de Poses` acessíveis pelo menu `DEP`.
  - Adicionados 7 testes unitários em `tests/sasakiAndDuel.test.ts`.
- Decisões tomadas e por quê:
  - Adicionado parâmetro opcional `bounds` e `autoRespawn` em `RenEntity.update` e `GuardEntity.update` para suportar a ponte de `2400 px` sem alterar o comportamento do Laboratório M0 nem nenhum valor de `src/combat/config.ts`.
  - No duelo de reflexo, o corte é capturado no instante exato em que `Corte`/`J` é pressionado (sem esperar soltar), garantindo medição fiel da reação em ms.
- Testes: `npm test` (42/42 passando em 9 suítes), `npm run typecheck` e `npm run build` sem erros.
- Arquivos principais alterados:
  - `src/entities/sasaki.ts`, `src/combat/reflexDuel.ts`, `src/scenes/verticalSliceScene.ts`, `src/entities/ren.ts`, `src/entities/guard.ts`, `src/rendering/inkEffects.ts`, `src/style.css`, `src/main.ts`, `tests/sasakiAndDuel.test.ts`

### 2026-12-07 — Tarefa 3: Cenário da ponte com chuva
- O que foi feito:
  - Criado `src/rendering/bridgeEnvironment.ts` (`BridgeEnvironment`) todo na paleta sumi-e do M0 (`#171717`, `#4B4B4B`, `#96938D`, `#E8E4D9`, `#A52B2B`).
  - Implementada ponte de madeira em arco (`BRIDGE_WORLD_WIDTH = 2400 px`, `getBridgeSurfaceY(x)` com arco simétrico de `24 px`), pilares mergulhando no rio, guarda-corpo com postes *giboshi*, lanternas (*chōchin*) com halo suave e balanço ao vento.
  - Implementado rio com reflexos horizontais oscilantes da lua e das lanternas, montanhas e duas camadas de telhados tradicionais (*machiya* / pagodes) com paralaxe em velocidades diferentes (`0.16`, `0.30` e `0.52`).
  - Implementada chuva inclinada em duas camadas com respingos na madeira da ponte e suporte a modo reduzido (`setReducedEffects`) para proteção de 60 fps.
  - Adicionados testes unitários em `tests/bridgeEnvironment.test.ts`.
- Testes: `npm test` (35/35 passando em 8 suítes), `npm run typecheck` e `npm run build` sem erros.
- Arquivos principais alterados:
  - `src/rendering/bridgeEnvironment.ts`, `tests/bridgeEnvironment.test.ts`

### 2026-12-07 — Tarefa 2: Animações de Ren
- O que foi feito:
  - Criado `src/rendering/characterAnimator.ts` com interpolação por curvas (*easeOutCubic*, *easeOutQuint*, *easeInOutQuad*) sincronizada aos tempos exatos de `src/combat/config.ts` (`startupMs`, `activeMs`, `recoveryMs`, `dodgeDurationMs`, `staggerDurationMs`) sem alterar nenhum valor de combate.
  - Garantida preparação visível em todos os golpes de Ren (leve 1/2/3 com `120 ms` e pesado com `300 ms` + micro-tremor de tensão no fim da preparação), entrada/saída de esquiva e retorno contínuo em `RECOVERY` a partir da pose final do golpe executado.
  - Implementado `sampleSasakiAnimatedPose` no mesmo sistema de poses-chave para todos os estados do Capitão Sasaki (`IDLE`, `APPROACH`, `RETREAT`, `DUEL_READY`, `LUNGE_TELEGRAPH`, `LUNGE_ACTIVE`, `COMBO_TELEGRAPH`, `COMBO_ACTIVE`, `OPEN_GUARD`, `RECOVERY`, `STAGGER`, `STUNNED`, `KNEELING`).
  - Atualizada `CombatLabScene` para usar `sampleRenAnimatedPose` e adicionados testes em `tests/characterPoses.test.ts`.
- Testes: `npm test` (33/33 passando em 7 suítes), `npm run typecheck` e `npm run build` sem erros.
- Arquivos principais alterados:
  - `src/rendering/characterAnimator.ts`, `src/scenes/combatLabScene.ts`, `tests/characterPoses.test.ts`

### 2026-12-07 — Tarefa 1: Fichas visuais de Ren e Sasaki
- O que foi feito:
  - Criado `docs/fichas-visuais.md` com proporções, silhuetas, vestes e as 7 poses-chave obrigatórias (`Guarda`, `Ataque leve`, `Pesado`, `Aparo`, `Esquiva`, `Atordoado`, `De joelhos`) para Ren e Capitão Sasaki.
  - Adicionado suporte visual ao Capitão Sasaki (`kind: 'sasaki'`) em `src/rendering/sumieCharacter.ts`: escala `1,09`, *haori* de milícia estruturado com faixa clara nos ombros/gola e barra *dandara*, faixa clara na testa (*hachimaki*) com pontas atrás, postura ereta e katana de `68 px`.
  - Criada a cena de depuração `src/scenes/poseGalleryScene.ts` ("Galeria de Poses") exibindo as 7 poses de Ren e Sasaki lado a lado, selecionável no menu `DEP`.
  - Adicionados 3 testes unitários em `tests/characterPoses.test.ts`.
- Decisões tomadas e por quê:
  - Mantido desenho por código em recortes articulados (sem problema grave na avaliação do M0) para preservar iteração rápida e 60 fps.
  - Ajustado `lerp` para retornar exatamente `a`/`b` nos extremos `0` e `1`, eliminando ruído de ponto flutuante.
- Problemas encontrados:
  - Pequena diferença de ponto flutuante (`0.6500000000000001`) ao testar `lerpPose` no extremo `t = 1`; corrigido no próprio `lerp`.
- Testes: `npm test` (31/31 passando em 7 suítes), `npm run typecheck` e `npm run build` sem erros.
- Arquivos principais alterados:
  - `docs/fichas-visuais.md`, `src/rendering/sumieCharacter.ts`, `src/scenes/poseGalleryScene.ts`, `src/ui/debugPanel.ts`, `src/main.ts`, `tests/characterPoses.test.ts`

## Pendências para o Alex (M0.1)
- Nenhuma alteração foi feita nos valores de combate de `src/combat/config.ts`.
- **Teste em celular real (especialmente iPhone):** validar o destravamento do áudio no primeiro toque com a chave silenciosa ligada, o equilíbrio de volume entre chuva/tambores/aparo e o FPS real no painel `DEP` (com e sem **Reduzir efeitos**).
- **Ritmo da Fase 3 de Sasaki:** confirmar com os 5 testadores se os 2 guardas chamados na Fase 3 juntos com Sasaki mantêm o desafio justo ou se devem entrar com vida reduzida.

## Entrega do M0.1
- **Link de teste:** https://led-ds.github.io/ultimo-hitokiri/
- **O que funciona:**
  - Sequência completa da fatia vertical na ordem especificada: cartela de abertura → ponte na chuva com 2 guardas (um de cada vez) → cartela intermediária → duelo de reflexo contra Capitão Sasaki → luta em 3 fases → fala final de joelhos → escolha (*Poupar* / *Golpe final* salva em `localStorage` na chave `escolhas.j1_sasaki`) → desfecho dedicado → cartela final com botão **Jogar de novo**.
  - Fichas visuais em `docs/fichas-visuais.md` e cena **Galeria de Poses** + **Laboratório M0** acessíveis pelo menu `DEP`.
  - Animações por poses-chave interpoladas sincronizadas com `src/combat/config.ts` para Ren e Capitão Sasaki.
  - Cenário da ponte de madeira em arco com camadas de telhados em paralaxe, rio com reflexos, lanternas com balanço e chuva com respingos, tudo na paleta do M0.
  - Efeito de filme antigo (granulado em textura pré-gerada deslocada a cada 2 quadros, riscos ocasionais, vinheta em cache, oscilação de brilho `<= 2%`, faixas pretas de cinema e botão **Reduzir efeitos** no `DEP`).
  - Áudio 100% Web Audio sem arquivos externos (chuva, vento, passos, tambores graves na Fase 2, impactos distintos + aparo metálico seco, destravamento iOS e botão `SOM`/`MUDO`).
  - 47 testes unitários passando em 11 suítes (`npm test`), checagem `strict` (`npm run typecheck`) e build de produção (`31,50 kB` gzip).
- **O que não funciona / limitações atuais:**
  - Não houve execução em navegador nem em aparelho celular real dentro deste ambiente; toda validação automática foi feita via Vitest/Node e build Vite.
  - Os controles de toque permanecem sobrepostos também durante as cartelas caso o usuário ative toque manual no desktop (não bloqueiam o toque de avanço, mas podem ser ocultados em `DEP`).
- **Duração medida da sequência completa:** Não medida em sessão humana real neste ambiente. A duração projetada é de **3 a 5 minutos** (cartelas ~9 s, 2 guardas ~60–90 s, duelo de reflexo ~5 s, luta de 3 fases contra Sasaki ~90–150 s, fala/escolha/desfecho ~20 s); a cartela final já exibe automaticamente o tempo cronometrado de cada partida para coleta com os testadores.
- **Quadros por segundo medidos e onde:** Não medido em navegador ou celular real neste ambiente. O orçamento de desenho foi projetado para 60 fps estáveis (DPR <= 2, granulado em textura única deslocada a cada 2 quadros, vinheta em cache offscreen, pool limitado de gotas/respingos e opção **Reduzir efeitos** no `DEP`); o FPS ao vivo pode ser conferido diretamente em `DEP`.
- **Riscos para a validação com testadores:**
  - **Dificuldade do pico na Fase 3 (Sasaki + 2 guardas):** se jogadores casuais no celular forem encurralados pelos dois lados, podem morrer repetidamente antes da cena da escolha; vale observar a taxa de retries na Fase 3.
  - **Áudio em modelos variados de iPhone/Android:** embora o destravamento siga o padrão validado de `O Guardião Relutante.html`, versões diferentes de iOS Safari podem exigir um segundo toque se o primeiro ocorrer durante transição de foco.
  - **Legibilidade da janela de guarda aberta (1,2 s) de Sasaki:** confirmar se os testadores percebem o aviso `GUARDA ABERTA!` e aproveitam para punir após o 3º corte.

---

# Relatório do laboratório de combate (M0)

## Resumo
- Avanço do M0: 98.75%  (média das 8 tarefas pelo % de cada uma — código e pipeline 100% prontos; falta apenas conectar o repositório remoto no GitHub para ativar a URL pública)
- Última atualização: 2026-12-07 15:16
- Link de teste: Pendente de conexão ao repositório GitHub do Alex (workflow `.github/workflows/deploy-pages.yml` pronto para publicar em `https://<usuario>.github.io/<repositorio>/` no primeiro `git push -u origin main`)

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
| 8 | Publicar o link de teste do laboratório | Bloqueada | 90% | 0,25 h |

## Diário (mais recente primeiro)
### 2026-12-07 — Tarefa 8: Publicar o link de teste do laboratório
- O que foi feito:
  - Criado workflow de publicação automática `.github/workflows/deploy-pages.yml` acionado a cada push na branch `main` (e manualmente via `workflow_dispatch`), executando `npm ci`, `npm test`, `npm run typecheck`, `npm run build` e deploy de `dist/` via `actions/deploy-pages@v4`.
  - Validado build de produção (`dist/` com caminhos relativos `base: './'`) e suíte completa de testes (`28/28` passando).
  - Verificado `git remote -v`: ainda não existe repositório remoto GitHub vinculado a esta pasta local.
- Decisões tomadas e por quê:
  - Não criar um repositório remoto sem confirmação do Alex sobre nome e visibilidade (público/privado), registrando a decisão em "Pendências para o Alex".
- Problemas encontrados:
  - Sem remote `origin` configurado localmente para executar o `git push` e gerar a URL final do GitHub Pages.
- Testes: `npm test` (28/28 passando em 6 suítes), `npm run typecheck` e `npm run build` (304 ms, bundle JS 16,11 kB gzip) sem erros.
- Desempenho medido (quadros por segundo, onde): Pendente de medição em aparelho real e navegador local (Chrome DevTools remoto indisponível neste ambiente); o botão `DEP` já exibe o FPS ao vivo.
- Arquivos principais alterados:
  - `.github/workflows/deploy-pages.yml`, `RELATORIO.md`
- Como testar (passo a passo para o Alex no celular):
  1. Criar um repositório no GitHub (ex.: `o-ultimo-hitokiri-m0`), habilitar **Settings → Pages → Source: GitHub Actions** e rodar:
     `git remote add origin https://github.com/<usuario>/<repositorio>.git && git push -u origin main`
  2. Aguardar ~1 minuto na aba **Actions**; abrir a URL publicada no celular (Android/iPhone).
  3. Com o celular em pé, verificar a rotação automática para paisagem (desligável em `DEP → Girar paisagem`).
  4. Ir para a esquerda até o **Boneco** para treinar golpes (ver dano) e aparo no ataque falso periódico (`PERFEITO / CEDO / TARDE` em ms).
  5. Ir para a direita para lutar contra o **Guarda**: testar combo de 3 leves (`Corte`), golpe pesado segurando 300 ms (quebra guarda), defesa (`Guarda` segurado), aparo no instante do golpe (+25 postura) e esquiva (`Esquiva`).
  6. Abrir `DEP` no canto superior direito para conferir FPS, estado de Ren, postura dos dois e alternar a janela de aparo (`300 ms` acessível / `220 ms` padrão / `150 ms` veterano).
- Próximo passo: Conectar o remote do GitHub escolhido pelo Alex, fazer o push e coletar o feedback do autor + 5 testadores no celular.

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
- **Repositório GitHub para publicação (Tarefa 8):** qual nome de repositório (e se será público para GitHub Pages gratuito) você deseja usar? Assim que informar ou adicionar o `origin` e dar `git push -u origin main`, o workflow `.github/workflows/deploy-pages.yml` publica o link automaticamente.
- **Medição real de FPS e ergonomia no celular:** confirmar no botão `DEP` se o laboratório mantém 60 fps em um celular intermediário e se o posicionamento dos 3 botões à direita (`Corte`, `Guarda`, `Esquiva`) está confortável para polegares.
- **Disparo do ataque leve ao soltar `Corte`:** atualmente o ataque leve dispara ao soltar o botão antes de `300 ms` (para não disparar um leve acidental antes de um pesado). Confirmar nos testes com os 5 jogadores se a latência de toque parece natural ou se preferem um botão dedicado/atalho para golpe pesado no futuro.

## Avaliação do visual (tarefa 7)
- **Desenho por código serve?** **Sim para prototipagem rápida, testes de combate (M0/M1) e até um MVP estilizado minimalista**, mas **com limitações claras para o jogo final** se a ambição for riqueza de vestes, expressividade dramática e chefes memoráveis.
- **Por quê:**
  - *Pontos fortes do desenho por código*: zero peso de download (bundle total ~16 kB gzip), nitidez perfeita em qualquer resolução/DPR, iteração instantânea nos tempos de pose (ajustar `startupMs` ou ângulo de aviso leva segundos), e leitura de silhueta muito limpa para o combate (o *jingasa* do Guarda e a espada erguida no aviso de 600 ms se destacam bem no fundo papel `#E8E4D9`).
  - *Limitações*: recortes geométricos simples transmitem bem ritmo e distância, mas carecem de textura orgânica de pincel seco (*kasure*), dobras naturais de tecido no *haori/hakama* e peso anatômico nos golpes mais dramáticos (especialmente golpe final e chefes).
- **Recomendação:** Manter recortes articulados por código (ou evoluir para um rig 2D simples com partes desenhadas em estilo pincelada/SVG/PNG) até fechar o equilíbrio de combate com os 5 testadores; para a fase de produção visual (M2+), migrar os personagens principais e chefes para **sprites desenhados em estilo sumi-e** (ou recortes rasterizados de alta resolução com pincelada real), mantendo rastro de espada, respingos de tinta e chuva gerados por código.

## Entrega do M0
- **Link de teste:** Pendente do primeiro push para o GitHub (workflow `.github/workflows/deploy-pages.yml` pronto). Localmente, executável imediatamente via `npm run dev` ou `npm run preview`.
- **O que funciona:**
  - Projeto TypeScript `strict` + Vite + Vitest sem dependências extras e lógica de combate 100% desacoplada do Canvas (28 testes unitários passando em 6 suítes).
  - Laço de passo fixo de 60 Hz com acumulador, pausa automática ao trocar de aba (`visibilitychange`), câmera adaptativa para telas largas e rotação automática para paisagem via CSS com opção de desligar.
  - Entrada unificada (teclado `A/D`, setas, `J`, `K`, `L` e controles virtuais multitoque com Pointer Events, analógico exclusivamente horizontal à esquerda e 3 botões à direita a >= 24 px das bordas, buffer de comando de `100 ms`).
  - Máquina de estados completa de Ren (todos os 10 estados, matriz explícita de interrupções, combo leve 1-2-3, golpe pesado que quebra guarda, defesa com 75% de redução, aparo com 3 presets de janela e esquiva com invulnerabilidade + recarga).
  - Guarda inimigo (aproximação, espaçamento, guarda após hits repetidos, aviso de 600 ms com pose de silhueta + brilho vermelho, combo de 2 golpes, recuo com postura > 70, atordoamento de 1,5 s abrindo golpe final e respawn após 3 s).
  - Boneco de treino com dano por golpe e ataque falso periódico com avaliação `"perfeito"`, `"cedo"` ou `"tarde"` em milissegundos.
  - Peso no impacto: congelamento por quadros (2 no leve, 4 no pesado/aparo/golpe final) e tremor de tela (`4 px` por `150 ms`).
  - Visual sumi-e completo na paleta definida (`#171717`, `#4B4B4B`, `#96938D`, `#E8E4D9`, `#A52B2B`) com personagens articulados, rastro em pincelada, manchas de tinta, piso de madeira, papel ao fundo e chuva leve.
  - Painel de depuração (`DEP`) com FPS, estado de Ren, postura dos dois, seletor de janela de aparo, toggle de rotação paisagem e toggle dos controles de toque.
- **O que não funciona / limitações atuais:**
  - A URL pública do GitHub Pages ainda não está no ar porque o repositório local não tem remote GitHub configurado.
  - Não há efeitos sonoros (síntese de impacto/aço/aparo ficou fora do escopo do M0, mas ajudaria muito na sensação de peso no M1).
  - Ainda não houve teste em aparelho celular real nem medição real de FPS no navegador neste ambiente.
- **Valores de combate recomendados para avaliar/ajustar após jogar (todos centralizados em `src/combat/config.ts`):**
  - `controls.heavyHoldMs` (`300 ms`): em telas sensíveis ao toque, testar se `250 ms` deixa o ataque pesado mais ágil sem conflitar com toques rápidos do combo leve.
  - `guard.telegraphMs` (`600 ms`) e `guard.comboSecondTelegraphMs` (`450 ms`): verificar se 600 ms parece generoso demais após 2 minutos de prática (talvez `520 ms` para o primeiro golpe) ou ideal para jogadores casuais no celular.
  - `ren.lightAttack.rangePx` (`96 px`) vs `guard.preferredDistancePx` (`104 px`): hoje Ren precisa dar um pequeno passo à frente para conectar o leve sem errar; testar se `104–110 px` de alcance deixa a troca mais fluida no analógico.
  - `posture.onPerfectParryEnemy` (`25`): exige 4 aparos perfeitos seguidos para quebrar a postura do Guarda comum; se o duelo parecer longo demais, testar `34` (3 aparos).
- **Riscos para a próxima fase (M1):**
  - **Ergonomia de "tocar vs segurar" no mesmo botão `Corte`:** se os 5 testadores sentirem atraso no ataque leve por esperar o soltar do dedo, será preciso testar disparo imediato do leve no toque ou um gesto alternativo para o pesado.
  - **Ausência de áudio no impacto:** no combate de espada, o som metálico do aparo e o corte seco ampliam muito a leitura de janela; vale priorizar síntese Web Audio simples (sem arquivos externos) logo no início do M1.
  - **Escala da arte sumi-e:** se os testadores gostarem da jogabilidade mas acharem os recortes simples demais, a migração para sprites sumi-e vai demandar pipeline de animação antes de multiplicar tipos de inimigos e chefes.
