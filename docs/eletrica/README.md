# Esquema elétrico do GallopIT

- `GallopIT-esquema-eletrico-v1-revA.pdf`: esquema v1 Rev A (14/12/2026), 6 folhas: blocos, esquema, ligações, lista de material, funcionamento, v2 + guião do vídeo.
- `fonte/`: scripts Python que geram o PDF (SVG + HTML, impresso com Chrome headless).
  - `svg.py`: utilitários de desenho SVG
  - `blocos.py`: diagrama de blocos
  - `esquema2.py`: esquema elétrico
  - `build.py`: junta tudo e gera o PDF

Por confirmar para a Rev B: modelo/potência da fonte, corrente dos trincos, alimentação do ESP32 (USB ou buck), fusíveis, díodos, estalo do relé 2 no arranque (GPIO5), cores dos fios.
