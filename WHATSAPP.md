# WhatsApp Cloud API · servidor 0.10

A configuração padrão gera prévias locais. O servidor usa a API da Meta diretamente. O aplicativo não recebe o token. Não há envio retroativo das prévias.

## Configuração na Meta

Vincule o número comercial à Cloud API e obtenha o identificador do número remetente. Solicite aprovação de dois modelos de utilidade em português do Brasil (pt_BR), com corpo de texto e parâmetros posicionais. Use C1 e Churrasqueira como exemplos fictícios.

| Nome | Corpo sugerido |
| --- | --- |
| campeao_confirmado | Bar Campeão AABB recebeu seu pedido {{1}}. Local de entrega {{2}}. Acompanhe o preparo pelo aplicativo. |
| campeao_pronto | Seu pedido {{1}} está pronto. Local de entrega {{2}}. Obrigado por escolher o Bar Campeão AABB. |

## Configuração no processo do servidor

| Variável | Valor |
| --- | --- |
| WA_MODE | preview por padrão. test restringe os envios a um celular. live permite os destinatários com consentimento. |
| WA_VERSION | Versão da Graph API disponível no painel do aplicativo Meta, no formato vNN.N |
| WA_PHONE_ID | ID numérico do número remetente, diferente do telefone |
| WA_TOKEN | Token com whatsapp_business_messaging, fornecido pelo gerenciador de segredos do servidor |
| WA_TEST_TO | Celular de teste autorizado com 55, DDD e nove dígitos, sem sinais. Obrigatório em test. |

Não salve o token no repositório, em prints ou no chat. O modo test envia mensagens reais ao único telefone permitido. O modo live pode gerar custos. Mantenha preview até autorizar a homologação.

## Homologação

1. Execute node whatsapp.test.cjs para testes isolados sem tráfego externo.
2. Após autorização, configure test e reinicie o servidor. Use uma conta de teste com o telefone autorizado e consentimento ativo.
3. Confirme um pedido. Troque o destino e marque como pronto. Confira a mesma senha e o destino atualizado no segundo aviso.
4. Compare o painel do moderador com o aparelho destinatário. Aceito pela Meta significa que houve retorno de um ID. A entrega e a leitura ainda não são acompanhadas por webhook.
5. Revogue o consentimento e confirme que pedidos seguintes não geram avisos de WhatsApp. Volte a preview e reinicie ao concluir.

## Operação

O servidor processa uma mensagem por segundo, com uma solicitação de cada vez. A fila SQLite usa uma chave por senha e evento. O processo revalida consentimento, destinatário, etapa e validade de 15 minutos. Erros HTTP 429 permitem até quatro tentativas. Em caso de timeout, interrupção ou erro 5xx, confira o envio incerto antes de qualquer ação manual. Não há reenvio automático nesses casos.

Ao restaurar uma cópia do banco, mantenha preview e revise a fila antes de ativar envios. O cadastro ainda não verifica posse do telefone por código. Valide a titularidade antes da operação comercial.
