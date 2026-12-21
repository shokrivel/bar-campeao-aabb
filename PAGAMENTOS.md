# Bar Campeão AABB · pagamentos online opcionais

## Situação inicial

Sem configuração, a lanchonete segue com pagamento presencial e fiado para clientes autorizados. O aplicativo 0.11 e o painel web consultam as opções habilitadas no servidor. A versão 0.9 do aplicativo precisa ser atualizada para mostrar o pagamento online.

## Responsável pela integração

O servidor oferece uma interface HTTP própria de checkout hospedado. A empresa pode apontar para um serviço compatível ou fornecer um adaptador que traduza essa interface para a API da operadora escolhida. Credenciais de um gateway arbitrário, sozinhas, não bastam. O adaptador deve confirmar a liquidação na operadora, conferir a conta recebedora e garantir que uma referência não gere duas cobranças. Não use o retorno do navegador como prova de pagamento.

Configure estas variáveis no ambiente privado do processo que executa o servidor. Reinicie o processo após alterar as variáveis. Não coloque o token em arquivos do repositório, no aplicativo ou no formulário do moderador.

| Variável | Exemplo ou regra |
| --- | --- |
| GATEWAY_API | https://api.exemplo.invalid |
| GATEWAY_CHECKOUT | https://pagar.exemplo.invalid |
| GATEWAY_ACCOUNT | identificador da conta, como clube_01 |
| GATEWAY_MODE | sandbox para conferir a conexão ou live para operação |
| GATEWAY_TOKEN | segredo fornecido ao servidor pelo responsável técnico |

Use origens HTTPS sem caminho, barra final ou porta personalizada. Os exemplos acima são fictícios. Em sandbox apenas a consulta de capacidades é permitida. Para testar o comportamento local sem enviar cobranças, execute node gateway.test.cjs, node payments.test.cjs e node checkout.test.cjs.

## Operação pelo moderador

1. Entre em **Gestão → Gateway de pagamento**. Confira o ambiente e o domínio.
2. Clique em **Verificar conexão**. Isso consulta os métodos disponíveis e não cria cobrança.
3. Em produção, selecione Pix, cartão ou ambos. Confirme a ativação em até cinco minutos. A preferência fica persistida por conta, ambiente e origens.
4. Verifique o carrinho em uma conta de cliente. Ao finalizar, o cliente acessa **Pedidos → Abrir pagamento** e conclui no site do provedor.
5. Para pausar, use **Desativar novas cobranças**. Solicitações ainda na fila são expiradas. Cobranças em criação ou abertas continuam sendo acompanhadas. Aguarde a conclusão ou concilie as pendências antes de retirar as credenciais ou trocar a conta.

## Interface que o serviço precisa implementar

Todas as respostas de sucesso usam JSON e incluem account e mode iguais à configuração. As chamadas usam Authorization Bearer e X-Merchant com o identificador de conta. O servidor não segue redirecionamentos da API e limita cada consulta a dez segundos.

| Método e caminho | Requisição e resposta |
| --- | --- |
| GET /v1/capabilities | Retorne currency igual a BRL e methods com Pix e/ou Cartao. |
| POST /v1/checkouts | Receba ref, amount em centavos incluindo a gorjeta, currency BRL e method. A chave Idempotency-Key é igual a ref. Retorne ref, remote e url HTTPS na origem configurada. |
| GET /v1/checkouts/{remote} | Retorne ref, remote, amount, currency e status. Use pending, paid, failed, expired ou review. |

O identificador remote aceita letras ASCII, dígitos, hífen e sublinhado, até 150 caracteres. As referências precisam permanecer únicas. Retorne paid somente para pagamento confirmado da conta e do método solicitados. Nunca retorne paid para mera autorização ou captura pendente. O servidor compara referência, identificador remoto, moeda e valor antes de gerar a senha e liberar o pedido. Dados do cartão são preenchidos no ambiente da operadora. Salvar cartão requer suporte específico à carteira do provedor.

## Pendências e continuidade

Em caso de retorno incerto durante a criação, o painel mostra **Em revisão**. Confira a referência junto à operadora antes de qualquer nova tentativa. A revisão não tem baixa manual no painel. A resolução exige conciliação técnica. Falhas temporárias de consulta são consultadas novamente com o servidor ativo. Não há estornos automáticos nem tratamento de contestações nesta versão.

Não use um backup restaurado com credenciais reais até conferir os registros da fila. Antes de operar, valide com a empresa a homologação da operadora, a conciliação, os estornos e a recuperação após interrupção.
