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
    videoLessons: [
      {
        id: "vn-mod-1-v1",
        title: "Vendas Consultivas e de Insights para Banco do Brasil",
        channel: "Rodrigo Rennó",
        youtubeId: "AtoGqTD5btE",
        durationMinutes: 16,
        focusNote: "Foque na postura consultiva, nas etapas de investigação de necessidades e na diferença entre oferta e venda casada."
      }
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
    videoLessons: [
      {
        id: "vn-mod-2-v1",
        title: "Código de Defesa do Consumidor em Vendas e Negociação",
        channel: "TopConcursos",
        youtubeId: "z2q8EnCTo_k",
        durationMinutes: 18,
        focusNote: "Atenção à Súmula 297 do STJ, proibição de venda casada (Art. 39, I) e direito de arrependimento em 7 dias."
      },
      {
        id: "vn-mod-2-v2",
        title: "Ouvidoria bancária: Resolução CMN nº 4.860/2020",
        channel: "Retorno Interno - Com Renan Duarte",
        youtubeId: "0kjnkngTiPM",
        durationMinutes: 23,
        focusNote: "Confira o papel de última instância da Ouvidoria e o prazo de 10 dias úteis para resposta conclusiva."
      }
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
    videoLessons: [
      {
        id: "vn-mod-3-v1",
        title: "Sigilo Bancário: Lei Complementar nº 105/2001",
        channel: "Retorno Interno - Com Renan Duarte",
        youtubeId: "EJpg85azB4U",
        durationMinutes: 19,
        focusNote: "Memorize as hipóteses legais em que o sigilo pode ser afastado sem configurar crime."
      },
      {
        id: "vn-mod-3-v2",
        title: "LGPD (Lei 13.709/2018) aplicada a bancos: teoria essencial",
        channel: "Carranza Cursos",
        youtubeId: "pUQKXbIRp_Y",
        durationMinutes: 46,
        focusNote: "Separe Controlador, Operador e Encarregado (DPO) e os exemplos de dados pessoais sensíveis."
      }
    ],
  },
  {
    id: "vn-mod-4",
    trackId: "bancario-comercial",
    subjectId: "vendas-negociacao",
    title: "Segmentação de Mercado, CRM, Pós-venda e Métricas (NPS)",
    order: 4,
    source: "curated",
    theoryCards: [
      {
        id: "vn-m4-t1",
        title: "Segmentação de Mercado e Posicionamento",
        body: "Segmentar é dividir o mercado heterogêneo em grupos homogêneos por critérios: geográfico (região/cidade), demográfico (idade/renda/ocupação), psicográfico (estilo de vida/valores) e comportamental (frequência de uso, benefícios buscados, lealdade).",
        examTrap: "Faixa de renda e idade são critérios DEMOGRÁFICOS; frequência de uso do Pix ou busca por milhas são critérios COMPORTAMENTAIS."
      },
      {
        id: "vn-m4-t2",
        title: "CRM e Gestão da Carteira de Clientes",
        body: "CRM (Customer Relationship Management) integra estratégia, processos e tecnologia para registrar o histórico de interações, entender preferências, personalizar ofertas e aumentar retenção e valor do ciclo de vida (LTV), reduzindo cancelamentos (churn).",
        examTrap: "CRM não é apenas um software de cadastro — é uma estratégia centrada no relacionamento contínuo com o cliente para retenção e valor."
      },
      {
        id: "vn-m4-t3",
        title: "Pós-venda e Cálculo do NPS (Net Promoter Score)",
        body: "O pós-venda acompanha uso, resolve atritos e gera indicações. O NPS pergunta de 0 a 10 quanto o cliente indicaria o banco: Promotores (9–10), Neutros (7–8) e Detratores (0–6). Fórmula: NPS = % Promotores − % Detratores (varia de −100 a +100).",
        examTrap: "Neutros (notas 7 e 8) entram no total de respondentes para calcular as porcentagens, mas NÃO são somados nem subtraídos no resultado do NPS!"
      }
    ],
    questions: [
      {
        id: "vn-m4-q1",
        statement: "Um banco decide agrupar sua base de correntistas considerando a frequência de utilização do aplicativo móvel, o volume mensal de pagamentos via Pix e os benefícios mais valorizados (cashback ou programa de pontos). Essa divisão utiliza principalmente a segmentação:",
        options: [
          "Geográfica",
          "Comportamental",
          "Etária pura",
          "Climática regional",
          "Macroeconômica cambial"
        ],
        correctIndex: 1,
        explanation: "Critérios ligados a hábitos de consumo, frequência de uso e benefícios procurados caracterizam a segmentação comportamental."
      },
      {
        id: "vn-m4-q2",
        statement: "Em uma pesquisa de satisfação NPS com 100 clientes de uma agência bancária, 60 deram nota 9 ou 10, 20 deram nota 7 ou 8 e 20 deram nota entre 0 e 6. Qual é o valor do Net Promoter Score (NPS) dessa agência?",
        options: [
          "80",
          "60",
          "40",
          "20",
          "45"
        ],
        correctIndex: 2,
        explanation: "Promotores = 60% (60/100); Neutros = 20% (descartados da subtração); Detratores = 20% (20/100). Logo, NPS = 60 − 20 = 40."
      },
      {
        id: "vn-m4-q3",
        statement: "No contexto da gestão comercial bancária, a implementação efetiva de um sistema e estratégia de CRM (Customer Relationship Management) tem como finalidade central:",
        options: [
          "Impedir qualquer atendimento humano nas agências físicas",
          "Consolidar histórico e dados de relacionamento para personalizar ofertas, fidelizar clientes e reduzir o churn",
          "Substituir o cumprimento das normas do Banco Central",
          "Padronizar exatamente o mesmo produto para todo o público sem distinção",
          "Eliminar ações de pós-venda após a assinatura do contrato"
        ],
        correctIndex: 1,
        explanation: "CRM reúne informações do relacionamento para orientar o atendimento consultivo, fortalecer retenção e ampliar o valor entregue ao longo do tempo."
      },
      {
        id: "vn-m4-q4",
        statement: "Quando um banco define ofertas distintas para clientes jovens universitários, profissionais liberais de média renda e aposentados, está aplicando principalmente variáveis de segmentação:",
        options: [
          "Demográfica (idade, ocupação e renda)",
          "Psicográfica climática",
          "Logística de transporte",
          "Regulatória compulsória",
          "De infraestrutura física"
        ],
        correctIndex: 0,
        explanation: "Idade, ciclo de vida, ocupação e faixa de renda são variáveis clássicas da segmentação demográfica."
      },
      {
        id: "vn-m4-q5",
        statement: "No ciclo de vendas bancárias, qual prática caracteriza um pós-venda estratégico eficaz em contratos de crédito ou investimentos?",
        options: [
          "Encerrar todo contato com o cliente imediatamente após atingir a meta do mês",
          "Acompanhar a experiência de uso, esclarecer dúvidas de faturas/rendimentos e identificar novas demandas legítimas",
          "Transferir reclamações diretamente para cobrança judicial sem análise",
          "Ocultar canais digitais para forçar visitas presenciais mensais",
          "Aplicar tarifas adicionais não informadas na contratação"
        ],
        correctIndex: 1,
        explanation: "Um pós-venda bem executado confirma a entrega prometida, previne cancelamentos precoces e constrói confiança para relacionamentos de longo prazo."
      }
    ],
    flashcards: [
      {
        id: "vn-m4-f1",
        front: "Quais são os 4 critérios clássicos de segmentação de mercado?",
        back: "Geográfica, Demográfica, Psicográfica e Comportamental."
      },
      {
        id: "vn-m4-f2",
        front: "Como calcular o NPS e quem são Promotores, Neutros e Detratores?",
        back: "Promotores (9–10), Neutros (7–8) e Detratores (0–6). Fórmula: NPS = % Promotores − % Detratores (de −100 a +100)."
      },
      {
        id: "vn-m4-f3",
        front: "O que significa Churn na gestão de carteira bancária?",
        back: "Taxa de cancelamento ou evasão de clientes em um período."
      },
      {
        id: "vn-m4-f4",
        front: "Qual o foco principal do CRM?",
        back: "Gerenciar e usar o histórico de interações para personalizar o atendimento, reter clientes e aumentar a fidelidade."
      }
    ],
    videoLessons: [
      {
        id: "vn-mod-4-v1",
        title: "Segmentação de Mercado e Posicionamento",
        channel: "Rodrigo Rennó",
        youtubeId: "vYHMsYHS3ho",
        durationMinutes: 26,
        focusNote: "Observe exemplos de segmentação demográfica, psicográfica e comportamental aplicadas a produtos bancários."
      }
    ]
  },
  {
    id: "vn-mod-5",
    trackId: "bancario-comercial",
    subjectId: "vendas-negociacao",
    title: "SAC (Decreto 11.034/2022), LBI (Acessibilidade) e Relacionamento (CMN 4.949)",
    order: 5,
    source: "curated",
    theoryCards: [
      {
        id: "vn-m5-t1",
        title: "Novo SAC (Decreto nº 11.034/2022)",
        body: "O SAC é gratuito e deve ficar disponível 24h por dia, 7 dias por semana, em ao menos um dos canais integrados (art. 4º). No canal telefônico obrigatório, o atendimento por humano deve funcionar por no mínimo 8 horas diárias, e o primeiro menu deve trazer reclamação e cancelamento (art. 5º). O prazo de resposta é de até 7 dias corridos.",
        examTrap: "A disponibilidade 24/7 vale para ao menos um canal integrado — no telefone, o mínimo de atendimento humano é 8h/dia! E o prazo do SAC é 7 dias CORRIDOS (Ouvidoria = 10 dias ÚTEIS)."
      },
      {
        id: "vn-m5-t2",
        title: "Atendimento Prioritário e LBI (Lei 13.146/2015)",
        body: "A Lei 10.048/2000 e a LBI (Lei 13.146/2015) garantem atendimento prioritário às pessoas com deficiência (incluindo TEA), idosos com 60+ anos (com prioridade especial aos maiores de 80 anos pela Lei 13.466/2017), gestantes, lactantes, pessoas com criança de colo, obesos e mobilidade reduzida.",
        examTrap: "Entre os próprios idosos, pessoas com 80 anos ou mais têm prioridade ESPECIAL sobre os demais idosos (salvo emergência médica)."
      },
      {
        id: "vn-m5-t3",
        title: "Relacionamento com Clientes (Resolução CMN 4.949/2021)",
        body: "A Resolução CMN 4.949/2021 determina que bancos observem ética, responsabilidade, transparência e diligência no atendimento, garantindo que produtos ofertados sejam adequados às necessidades, interesses e perfil do cliente, com informações claras e sem linguagem enganosa.",
        examTrap: "A adequação ao perfil (suitability) vale não só para investimentos, mas como princípio geral de oferta responsável de crédito e serviços."
      }
    ],
    questions: [
      {
        id: "vn-m5-q1",
        statement: "De acordo com os arts. 3º, 4º e 5º do Decreto nº 11.034/2022, que regulamenta o Serviço de Atendimento ao Consumidor (SAC), uma instituição regulada deve assegurar que:",
        options: [
          "O acesso ao SAC seja gratuito e ininterrupto (24h por dia, 7 dias por semana) por meio de pelo menos um dos canais integrados, com atendimento telefônico humano de no mínimo 8 horas diárias",
          "O atendimento telefônico humano funcione por no máximo 2 horas diárias em dias úteis, dispensando canais integrados",
          "O prazo máximo para resposta definitiva a qualquer reclamação no SAC seja de 30 dias úteis",
          "As opções de reclamação e cancelamento só apareçam após cinco minutos de espera no último submenu",
          "O consumidor pague tarifa reduzida pelo tempo em fila telefônica do SAC"
        ],
        correctIndex: 0,
        explanation: "Pelo Decreto nº 11.034/2022, o SAC é gratuito (art. 3º), disponível 24/7 em ao menos um canal integrado (art. 4º), com atendimento humano telefônico de no mínimo 8 horas diárias e opções obrigatórias de reclamação e cancelamento no primeiro menu (art. 5º), além de resposta em até 7 dias corridos."
      },
      {
        id: "vn-m5-q2",
        statement: "No atendimento presencial de uma agência bancária, chegam simultaneamente à fila preferencial dois idosos: um de 67 anos e outro de 83 anos, ambos sem emergência médica. Segundo a legislação de prioridade vigente, terá atendimento preferencial primeiro:",
        options: [
          "O de 67 anos, por ter chegado minutos antes do caixa abrir",
          "O de 83 anos, pois maiores de 80 anos possuem prioridade especial dentre os idosos",
          "Nenhum deles tem preferência entre si, devendo ir à fila comum",
          "Apenas correntistas com pacote de tarifas ativo",
          "O gerente decide livremente por critério de saldo em conta"
        ],
        correctIndex: 1,
        explanation: "A alteração do Estatuto da Pessoa Idosa (Lei 13.466/2017) assegurou prioridade especial aos maiores de 80 anos frente aos demais idosos."
      },
      {
        id: "vn-m5-q3",
        statement: "Sobre a Resolução CMN nº 4.949/2021 (princípios e procedimentos de relacionamento com clientes e usuários), constitui dever da instituição financeira:",
        options: [
          "Omitir custos acessórios até a primeira fatura para simplificar a venda",
          "Recomendar produtos adequados às necessidades, interesses e objetivos do cliente, com transparência e ética",
          "Priorizar exclusivamente o produto que gera maior comissão ao gerente, independentemente do perfil do cliente",
          "Impedir o cancelamento de serviços pelo aplicativo digital",
          "Dispensar treinamento de atendimento inclusivo para pessoas com deficiência"
        ],
        correctIndex: 1,
        explanation: "A Resolução CMN 4.949/2021 impõe condução ética, transparente e aderente ao perfil e às necessidades reais do cliente na oferta de produtos e serviços."
      },
      {
        id: "vn-m5-q4",
        statement: "Comparando os prazos regulamentares de resposta ao cliente no atendimento bancário, a regra do SAC (Decreto nº 11.034/2022) e a da Ouvidoria (Resolução CMN nº 4.860/2020) estabelecem, respectivamente:",
        options: [
          "Até 7 dias corridos no SAC e até 10 dias úteis na Ouvidoria (prorrogáveis por igual período com justificativa)",
          "Até 24 horas no SAC e até 60 dias corridos na Ouvidoria",
          "Até 15 dias úteis no SAC e até 5 dias corridos na Ouvidoria",
          "Ambos possuem prazo único improrrogável de 30 dias úteis",
          "Até 10 dias úteis no SAC e até 7 dias corridos na Ouvidoria"
        ],
        correctIndex: 0,
        explanation: "No SAC o prazo máximo padrão de tratamento e resposta é de 7 dias corridos; na Ouvidoria (última instância) o prazo é de até 10 dias úteis."
      },
      {
        id: "vn-m5-q5",
        statement: "À luz da Lei Brasileira de Inclusão (Lei nº 13.146/2015), o atendimento bancário acessível exige que as instituições:",
        options: [
          "Restrinjam o acesso de pessoas com deficiência visual ao atendimento exclusivamente por terceiros",
          "Promovam acessibilidade física e digital (canais, autoatendimento e comunicação) sem cobrar custo adicional pelo recurso assistivo",
          "Exijam laudo médico renovado a cada visita presencial para acesso à fila prioritária",
          "Substituam atendimento humano por áudio sem legendas ou alternativa textual",
          "Apliquem tarifas diferenciadas para atendimento adaptado"
        ],
        correctIndex: 1,
        explanation: "A LBI assegura acessibilidade plena em instalações físicas e plataformas digitais, além de atendimento prioritário e tecnologia assistiva sem ônus extra ao cliente."
      }
    ],
    flashcards: [
      {
        id: "vn-m5-f1",
        front: "Qual o prazo de resposta do SAC (Decreto 11.034/2022) vs Ouvidoria (CMN 4.860)?",
        back: "SAC = até 7 dias CORRIDOS. Ouvidoria = até 10 dias ÚTEIS (prorrogáveis excepcionalmente por +10 dias úteis)."
      },
      {
        id: "vn-m5-f2",
        front: "Como o Decreto 11.034/2022 regula disponibilidade 24/7, telefone e primeiro menu do SAC?",
        back: "Gratuito e 24/7 em ao menos um canal integrado (art. 4º); telefone com atendimento humano mínimo de 8h/dia e primeiro menu com reclamação e cancelamento obrigatórios (art. 5º)."
      },
      {
        id: "vn-m5-f3",
        front: "Quem tem 'superprioridade' dentro do grupo de idosos no atendimento?",
        back: "Pessoas com 80 anos ou mais (Lei 13.466/2017)."
      },
      {
        id: "vn-m5-f4",
        front: "O que exige a Resolução CMN 4.949/2021 no atendimento ao cliente?",
        back: "Ética, responsabilidade, transparência e adequação dos produtos ofertados às necessidades e ao perfil do cliente."
      }
    ],
    videoLessons: [
      {
        id: "vn-mod-5-v1",
        title: "Estatuto da Pessoa com Deficiência (LBI) para concursos",
        channel: "Ricardo Torques",
        youtubeId: "sctA6VSPmVc",
        durationMinutes: 28,
        focusNote: "Foque em acessibilidade, atendimento prioritário e adaptações razoáveis exigidas das instituições."
      },
      {
        id: "vn-mod-5-v2",
        title: "Regras do SAC pelo Decreto 11.034/2022",
        channel: "Direito em Pauta",
        youtubeId: "Vtn8VRm8SNE",
        durationMinutes: 14,
        focusNote: "Anote disponibilidade 24/7 em ao menos um canal integrado, atendimento humano telefônico (mín. 8h/dia), opções do primeiro menu e prazo de 7 dias corridos."
      }
    ]
  },
];
