# Como rodar a Mariva no telemóvel

A app precisa da API e de uma base de dados MySQL, tudo no mesmo computador. Conta com uns 15 minutos na primeira vez.

## 1. O que instalar

- **Node.js 22 ou mais recente**
- **pnpm**: `npm install -g pnpm`
- **MySQL 8**, já a correr
- **Expo Go** no telemóvel (App Store ou Play Store), atualizado

O telemóvel e o computador têm de estar na **mesma rede Wi-Fi**.

## 2. Descarregar o código

As duas pastas ficam lado a lado:

```bash
git clone https://github.com/tsiw-pw2/api.git
git clone -b redesenho https://github.com/tsiw-pw2/mobile.git
```

A versão nova da app está no branch `redesenho`. A API usa o `main`.

## 3. Preparar a API (só na primeira vez)

Cria uma base de dados nova. Não uses o nome `limpeza_praias`, que os dados de teste recusam:

```bash
mysql -u root -p -e "CREATE DATABASE limpeza_praias_mobile CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

Instala e cria o ficheiro de configuração:

```bash
cd api
pnpm install
cp .env.example .env
```

No `api/.env`, preenche ou muda estas linhas:

| Variável | O que pôr |
| --- | --- |
| `DB_USER` e `DB_PASSWORD` | Os do teu MySQL |
| `DB_NAME` | `limpeza_praias_mobile` |
| `JWT_SECRET` | Texto aleatório com 32 caracteres ou mais |
| `REFRESH_TOKEN_SECRET` | Outro texto aleatório, diferente do anterior |
| `HOST` | `0.0.0.0` (acrescenta a linha: sem ela, o telemóvel não chega à API) |

Para gerar cada texto aleatório:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Os dados do Cloudinary e do email podem ficar vazios.

## 4. Arrancar a API

Na pasta `api`:

```bash
pnpm run dev
```

Está pronta quando aparece `API listening on http://0.0.0.0:3000`. Deixa este terminal aberto.

**Só na primeira vez**, abre outro terminal na pasta `api` e cria as contas e os dados de teste:

```bash
pnpm run db:reset-test
pnpm run db:seed-test-data
```

> `db:reset-test` **apaga tudo** o que estiver na base de dados. Não o voltes a correr se quiseres guardar o que criaste.

## 5. Arrancar a app

Noutro terminal, na pasta `mobile`:

```bash
npm install
cp .env.example .env
npx expo start
```

Deixa `EXPO_PUBLIC_API_URL` vazio: a app descobre sozinha o endereço do computador.

- **iPhone:** lê o QR do terminal com a câmara.
- **Android:** lê o QR dentro do Expo Go. A app foi preparada para iPhone e ainda não foi testada em Android.

Se o telemóvel pedir acesso à rede local, aceita.

## 6. Entrar

A palavra-passe de todas as contas é o valor de `SEED_DEFAULT_PASSWORD`, no `api/.env`.

| Conta | Para ver |
| --- | --- |
| `voluntario@demo.pt` | Bilhete com QR para hoje, histórico e impacto |
| `resultado@demo.pt` | Resultado e retrospetiva da limpeza de ontem |
| `novo@demo.pt` | A app sem nada feito: primeira inscrição |
| `organizador@demo.pt` | Criar limpezas, ler QR, pesar e terminar |
| `admin@demo.pt` | Pedidos, pessoas e números |

## Nas vezes seguintes

1. Na pasta `api`: `pnpm run dev`
2. Na pasta `mobile`: `npx expo start`
3. Num dia diferente, na pasta `api`: `pnpm run db:seed-test-data`, para "hoje", "ontem" e "amanhã" baterem certo. Apaga o que fizeste dentro das limpezas de teste; as que criaste na app ficam.

Depois de um `git pull`, corre também `pnpm install` e `pnpm run db:migrate` na `api`, e `npm install` na `mobile`.

## Se não funcionar

| O que acontece | O que fazer |
| --- | --- |
| A app abre mas diz "Sem ligação" | Abre `http://IP-DO-COMPUTADOR:3000` no browser do telemóvel. Se não responder, confirma `HOST=0.0.0.0`, a rede Wi-Fi e a firewall do computador |
| O Expo Go não carrega a app | A rede pode bloquear ligações entre aparelhos, como a da escola. Usa o hotspot do telemóvel |
| O Expo Go diz que a versão não é compatível | Atualiza o Expo Go. A app usa o Expo SDK 58 |
| A API para logo ao arrancar | Lê o erro: costuma ser o MySQL desligado, a palavra-passe da base de dados ou um dos dois textos aleatórios em falta |
| A palavra-passe não entra | Corre `pnpm run db:seed-test-data`, que a repõe |
| Deixa de aceitar entradas depois de muitas tentativas | Espera 15 minutos ou reinicia a API |
| A app mostra uma versão antiga | `npx expo start --clear` |
| Recuperar a palavra-passe não envia email | É normal sem email configurado: o código aparece no terminal da API |
