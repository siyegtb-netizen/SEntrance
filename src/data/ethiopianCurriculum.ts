import type {
  CurriculumUnit,
  EsslceGrade,
  EsslceRound,
  EsslceSubject,
  EsslceYear,
} from '../types/quiz';

export const ESSLCE_SUBJECTS: EsslceSubject[] = [
  'History',
  'Geography',
  'Economics',
];

export const ESSLCE_GRADES: EsslceGrade[] = [9, 10, 11, 12];

export const ESSLCE_YEARS: EsslceYear[] = ['2018 E.C.', '2017 E.C.', '2016 E.C.'];

export const ESSLCE_ROUNDS: EsslceRound[] = [
  'Social Science Entrance Exam',
  'Social Science Entrance Exam - Round 2',
  'Model Exam',
  'Official MoE Model Exam',
  'Supplementary Exam',
  'Retake Entrance Exam',
];

export function getRoundSortOrder(round: string): number {
  if (round === 'Social Science Entrance Exam') return 1;
  if (round.includes('Round 2')) return 2;
  if (round.includes('Model Exam')) return 999;
  return 1000;
}


export const ETHIOPIAN_CURRICULUM: Record<
  EsslceSubject,
  Record<EsslceGrade, CurriculumUnit[]>
> = {
  History: {
    9: [
      {
        unitNumber: 1,
        title: 'The Discipline of History and Human Evolution',
        summary:
          'Meaning and uses of history, historical sources, dating, historiography, and theories of human evolution.',
      },
      {
        unitNumber: 2,
        title: 'Ancient World Civilizations up to c. 500 AD',
        summary:
          'Mesopotamia, Egypt, China, India, Greece, Rome, and the rise of major world religions.',
      },
      {
        unitNumber: 3,
        title:
          'Peoples and States in Ethiopia and the Horn to the End of the 13th Century',
        summary:
          'Languages and religions of the Horn, Pre-Aksumite states, Aksumite Kingdom, Zagwe Dynasty, and early Muslim sultanates.',
      },
      {
        unitNumber: 4,
        title: 'The Middle Ages and Early Modern World, c. 500 to 1750s',
        summary:
          'Feudal Europe, Byzantine Empire, rise of Islam, early capitalism, Renaissance, and Reformation.',
      },
      {
        unitNumber: 5,
        title: 'Peoples and States of Africa to 1500',
        summary:
          'Ghana, Mali, Songhai, trans-Saharan trade, Swahili city-states, Kongo, and Great Zimbabwe.',
      },
      {
        unitNumber: 6,
        title: 'Africa and the Outside World (1500–1880s)',
        summary:
          'Trans-Atlantic slave trade, European exploration, legitimate trade, and early contacts.',
      },
      {
        unitNumber: 7,
        title:
          'States, Principalities, Population Movements, and Interactions in Ethiopia (13th to Mid-16th Century)',
        summary:
          'Solomonic restoration, Christian Highland Kingdom, Sultanate of Adal, Imam Ahmad, and Oromo population movement.',
      },
      {
        unitNumber: 8,
        title:
          'Political, Social, and Economic Processes in Ethiopia (Mid-16th to Mid-19th Century)',
        summary:
          'Gondarine Period, Zemene Mesafint, and southern/western Ethiopian principalities and kingdoms.',
      },
      {
        unitNumber: 9,
        title: 'The Age of Revolutions (1750s to 1815)',
        summary:
          'Industrial Revolution, American War of Independence, French Revolution, and Napoleonic era.',
      },
    ],
    10: [
      {
        unitNumber: 1,
        title: 'Development of Capitalism and Nationalism (1815–1914)',
        summary:
          'Industrial capitalism, nationalism, unification of Italy and Germany, American Civil War, and Eastern Question.',
      },
      {
        unitNumber: 2,
        title: 'Africa and the Colonial Experience (1880s–1960s)',
        summary:
          'Scramble for Africa, Berlin Conference, African resistances, and colonial administrative systems.',
      },
      {
        unitNumber: 3,
        title:
          'Social, Economic, and Political Developments in Ethiopia (Mid-19th Century to 1941)',
        summary:
          'Long-distance trade, Tewodros II to Menelik II, Battle of Adwa, and Patriotic Resistance (1936–1941).',
      },
      {
        unitNumber: 4,
        title: 'Society and Politics in the Age of World Wars (1914–1945)',
        summary:
          'World War I, 1917 Russian Revolution, Great Depression, Fascism/Nazism, and World War II.',
      },
      {
        unitNumber: 5,
        title: 'Global and Regional Developments Since 1945',
        summary:
          'United Nations, Cold War, Non-Aligned Movement, Arab-Israeli conflict, and end of USSR.',
      },
      {
        unitNumber: 6,
        title:
          'Ethiopia: Internal Developments and External Influences (1941–1991)',
        summary:
          'Post-liberation reforms, opposition movements, 1974 Revolution, Derg era, and Ethio-Somali War.',
      },
      {
        unitNumber: 7,
        title: 'Africa Since 1960',
        summary:
          'Decolonization, OAU/AU formation, Pan-Africanism, and post-independence challenges.',
      },
      {
        unitNumber: 8,
        title: 'Post-1991 Developments in Ethiopia',
        summary:
          'Transitional period, 1995 FDRE Constitution, federalism, and socio-economic developments.',
      },
      {
        unitNumber: 9,
        title: 'Indigenous Knowledge and Heritages of Ethiopia',
        summary:
          'Gadaa system, local conflict resolution institutions, and UNESCO/cultural heritages.',
      },
    ],
    11: [
      {
        unitNumber: 1,
        title: 'History, Historiography, and Human Evolution',
        summary:
          'Scope of history, primary/secondary sources, Ethiopian historiography, and hominin evolution.',
      },
      {
        unitNumber: 2,
        title: 'Early Development of Human Beings',
        summary:
          'Paleolithic, Mesolithic, Neolithic cultures, domestication, and early human settlements.',
      },
      {
        unitNumber: 3,
        title: 'The Ancient World',
        summary:
          'Ancient river-valley civilizations, classical Greece and Rome, and early Christianity.',
      },
      {
        unitNumber: 4,
        title: 'The Medieval Period or Middle Ages',
        summary:
          'European feudalism, Byzantine Empire, rise and expansion of Islam, and Far East civilizations.',
      },
      {
        unitNumber: 5,
        title: 'The Ethiopian Region and the Horn of Africa Up to 1270',
        summary:
          'Cushitic/Semitic/Omotic/Nilo-Saharan peoples, Punt, Damat, Aksum, and Zagwe dynasty.',
      },
      {
        unitNumber: 6,
        title: 'The Transition from Medieval to Modern Period',
        summary:
          'Renaissance, Reformation, Scientific Revolution, absolutism, and overseas exploration.',
      },
      {
        unitNumber: 7,
        title:
          'States, Principalities, Population Movements, and Interactions in Ethiopia (13th to Mid-16th Century)',
        summary:
          'Solomonic state, Muslim sultanates, Kaffa/Wolaita/Omotic states, and Gadaa/Oromo movement.',
      },
      {
        unitNumber: 8,
        title: 'Africa and the Wider World (16th to 19th Century)',
        summary:
          'Indian Ocean and Atlantic trade, slave trade, Mfecane, and pre-colonial African states.',
      },
      {
        unitNumber: 9,
        title:
          'Age of Revolutions and Transformations (Late 18th to Early 19th Century)',
        summary:
          'Industrial Revolution, American Revolution, French Revolution, and Congress of Vienna.',
      },
    ],
    12: [
      {
        unitNumber: 1,
        title: 'Development of Capitalism and Nationalism from 1815 to 1914',
        summary:
          'Industrial capitalism, Italian and German unifications, American Civil War, and Balkan crises.',
      },
      {
        unitNumber: 2,
        title: 'Africa and the Colonial Experience (1880s–1960s)',
        summary:
          'Berlin Conference, partition of Africa, resistance movements, and colonial rule systems.',
      },
      {
        unitNumber: 3,
        title:
          'Social, Economic, and Political Developments in Ethiopia, Mid-19th Century to 1941',
        summary:
          'Long-distance trade, centralization under Tewodros II–Menelik II, Adwa, and anti-Fascist struggle.',
      },
      {
        unitNumber: 4,
        title: 'Society and Politics in the Age of World Wars, 1914–1945',
        summary:
          'WWI, Bolshevik Revolution, Great Depression, totalitarianism, and WWII.',
      },
      {
        unitNumber: 5,
        title: 'Global and Regional Developments Since 1945',
        summary:
          'UN formation, Cold War superpowers, Asian independence, Middle East, and Soviet collapse.',
      },
      {
        unitNumber: 6,
        title:
          'Ethiopia: Internal Developments and External Influences from 1941 to 1991',
        summary:
          'Haile Selassie autocracy, student/peasant opposition, 1974 Revolution, and Derg regime.',
      },
      {
        unitNumber: 7,
        title: 'Africa since the 1960s',
        summary:
          'Wave of independence, OAU to AU, apartheid struggle, and African development challenges.',
      },
      {
        unitNumber: 8,
        title: 'Post-1991 Developments in Ethiopia',
        summary:
          'Federal transition, 1995 constitution, Ethio-Eritrean war, and modern political/economic shifts.',
      },
      {
        unitNumber: 9,
        title: 'Indigenous Knowledge Systems and Heritages of Ethiopia',
        summary:
          'Traditional governance, Gadaa, architecture, manuscripts, and heritage conservation.',
      },
    ],
  },
  Geography: {
    9: [
      {
        unitNumber: 1,
        title: 'Geological History and Topography of Ethiopia',
        summary:
          'Location, size, shape of Ethiopia, geological eras, rock types, and physiographic divisions.',
      },
      {
        unitNumber: 2,
        title: 'Climate of Ethiopia',
        summary:
          'Weather vs climate, controls of climate, agro-ecological zones, rainfall regimes, and seasons.',
      },
      {
        unitNumber: 3,
        title: 'Natural Resource Base of Ethiopia',
        summary:
          'Drainage systems/rivers, soil types, natural vegetation, wildlife, and mineral resources.',
      },
      {
        unitNumber: 4,
        title: 'Population and Demographic Characteristics of Ethiopia',
        summary:
          'Population size, growth, density, age-sex pyramid, migration, and urbanization.',
      },
      {
        unitNumber: 5,
        title: 'Major Economic and Cultural Activities in Ethiopia',
        summary:
          'Agriculture, forestry, fishery, mining, manufacturing, transport, trade, and tourism.',
      },
      {
        unitNumber: 6,
        title: 'Human–Natural Environment Interactions in Ethiopia',
        summary:
          'Resource utilization, deforestation, soil erosion, drought, and conservation practices.',
      },
      {
        unitNumber: 7,
        title: 'Contemporary Geographic Issues and Public Concerns in Ethiopia',
        summary:
          'Rapid population growth, land degradation, food insecurity, and urban challenges.',
      },
      {
        unitNumber: 8,
        title: 'Geographic Inquiry Skills and Techniques',
        summary:
          'Map reading, scales, relief representation, contour lines, and statistical diagrams.',
      },
    ],
    10: [
      {
        unitNumber: 1,
        title: 'Landforms of Africa',
        summary:
          'Location and size of Africa, plate tectonics in Africa, East African Rift Valley, plateaus, and mountains.',
      },
      {
        unitNumber: 2,
        title: 'Climate of Africa',
        summary:
          'Controls of African climate, climatic regions (equatorial, savanna, desert, Mediterranean), and ITCZ.',
      },
      {
        unitNumber: 3,
        title: 'Natural Resource Base of Africa',
        summary:
          'Major river basins (Nile, Congo, Zambezi), soils, biomes, minerals, and energy potential.',
      },
      {
        unitNumber: 4,
        title: 'Population of Africa',
        summary:
          'Population distribution, fertility/mortality rates, demographic transition, and urban growth.',
      },
      {
        unitNumber: 5,
        title: 'Major Economic and Cultural Activities of Africa',
        summary:
          'Farming systems, industrialization, regional economic communities, transport, and trade.',
      },
      {
        unitNumber: 6,
        title: 'Human–Natural Environment Interactions',
        summary:
          'Desertification, deforestation, water stress, and sustainable resource management in Africa.',
      },
      {
        unitNumber: 7,
        title: 'Geographic Issues and Public Concerns in Africa',
        summary:
          'Refugees/migration, poverty, climate vulnerability, and transboundary resource disputes.',
      },
      {
        unitNumber: 8,
        title: 'Geospatial Information and Data Processing',
        summary:
          'Map projections, bearings, cross-sections, GIS components, and remote sensing basics.',
      },
    ],
    11: [
      {
        unitNumber: 1,
        title: 'Formation of the Continents',
        summary:
          'Origin of the Earth, Big Bang, continental drift, seafloor spreading, and geological time scale.',
      },
      {
        unitNumber: 2,
        title: 'Climate Classification and Climate Regions of Our World',
        summary:
          'Koppen climate classification, global pressure belts, winds, and world climatic zones.',
      },
      {
        unitNumber: 3,
        title: 'Natural Resources and Conflicts Over Resources',
        summary:
          'Renewable/non-renewable resources, water/land/mineral competition, and resource governance.',
      },
      {
        unitNumber: 4,
        title: 'Global Population Dynamics and Challenges',
        summary:
          'World population theories (Malthus, Boserup), demographic transition model, and migration.',
      },
      {
        unitNumber: 5,
        title: 'Geography and Economic Development',
        summary:
          'Development indicators (GDP, HDI), spatial inequality, globalization, and trade blocs.',
      },
      {
        unitNumber: 6,
        title: 'Major Global Environmental Changes',
        summary:
          'Global warming, ozone depletion, biodiversity loss, acid rain, and international treaties.',
      },
      {
        unitNumber: 7,
        title: 'Geographic Issues and Public Concerns',
        summary:
          'Disaster risk, urbanization pressures, pandemics, and sustainable livelihoods.',
      },
      {
        unitNumber: 8,
        title: 'Geo-spatial Information and Data Processing',
        summary:
          'GIS spatial data models (vector/raster), GPS, satellite imagery, and thematic mapping.',
      },
    ],
    12: [
      {
        unitNumber: 1,
        title: 'Major Geological Processes Associated with Plate Tectonics',
        summary:
          'Plate boundaries, folding, faulting, volcanism, earthquakes, and Rift Valley landforms.',
      },
      {
        unitNumber: 2,
        title: 'Climate Change',
        summary:
          'Greenhouse effect, paleoclimatology, anthropogenic causes, impacts, adaptation, and mitigation.',
      },
      {
        unitNumber: 3,
        title: 'Management of Conflict Over Resources',
        summary:
          'Transboundary river treaties (Nile Basin), indigenous conflict resolution, and equitable sharing.',
      },
      {
        unitNumber: 4,
        title: 'Population Policies, Programs and the Environment',
        summary:
          'Anti-natalist vs pro-natalist policies, Ethiopian population policy, and carrying capacity.',
      },
      {
        unitNumber: 5,
        title: 'Challenges of Economic Development',
        summary:
          'Structural bottlenecks, debt, terms of trade, rural-urban gap, and LDC development paths.',
      },
      {
        unitNumber: 6,
        title: 'Solutions to Environmental and Sustainability Problems',
        summary:
          'Green Legacy, soil/water conservation, renewable energy, and circular economy practices.',
      },
      {
        unitNumber: 7,
        title: 'Contemporary Global Geographic Issues and Public Concerns',
        summary:
          'Climate refugees, geopolitical chokepoints, food/water security, and SDGs.',
      },
      {
        unitNumber: 8,
        title: 'Geographical Enquiry and Map Making',
        summary:
          'Research design, geographic sampling, quantitative spatial analysis, and cartographic design.',
      },
    ],
  },
  Economics: {
    9: [
      {
        unitNumber: 1,
        title: 'Introducing Economics',
        summary:
          'Definition, scarcity, choice, opportunity cost, microeconomics vs macroeconomics, and methodology.',
      },
      {
        unitNumber: 2,
        title: 'The Basic Economic Problems and Economic Systems',
        summary:
          'What/how/for whom to produce, traditional, command, market, and mixed economies.',
      },
      {
        unitNumber: 3,
        title: 'Economic Resources and Markets',
        summary:
          'Factors of production (land, labor, capital, entrepreneurship), circular flow, and markets.',
      },
      {
        unitNumber: 4,
        title: 'Introduction to Demand and Supply',
        summary:
          'Law of demand and supply, determinants, market equilibrium, surplus, and shortage.',
      },
      {
        unitNumber: 5,
        title: 'Introduction to Production and Cost',
        summary:
          'Short-run vs long-run production, total/average/marginal product, and fixed/variable costs.',
      },
      {
        unitNumber: 6,
        title: 'Introduction to Money',
        summary:
          'Barter drawbacks, evolution, functions of money, and electronic/modern payment systems.',
      },
      {
        unitNumber: 7,
        title: 'Introduction to Macroeconomics',
        summary:
          'Output, inflation, unemployment, economic growth, and balance of payments overview.',
      },
      {
        unitNumber: 8,
        title: 'Basic Entrepreneurship',
        summary:
          'Entrepreneurial traits, business ideation, MSMEs, innovation, and business planning.',
      },
    ],
    10: [
      {
        unitNumber: 1,
        title: 'Theory of Consumer Behaviour',
        summary:
          'Total and marginal utility, law of diminishing marginal utility, and cardinal consumer equilibrium.',
      },
      {
        unitNumber: 2,
        title: 'Theories of Demand and Supply',
        summary:
          'Price, income, and cross elasticities of demand, elasticity of supply, and equilibrium shifts.',
      },
      {
        unitNumber: 3,
        title: 'Theories of Production and Cost',
        summary:
          'Law of diminishing returns, stages of production, TC/AC/MC curves, and economies of scale.',
      },
      {
        unitNumber: 4,
        title: 'Market Structures',
        summary:
          'Perfect competition, pure monopoly, monopolistic competition, and oligopoly characteristics.',
      },
      {
        unitNumber: 5,
        title: 'Banking and Finance',
        summary:
          'Commercial banks, National Bank of Ethiopia, credit creation, microfinance, and capital markets.',
      },
      {
        unitNumber: 6,
        title: 'Economic Growth',
        summary:
          'Sources of economic growth, real vs nominal GDP growth, productivity, and human capital.',
      },
      {
        unitNumber: 7,
        title: 'The Ethiopian Economy',
        summary:
          'Structure of agriculture, industry, services, agricultural transformation, and trade profile.',
      },
      {
        unitNumber: 8,
        title: 'Business Startups and Innovation',
        summary:
          'Feasibility studies, startup financing, marketing fundamentals, and risk management.',
      },
    ],
    11: [
      {
        unitNumber: 1,
        title: 'Theory of Consumer Behavior and Demand',
        summary:
          'Ordinal utility, indifference curves, MRS, budget constraint, and consumer optimization.',
      },
      {
        unitNumber: 2,
        title: 'Market Structure and the Decision of Firms',
        summary:
          'Profit maximization (MR=MC), shutdown point, price discrimination, and kinked demand.',
      },
      {
        unitNumber: 3,
        title: 'National Income Accounting',
        summary:
          'GDP, GNP, NNP, expenditure/income/value-added approaches, and GDP deflator vs CPI.',
      },
      {
        unitNumber: 4,
        title: 'Consumption, Saving, and Investment',
        summary:
          'MPC, MPS, APC, APS, Keynesian consumption function, multiplier, and investment determinants.',
      },
      {
        unitNumber: 5,
        title: 'Trade and Finance',
        summary:
          'Comparative advantage, terms of trade, tariffs/quotas, balance of payments, and exchange rates.',
      },
      {
        unitNumber: 6,
        title: 'Economic Development',
        summary:
          'Growth vs development, HDI, Lorenz curve, Gini coefficient, and structural transformation.',
      },
      {
        unitNumber: 7,
        title: 'Main Sectors, Sectorial Policies, and Strategies of Ethiopia',
        summary:
          'ADLI, PASDEP, GTP, Homegrown Economic Reform, industrial parks, and agricultural policy.',
      },
    ],
    12: [
      {
        unitNumber: 1,
        title: 'The Fundamental Concepts of Macroeconomics',
        summary:
          'Macroeconomic goals, inflation, unemployment types, business cycles, and Classical vs Keynesian vs Monetarist schools.',
      },
      {
        unitNumber: 2,
        title: 'Aggregate Demand and Aggregate Supply Analysis',
        summary:
          'AD curve determinants, SRAS vs LRAS, macroeconomic equilibrium, and demand/supply shocks.',
      },
      {
        unitNumber: 3,
        title: 'Market Failure and Consumer Protection',
        summary:
          'Public goods, positive/negative externalities, asymmetric information, and consumer protection.',
      },
      {
        unitNumber: 4,
        title: 'Macroeconomic Policy Instruments',
        summary:
          'Expansionary/contractionary fiscal and monetary policy, income policy, and exchange rate regimes.',
      },
      {
        unitNumber: 5,
        title: 'Tax Theory and Practice',
        summary:
          'Canons of taxation, direct vs indirect taxes, progressive/proportional/regressive taxes, VAT, and Ethiopian tax system.',
      },
      {
        unitNumber: 6,
        title: 'Poverty and Inequality',
        summary:
          'Absolute vs relative poverty, headcount index, poverty gap, income distribution, and social safety nets.',
      },
      {
        unitNumber: 7,
        title: 'Macroeconomic Reforms in Ethiopia',
        summary:
          'SAPs, recent Ethiopian macroeconomic reforms, privatization, financial liberalization, and debt.',
      },
      {
        unitNumber: 8,
        title: 'Economy, Environment and Climate Change',
        summary:
          'Natural resource economics, carbon pricing, green economy (CRGE), and sustainable growth.',
      },
    ],
  },
};

export function buildCurriculumCatalogPrompt(subject: EsslceSubject): string {
  const grades = ETHIOPIAN_CURRICULUM[subject];
  const lines: string[] = [
    `Official Ethiopian Ministry of Education (MoE) New Curriculum Syllabus for ${subject} (Grades 9 to 12):`,
  ];
  for (const grade of ESSLCE_GRADES) {
    lines.push(`Grade ${grade}:`);
    for (const unit of grades[grade]) {
      lines.push(`  - Grade ${grade} Unit ${unit.unitNumber}: ${unit.title} (${unit.summary})`);
    }
  }
  return lines.join('\n');
}
