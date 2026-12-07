import type { Module } from "@/domain/types";

export const MATEMATICA_FINANCEIRA_MODULES: Module[] = [
  {
    id: "mf-mod-1",
    trackId: "bancario-comercial",
    subjectId: "matematica-financeira",
    title: "Porcentagem, Variações Sucessivas e Juros Simples",
    order: 1,
    source: "curated",
    theoryCards: [
      {
        id: "mf-m1-t1",
        title: "Fatores multiplicativos em variações sucessivas",
        body: "Nunca some ou subtraia porcentagens sucessivas diretamente! Multiplique os fatores: aumento de p% usa (1 + p/100); desconto de p% usa (1 − p/100). Ex.: +20% e depois −20% resulta em 1,20 × 0,80 = 0,96 (queda líquida de 4%).",
        examTrap: "Aumentar 20% e depois dar desconto de 20% NÃO volta ao valor inicial — sempre gera queda líquida de 4%.",
      },
      {
        id: "mf-m1-t2",
        title: "Juros Simples e Taxas Proporcionais",
        body: "Nos juros simples, os juros incidem sempre sobre o capital inicial: J = C × i × t e M = C × (1 + i × t). Taxa e prazo precisam estar na mesma unidade; em juros simples, taxas proporcionais são equivalentes (ex.: 18% a.a. ÷ 12 = 1,5% a.m.).",
        examTrap: "Sempre alinhe a unidade da taxa com o tempo antes de multiplicar — taxa anual com prazo em meses é o erro mais comum.",
      },
      {
        id: "mf-m1-t3",
        title: "Desconto Comercial Simples (por fora)",
        body: "É o desconto bancário padrão em provas: incide sobre o valor nominal (N) do título. Fórmula: D = N × d × t e Valor Atual (líquido) A = N − D = N × (1 − d × t).",
        examTrap: "Desconto comercial (por fora) incide sobre o valor NOMINAL (futuro); desconto racional (por dentro) incide sobre o valor ATUAL.",
      },
    ],
    questions: [
      {
        id: "mf-m1-q1",
        statement:
          "Uma tarifa bancária de R$ 100,00 sofreu aumento de 20% em janeiro e, em fevereiro, recebeu desconto promocional de 20% sobre o novo valor. Em relação ao preço original, a variação líquida acumulada foi de:",
        options: [
          "0% (voltou exatamente a R$ 100,00)",
          "Redução de 4%",
          "Aumento de 4%",
          "Redução de 2%",
          "Redução de 10%",
        ],
        correctIndex: 1,
        explanation:
          "Aplicando fatores multiplicativos: 100 × 1,20 × 0,80 = R$ 96,00, ou seja, redução líquida de 4%.",
      },
      {
        id: "mf-m1-q2",
        statement:
          "Um capital de R$ 2.000,00 foi aplicado em regime de juros simples à taxa de 2,5% ao mês durante 6 meses. Qual foi o montante resgatado ao final do período?",
        options: [
          "R$ 2.150,00",
          "R$ 2.250,00",
          "R$ 2.300,00",
          "R$ 2.350,00",
          "R$ 2.400,00",
        ],
        correctIndex: 2,
        explanation:
          "J = 2.000 × 0,025 × 6 = R$ 300,00. Logo, M = 2.000 + 300 = R$ 2.300,00.",
      },
      {
        id: "mf-m1-q3",
        statement:
          "Uma empresa desconta uma duplicata de valor nominal R$ 5.000,00 exatamente 3 meses antes do vencimento, sob desconto comercial simples (por fora) à taxa de 2% ao mês. Qual valor líquido a empresa recebe?",
        options: [
          "R$ 4.600,00",
          "R$ 4.700,00",
          "R$ 4.716,98",
          "R$ 4.850,00",
          "R$ 4.900,00",
        ],
        correctIndex: 1,
        explanation:
          "Desconto comercial: D = N × d × t = 5.000 × 0,02 × 3 = R$ 300,00. Valor líquido: A = 5.000 − 300 = R$ 4.700,00.",
      },
      {
        id: "mf-m1-q4",
        statement:
          "Um investimento sofreu dois reajustes positivos sucessivos de 10% ao mês. O aumento percentual acumulado no bimestre foi de:",
        options: [
          "20%",
          "20,5%",
          "21%",
          "22%",
          "25%",
        ],
        correctIndex: 2,
        explanation:
          "Fator acumulado: 1,10 × 1,10 = 1,21, correspondendo a um aumento total de 21%.",
      },
      {
        id: "mf-m1-q5",
        statement:
          "Em regime de juros simples, qual é a taxa mensal proporcional equivalente a uma taxa de 18% ao ano?",
        options: [
          "1,2% ao mês",
          "1,4% ao mês",
          "1,5% ao mês",
          "1,8% ao mês",
          "2,0% ao mês",
        ],
        correctIndex: 2,
        explanation:
          "Em juros simples, a conversão é linear: 18% ÷ 12 meses = 1,5% ao mês.",
      },
    ],
    flashcards: [
      {
        id: "mf-m1-f1",
        front: "Qual o resultado líquido de um aumento de 20% seguido de desconto de 20%?",
        back: "Queda de 4% (1,20 × 0,80 = 0,96).",
      },
      {
        id: "mf-m1-f2",
        front: "Fórmulas do Juros Simples (Juros e Montante)?",
        back: "J = C × i × t  |  M = C × (1 + i × t).",
      },
      {
        id: "mf-m1-f3",
        front: "Fórmula do Desconto Comercial Simples (por fora)?",
        back: "D = N × d × t  |  Valor Atual A = N × (1 − d × t).",
      },
      {
        id: "mf-m1-f4",
        front: "Em juros simples, como converter taxa anual para mensal?",
        back: "Divide-se diretamente por 12 (taxas proporcionais = equivalentes nos juros simples).",
      },
    ],
  },
  {
    id: "mf-mod-2",
    trackId: "bancario-comercial",
    subjectId: "matematica-financeira",
    title: "Juros Compostos, Taxa Efetiva e Taxa Real",
    order: 2,
    source: "curated",
    theoryCards: [
      {
        id: "mf-m2-t1",
        title: "Juros Compostos e Taxas Equivalentes",
        body: "Nos juros compostos, cada período rende sobre o montante anterior: M = C × (1 + i)^n. Para achar taxas equivalentes, use potência: (1 + i_maior) = (1 + i_menor)^k. Ex.: 10% a.m. em 1 bimestre = (1,10)² − 1 = 21% ao bimestre.",
        examTrap: "Para prazos MENORES que 1 período (0 < n < 1), juros SIMPLES geram montante maior que juros compostos; em n = 1 são iguais; em n > 1 compostos superam.",
      },
      {
        id: "mf-m2-t2",
        title: "Taxa Nominal vs Taxa Efetiva",
        body: "A taxa nominal traz unidade diferente do período de capitalização (ex.: 24% a.a. capitalizados mensalmente). Primeiro divida proporcionalmente para achar a efetiva do período de capitalização (24% ÷ 12 = 2% a.m.); depois capitalize: (1,02)^12 − 1 (> 24% a.a.).",
        examTrap: "A taxa efetiva anual é SEMPRE maior que a taxa nominal anual quando há mais de uma capitalização no ano.",
      },
      {
        id: "mf-m2-t3",
        title: "Taxa Real e Equação de Fisher",
        body: "Nunca subtraia inflação da taxa aparente! Use Fisher: (1 + i_aparente) = (1 + i_real) × (1 + inflação). Se um CDB rendeu 15,5% e a inflação foi 5%, então 1 + r = 1,155 ÷ 1,05 = 1,10 → taxa real exata de 10%.",
        examTrap: "15,5% − 5% = 10,5% é a pegadinha clássica da banca — a taxa real exata (10%) é sempre menor que a subtração simples quando ambas são positivas.",
      },
    ],
    questions: [
      {
        id: "mf-m2-q1",
        statement:
          "Um capital de R$ 1.000,00 é aplicado a juros compostos à taxa de 10% ao mês durante 2 meses. Qual o valor dos JUROS obtidos nessa operação?",
        options: [
          "R$ 200,00",
          "R$ 205,00",
          "R$ 210,00",
          "R$ 220,00",
          "R$ 1.210,00",
        ],
        correctIndex: 2,
        explanation:
          "M = 1.000 × (1,10)² = R$ 1.210,00. Atenção ao comando: pediu os JUROS = M − C = 1.210 − 1.000 = R$ 210,00.",
      },
      {
        id: "mf-m2-q2",
        statement:
          "No regime de juros compostos, qual é a taxa bimestral equivalente à taxa de 10% ao mês?",
        options: [
          "20% ao bimestre",
          "20,5% ao bimestre",
          "21% ao bimestre",
          "22% ao bimestre",
          "24% ao bimestre",
        ],
        correctIndex: 2,
        explanation:
          "1 + i_bim = (1 + 0,10)² = 1,21 → i_bim = 21% ao bimestre.",
      },
      {
        id: "mf-m2-q3",
        statement:
          "Uma aplicação rendeu taxa aparente (nominal de mercado) de 15,5% em um ano no qual a inflação acumulada foi de 5%. A taxa REAL de juros obtida pelo investidor foi de:",
        options: [
          "10,0%",
          "10,5%",
          "11,0%",
          "9,5%",
          "20,5%",
        ],
        correctIndex: 0,
        explanation:
          "Pela Equação de Fisher: (1 + r) = 1,155 / 1,05 = 1,10 → taxa real r = 10,0%.",
      },
      {
        id: "mf-m2-q4",
        statement:
          "Um empréstimo anuncia taxa nominal de 24% ao ano com capitalização mensal. A taxa efetiva mensal aplicada ao saldo devedor é de:",
        options: [
          "1,8% ao mês",
          "2,0% ao mês",
          "2,2% ao mês",
          "2,4% ao mês",
          "1,5% ao mês",
        ],
        correctIndex: 1,
        explanation:
          "Para converter taxa nominal em efetiva no período de capitalização, divide-se proporcionalmente: 24% ÷ 12 = 2,0% ao mês.",
      },
      {
        id: "mf-m2-q5",
        statement:
          "Comparando uma aplicação a juros simples e outra a juros compostos com o mesmo capital e a mesma taxa positiva i ao mês, para um prazo de meio mês (n = 0,5), é correto afirmar que:",
        options: [
          "Os juros compostos geram montante estritamente maior",
          "Os dois regimes geram exatamente o mesmo montante",
          "Os juros simples geram montante ligeiramente maior que os juros compostos",
          "Não é possível calcular juros compostos para prazo fracionário",
          "Os juros simples resultam em montante menor que o capital inicial",
        ],
        correctIndex: 2,
        explanation:
          "Para 0 < n < 1, a reta dos juros simples fica acima da curva exponencial dos juros compostos; os dois empatam em n = 1 e os compostos vencem para n > 1.",
      },
    ],
    flashcards: [
      {
        id: "mf-m2-f1",
        front: "Qual a Equação de Fisher para calcular taxa real de juros?",
        back: "(1 + i_aparente) = (1 + i_real) × (1 + inflação)  →  i_real = [(1 + i_ap) / (1 + inf)] − 1.",
      },
      {
        id: "mf-m2-f2",
        front: "Como transformar uma taxa nominal de 24% a.a. com capitalização mensal em taxa efetiva mensal?",
        back: "Divide-se por 12 (proporcional): 24% / 12 = 2% a.m. Já a efetiva anual será (1,02)^12 − 1 (maior que 24%).",
      },
      {
        id: "mf-m2-f3",
        front: "Quem rende mais em 0 < n < 1, em n = 1 e em n > 1 (mesma taxa positiva)?",
        back: "0 < n < 1: Simples > Compostos. n = 1: Iguais. n > 1: Compostos > Simples.",
      },
      {
        id: "mf-m2-f4",
        front: "Fórmula de equivalência de taxas compostas entre mês e ano?",
        back: "(1 + i_anual) = (1 + i_mensal)^12.",
      },
    ],
  },
  {
    id: "mf-mod-3",
    trackId: "bancario-comercial",
    subjectId: "matematica-financeira",
    title: "Sistemas SAC, Price e Fluxo de Caixa (VPL/TIR)",
    order: 3,
    source: "curated",
    theoryCards: [
      {
        id: "mf-m3-t1",
        title: "SAC (Sistema de Amortização Constante)",
        body: "A amortização é fixa em todas as parcelas: A = PV ÷ n. Como o saldo devedor cai linearmente (SD_k = PV − k × A), os juros e as prestações são DECRESCENTES em progressão aritmética (queda mensal igual a A × i).",
        examTrap: "No SAC, a queda de uma parcela para a seguinte é sempre constante e igual a (Amortização × taxa)!",
      },
      {
        id: "mf-m3-t2",
        title: "Tabela Price (Sistema Francês) vs SAC",
        body: "Na Tabela Price, as prestações (PMT) são CONSTANTES, os juros são decrescentes e as amortizações são CRESCENTES (em PG de razão 1 + i). Comparando ambos sob mesma taxa e prazo: o SAC começa com parcela maior, mas paga MENOS juros totais no contrato.",
        examTrap: "No Price, a amortização NÃO é constante — o que é constante é a PRESTAÇÃO (PMT = Amortização + Juros).",
      },
      {
        id: "mf-m3-t3",
        title: "VPL e TIR na análise de projetos",
        body: "VPL (Valor Presente Líquido) traz todos os fluxos futuros à data zero usando a TMA e subtrai o investimento inicial. Projeto viável: VPL > 0 (equivale a TIR > TMA). Quando VPL = 0, a TIR é exatamente igual à TMA.",
        examTrap: "Quanto MAIOR a TMA (taxa de desconto), MENOR será o VPL de um projeto convencional.",
      },
    ],
    questions: [
      {
        id: "mf-m3-q1",
        statement:
          "Um financiamento de R$ 60.000,00 foi contratado pelo sistema SAC em 12 parcelas mensais com juros de 1% ao mês. Quais são os valores da 1ª e da 2ª prestações, respectivamente?",
        options: [
          "R$ 5.600,00 e R$ 5.600,00",
          "R$ 5.600,00 e R$ 5.550,00",
          "R$ 5.500,00 e R$ 5.450,00",
          "R$ 5.000,00 e R$ 4.950,00",
          "R$ 5.600,00 e R$ 5.500,00",
        ],
        correctIndex: 1,
        explanation:
          "A = 60.000 / 12 = R$ 5.000. 1º juros = 1% de 60.000 = R$ 600 → P1 = R$ 5.600. Saldo cai para 55.000 → 2º juros = R$ 550 → P2 = R$ 5.550 (queda fixa de A×i = R$ 50).",
      },
      {
        id: "mf-m3-q2",
        statement:
          "Um cliente financiou R$ 120.000,00 pelo sistema SAC em 24 prestações mensais. Imediatamente após o pagamento da 10ª parcela, qual será o saldo devedor restante?",
        options: [
          "R$ 50.000,00",
          "R$ 60.000,00",
          "R$ 70.000,00",
          "R$ 75.000,00",
          "R$ 80.000,00",
        ],
        correctIndex: 2,
        explanation:
          "Amortização mensal A = 120.000 / 24 = R$ 5.000. Após 10 parcelas pagas, amortizou-se 10 × 5.000 = R$ 50.000; saldo devedor = 120.000 − 50.000 = R$ 70.000,00.",
      },
      {
        id: "mf-m3-q3",
        statement:
          "No Sistema Francês de Amortização (Tabela Price), ao longo do pagamento regular das prestações sem correção monetária:",
        options: [
          "As prestações são decrescentes e as amortizações são constantes",
          "As prestações são constantes, os juros são decrescentes e as amortizações são crescentes",
          "As prestações são constantes e as amortizações também são constantes",
          "Os juros aumentam mês a mês até a última parcela",
          "O total de juros pagos é sempre menor do que no SAC para o mesmo prazo e taxa",
        ],
        correctIndex: 1,
        explanation:
          "Na Price, PMT é fixa; como o saldo devedor diminui a cada mês, os juros caem e, por diferença (A = PMT − J), a parcela de amortização cresce em PG.",
      },
      {
        id: "mf-m3-q4",
        statement:
          "Comparando dois financiamentos idênticos em valor, prazo e taxa — um no SAC e outro na Tabela Price — é CORRETO afirmar que:",
        options: [
          "A primeira prestação na Tabela Price é maior que no SAC",
          "O total de juros pagos ao final do contrato é menor no SAC",
          "Ambos pagam exatamente o mesmo total de juros ao final",
          "No SAC, o saldo devedor diminui mais devagar nos primeiros meses",
          "Na Price, a última prestação é muito menor que a primeira",
        ],
        correctIndex: 1,
        explanation:
          "No SAC amortiza-se mais rápido logo no início; como o saldo devedor cai mais cedo, o somatório total de juros pagos é menor do que na Price.",
      },
      {
        id: "mf-m3-q5",
        statement:
          "Um projeto exige investimento inicial de R$ 1.000,00 na data zero e gera uma única entrada de R$ 1.210,00 ao final de 2 anos. Considerando uma Taxa Mínima de Atratividade (TMA) de 10% ao ano, o VPL e a TIR desse projeto são, respectivamente:",
        options: [
          "VPL = R$ 210,00 e TIR = 21% a.a.",
          "VPL = R$ 0,00 e TIR = 10% a.a.",
          "VPL = R$ 100,00 e TIR = 15% a.a.",
          "VPL = −R$ 100,00 e TIR = 8% a.a.",
          "VPL = R$ 10,00 e TIR = 10,5% a.a.",
        ],
        correctIndex: 1,
        explanation:
          "VP da entrada = 1.210 / (1,10)² = 1.210 / 1,21 = R$ 1.000. Logo VPL = 1.000 − 1.000 = R$ 0,00, o que confirma que TIR = TMA = 10% a.a.",
      },
    ],
    flashcards: [
      {
        id: "mf-m3-f1",
        front: "No SAC, de quanto cai cada prestação em relação à anterior?",
        back: "Cai de um valor fixo igual a (Amortização × taxa de juros) — forma uma PA decrescente.",
      },
      {
        id: "mf-m3-f2",
        front: "Na Tabela Price, como se comportam Prestação, Juros e Amortização?",
        back: "Prestação = constante; Juros = decrescentes; Amortização = crescente em PG de razão (1 + i).",
      },
      {
        id: "mf-m3-f3",
        front: "Entre SAC e Price (mesmo PV, prazo e taxa), qual paga menos juros totais?",
        back: "O SAC, porque reduz o saldo devedor mais rapidamente nos primeiros períodos.",
      },
      {
        id: "mf-m3-f4",
        front: "Qual a relação entre VPL e TIR quando um projeto é economicamente viável?",
        back: "VPL > 0 equivale a TIR > TMA. Quando VPL = 0, a TIR é igual à TMA.",
      },
    ],
  },
];
