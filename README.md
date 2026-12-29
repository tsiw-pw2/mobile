# Mariva Mobile

App móvel da Mariva, para organizar limpezas de praias e participar nelas. Feita em React Native com Expo.

Projeto de Computação Móvel e Ubíqua, TSIW / ESMAD, 2026/27.

## Como correr

Precisas de:

- Node.js 22.13 ou mais recente
- A [API](https://github.com/tsiw-pw2/api) a correr no mesmo computador
- Expo Go no telemóvel, na mesma rede Wi-Fi que o computador

```bash
git clone https://github.com/tsiw-pw2/mobile.git
cd mobile
npm install
npx expo start
```

Lê o QR que aparece no terminal: com a câmara no iPhone, ou dentro do Expo Go no Android.

## Entrar

| Perfil | Conta |
| ------ | ----- |
| Voluntário | `voluntario@demo.pt` |
| Organizador | `organizador@demo.pt` |
| Administrador | `admin@demo.pt` |

A palavra-passe é o valor de `SEED_DEFAULT_PASSWORD` no `.env` da API.
