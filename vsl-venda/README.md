# ORÁCULO · VSL de venda (HyperFrames)

Vídeo montado a partir de `../vsl/VSL-UNIFICADA.md`, com narração feminina sintética (voz Amanda Kelly, ElevenLabs, áudios em `assets/voice/el/`, fora do git; rode `EL=1 python3 build/tts.py`. A versão com a voz Thalita está em `renders/oraculo-vsl-venda-thalita.mp4`).

## Como refazer

```bash
python3 build/tts.py         # narração (falas em build/roteiro.py)
python3 build/make_build.py  # junta os helpers da VSL do filme com build/cenas.py
python3 build/build.py       # gera index.html e compositions/
python3 build/audio.py       # trilha e efeitos
npx hyperframes render --quality looks -o renders/oraculo-vsl-venda.mp4
```

Edite as cenas em `build/cenas.py`, nunca em `compositions/`. Para usar dentro do filme, mude `MARK = True` em `build/cenas.py` (mostra a marca "Material de cena").

## O que ficou de fora até ter os dados reais

- A história do acerto do bolão (bloco 9 da VSL unificada) e a terceira promessa da agenda.
- Os detalhes do método que a narradora comprou (o que era e quanto custou).
- O horário de encerramento das apostas da Mega da Virada.
- A linha opcional de preço com prazo.
