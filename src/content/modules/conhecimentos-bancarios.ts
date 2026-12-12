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
    videoLessons: [
      {
        id: "cb-mod-1-v1",
        title: "Sistema Financeiro Nacional (SFN): visão geral para bancos",
        channel: "Willian Capriata - Mestre em Economia, CGA",
        youtubeId: "2OEN-grtyLQ",
        durationMinutes: 17,
        focusNote: "Foque na divisão entre órgãos normativos (CMN), supervisores (Bacen/CVM) e operadores, além das carteiras dos bancos múltiplos."
      }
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
    videoLessons: [
      {
        id: "cb-mod-2-v1",
        title: "Investimentos bancários: LCI e LCA na prática de prova",
        channel: "Retorno Interno - Com Renan Duarte",
        youtubeId: "GAifR4o8LBQ",
        durationMinutes: 34,
        focusNote: "Observe o lastro imobiliário e do agronegócio, a isenção de IR para pessoa física e a cobertura do FGC."
      },
      {
        id: "cb-mod-2-v2",
        title: "Produtos bancários, cartões, CDC e crédito rural",
        channel: "Willian Capriata - Mestre em Economia, CGA",
        youtubeId: "yLVBPvXwc54",
        durationMinutes: 41,
        focusNote: "Anote as diferenças entre garantias reais e pessoais, CDC e linhas típicas do atendimento comercial."
      }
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
    videoLessons: [
      {
        id: "cb-mod-3-v1",
        title: "Crime de Lavagem de Dinheiro e Lei 9.613/1998 (PLD/FT)",
        channel: "Retorno Interno - Com Renan Duarte",
        youtubeId: "sMsLP1CXvgg",
        durationMinutes: 27,
        focusNote: "Memorize as 3 fases da lavagem, o sigilo absoluto das comunicações ao COAF e o limite de R$ 50 mil em espécie."
      }
    ],
  },
  {
    id: "cb-mod-4",
    trackId: "bancario-comercial",
    subjectId: "conhecimentos-bancarios",
    title: "Mercado de Capitais, Tesouro Direto e Fundos de Investimento",
    order: 4,
    source: "curated",
    theoryCards: [
      {
        id: "cb-m4-t1",
        title: "Mercado Primário vs Secundário, Ações e Debêntures",
        body: "No mercado primário (IPO/follow-on), a empresa emite títulos e o dinheiro vai para o caixa dela. No mercado secundário (B3), investidores negociam papéis entre si, dando liquidez. Ações ON dão voto; PN dão preferência em dividendos. Debêntures são títulos de dívida de S.A. não financeiras.",
        examTrap: "Debêntures NÃO contam com cobertura do FGC e não são emitidas por bancos comerciais tradicionais (bancos emitem CDB/LCI/letras)."
      },
      {
        id: "cb-m4-t2",
        title: "Títulos Públicos Federais (Tesouro Direto)",
        body: "Emitidos pelo Tesouro Nacional para financiar a dívida pública, com risco soberano (menor risco de crédito do país). Principais títulos: Tesouro Selic (LFT, pós-fixado, baixa volatilidade), Tesouro Prefixado (LTN e NTN-F com cupom) e Tesouro IPCA+ (NTN-B Principal e NTN-B com cupom semestral).",
        examTrap: "Títulos prefixados e IPCA+ sofrem marcação a mercado: se você resgatar antes do vencimento quando os juros sobem, o preço do título cai."
      },
      {
        id: "cb-m4-t3",
        title: "Fundos de Investimento e Come-Cotas",
        body: "Fundo é condomínio com CNPJ próprio e patrimônio separado do banco administrador, regulado pela CVM. Cota = fração do patrimônio. Fundos de renda fixa e multimercado abertos sofrem come-cotas semestral (antecipação de IR no último dia útil de maio e novembro: 15% longo prazo, 20% curto prazo).",
        examTrap: "Fundos de ações NÃO têm come-cotas (pagam 15% de IR apenas no resgate) e nenhum fundo de investimento tem garantia do FGC."
      }
    ],
    questions: [
      {
        id: "cb-m4-q1",
        statement: "Quando uma sociedade anônima realiza uma oferta inicial de ações (IPO) para captar recursos novos destinados à expansão de suas fábricas, essa operação ocorre no:",
        options: [
          "Mercado secundário de balcão não organizado",
          "Mercado primário, pois os recursos são canalizados diretamente para o emissor",
          "Mercado de redesconto interbancário do Bacen",
          "Sistema Especial de Liquidação de Câmbio",
          "Mercado fracionário exclusivo de debêntures conversíveis"
        ],
        correctIndex: 1,
        explanation: "No mercado primário acontece a emissão inicial ou nova subscrição, levando capital novo ao caixa da companhia; o mercado secundário apenas troca titularidade entre investidores."
      },
      {
        id: "cb-m4-q2",
        statement: "Um investidor conservador deseja montar reserva de emergência em título público federal com rendimento pós-fixado atrelado à taxa básica de juros e mínima oscilação de preço em resgate antecipado. O título mais adequado no Tesouro Direto é:",
        options: [
          "Tesouro Prefixado com Juros Semestrais (NTN-F)",
          "Tesouro IPCA+ 2045 (NTN-B Principal)",
          "Tesouro Selic (LFT)",
          "Debênture subordinada de prazo perpétuo",
          "Letra de Câmbio prefixada sem liquidez"
        ],
        correctIndex: 2,
        explanation: "O Tesouro Selic (LFT) acompanha diariamente a variação da Selic Over e tem baixíssima exposição à marcação a mercado antes do vencimento."
      },
      {
        id: "cb-m4-q3",
        statement: "Sobre a tributação pelo mecanismo conhecido como 'come-cotas' nos fundos de investimento abertos no Brasil, é CORRETO afirmar que:",
        options: [
          "Incide mensalmente sobre fundos de ações com alíquota de 22,5%",
          "Ocorre semestralmente, em maio e novembro, em fundos de renda fixa e multimercado abertos sujeitos à regra geral",
          "Substitui a taxa de administração paga ao gestor do fundo",
          "É cobrado apenas quando o fundo registra prejuízo no semestre",
          "Isenta totalmente os fundos de curto prazo do recolhimento de IR"
        ],
        correctIndex: 1,
        explanation: "O come-cotas antecipa a menor alíquota da tabela (15% em fundos de longo prazo e 20% nos de curto prazo) no último dia útil de maio e novembro; fundos de ações não sofrem come-cotas."
      },
      {
        id: "cb-m4-q4",
        statement: "Em uma companhia aberta listada na B3, a principal diferença entre ações ordinárias (ON) e ações preferenciais (PN) consiste no fato de que as ações ordinárias:",
        options: [
          "Garantem rendimento fixo igual à taxa Selic",
          "Conferem direito a voto nas assembleias gerais da companhia",
          "São garantidas pelo Fundo Garantidor de Créditos até R$ 250 mil",
          "Impedem qualquer negociação no mercado secundário",
          "Possuem prioridade absoluta sobre credores em caso de falência"
        ],
        correctIndex: 1,
        explanation: "Ações ordinárias (ON, final 3) dão direito a voto nas deliberações sociais; ações preferenciais (PN, final 4) em regra dão prioridade na distribuição de dividendos ou reembolso de capital."
      },
      {
        id: "cb-m4-q5",
        statement: "Qual afirmação descreve corretamente as debêntures no mercado de capitais brasileiro?",
        options: [
          "São títulos públicos emitidos exclusivamente pelo Banco Central",
          "Representam frações do capital social com direito a voto obrigatório",
          "São valores mobiliários representativos de dívida de médio ou longo prazo emitidos por sociedades anônimas não financeiras",
          "Contam com cobertura ordinária do FGC até o limite de R$ 250 mil por CPF",
          "São depósitos à vista remunerados pelo Banco Nacional de Desenvolvimento"
        ],
        correctIndex: 2,
        explanation: "Debêntures são títulos de crédito/dívida privada emitidos por S.A. não financeiras (e sociedades de arrendamento mercantil) para captar recursos sem garantia do FGC."
      }
    ],
    flashcards: [
      {
        id: "cb-m4-f1",
        front: "Qual a diferença entre Mercado Primário e Mercado Secundário?",
        back: "Primário = dinheiro vai para a empresa emissora (IPO/nova emissão). Secundário = troca entre investidores (B3), dando liquidez."
      },
      {
        id: "cb-m4-f2",
        front: "Em que meses incide o come-cotas e qual tipo de fundo NÃO sofre esse desconto?",
        back: "Incide em maio e novembro (último dia útil). Fundos de ações NÃO têm come-cotas (IR de 15% só no resgate)."
      },
      {
        id: "cb-m4-f3",
        front: "Qual título do Tesouro Direto é indicado para reserva de emergência?",
        back: "Tesouro Selic (LFT), por ser pós-fixado pela Selic e ter baixíssima variação de preço na marcação a mercado."
      },
      {
        id: "cb-m4-f4",
        front: "Debêntures têm garantia do FGC?",
        back: "Não! Debêntures são títulos de dívida corporativa e não contam com proteção do FGC."
      }
    ],
    videoLessons: [
      {
        id: "cb-mod-4-v1",
        title: "Noções de Mercado de Capitais para concursos bancários",
        channel: "Retorno Interno - Com Renan Duarte",
        youtubeId: "39_GFgm3o28",
        durationMinutes: 28,
        focusNote: "Entenda o papel da CVM, ações ON/PN, debêntures e a distinção entre mercado primário e secundário."
      },
      {
        id: "cb-mod-4-v2",
        title: "Títulos Públicos do Tesouro Direto: o que cai em prova",
        channel: "T2 Educação",
        youtubeId: "AtUi7vzB3hY",
        durationMinutes: 15,
        focusNote: "Compare Tesouro Selic, Prefixado e IPCA+ e veja como a marcação a mercado afeta resgates antecipados."
      }
    ]
  },
  {
    id: "cb-mod-5",
    trackId: "bancario-comercial",
    subjectId: "conhecimentos-bancarios",
    title: "Copom, Índices Econômicos, Seguros e Previdência (PGBL/VGBL)",
    order: 5,
    source: "curated",
    theoryCards: [
      {
        id: "cb-m5-t1",
        title: "Copom, Taxa Selic e Índices de Inflação (IPCA vs IGP-M)",
        body: "O Copom (diretoria colegiada do Bacen) reúne-se 8 vezes ao ano (a cada ~45 dias) para definir a Meta da Taxa Selic. Selic Over é a taxa efetiva de títulos públicos em 1 dia; CDI é a taxa interbancária privada. O IPCA (IBGE) mede a inflação oficial das metas; o IGP-M (FGV) é muito sensível a câmbio e atacado (60% IPA).",
        examTrap: "A meta de inflação é definida pelo CMN, mas quem executa e ajusta a Selic para cumpri-la é o Banco Central via Copom."
      },
      {
        id: "cb-m5-t2",
        title: "Previdência Aberta: PGBL vs VGBL",
        body: "PGBL permite deduzir contribuições até 12% da renda bruta anual tributável na declaração COMPLETA do IR (exigindo contribuição ao INSS/RPPS); no resgate, o IR incide sobre o VALOR TOTAL. VGBL não dá dedução fiscal (ideal para declaração simplificada ou acima de 12%) e cobra IR apenas sobre os RENDIMENTOS.",
        examTrap: "Regime tributário (Progressivo vs Regressivo) é outra escolha independente de PGBL/VGBL: na tabela regressiva, o IR cai de 35% para 10% após 10 anos!"
      },
      {
        id: "cb-m5-t3",
        title: "Seguros (Susep) e Títulos de Capitalização",
        body: "Seguros (fiscalizados pela Susep) transferem riscos mediante pagamento de prêmio pelo segurado, formalizados na apólice; sinistro é a ocorrência do evento coberto e franquia é a participação obrigatória do segurado no prejuízo. Capitalização NÃO é investimento: destina parte da cota a sorteios e carregamento.",
        examTrap: "Chamar título de capitalização de 'poupança garantida com rendimento igual a CDB' é erro grave — o resgate antes do prazo sofre penalidade na cota de capitalização."
      }
    ],
    questions: [
      {
        id: "cb-m5-q1",
        statement: "Um cliente faz a declaração do Imposto de Renda no modelo COMPLETO, contribui regularmente para a Previdência Social oficial (INSS) e pretende abater até 12% da renda bruta tributável anual ao investir em previdência complementar. Qual plano atende a esse objetivo?",
        options: [
          "VGBL (Vida Gerador de Benefício Livre)",
          "PGBL (Plano Gerador de Benefício Livre)",
          "Título de Capitalização com pagamento único",
          "Caderneta de poupança vinculada",
          "CDB pós-fixado com liquidez diária"
        ],
        correctIndex: 1,
        explanation: "O PGBL possibilita deduzir até 12% da renda bruta tributável anual na declaração completa (desde que haja contribuição ao regime oficial), incidindo o IR no resgate sobre o montante total."
      },
      {
        id: "cb-m5-q2",
        statement: "No caso de um plano VGBL contratado no regime tributário regressivo e resgatado após 11 anos da aplicação única, a base de cálculo e a alíquota de Imposto de Renda serão, respectivamente:",
        options: [
          "Valor total resgatado (principal + juros), à alíquota de 15%",
          "Apenas os rendimentos obtidos, à alíquota mínima de 10%",
          "Valor total resgatado, à alíquota de 35%",
          "Apenas o capital principal depositado, isento de IR",
          "Apenas os rendimentos, à alíquota fixa de 27,5%"
        ],
        correctIndex: 1,
        explanation: "No VGBL, o IR incide exclusivamente sobre os rendimentos; na tabela regressiva, prazos superiores a 10 anos atingem a alíquota mínima de 10%."
      },
      {
        id: "cb-m5-q3",
        statement: "Sobre a relação entre CMN, Copom e índice oficial do Sistema de Metas para a Inflação no Brasil, é CORRETO afirmar que:",
        options: [
          "O Copom fixa a meta de inflação anual e o CMN opera a Selic no open market",
          "O CMN define a meta de inflação (medida pelo IPCA/IBGE) e o Copom define a meta da taxa Selic para buscá-la",
          "O IGP-M da FGV é o índice exclusivo de metas de inflação do Banco Central",
          "O Copom reúne-se apenas uma vez por ano para alterar o compulsório",
          "A taxa CDI é determinada diretamente por decreto presidencial"
        ],
        correctIndex: 1,
        explanation: "O CMN estabelece a meta de inflação (referenciada no IPCA calculado pelo IBGE), e o Copom (no Banco Central) define a meta da Selic em 8 reuniões ordinárias por ano."
      },
      {
        id: "cb-m5-q4",
        statement: "Em um contrato de seguro de automóvel regulado no âmbito da Susep, a quantia paga periodicamente pelo cliente à seguradora pela cobertura e a parcela fixa do prejuízo arcada pelo segurado em caso de sinistro parcial denominam-se, respectivamente:",
        options: [
          "Sinistro e endosso",
          "Prêmio e franquia",
          "Apólice e cosseguro",
          "Resseguro e carência",
          "Carregamento e prêmio"
        ],
        correctIndex: 1,
        explanation: "Prêmio é o preço pago pelo segurado para contratar o seguro; franquia é a participação obrigatória do segurado nos prejuízos de cada sinistro."
      },
      {
        id: "cb-m5-q5",
        statement: "Ao ofertar um Título de Capitalização no atendimento comercial bancário, o escriturário deve esclarecer com transparência que esse produto:",
        options: [
          "É garantido pelo FGC como aplicação de renda fixa de alta rentabilidade",
          "Combina formação programada de reserva (cota de capitalização) com sorteios e cota de carregamento, não sendo um investimento tradicional",
          "Garante devolução de 100% do valor pago a qualquer momento desde o primeiro mês",
          "Permite dedução de até 12% no Imposto de Renda anual",
          "Rende obrigatoriamente acima do IPCA mais 6% ao ano"
        ],
        correctIndex: 1,
        explanation: "Os pagamentos do título de capitalização dividem-se em cota de capitalização, cota de sorteio e cota de carregamento; resgates antecipados podem devolver menos que o total pago."
      }
    ],
    flashcards: [
      {
        id: "cb-m5-f1",
        front: "Qual a diferença tributária central entre PGBL e VGBL no resgate?",
        back: "PGBL: deduz até 12% na declaração completa e o IR incide sobre o TOTAL. VGBL: sem dedução na entrada e o IR incide só sobre os RENDIMENTOS."
      },
      {
        id: "cb-m5-f2",
        front: "Quantas reuniões ordinárias o Copom faz por ano e o que ele define?",
        back: "8 reuniões por ano (a cada ~45 dias) para definir a Meta da Taxa Selic."
      },
      {
        id: "cb-m5-f3",
        front: "Diferença entre IPCA e IGP-M?",
        back: "IPCA (IBGE) é o índice oficial das metas de inflação no varejo. IGP-M (FGV) tem 60% de atacado (IPA) e oscila muito com dólar e commodities."
      },
      {
        id: "cb-m5-f4",
        front: "No seguro, o que são Prêmio, Sinistro e Franquia?",
        back: "Prêmio = valor pago pelo segurado; Sinistro = ocorrência do risco coberto; Franquia = parte do prejuízo paga pelo segurado."
      }
    ],
    videoLessons: [
      {
        id: "cb-mod-5-v1",
        title: "Copom e taxa Selic na política monetária",
        channel: "Retorno Interno - Com Renan Duarte",
        youtubeId: "-Ph8Nl40Jrc",
        durationMinutes: 30,
        focusNote: "Veja a composição do Copom, a frequência das reuniões e como a meta Selic impacta crédito e inflação."
      },
      {
        id: "cb-mod-5-v2",
        title: "PGBL e VGBL: previdência complementar e tributação",
        channel: "Willian Capriata - Mestre em Economia, CGA",
        youtubeId: "72CkudwMEQ8",
        durationMinutes: 18,
        focusNote: "Domine a diferença da base de cálculo do IR e compare tabela progressiva com regressiva."
      }
    ]
  },
];
