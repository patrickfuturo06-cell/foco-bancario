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
    videoLessons: [
      {
        id: "inf-mod-1-v1",
        title: "Segurança da Informação: malwares e códigos maliciosos",
        channel: "Professor Sylvio Rodrigues - Informática Concursos",
        youtubeId: "lg56iIs-OEc",
        durationMinutes: 10,
        focusNote: "Diferencie vírus, worm, trojan, ransomware e phishing para não cair nas trocas da banca."
      }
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
    videoLessons: [
      {
        id: "inf-mod-2-v1",
        title: "Referências relativas e absolutas no Excel",
        channel: "Dicionário de Informática",
        youtubeId: "f97-22y8LYY",
        durationMinutes: 10,
        focusNote: "Domine o efeito do cifrão ($) ao copiar fórmulas entre linhas e colunas."
      },
      {
        id: "inf-mod-2-v2",
        title: "Como resolver a função PROCV no Excel",
        channel: "Léo Matos",
        youtubeId: "YgJwWvHVKRI",
        durationMinutes: 19,
        focusNote: "Atenção à ordem dos 4 argumentos do PROCV e à obrigatoriedade do FALSO para busca exata."
      }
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
    videoLessons: [
      {
        id: "inf-mod-3-v1",
        title: "Computação em nuvem: IaaS, PaaS e SaaS",
        channel: "Dicionário de Informática",
        youtubeId: "5czsMlRc7Wk",
        durationMinutes: 10,
        focusNote: "Identifique rapidamente o nível de responsabilidade do cliente em IaaS, PaaS e SaaS."
      },
      {
        id: "inf-mod-3-v2",
        title: "Tipos de Backup: completo, incremental e diferencial",
        channel: "Dicionário de Informática",
        youtubeId: "56BTovJ9UgQ",
        durationMinutes: 9,
        focusNote: "Compare velocidade de gravação versus quantidade de mídias necessárias na restauração."
      }
    ],
  },
  {
    id: "inf-mod-4",
    trackId: "bancario-comercial",
    subjectId: "informatica",
    title: "Correio Eletrônico (SMTP/IMAP/POP3) e Colaboração",
    order: 4,
    source: "curated",
    theoryCards: [
      {
        id: "inf-m4-t1",
        title: "Protocolos de E-mail: SMTP, IMAP e POP3",
        body: "SMTP (Simple Mail Transfer Protocol) é usado para ENVIAR mensagens (do cliente para o servidor e entre servidores). Para RECEBER/LER: o IMAP sincroniza pastas e mantém os e-mails no servidor (ideal para celular + PC); o POP3 baixa as mensagens para o computador local e, por padrão, pode removê-las do servidor.",
        examTrap: "A Cesgranrio cobra muito: SMTP envia ('Sua Mensagem Tá Partindo'); IMAP mantém sincronizado no servidor; POP3 baixa para o dispositivo!"
      },
      {
        id: "inf-m4-t2",
        title: "Campos Para, CC e CCO (BCC)",
        body: "Os endereços em 'Para' e 'CC' (Com Cópia) ficam visíveis para todos os que recebem a mensagem. Já quem vai em 'CCO' (Com Cópia Oculta / BCC) NÃO tem seu endereço revelado aos demais destinatários, embora consiga ver quem está em 'Para' e 'CC'.",
        examTrap: "Um destinatário colocado em CCO enxerga os endereços de 'Para' e 'CC', mas NÃO enxerga outros destinatários que também estejam em CCO!"
      },
      {
        id: "inf-m4-t3",
        title: "Webmail, Clientes Locais e Colaboração em Nuvem",
        body: "Webmail acessa a caixa pelo navegador (protocolos HTTPS na interface + IMAP/SMTP no servidor), dispensando instalação local. Clientes locais (Outlook, Thunderbird) armazenam cópias offline via IMAP/POP3. Suítes em nuvem (Teams, Meet, Docs/365) oferecem coedição simultânea e histórico de versões.",
        examTrap: "Responder a todos ('Reply All') envia a resposta para o remetente e todos em Para/CC — nunca inclui quem recebeu originalmente em CCO."
      }
    ],
    questions: [
      {
        id: "inf-m4-q1",
        statement: "Um bancário utiliza sua conta de e-mail corporativo no computador da agência e no celular, precisando que todas as pastas, mensagens lidas e envios permaneçam sincronizados em tempo real entre os dois aparelhos. O protocolo de recebimento mais indicado é:",
        options: [
          "SMTP",
          "POP3",
          "IMAP",
          "FTP",
          "SNMP"
        ],
        correctIndex: 2,
        explanation: "O IMAP mantém as mensagens e o estado das pastas sincronizados diretamente no servidor, permitindo acesso consistente em múltiplos dispositivos."
      },
      {
        id: "inf-m4-q2",
        statement: "No envio de mensagens de correio eletrônico, qual protocolo é padronizado especificamente para a transmissão (envio) de e-mails do cliente ao servidor de saída e entre servidores?",
        options: [
          "POP3",
          "IMAP",
          "SMTP",
          "DHCP",
          "ICMP"
        ],
        correctIndex: 2,
        explanation: "SMTP (Simple Mail Transfer Protocol) é o protocolo responsável pelo envio/encaminhamento de mensagens de correio eletrônico."
      },
      {
        id: "inf-m4-q3",
        statement: "Um gerente envia um comunicado colocando Ana em 'Para', Bruno em 'CC' e Carla e Daniel em 'CCO'. Após o recebimento da mensagem, é CORRETO afirmar que:",
        options: [
          "Ana e Bruno conseguem visualizar que Carla recebeu o e-mail",
          "Carla visualiza os endereços de Ana e Bruno, mas não sabe que Daniel também recebeu em CCO",
          "Daniel não visualiza nenhum outro endereço, nem mesmo o de Ana",
          "Se Bruno clicar em 'Responder a todos', sua resposta irá também para Carla e Daniel",
          "O servidor impede a entrega quando há mais de um endereço em CCO"
        ],
        correctIndex: 1,
        explanation: "Destinatários em CCO (Cópia Oculta) permanecem ocultos para todos os demais (inclusive entre si), mas enxergam quem está em 'Para' e 'CC'."
      },
      {
        id: "inf-m4-q4",
        statement: "Em comparação com o protocolo IMAP, uma característica típica do protocolo POP3 em sua configuração tradicional é:",
        options: [
          "Sincronizar automaticamente etiquetas e pastas criadas no servidor",
          "Realizar o download das mensagens do servidor para o dispositivo local, podendo removê-las da caixa remota",
          "Substituir o protocolo SMTP no envio de anexos pesados",
          "Impedir a leitura offline de mensagens já baixadas",
          "Operar exclusivamente para chamadas de vídeo corporativas"
        ],
        correctIndex: 1,
        explanation: "O POP3 transfere as mensagens para o cliente local (permitindo leitura offline) e, por padrão clássico, libera espaço removendo-as do servidor."
      },
      {
        id: "inf-m4-q5",
        statement: "Ao utilizar uma suíte colaborativa corporativa em nuvem (como Microsoft 365 ou Google Workspace) para elaborar um relatório em equipe, o recurso de coedição em nuvem permite principalmente:",
        options: [
          "Impedir que mais de uma pessoa abra o arquivo no mesmo dia",
          "Que múltiplos usuários autorizados editem o mesmo documento simultaneamente com registro de histórico de versões",
          "Dispensar qualquer controle de permissões ou autenticação de acesso",
          "Converter automaticamente todo documento em código binário irreversível",
          "Executar atualizações apenas via mídia física removível"
        ],
        correctIndex: 1,
        explanation: "Ferramentas de colaboração em nuvem permitem edição simultânea em tempo real, comentários e rastreamento/restauração de versões anteriores."
      }
    ],
    flashcards: [
      {
        id: "inf-m4-f1",
        front: "Qual protocolo de e-mail envia e quais dois recebem?",
        back: "SMTP = envia. IMAP e POP3 = recebem (IMAP sincroniza no servidor; POP3 baixa para o computador local)."
      },
      {
        id: "inf-m4-f2",
        front: "Quem está no campo CCO enxerga quem está em Para e CC?",
        back: "Sim! Quem está em CCO vê Para e CC, mas não é visto por ninguém (nem por outros em CCO)."
      },
      {
        id: "inf-m4-f3",
        front: "Se alguém clicar em 'Responder a todos', quem estava em CCO recebe?",
        back: "Não! 'Responder a todos' alcança apenas o remetente e os endereços visíveis em Para e CC."
      },
      {
        id: "inf-m4-f4",
        front: "Qual protocolo escolher para usar o mesmo e-mail no celular e no computador?",
        back: "IMAP, porque mantém pastas, lidos e enviados sincronizados no servidor."
      }
    ],
    videoLessons: [
      {
        id: "inf-mod-4-v1",
        title: "Protocolos de e-mail: SMTP, POP3 e IMAP",
        channel: "Dicionário de Informática",
        youtubeId: "ZMJ7S-gKgRA",
        durationMinutes: 5,
        focusNote: "Fixe em 5 minutos a função exata de SMTP (envio), IMAP (sincronização) e POP3 (download local)."
      }
    ]
  },
  {
    id: "inf-mod-5",
    trackId: "bancario-comercial",
    subjectId: "informatica",
    title: "Windows, Linux, Atalhos e Editores de Texto (Word/Writer)",
    order: 5,
    source: "curated",
    theoryCards: [
      {
        id: "inf-m5-t1",
        title: "Atalhos Campeões do Windows e Navegadores",
        body: "Atalhos frequentes em provas bancárias: Win + L (bloqueia a estação de trabalho); Win + D (exibe/oculta a Área de Trabalho); Win + E (abre o Explorador de Arquivos); Ctrl + Shift + Esc (abre diretamente o Gerenciador de Tarefas); Shift + Del (exclui arquivo sem passar pela Lixeira); Ctrl + Shift + T (reabre a última aba fechada no navegador).",
        examTrap: "No Windows, apagar um item dentro de um pendrive ou com Shift + Del NÃO envia o arquivo para a Lixeira!"
      },
      {
        id: "inf-m5-t2",
        title: "Conceitos Essenciais de Linux para Bancos",
        body: "O Linux é um sistema operacional de código aberto (kernel livre) baseado no padrão Unix. É case-sensitive (diferencia 'Relatorio.pdf' de 'relatorio.pdf'), organiza pastas a partir do diretório raiz '/', guarda pastas pessoais em '/home' e tem o superusuário administrativo chamado 'root'.",
        examTrap: "No Windows, 'Arquivo.txt' e 'arquivo.txt' não coexistem na mesma pasta; no Linux (case-sensitive), são dois arquivos distintos!"
      },
      {
        id: "inf-m5-t3",
        title: "Word vs LibreOffice Writer: Formatos e Recursos",
        body: "O Microsoft Word salva por padrão em '.docx' e o LibreOffice Writer em '.odt' (OpenDocument). O atalho 'Ctrl + Enter' insere quebra de página em ambos. Aplicar Estilos de Título (Título 1, Título 2) permite gerar Sumário automático; Mala Direta combina documento-modelo com base de dados (ex.: cartas personalizadas).",
        examTrap: "No Word, mudar orientação (retrato/paisagem) ou cabeçalho de uma página usa Quebra de SEÇÃO; já no Writer, usam-se Estilos de Página aplicados com quebra manual de página!"
      }
    ],
    questions: [
      {
        id: "inf-m5-q1",
        statement: "Ao levantar-se rapidamente de sua estação de trabalho com Windows 11 na agência bancária, qual atalho de teclado bloqueia imediatamente a sessão do usuário para proteger os dados dos clientes?",
        options: [
          "Win + D",
          "Win + L",
          "Ctrl + Shift + T",
          "Alt + Tab",
          "Win + E"
        ],
        correctIndex: 1,
        explanation: "O atalho Win + L (Lock) bloqueia imediatamente a tela do Windows exigindo nova autenticação para retorno. Win + D minimiza/mostra a área de trabalho; Win + E abre o Explorador."
      },
      {
        id: "inf-m5-q2",
        statement: "Um usuário fechou por engano uma guia importante no navegador Google Chrome ou Microsoft Edge. Qual combinação de teclas reabre imediatamente a última guia fechada?",
        options: [
          "Ctrl + W",
          "Ctrl + H",
          "Ctrl + Shift + T",
          "Ctrl + D",
          "Alt + F4"
        ],
        correctIndex: 2,
        explanation: "Ctrl + Shift + T reabre a guia fechada mais recentemente (e repete para as anteriores). Ctrl + W fecha a guia atual e Ctrl + H abre o histórico."
      },
      {
        id: "inf-m5-q3",
        statement: "Sobre a estrutura de arquivos e usuários em sistemas operacionais Linux utilizados em ambientes corporativos, é CORRETO afirmar que:",
        options: [
          "Os diretórios são organizados sob unidades com letras como C:\\ e D:\\",
          "O sistema não diferencia letras maiúsculas de minúsculas nos nomes de arquivos",
          "O diretório raiz é representado por '/', os diretórios pessoais ficam em '/home' e a conta administrativa principal é 'root'",
          "O Linux proíbe que mais de um usuário tenha conta no mesmo computador",
          "Arquivos executáveis só funcionam se terminarem obrigatoriamente em '.exe'"
        ],
        correctIndex: 2,
        explanation: "No Linux toda a árvore parte da raiz '/', os usuários comuns ficam em '/home/<usuario>', o administrador é 'root' e os nomes são sensíveis a maiúsculas/minúsculas."
      },
      {
        id: "inf-m5-q4",
        statement: "No LibreOffice Writer e no Microsoft Word, quais são, respectivamente, as extensões nativas padrão de documentos de texto editáveis dessas duas suítes?",
        options: [
          ".xlsx e .ods",
          ".odt e .docx",
          ".pptx e .odp",
          ".pdf e .rtf",
          ".csv e .txt"
        ],
        correctIndex: 1,
        explanation: "LibreOffice Writer usa por padrão o formato aberto '.odt' (OpenDocument Text) e o Microsoft Word usa '.docx'."
      },
      {
        id: "inf-m5-q5",
        statement: "No Microsoft Word, para alterar a orientação de apenas uma página específica no meio de um relatório (de retrato para paisagem) sem modificar as páginas anteriores e posteriores, o recurso adequado a inserir antes e depois dela é:",
        options: [
          "Quebra de linha simples (Shift + Enter)",
          "Quebra de seção (com configuração independente de página)",
          "Realce de cor de fonte",
          "Recuo deslocado de parágrafo",
          "Conversão automática em tabela dinâmica"
        ],
        correctIndex: 1,
        explanation: "No Microsoft Word, a quebra de seção permite configurar cabeçalhos, rodapés, margens e orientação de página independentes dentro do mesmo documento. (Já no LibreOffice Writer, essa mudança é feita com Estilos de Página aplicados em uma quebra manual de página.)"
      }
    ],
    flashcards: [
      {
        id: "inf-m5-f1",
        front: "O que fazem Win+L, Win+D e Ctrl+Shift+Esc no Windows?",
        back: "Win+L = bloqueia tela; Win+D = mostra/oculta Área de Trabalho; Ctrl+Shift+Esc = abre o Gerenciador de Tarefas."
      },
      {
        id: "inf-m5-f2",
        front: "Qual atalho exclui um arquivo no Windows sem enviá-lo para a Lixeira?",
        back: "Shift + Delete (Shift + Del)."
      },
      {
        id: "inf-m5-f3",
        front: "O Linux é case-sensitive? Onde ficam a raiz e as pastas dos usuários?",
        back: "Sim (diferencia maiúsculas e minúsculas). Raiz = '/', pastas de usuários = '/home' e superusuário = 'root'."
      },
      {
        id: "inf-m5-f4",
        front: "Como mudar a orientação de uma única página no Word vs no LibreOffice Writer?",
        back: "No Word: Quebra de Seção (diferente de Quebra de Página, que só inicia nova página). No Writer: Quebra manual de página escolhendo outro Estilo de Página."
      }
    ],
    videoLessons: [
      {
        id: "inf-mod-5-v1",
        title: "Atalhos do Windows para concursos",
        channel: "Prof. Marcelo Narciso",
        youtubeId: "OL1iGbpsgbE",
        durationMinutes: 16,
        focusNote: "Memorize os atalhos com tecla Windows (Win+L, Win+D, Win+E) e exclusão permanente."
      },
      {
        id: "inf-mod-5-v2",
        title: "LibreOffice Writer para concursos",
        channel: "ROMILTON JÚNIOR",
        youtubeId: "L7NZF37Y8Wk",
        durationMinutes: 20,
        focusNote: "Confira extensões (.odt), atalhos do Writer e ferramentas de formatação que caem na Cesgranrio."
      }
    ]
  },
];
