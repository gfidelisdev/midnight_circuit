## GitHub Pages

O jogo e o editor são aplicações estáticas: não precisam executar `server.js` na hospedagem.

1. Em **Settings → Pages → Build and deployment**, selecione **Source: GitHub Actions**.
2. Faça merge do PR que adiciona `.github/workflows/deploy-pages.yml` à branch `main`.
3. Cada push em `main` acionará uma nova publicação. Também é possível usar **Actions → Deploy Midnight Circuit to GitHub Pages → Run workflow**.
4. Após a primeira publicação, o jogo ficará em https://gfidelisdev.github.io/midnight_circuit/ e o editor em https://gfidelisdev.github.io/midnight_circuit/editor.html.

O workflow empacota `index.html`, `editor.html`, `js/*.js`, `assets/circuit/` e `assets/audio/powertrain/`. A pasta dos circuitos contém as texturas WebP e os prédios GLB carregados sob demanda pelo jogo e pelo editor. Os modelos anteriores continuam incorporados em `js/assets.js`. As bibliotecas Three.js e as fontes usam CDNs e exigem internet na primeira visita.

Os comandos `node tests/circuit-art.cjs` e `node tests/audio.cjs` verificam os arquivos no repositório. Antes de publicar, o workflow executa a mesma verificação em `_site` para detectar recursos ausentes e arquivos incompatíveis com o carregador de prédios.

Para testar localmente, use `node server.js` e abra http://127.0.0.1:8080.

Nota: o editor salva alterações no armazenamento local do navegador; não publica nem sincroniza automaticamente circuitos editados ao repositório.
