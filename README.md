# Bar Campeão - AABB • 0.7 • demonstração local
Use apenas contas, pedidos e valores fictícios. Sem cobrança real.
Extraia a pasta inteira em um local gravável. Requer Node.js 24 ou superior. No Windows abra Iniciar.cmd ou rode node server.cjs no terminal da pasta. Acesse http://127.0.0.1:3877 e mantenha o terminal aberto. Ctrl+C encerra. O SQLite cria clube.db nessa pasta. Reiniciar preserva registros e encerra sessões. O código do moderador aparece no terminal e muda a cada execução por padrão.

## Teste Android USB • versão 0.7

Esta versão é para homologação em um PC Windows e um Android ARM por cabo de dados. O app USB tem identificação própria, diferente da edição Demo. Use exclusivamente dados fictícios. Não há pagamentos ou mensagens reais. A fila do computador e o celular usam o mesmo banco local. O computador precisa ficar ligado e conectado.

### Preparar o computador e o aparelho
1. Extraia o código da versão 0.7 em uma pasta gravável com Node.js 24 ou superior. Feche qualquer servidor anterior do clube. Para preservar os testes anteriores, com os servidores parados faça uma cópia de segurança de clube.db e copie esse arquivo para a nova pasta sem substituir outro banco.
2. Se não tiver ADB instalado, baixe o [SDK Platform-Tools para Windows](https://developer.android.com/tools/releases/platform-tools?hl=pt-br) do site do Android. Extraia a pasta platform-tools junto de Conectar-USB.cmd. O arquivo esperado é platform-tools/adb.exe.
3. Obtenha o ZIP Bar-Campeao-Android-USB em Actions → Android USB, na execução aprovada. Dentro dele estão Bar-Campeao-USB.apk e SHA256SUMS. Confira a soma SHA-256 do APK com Get-FileHash no PowerShell e compare com SHA256SUMS. Instale no telefone apenas a versão de teste do projeto.
4. Use um aparelho de teste e um PC de confiança. No Android, ative a depuração USB nas opções do desenvolvedor para este teste. Conecte só um aparelho por cabo de dados e autorize apenas o computador de teste. Evite autorizações permanentes.
5. Execute Conectar-USB.cmd no PC. Ele testa o ADB e estabelece o redirecionamento da porta 3877 sem substituir outra regra. O servidor escuta apenas em 127.0.0.1. Deixe a janela aberta. Não execute Iniciar.cmd simultaneamente.
6. Entre no painel do computador em Moderação com o código exibido no terminal. Em outro perfil do navegador, se desejar, teste o funcionário cadastrado em Gestão. Abra Bar Campeão USB no telefone. Aguarde a faixa de conexão.

### Validar um pedido
- Cadastre um cliente fictício. Para simular o cadastro, use CPF 123.456.789-09 e telefone (11) 90000-0000. Não reutilize senhas reais.
- Adicione dois sucos de laranja e R$ 3 de gorjeta para Ana. Confira R$ 21 e escolha Churrasqueira. O número será C1 se o banco estiver vazio.
- Confirme que o pedido entrou na fila do PC. Mude a entrega para Bar no telefone. A senha deve permanecer igual e a observação deve aparecer no painel.
- Avance no PC para Em preparo e depois Pronto. Mantenha o app aberto no celular para verificar alerta e vibração. O telefone consulta o servidor a cada três segundos e a vibração depende do aparelho. O painel recebe eventos de atualização e mantém consulta de reserva a cada quatro segundos. Formulários em edição podem segurar a atualização visual.
- Faça a entrega e confira o histórico. Acompanhe em Gestão as prévias de avisos se tiver autorizado o WhatsApp. As prévias não são enviadas.

### Encerrar e solucionar problemas
- Encerre com Ctrl+C na janela do servidor antes de desconectar o cabo. O iniciador remove o redirecionamento que criou. Desative a depuração USB depois do teste.
- Se o cabo soltar, feche o servidor e reconecte com o iniciador. Confira os pedidos existentes antes de tentar confirmar uma compra de novo.
- Se aparecer erro de aparelho, verifique cabo, driver USB, autorização do PC e se há outro aparelho ou emulador conectado. Um erro de porta ocupada pede que a outra instância do servidor seja encerrada.
- O aplicativo não acessa o servidor pela internet ou Wi-Fi. Não abra portas no roteador. Esta compilação não inclui notificações em segundo plano.

### Testes automatizados
Execute node test.cjs, node usb.test.cjs, node mobile/demo.test.cjs e node http.test.cjs. A última suíte requer sockets TCP locais liberados e usa banco em memória. O teste USB simula as respostas do ADB. Os testes não comprovam o funcionamento do aparelho físico.

## Android • versão anterior 0.6 sem servidor

A versão Bar Campeão Demo tem identificador próprio e funciona sem o computador. O aviso amarelo identifica a demonstração. Não exige cadastro, não envia pedidos à cozinha e não cobra valores. Os dados ficam em memória até o processo ser encerrado. O APK é para testes internos em aparelhos Android ARM. Não é um aplicativo assinado para publicação em loja.

1. No GitHub, abra Actions, Android demo e a execução concluída com sucesso. Baixe Bar-Campeao-Android-Demo e extraia o ZIP. O arquivo SHA256SUMS acompanha o APK.
2. Na demonstração, adicione dois sucos, escolha Churrasqueira e informe R$ 3 para Ana. O total deve ser R$ 21.
3. Toque em Simular pedido. Altere o destino para Bar e confira se a senha continua C1 no primeiro pedido.
4. Use os botões Simular para avançar o preparo. Ao chegar a Pronto, o app aberto solicita vibração e exibe um alerta. Avance até Entregue. As etapas são manuais nesta demonstração.

## Versão 0.6 • integrações locais
No painel web, em Gestão, abra Prévias de notificações. O servidor registra uma prévia de WhatsApp na confirmação e outra em Pronto se o perfil tiver autorizado o canal. Em Pronto também registra uma prévia de push. Os textos refletem o destino no instante de cada evento. Somente a moderação vê os últimos 20 registros. Nenhum serviço recebe esses dados e o sistema não reenviará as simulações ao ligar um provedor real.

O módulo integrations.cjs contém um simulador de pagamento em memória para testes automatizados. Ele exercita criação, consulta, aprovação, recusa, cancelamento e estorno. Não altera o checkout, não aceita cartão e não se comunica com um gateway.

## Compilação e ambiente
O fluxo Android USB executa as suítes, gera o projeto Expo e compila com Gradle. Ele verifica a assinatura de teste e o pacote JavaScript antes de publicar o artefato por 14 dias. O arquivo mobile/eas.json também prepara perfis para Expo EAS. O perfil demo usa Android APK e simulador iOS. O perfil preview para aparelhos e o de produção exigem API HTTPS configurada por EXPO_PUBLIC_API_URL, incluindo /api. Não coloque segredos em variáveis públicas. A API atual é local, por isso esses dois perfis precisam de implantação e revisão antes do uso. Nenhuma credencial de publicação está incluída.

## Atualização a partir da versão 0.4 ou 0.5
Feche o servidor antigo e guarde uma cópia de segurança de clube.db. Se extrair esta versão em outra pasta, antes da primeira execução copie o clube.db anterior para a nova pasta, sem substituir outro banco existente. O servidor adiciona tabelas na inicialização. Contas anteriores mantêm acesso e podem completar o cadastro em Meu perfil.

## Novidades da versão 0.5
- O cadastro valida o formato e os dígitos do CPF e conserva somente os dois dígitos finais. Isso não verifica identidade nem identifica cadastros duplicados por CPF. Para testes locais use 123.456.789-09 e (11) 90000-0000. Não forneça dados pessoais reais.
- A autorização de WhatsApp começa desmarcada. O telefone fica no banco local. Nenhuma mensagem é enviada.
- Em Meu perfil, confirme sua senha para editar dados ou gerar um código de recuperação. Guarde o código fora do aplicativo. Ele vale por 30 dias e é invalidado após uso, nova geração, mudança de e-mail ou de senha. Sem código previamente gerado, ainda não há recuperação por e-mail. Use Esqueci a senha para redefinir a senha.
- A sessão expira após oito horas. Trocar ou redefinir a senha encerra todas as sessões do cliente. A opção Encerrar todas faz isso sem alterar a senha.
- A moderação cria acessos individuais em Gestão, na seção Acessos da equipe. O PIN compartilhado da equipe foi desativado. Suspender um acesso invalida as sessões daquele funcionário. O acesso de moderador permanece local pelo terminal.

## Novidades da versão 0.4
Em Gestão, o moderador pode criar, editar, ordenar, programar, pausar e excluir banners. Os horários são locais no formulário e armazenados em milissegundos UTC. O início é inclusivo e o fim exclusivo. Até cinco novidades são exibidas por vez. Sem campanhas ativas, aparece uma mensagem padrão.
Em Catálogo, selecione uma foto para visualizar a prévia. A nova foto substitui a anterior ao salvar. Para apagar a foto, selecione Remover sem escolher outro arquivo.

## Roteiro
1. Abra o endereço em uma janela normal. Entre e crie uma conta de teste com nome completo, CPF de teste, celular fictício, apelido, e-mail fictício e senha exclusiva para teste.
2. Abra uma janela privada no mesmo computador. Entre com o código de moderador no último formulário. Em Gestão libere o fiado para a conta de teste. Use as duas janelas em paralelo.
3. No cliente escolha dois sucos, vá ao carrinho, selecione Churrasqueira e adicione R$ 3 para Ana. Confira R$ 21. Confirme. Em Pedidos troque para Bar. A senha inicial C1 deve permanecer.
4. Na moderação avance o pedido duas vezes. O aviso aparece no cliente com a página aberta. O navegador pode bloquear vibração. Aguarde até quatro segundos. Para evitar interrupções, formulários em edição pausam a atualização da tela. Se necessário, toque novamente em Pedidos.
5. Confira o recebimento parcial, a mensagem privada e a resposta. Para simular outro funcionário, use outro perfil de navegador com o e-mail e a senha criados em Gestão, na opção Equipe.
6. Em Catálogo exporte antes de importar. A aba Produtos do exemplo altera três itens, incluindo a desativação da batata. Revise a prévia. Nesta versão use imagem_url vazia ou a referência media:SKU gerada no arquivo exportado. Cadastre fotos no painel. A planilha não transfere fotos entre bancos. Limite de 500 itens por importação.

## Testes
Execute node test.cjs e node mobile/demo.test.cjs com o Node.js 24 ou superior. A suíte usa SQLite em memória e simula requisições diretamente no servidor. Não altera o banco local.

## Limites
Protótipo web para um único computador. Sem publicação em lojas, acesso pela rede, verificação de identidade, confirmação de telefone e e-mail, envio por WhatsApp, push em segundo plano, cartões ou gateway. A gorjeta é um registro, sem repasse. Caixa acumulado, sem fechamento por turno ou auditoria completa. Antes de qualquer piloto real, implementar autenticação administrativa individual, limites de acesso, privacidade e retenção, validação de arquivos no servidor, backups e testes em dispositivos. Não exponha o servidor à internet.

## Interface do cliente em React Native
O iniciador do Windows abre a versão web com CSS próprio e os painéis. A captura Tela.png mostra essa versão com dados de demonstração em 410 px. O PNG original da marca está incluído nas duas interfaces.

A pasta mobile contém o código experimental do cliente em React Native com Expo e NativeWind 4. O painel continua no navegador. Com Node 24 e acesso ao npm, execute a partir de mobile
    npm install
    npx expo install --check
    npx expo start --clear
Use ambiente de desenvolvimento compatível com Expo SDK 53. Mantenha o servidor local em execução. O app aponta para 127.0.0.1 na porta 3877. Em emulador Android com ADB execute adb reverse tcp:3877 tcp:3877 antes de abrir. Para o simulador iOS, execute o servidor no mesmo Mac. Celular fora desse ambiente não acessa diretamente o servidor do PC. Não há APK ou IPA incluído.

O fluxo HTTP foi testado com clientes Node. Sessão por cookie e funcionamento no Android físico ainda precisam de validação. A versão web é a referência disponível para demonstração. Apenas dados fictícios.

## Pagamentos opcionais

Consulte [PAGAMENTOS.md](PAGAMENTOS.md) para configurar o gateway da empresa e habilitar os métodos no painel do moderador.

## Conta individual do moderador

A conta de moderação pertence ao banco local do servidor. Em uma instalação nova, com o servidor parado, execute uma única vez `node criar-moderador.cjs nome_do_login` na pasta do projeto. O comando recusa substituir uma conta existente. Para uma instalação já provisionada, basta reiniciar o servidor.

1. No computador do servidor, abra http://127.0.0.1:3877 e escolha **Entrar → Moderação**.
2. No primeiro acesso, informe o login, o código exibido ao iniciar o servidor e uma senha de pelo menos 12 caracteres. Confirme a senha e clique em **Ativar e entrar**. Se o servidor reiniciar antes da ativação, use o novo código.
3. Nos próximos acessos, use login e senha. O código compartilhado não funciona em bancos com conta provisionada.
4. Para alterar a senha, abra **Gestão → Conta de moderação**. A troca encerra as sessões de moderação. Guarde a senha em local privado. Não há recuperação automática por e-mail.

A moderação fica no painel local do computador. Os aplicativos de cliente na rede do clube não aceitam login de moderador. Após ativar a conta, faça um backup novo. Uma cópia anterior à ativação não contém a nova senha.

## iOS

O fluxo **iOS simulator** gera o pacote JavaScript e os recursos iOS com Expo. O arquivo ios-js-simulator não é instalável em iPhone. A opção manual native usa macOS e Xcode para montar o aplicativo de simulador e registrar uma captura. O endereço local de teste aponta para o Mac que executa o simulador. Para um aparelho físico ou TestFlight, configure a API HTTPS, a assinatura Apple e uma compilação separada para dispositivos.
