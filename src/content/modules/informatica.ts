import type { Module } from "@/domain/types";

export const INFORMATICA_MODULES: Module[] = [
  {
    id: "inf-mod-1",
    trackId: "bancario-comercial",
    subjectId: "informatica",
    title: "Segurança da Informação, Malware e Criptografia",
    order: 1,
    source: "curated",
    theoryCards: [
      {
        id: "inf-m1-t1",
        title: "Tríade CID + Autenticidade e Não-repúdio",
        body: "Confidencialidade (acesso só a autorizados, ex.: criptografia), Integridade (dados não alterados indevidamente, ex.: hash), Disponibilidade (sistema acessível quando necessário, ex.: backup/redundância). Não-repúdio impede o autor de negar uma assinatura digital.",
        examTrap: "Hash garante INTEGRIDADE, não confidencialidade — uma função hash não cifra para esconder conteúdo, ela detecta alteração.",
      },
      {
        id: "inf-m1-t2",
        title: "Malwares que mais caem em bancos",
        body: "Phishing: engenharia social (e-mail/SMS falso) para roubar credenciais. Ransomware: sequestra/criptografa arquivos exigindo resgate. Trojan (Cavalo de Troia): finge ser programa legítimo para abrir acesso indevido. Worm: propaga-se automaticamente pela rede sem precisar de hospedeiro.",
        examTrap: "Vírus precisa de arquivo hospedeiro e ação do usuário; Worm propaga-se sozinho pela rede explorando vulnerabilidades.",
      },
      {
        id: "inf-m1-t3",
        title: "Criptografia Assimétrica e Assinatura Digital",
        body: "Usa par de chaves (pública e privada). Para SIGILO: cifra-se com a chave PÚBLICA do destinatário (só ele decifra com sua privada). Para ASSINATURA DIGITAL: assina-se com a chave PRIVADA do remetente e qualquer um valida com a chave PÚBLICA dele.",
        examTrap: "Trocar quem usa qual chave na assinatura digital é a pegadinha nº 1 da Cesgranrio: assinar = chave PRIVADA do remetente!",
      },
    ],
    questions: [
      {
        id: "inf-m1-q1",
        statement:
          "Um cliente recebe um SMS fingindo ser do banco com link para uma página clonada que solicita agência, conta e senha do cartão. Esse tipo de golpe baseado em engenharia social é conhecido como:",
        options: [
          "Ransomware",
          "Phishing (ou Smishing)",
          "Worm de rede",
          "Ataque DDoS volumétrico",
          "Keylogger de hardware",
        ],
        correctIndex: 1,
        explanation:
          "Phishing (e sua variante por SMS, Smishing) usa mensagens enganosas para induzir a vítima a revelar credenciais ou dados financeiros.",
      },
      {
        id: "inf-m1-q2",
        statement:
          "Um código malicioso infectou os computadores de uma empresa, criptografou planilhas e documentos internos e exibiu uma tela exigindo pagamento em criptomoedas para liberar a chave de restauração. Trata-se de:",
        options: [
          "Adware",
          "Spyware",
          "Ransomware",
          "Rootkit passivo",
          "Cookie persistente",
        ],
        correctIndex: 2,
        explanation:
          "Ransomware bloqueia ou criptografa os dados da vítima e exige pagamento de resgate ('ransom') para devolução do acesso.",
      },
      {
        id: "inf-m1-q3",
        statement:
          "Para garantir autenticidade, integridade e não-repúdio ao assinar digitalmente um contrato bancário usando criptografia assimétrica, o remetente deve gerar a assinatura utilizando:",
        options: [
          "A chave pública do destinatário",
          "A sua própria chave privada",
          "A chave privada do destinatário",
          "Uma senha simétrica pública compartilhada no e-mail",
          "Apenas o protocolo HTTP sem TLS",
        ],
        correctIndex: 1,
        explanation:
          "Na assinatura digital, o autor assina com SUA chave privada e o receptor verifica com a chave pública do autor.",
      },
      {
        id: "inf-m1-q4",
        statement:
          "Qual princípio da Segurança da Informação assegura que os dados de um extrato bancário não sejam alterados ou corrompidos de maneira não autorizada durante a transmissão ou armazenamento?",
        options: [
          "Disponibilidade",
          "Integridade",
          "Portabilidade",
          "Volatilidade",
          "Escalabilidade",
        ],
        correctIndex: 1,
        explanation:
          "Integridade garante que a informação permaneça íntegra, exata e livre de modificações não autorizadas.",
      },
      {
        id: "inf-m1-q5",
        statement:
          "Ao ativar a autenticação em dois fatores (2FA/MFA) combinando senha numérica e biometria facial no aplicativo do banco, o usuário combina respectivamente fatores baseados em:",
        options: [
          "Algo que você tem e algo que você possui",
          "Algo que você sabe e algo que você é",
          "Algo que você é e onde você está",
          "Dois fatores idênticos do tipo 'algo que você sabe'",
          "Apenas certificado físico e token SMS",
        ],
        correctIndex: 1,
        explanation:
          "Senha = algo que você sabe; Biometria = algo que você é; Token/celular = algo que você tem.",
      },
    ],
    flashcards: [
      {
        id: "inf-m1-f1",
        front: "Na assinatura digital, qual chave assina e qual chave verifica?",
        back: "Assina com a chave PRIVADA do remetente; verifica com a chave PÚBLICA do remetente.",
      },
      {
        id: "inf-m1-f2",
        front: "Para criptografar um documento sigiloso (assimétrica), qual chave cifra?",
        back: "A chave PÚBLICA do destinatário (somente a chave PRIVADA dele consegue decifrar).",
      },
      {
        id: "inf-m1-f3",
        front: "Diferença essencial entre Vírus e Worm?",
        back: "Vírus precisa de hospedeiro e execução pelo usuário; Worm se propaga sozinho pela rede.",
      },
      {
        id: "inf-m1-f4",
        front: "Quais são os 3 pilares da tríade CID?",
        back: "Confidencialidade, Integridade e Disponibilidade.",
      },
    ],
  },
  {
    id: "inf-mod-2",
    trackId: "bancario-comercial",
    subjectId: "informatica",
    title: "Excel e Calc: Fórmulas, Referências e Funções",
    order: 2,
    source: "curated",
    theoryCards: [
      {
        id: "inf-m2-t1",
        title: "Referências Relativas, Absolutas e Mistas ($)",
        body: "O cifrão ($) trava o que vem logo depois: A1 (relativa, muda ao arrastar), $A$1 (absoluta, não muda), $A1 (trava coluna A, linha varia) e A$1 (trava linha 1, coluna varia). Atalho no Excel para alternar: tecla F4.",
        examTrap: "Ao copiar =$A1+B$2 uma coluna para a direita e uma linha para baixo, o resultado vira =$A2+C$2 — só muda o que NÃO tem $!",
      },
      {
        id: "inf-m2-t2",
        title: "SE, SOMASE, CONT.SE e MÉDIA",
        body: "=SE(condição; se_verdadeiro; se_falso). =SOMASE(intervalo_critério; critério; intervalo_soma). A função MÉDIA ignora células vazias e textos, mas INCLUI células com valor 0 no divisor!",
        examTrap: "Em =MÉDIA(10; 20; 0; vazio), a soma é 30 dividida por 3 = 10 (não 15!), pois o zero conta no divisor.",
      },
      {
        id: "inf-m2-t3",
        title: "PROCV (VLOOKUP) e PGTO",
        body: "=PROCV(valor_procurado; matriz_tabela; núm_índice_coluna; FALSO). O quarto argumento FALSO (ou 0) exige correspondência EXATA; busca sempre na 1ª coluna à esquerda da matriz. PGTO(taxa; nper; vp) calcula a prestação fixa (Price).",
        examTrap: "O PROCV clássico NÃO pesquisa para a esquerda da primeira coluna da matriz informada (por isso existe PROCX / ÍNDICE+CORRESP).",
      },
    ],
    questions: [
      {
        id: "inf-m2-q1",
        statement:
          "No Microsoft Excel, a célula C1 contém a fórmula =$A1+B$2. Se essa fórmula for copiada e colada na célula D2 (uma coluna à direita e uma linha abaixo), qual fórmula aparecerá em D2?",
        options: [
          "=$A1+B$2",
          "=$B2+C$3",
          "=$A2+C$2",
          "=A$2+$C2",
          "=$A2+B$3",
        ],
        correctIndex: 2,
        explanation:
          "Em $A1, a coluna A está travada e a linha 1 vira 2 ($A2). Em B$2, a coluna B vira C e a linha 2 está travada (C$2).",
      },
      {
        id: "inf-m2-q2",
        statement:
          "Em uma planilha do Excel, as células A1, A2, A3 e A4 contêm, respectivamente: 10, 20, 0 e (célula vazia). Qual é o resultado retornado pela fórmula =MÉDIA(A1:A4)?",
        options: [
          "7,5",
          "10",
          "15",
          "30",
          "#DIV/0!",
        ],
        correctIndex: 1,
        explanation:
          "MÉDIA ignora células vazias (A4), mas inclui o zero (A3): (10 + 20 + 0) / 3 = 10.",
      },
      {
        id: "inf-m2-q3",
        statement:
          "Na função =PROCV(E2; A2:C50; 3; FALSO), o argumento FALSO indica ao Excel que a busca deve:",
        options: [
          "Retornar apenas valores negativos da terceira coluna",
          "Exigir correspondência exata do valor procurado na coluna A",
          "Pesquisar da direita para a esquerda começando pela coluna C",
          "Ordenar automaticamente a tabela em ordem alfabética",
          "Ignorar completamente a primeira coluna da matriz",
        ],
        correctIndex: 1,
        explanation:
          "O 4º parâmetro FALSO (ou 0) no PROCV instrui busca por correspondência exata na primeira coluna do intervalo informado.",
      },
      {
        id: "inf-m2-q4",
        statement:
          "Considere =SE(B2>=1000; B2*0,9; B2). Se a célula B2 contém o número 1200, o valor exibido pela fórmula será:",
        options: [
          "1200",
          "1080",
          "1100",
          "900",
          "108",
        ],
        correctIndex: 1,
        explanation:
          "Como 1200 >= 1000 é verdadeiro, aplica-se o segundo argumento: 1200 × 0,9 = 1080.",
      },
      {
        id: "inf-m2-q5",
        statement:
          "Qual função financeira do Excel/Calc é usada para calcular o valor da prestação periódica constante de um empréstimo com taxa de juros fixa (Tabela Price)?",
        options: [
          "CONT.SES",
          "PGTO",
          "ARRED",
          "MOD",
          "CONCAT",
        ],
        correctIndex: 1,
        explanation:
          "A função PGTO(taxa; nper; vp) calcula a prestação fixa periódica em empréstimos de pagamentos constantes.",
      },
    ],
    flashcards: [
      {
        id: "inf-m2-f1",
        front: "O que significa cada cifrão em $A1 vs A$1 vs $A$1 no Excel?",
        back: "$A1 trava coluna A; A$1 trava linha 1; $A$1 trava coluna e linha (referência absoluta).",
      },
      {
        id: "inf-m2-f2",
        front: "Na função =MÉDIA(), células vazias e zeros são tratados do mesmo jeito?",
        back: "Não! Célula vazia é ignorada; célula com 0 ENTRA na contagem do divisor.",
      },
      {
        id: "inf-m2-f3",
        front: "No PROCV, o que muda entre usar VERDADEIRO e FALSO no 4º parâmetro?",
        back: "FALSO (0) = correspondência exata (mais seguro). VERDADEIRO (1) = aproximada (exige 1ª coluna ordenada).",
      },
      {
        id: "inf-m2-f4",
        front: "Qual tecla no Excel alterna rapidamente entre referência relativa, absoluta e mista?",
        back: "Tecla F4.",
      },
    ],
  },
  {
    id: "inf-mod-3",
    trackId: "bancario-comercial",
    subjectId: "informatica",
    title: "Redes, Navegadores, Nuvem e Backup",
    order: 3,
    source: "curated",
    theoryCards: [
      {
        id: "inf-m3-t1",
        title: "HTTPS, DNS e VPN",
        body: "HTTPS adiciona criptografia TLS/SSL sobre HTTP (porta padrão 443). DNS traduz nomes legíveis (bb.com.br) em endereços IP. VPN cria um túnel criptografado sobre uma rede pública (como Wi-Fi aberto) para acessar a rede corporativa com segurança.",
        examTrap: "O cadeado HTTPS garante comunicação cifrada com o servidor — mas NÃO garante por si só que o site não seja um golpe de phishing com domínio parecido!",
      },
      {
        id: "inf-m3-t2",
        title: "Modelos de Nuvem: IaaS, PaaS e SaaS",
        body: "IaaS (Infraestrutura: servidores virtuais, rede, disco). PaaS (Plataforma: ambiente gerenciado para desenvolvedores subirem apps sem gerir SO). SaaS (Software pronto para o usuário final no navegador, ex.: webmail, CRM, Office 365).",
        examTrap: "No SaaS, o usuário apenas utiliza o aplicativo pronto — não administra servidor, sistema operacional nem runtime.",
      },
      {
        id: "inf-m3-t3",
        title: "Navegação Anônima e Tipos de Backup",
        body: "A janela anônima não salva histórico nem cookies no computador ao fechar, mas NÃO torna o usuário invisível ao provedor de internet, rede da empresa ou sites visitados. Backup Incremental copia só o que mudou desde o último backup (qualquer tipo); Diferencial copia tudo que mudou desde o último Completo.",
        examTrap: "Backup Incremental é mais rápido para gravar, mas na restauração exige o Completo + TODOS os incrementais na ordem.",
      },
    ],
    questions: [
      {
        id: "inf-m3-q1",
        statement:
          "Qual protocolo ou serviço de rede é responsável por traduzir um nome de domínio digitado no navegador (como 'www.caixa.gov.br') para o endereço IP correspondente?",
        options: [
          "SMTP",
          "DNS",
          "FTP",
          "IMAP",
          "POP3",
        ],
        correctIndex: 1,
        explanation:
          "DNS (Domain Name System) realiza a resolução de nomes de domínio em endereços IP.",
      },
      {
        id: "inf-m3-q2",
        statement:
          "Sobre o modo de navegação anônima/privativa nos navegadores modernos (Chrome, Edge, Firefox), é CORRETO afirmar que:",
        options: [
          "Oculta completamente o endereço IP do usuário perante o provedor de internet",
          "Impede que o computador seja infectado por arquivos maliciosos baixados",
          "Evita o armazenamento local de histórico e cookies após o fechamento da janela, mas não oculta o tráfego da rede corporativa ou do provedor",
          "Substitui integralmente o uso de VPN em redes Wi-Fi públicas",
          "Apaga automaticamente os arquivos salvos na pasta Downloads ao encerrar a sessão",
        ],
        correctIndex: 2,
        explanation:
          "O modo anônimo atua apenas no armazenamento local do navegador (histórico/cookies/cache da sessão), sem anonimizar o tráfego na rede nem apagar downloads.",
      },
      {
        id: "inf-m3-q3",
        statement:
          "Um banco contrata uma suíte corporativa de e-mail e planilhas acessada diretamente pelo navegador, sem precisar administrar servidores, sistema operacional ou atualizações do aplicativo. Esse modelo de computação em nuvem é classificado como:",
        options: [
          "IaaS",
          "PaaS",
          "SaaS",
          "On-premises local",
          "Bare-metal dedicado",
        ],
        correctIndex: 2,
        explanation:
          "Software as a Service (SaaS) entrega a aplicação pronta ao usuário final via web, com infraestrutura e plataforma gerenciadas pelo provedor.",
      },
      {
        id: "inf-m3-q4",
        statement:
          "Para permitir que um bancário em trabalho remoto acesse os sistemas internos do banco por meio de um túnel criptografado trafegando sobre a internet pública, utiliza-se:",
        options: [
          "VPN (Virtual Private Network)",
          "HTTP na porta 80",
          "DNS público sem autenticação",
          "Cookie de terceiros",
          "Telnet em texto claro",
        ],
        correctIndex: 0,
        explanation:
          "A VPN cria um canal criptografado fim a fim sobre redes públicas para acesso seguro à intranet corporativa.",
      },
      {
        id: "inf-m3-q5",
        statement:
          "Na rotina de cópias de segurança, o backup que copia todos os arquivos criados ou modificados desde o ÚLTIMO BACKUP COMPLETO (sempre acumulando mudanças em relação ao completo) chama-se:",
        options: [
          "Backup incremental",
          "Backup diferencial",
          "Espelhamento volátil",
          "Cache de navegador",
          "Fragmentação de disco",
        ],
        correctIndex: 1,
        explanation:
          "Diferencial = tudo que mudou desde o último Completo (restaura com Completo + último Diferencial). Incremental = tudo que mudou desde o último backup (completo ou incremental).",
      },
    ],
    flashcards: [
      {
        id: "inf-m3-f1",
        front: "Qual a porta padrão do HTTPS e qual camada oferece criptografia?",
        back: "Porta 443, com criptografia via TLS (sucessor do SSL).",
      },
      {
        id: "inf-m3-f2",
        front: "Resumo de 1 linha: IaaS, PaaS e SaaS?",
        back: "IaaS = infraestrutura (VMs/rede); PaaS = plataforma para rodar seu código; SaaS = software pronto para o usuário final.",
      },
      {
        id: "inf-m3-f3",
        front: "O modo anônimo do navegador esconde sua atividade do provedor ou da empresa?",
        back: "Não! Ele apenas evita gravar histórico, cookies e dados de formulário localmente após fechar a janela.",
      },
      {
        id: "inf-m3-f4",
        front: "Diferença entre Backup Incremental e Diferencial na restauração?",
        back: "Incremental precisa do Completo + TODOS os incrementais em ordem. Diferencial precisa só do Completo + o ÚLTIMO diferencial.",
      },
    ],
  },
];
