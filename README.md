# Mariva Mobile

A Mariva junta voluntários e organizadores em limpezas de praias e regista o lixo recolhido em cada uma.

Esta é a app móvel, feita em React Native com Expo. Usa a API REST em [tsiw-pw2/api](https://github.com/tsiw-pw2/api) e partilha as contas e os dados com o site, em [tsiw-pw2/web](https://github.com/tsiw-pw2/web).

Projeto de Computação Móvel e Ubíqua, TSIW / ESMAD, 2026/27.

## Funcionalidades

| Perfil | O que pode fazer |
| ------ | ---------------- |
| **Visitante** (sem conta) | Ver o mapa das praias, a lista das próximas limpezas e a folha de cada uma |
| **Voluntário** | Inscrever-se e cancelar, mostrar o QR de presença ou confirmá-la pela localização, registar resíduos com a inscrição confirmada, comentar limpezas concluídas, ver o seu impacto, partilhar o postal e pedir para organizar |
| **Organizador** | Criar e gerir as suas limpezas, ler o QR dos voluntários, gerir inscrições e presenças, registar pesos, juntar fotografias, gerir praias e ver os números da plataforma |
| **Administrador** | Gerir todas as limpezas, responder aos pedidos para organizar, mudar cargos e bloquear contas |

As categorias de resíduos gerem-se só no site.

### O que usa do telemóvel

| Capacidade | Para quê |
| ---------- | -------- |
| Câmara | Ler o QR de presença e tirar fotografias |
| Localização | Confirmar a presença a 500 m ou menos da praia |
| Giroscópio | Rodar o pulso duas vezes abre o QR |
| Vibração | Confirmar a leitura do QR, o gesto e as ações |
| Notificações locais | Lembrar a limpeza na véspera, às 18h |
| SQLite | Guardar os pesos registados sem rede e enviá-los quando ela volta |
| Armazenamento seguro | Guardar a sessão |

## Como correr

Precisas de:

- Node.js 22.13 ou mais recente (24.3 ou mais recente, se usares o 24)
- A [API](https://github.com/tsiw-pw2/api) a correr no mesmo computador, com `HOST=0.0.0.0` no `.env`
- Expo Go atualizado no telemóvel, que tem de estar na mesma rede Wi-Fi que o computador

```bash
git clone https://github.com/tsiw-pw2/mobile.git
cd mobile
npm install
cp .env.example .env
npx expo start
```

- **iPhone:** lê com a câmara o QR que aparece no terminal.
- **Android:** lê o QR dentro do Expo Go. A app ainda não foi testada num telemóvel Android.

Deixa `EXPO_PUBLIC_API_URL` vazio no `.env`: a app descobre sozinha o endereço do computador. Preenche-o só se a API estiver noutra máquina.

O [COMO_RODAR.md](COMO_RODAR.md) explica tudo passo a passo, incluindo a API, a base de dados e os problemas mais comuns.

### Contas de demonstração

Existem depois de correr `pnpm run db:reset-test` e `pnpm run db:seed-test-data` na API. O primeiro comando apaga tudo o que estiver na base de dados. A palavra-passe é o valor de `SEED_DEFAULT_PASSWORD` no `.env` da API (`Demo2026!`, se não o mudares).

| Conta | Para ver |
| ----- | -------- |
| `voluntario@demo.pt` | Bilhete com QR para hoje, histórico e impacto |
| `resultado@demo.pt` | Resultado e retrospetiva da limpeza de ontem |
| `novo@demo.pt` | A app sem nada feito |
| `organizador@demo.pt` | Criar limpezas, ler QR, pesar e terminar |
| `admin@demo.pt` | Pedidos, pessoas e números |

## Separadores

| Separador | Quem vê |
| --------- | ------- |
| Resumo | Administrador |
| Limpezas | Quem tem conta |
| Praias (mapa) | Todos |
| Impacto | Voluntário |
| Pessoas | Administrador |
| Perfil | Quem tem conta |

Sem sessão iniciada, a app mostra só o mapa, sem barra de separadores.

## Tecnologias

- **Base:** Expo SDK 58, React Native 0.88, TypeScript 6
- **Navegação:** Expo Router
- **Dados:** TanStack Query para pedidos e cache, Zod para validar as respostas
- **Formulários:** React Hook Form com Zod
- **Mapa e movimento:** react-native-maps e Reanimated
- **No telemóvel:** `expo-secure-store` e `expo-sqlite`
- **Testes:** Jest e Playwright

## Estrutura

```text
src/
  app/            ecrãs e navegação: cada ficheiro é uma rota
    (tabs)/       separadores
    beach/        criar e editar praias
    campaign/     detalhe, criar, dia da limpeza, resíduos e resultado
    people/       ficha de uma pessoa e bloquear conta
    presence/     bilhete com QR e leitor
    profile/      dados, impacto, lembretes e pesos por enviar
  api/            cliente HTTP, validação, consultas e fila de envio
  components/     componentes reutilizáveis
  context/        sessão
  hooks/          lógica partilhada, como o gesto do pulso
  lib/            regras de domínio, formulários, armazenamento e tema
tests/            testes unitários e de componentes
e2e/              testes de percursos, por perfil
```

No código, uma limpeza chama-se `campaign`, tal como na API.

## Comandos

| Comando | O que faz |
| ------- | --------- |
| `npx expo start` | Arranca a app em desenvolvimento |
| `npm test` | Testes unitários e de componentes |
| `npm run test:e2e` | Testes de percursos no browser |
| `npm run typecheck` | Verifica os tipos |
| `npm run lint` | Verifica o estilo do código |

Os testes de percursos precisam do Google Chrome, da pasta `api` ao lado desta, com as dependências instaladas, e de um MySQL local. Usam as credenciais do `.env` da API e criam uma base própria, `limpeza_praias_e2e`. Se esse `.env` apontar para o Supabase, muda primeiro as variáveis `DB_*` para o MySQL local.

## Sessão e funcionamento sem rede

- O token de acesso fica no armazenamento seguro do telemóvel. Quando expira, a app renova-o; se não conseguir, pede para entrar de novo.
- Cada peso é guardado no telemóvel antes de ser enviado, com um identificador próprio. Repetir o envio não conta os quilos duas vezes.
- Ler o QR de um voluntário precisa de rede. Mostrar o próprio QR não precisa, se o bilhete já tiver sido carregado.

## Limitações

- Funciona no Expo Go e não está publicada em nenhuma loja.
- Não foi testada em Android nem em iPad.
- A recuperação da palavra-passe só envia email se a API tiver um servidor configurado. Sem ele, o código aparece no terminal da API.
