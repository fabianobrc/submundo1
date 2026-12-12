import { Territory, TerritoryOwner, ZoneName } from '../types/game';

interface RawZoneSeed {
  zone: ZoneName;
  centerX: number;
  centerY: number;
  spreadX: number;
  spreadY: number;
  baseIncomeRange: [number, number];
  defenseRange: [number, number];
  names: string[];
}

// 36 + 30 + 85 + 72 + 48 + 38 = 309 territórios únicos do Rio de Janeiro & Grande Rio
const ZONE_SEEDS: RawZoneSeed[] = [
  {
    zone: 'Zona Oeste',
    centerX: 290,
    centerY: 640,
    spreadX: 230,
    spreadY: 220,
    baseIncomeRange: [850, 1650],
    defenseRange: [8, 15],
    names: [
      'Campo Grande Centro', 'Mendanha', 'Carobinha', 'Barbante', 'Monteiro', 'Cabuçu',
      'Cachamorra', 'Posse', 'Rio da Prata', 'Inhoaíba', 'Cosmos', 'Paciência',
      'Santa Cruz Centro', 'Antares', 'Reta da Base', 'Cesarão', 'Sepetiba', 'Pedra de Guaratiba',
      'Barra de Guaratiba', 'Ilha de Guaratiba', 'Mato Alto', 'Guaratiba Centro', 'Bangu Centro',
      'Vila Kennedy', 'Vila Aliança', 'Coréia', 'Rebu', 'Senador Camará', 'Sapo',
      'Jabour', 'Santíssimo', 'Padre Miguel', 'Vila Vintém', 'Realengo', 'Jardim Novo',
      'Sulacap', 'Magalhães Bastos', 'Deodoro', 'Vila Militar', 'Taquara', 'Cidade de Deus',
      'Gardênia Azul', 'Rio das Pedras', 'Muzema', 'Tijuquinha', 'Itanhangá', 'Anil',
      'Freguesia JPA', 'Pechincha', 'Tanque', 'Praça Seca', 'Chacrinha', 'Bateau Mouche',
      'Curicica', 'Camorim', 'Vargem Pequena', 'Vargem Grande', 'Recreio dos Bandeirantes',
      'Terreirão', 'Barra da Tijuca', 'Jardim Oceânico', 'Joá', 'Gericinó', 'Sete de Abril',
      'Palmares', 'Urucânia', 'Manguariba', 'Vila Paciência', 'Guandu', 'Aço',
      'Fazenda Botafogo Oeste', 'Vila Valqueire'
    ], // 72
  },
  {
    zone: 'Baixada Fluminense',
    centerX: 550,
    centerY: 210,
    spreadX: 280,
    spreadY: 120,
    baseIncomeRange: [750, 1400],
    defenseRange: [9, 16],
    names: [
      'Duque de Caxias Centro', 'Parque Beira-Mar', 'Mangueirinha', 'Corte Oito', 'Centenário',
      'Gramacho', 'Jardim Gramacho', 'Sarapuí', 'Campos Elíseos', 'Imbariê', 'Xerém',
      'Santa Cruz da Serra', 'Parque Paulista', 'Nova Campinas', 'São João de Meriti',
      'Vilar dos Teles', 'Jardim Íris', 'Coelho da Rocha', 'Éden', 'Agostinho Porto',
      'Tomazinho', 'Parque Araruama', 'Belford Roxo Centro', 'Lote XV', 'Parque São José',
      'Wona', 'Heliópolis', 'Areia Branca', 'Nova Iguaçu Centro', 'Comendador Soares',
      'Austin', 'Cabuçu Baixada', 'KM 32', 'Posse Iguaçu', 'Miguel Couto', 'Vila de Cava',
      'Tinguá', 'Mesquita Centro', 'Chatuba de Mesquita', 'Cosmorama', 'Edson Passos',
      'Nilópolis Centro', 'Cabral', 'Olinda Baixada', 'Queimados Centro', 'Fanchem',
      'Japeri', 'Engenheiro Pedreira'
    ], // 48
  },
  {
    zone: 'Zona Norte',
    centerX: 830,
    centerY: 420,
    spreadX: 250,
    spreadY: 170,
    baseIncomeRange: [850, 1700],
    defenseRange: [9, 17],
    names: [
      'Madureira', 'Serrinha', 'Cajueiro', 'Congonha', 'Vaz Lobo', 'Turiaçu', 'Rocha Miranda',
      'Honório Gurgel', 'Coelho Neto', 'Acari', 'Fazenda Botafogo', 'Costa Barros', 'Pedreira',
      'Lagartixa', 'Quitungo', 'Pavuna', 'Chapadão', 'Guadalupe', 'Anchieta', 'Parque Anchieta',
      'Ricardo de Albuquerque', 'Marechal Hermes', 'Bento Ribeiro', 'Oswaldo Cruz',
      'Campinho', 'Cascadura', 'Quintino Bocaiúva', 'Piedade', 'Abolição', 'Pilares',
      'Engenho de Dentro', 'Água Santa', 'Encantado', 'Méier', 'Cachambi', 'Todos os Santos',
      'Lins de Vasconcelos', 'Complexo do Lins', 'Boca do Mato', 'Jacarezinho', 'Jacaré',
      'Manguinhos', 'Mandela', 'Varginha', 'Maré Nova Holanda', 'Parque União', 'Baixa do Sapateiro',
      'Vila do João', 'Pinheiro Maré', 'Complexo da Penha', 'Vila Cruzeiro', 'Chatuba Penha',
      'Olaria', 'Ramos', 'Bonsucesso', 'Complexo do Alemão', 'Nova Brasília', 'Fazendinha',
      'Grota', 'Inhaúma', 'Engenho da Rainha', 'Tomás Coelho', 'Vicente de Carvalho',
      'Vila da Penha', 'Irajá', 'Colégio', 'Vista Alegre', 'Brás de Pina', 'Cordovil',
      'Cidade Alta', 'Parada de Lucas', 'Vigário Geral', 'Jardim América', 'Penha Circular',
      'Vila Kosmos', 'Tijuca', 'Borel', 'Formiga', 'Casa Branca', 'Salgueiro', 'Andaraí',
      'Vila Isabel', 'Morro dos Macacos', 'Grajaú', 'Maracanã'
    ], // 85
  },
  {
    zone: 'Centro',
    centerX: 1090,
    centerY: 590,
    spreadX: 115,
    spreadY: 95,
    baseIncomeRange: [1100, 1950],
    defenseRange: [10, 17],
    names: [
      'Centro Financeiro', 'Praça Mauá', 'Porto Maravilha', 'Saúde', 'Gamboa', 'Morro da Providência',
      'Santo Cristo', 'Morro do Pinto', 'Caju', 'Barreira do Vasco', 'São Cristóvão',
      'Mangueira', 'Telégrafos', 'Benfica', 'Triagem', 'Cidade Nova', 'Estácio',
      'Morro de São Carlos', 'Mineira', 'Zinco', 'Querosene', 'Catumbi', 'Rio Comprido',
      'Turano', 'Prazeres', 'Escondidinho', 'Santa Teresa', 'Lapa', 'Cinelândia', 'Glória'
    ], // 30
  },
  {
    zone: 'Zona Sul',
    centerX: 1080,
    centerY: 810,
    spreadX: 175,
    spreadY: 110,
    baseIncomeRange: [1300, 2300],
    defenseRange: [9, 16],
    names: [
      'Catete', 'Flamengo', 'Laranjeiras', 'Cosme Velho', 'Pereirão', 'Cerro Corá',
      'Botafogo', 'Dona Marta', 'Urca', 'Praia Vermelha', 'Leme', 'Chapéu Mangueira',
      'Babilônia', 'Copacabana Posto 2', 'Copacabana Posto 4', 'Copacabana Posto 6',
      'Pavão-Pavãozinho', 'Cantagalo', 'Tabajaras', 'Cabritos', 'Humaitá', 'Lagoa',
      'Jardim Botânico', 'Gávea', 'Parque da Cidade', 'Ipanema', 'Arpoador', 'Leblon',
      'Cruzada São Sebastião', 'Vidigal', 'Chácara do Céu Sul', 'Rocinha Centro',
      'Rocinha Valão', 'Laboriaux', 'São Conrado', 'Pedra Bonita'
    ], // 36
  },
  {
    zone: 'Niterói & Leste',
    centerX: 1385,
    centerY: 520,
    spreadX: 145,
    spreadY: 225,
    baseIncomeRange: [900, 1700],
    defenseRange: [9, 16],
    names: [
      'Niterói Centro', 'Ponta dAreia', 'Morro do Estado', 'Ingá', 'Icaraí', 'Vital Brazil',
      'Santa Rosa', 'Morro do Cavalão', 'Charitas', 'Jurujuba', 'Preventório', 'São Francisco',
      'Piratininga', 'Camboinhas', 'Itaipu', 'Itacoatiara', 'Fonseca', 'Morro do Bumba',
      'Barreto', 'Engenhoca', 'Caramujo', 'Cubango', 'Pendotiba', 'Badu', 'Maria Paula',
      'São Gonçalo Centro', 'Neves', 'Gradim', 'Porto da Pedra', 'Zé Garoto', 'Alcântara',
      'Jardim Catarina', 'Salgueiro SG', 'Complexo do Anaia', 'Itaúna', 'Trindade',
      'Marambaia SG', 'Itaboraí Centro'
    ], // 38
  },
];

// Deterministic pseudo-random helper so coordinates and stats are consistent across games
function seededFloat(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

// Strategic starter hubs for 5 major factions (6 each = 30) + 10 minor factions (2 each = 20), 259 neutral = 309
const FACTION_STARTER_NAMES: Record<Exclude<TerritoryOwner, 'neutro'>, string[]> = {
  trafico: [
    'Complexo da Penha',
    'Vila Cruzeiro',
    'Complexo do Alemão',
    'Nova Brasília',
    'Jacarezinho',
    'Morro de São Carlos',
  ],
  milicia: [
    'Campo Grande Centro',
    'Rio das Pedras',
    'Gardênia Azul',
    'Muzema',
    'Santa Cruz Centro',
    'Inhoaíba',
  ],
  policia: [
    'Tijuca',
    'Maracanã',
    'Centro Financeiro',
    'Praça Mauá',
    'Botafogo',
    'Vila Militar',
  ],
  bicho: [
    'Madureira',
    'Vila Isabel',
    'Oswaldo Cruz',
    'Cascadura',
    'Méier',
    'Niterói Centro',
  ],
  agiota: [
    'Copacabana Posto 4',
    'Copacabana Posto 2',
    'Ipanema',
    'Leblon',
    'Flamengo',
    'Barra da Tijuca',
  ],
  filhos_baixada: ['Duque de Caxias Centro', 'Belford Roxo Centro'],
  donos_porto: ['Caju', 'Gamboa'],
  imperio_vans: ['Taquara', 'Curicica'],
  circulo_asfalto: ['Jardim Oceânico', 'Lagoa'],
  guardioes_fe: ['Olaria', 'Vila da Penha'],
  maquina_politica: ['Laranjeiras', 'Icaraí'],
  rede_fantasma: ['Catete', 'Recreio dos Bandeirantes'],
  irmandade_carcere: ['Bangu Centro', 'Gericinó'],
  cla_interior: ['Queimados Centro', 'Japeri'],
  velha_guarda: ['Engenho de Dentro', 'Tomás Coelho'],
};

function getInitialOwner(name: string): TerritoryOwner {
  for (const [faction, list] of Object.entries(FACTION_STARTER_NAMES)) {
    if (list.includes(name)) {
      return faction as TerritoryOwner;
    }
  }
  return 'neutro';
}

const STRATEGIC_TAGS = [
  'Corredor Expresso',
  'Ponto Comercial',
  'Mirante Elevado',
  'Acesso Portuário',
  'Eixo Suburbano',
  'Rota de Carga',
  'Área Residencial',
  'Entroncamento Viário',
];

function buildAll309Territories(): Territory[] {
  const result: Territory[] = [];
  let globalIdx = 0;

  // Phase 1: Place territories inside each zone in a clean golden-angle spiral / jittered lattice
  // so none overlap and all 309 sit cleanly inside the 1600x1040 tactical canvas
  ZONE_SEEDS.forEach((zoneSeed, zIdx) => {
    const count = zoneSeed.names.length;
    const cols = Math.ceil(Math.sqrt(count * (zoneSeed.spreadX / zoneSeed.spreadY)));
    const rows = Math.ceil(count / cols);

    zoneSeed.names.forEach((name, localIdx) => {
      globalIdx += 1;
      const col = localIdx % cols;
      const row = Math.floor(localIdx / cols);

      const normX = cols > 1 ? col / (cols - 1) - 0.5 : 0;
      const normY = rows > 1 ? row / (rows - 1) - 0.5 : 0;

      const jitterX = (seededFloat(globalIdx * 17 + zIdx) - 0.5) * 26;
      const jitterY = (seededFloat(globalIdx * 31 + zIdx) - 0.5) * 22;

      const x = Math.round(
        Math.max(45, Math.min(1555, zoneSeed.centerX + normX * zoneSeed.spreadX * 1.9 + jitterX))
      );
      const y = Math.round(
        Math.max(50, Math.min(990, zoneSeed.centerY + normY * zoneSeed.spreadY * 1.9 + jitterY))
      );

      const r1 = seededFloat(globalIdx * 13);
      const r2 = seededFloat(globalIdx * 29);
      const [minInc, maxInc] = zoneSeed.baseIncomeRange;
      const [minDef, maxDef] = zoneSeed.defenseRange;

      const baseIncome = Math.round((minInc + r1 * (maxInc - minInc)) / 50) * 50;
      const defense = Math.round(minDef + r2 * (maxDef - minDef));
      const owner = getInitialOwner(name);
      const isMainHub =
        owner !== 'neutro' && FACTION_STARTER_NAMES[owner][0] === name;

      result.push({
        id: slugify(name),
        name,
        zone: zoneSeed.zone,
        description: `Setor estratégico de ${zoneSeed.zone} com movimentação intensa entre vias locais e acessos metropolitanos.`,
        x,
        y,
        neighbors: [],
        owner,
        baseIncome,
        defense,
        hasStructure: isMainHub,
        localHeat: owner === 'trafico' ? 18 : owner === 'policia' ? 6 : 10,
        strategicBonus: STRATEGIC_TAGS[globalIdx % STRATEGIC_TAGS.length],
      });
    });
  });

  // Phase 2: Connect each territory to its 3 closest neighbors (bidirectional)
  // ensuring a fully connected strategic graph across all 309 territories
  for (let i = 0; i < result.length; i++) {
    const current = result[i];
    const distances = result
      .map((other, idx) => {
        if (idx === i) return { id: other.id, dist: Infinity };
        const dx = current.x - other.x;
        const dy = current.y - other.y;
        return { id: other.id, dist: Math.hypot(dx, dy) };
      })
      .sort((a, b) => a.dist - b.dist);

    const closest = distances.slice(0, 3);
    closest.forEach(({ id }) => {
      if (!current.neighbors.includes(id)) {
        current.neighbors.push(id);
      }
      const neighborObj = result.find((t) => t.id === id);
      if (neighborObj && !neighborObj.neighbors.includes(current.id)) {
        neighborObj.neighbors.push(current.id);
      }
    });
  }

  return result;
}

export const ALL_309_TERRITORIES: Territory[] = buildAll309Territories();
