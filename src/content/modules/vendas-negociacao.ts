import type { Module } from "@/domain/types";

export const VENDAS_NEGOCIACAO_MODULES: Module[] = [
  {
    id: "vn-mod-1",
    trackId: "bancario-comercial",
    subjectId: "vendas-negociacao",
    title: "Venda Consultiva, Cross-sell e Omnichannel",
    order: 1,
    source: "curated",
    theoryCards: [
      {
        id: "vn-m1-t1",
        title: "Cross-selling vs Up-selling",
        body: "Cross-selling (venda cruzada) oferece um produto complementar ao que o cliente já leva (ex.: conta + seguro residencial). Up-selling propõe uma versão superior do mesmo produto (ex.: cartão Gold para Platinum com mais benefícios adequados ao perfil).",
        examTrap: "Cross-sell voluntário e transparente é legítimo; condicionar a aprovação do crédito à compra de outro produto é VENDA CASADA (ilegal!).",
      },
      {
        id: "vn-m1-t2",
        title: "Método SPIN Selling e Escuta Ativa",
        body: "Na venda consultiva, o método SPIN estrutura perguntas em 4 fases: Situação (contexto atual), Problema (dores), Implicação (consequência de não resolver) e Necessidade de solução (valor percebido). A escuta ativa precede qualquer oferta.",
        examTrap: "A fase de Implicação não apresenta o produto ainda — ela faz o cliente dimensionar o custo ou risco de manter o problema.",
      },
      {
        id: "vn-m1-t3",
        title: "Multicanal vs Omnichannel no banco",
        body: "Multicanal disponibiliza vários canais (app, agência, WhatsApp) que operam isolados. Omnichannel integra esses canais em jornada contínua: o cliente inicia uma simulação no app e conclui na agência sem repetir dados.",
        examTrap: "Ter vários canais digitais sem integração de histórico entre eles caracteriza estratégia multicanal, e não omnichannel.",
      },
    ],
    questions: [
      {
        id: "vn-m1-q1",
        statement:
          "Um cliente procura o gerente para contratar um financiamento habitacional. Após entender o perfil familiar, o gerente sugere, de forma totalmente opcional e transparente, um plano de previdência para a educação dos filhos. Essa prática comercial ilustra:",
        options: [
          "Up-selling compulsório",
          "Cross-selling consultivo",
          "Venda casada regularizada",
          "Down-selling estratégico",
          "Churn preventivo",
        ],
        correctIndex: 1,
        explanation:
          "Ofertar um produto complementar alinhado às necessidades do cliente, sem obrigatoriedade, é o conceito clássico de cross-selling consultivo.",
      },
      {
        id: "vn-m1-q2",
        statement:
          "No método SPIN Selling aplicado à negociação bancária, uma pergunta voltada a fazer o cliente refletir sobre as consequências negativas de continuar pagando juros rotativos elevados pertence à etapa de:",
        options: [
          "Situação",
          "Problema",
          "Implicação",
          "Necessidade de solução",
          "Fechamento direto",
        ],
        correctIndex: 2,
        explanation:
          "Perguntas de Implicação exploram o impacto e as consequências de um problema não resolvido, aumentando a urgência pela mudança.",
      },
      {
        id: "vn-m1-q3",
        statement:
          "Qual característica diferencia essencialmente o atendimento bancário Omnichannel do modelo apenas Multicanal?",
        options: [
          "Substituir integralmente todas as agências físicas por atendimento automatizado",
          "Integrar os canais de modo que o histórico e a jornada do cliente fluam sem rupturas",
          "Oferecer preços distintos conforme o canal acessado pelo correntista",
          "Manter bases de dados separadas entre o aplicativo e a central telefônica",
          "Restringir vendas complexas exclusivamente ao canal presencial",
        ],
        correctIndex: 1,
        explanation:
          "Omnichannel significa integração real entre canais físicos e digitais, permitindo continuidade da experiência sem retrabalho para o cliente.",
      },
      {
        id: "vn-m1-q4",
        statement:
          "Quando o atendente percebe que o correntista já utiliza um cartão básico, viaja frequentemente e se beneficiaria de migrar para uma categoria superior do mesmo cartão com acesso a salas VIP e pontuação maior, trata-se de:",
        options: [
          "Up-selling",
          "Cross-selling",
          "Benchmarking interno",
          "Marketing de emboscada",
          "Segmentação demográfica pura",
        ],
        correctIndex: 0,
        explanation:
          "Up-selling consiste em migrar o cliente para uma versão mais completa ou superior dentro da mesma linha de produto.",
      },
      {
        id: "vn-m1-q5",
        statement:
          "No modelo de negociação baseado em princípios (Harvard — ganha-ganha), diante de uma objeção de preço do cliente, a conduta mais eficaz do negociador é:",
        options: [
          "Insistir na posição inicial até que o cliente ceda por cansaço",
          "Separar as pessoas do problema e focar nos interesses subjacentes do cliente",
          "Conceder o desconto máximo imediatamente antes de ouvir a necessidade",
          "Ignorar a objeção e acelerar a assinatura do contrato",
          "Comparar negativamente o cliente com outros correntistas da carteira",
        ],
        correctIndex: 1,
        explanation:
          "A negociação integrativa (ganha-ganha) separa pessoas do problema e investiga interesses reais em vez de travar disputa de posições.",
      },
    ],
    flashcards: [
      {
        id: "vn-m1-f1",
        front: "O que significa cada letra de SPIN Selling?",
        back: "Situação, Problema, Implicação e Necessidade de solução.",
      },
      {
        id: "vn-m1-f2",
        front: "Diferença entre Cross-sell e Up-sell?",
        back: "Cross-sell = produto complementar adicional. Up-sell = versão superior do mesmo produto.",
      },
      {
        id: "vn-m1-f3",
        front: "Diferença entre Multicanal e Omnichannel?",
        back: "Multicanal tem canais independentes; Omnichannel integra os canais numa única jornada contínua com histórico compartilhado.",
      },
      {
        id: "vn-m1-f4",
        front: "O que é BATNA (MACNA) na negociação?",
        back: "Melhor Alternativa a um Acordo Negociado — o plano B caso não haja acordo; define o poder de barganha.",
      },
    ],
  },
  {
    id: "vn-mod-2",
    trackId: "bancario-comercial",
    subjectId: "vendas-negociacao",
    title: "CDC Bancário, Venda Casada e Ouvidoria",
    order: 2,
    source: "curated",
    theoryCards: [
      {
        id: "vn-m2-t1",
        title: "Aplicação do CDC aos bancos e Venda Casada",
        body: "Pela Súmula 297 do STJ, o Código de Defesa do Consumidor (Lei 8.078/1990) aplica-se às instituições financeiras. O Art. 39, I proíbe expressamente a venda casada: condicionar o fornecimento de crédito/serviço à contratação de outro produto (ex.: título de capitalização ou seguro prestamista obrigatório).",
        examTrap: "A Cesgranrio costuma disfarçar venda casada como 'combo promocional obrigatório para liberar taxa' — continua sendo prática abusiva!",
      },
      {
        id: "vn-m2-t2",
        title: "Direito de arrependimento, CET e cobrança indevida",
        body: "Art. 49 do CDC: prazo de 7 dias para desistir de contratação fora do estabelecimento comercial (app, telefone, internet), com devolução imediata dos valores pagos. Art. 52 exige informar previamente juros, encargos e soma total (CET). Cobrança indevida paga dá direito à devolução em dobro (salvo engano justificável).",
        examTrap: "O prazo de 7 dias do Art. 49 vale para contratação fora do estabelecimento (remota), não para qualquer compra presencial em agência.",
      },
      {
        id: "vn-m2-t3",
        title: "Ouvidoria bancária (Resolução CMN 4.860/2020)",
        body: "A Ouvidoria atua como canal de última instância para demandas não resolvidas nos canais primários (SAC/agência). O prazo de resposta conclusiva é de até 10 dias úteis, prorrogável excepcionalmente por igual período (mais 10 dias úteis) mediante justificativa ao cliente.",
        examTrap: "Ouvidoria NÃO é o primeiro canal de atendimento; o prazo padrão é 10 dias ÚTEIS (não corridos!).",
      },
    ],
    questions: [
      {
        id: "vn-m2-q1",
        statement:
          "Durante o atendimento em agência, um gerente informa ao cliente que o empréstimo consignado só será liberado caso ele contrate também um título de capitalização. Segundo o Código de Defesa do Consumidor, essa exigência:",
        options: [
          "É permitida se o valor do título for inferior a 10% do empréstimo",
          "É lícita porque o CDC não se aplica às operações bancárias",
          "Configura venda casada, prática abusiva expressamente proibida pelo Art. 39, I",
          "É válida desde que conste em cláusula impressa de contrato de adesão",
          "Constitui prática regular de cross-selling institucional",
        ],
        correctIndex: 2,
        explanation:
          "A Súmula 297 do STJ confirma a aplicação do CDC aos bancos, e o Art. 39, I veda condicionar um produto ou serviço à aquisição de outro.",
      },
      {
        id: "vn-m2-q2",
        statement:
          "Um correntista contratou um seguro opcional pelo aplicativo do banco, fora da agência física, e desistiu 4 dias depois. De acordo com o Art. 49 do CDC, o consumidor:",
        options: [
          "Não pode desistir após a emissão da apólice digital",
          "Pode exercer o direito de arrependimento no prazo de 7 dias, sem precisar justificar",
          "Deve pagar multa rescisória de 20% por cancelamento antecipado",
          "Tem prazo de apenas 48 horas em contratações eletrônicas",
          "Só pode cancelar presencialmente na agência de relacionamento",
        ],
        correctIndex: 1,
        explanation:
          "O Art. 49 do CDC assegura prazo de reflexão de 7 dias para contratações realizadas fora do estabelecimento comercial, com restituição dos valores pagos.",
      },
      {
        id: "vn-m2-q3",
        statement:
          "Conforme a Resolução CMN nº 4.860/2020, o prazo regulamentar para a ouvidoria de uma instituição financeira fornecer resposta conclusiva a uma demanda do cliente é de até:",
        options: [
          "5 dias corridos, improrrogáveis",
          "10 dias úteis, admitida prorrogação excepcional por igual período uma única vez",
          "15 dias corridos, sem possibilidade de prorrogação",
          "30 dias úteis para qualquer reclamação",
          "24 horas corridas após a abertura do protocolo",
        ],
        correctIndex: 1,
        explanation:
          "A Ouvidoria possui prazo de 10 dias úteis para resposta conclusiva, prorrogável excepcionalmente por mais 10 dias úteis mediante justificativa.",
      },
      {
        id: "vn-m2-q4",
        statement:
          "Um cliente sofreu cobrança indevida de tarifa não contratada e acabou pagando o valor na fatura. Não havendo engano justificável por parte do banco, o Art. 42, parágrafo único, do CDC estabelece direito à:",
        options: [
          "Restituição simples sem correção monetária",
          "Compensação exclusiva em pontos de fidelidade",
          "Repetição do indébito por valor igual ao dobro do que pagou em excesso, acrescido de correção e juros",
          "Cancelamento automático da conta corrente pelo banco",
          "Restituição apenas se o valor exceder um salário mínimo",
        ],
        correctIndex: 2,
        explanation:
          "O consumidor cobrado em quantia indevida tem direito à repetição do indébito em dobro do que pagou em excesso, com correção monetária e juros legais, salvo engano justificável.",
      },
      {
        id: "vn-m2-q5",
        statement:
          "Nas operações de outorga de crédito ao consumidor, o Art. 52 do CDC determina que o banco informe prévia e adequadamente, entre outros elementos:",
        options: [
          "Apenas o valor aproximado da primeira parcela mensal",
          "O preço do produto, montante dos juros de mora, taxa efetiva anual, acréscimos, número de prestações e soma total a pagar",
          "Somente a taxa nominal mensal, dispensando o custo efetivo total",
          "Os encargos apenas após a assinatura do contrato de adesão",
          "A margem de lucro interna da agência naquela operação",
        ],
        correctIndex: 1,
        explanation:
          "Transparência prévia no crédito (Art. 52 do CDC e normas do CET) exige clareza total sobre taxa efetiva, acréscimos, parcelas e soma total antes da contratação.",
      },
    ],
    flashcards: [
      {
        id: "vn-m2-f1",
        front: "O que estabelece a Súmula 297 do STJ?",
        back: "O Código de Defesa do Consumidor é aplicável às instituições financeiras.",
      },
      {
        id: "vn-m2-f2",
        front: "Qual o prazo de resposta conclusiva da Ouvidoria bancária (Res. CMN 4.860)?",
        back: "Até 10 dias úteis, prorrogável excepcionalmente por mais 10 dias úteis (uma única vez, com justificativa).",
      },
      {
        id: "vn-m2-f3",
        front: "Quando vale o direito de arrependimento de 7 dias do Art. 49 do CDC?",
        back: "Sempre que a contratação ocorrer fora do estabelecimento comercial (internet, app, telefone, domicílio).",
      },
      {
        id: "vn-m2-f4",
        front: "Quando cabe restituição em dobro na cobrança indevida (Art. 42, parágrafo único)?",
        back: "Quando o consumidor efetivamente pagou a quantia indevida e não houve engano justificável do fornecedor.",
      },
    ],
  },
  {
    id: "vn-mod-3",
    trackId: "bancario-comercial",
    subjectId: "vendas-negociacao",
    title: "Ética, Sigilo Bancário e LGPD no Atendimento",
    order: 3,
    source: "curated",
    theoryCards: [
      {
        id: "vn-m3-t1",
        title: "Sigilo Bancário (Lei Complementar 105/2001)",
        body: "Instituições financeiras devem conservar sigilo em suas operações ativas, passivas e serviços prestados. A quebra de sigilo depende de ordem judicial (ou CPI com poderes próprios), não podendo o bancário repassar saldos ou extratos a familiares ou terceiros sem procuração/autorização.",
        examTrap: "Fornecer informações ao COAF em suspeita de ilícito ou trocar dados cadastrais nos termos da lei NÃO configura crime de violação de sigilo.",
      },
      {
        id: "vn-m3-t2",
        title: "Papéis na LGPD (Lei 13.709/2018)",
        body: "Controlador: decide sobre o tratamento dos dados pessoais (ex.: o banco). Operador: realiza o tratamento em nome do controlador. Encarregado (DPO): atua como canal de comunicação entre controlador, titulares e a ANPD.",
        examTrap: "O Encarregado (DPO) NÃO é quem define as decisões estratégicas do tratamento — esse papel é do Controlador.",
      },
      {
        id: "vn-m3-t3",
        title: "Dados Sensíveis e Princípios da LGPD",
        body: "Dados pessoais sensíveis envolvem origem racial/étnica, convicção religiosa, opinião política, saúde, vida sexual, dado genético ou biométrico. Os princípios centrais exigem Finalidade específica, Adequação e Necessidade (coletar o mínimo indispensável).",
        examTrap: "Biometria facial/digital usada para autenticar no app bancário É dado pessoal sensível pela LGPD!",
      },
    ],
    questions: [
      {
        id: "vn-m3-q1",
        statement:
          "Um cônjuge liga para a agência solicitando o extrato bancário da conta individual de sua esposa, sem procuração e sem ser cotitular. À luz da LC nº 105/2001 (Sigilo Bancário), o escriturário deve:",
        options: [
          "Enviar o extrato por e-mail após confirmar o CPF da titular",
          "Informar apenas o saldo atual por se tratar de cônjuge",
          "Recusar o fornecimento, pois o sigilo bancário protege operações mesmo perante familiares não autorizados",
          "Atender ao pedido se o solicitante souber a data de nascimento da titular",
          "Entregar os dados mediante assinatura de termo informal na agência",
        ],
        correctIndex: 2,
        explanation:
          "Pela LC 105/2001, o dever de sigilo protege todas as operações do cliente; terceiros (incluindo parentes) só acessam com autorização formal/procuração ou ordem judicial.",
      },
      {
        id: "vn-m3-q2",
        statement:
          "Na Lei Geral de Proteção de Dados (Lei nº 13.709/2018), a pessoa indicada pelo controlador para atuar como canal de comunicação entre o controlador, os titulares dos dados e a ANPD denomina-se:",
        options: [
          "Operador de dados",
          "Encarregado (DPO)",
          "Agente fiduciário",
          "Auditor de compliance externo",
          "Curador cadastral",
        ],
        correctIndex: 1,
        explanation:
          "O Encarregado pelo Tratamento de Dados Pessoais (DPO) faz a ponte entre o controlador, os titulares e a Autoridade Nacional de Proteção de Dados (ANPD).",
      },
      {
        id: "vn-m3-q3",
        statement:
          "Qual das informações abaixo é classificada expressamente como 'dado pessoal sensível' pela LGPD?",
        options: [
          "Número do CEP residencial do cliente",
          "Biometria digital coletada para autenticação no caixa eletrônico",
          "Profissão declarada na ficha cadastral",
          "Número da agência e da conta corrente",
          "Endereço de e-mail comercial",
        ],
        correctIndex: 1,
        explanation:
          "Dados biométricos vinculados a uma pessoa natural são expressamente enquadrados como dados pessoais sensíveis no Art. 5º, II da LGPD.",
      },
      {
        id: "vn-m3-q4",
        statement:
          "Um formulário digital do banco passa a coletar apenas os dados estritamente indispensáveis para analisar um pedido de cartão, deixando de exigir informações irrelevantes. Essa medida atende diretamente ao princípio da LGPD chamado:",
        options: [
          "Necessidade (minimização dos dados)",
          "Livre circulação irrestrita",
          "Portabilidade compulsória",
          "Anonimização reversível",
          "Inversão de titularidade",
        ],
        correctIndex: 0,
        explanation:
          "O princípio da Necessidade limita o tratamento ao mínimo necessário para a realização de suas finalidades, abrangendo apenas dados pertinentes e proporcionais.",
      },
      {
        id: "vn-m3-q5",
        statement:
          "De acordo com a LC nº 105/2001, qual das situações abaixo NÃO constitui violação ilícita do dever de sigilo bancário?",
        options: [
          "Divulgar saldo de cliente em grupo de trabalho no celular",
          "Fornecer extrato de cliente a colega de agência por curiosidade",
          "Comunicar às autoridades competentes indícios de ilícitos penais ou lavagem de dinheiro na forma da lei",
          "Vender lista de clientes com alta renda a empresa parceira sem base legal",
          "Repassar histórico financeiro de ex-funcionário a novo empregador",
        ],
        correctIndex: 2,
        explanation:
          "O Art. 1º, § 3º, IV da LC 105/2001 dispõe expressamente que a comunicação às autoridades competentes da prática de ilícitos penais ou administrativos não constitui violação do sigilo.",
      },
    ],
    flashcards: [
      {
        id: "vn-m3-f1",
        front: "Diferença entre Controlador, Operador e Encarregado na LGPD?",
        back: "Controlador = decide o tratamento; Operador = executa em nome do controlador; Encarregado (DPO) = canal entre controlador, titulares e ANPD.",
      },
      {
        id: "vn-m3-f2",
        front: "Biometria no app bancário é dado pessoal comum ou sensível?",
        back: "Dado pessoal SENSÍVEL (Art. 5º, II da LGPD), exigindo camada reforçada de proteção e base legal específica.",
      },
      {
        id: "vn-m3-f3",
        front: "Qual lei regula o Sigilo Bancário no Brasil?",
        back: "Lei Complementar nº 105/2001.",
      },
      {
        id: "vn-m3-f4",
        front: "Princípio da Necessidade na LGPD significa o quê?",
        back: "Limitar a coleta e o tratamento ao mínimo indispensável, proporcional e não excessivo para a finalidade informada.",
      },
    ],
  },
];
