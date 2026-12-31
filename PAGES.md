## GitHub Pages

O jogo e o editor são aplicações estáticas: não precisam executar `server.js` na hospedagem.

1. Em **Settings → Pages → Build and deployment**, selecione **Source: GitHub Actions**.
2. Faça merge do PR que adiciona `.github/workflows/deploy-pages.yml` à branch `main`.
3. Cada push em `main` acionará uma nova publicação. Também é possível usar **Actions → Deploy Midnight Circuit to GitHub Pages → Run workflow**.
4. Após a primeira publicação, o jogo ficará em https://gfidelisdev.github.io/midnight_circuit/ e o editor em https://gfidelisdev.github.io/midnight_circuit/editor.html.

O workflow empacota somente `index.html`, `editor.html` e os scripts `js/*.js` usados pelo navegador. Os arquivos originais em `assets/` são fontes dos modelos: a aplicação usa a versão incorporada em `js/assets.js`. As bibliotecas Three.js e fontes são carregadas por CDNs, exigindo internet na primeira visita.

Para testar localmente, use `node server.js` e abra http://127.0.0.1:8080.

Nota: o editor salva alterações no armazenamento local do navegador; não publica nem sincroniza automaticamente circuitos editados ao repositório.
