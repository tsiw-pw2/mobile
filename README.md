# Mariva Mobile

Aplicação móvel (React Native + Expo) da **Mariva**, a plataforma de campanhas de limpeza de praias.
Consome a API REST que está em [`../api`](../api) (cópia de [tsiw-pw2/api](https://github.com/tsiw-pw2/api)) e leva
para o telemóvel as funcionalidades principais do frontend ([tsiw-pw2/web](https://github.com/tsiw-pw2/web)).

Projeto de Computação Móvel e Ubíqua — TSIW / ESMAD 2026/27.

## Funcionalidades

| Área | O que faz | Perfil |
| ---- | --------- | ------ |
| Autenticação | Login, registo (com data de nascimento), sessão persistente em armazenamento seguro, logout | Todos |
| Mapa | Mapa com todas as praias; destaca as que têm campanhas ativas (`GET /campaigns/public-map`) | Todos |
| Campanhas | Lista com pesquisa, filtros por estado, distrito, praia e data, "As minhas" e scroll infinito | Todos |
| Detalhe da campanha | Datas, ponto de encontro, organizador, métricas, praias, resíduos por tipo | Todos |
| Inscrição | Inscrever-se e cancelar inscrição (idade mínima de 16 anos) | Voluntário |
| Recolhas | Registar recolhas de resíduos (praia, resíduo, quantidade e peso em kg, obrigatório) e ver o histórico | Organizador, admin (inscritos confirmados só consultam) |
| Comentários | Comentar campanhas concluídas; ocultar/mostrar comentários | Todos / organizador |
| Gestão de inscrições | Confirmar, recusar e marcar presença dos voluntários | Organizador, admin |
| Gestão de campanhas | Criar campanha, mudar estado, eliminar | Organizador, admin |
| Praias | Lista com pesquisa; abrir a praia na app de mapas | Todos |
| Painel | Métricas globais, próxima campanha, tendência mensal, top praias | Organizador, admin |
| Perfil | Ver e editar dados, alterar palavra-passe | Todos |
| O meu impacto | Campanhas com presença confirmada, resíduos recolhidos e histórico de inscrições | Todos |

## Tecnologias

- Expo SDK 58, React Native 0.88, TypeScript
- Expo Router (navegação por ficheiros em `src/app/`)
- `expo-secure-store` para guardar o JWT
- TanStack Query para pedidos e cache (`src/api/queries.ts`), zod para validar as respostas (`src/api/schemas.ts`)
- `@react-native-community/netinfo` para detetar a falta de rede
- react-hook-form com zod nos formulários (`src/lib/forms.ts`, `src/components/form.tsx`), seletores de data e hora do sistema e `react-native-keyboard-controller`
- date-fns para datas
- `react-native-maps` para o mapa

## Estrutura

```
src/
  app/                 ecrãs (Expo Router)
    (tabs)/            separadores: Mapa, Campanhas, Praias, Painel, Perfil
    campaign/          detalhe, nova campanha, registo de recolha
    profile/           editar perfil, alterar palavra-passe
    login.tsx, register.tsx
  api/                 cliente HTTP, tipos e chamadas à API
  components/          componentes de interface reutilizáveis
  context/             sessão do utilizador (AuthContext)
  lib/                 configuração, tema e regras de domínio
```

## Como correr

### 1. API

Na pasta [`../api`](../api), seguir o [README da API](../api/README.md): MySQL, `pnpm install --no-frozen-lockfile`,
`.env`, `pnpm run dev` e `pnpm run db:seed` para ter dados de demonstração.

Por defeito a API escuta apenas em `127.0.0.1`. **Para testar num telemóvel físico**, acrescentar ao
`api/.env`:

```
HOST=0.0.0.0
```

(O `app.js` da API já lê esta variável; não é preciso alterar código.)

### 2. App

```bash
npm install
cp .env.example .env
npx expo start
```

Em desenvolvimento, deixar `EXPO_PUBLIC_API_URL` vazio: a app descobre o endereço sozinha e continua a
funcionar quando o computador muda de rede.

| Onde | Endereço usado com a variável vazia |
| ---- | ----------------------------------- |
| Emulador Android | `http://10.0.2.2:3000` |
| Simulador iOS | `http://127.0.0.1:3000` |
| Telemóvel com Expo Go | `http://<IP-do-computador>:3000` (o mesmo IP do Metro) |

Um APK gerado com o EAS não tem Metro para detetar o IP: usa o endereço definido em `eas.json`.


Depois, no terminal do Expo: `a` (Android), `i` (iOS) ou ler o QR code com a app Expo Go.

### Contas de demonstração (após o seed da API)

Palavra-passe: `Demo2026!`

| Email | Perfil |
| ----- | ------ |
| `admin@demo.pt` | Administrador |
| `organizador@demo.pt` | Organizador |
| `voluntario2@demo.pt` | Voluntário (pode inscrever-se na campanha de Espinho) |

## Comandos úteis

| Comando | Descrição |
| ------- | --------- |
| `npx expo start` | Servidor de desenvolvimento |
| `npm run typecheck` | Verificação de tipos TypeScript |
| `npx expo-doctor` | Diagnóstico de dependências |

## Notas

- O JWT fica no `SecureStore`. Quando expira, a app tenta renová-lo com `PATCH /sessions/current`
  (cookie de refresh gerido pelo sistema); se falhar, volta ao ecrã de login.
- As funcionalidades de backoffice do administrador (gestão de utilizadores e de categorias de resíduos)
  ficaram de fora da app móvel; continuam disponíveis no frontend web.

## Testes manuais

A lista do que testar no iPhone está em `README_TESTES.md`, na pasta principal do projeto.
