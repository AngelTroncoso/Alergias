/**
 * Catálogo centralizado de datos moleculares de AllerCure-LATAM:
 * - Alérgenos de referencia, IDs de PDB y secuencias de aminoácidos
 * - Alelos HLA-DR prevalentes en poblaciones latinoamericanas
 * - Péptidos tolerogénicos prioritarios
 * - Loci genómicos objetivo para diseño sgRNA CRISPR-Cas9
 * - Configuración inicial del explorador de APIs (PubChem / Rfam)
 *
 * Para agregar un nuevo alérgeno, alelo o locus, añade un objeto respetando
 * la interfaz TypeScript correspondiente.
 */

// Re-exportación por compatibilidad para módulos que importen datos clínicos desde allergenData.ts
export {
  CLINICAL_BIOMARKERS,
  SAMPLE_CRD_COHORT,
  type ClinicalBiomarker,
} from './clinicalConfig';

/** Referencia molecular y estructural de un alérgeno o proteína control. */
export interface AllergenReference {
  /** Identificador interno único (snake_case). */
  id: string;
  /** Nombre corto del alérgeno (ej. 'Der p 1'). */
  name: string;
  /** Especie de origen o nota descriptiva. */
  species: string;
  /** Código de 4 caracteres en RCSB PDB (en mayúsculas, ej. '5DM2'). */
  pdbId: string;
  /** Código de acceso en UniProt (ej. 'P08176'). */
  uniprotId: string;
  /** Rol bioquímico o inmunológico principal. */
  molecularRole: string;
  /** Datos epidemiológicos de sensibilización en América Latina. */
  latamPrevalence: string;
  /** Secuencia proteica en código de 1 letra (sin espacios ni saltos). */
  sequence: string;
  /** Residuos opcionales del sitio catalítico para referencia estructural. */
  activeSiteResidues?: Array<{ name: string; resSeq: number; chain: string; role: string }>;
  /** Rangos opcionales de epítopos de anticuerpos conocidos. */
  knownEpitopes?: Array<{ name: string; chain: string; startResi: number; endResi: number }>;
}

/** Alelo HLA clase II (MHC II) relevante en cohortes latinoamericanas. */
export interface HlaAlleleLatam {
  /** Nomenclatura estándar IEDB / IMGT-HLA (ej. 'HLA-DRB1*04:07'). */
  allele: string;
  /** Rango de frecuencia alélica observada en LATAM (%). */
  frequencyLatam: string;
  /** Países o grupos poblacionales donde es prevalente. */
  populations: string;
  /** Observaciones inmunoinformáticas del alelo. */
  notes: string;
}

/** Péptido candidato para vacuna tolerogénica (inducción Treg FoxP3+). */
export interface PriorityPeptide {
  /** Secuencia del péptido de 15 aminoácidos (código de 1 letra). */
  peptide: string;
  /** Alérgeno de origen (ej. 'Der p 23'). */
  allergen: string;
  /** Afinidad IC50 reportada para HLA-DRB1*01:01 en nM (menor = mayor afinidad). */
  ic50Drb1_0101: number;
  /** Afinidad IC50 reportada para HLA-DRB1*04:01 en nM. */
  ic50Drb1_0401: number;
  /** Afinidad IC50 reportada para HLA-DRB1*04:07 en nM. */
  ic50Drb1_0407: number;
  /** Porcentaje de conservación en cepas LATAM. */
  conservationLatam: string;
  /** Mecanismo inmunológico esperado. */
  mechanism: string;
}

/** Locus genómico humano objetivo para diseño de guías sgRNA CRISPR-Cas9. */
export interface CrisprTargetLocus {
  /** Identificador interno único. */
  id: string;
  /** Nombre legible del locus mostrado en el selector. */
  name: string;
  /** Gen o región genómica diana. */
  targetGene: string;
  /** Justificación terapéutica dentro del protocolo AllerCure. */
  rationale: string;
  /** Secuencia de ADN (5' -> 3', solo bases A/C/G/T). */
  sequence: string;
}

/** Catálogo principal de alérgenos mayores de ácaros y control estructural (1GP2). */
export const ALLERGEN_REFERENCES: AllergenReference[] = [
  {
    id: 'der_p_23',
    name: 'Der p 23',
    species: 'Dermatophagoides pteronyssinus',
    pdbId: '4ZCE',
    uniprotId: 'L7N6F8',
    molecularRole: 'Proteína tipo peritrofina asociada al epitelio fecal; alérgeno mayor infradiagnosticado.',
    latamPrevalence: 'Hasta 74% de sensibilización en asmáticos; frecuentemente ausente en extractos comerciales.',
    sequence: 'MANDDDPTTVHPTTTEQPDDKCPSRFGYFADPKDPHKFEKYCPGNTRWNEDEETCT',
  },
  {
    id: 'der_p_1',
    name: 'Der p 1',
    species: 'Dermatophagoides pteronyssinus',
    pdbId: '5DM2',
    uniprotId: 'P08176',
    molecularRole: 'Cisteína proteasa que degrada uniones estrechas epiteliales y activa señalización Th2.',
    latamPrevalence: '>80% sensibilización en cohortes tropicales/subtropicales LATAM.',
    sequence:
      'TNACSINGNAPAEIDLRQMRTVTPIRMQGGCGSCWAFSGVAATESAYLAYRNQSLDLAEQELVDCASQHGCHGDTIPRGIEYIQHNGVVQESYYRYVAREQSCRRPNAQRFGISNYCQIYPPNVNKIREALAQTHSAIAVIIGIKDLDAFRHYDGRTIIQRDNGYQPNYHAVNIVGYSNAQGVDYWIVRNSWDTNWGDNGYGYFAANIDLMMIEEYPYVVIL',
    activeSiteResidues: [
      { name: 'CYS', resSeq: 132, chain: 'A', role: 'Tríada catalítica (nucleófilo proteolítico)' },
      { name: 'HIS', resSeq: 170, chain: 'A', role: 'Tríada catalítica (base general)' },
    ],
    knownEpitopes: [
      { name: 'Epítopo mAb 5H8', chain: 'A', startResi: 10, endResi: 25 },
      { name: 'Epítopo mAb 10B9', chain: 'A', startResi: 55, endResi: 70 },
    ],
  },
  {
    id: 'der_f_1',
    name: 'Der f 1',
    species: 'Dermatophagoides farinae',
    pdbId: '1DF1',
    uniprotId: 'P16311',
    molecularRole: 'Cisteína proteasa homóloga a Der p 1 (~81% identidad); biomarcador Δ₁₅w clave.',
    latamPrevalence: 'Alta reactividad cruzada con Der p 1 en zonas urbanas húmedas.',
    sequence:
      'TSACRINSVNVPSELDLRSLRTVTPIRMQGGCGSCWAFSGVAATESAYLAYRNTSLDLSEQELVDCASQHGCHGDTIPRGIEYIQQNGVVEERSYPYVAREQRCRRPNSQHYGISNYCQIYPPDVKQIREALTQTHTAIAVIIGIKDLRAFQHYDGRTIIQHDNGYQPNYHAVNIVGYGSTQGVDYWIVRNSWDTTWGDSGYGYFQAGNNLMMIEQYPYVVIM',
  },
  {
    id: 'der_p_2',
    name: 'Der p 2',
    species: 'Dermatophagoides pteronyssinus',
    pdbId: '1POA',
    uniprotId: 'P49279',
    molecularRole: 'Mimetismo estructural con MD-2 (co-receptor TLR4); amplifica respuesta innata.',
    latamPrevalence: '70-85% sensibilización conjunta con Der p 1.',
    sequence:
      'DQVDVKDCANHEIKKVLVPGCHGSEPCIIHRGKPFQLEAVFEANQNTKTAKIEIKASIDGLEVDVPGIDPNACHYMKCPLVKGQQYDIKYTWNVPKIAPKSENVVVTVKVMGDDGVLACAIATHAKIRD',
  },
  {
    id: 'der_p_7',
    name: 'Der p 7',
    species: 'Dermatophagoides pteronyssinus',
    pdbId: '1K6U',
    uniprotId: 'P49273',
    molecularRole: 'Proteína de unión lipídica (homóloga a BPI/LBP); relevante en perfil CRD oculto.',
    latamPrevalence: '30-46% de sensibilización; frecuentemente omitida en paneles estándar.',
    sequence:
      'DPIHYDKITEEINKAVDEAVAAIEKSETFDPMKVPDHSDKFERHIGIIDLKGELDMRNIQVRGLKQMKRVGDANVKSEDGVVKAHLLVGVHDDVVSMEYDLAYKLGDLHPNTHVISDIQDFVVELSLEVSEEGNMTLTSFEVRQFANVVNHIGGLSILDPIFAVLSDVLTAIFQDTVRAEMTKVLAPAFKKELERNNQ',
  },
  {
    id: 'g_protein_1gp2',
    name: 'Proteína G (Subunidad α)',
    species: 'Control de mimetismo (1GP2)',
    pdbId: '1GP2',
    uniprotId: 'P63096',
    molecularRole: 'Referencia estructural del notebook 03_VerAlergenos para análisis de superposición con Der p 1.',
    latamPrevalence: 'Control de señalización Th2/quimiotaxis.',
    sequence:
      'MGCTLSAEDKAAVERSKMIDRNLREDGEKAAREVKLLLLGAGESGKSTIVKQMKIIHEAGYSEEECKQYKAVVYSNTIQSIIAIIRAMGRLKIDFGDSARADDARQLFVLAGAAEEGFMTAELAGVIKRLWKDSGVQACFNRSREYQLNDSAAYYLNDLDRIAQPNYIPTQQDVLRTRVKTTGIVETHFTFKDLHFKMFDVGGQRSERKKWIHCFEGVTAIIFCVALSDYDLVLAEDEEMNRMHESMKLFDSICNNKWFTDTSIILFLNKKDLFEEKIKKSPLTICYPEYAGSNTYEEAAAYIQCQFEDLNKRKDTKEIYTHFTCATDTKNVQFVFDAVTDVIIKNNLKDCGLF',
  },
];

/** Alelos HLA-DR frecuentes en América Latina utilizados en el predictor de epítopos. */
export const LATAM_HLA_ALLELES: HlaAlleleLatam[] = [
  {
    allele: 'HLA-DRB1*04:07',
    frequencyLatam: '12.4% - 19.8%',
    populations: 'Mestizos Andinos, México, Colombia',
    notes: 'Alta prevalencia en poblaciones mestizas latinoamericanas; ausente en paneles europeos estándar.',
  },
  {
    allele: 'HLA-DRB1*08:02',
    frequencyLatam: '8.5% - 15.2%',
    populations: 'Perú, Bolivia, Chile, Mesoamérica',
    notes: 'Alelo de presentación antigénica diferenciado para epítopos de Der p 23.',
  },
  {
    allele: 'HLA-DRB1*14:06',
    frequencyLatam: '5.1% - 11.4%',
    populations: 'Cono Sur y Región Amazónica',
    notes: 'Presenta restricción particular para péptidos hidrofóbicos de Der p 1.',
  },
  {
    allele: 'HLA-DRB1*01:01',
    frequencyLatam: '6.0% - 9.5%',
    populations: 'Cosmopolita / Brasil / Argentina',
    notes: 'Referencia de validación IEDB para péptidos tolerogénicos.',
  },
  {
    allele: 'HLA-DRB1*04:01',
    frequencyLatam: '4.2% - 8.1%',
    populations: 'Uruguay, Argentina, Chile',
    notes: 'Alelo control de afinidad en notebooks de AllerCure.',
  },
];

/** Péptidos tolerogénicos de alta prioridad identificados en los notebooks y literatura. */
export const PRIORITY_PEPTIDES: PriorityPeptide[] = [
  {
    peptide: 'CPSRFGYFADPKDPH',
    allergen: 'Der p 23',
    ic50Drb1_0101: 1.2,
    ic50Drb1_0401: 0.8,
    ic50Drb1_0407: 2.4,
    conservationLatam: '98.5% conservado',
    mechanism: 'Inducción preferencial de Treg FoxP3+ sin entrecruzamiento de IgE en mastocitos',
  },
  {
    peptide: 'CPGNTRWNEDEETCT',
    allergen: 'Der p 23',
    ic50Drb1_0101: 5.5,
    ic50Drb1_0401: 2.1,
    ic50Drb1_0407: 4.3,
    conservationLatam: '100% en cepas LATAM',
    mechanism: 'Péptido conservado con alta cobertura poblacional HLA-DR LATAM',
  },
  {
    peptide: 'CHGSEPCIIHRGKPF',
    allergen: 'Der p 2',
    ic50Drb1_0101: 7.8,
    ic50Drb1_0401: 6.4,
    ic50Drb1_0407: 8.9,
    conservationLatam: '94.0% conservado',
    mechanism: 'Desviación hacia IgG4 bloqueadora con baja unión a FcεRI',
  },
];

/** Loci genómicos disponibles por defecto en el diseñador CRISPR-Cas9. */
export const CRISPR_TARGET_LOCI: CrisprTargetLocus[] = [
  {
    id: 's_epsilon',
    name: 'Región de cambio Sε (Locus IgH)',
    targetGene: 'IGHE Switch Region',
    rationale: 'Bloquea la recombinación de cambio de isotipo hacia IgE en células B.',
    sequence:
      'GGGCTAGCTAGCTAGCTAGCTGATCGATCGATCGCGATCGATCGATCGATCGATCGGGGAGCTGGGCTGGGGCTGAGCTGAGCTGAGGCTGGGGCTGAGCTGGGCTGAGCTGAGG',
  },
  {
    id: 'bcl2_llpc',
    name: 'Promotor / Exón 1 BCL2 (Supervivencia LLPC)',
    targetGene: 'BCL2',
    rationale: 'Sensibiliza células plasmáticas IgE+ de vida larga (LLPC) a apoptosis.',
    sequence:
      'ATGGCGCACGCTGGGAGAACAGGGTACGATAACCGGGAGATAGTGATGAAGTACATCCATTATAAGCTGTCGCAGAGGGGCTACGAGTGGGATGCGGGAGATGTGGGCGCCGCGCCCCCGGGG',
  },
  {
    id: 'il4_gata3',
    name: 'Eje pro-Th2 (IL-4 / GATA-3)',
    targetGene: 'IL4 / GATA3',
    rationale: 'Atenúa la diferenciación Th2 persistente que sostiene la respuesta alérgica.',
    sequence:
      'ATGGGTCTCACCTCCCAACTGCTTCCCCCTCTGTTCTTCCTGCTAGCATGTGCCGGCAACTTTGTCCACGGACACAAGTGCGATATCACCTTACAGGAGATCATCAAAACTTTGAACAGCCTCACAGAGCAGAAGACTCTGTGCACCGAGTTGACCGTAACAGACATCTTTGCTGCCTCC',
  },
];

/** Valores iniciales para el explorador de APIs externas (PubChem y Rfam). */
export const DATASETS_EXPLORER_CONFIG = {
  /** ID de familia Rfam por defecto (formato RF + 5 dígitos). */
  defaultRfamId: 'RF00360',
  /** Nombre del compuesto químico inicial en PubChem (en inglés). */
  defaultPubchemCompound: 'navitoclax',
  /** Botones de acceso rápido para compuestos relevantes en alergia/senólisis. */
  pubchemPresets: ['navitoclax', 'aspirin', 'cetirizine', 'montelukast'],
};
