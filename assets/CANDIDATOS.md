# Pesquisa visual dos circuitos

O jogo já usa modelos de três coleções e sete materiais. Veja em [CREDITS.md](CREDITS.md) a seleção por circuito, autoria e otimizações. Os números das tabelas abaixo se referem aos arquivos originais. O Ultimate Buildings Pack permanece como alternativa para bairros distantes. A cota de download impediu a avaliação desse pacote nesta rodada. Old Tyre continua como referência para uma futura revisão dos pneus.

## Construções

| Circuito | Fonte e licença declarada | Aplicação proposta |
| --- | --- | --- |
| La Hoyada | [Low Poly City Kit, kkyqr](https://kkyqr.itch.io/low-poly-city-kit) · CC0 1.0 | Casas em diferentes estados de conservação, lojas e oficinas nas encostas. Até 1.500 triângulos e 150 KB por GLB. Variar cores e alturas sem substituir os cholets de El Alto. |
| Paris | [Parisian Apartment Building, Mint](https://mint.gg/free-3d-models/parisian-apartment-building) · CC0 1.0 | Prédio com mansarda e balcões de ferro para uma esquina de destaque. O GLB tem 19.590 triângulos, 2,4 MB e altura original de 1,9 m. Ajustar a escala pelos andares e reduzir a geometria para as vistas distantes. |
| Neon Downtown | [Downtown City MegaKit, Quaternius](https://quaternius.itch.io/downtown-city-megakit) · CC0 | Combinar módulos de lojas e fachadas em glTF em poucos quarteirões. Testar janelas emissivas com o bloom ligado e desligado. |
| Bairros ao fundo | [Ultimate Buildings Pack, Quaternius](https://quaternius.com/packs/ultimatetexturedbuildings.html) · CC0 | Alternativa com atlas e paletas intercambiáveis. Converter para GLB antes de avaliar no navegador. |

## Materiais

Os mapas e modelos da [Poly Haven](https://polyhaven.com/license) usam CC0. Baixar somente os mapas necessários, preservar os créditos de cada item ao importar e servir cópias locais.

| Fonte | Primeiro teste |
| --- | --- |
| [Asphalt 01](https://polyhaven.com/a/asphalt_01) | Aplicar no asfalto com repetição em metros. Manter pintura, marcas de pneu e zebras em camadas separadas. |
| [Red Brick](https://polyhaven.com/a/red_brick) | Variar tijolos aparentes nas casas de La Hoyada sem alterar as aberturas das fachadas. |
| [Cobblestone Pavement](https://polyhaven.com/a/cobblestone_pavement) | Alinhar o calçamento da área do Louvre ao trecho de aderência reduzida. |
| [Sandstone Blocks 05](https://polyhaven.com/a/sandstone_blocks_05) | Testar em muros de contenção e nas bases das pontes, com menor contraste à distância. |
| [Old Tyre](https://polyhaven.com/a/old_tyre) | Referência de banda de rodagem e borracha. Avaliar a projeção sobre a roda existente antes de considerar substituir a malha. |

## Critérios para o protótipo

1. Comparar capturas da mesma câmera e trecho a 60 e 180 km/h. Conferir repetição, cintilação e contraste com as placas de frenagem.
2. Começar com mapas de 1.024 px no asfalto e 512 px nas fachadas. Usar mipmaps, cor em sRGB, normais OpenGL e rugosidade em espaço linear.
3. Medir bytes transferidos, tempo até a largada, chamadas de desenho e tempo de quadro em celular. Instanciar construções repetidas e limitar detalhes 3D à primeira fileira junto à pista.
4. O Pages hoje publica os scripts com assets incorporados. Se forem usados GLB ou mapas externos, incluir os arquivos otimizados no empacotamento e testar as URLs relativas em /midnight_circuit/.
