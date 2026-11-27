import type { Chapter, ExamKind } from '../types';
import { uid } from './util';

const JEE_PHYSICS = [
  'Units & Measurements', 'Kinematics', 'Laws of Motion', 'Work, Energy & Power',
  'Rotational Motion', 'Gravitation', 'Mechanical Properties of Solids',
  'Mechanical Properties of Fluids', 'Thermal Properties of Matter', 'Thermodynamics',
  'Kinetic Theory of Gases', 'Oscillations', 'Waves', 'Electrostatics',
  'Capacitors', 'Current Electricity', 'Moving Charges & Magnetism',
  'Magnetism & Matter', 'Electromagnetic Induction', 'Alternating Current',
  'Electromagnetic Waves', 'Ray Optics', 'Wave Optics', 'Dual Nature of Matter',
  'Atoms & Nuclei', 'Semiconductors & Devices', 'Experimental Physics',
];

const JEE_CHEMISTRY = [
  'Some Basic Concepts of Chemistry', 'Atomic Structure', 'Chemical Bonding & Molecular Structure',
  'States of Matter', 'Thermodynamics', 'Chemical Equilibrium', 'Ionic Equilibrium',
  'Redox Reactions', 'Solutions', 'Electrochemistry', 'Chemical Kinetics',
  'Solid State', 'Surface Chemistry', 'Periodic Table & Periodicity',
  'Hydrogen & s-Block Elements', 'p-Block Elements', 'd & f-Block Elements',
  'Coordination Compounds', 'Metallurgy', 'General Organic Chemistry (GOC)',
  'Isomerism & Stereochemistry', 'Hydrocarbons', 'Haloalkanes & Haloarenes',
  'Alcohols, Phenols & Ethers', 'Aldehydes, Ketones & Carboxylic Acids', 'Amines',
  'Biomolecules', 'Polymers', 'Chemistry in Everyday Life', 'Practical Organic Chemistry',
];

const JEE_MATHS = [
  'Sets, Relations & Functions', 'Complex Numbers', 'Quadratic Equations',
  'Matrices', 'Determinants', 'Permutations & Combinations', 'Binomial Theorem',
  'Sequences & Series', 'Limits & Continuity', 'Differentiability & Methods of Differentiation',
  'Application of Derivatives', 'Indefinite Integration', 'Definite Integration',
  'Area Under Curves', 'Differential Equations', 'Straight Lines', 'Circles',
  'Conic Sections', '3D Geometry', 'Vector Algebra', 'Trigonometry & Identities',
  'Inverse Trigonometric Functions', 'Solution of Triangles', 'Statistics',
  'Probability', 'Mathematical Reasoning',
];

const NEET_PHYSICS = [
  'Units & Measurements', 'Kinematics', 'Laws of Motion', 'Work, Energy & Power',
  'Rotational Motion', 'Gravitation', 'Mechanical Properties of Solids',
  'Mechanical Properties of Fluids', 'Thermal Properties of Matter', 'Thermodynamics',
  'Kinetic Theory of Gases', 'Oscillations', 'Waves', 'Electrostatics',
  'Capacitors', 'Current Electricity', 'Moving Charges & Magnetism',
  'Magnetism & Matter', 'Electromagnetic Induction', 'Alternating Current',
  'Electromagnetic Waves', 'Ray Optics & Optical Instruments', 'Wave Optics',
  'Dual Nature of Radiation & Matter', 'Atoms & Nuclei', 'Semiconductors & Devices',
];

const NEET_CHEMISTRY = [
  'Some Basic Concepts of Chemistry', 'Structure of Atom', 'Classification & Periodicity',
  'Chemical Bonding & Molecular Structure', 'States of Matter', 'Thermodynamics',
  'Equilibrium', 'Redox Reactions', 'Hydrogen', 's-Block Elements',
  'p-Block Elements (Group 13 & 14)', 'p-Block Elements (Group 15-18)',
  'Organic Chemistry: Basic Principles', 'Hydrocarbons', 'Environmental Chemistry',
  'Solid State', 'Solutions', 'Electrochemistry', 'Chemical Kinetics',
  'Surface Chemistry', 'General Principles of Metallurgy', 'd & f-Block Elements',
  'Coordination Compounds', 'Haloalkanes & Haloarenes', 'Alcohols, Phenols & Ethers',
  'Aldehydes, Ketones & Carboxylic Acids', 'Amines', 'Biomolecules', 'Polymers',
  'Chemistry in Everyday Life',
];

const NEET_BIOLOGY = [
  'The Living World', 'Biological Classification', 'Plant Kingdom', 'Animal Kingdom',
  'Morphology of Flowering Plants', 'Anatomy of Flowering Plants',
  'Structural Organisation in Animals', 'Cell: The Unit of Life', 'Biomolecules',
  'Cell Cycle & Cell Division', 'Transport in Plants', 'Mineral Nutrition',
  'Photosynthesis in Higher Plants', 'Respiration in Plants', 'Plant Growth & Development',
  'Digestion & Absorption', 'Breathing & Exchange of Gases', 'Body Fluids & Circulation',
  'Excretory Products & their Elimination', 'Locomotion & Movement',
  'Neural Control & Coordination', 'Chemical Coordination & Integration',
  'Reproduction in Organisms', 'Sexual Reproduction in Flowering Plants',
  'Human Reproduction', 'Reproductive Health', 'Principles of Inheritance & Variation',
  'Molecular Basis of Inheritance', 'Evolution', 'Human Health & Disease',
  'Strategies for Enhancement in Food Production', 'Microbes in Human Welfare',
  'Biotechnology: Principles & Processes', 'Biotechnology & its Applications',
  'Organisms & Populations', 'Ecosystem', 'Biodiversity & Conservation',
  'Environmental Issues', 'Experimental Biology',
];

const catalogFor = (exam: ExamKind, subject: string): string[] => {
  if (exam === 'JEE') {
    if (subject === 'Physics') return JEE_PHYSICS;
    if (subject === 'Chemistry') return JEE_CHEMISTRY;
    return JEE_MATHS;
  }
  if (subject === 'Physics') return NEET_PHYSICS;
  if (subject === 'Chemistry') return NEET_CHEMISTRY;
  return NEET_BIOLOGY;
};

export const subjectsFor = (exam: ExamKind): string[] =>
  exam === 'JEE' ? ['Physics', 'Chemistry', 'Maths'] : ['Physics', 'Chemistry', 'Biology'];

export const buildChapters = (exam: ExamKind): Chapter[] =>
  subjectsFor(exam).flatMap((subject) =>
    catalogFor(exam, subject).map((name) => ({
      id: uid(),
      subject,
      name,
      status: 0 as const,
    })),
  );

export const STATUS_LABELS = ['To Do', 'Doing', 'Done', 'Mastered'] as const;

export const MISTAKE_TYPES = ['Conceptual', 'Calculational', 'Silly mistake', 'Formula forgotten', 'Time management'];
