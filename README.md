# Discord-Fake-Mute-Deafen-Plugin

Plugin de BetterDiscord para simular estado de mute/deafen no Discord (fake mute / fake deafen), com um botão discreto ao lado do controle de microfone.

## O que faz

- Adiciona um ícone pequeno perto do botão de microfone.
- Abre um painel compacto ao clicar no ícone.
- Permite alternar:
  - **Fake Mute**: mostra seu microfone como mutado.
  - **Fake Deafen**: mostra você como ensurdecido (e também mutado).
- Interface azul, limpa e discreta.
- Crédito no painel: `btc`.

## Instalação (BetterDiscord)

1. Baixe o arquivo [`FakeVoice.plugin.js`](./FakeVoice.plugin.js).
2. No Discord, abra **Configurações do Usuário**.
3. Vá em **Plugins** (BetterDiscord).
4. Clique em **Open Plugins Folder**.
5. Coloque o arquivo `FakeVoice.plugin.js` dentro dessa pasta.
6. Ative o plugin na lista.

## Uso

1. Entre em um canal de voz.
2. Clique no ícone do Fake Voice ao lado do microfone.
3. Ative **Fake Mute** ou **Fake Deafen**.
4. Se o status pedir sincronização, mute/desmute uma vez no Discord.

## Observações

- O plugin intercepta o payload de voz enviado pelo cliente para aplicar os flags de estado.
- Se o Discord atualizar internals, pode ser necessário ajustar o plugin.
- Use por sua conta e risco.

## Créditos

- `btc`
