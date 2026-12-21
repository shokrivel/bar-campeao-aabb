# Bar Campeão - AABB • 0.5 • demonstração local
Use apenas contas, pedidos e valores fictícios. Sem cobrança real.
Extraia a pasta inteira em um local gravável. Requer Node.js 24 ou superior. No Windows abra Iniciar.cmd ou rode node server.cjs no terminal da pasta. Acesse http://127.0.0.1:3877 e mantenha o terminal aberto. Ctrl+C encerra. O SQLite cria clube.db nessa pasta. Reiniciar preserva registros e encerra sessões. O código do moderador aparece no terminal e muda a cada execução por padrão.

## Atualização da versão 0.4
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
Execute node test.cjs com o Node.js 24 ou superior. A suíte usa SQLite em memória e simula requisições diretamente no servidor. Não altera o banco local.

## Limites
Protótipo web para um único computador. Sem publicação, aplicações nativas, acesso pela rede, verificação de identidade, confirmação de telefone e e-mail, envio por WhatsApp, push em segundo plano, cartões ou gateway. A gorjeta é um registro, sem repasse. Caixa acumulado, sem fechamento por turno ou auditoria completa. Antes de qualquer piloto real, implementar autenticação administrativa individual, limites de acesso, privacidade e retenção, validação de arquivos no servidor, backups e testes em dispositivos. Não exponha o servidor à internet.

## Interface do cliente em React Native
O iniciador do Windows abre a versão web com CSS próprio e os painéis. A captura Tela.png mostra essa versão com dados de demonstração em 410 px. O PNG original da marca está incluído nas duas interfaces.

A pasta mobile contém o código experimental do cliente em React Native com Expo e NativeWind 4. O painel continua no navegador. Com Node 24 e acesso ao npm, execute a partir de mobile
    npm install
    npx expo install --check
    npx expo start --clear
Use ambiente de desenvolvimento compatível com Expo SDK 53. Mantenha o servidor local em execução. O app aponta para 127.0.0.1 na porta 3877. Em emulador Android com ADB execute adb reverse tcp:3877 tcp:3877 antes de abrir. Para o simulador iOS, execute o servidor no mesmo Mac. Celular fora desse ambiente não acessa diretamente o servidor do PC. Não há APK ou IPA incluído.

A sintaxe JSX foi verificada. Instalação das dependências, transformação do NativeWind, sessão por cookie, acesso HTTP local e funcionamento no aparelho ainda precisam de validação. A versão web é a referência disponível para demonstração. Apenas dados fictícios.
