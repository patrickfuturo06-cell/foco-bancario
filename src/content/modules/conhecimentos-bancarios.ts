import type { Module } from "@/domain/types";

export const CONHECIMENTOS_BANCARIOS_MODULES: Module[] = [
  {
    id: "cb-mod-1",
    trackId: "bancario-comercial",
    subjectId: "conhecimentos-bancarios",
    title: "SFN, CMN, Banco Central e Bancos",
    order: 1,
    source: "curated",
    theoryCards: [
      {
        id: "cb-m1-t1",
        title: "Estrutura em 3 camadas do SFN",
        body: "O Sistema Financeiro Nacional divide-se em órgãos normativos (CMN, CNSP, CNPC), entidades supervisoras (Bacen, CVM, Susep, Previc) e operadores (bancos, cooperativas, bolsas). O CMN é o órgão normativo máximo do subsistema bancário.",
        examTrap: "A Cesgranrio troca normativo por supervisor: o CMN NÃO fiscaliza bancos e NÃO executa política monetária — ele formula diretrizes.",
      },
      {
        id: "cb-m1-t2",
        title: "Composição atual do CMN e papel do Bacen",
        body: "O CMN reúne três membros: Ministro da Fazenda (presidente), Ministro do Planejamento e Orçamento e Presidente do Banco Central. Já o Bacen é autarquia com autonomia (LC 179/2021): emite moeda, recebe compulsório, executa política monetária e fiscaliza bancos.",
        examTrap: "O Presidente da República não integra o CMN, e o mandato dos dirigentes do Bacen (4 anos) não coincide com o mandato presidencial.",
      },
      {
        id: "cb-m1-t3",
        title: "Bancos Comerciais, de Investimento e Múltiplos",
        body: "Bancos Comerciais captam depósitos à vista e criam moeda escritural. Bancos de Investimento financiam médio/longo prazo e NÃO captam depósitos à vista. Bancos Múltiplos reúnem ao menos duas carteiras, sendo obrigatória a comercial ou a de investimento.",
        examTrap: "Banco Múltiplo só pode captar depósito à vista se possuir a carteira comercial ativa.",
      },
    ],
    questions: [
      {
        id: "cb-m1-q1",
        statement:
          "No Sistema Financeiro Nacional, qual órgão tem a atribuição legal de fiscalizar instituições financeiras bancárias, autorizar seu funcionamento e executar a política monetária?",
        options: [
          "Conselho Monetário Nacional (CMN)",
          "Banco Central do Brasil (Bacen)",
          "Comissão de Valores Mobiliários (CVM)",
          "Tesouro Nacional",
          "Superintendência de Seguros Privados (Susep)",
        ],
        correctIndex: 1,
        explanation:
          "O Bacen é a entidade supervisora do subsistema bancário: autoriza, fiscaliza e executa as diretrizes monetárias fixadas pelo CMN.",
      },
      {
        id: "cb-m1-q2",
        statement:
          "De acordo com a estrutura vigente do Conselho Monetário Nacional (CMN), integram esse colegiado:",
        options: [
          "Presidente da República, Ministro da Fazenda e Presidente do Bacen",
          "Ministro da Fazenda, Presidente do Bacen e Presidente da CVM",
          "Ministro da Fazenda, Ministro do Planejamento e Orçamento e Presidente do Bacen",
          "Ministro do Desenvolvimento, Ministro da Fazenda e Presidente do BNDES",
          "Presidente do Bacen, Presidente do Banco do Brasil e Ministro da Fazenda",
        ],
        correctIndex: 2,
        explanation:
          "O CMN é composto por 3 membros: Ministro da Fazenda (presidente do conselho), Ministro do Planejamento e Orçamento e Presidente do Banco Central.",
      },
      {
        id: "cb-m1-q3",
        statement:
          "Sobre a constituição de um Banco Múltiplo no Brasil, é correto afirmar que ele deve possuir no mínimo duas carteiras operacionais, sendo obrigatória a presença de:",
        options: [
          "Carteira de crédito imobiliário ou de arrendamento mercantil",
          "Carteira comercial ou carteira de investimento",
          "Carteira de desenvolvimento ou de câmbio",
          "Carteira de seguros ou de previdência aberta",
          "Carteira de financiamento rural ou de consórcios",
        ],
        correctIndex: 1,
        explanation:
          "Pela regulamentação do CMN, todo banco múltiplo precisa ter ao menos duas carteiras, sendo uma delas obrigatoriamente comercial ou de investimento.",
      },
      {
        id: "cb-m1-q4",
        statement:
          "Qual instituição financeira tem como característica típica a captação de depósitos à vista livremente movimentáveis, sendo capaz de criar moeda escritural na economia?",
        options: [
          "Banco de Investimento",
          "Sociedade de Crédito, Financiamento e Investimento",
          "Banco Comercial",
          "Sociedade de Arrendamento Mercantil",
          "Corretora de Títulos e Valores Mobiliários",
        ],
        correctIndex: 2,
        explanation:
          "Os bancos comerciais captam depósitos à vista (conta corrente) e multiplicam meios de pagamento por meio da moeda escritural.",
      },
      {
        id: "cb-m1-q5",
        statement:
          "A autarquia federal vinculada ao Ministério da Fazenda responsável por fiscalizar, normatizar e disciplinar o mercado de valores mobiliários (ações, debêntures e fundos regulados) é:",
        options: [
          "CVM",
          "Susep",
          "Previc",
          "COAF",
          "ANBIMA",
        ],
        correctIndex: 0,
        explanation:
          "A Comissão de Valores Mobiliários (CVM) é a supervisora oficial do mercado de capitais; a ANBIMA é entidade autorreguladora privada.",
      },
    ],
    flashcards: [
      {
        id: "cb-m1-f1",
        front: "Qual a diferença central entre CMN e Banco Central?",
        back: "CMN é órgão normativo (define metas e regras gerais). Bacen é supervisor e executor (fiscaliza bancos, emite moeda e executa a política monetária).",
      },
      {
        id: "cb-m1-f2",
        front: "Quem são os 3 membros atuais do CMN?",
        back: "Ministro da Fazenda (presidente), Ministro do Planejamento e Orçamento e Presidente do Banco Central.",
      },
      {
        id: "cb-m1-f3",
        front: "Qual carteira é obrigatória para existir um Banco Múltiplo?",
        back: "Mínimo de 2 carteiras, sendo obrigatória a carteira Comercial OU a carteira de Investimento.",
      },
      {
        id: "cb-m1-f4",
        front: "Banco de Investimento pode captar depósito à vista (conta corrente)?",
        back: "Não. Ele capta principalmente via depósitos a prazo (CDB/RDB) e recursos de terceiros para crédito de médio e longo prazo.",
      },
    ],
  },
  {
    id: "cb-mod-2",
    trackId: "bancario-comercial",
    subjectId: "conhecimentos-bancarios",
    title: "Produtos Bancários, FGC e Garantias",
    order: 2,
    source: "curated",
    theoryCards: [
      {
        id: "cb-m2-t1",
        title: "CDB, LCI, LCA e Poupança",
        body: "CDB é título privado bancário sujeito à tabela regressiva de IR (22,5% até 180d a 15% acima de 720d). LCI e LCA lastreiam crédito imobiliário/agronegócio e são isentas de IR para pessoa física. A poupança rende 0,5% a.m. + TR se Selic > 8,5% a.a., ou 70% da Selic + TR se Selic ≤ 8,5% a.a.",
        examTrap: "A isenção de IR em LCI e LCA vale para pessoa física — pessoas jurídicas pagam IR normalmente.",
      },
      {
        id: "cb-m2-t2",
        title: "Fundo Garantidor de Créditos (FGC)",
        body: "O FGC protege depósitos à vista, poupança, CDB, RDB, LCI e LCA até R$ 250 mil por CPF/CNPJ e por instituição financeira, respeitado o teto global de R$ 1 milhão renovado a cada 4 anos. Fundos de investimento e ações NÃO têm cobertura do FGC.",
        examTrap: "Previdência privada (PGBL/VGBL), debêntures e fundos DI NÃO são garantidos pelo FGC.",
      },
      {
        id: "cb-m2-t3",
        title: "Garantias Pessoais vs Garantias Reais",
        body: "Pessoais (fidejussórias): Aval (em título de crédito, obrigação autônoma e solidária) e Fiança (em contrato, acessória, com benefício de ordem salvo renúncia). Reais: Penhor (bem móvel), Hipoteca (bem imóvel) e Alienação Fiduciária (credor detém propriedade resolúvel e devedor fica com a posse direta).",
        examTrap: "Na alienação fiduciária de imóvel/veículo, o banco é o proprietário fiduciário até a quitação — o devedor tem apenas a posse direta.",
      },
    ],
    questions: [
      {
        id: "cb-m2-q1",
        statement:
          "Um cliente pessoa física busca uma aplicação bancária de renda fixa coberta pelo FGC e isenta de Imposto de Renda sobre os rendimentos. Qual produto atende exatamente a esses dois critérios?",
        options: [
          "Certificado de Depósito Bancário (CDB)",
          "Fundo de Investimento Referenciado DI",
          "Letra de Crédito Imobiliário (LCI)",
          "Debênture comum emitida por empresa varejista",
          "Plano Gerador de Benefício Livre (PGBL)",
        ],
        correctIndex: 2,
        explanation:
          "A LCI (assim como a LCA) conta com cobertura do FGC e isenção de IR para investidores pessoa física.",
      },
      {
        id: "cb-m2-q2",
        statement:
          "Pela regra vigente de remuneração da caderneta de poupança para depósitos realizados após maio de 2012, quando a meta da taxa Selic estiver igual ou inferior a 8,5% ao ano, o rendimento será de:",
        options: [
          "0,5% ao mês mais Taxa Referencial (TR)",
          "100% da taxa Selic sem acréscimo de TR",
          "70% da meta da taxa Selic ao ano, mensalizada, mais TR",
          "80% do CDI mais IPCA acumulado",
          "0,35% fixo ao mês sem correção monetária",
        ],
        correctIndex: 2,
        explanation:
          "Selic ≤ 8,5% a.a. aciona o gatilho de 70% da Selic + TR. Acima de 8,5% a.a., vale a regra tradicional de 0,5% a.m. + TR.",
      },
      {
        id: "cb-m2-q3",
        statement:
          "Qual das aplicações financeiras a seguir NÃO conta com a garantia ordinária do Fundo Garantidor de Créditos (FGC)?",
        options: [
          "Depósito em conta corrente (à vista)",
          "Letra de Crédito do Agronegócio (LCA)",
          "Recibo de Depósito Bancário (RDB)",
          "Cotas de Fundo de Investimento de Renda Fixa",
          "Depósito de poupança",
        ],
        correctIndex: 3,
        explanation:
          "Fundos de investimento possuem CNPJ próprio e patrimônio segregado da instituição administradora, portanto não são garantidos pelo FGC.",
      },
      {
        id: "cb-m2-q4",
        statement:
          "Ao contratar um financiamento de veículo com cláusula de alienação fiduciária em garantia, ocorre juridicamente que:",
        options: [
          "O banco entrega a posse direta do bem a um terceiro fiel depositário",
          "O credor recebe a propriedade resolúvel do bem e o devedor mantém a posse direta",
          "O bem móvel permanece registrado exclusivamente sob garantia de hipoteca",
          "O avalista passa a ser automaticamente o proprietário do veículo",
          "O contrato exige fiador com benefício de ordem obrigatório",
        ],
        correctIndex: 1,
        explanation:
          "Na alienação fiduciária, o devedor transfere a propriedade resolúvel ao credor (banco) como garantia, mantendo a posse direta para uso do bem.",
      },
      {
        id: "cb-m2-q5",
        statement:
          "Diferenciando as garantias fidejussórias no crédito bancário, o aval distingue-se da fiança principalmente porque o aval:",
        options: [
          "Recai exclusivamente sobre bens imóveis registrados em cartório",
          "É formalizado em contrato acessório e sempre garante benefício de ordem",
          "É típico de títulos de crédito, gerando obrigação autônoma e solidária",
          "Dispensa a assinatura do avalista no título garantido",
          "Só pode ser prestado por instituições financeiras autorizadas pelo Bacen",
        ],
        correctIndex: 2,
        explanation:
          "O aval é garantia própria de títulos de crédito (nota promissória, letra de câmbio etc.) com autonomia e solidariedade, enquanto a fiança é contratual e acessória.",
      },
    ],
    flashcards: [
      {
        id: "cb-m2-f1",
        front: "Quais são os dois limites da garantia ordinária do FGC?",
        back: "Até R$ 250 mil por CPF/CNPJ por instituição (conglomerado), com teto global de R$ 1 milhão renovado a cada 4 anos.",
      },
      {
        id: "cb-m2-f2",
        front: "Regra da Poupança: Selic > 8,5% vs Selic ≤ 8,5%?",
        back: "Selic > 8,5% a.a.: 0,5% a.m. + TR. Selic ≤ 8,5% a.a.: 70% da Selic (mensalizada) + TR.",
      },
      {
        id: "cb-m2-f3",
        front: "Diferença rápida: Penhor, Hipoteca e Alienação Fiduciária?",
        back: "Penhor = bem móvel. Hipoteca = bem imóvel. Alienação Fiduciária = propriedade resolúvel com o credor e posse direta com o devedor.",
      },
      {
        id: "cb-m2-f4",
        front: "Alíquotas da tabela regressiva de IR no CDB?",
        back: "22,5% (até 180 dias), 20% (181 a 360), 17,5% (361 a 720) e 15% (acima de 720 dias).",
      },
    ],
  },
  {
    id: "cb-mod-3",
    trackId: "bancario-comercial",
    subjectId: "conhecimentos-bancarios",
    title: "PLD/FT (Lavagem de Dinheiro) e Câmbio",
    order: 3,
    source: "curated",
    theoryCards: [
      {
        id: "cb-m3-t1",
        title: "As 3 fases da Lavagem de Dinheiro",
        body: "Colocação (inserir o dinheiro ilícito no sistema financeiro, ex.: depósitos fracionados / smurfing), Ocultação ou Estratificação (camadas de transferências para dificultar o rastreamento) e Integração (retorno do capital com aparência lícita à economia formal).",
        examTrap: "Fracionar depósitos em espécie abaixo do limite de alerta ('smurfing') é típico da fase de COLOCAÇÃO, não de integração.",
      },
      {
        id: "cb-m3-t2",
        title: "COAF, sigilo da comunicação e alertas em espécie",
        body: "Comunicações ao COAF devem ser feitas em absoluto sigilo — é estritamente proibido avisar o cliente ('tipping off'). Pela Circular Bacen 3.978/2020, depósitos ou saques em espécie iguais ou superiores a R$ 50 mil têm comunicação automática ao COAF, independentemente de suspeita.",
        examTrap: "A comunicação de boa-fé ao COAF NÃO gera responsabilidade civil ou administrativa ao bancário ou à instituição.",
      },
      {
        id: "cb-m3-t3",
        title: "Mercado de Câmbio, PTAX e Política Monetária",
        body: "O Brasil adota câmbio flutuante (com intervenções pontuais do Bacen). A taxa PTAX é a média de referência calculada pelo Bacen com base em consultas aos dealers. Na política monetária, subir Selic ou compulsório é contracionista (freia inflação); reduzir é expansionista.",
        examTrap: "Dólar subindo de R$ 5,00 para R$ 5,50 significa DESVALORIZAÇÃO do real — o que favorece exportadores e encarece importações.",
      },
    ],
    questions: [
      {
        id: "cb-m3-q1",
        statement:
          "Um cliente realiza dezenas de depósitos em dinheiro vivo de valores pequenos em diferentes agências no mesmo dia para inserir recursos ilícitos no sistema bancário. Essa conduta caracteriza qual fase da lavagem de dinheiro?",
        options: [
          "Integração",
          "Colocação",
          "Consolidação fiscal",
          "Remessa estruturada de dividendos",
          "Arbitragem cambial",
        ],
        correctIndex: 1,
        explanation:
          "A inserção inicial de dinheiro ilícito em espécie no sistema financeiro — inclusive via fracionamento (smurfing) — define a fase de Colocação.",
      },
      {
        id: "cb-m3-q2",
        statement:
          "Ao identificar indícios consistentes de lavagem de dinheiro em uma movimentação atípica de cliente, qual deve ser a conduta legal do banco em relação à comunicação ao COAF?",
        options: [
          "Notificar o cliente previamente para que ele apresente defesa antes do envio ao COAF",
          "Comunicar exclusivamente à Polícia Federal após encerrar a conta corrente",
          "Encaminhar a comunicação ao COAF sem dar ciência ao cliente envolvido",
          "Aguardar autorização judicial prévia para comunicar operação suspeita",
          "Reter definitivamente os valores em conta administrativa do banco",
        ],
        correctIndex: 2,
        explanation:
          "A Lei 9.613/1998 determina que as comunicações ao COAF ocorram sem dar ciência a qualquer pessoa, inclusive àquela envolvida na operação.",
      },
      {
        id: "cb-m3-q3",
        statement:
          "Segundo a regulamentação de PLD/FT do Banco Central (Circular nº 3.978/2020), qual operação em espécie exige comunicação automática ao COAF, independentemente de análise de suspeita?",
        options: [
          "Qualquer PIX acima de R$ 10.000,00 entre contas da mesma titularidade",
          "Depósito ou saque em espécie de valor igual ou superior a R$ 50.000,00",
          "Pagamento de boleto bancário superior a R$ 5.000,00 via aplicativo",
          "Compra de moeda estrangeira equivalente a R$ 2.000,00",
          "Transferência TED acima de R$ 20.000,00 para pessoa jurídica",
        ],
        correctIndex: 1,
        explanation:
          "Operações em espécie (depósito, aporte, saque ou pedido de provisionamento) iguais ou superiores a R$ 50 mil exigem comunicação automática ao COAF.",
      },
      {
        id: "cb-m3-q4",
        statement:
          "Se a cotação do dólar no Brasil passa de R$ 5,00 para R$ 5,80 em um regime de câmbio flutuante, qual é o efeito econômico imediato mais provável?",
        options: [
          "Valorização do real, barateando viagens internacionais",
          "Desvalorização do real, aumentando a competitividade das exportações brasileiras",
          "Queda automática nos preços internos de insumos importados",
          "Eliminação da taxa PTAX pelo Banco Central",
          "Conversão obrigatória do regime para câmbio fixo",
        ],
        correctIndex: 1,
        explanation:
          "Precisar de mais reais por dólar significa desvalorização cambial do real, tornando produtos brasileiros mais baratos em dólar e favorecendo exportadores.",
      },
      {
        id: "cb-m3-q5",
        statement:
          "Quando o Banco Central decide elevar a taxa básica de juros (Selic) e aumentar a alíquota de recolhimento compulsório dos bancos, está executando uma política monetária:",
        options: [
          "Expansionista, visando ampliar o crédito e o consumo",
          "Contracionista, visando conter a liquidez e pressionar a inflação para baixo",
          "Fiscal neutra, sem impacto sobre os meios de pagamento",
          "Cambial fixa, congelando a cotação do dólar",
          "De redesconto subsidiado, aumentando o dinheiro em circulação",
        ],
        correctIndex: 1,
        explanation:
          "Aumentar Selic e compulsório retira liquidez da economia e encarece o crédito, caracterizando política monetária contracionista.",
      },
    ],
    flashcards: [
      {
        id: "cb-m3-f1",
        front: "Quais são as 3 fases clássicas da lavagem de dinheiro na ordem?",
        back: "1. Colocação (inserção no sistema), 2. Ocultação/Estratificação (camadas para esconder origem), 3. Integração (retorno aparentemente lícito).",
      },
      {
        id: "cb-m3-f2",
        front: "Valor mínimo para comunicação automática em espécie ao COAF (Circ. Bacen 3.978)?",
        back: "Igual ou superior a R$ 50.000,00 (depósito, saque ou provisionamento em espécie), sem avisar o cliente.",
      },
      {
        id: "cb-m3-f3",
        front: "O que é a taxa PTAX?",
        back: "Taxa de câmbio de referência calculada pelo Banco Central a partir da média das cotações obtidas em consultas aos dealers de câmbio.",
      },
      {
        id: "cb-m3-f4",
        front: "Quais os 3 instrumentos clássicos de política monetária do Bacen?",
        back: "Open Market (compra/venda de títulos públicos), Recolhimento Compulsório e Redesconto (empréstimos de liquidez aos bancos).",
      },
    ],
  },
];
