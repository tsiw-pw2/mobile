# Testes a fazer na app móvel

Lista do que tens de testar à mão no iPhone. É atualizada em cada passo do plano.
O resto já foi testado de forma automática, no browser ou na API.

**Como abrir:** Expo Go no iPhone, na mesma rede Wi-Fi do Mac, com a API e o Expo ligados.
**Como usar:** troca `[ ]` por `[x]` quando passar. Se falhar, escreve ao lado o que aconteceu.

## Base
- [ ] A app abre no Expo Go e o mapa mostra as praias com campanha.
- [ ] Fechar a app por completo e voltar a abrir: a sessão mantém-se.
- [ ] No dia seguinte (o token dura 1 dia), a app continua com a sessão aberta.

## Passo 3: dados e ligação
- [ ] Modo de voo com a lista de campanhas aberta: aparece o aviso "Sem ligação" e os dados ficam. Ao desligar, atualiza.
- [ ] Modo de voo antes de abrir um ecrã novo: aparece "Sem ligação" com "Tentar novamente".
- [ ] QR de um voluntário no iPhone e presença marcada na web: o visto aparece em cerca de 5 segundos, com vibração.
- [ ] Ler um QR com a câmara e recusar a permissão da câmara.
- [ ] Puxar as listas para baixo atualiza-as.

## Passo 4: formulários
- [ ] Criar conta: a data de nascimento abre o seletor do iPhone, em português; Cancelar não muda nada, Confirmar preenche.
- [ ] Editar perfil: "Limpar" apaga a data de nascimento.
- [ ] Nova campanha: escolher início, fim e hora. O fim não deixa escolher antes do início. O painel abre por cima do ecrã.
- [ ] Em todos os formulários, o teclado não tapa o campo ativo (ver o último campo de cada um).
- [ ] Comentário numa campanha: o teclado não tapa a caixa de texto.
- [ ] Guardar com campos vazios: cada erro aparece junto do seu campo.

## Passo 5: campanhas, filtros e praias
- [ ] Mudar de separador e abrir ecrãs: sem animação de transição.
- [ ] Campanhas: os filtros "Distrito" e "Data" abrem o painel, e a lista longa desliza dentro dele.
- [ ] Editar uma campanha minha: os dados vêm preenchidos e o ecrã abre por cima da campanha.
- [ ] Cancelar uma campanha: o painel de confirmação abre e a campanha sai do mapa.
- [ ] Nova praia: tocar no mapa preenche latitude e longitude; arrastar o pino também.
- [ ] Nova praia: dá para deslizar o ecrã e mover o mapa sem um atrapalhar o outro.
- [ ] Eliminar uma praia de teste (não uma que esteja em campanhas).
- [ ] VoiceOver ligado: botões só com ícone e campos dizem o que são.

## Passo 6: vagas e regras das campanhas
- [ ] Nova campanha com 2 vagas: o campo "Vagas" abre o teclado numérico e o detalhe mostra "2 vagas livres de 2".
- [ ] Com duas contas (iPhone e web), ocupar as vagas: a terceira pessoa vê "Esta campanha já não tem vagas."
- [ ] Cancelar uma inscrição: a vaga volta a aparecer livre ao puxar o ecrã para baixo.
- [ ] Registar recolha numa campanha futura: aparece "Ainda não começou".
- [ ] Eliminar uma praia usada numa campanha: o painel explica que não é possível.
- [ ] Entrar com a mesma conta no iPhone e na web: nenhuma das duas perde a sessão, nem no dia seguinte.
