(() => {
  'use strict';

  const rules = [
    {
      id: 'iprejun-2026',
      label: 'IPREJUN · Informática · Vunesp',
      edital: '01/2026',
      examDate: '2027-02-21',
      source: 'https://jundiai.sp.gov.br/noticias/wp-content/uploads/sites/32/2026/10/ce6a8179-6e72-4ba4-82ac-43928d88067e_edicao-5896-29-10-2026.pdf#page=10',
      agency: 'https://www.vunesp.com.br/IPJU2601',
      duration: 180,
      minTotal: 50,
      requiredChoices: 5,
      pack: {id: 'semana-01-2026-11', path: './packs/semana-01.json'},
      criteria: '50 pontos no total e pelo menos um acerto em Conhecimentos Específicos.',
      sections: [
        {label: 'Língua Portuguesa', names: ['Português', 'Língua Portuguesa'], questions: 10, weight: 2, min: 0,
          topics: ['Interpretação de textos, sinônimos, antônimos e sentido figurado', 'Pontuação, classes de palavras, concordância, regência, pronomes e crase']},
        {label: 'Matemática', names: ['Matemática'], questions: 10, weight: 2, min: 0,
          topics: ['Números racionais, potências, raízes, MMC e MDC', 'Porcentagem, proporção, regra de três, equações e sistemas', 'Medidas, tabelas, gráficos, média e geometria, incluindo Pitágoras e Tales']},
        {label: 'Raciocínio Lógico', names: ['Raciocínio Lógico'], questions: 5, weight: 2, min: 0,
          topics: ['Proposições, conectivos, equivalências e quantificadores', 'Argumentação, inferência e sequências numéricas ou figurais']},
        {label: 'Conhecimentos Específicos', names: ['Conhecimentos Específicos'], questions: 25, weight: 2, min: 2,
          topics: [
            'Windows, Debian, DISM, hardware, Office, LibreOffice e Google Docs',
            'Cabeamento estruturado (ABNT NBR 14565:2013), modelo OSI, topologias, equipamentos, VLANs e VoIP',
            'Zabbix, Nagios, MikroTik/RouterOS, Hyper-V, segurança, criptografia, certificados, IDS/IPS e VPN IPsec',
            'Serviços de correio, web, acesso remoto, diretório e compartilhamento, incluindo DNS, DHCP, WINS, RRAS, LDAP, NFS e SMB',
            'Windows Server e Samba 4: Active Directory, usuários, grupos, GPO, permissões e impressão. Linux com iptables e Squid',
            'Banco relacional, SQL, views, triggers, stored procedures e linguagens de programação',
          ]},
      ],
      calendar: [
        ['2026-11-16', 'Início das inscrições'],
        ['2026-12-15', 'Fim das inscrições'],
        ['2026-12-16', 'Vencimento do boleto'],
        ['2027-01-13', 'Lista de solicitações de condições especiais e participação na lista Afro'],
        ['2027-01-14', 'Recursos sobre solicitações de condições especiais', '2027-01-15'],
        ['2027-01-22', 'Resultado dos recursos sobre condições especiais'],
        ['2027-02-11', 'Convocação para a prova'],
        ['2027-02-21', 'Prova objetiva (manhã)'],
        ['2027-02-24', 'Caderno de questões e gabarito'],
        ['2027-02-25', 'Recursos contra o gabarito', '2027-02-26'],
        ['2027-03-22', 'Nota da prova objetiva e resultado dos recursos do gabarito'],
        ['2027-03-23', 'Prazo de recurso sobre a pontuação da objetiva', '2027-03-24'],
      ],
    },
    {
      id: 'carapicuiba-cmc-02-2026',
      label: 'Câmara de Carapicuíba · Técnico em TI · Instituto ISET',
      edital: 'CMC 02/2026',
      examDate: '2027-01-17',
      source: 'https://anexos-r2.selecao.net.br/uploads/792/concursos/49/anexos/442d2f11-2ffa-4774-bf49-83dd78d0bcb9.pdf',
      agency: 'https://iset.selecao.net.br/informacoes/49/',
      duration: 180,
      minTotal: 50,
      criteria: '50 pontos no total e os mínimos de cada disciplina. Como cada acerto de Lógico-Matemático e de Legislação vale 2 pontos, são necessários pelo menos 3 acertos em cada uma.',
      pack: {id: 'carapicuiba-titi-01', path: './packs/carapicuiba-01.json'},
      sections: [
        {label: 'Língua Portuguesa', names: ['Português', 'Língua Portuguesa'], questions: 10, weight: 2, min: 10,
          topics: ['Interpretação, inferências, tipos de texto, argumentação, coesão e coerência', 'Semântica, figuras, classes de palavras, sintaxe, tempos e modos verbais', 'Concordância, regência, crase, colocação pronominal, pontuação, ortografia e reescrita']},
        {label: 'Raciocínio Lógico-Matemático', names: ['Raciocínio Lógico-Matemático'], questions: 5, weight: 2, min: 5,
          topics: ['Proposições, conectivos, equivalências, tabelas-verdade, conjuntos e sequências', 'Razão, proporção, porcentagem, regra de três, equações e sistemas de primeiro grau', 'Probabilidade, combinatória, estatística básica, interpretação de gráficos e juros simples e compostos']},
        {label: 'Conhecimentos Gerais e Legislação Municipal', names: ['Conhecimentos Gerais e Legislação Municipal'], questions: 5, weight: 2, min: 5,
          topics: ['História, território, economia, sociedade, tradições e patrimônio de Carapicuíba', 'Lei Orgânica municipal, Regimento Interno (Resolução 004/1990), Lei 1.619/1993 e Resolução 79/2013']},
        {label: 'Conhecimentos Específicos', names: ['Conhecimentos Específicos'], questions: 20, weight: 3, min: 30,
          topics: [
            'Hardware, armazenamento, periféricos, diagnóstico e manutenção',
            'Windows e Linux: usuários, permissões, arquivos, processos, serviços e ferramentas administrativas',
            'Redes TCP/IP e OSI, IPv4/IPv6, DNS, DHCP, HTTP(S), TCP/UDP, redes sem fio e cabeadas, diagnóstico e equipamentos',
            'Controle de acesso, phishing, malware, firewall, certificados, criptografia, recuperação de dados e incidentes',
            'Modelagem, SQL, algoritmos, programação e manutenção de sistemas',
            'Atendimento, chamados, inventário, servidores, compartilhamento, virtualização, nuvem, ITIL, continuidade e riscos',
            'Privacidade, LGPD e Marco Civil da Internet',
          ]},
      ],
      calendar: [
        ['2026-11-16', 'Início das inscrições'],
        ['2026-12-06', 'Fim das inscrições'],
        ['2026-12-07', 'Vencimento do boleto'],
        ['2026-12-09', 'Relação preliminar de inscritos'],
        ['2026-12-10', 'Recursos sobre inscrições, vagas reservadas e condições especiais', '2026-12-11'],
        ['2026-12-14', 'Relação definitiva de inscritos e respostas aos recursos'],
        ['2027-01-08', 'Convocação para a prova'],
        ['2027-01-17', 'Prova objetiva e gabarito preliminar'],
        ['2027-01-18', 'Recursos sobre o gabarito preliminar', '2027-01-19'],
        ['2027-01-27', 'Gabarito oficial, resultado parcial e cartão-resposta'],
        ['2027-01-28', 'Recursos sobre o resultado parcial', '2027-01-29'],
        ['2027-02-03', 'Resultado final da prova objetiva e respostas aos recursos'],
      ],
    },
  ];

  const byId = new Map(rules.map(rule => [rule.id, rule]));
  const get = id => byId.get(id) || null;
  const forProfile = profile => profile
    ? get(profile.id === 'iprejun' ? 'iprejun-2026' : profile.editalId || profile.catalogId)
    : null;
  const sectionOf = (rule, category) => rule.sections.find(section => section.names.includes(category));

  function matches(rule, questions) {
    if (!rule || !Array.isArray(questions)) return false;
    const totals = new Map();
    for (const question of questions) {
      const section = sectionOf(rule, question.cat);
      if (!section || (rule.requiredChoices && question.options.length !== rule.requiredChoices)) return false;
      totals.set(section, (totals.get(section) || 0) + 1);
    }
    return rule.sections.every(section => totals.get(section) === section.questions);
  }

  function grade(rule, questions, answers) {
    if (!matches(rule, questions)) return null;
    const points = new Map();
    questions.forEach((question, index) => {
      if (answers[index] !== question.answer) return;
      const section = sectionOf(rule, question.cat);
      points.set(section, (points.get(section) || 0) + section.weight);
    });
    const sections = rule.sections.map(section => ({
      label: section.label,
      points: points.get(section) || 0,
      min: section.min,
      max: section.questions * section.weight,
    }));
    const total = sections.reduce((sum, section) => sum + section.points, 0);
    return {
      sections, total, max: sections.reduce((sum, section) => sum + section.max, 0),
      minTotal: rule.minTotal,
      passed: total >= rule.minTotal && sections.every(section => section.points >= section.min),
    };
  }

  window.RTEditais = {rules, get, forProfile, matches, grade};
})();
