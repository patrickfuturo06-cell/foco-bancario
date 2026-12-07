import type { Module } from "@/domain/types";

export const ATUALIDADES_MERCADO_MODULES: Module[] = [
  {
    id: "at-mod-1",
    trackId: "bancario-comercial",
    subjectId: "atualidades-mercado",
    title: "Pix, MED e Open Finance no Brasil",
    order: 1,
    source: "curated",
    theoryCards: [
      {
        id: "at-m1-t1",
        title: "Ecossistema Pix e MED",
        body: "O Pix é o meio de pagamento instantâneo criado e gerido pelo Banco Central, disponível 24h/7d com liquidação em segundos via SPI e diretório de chaves DICT. O MED (Mecanismo Especial de Devolução) permite bloqueio cautelar e devolução de valores em casos comprovados de fraude ou falha operacional.",
        examTrap: "O MED NÃO serve para arrependimento de compra comum ou desacordo comercial — aplica-se a fundada suspeita de fraude ou falha operacional do banco.",
      },
      {
        id: "at-m1-t2",
        title: "Pix Automático e Inovações",
        body: "O Pix Automático permite pagamentos recorrentes (contas de luz, escolas, assinaturas, academias) com autorização prévia do pagador no app, ampliando acesso a quem não tem cartão de crédito e reduzindo custos para empresas.",
        examTrap: "O pagador mantém controle total no Pix Automático: define regras/limite e pode cancelar a autorização a qualquer momento no aplicativo.",
      },
      {
        id: "at-m1-t3",
        title: "Open Finance: Consentimento do Cliente",
        body: "No Open Finance, os dados financeiros pertencem ao CLIENTE, não ao banco. O compartilhamento de dados ou iniciação de pagamentos só ocorre mediante consentimento prévio, expresso, específico e revogável a qualquer momento pelo titular.",
        examTrap: "Os bancos NÃO podem compartilhar dados do cliente no Open Finance de forma automática ou compulsória sem consentimento explícito.",
      },
    ],
    questions: [
      {
        id: "at-m1-q1",
        statement:
          "Sobre o Mecanismo Especial de Devolução (MED) no âmbito do Pix, regulamentado pelo Banco Central, é CORRETO afirmar que ele foi criado para viabilizar devoluções em situações de:",
        options: [
          "Qualquer erro de digitação de chave por desatenção sem fraude ou desacordo comercial simples",
          "Fundada suspeita de fraude ou falha operacional nos sistemas das instituições participantes",
          "Cancelamento unilateral de compras presenciais após 30 dias",
          "Estorno automático de boletos vencidos pagos por TED",
          "Atraso no pagamento de fatura de cartão de crédito",
        ],
        correctIndex: 1,
        explanation:
          "O MED atua em casos de fundada suspeita de fraude (golpes) ou falha operacional das instituições, permitindo bloqueio cautelar e devolução dos recursos disponíveis.",
      },
      {
        id: "at-m1-q2",
        statement:
          "No modelo brasileiro de Open Finance regulado pelo Banco Central, qual princípio rege o compartilhamento de histórico bancário entre instituições participantes?",
        options: [
          "Compartilhamento compulsório de todos os CPFs ativos sem aviso prévio",
          "Troca livre de dados exclusivamente entre os cinco maiores bancos públicos",
          "Titularidade do cliente, exigindo consentimento expresso, específico e revogável a qualquer tempo",
          "Cobrança obrigatória de tarifa mensal do correntista para ativar o serviço",
          "Dispensa de autenticação forte por se tratar de ambiente aberto",
        ],
        correctIndex: 2,
        explanation:
          "O Open Finance parte da premissa de que os dados pertencem ao cliente e só circulam com consentimento explícito, delimitado e revogável.",
      },
      {
        id: "at-m1-q3",
        statement:
          "Qual funcionalidade do ecossistema Pix foi desenhada especificamente para facilitar cobranças recorrentes (como mensalidades, serviços públicos e assinaturas) mediante autorização prévia do pagador?",
        options: [
          "Pix Troco",
          "Pix Saque",
          "Pix Automático",
          "Pix Garantido offline",
          "TED Recorrente",
        ],
        correctIndex: 2,
        explanation:
          "O Pix Automático automatiza débitos recorrentes previamente autorizados pelo cliente, funcionando como alternativa moderna ao débito automático tradicional.",
      },
      {
        id: "at-m1-q4",
        statement:
          "No Pix, o componente de infraestrutura do Banco Central que armazena o vínculo entre chaves Pix (CPF, e-mail, telefone ou chave aleatória) e os dados da conta transacional chama-se:",
        options: [
          "SPI",
          "DICT",
          "STR",
          "SELIC",
          "CETIP",
        ],
        correctIndex: 1,
        explanation:
          "DICT (Diretório de Identificadores de Contas Transacionais) associa chaves Pix às contas; o SPI (Sistema de Pagamentos Instantâneos) liquida financeiramente as transferências.",
      },
      {
        id: "at-m1-q5",
        statement:
          "Um dos principais benefícios competitivos do Open Finance para o cliente pessoa física no mercado bancário é:",
        options: [
          "Eliminar a análise de risco de crédito pelos bancos",
          "Permitir levar seu histórico positivo de relacionamento para obter ofertas de crédito e taxas mais competitivas em outras instituições",
          "Garantir isenção automática de todos os impostos sobre investimentos",
          "Substituir o Banco Central por cooperativas desreguladas",
          "Bloquear o uso de cartões de crédito internacionais",
        ],
        correctIndex: 1,
        explanation:
          "Compartilhar o histórico financeiro reduz a assimetria de informação, aumentando a concorrência e possibilitando melhores condições de crédito e serviços.",
      },
    ],
    flashcards: [
      {
        id: "at-m1-f1",
        front: "Qual a diferença entre SPI e DICT na infraestrutura do Pix?",
        back: "SPI = liquidação financeira instantânea entre instituições. DICT = base de chaves Pix vinculadas às contas.",
      },
      {
        id: "at-m1-f2",
        front: "Em quais dois cenários cabe acionar o MED no Pix?",
        back: "Fundada suspeita de fraude ou falha operacional nos sistemas das instituições participantes.",
      },
      {
        id: "at-m1-f3",
        front: "Quem é o dono dos dados no Open Finance e qual requisito é obrigatório?",
        back: "O cliente é o dono; o compartilhamento exige consentimento expresso, específico e revogável a qualquer momento.",
      },
      {
        id: "at-m1-f4",
        front: "Para que serve o Pix Automático?",
        back: "Facilitar pagamentos recorrentes (contas, mensalidades, assinaturas) com autorização prévia e controle do pagador no app.",
      },
    ],
  },
  {
    id: "at-mod-2",
    trackId: "bancario-comercial",
    subjectId: "atualidades-mercado",
    title: "Fintechs (SCD/SEP), Bancos Digitais e BaaS",
    order: 2,
    source: "curated",
    theoryCards: [
      {
        id: "at-m2-t1",
        title: "SCD vs SEP (Fintechs de Crédito reguladas pelo Bacen)",
        body: "SCD (Sociedade de Crédito Direto): empresta exclusivamente com CAPITAL PRÓPRIO via plataforma eletrônica e NÃO pode captar recursos do público. SEP (Sociedade de Empréstimo entre Pessoas): intermedeia empréstimos peer-to-peer (P2P) conectando credores e devedores.",
        examTrap: "A Cesgranrio adora inverter SCD e SEP: quem faz P2P (entre pessoas) é a SEP; quem empresta capital próprio sem captar do público é a SCD.",
      },
      {
        id: "at-m2-t2",
        title: "Instituição de Pagamento (IP) vs Banco",
        body: "Instituições de Pagamento viabilizam contas de pagamento, Pix e cartões pré/pós-pagos, mas NÃO podem conceder empréstimos diretamente nem criar moeda escritural (seus saldos ficam separados do patrimônio da IP em títulos públicos ou conta no Bacen).",
        examTrap: "Instituição de Pagamento isolada NÃO pode oferecer crédito próprio (para isso precisa de parceria ou licença de financeira/SCD/banco).",
      },
      {
        id: "at-m2-t3",
        title: "Banking as a Service (BaaS) e Embedded Finance",
        body: "No BaaS, uma instituição regulada expõe infraestrutura bancária via APIs para que empresas não financeiras (ex.: varejistas, aplicativos de entrega) ofertem conta digital, Pix ou cartão com sua própria marca (finanças embarcadas / embedded finance).",
        examTrap: "No BaaS, a empresa parceira cuida da interface/relacionamento, mas a operação regulada continua sob responsabilidade da instituição autorizada pelo Bacen.",
      },
    ],
    questions: [
      {
        id: "at-m2-q1",
        statement:
          "Segundo a regulamentação do CMN/Bacen sobre fintechs de crédito, a Sociedade de Crédito Direto (SCD) caracteriza-se por:",
        options: [
          "Realizar operações de empréstimo exclusivamente com capital próprio por meio de plataforma eletrônica, sendo vedada a captação de recursos do público",
          "Captar depósitos à vista em conta corrente como um banco comercial tradicional",
          "Atuar apenas como intermediária peer-to-peer sem risco próprio",
          "Operar sem autorização ou supervisão do Banco Central",
          "Emitir cédulas de papel-moeda em parceria com fintechs",
        ],
        correctIndex: 0,
        explanation:
          "A SCD concede crédito via plataforma eletrônica exclusivamente com recursos próprios (ou emissão específica permitida), proibida de captar depósitos do público.",
      },
      {
        id: "at-m2-q2",
        statement:
          "Uma fintech atua em plataforma eletrônica conectando diretamente pessoas físicas interessadas em investir a outras pessoas que precisam de empréstimo (modelo peer-to-peer / P2P). Essa instituição é regulada como:",
        options: [
          "Sociedade de Crédito Direto (SCD)",
          "Sociedade de Empréstimo entre Pessoas (SEP)",
          "Banco de Desenvolvimento Regional",
          "Câmara de Compensação Cambial",
          "Corretora de Seguros Digitais",
        ],
        correctIndex: 1,
        explanation:
          "A SEP (Sociedade de Empréstimo entre Pessoas) é a modalidade regulada especificamente para operações de crédito peer-to-peer (P2P).",
      },
      {
        id: "at-m2-q3",
        statement:
          "Uma grande rede de varejo passa a oferecer conta digital e pagamento via Pix dentro do seu próprio aplicativo, usando por trás APIs de uma instituição financeira regulada. Esse modelo de negócio é conhecido como:",
        options: [
          "Banking as a Service (BaaS) / Embedded Finance",
          "Shadow Banking ilegal",
          "Redesconto bancário compulsório",
          "Mercado primário de debêntures",
          "Câmbio manual tradicional",
        ],
        correctIndex: 0,
        explanation:
          "BaaS (Banking as a Service) permite que empresas não financeiras embarquem serviços bancários regulados em seus produtos via APIs.",
      },
      {
        id: "at-m2-q4",
        statement:
          "Em relação às Instituições de Pagamento (IPs) reguladas pelo Banco Central, qual atividade NÃO pode ser exercida diretamente por uma IP sem licença adicional?",
        options: [
          "Gerenciar conta de pagamento pré-paga",
          "Emitir instrumento de pagamento eletrônico",
          "Conceder empréstimos e financiamentos diretamente com recursos captados",
          "Participar do arranjo de pagamentos Pix",
          "Realizar credenciamento de estabelecimentos comerciais",
        ],
        correctIndex: 2,
        explanation:
          "IPs não são instituições financeiras plenas e não podem conceder empréstimos e financiamentos diretamente (precisam de licença específica ou parceria regulada).",
      },
      {
        id: "at-m2-q5",
        statement:
          "A separação patrimonial obrigatória dos recursos mantidos por clientes em contas de pagamento pré-pagas de Instituições de Pagamento tem como objetivo principal:",
        options: [
          "Permitir que a IP utilize o saldo do cliente para pagar salários internos",
          "Proteger os recursos dos clientes contra eventuais riscos de insolvência ou falência da IP",
          "Substituir integralmente a necessidade de regulação do Banco Central",
          "Impedir transferências via Pix entre instituições diferentes",
          "Cobrar IOF extra sobre depósitos à vista",
        ],
        correctIndex: 1,
        explanation:
          "Os recursos em conta de pagamento constituem patrimônio separado, não respondendo por obrigações da IP em caso de falência ou liquidação.",
      },
    ],
    flashcards: [
      {
        id: "at-m2-f1",
        front: "Qual a diferença entre SCD e SEP?",
        back: "SCD = empresta capital próprio (sem captar do público). SEP = intermedeia empréstimos P2P (entre pessoas).",
      },
      {
        id: "at-m2-f2",
        front: "Instituição de Pagamento (IP) pode conceder empréstimo diretamente?",
        back: "Não! IPs operam contas de pagamento/cartões/Pix; para dar crédito precisam de licença adicional (ex.: SCD/financeira/banco).",
      },
      {
        id: "at-m2-f3",
        front: "O que é Banking as a Service (BaaS)?",
        back: "Infraestrutura bancária regulada disponibilizada via APIs para empresas não financeiras oferecerem serviços financeiros com sua própria marca.",
      },
      {
        id: "at-m2-f4",
        front: "Por que os saldos em conta de pagamento de uma IP são protegidos?",
        back: "Porque formam patrimônio separado (alocados em títulos públicos ou conta no Bacen) e não se misturam às dívidas da IP.",
      },
    ],
  },
  {
    id: "at-mod-3",
    trackId: "bancario-comercial",
    subjectId: "atualidades-mercado",
    title: "Drex, Tokenização e Finanças Sustentáveis (ESG)",
    order: 3,
    source: "curated",
    theoryCards: [
      {
        id: "at-m3-t1",
        title: "O que é o Drex (Real Digital / Plataforma Bacen)",
        body: "O Drex é a iniciativa de infraestrutura digital programável do Banco Central (CBDC / plataforma com tecnologia de registro distribuído e contratos inteligentes) focada em liquidação segura de ativos tokenizados (imóveis, veículos, títulos) sob supervisão do SFN.",
        examTrap: "O Drex NÃO substitui o papel-moeda nem o Pix, e NÃO é uma criptomoeda descentralizada volátil como o Bitcoin — mantém paridade 1:1 com o Real!",
      },
      {
        id: "at-m3-t2",
        title: "Contratos Inteligentes e Tokenização",
        body: "Tokenização é a representação digital de ativos reais ou financeiros em registro distribuído. Contratos inteligentes (smart contracts) executam transferências atômicas (entrega contra pagamento — DvP): ex., propriedade do carro e dinheiro só mudam de dono simultaneamente se ambas as partes cumprirem.",
        examTrap: "A grande vantagem do contrato inteligente no mercado financeiro é reduzir risco de contraparte (ninguém paga sem receber o ativo).",
      },
      {
        id: "at-m3-t3",
        title: "ESG e Risco Socioambiental nos Bancos",
        body: "ESG reúne critérios Ambientais (Environmental), Sociais (Social) e de Governança (Governance). O Bacen/CMN exige que bancos incorporem riscos sociais, ambientais e climáticos (PRSAC) na gestão de riscos e na análise de concessão de crédito.",
        examTrap: "Greenwashing ocorre quando uma empresa divulga imagem 'sustentável' enganosa sem práticas ambientais reais — risco reputacional grave no mercado.",
      },
    ],
    questions: [
      {
        id: "at-m3-q1",
        statement:
          "Sobre o Drex, plataforma de infraestrutura digital desenvolvida sob coordenação do Banco Central do Brasil, é CORRETO afirmar que:",
        options: [
          "É uma criptomoeda descentralizada sem lastro e com cotação flutuante frente ao Real",
          "Tem como objetivo extinguir imediatamente o Pix e o dinheiro em espécie",
          "Mantém paridade com o Real e viabiliza liquidação programável de ativos tokenizados por meio de contratos inteligentes",
          "Dispensa a intermediação de instituições financeiras reguladas em qualquer operação",
          "É emitido exclusivamente por bancos privados estrangeiros",
        ],
        correctIndex: 2,
        explanation:
          "O Drex é uma infraestrutura regulada ligada ao Real (1:1) voltada a serviços financeiros programáveis e liquidação de ativos tokenizados via instituições autorizadas.",
      },
      {
        id: "at-m3-q2",
        statement:
          "Na compra de um veículo ou imóvel usando contratos inteligentes (smart contracts) em ambiente tokenizado, o mecanismo de 'entrega contra pagamento' (DvP) reduz principalmente:",
        options: [
          "A obrigatoriedade de registro fiscal do bem",
          "O risco de contraparte, garantindo que pagamento e transferência de titularidade ocorram simultaneamente",
          "A incidência de qualquer variação na taxa Selic",
          "A necessidade de identificação cadastral dos compradores",
          "A supervisão do Banco Central sobre a liquidação",
        ],
        correctIndex: 1,
        explanation:
          "A liquidação atômica (DvP) garante que o dinheiro só sai se o ativo for transferido ao mesmo tempo, mitigando o risco de calote/contraparte.",
      },
      {
        id: "at-m3-q3",
        statement:
          "No contexto bancário e de investimentos, a sigla ESG refere-se à integração de critérios:",
        options: [
          "Econômicos, Sistêmicos e Geopolíticos",
          "Ambientais, Sociais e de Governança",
          "Estatais, Setoriais e de Garantias",
          "Estruturais, Sindicais e Globais",
          "Estratégicos, Salariais e Gerenciais",
        ],
        correctIndex: 1,
        explanation:
          "ESG significa Environmental (Ambiental), Social (Social) e Governance (Governança).",
      },
      {
        id: "at-m3-q4",
        statement:
          "Quando uma instituição ou empresa promove campanhas afirmando ser ambientalmente responsável sem respaldo concreto em suas práticas operacionais, essa conduta enganosa é denominada:",
        options: [
          "Crowdfunding verde",
          "Greenwashing",
          "Open Sustainability",
          "Tokenização climática",
          "Compliance socioambiental",
        ],
        correctIndex: 1,
        explanation:
          "Greenwashing ('maquiagem verde') é a divulgação falsa ou exagerada de atributos sustentáveis para ganhar reputação sem efetivo impacto positivo.",
      },
      {
        id: "at-m3-q5",
        statement:
          "Em relação às diretrizes de sustentabilidade do Banco Central e do CMN para instituições financeiras brasileiras, a gestão de riscos sociais, ambientais e climáticos deve:",
        options: [
          "Ser aplicada apenas por bancos públicos federais",
          "Ficar restrita ao departamento de marketing das agências",
          "Integrar a estrutura de gerenciamento de riscos e influenciar a análise de concessão de crédito",
          "Substituir a análise financeira tradicional de capacidade de pagamento",
          "Impedir qualquer financiamento ao setor do agronegócio",
        ],
        correctIndex: 2,
        explanation:
          "As normas do CMN/Bacen determinam que riscos sociais, ambientais e climáticos integrem formalmente o gerenciamento de riscos e a política de crédito.",
      },
    ],
    flashcards: [
      {
        id: "at-m3-f1",
        front: "O Drex substitui o Pix ou o dinheiro em papel?",
        back: "Não! Ele complementa o ecossistema com liquidação programável de ativos tokenizados (contratos inteligentes), mantendo paridade 1:1 com o Real.",
      },
      {
        id: "at-m3-f2",
        front: "O que é 'Entrega contra Pagamento' (DvP) via smart contract?",
        back: "Execução atômica em que dinheiro e titularidade do ativo só mudam de dono simultaneamente, reduzindo risco de contraparte.",
      },
      {
        id: "at-m3-f3",
        front: "O que significa a sigla ESG?",
        back: "Environmental (Ambiental), Social (Social) e Governance (Governança).",
      },
      {
        id: "at-m3-f4",
        front: "O que é Greenwashing?",
        back: "Prática enganosa de promover uma imagem 'sustentável/verde' sem respaldo real nas operações da empresa.",
      },
    ],
  },
];
