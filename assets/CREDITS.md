# Free & CC0 Web Assets Credits

- **3D Vehicles (`assets/vehicles/*.glb`)**: Kenney Car Kit (CC0 1.0 Universal Public Domain) — https://kenney.nl/assets/car-kit
- **3D Buildings (`assets/buildings/*.glb`)**: Kenney City Kit Commercial, Suburban & Industrial (CC0 1.0 Universal Public Domain) — https://kenney.nl/assets
- **Vehicle & Engine Audio (`assets/audio/*.ogg`)**:
  - Kenney Racing Starter Kit (`skid.ogg`, `impact.ogg`) — CC0 1.0 Public Domain (https://github.com/KenneyNL/Starter-Kit-Racing)
  - Poimandres Racing Game (`engine.ogg`, `accelerate.ogg`) — MIT/CC0 (https://github.com/pmndrs/racing-game)
  - OMG-Audio (`motor.ogg`) — CC0 Public Domain (https://github.com/JustGoscha/omg-audio)

## Cenários dos circuitos

Os recursos abaixo em `assets/circuit/` usam [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). O jogo e o editor carregam as cópias locais conforme o circuito.

### Modelos 3D

| Circuito | Arquivo | Triângulos por instância | Autor e fonte |
| --- | --- | ---: | --- |
| Paris | `paris.glb` | 4.897 | Mint, [Parisian Apartment Building](https://mint.gg/free-3d-models/parisian-apartment-building) |
| Neon Downtown | `downtown.glb` | 4.802 | Quaternius, [Downtown City MegaKit Standard](https://quaternius.itch.io/downtown-city-megakit), `Building_Medium_2_001.fbx` |
| La Hoyada | `casa_terraco.glb`, `loja_esquina.glb` | 1.376 e 652 | Kayque Rotondo e Cláudia Dias Roxinol, [Kit Cidade Low Poly][kit] |
| Serra Alta | `casa_madeira_sul.glb` | 1.404 | Kayque Rotondo e Cláudia Dias Roxinol, [Kit Cidade Low Poly][kit] |
| Havaí | `hotel.glb` | 962 | Kayque Rotondo e Cláudia Dias Roxinol, [Kit Cidade Low Poly][kit] |
| Vale Vermelho | `oficina.glb` | 1.164 | Kayque Rotondo e Cláudia Dias Roxinol, [Kit Cidade Low Poly][kit] |

[kit]: https://github.com/kayquer/kit-cidade-lowpoly/tree/7936e2e069c0dee5804eff67b023a3f982af415d/models

As malhas de Paris e Neon Downtown foram simplificadas no Blender. O prédio de Paris conserva o mapa de cor em JPEG de 512 px e recebe normais recalculadas no carregamento. Os demais usam cores por vértice. Cada GLB contém uma única malha com uma primitiva para agrupar as cópias na cena.

### Texturas

Os [materiais da Poly Haven](https://polyhaven.com/license) foram adaptados a partir dos mapas de cor de 1K. As versões WebP em tons de cinza modulam as cores de cada cenário. As faixas, os sulcos das zebras, as juntas das calçadas e as grelhas de drenagem são desenhados pelo jogo.

| Arquivo | Fonte | Autoria | Uso |
| --- | --- | --- | --- |
| `asphalt.webp` | [Asphalt 01](https://polyhaven.com/a/asphalt_01) | Charlotte Baglioni (fotografia) e Dario Barresi (processamento) | Pista, zebras e piso de Neon Downtown |
| `cobblestone_pavement.webp` | [Cobblestone Pavement](https://polyhaven.com/a/cobblestone_pavement) | Charlotte Baglioni | Piso de Paris e paralelepípedos do Louvre |
| `sandstone_blocks_05.webp` | [Sandstone Blocks 05](https://polyhaven.com/a/sandstone_blocks_05) | Rob Tuytel | Calçadas urbanas e parapeitos em Paris |
| `red_brick.webp` | [Red Brick](https://polyhaven.com/a/red_brick) | Rob Tuytel | Alvenaria de La Hoyada |
| `rocky_terrain_02.webp` | [Rocky Terrain 02](https://polyhaven.com/a/rocky_terrain_02) | Amal Kumar | Encostas e acostamentos de La Hoyada |
| `sand_01.webp` | [Sand 01](https://polyhaven.com/a/sand_01) | Rob Tuytel | Solo e acostamentos do Vale Vermelho |
| `aerial_grass_rock.webp` | [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock) | Rob Tuytel | Relevo e acostamentos da Serra Alta e do Havaí |

## Áudio dos motores

Os cinco loops WAV em `assets/audio/powertrain/` foram produzidos para Midnight Circuit com OpenAI Sound. São efeitos gerados e editados para o jogo. As três fontes simulam um V8 em marcha lenta, um V8 sob carga e um motor de competição em alta rotação. A edição inclui filtragem, compensação da variação de rotação, ajuste de nível e emendas por correlação e transição gradual. Os modelos compartilham essas amostras e têm perfis próprios de frequência, admissão, escape e turbo.

As amostras OGG já incorporadas em `js/assets.js` continuam fornecendo derrapagens, impactos e o som de reserva dos motores.
