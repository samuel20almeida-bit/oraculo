# VSL ORÁCULO — A Revolução Laplace

Projeto [HyperFrames](https://github.com/heygen-com/hyperframes) (HTML → MP4) da VSL.

- `ROTEIRO.md`: o roteiro melhorado e a lista do que mudou.
- `index.html` + `compositions/`: o vídeo (um arquivo por ato, mais `hud.html` com os rótulos e o mapa).
- `assets/`: artes, logos e ícones do kit de referências, narração, trilha e efeitos.
- `build/`: os scripts que geram tudo.
- `renders/oraculo-vsl.mp4`: o vídeo pronto.

## Como refazer

Os arquivos de áudio (`assets/voice/*.wav`, `assets/audio/*.wav`) não ficam no git por serem grandes; os três primeiros comandos abaixo os recriam.

Precisa de Node 22+, ffmpeg, Python 3 e `pip install kokoro-onnx soundfile numpy`.

```bash
python3 build/tts.py     # narração (edite as falas em build/roteiro.py)
python3 build/build.py   # cenas (index.html e compositions/)
python3 build/audio.py   # trilha e efeitos
python3 build/roteiro_md.py  # atualiza o ROTEIRO.md
npx hyperframes check    # confere
npx hyperframes render --quality looks -o renders/oraculo-vsl.mp4
```

`index.html` e `compositions/` são gerados por `build/build.py`: mude o script e rode de novo, senão a edição manual se perde.

## Trocar a voz pela sua

Grave cada fala como `assets/voice/<id>.wav` (os ids estão em `build/roteiro.py`) e adapte `build/tts.py` para pular a geração; o resto do vídeo se ajusta sozinho ao tempo de cada fala.
