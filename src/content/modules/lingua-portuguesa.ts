import type { Module } from "@/domain/types";

export const LINGUA_PORTUGUESA_MODULES: Module[] = [
  {
    id: "pt-mod-1",
    trackId: "bancario-comercial",
    subjectId: "lingua-portuguesa",
    title: "Conectivos, Coesão e Inferência Cesgranrio",
    order: 1,
    source: "curated",
    theoryCards: [
      {
        id: "pt-m1-t1",
        title: "Conectivos queridinhos da Cesgranrio",
        body: "Concessão (ideia contrária sem impedir): embora, conquanto, posto que, malgrado, ainda que. Causa/explicação: porquanto, visto que, na medida em que. Proporção: à medida que, à proporção que.",
        examTrap: "'Conquanto' e 'posto que' são CONCESSIVOS (= embora), enquanto 'porquanto' é CAUSAL/EXPLICATIVO (= porque). A banca adora trocar esses três!",
      },
      {
        id: "pt-m1-t2",
        title: "Coesão referencial: anáfora vs catáfora",
        body: "Anáfora retoma algo já citado antes no texto ('O banco lançou um app; ESSE recurso agilizou...'). Catáfora antecipa algo que ainda será dito ('Só quero ISTO: disciplina diária').",
        examTrap: "Na retomada de dois termos anteriores, 'ESTE' retoma o mais próximo (último citado) e 'AQUELE' retoma o mais distante (primeiro citado).",
      },
      {
        id: "pt-m1-t3",
        title: "Interpretação: inferência válida vs extrapolação",
        body: "Inferir é concluir algo sustentado por pistas concretas do texto. Extrapolar é adicionar juízo externo, absolutos ('sempre', 'nunca', 'exclusivamente') ou causas que o autor não afirmou.",
        examTrap: "Alternativas com 'apenas', 'unicamente' ou 'sempre' frequentemente distorcem um texto que usou 'frequentemente' ou 'tende a'.",
      },
    ],
    questions: [
      {
        id: "pt-m1-q1",
        statement:
          "Na frase 'Conquanto os juros tenham recuado, a inadimplência ainda preocupa o setor', a conjunção destacada pode ser substituída, sem alteração de sentido, por:",
        options: [
          "Porquanto",
          "Portanto",
          "Embora",
          "À medida que",
          "Logo que",
        ],
        correctIndex: 2,
        explanation:
          "'Conquanto' expressa concessão e equivale exatamente a 'embora' ou 'ainda que'. 'Porquanto' indica causa/explicação.",
      },
      {
        id: "pt-m1-q2",
        statement:
          "Assinale a frase em que a expressão conectiva estabelece relação de PROPORCIONALIDADE, segundo a norma padrão:",
        options: [
          "O banco ampliou o crédito, na medida em que a inflação caiu.",
          "À medida que o cliente organiza suas finanças, reduz o risco de endividamento.",
          "Posto que o prazo fosse curto, entregou o relatório completo.",
          "Porquanto não houve consenso, a reunião foi adiada.",
          "Estudou todos os dias, portanto atingiu a pontuação necessária.",
        ],
        correctIndex: 1,
        explanation:
          "'À medida que' expressa proporção. 'Na medida em que' equivale a 'visto que / porque' (relação causal).",
      },
      {
        id: "pt-m1-q3",
        statement:
          "Em 'O Banco Central e a CVM atuam como supervisores: esta fiscaliza o mercado de capitais; aquele, o sistema bancário', os pronomes 'esta' e 'aquele' referem-se, respectivamente, a:",
        options: [
          "Banco Central e CVM",
          "CVM e Banco Central",
          "Supervisores e mercado de capitais",
          "Sistema bancário e CVM",
          "Mercado de capitais e Banco Central",
        ],
        correctIndex: 1,
        explanation:
          "Na coesão anafórica com dois antecedentes, 'esta' retoma o elemento mais próximo (CVM) e 'aquele' retoma o mais distante (Banco Central).",
      },
      {
        id: "pt-m1-q4",
        statement:
          "Em 'A digitalização reduziu filas nas agências; contudo, o atendimento humano continua decisivo em operações complexas', o conectivo 'contudo' introduz ideia de:",
        options: [
          "Conclusão",
          "Finalidade",
          "Adversidade (oposição)",
          "Condição",
          "Conformidade",
        ],
        correctIndex: 2,
        explanation:
          "'Contudo' é conjunção coordenativa adversativa (equivalente a 'mas', 'porém', 'todavia', 'entretanto').",
      },
      {
        id: "pt-m1-q5",
        statement:
          "Leia o trecho: 'O crescimento das fintechs tende a estimular maior eficiência nos bancos tradicionais'. Qual afirmação representa uma paráfrase fiel sem extrapolação?",
        options: [
          "Os bancos tradicionais deixarão de existir por causa das fintechs.",
          "A expansão das fintechs contribui para impulsionar ganhos de eficiência nos bancos tradicionais.",
          "Apenas as fintechs conseguem operar com eficiência no Brasil.",
          "Os bancos tradicionais já superaram todas as fintechs em tecnologia.",
          "O cliente bancário rejeita integralmente agências físicas.",
        ],
        correctIndex: 1,
        explanation:
          "As demais opções inserem absolutos ou previsões extremas não sustentadas pelo trecho ('tende a estimular').",
      },
    ],
    flashcards: [
      {
        id: "pt-m1-f1",
        front: "Diferença entre 'conquanto' e 'porquanto'?",
        back: "Conquanto = embora (concessão). Porquanto = porque / visto que (causa/explicação).",
      },
      {
        id: "pt-m1-f2",
        front: "Diferença entre 'à medida que' e 'na medida em que'?",
        back: "'À medida que' = proporção. 'Na medida em que' = causa ('tendo em vista que').",
      },
      {
        id: "pt-m1-f3",
        front: "Qual o valor semântico de 'posto que' na norma culta?",
        back: "Concessivo (equivalente a 'embora', 'ainda que').",
      },
      {
        id: "pt-m1-f4",
        front: "Ao retomar dois termos, qual pronome retoma o último e qual retoma o primeiro?",
        back: "Este/esta retoma o mais próximo (último citado); aquele/aquela retoma o mais distante (primeiro citado).",
      },
    ],
  },
  {
    id: "pt-mod-2",
    trackId: "bancario-comercial",
    subjectId: "lingua-portuguesa",
    title: "Crase, Regência e Colocação Pronominal",
    order: 2,
    source: "curated",
    theoryCards: [
      {
        id: "pt-m2-t1",
        title: "Crase: proibições clássicas e 3 casos facultativos",
        body: "NUNCA ocorre crase antes de verbo, palavra masculina, artigo indefinido ('uma') e pronomes pessoais/indefinidos em geral. É FACULTATIVA em 3 casos: antes de pronome possessivo feminino singular ('à/a sua'), nome próprio feminino ('à/a Maria') e depois da preposição 'até' ('até à/a agência').",
        examTrap: "'A' no singular antes de palavra feminina no PLURAL ('refiro-me a regras') NÃO leva crase — se fosse craseado, seria 'às regras'.",
      },
      {
        id: "pt-m2-t2",
        title: "Regência verbal cobrada pela banca",
        body: "Assistir (ver/presenciar) exige 'a' (assistiu AO debate). Visar (objetivar) exige 'a' (visa AO lucro). Implicar (acarretar) NÃO usa 'em' (implica custos). Preferir exige 'a' e nunca 'do que' (prefiro investir a gastar).",
        examTrap: "'Implicar em multa' e 'prefiro mais X do que Y' são erros clássicos que a Cesgranrio usa como distratores.",
      },
      {
        id: "pt-m2-t3",
        title: "Colocação pronominal (Próclise obrigatória)",
        body: "Atraem o pronome para ANTES do verbo (próclise): palavras negativas (não, nunca), pronomes relativos (que, onde), conjunções subordinativas (embora, quando, se) e advérbios sem vírgula (sempre, já). Na norma culta, não se inicia frase com pronome oblíquo átono.",
        examTrap: "Vírgula após advérbio corta a atração: 'Hoje, aplica-se a regra' (ênclise) vs 'Hoje se aplica a regra' (próclise).",
      },
    ],
    questions: [
      {
        id: "pt-m2-q1",
        statement:
          "Assinale a alternativa em que o acento indicativo de crase está empregado CORRETAMENTE segundo a norma-padrão:",
        options: [
          "O gerente começou à explicar o contrato ao cliente.",
          "A medida aplica-se à todas as contas correntes.",
          "O cliente solicitou atendimento à distância e retornou à agência às 14h.",
          "O parecer referiu-se à prazos superiores a trinta dias.",
          "A carta foi entregue à uma funcionária da tesouraria.",
        ],
        correctIndex: 2,
        explanation:
          "Antes de 'agência' (feminino com artigo) e hora exata ('às 14h') há crase; não ocorre antes de verbo ('explicar'), 'todas', plural sem 's' ou 'uma'.",
      },
      {
        id: "pt-m2-q2",
        statement:
          "Quanto à regência verbal na norma-padrão, assinale a frase inteiramente CORRETA:",
        options: [
          "O atraso no pagamento implica em cobrança de juros moratórios.",
          "A nova política de atendimento visa o fortalecimento da confiança.",
          "Os analistas assistiram ao treinamento sobre prevenção a fraudes.",
          "O investidor prefere mais títulos públicos do que ações voláteis.",
          "O correntista não lembrou do vencimento da fatura.",
        ],
        correctIndex: 2,
        explanation:
          "'Assistir' no sentido de presenciar é VTI com preposição 'a' ('assistiram ao treinamento'). 'Implicar' (= acarretar) é VTD; 'preferir' rejeita 'mais' e 'do que'; 'lembrar-se' exige preposição quando pronominal.",
      },
      {
        id: "pt-m2-q3",
        statement:
          "Em qual alternativa o emprego da crase é FACULTATIVO?",
        options: [
          "O relatório foi enviado à diretoria executiva.",
          "O cliente recorreu à sua gerente para renegociar a dívida.",
          "A agência funciona das 10h às 16h.",
          "O banco aderiu à campanha de educação financeira.",
          "A taxa é proporcional à variação do índice.",
        ],
        correctIndex: 1,
        explanation:
          "Antes de pronome possessivo feminino singular ('sua gerente'), o artigo é opcional, tornando a crase facultativa ('a sua' ou 'à sua').",
      },
      {
        id: "pt-m2-q4",
        statement:
          "Assinale a frase cuja colocação pronominal obedece integralmente à norma-padrão:",
        options: [
          "Me informaram ontem sobre a atualização do aplicativo.",
          "Não informou-se ao cliente o custo efetivo total.",
          "O cliente que se cadastrou no app recebeu o comprovante na hora.",
          "Embora trate-se de operação simples, exige conferência.",
          "Nunca viu-se crescimento tão acelerado nos meios digitais.",
        ],
        correctIndex: 2,
        explanation:
          "O pronome relativo 'que' atrai a próclise ('que se cadastrou'). Nas demais, há início com pronome átono ou ênclise proibida após 'não', 'embora' e 'nunca'.",
      },
      {
        id: "pt-m2-q5",
        statement:
          "Em 'Entregaram o comprovante ao titular', substituindo o objeto direto ('o comprovante') por pronome oblíquo átono, obtém-se corretamente:",
        options: [
          "Entregaram-lhe ao titular.",
          "Entregaram-no ao titular.",
          "Entregaram-lo ao titular.",
          "Entregaram-o ao titular.",
          "Lhe entregaram ao titular.",
        ],
        correctIndex: 1,
        explanation:
          "Verbos terminados em som nasal (-m, -ão, -õe) assumem a forma pronominal '-no / -na' na ênclise: 'Entregaram-no'.",
      },
    ],
    flashcards: [
      {
        id: "pt-m2-f1",
        front: "Quais são os 3 casos clássicos de crase FACULTATIVA?",
        back: "1) Antes de pronome possessivo feminino singular (à/a sua); 2) Antes de nome próprio feminino (à/a Ana); 3) Depois da preposição 'até' (até à/a porta).",
      },
      {
        id: "pt-m2-f2",
        front: "Regência correta de 'implicar' no sentido de acarretar?",
        back: "Verbo transitivo direto (SEM preposição 'em'): 'O atraso implica multa'.",
      },
      {
        id: "pt-m2-f3",
        front: "Regência correta de 'preferir' na norma culta?",
        back: "Prefere-se uma coisa A outra (sem 'mais', sem 'do que'): 'Prefiro revisar a adiar'.",
      },
      {
        id: "pt-m2-f4",
        front: "Como fica o pronome 'o/a' em ênclise após verbo terminado em -r/-s/-z vs som nasal (-m)?",
        back: "Após -r/-s/-z: cai a consoante e vira -lo/-la (fazê-lo). Após som nasal (-m/-ão/-õe): vira -no/-na (entregaram-no).",
      },
    ],
  },
  {
    id: "pt-mod-3",
    trackId: "bancario-comercial",
    subjectId: "lingua-portuguesa",
    title: "Concordância, Pontuação e Reescrita",
    order: 3,
    source: "curated",
    theoryCards: [
      {
        id: "pt-m3-t1",
        title: "Verbos impessoais: Haver e Fazer",
        body: "'Haver' no sentido de existir/ocorrer e 'Fazer' indicando tempo decorrido são impessoais: ficam sempre na 3ª pessoa do singular e transmitem essa regra ao verbo auxiliar ('Deve haver soluções', 'Vai fazer três anos'). Já 'Existir' concorda normalmente ('Existem soluções').",
        examTrap: "'Devem haver metas' está ERRADO! O correto é 'Deve haver metas' (ou 'Devem existir metas').",
      },
      {
        id: "pt-m3-t2",
        title: "Voz passiva sintética ('-se') vs Sujeito indeterminado",
        body: "Com verbo transitivo direto + 'se' (partícula apassivadora), o verbo concorda com o sujeito paciente: 'Aprovam-se novos créditos' (= Novos créditos são aprovados). Com VTI + 'se' (índice de indeterminação), o verbo fica no singular: 'Precisa-se de analistas'.",
        examTrap: "Se houver preposição após o verbo ('trata-se de...', 'precisa-se de...'), o verbo fica obrigatoriamente no SINGULAR.",
      },
      {
        id: "pt-m3-t3",
        title: "Vírgula proibida e orações adjetivas",
        body: "Nunca se separa sujeito de verbo nem verbo de complemento com uma única vírgula. Oração adjetiva EXPLICATIVA vem entre vírgulas (refere-se ao todo); RESTRITIVA vem sem vírgulas (restringe apenas uma parte).",
        examTrap: "Retirar vírgulas de uma oração adjetiva altera o SENTIDO da frase, não apenas o estilo — questão clássica da Cesgranrio.",
      },
    ],
    questions: [
      {
        id: "pt-m3-q1",
        statement:
          "Assinale a alternativa que respeita integralmente as regras de concordância verbal da norma-padrão:",
        options: [
          "Devem haver novas oportunidades de crédito rural neste semestre.",
          "Fazem cinco anos que a agência passou por modernização.",
          "Houveram muitas dúvidas durante o treinamento sobre LGPD.",
          "Deve haver critérios claros para a concessão de financiamentos.",
          "Precisam-se de novos especialistas em atendimento digital.",
        ],
        correctIndex: 3,
        explanation:
          "'Haver' no sentido de existir é impessoal e transmite a impessoalidade ao auxiliar ('Deve haver'). 'Fazer' (tempo) e 'Precisa-se de' (VTI + se) ficam no singular.",
      },
      {
        id: "pt-m3-q2",
        statement:
          "Em 'Analisam-se propostas de crédito diariamente', o verbo está no plural porque:",
        options: [
          "O sujeito é indeterminado pelo índice 'se'",
          "O verbo concorda com o sujeito paciente 'propostas de crédito' na voz passiva sintética",
          "O advérbio 'diariamente' exige concordância no plural",
          "Trata-se de verbo transitivo indireto com objeto preposicionado",
          "É concordância facultativa de sujeito oculto",
        ],
        correctIndex: 1,
        explanation:
          "'Analisar' é VTD; logo, 'se' é pronome apassivador e 'propostas de crédito' é o sujeito paciente ('Propostas de crédito são analisadas').",
      },
      {
        id: "pt-m3-q3",
        statement:
          "Compare: (1) 'Os correntistas, que quitaram o saldo, receberam isenção.' e (2) 'Os correntistas que quitaram o saldo receberam isenção.' A retirada das vírgulas na frase 2:",
        options: [
          "Mantém exatamente o mesmo sentido semântico",
          "Torna a frase gramaticalmente incorreta",
          "Passa a restringir a isenção apenas à parcela de correntistas que quitou o saldo",
          "Separa indevidamente o sujeito do predicado",
          "Transforma o pronome relativo em conjunção causal",
        ],
        correctIndex: 2,
        explanation:
          "Com vírgulas (explicativa), entende-se que TODOS os correntistas quitaram; sem vírgulas (restritiva), somente OS QUE quitaram receberam isenção.",
      },
      {
        id: "pt-m3-q4",
        statement:
          "Em qual alternativa a pontuação está integralmente CORRETA segundo a norma-padrão?",
        options: [
          "Os novos protocolos de segurança digital, reduziram drasticamente as fraudes.",
          "A diretoria informou, que o sistema passará por manutenção programada.",
          "No segundo trimestre, as operações via Pix cresceram acima do previsto.",
          "O cliente solicitou, o extrato consolidado e a segunda via do cartão.",
          "Todos os gerentes das agências regionais, participaram do encontro.",
        ],
        correctIndex: 2,
        explanation:
          "Adjunto adverbial deslocado no início da frase ('No segundo trimestre,') pode/deve ser isolado por vírgula. As demais separam sujeito do verbo ou verbo do objeto.",
      },
      {
        id: "pt-m3-q5",
        statement:
          "Sobre a concordância com expressões percentuais, assinale a frase CORRETA:",
        options: [
          "1% dos clientes optou por atendimento exclusivamente presencial.",
          "25% da carteira foi renegociados com desconto.",
          "Mais de um cliente reclamaram da mesma instabilidade.",
          "A maioria dos correntistas preferiram não alterar a senha.",
          "30% dos analistas aprovaram a mudança, mas 1% votaram contra.",
        ],
        correctIndex: 0,
        explanation:
          "Em '1% dos clientes optou', o verbo concorda legitimamente com o numeral '1%' (ou poderia ir ao plural concordando com 'clientes'). Em B há erro nominal ('renegociada'); em C 'mais de um' pede singular; em E '1%' sem substantivo plural próximo pede singular ('votou').",
      },
    ],
    flashcards: [
      {
        id: "pt-m3-f1",
        front: "'Devem haver' ou 'Deve haver' mudanças?",
        back: "'Deve haver mudanças' — 'haver' (= existir) é impessoal e mantém o verbo auxiliar no singular.",
      },
      {
        id: "pt-m3-f2",
        front: "'Alugam-se salas' vs 'Precisa-se de salas': por que um vai ao plural e o outro não?",
        back: "VTD + se (apassivadora) concorda com o sujeito ('Alugam-se salas'). VTI + se (indeterminação, com preposição) fica no singular ('Precisa-se de salas').",
      },
      {
        id: "pt-m3-f3",
        front: "Qual a diferença de sentido entre oração adjetiva com vírgulas e sem vírgulas?",
        back: "Com vírgulas = explicativa (generaliza para todo o conjunto). Sem vírgulas = restritiva (limita a uma parte do conjunto).",
      },
      {
        id: "pt-m3-f4",
        front: "Quando se pode separar sujeito e verbo com vírgula?",
        back: "Nunca com uma única vírgula; só quando houver um termo intercalado isolado por DUAS vírgulas.",
      },
    ],
  },
];
