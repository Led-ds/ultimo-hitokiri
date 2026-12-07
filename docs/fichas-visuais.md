# Fichas Visuais — Ren e Capitão Sasaki (M0.1)

Este documento define as proporções, silhuetas, vestes e poses-chave de **Ren** e do **Capitão Sasaki** no estilo sumi-e de alto contraste da paleta do M0 (`#171717`, `#4B4B4B`, `#96938D`, `#E8E4D9`, `#A52B2B`), desenhados por código em recortes articulados (`src/rendering/sumieCharacter.ts`).

---

## 1. Ren (Protagonista)

### Proporções e silhueta
- **Escala base:** `1.00` (altura total aproximada de `106 px` no mundo lógico de `960 × 540`).
- **Centro de gravidade:** baixo e ágil (`hipY = -44 px`, `torsoLen = 36 px`), com leve inclinação para frente mesmo em repouso.
- **Cabeça e marca de silhueta:** cabeça esguia (`r = 9.5 px`), **coque samurai (*chonmage*)** recuado e **fita esvoaçante** para trás — garante leitura instantânea de direção e velocidade mesmo em silhueta pura.
- **Katana:** lâmina de `62 px` com curvatura sutil e fio claro (`#E8E4D9`).

### Roupas
- *Haori* de ronin estreito e gasto, com caimento leve na barra.
- *Hakama* recortado em dois planos de tinta (`#171717` na perna da frente, `#4B4B4B` na de trás) para profundidade sem poluição visual.
- Faixa de cintura (*obi*) em cinza escuro (`#4B4B4B`).

### Poses-chave de Ren
| Pose | Chave no código | Leitura de silhueta |
| --- | --- | --- |
| **Guarda** | `guard` | Centro abaixado (`hipDrop: 7`), lâmina erguida na vertical à frente do rosto para proteger o tronco. |
| **Ataque leve** | `lightWindup1` → `lightSlash1` (e variações 2/3) | Preparação com espada recuada acima ou abaixo da linha do ombro; corte estende tronco à frente com abertura larga de pernas (`strideSpread: 20–22`). |
| **Ataque pesado** | `heavyWindup` → `heavySlash` | Preparação profunda (`torsoLean: -0.28`, `hipDrop: 12`), braços totalmente erguidos atrás da cabeça (`frontArmAngle: -2.45`), descarregando em avanço longo (`torsoLean: 0.50`). |
| **Aparo** | `parry` | Passo firme à frente (`torsoLean: 0.14`), lâmina cruzada em diagonal alta para desviar o aço inimigo. |
| **Esquiva** | `dodge` | Corpo rente ao chão (`hipDrop: 22`, `torsoLean: 0.65`), braços recolhidos para trás; transparência reduzida durante quadros de invulnerabilidade. |
| **Atordoado** | `stagger` | Tronco jogado para trás (`torsoLean: -0.34`), cabeça recuada, espada baixa e aberta — vulnerabilidade imediata. |
| **De joelhos** | `kneeling` | Quadril baixo (`hipDrop: 30`), tronco inclinado e espada apoiada/baixa junto ao chão (usada em transições e queda). |

---

## 2. Capitão Sasaki (Chefe — Milícia de Kyoto)

### Proporções e silhueta
- **Escala base:** `1.09` (mais alto e imponente que Ren, com presença visual dominante no meio da ponte).
- **Postura:** **ereta e firme** (`torsoLean: 0.02` em repouso/guarda), ombros mais largos e base estável.
- **Cabeça e marca de silhueta:** **faixa clara na testa (*hachimaki*)** em `#E8E4D9` com duas pontas curtas atrás da cabeça, diferenciando-o tanto do coque de Ren quanto do chapéu cônico (*jingasa*) do Guarda comum.
- **Katana:** lâmina de `68 px` (um pouco mais longa que a de Ren), reforçando o alcance da investida e da sequência de três cortes.

### Roupas
- ***Haori* de capitão da milícia:** casaco mais estruturado e comprido, com **faixa clara nos ombros e gola** (`#E8E4D9` / `#96938D`) e detalhe claro na barra (inspirado nos uniformes *dandara* de Kyoto em 1864).
- *Hakama* amplo e escuro com *obi* firme na cintura.

### Poses-chave de Capitão Sasaki
| Pose | Chave no código | Leitura de silhueta |
| --- | --- | --- |
| **Guarda** | `guard` | Postura ereta (`torsoLean: 0.02`, `hipDrop: 3`), espada firme na diagonal média à frente do peito. |
| **Ataque leve** | `lightSlash` (série de 3 cortes) | Preparação de ombro firme (`lightWindup`) seguida de corte amplo à frente sem perder a verticalidade do capitão. |
| **Ataque pesado / Investida** | `heavyWindup` → `heavySlash` | **Aviso de 700 ms inconfundível:** recua o pé de apoio, abaixa o quadril (`hipDrop: 14`) e baixa a espada rente à cintura apontando para trás antes de varrer metade da ponte em linha reta. |
| **Aparo** | `parry` | Lâmina cravada na vertical alta, ombros retos absorvendo o impacto. |
| **Esquiva** | `dodge` | Recuo controlado com tronco baixo e espada pronta para contra-ataque. |
| **Atordoado** | `stunned` | Guarda totalmente aberta (`hipDrop: 18`, `torsoLean: 0.32`), cabeça caída e espada baixa — sinaliza janela de golpe final cinematográfico. |
| **De joelhos** | `kneeling` | Ambos os joelhos baixos na madeira (`hipDrop: 32`), tronco curvado para frente (`torsoLean: 0.24`), espada cravada/apoiada no chão — usada na cena da fala final e da escolha (*Poupar* / *Golpe final*). |

---

## 3. Verificação visual na Galeria de Poses

Todas as poses acima podem ser inspecionadas lado a lado abrindo o painel **DEP** (canto superior direito) e selecionando a cena **Galeria de Poses**.
