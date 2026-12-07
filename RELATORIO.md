# Relatório do laboratório de combate (M0)

## Resumo
- Avanço do M0: 12.5%  (média das 8 tarefas pelo % de cada uma)
- Última atualização: 2026-12-07 15:01
- Link de teste: (ainda não publicado — previsto para a Tarefa 8)

## Tarefas
| # | Tarefa | Status | % concluído | Horas gastas (estimativa) |
| --- | --- | --- | --- | --- |
| 1 | Criar projeto TypeScript + Vite + testes | Concluída | 100% | 0,25 h |
| 2 | Laço de jogo e câmera | A fazer | 0% | — |
| 3 | Controles de toque: analógico + 3 botões | A fazer | 0% | — |
| 4 | Máquina de estados de Ren | A fazer | 0% | — |
| 5 | Guarda inimigo com aviso de ataque + boneco de treino | A fazer | 0% | — |
| 6 | Postura, congelamento no impacto e tremor | A fazer | 0% | — |
| 7 | Teste de visual sumi-e com Ren e o guarda | A fazer | 0% | — |
| 8 | Publicar o link de teste do laboratório | A fazer | 0% | — |

## Diário (mais recente primeiro)
### 2026-12-07 — Tarefa 1: Criar projeto TypeScript + Vite + testes
- O que foi feito:
  - Inicializado repositório Git na branch `main` e criado `.gitignore`.
  - Configurado projeto com Vite, TypeScript em modo `strict` (`noUnusedLocals`, `noUnusedParameters`, `noUncheckedIndexedAccess`) e Vitest, sem dependências externas extras.
  - Criada a estrutura de pastas prevista (`src/core`, `src/input`, `src/combat`, `src/entities`, `src/rendering`, `src/scenes`, `src/ui`, `tests`).
  - Criado o arquivo central `src/combat/config.ts` com todos os valores iniciais da especificação (paleta sumi-e, tempos de golpes, postura, defesa, esquiva, aparo, impacto, guarda e boneco).
  - Criada tela inicial mínima em Canvas 2D (`index.html`, `src/style.css`, `src/main.ts`) e suíte de testes inicial (`tests/config.test.ts`).
- Decisões tomadas e por quê:
  - `base: './'` no `vite.config.ts` para garantir compatibilidade com subdiretórios no GitHub Pages sem acoplar o código ao nome do repositório.
  - `environment: 'node'` no Vitest para assegurar que a lógica de combate em `src/combat/` permaneça 100% independente de Canvas e DOM.
  - Arquivos de referência do autor presentes na raiz (`O Guardião Relutante.html`, PDFs e planilha) foram mantidos intactos.
- Problemas encontrados:
  - Nenhum problema técnico após instalação dos pacotes.
- Testes: `npm test` (2/2 passando em `tests/config.test.ts`), `npm run typecheck` (sem erros) e `npm run build` (sucesso em 97 ms).
- Desempenho medido (quadros por segundo, onde): Não aplicável ainda (sem laço de jogo ativo nesta tarefa).
- Arquivos principais alterados:
  - `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `.gitignore`
  - `index.html`, `src/style.css`, `src/main.ts`
  - `src/combat/config.ts`, `tests/config.test.ts`
- Como testar (passo a passo para o Alex no celular):
  - Ainda sem link publicado. Localmente no computador: `npm run dev` e abrir a URL exibida no navegador; deve aparecer a tela cor de papel (`#E8E4D9`) com o título do laboratório.
- Próximo passo: Tarefa 2 — Laço de jogo (passo fixo de 60 Hz com acumulador, pausa ao perder visibilidade) e câmera com zoom para telas largas e rotação automática para paisagem.

## Pendências para o Alex
- Nenhuma até o momento.

## Avaliação do visual (tarefa 7)
- (A ser preenchida ao concluir a Tarefa 7.)
