# Telas de referência

- `png/`: imagem de cada tela, no tamanho real (1x).
- `html/`: a mesma tela em HTML, com os tokens e classes de `06-ui.md`. Abra no navegador para medir espaçamentos, tamanhos e cores com as ferramentas de desenvolvedor. Precisa de internet só para carregar as fontes do Google Fonts (no app, as fontes são empacotadas).
- `gerador/`: o script Python que gerou as telas e o canvas. `tokens.py` é a fonte da verdade das cores. Para regerar: `pip install playwright`, instalar as fontes com `npm i @fontsource/hanken-grotesk @fontsource/literata @fontsource/jetbrains-mono` numa pasta `fonts/` ao lado e rodar `python3 build.py`.

- `movimento/`: `prototipo.html` (a tela principal com todas as animações de `../13-movimento.md`; abre no navegador, tem câmera lenta, modo reduzido e tema) e `motion.css` (CSS de referência, vai para o app sem mudar valores). Os arquivos `proto.*` e `build.py` montam o protótipo a partir do gerador: `python3 build.py` dentro de `gerador/movimento/`.

O catálogo com a descrição de cada tela está em `../11-telas.md`.
