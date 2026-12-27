import type { SubjectId } from "@/contracts";

/**
 * What each predicted paper covers: chapters with question counts, difficulty mix and expected working time. Counts only,
 * never questions. Generated from the loaded content; regenerate it when a paper's questions change
 * (docs/accelerated-learning/README.md).
 */
export type PaperCoverage = {
  subject: SubjectId;
  difficulty: { easy: number; medium: number; hard: number };
  minutes: number;
  /** [chapter segment, name, questions] */
  chapters: [string, string, number][];
}[];

export const PREDICTED_COVERAGE: Record<string, PaperCoverage> = {
  "jee-main-2027-predicted-paper-01": [
    {
      subject: "mathematics",
      difficulty: {
        easy: 3,
        medium: 18,
        hard: 4
      },
      minutes: 57,
      chapters: [
        ["co-ordinate-geometry", "Co-ordinate Geometry", 4],
        ["sets-relations-and-functions", "Sets, Relations and Functions", 3],
        ["limit-continuity-and-differentiability", "Limit, Continuity and Differentiability", 2],
        ["statistics-and-probability", "Statistics and Probability", 2],
        ["integral-calculus", "Integral Calculus", 2],
        ["three-dimensional-geometry", "Three Dimensional Geometry", 2],
        ["matrices-and-determinants", "Matrices and Determinants", 2],
        ["complex-numbers-and-quadratic-equations", "Complex Numbers and Quadratic Equations", 2],
        ["vector-algebra", "Vector Algebra", 1],
        ["binomial-theorem-and-its-simple-applications", "Binomial Theorem and its Simple Applications", 1],
        ["trigonometry", "Trigonometry", 1],
        ["sequence-and-series", "Sequence and Series", 1],
        ["differential-equations", "Differential Equations", 1],
        ["permutations-and-combinations", "Permutations and Combinations", 1]
      ]
    },
    {
      subject: "physics",
      difficulty: {
        easy: 10,
        medium: 13,
        hard: 2
      },
      minutes: 51,
      chapters: [
        ["optics", "Optics", 3],
        ["electrostatics", "Electrostatics", 3],
        ["current-electricity", "Current Electricity", 3],
        ["properties-of-solids-and-liquids", "Properties of Solids and Liquids", 2],
        ["rotational-motion", "Rotational Motion", 2],
        ["units-and-measurements", "Units and Measurements", 1],
        ["laws-of-motion", "Laws of Motion", 1],
        ["magnetic-effects-of-current-and-magnetism", "Magnetic Effects of Current and Magnetism", 1],
        ["kinetic-theory-of-gases", "Kinetic Theory of Gases", 1],
        ["kinematics", "Kinematics", 1],
        ["gravitation", "Gravitation", 1],
        ["electromagnetic-induction-and-alternating-currents", "Electromagnetic Induction and Alternating Currents", 1],
        ["atoms-and-nuclei", "Atoms and Nuclei", 1],
        ["electronic-devices", "Electronic Devices", 1],
        ["dual-nature-of-matter-and-radiation", "Dual Nature of Matter and Radiation", 1],
        ["oscillations-and-waves", "Oscillations and Waves", 1],
        ["thermodynamics", "Thermodynamics", 1]
      ]
    },
    {
      subject: "chemistry",
      difficulty: {
        easy: 9,
        medium: 14,
        hard: 2
      },
      minutes: 46,
      chapters: [
        ["co-ordination-compounds", "Co-ordination Compounds", 2],
        ["chemical-bonding-and-molecular-structure", "Chemical Bonding and Molecular Structure", 2],
        ["equilibrium", "Equilibrium", 2],
        ["some-basic-principles-of-organic-chemistry", "Some Basic Principles of Organic Chemistry", 2],
        ["organic-compounds-containing-oxygen", "Organic Compounds Containing Oxygen", 2],
        ["redox-reactions-and-electrochemistry", "Redox Reactions and Electrochemistry", 2],
        ["atomic-structure", "Atomic Structure", 1],
        ["solutions", "Solutions", 1],
        ["classification-of-elements-and-periodicity-in-properties", "Classification of Elements and Periodicity in Properties", 1],
        ["hydrocarbons", "Hydrocarbons", 1],
        ["p-block-elements", "p-Block Elements", 1],
        ["organic-compounds-containing-nitrogen", "Organic Compounds Containing Nitrogen", 1],
        ["d-and-f-block-elements", "d- and f-Block Elements", 1],
        ["biomolecules", "Biomolecules", 1],
        ["principles-related-to-practical-chemistry", "Principles Related to Practical Chemistry", 1],
        ["some-basic-concepts-in-chemistry", "Some Basic Concepts in Chemistry", 1],
        ["chemical-thermodynamics", "Chemical Thermodynamics", 1],
        ["chemical-kinetics", "Chemical Kinetics", 1],
        ["purification-and-characterisation-of-organic-compounds", "Purification and Characterisation of Organic Compounds", 1]
      ]
    }
  ],
  "jee-main-2027-predicted-paper-02": [
    {
      subject: "mathematics",
      difficulty: {
        easy: 3,
        medium: 19,
        hard: 3
      },
      minutes: 61,
      chapters: [
        ["co-ordinate-geometry", "Co-ordinate Geometry", 3],
        ["integral-calculus", "Integral Calculus", 3],
        ["sequence-and-series", "Sequence and Series", 2],
        ["vector-algebra", "Vector Algebra", 2],
        ["complex-numbers-and-quadratic-equations", "Complex Numbers and Quadratic Equations", 2],
        ["three-dimensional-geometry", "Three Dimensional Geometry", 2],
        ["matrices-and-determinants", "Matrices and Determinants", 2],
        ["limit-continuity-and-differentiability", "Limit, Continuity and Differentiability", 2],
        ["differential-equations", "Differential Equations", 2],
        ["sets-relations-and-functions", "Sets, Relations and Functions", 1],
        ["statistics-and-probability", "Statistics and Probability", 1],
        ["trigonometry", "Trigonometry", 1],
        ["binomial-theorem-and-its-simple-applications", "Binomial Theorem and its Simple Applications", 1],
        ["permutations-and-combinations", "Permutations and Combinations", 1]
      ]
    },
    {
      subject: "physics",
      difficulty: {
        easy: 10,
        medium: 14,
        hard: 1
      },
      minutes: 48,
      chapters: [
        ["optics", "Optics", 3],
        ["properties-of-solids-and-liquids", "Properties of Solids and Liquids", 2],
        ["electrostatics", "Electrostatics", 2],
        ["oscillations-and-waves", "Oscillations and Waves", 2],
        ["magnetic-effects-of-current-and-magnetism", "Magnetic Effects of Current and Magnetism", 2],
        ["electromagnetic-induction-and-alternating-currents", "Electromagnetic Induction and Alternating Currents", 2],
        ["atoms-and-nuclei", "Atoms and Nuclei", 2],
        ["units-and-measurements", "Units and Measurements", 1],
        ["rotational-motion", "Rotational Motion", 1],
        ["current-electricity", "Current Electricity", 1],
        ["laws-of-motion", "Laws of Motion", 1],
        ["thermodynamics", "Thermodynamics", 1],
        ["electronic-devices", "Electronic Devices", 1],
        ["electromagnetic-waves", "Electromagnetic Waves", 1],
        ["dual-nature-of-matter-and-radiation", "Dual Nature of Matter and Radiation", 1],
        ["kinematics", "Kinematics", 1],
        ["work-energy-and-power", "Work, Energy and Power", 1]
      ]
    },
    {
      subject: "chemistry",
      difficulty: {
        easy: 9,
        medium: 14,
        hard: 2
      },
      minutes: 45,
      chapters: [
        ["atomic-structure", "Atomic Structure", 2],
        ["organic-compounds-containing-oxygen", "Organic Compounds Containing Oxygen", 2],
        ["d-and-f-block-elements", "d- and f-Block Elements", 2],
        ["co-ordination-compounds", "Co-ordination Compounds", 2],
        ["hydrocarbons", "Hydrocarbons", 2],
        ["chemical-thermodynamics", "Chemical Thermodynamics", 2],
        ["redox-reactions-and-electrochemistry", "Redox Reactions and Electrochemistry", 2],
        ["classification-of-elements-and-periodicity-in-properties", "Classification of Elements and Periodicity in Properties", 1],
        ["equilibrium", "Equilibrium", 1],
        ["p-block-elements", "p-Block Elements", 1],
        ["some-basic-principles-of-organic-chemistry", "Some Basic Principles of Organic Chemistry", 1],
        ["biomolecules", "Biomolecules", 1],
        ["organic-compounds-containing-nitrogen", "Organic Compounds Containing Nitrogen", 1],
        ["chemical-bonding-and-molecular-structure", "Chemical Bonding and Molecular Structure", 1],
        ["organic-compounds-containing-halogens", "Organic Compounds Containing Halogens", 1],
        ["purification-and-characterisation-of-organic-compounds", "Purification and Characterisation of Organic Compounds", 1],
        ["some-basic-concepts-in-chemistry", "Some Basic Concepts in Chemistry", 1],
        ["chemical-kinetics", "Chemical Kinetics", 1]
      ]
    }
  ],
  "jee-main-2027-predicted-paper-03": [
    {
      subject: "mathematics",
      difficulty: {
        easy: 3,
        medium: 19,
        hard: 3
      },
      minutes: 58,
      chapters: [
        ["co-ordinate-geometry", "Co-ordinate Geometry", 4],
        ["integral-calculus", "Integral Calculus", 3],
        ["sets-relations-and-functions", "Sets, Relations and Functions", 2],
        ["limit-continuity-and-differentiability", "Limit, Continuity and Differentiability", 2],
        ["trigonometry", "Trigonometry", 2],
        ["three-dimensional-geometry", "Three Dimensional Geometry", 2],
        ["statistics-and-probability", "Statistics and Probability", 2],
        ["sequence-and-series", "Sequence and Series", 2],
        ["complex-numbers-and-quadratic-equations", "Complex Numbers and Quadratic Equations", 1],
        ["vector-algebra", "Vector Algebra", 1],
        ["differential-equations", "Differential Equations", 1],
        ["matrices-and-determinants", "Matrices and Determinants", 1],
        ["permutations-and-combinations", "Permutations and Combinations", 1],
        ["binomial-theorem-and-its-simple-applications", "Binomial Theorem and its Simple Applications", 1]
      ]
    },
    {
      subject: "physics",
      difficulty: {
        easy: 10,
        medium: 13,
        hard: 2
      },
      minutes: 53,
      chapters: [
        ["properties-of-solids-and-liquids", "Properties of Solids and Liquids", 3],
        ["optics", "Optics", 2],
        ["units-and-measurements", "Units and Measurements", 2],
        ["electrostatics", "Electrostatics", 2],
        ["rotational-motion", "Rotational Motion", 2],
        ["electromagnetic-waves", "Electromagnetic Waves", 1],
        ["current-electricity", "Current Electricity", 1],
        ["magnetic-effects-of-current-and-magnetism", "Magnetic Effects of Current and Magnetism", 1],
        ["kinematics", "Kinematics", 1],
        ["laws-of-motion", "Laws of Motion", 1],
        ["electromagnetic-induction-and-alternating-currents", "Electromagnetic Induction and Alternating Currents", 1],
        ["oscillations-and-waves", "Oscillations and Waves", 1],
        ["thermodynamics", "Thermodynamics", 1],
        ["atoms-and-nuclei", "Atoms and Nuclei", 1],
        ["electronic-devices", "Electronic Devices", 1],
        ["gravitation", "Gravitation", 1],
        ["kinetic-theory-of-gases", "Kinetic Theory of Gases", 1],
        ["dual-nature-of-matter-and-radiation", "Dual Nature of Matter and Radiation", 1],
        ["work-energy-and-power", "Work, Energy and Power", 1]
      ]
    },
    {
      subject: "chemistry",
      difficulty: {
        easy: 9,
        medium: 14,
        hard: 2
      },
      minutes: 46,
      chapters: [
        ["some-basic-principles-of-organic-chemistry", "Some Basic Principles of Organic Chemistry", 2],
        ["co-ordination-compounds", "Co-ordination Compounds", 2],
        ["organic-compounds-containing-oxygen", "Organic Compounds Containing Oxygen", 2],
        ["chemical-kinetics", "Chemical Kinetics", 2],
        ["organic-compounds-containing-nitrogen", "Organic Compounds Containing Nitrogen", 2],
        ["redox-reactions-and-electrochemistry", "Redox Reactions and Electrochemistry", 2],
        ["hydrocarbons", "Hydrocarbons", 1],
        ["atomic-structure", "Atomic Structure", 1],
        ["chemical-bonding-and-molecular-structure", "Chemical Bonding and Molecular Structure", 1],
        ["chemical-thermodynamics", "Chemical Thermodynamics", 1],
        ["p-block-elements", "p-Block Elements", 1],
        ["solutions", "Solutions", 1],
        ["organic-compounds-containing-halogens", "Organic Compounds Containing Halogens", 1],
        ["purification-and-characterisation-of-organic-compounds", "Purification and Characterisation of Organic Compounds", 1],
        ["d-and-f-block-elements", "d- and f-Block Elements", 1],
        ["classification-of-elements-and-periodicity-in-properties", "Classification of Elements and Periodicity in Properties", 1],
        ["biomolecules", "Biomolecules", 1],
        ["equilibrium", "Equilibrium", 1],
        ["some-basic-concepts-in-chemistry", "Some Basic Concepts in Chemistry", 1]
      ]
    }
  ],
  "jee-main-2027-predicted-paper-04": [
    {
      subject: "mathematics",
      difficulty: {
        easy: 3,
        medium: 18,
        hard: 4
      },
      minutes: 64,
      chapters: [
        ["co-ordinate-geometry", "Co-ordinate Geometry", 4],
        ["integral-calculus", "Integral Calculus", 3],
        ["sets-relations-and-functions", "Sets, Relations and Functions", 2],
        ["complex-numbers-and-quadratic-equations", "Complex Numbers and Quadratic Equations", 2],
        ["limit-continuity-and-differentiability", "Limit, Continuity and Differentiability", 2],
        ["matrices-and-determinants", "Matrices and Determinants", 2],
        ["trigonometry", "Trigonometry", 2],
        ["three-dimensional-geometry", "Three Dimensional Geometry", 2],
        ["statistics-and-probability", "Statistics and Probability", 1],
        ["vector-algebra", "Vector Algebra", 1],
        ["sequence-and-series", "Sequence and Series", 1],
        ["binomial-theorem-and-its-simple-applications", "Binomial Theorem and its Simple Applications", 1],
        ["differential-equations", "Differential Equations", 1],
        ["permutations-and-combinations", "Permutations and Combinations", 1]
      ]
    },
    {
      subject: "physics",
      difficulty: {
        easy: 10,
        medium: 13,
        hard: 2
      },
      minutes: 50,
      chapters: [
        ["optics", "Optics", 3],
        ["units-and-measurements", "Units and Measurements", 2],
        ["electrostatics", "Electrostatics", 2],
        ["properties-of-solids-and-liquids", "Properties of Solids and Liquids", 2],
        ["rotational-motion", "Rotational Motion", 2],
        ["oscillations-and-waves", "Oscillations and Waves", 2],
        ["current-electricity", "Current Electricity", 1],
        ["atoms-and-nuclei", "Atoms and Nuclei", 1],
        ["kinematics", "Kinematics", 1],
        ["magnetic-effects-of-current-and-magnetism", "Magnetic Effects of Current and Magnetism", 1],
        ["electromagnetic-induction-and-alternating-currents", "Electromagnetic Induction and Alternating Currents", 1],
        ["electronic-devices", "Electronic Devices", 1],
        ["work-energy-and-power", "Work, Energy and Power", 1],
        ["gravitation", "Gravitation", 1],
        ["thermodynamics", "Thermodynamics", 1],
        ["kinetic-theory-of-gases", "Kinetic Theory of Gases", 1],
        ["dual-nature-of-matter-and-radiation", "Dual Nature of Matter and Radiation", 1],
        ["electromagnetic-waves", "Electromagnetic Waves", 1]
      ]
    },
    {
      subject: "chemistry",
      difficulty: {
        easy: 9,
        medium: 14,
        hard: 2
      },
      minutes: 44,
      chapters: [
        ["some-basic-principles-of-organic-chemistry", "Some Basic Principles of Organic Chemistry", 3],
        ["redox-reactions-and-electrochemistry", "Redox Reactions and Electrochemistry", 2],
        ["organic-compounds-containing-oxygen", "Organic Compounds Containing Oxygen", 2],
        ["co-ordination-compounds", "Co-ordination Compounds", 2],
        ["hydrocarbons", "Hydrocarbons", 2],
        ["equilibrium", "Equilibrium", 2],
        ["chemical-bonding-and-molecular-structure", "Chemical Bonding and Molecular Structure", 1],
        ["biomolecules", "Biomolecules", 1],
        ["classification-of-elements-and-periodicity-in-properties", "Classification of Elements and Periodicity in Properties", 1],
        ["d-and-f-block-elements", "d- and f-Block Elements", 1],
        ["organic-compounds-containing-halogens", "Organic Compounds Containing Halogens", 1],
        ["p-block-elements", "p-Block Elements", 1],
        ["organic-compounds-containing-nitrogen", "Organic Compounds Containing Nitrogen", 1],
        ["atomic-structure", "Atomic Structure", 1],
        ["some-basic-concepts-in-chemistry", "Some Basic Concepts in Chemistry", 1],
        ["chemical-thermodynamics", "Chemical Thermodynamics", 1],
        ["solutions", "Solutions", 1],
        ["chemical-kinetics", "Chemical Kinetics", 1]
      ]
    }
  ],
  "jee-main-2027-predicted-paper-05": [
    {
      subject: "mathematics",
      difficulty: {
        easy: 3,
        medium: 18,
        hard: 4
      },
      minutes: 59,
      chapters: [
        ["co-ordinate-geometry", "Co-ordinate Geometry", 4],
        ["limit-continuity-and-differentiability", "Limit, Continuity and Differentiability", 3],
        ["matrices-and-determinants", "Matrices and Determinants", 2],
        ["statistics-and-probability", "Statistics and Probability", 2],
        ["integral-calculus", "Integral Calculus", 2],
        ["sequence-and-series", "Sequence and Series", 2],
        ["sets-relations-and-functions", "Sets, Relations and Functions", 2],
        ["binomial-theorem-and-its-simple-applications", "Binomial Theorem and its Simple Applications", 2],
        ["trigonometry", "Trigonometry", 1],
        ["complex-numbers-and-quadratic-equations", "Complex Numbers and Quadratic Equations", 1],
        ["three-dimensional-geometry", "Three Dimensional Geometry", 1],
        ["permutations-and-combinations", "Permutations and Combinations", 1],
        ["differential-equations", "Differential Equations", 1],
        ["vector-algebra", "Vector Algebra", 1]
      ]
    },
    {
      subject: "physics",
      difficulty: {
        easy: 10,
        medium: 13,
        hard: 2
      },
      minutes: 50,
      chapters: [
        ["optics", "Optics", 3],
        ["electrostatics", "Electrostatics", 2],
        ["properties-of-solids-and-liquids", "Properties of Solids and Liquids", 2],
        ["rotational-motion", "Rotational Motion", 2],
        ["atoms-and-nuclei", "Atoms and Nuclei", 2],
        ["magnetic-effects-of-current-and-magnetism", "Magnetic Effects of Current and Magnetism", 2],
        ["current-electricity", "Current Electricity", 1],
        ["oscillations-and-waves", "Oscillations and Waves", 1],
        ["kinematics", "Kinematics", 1],
        ["units-and-measurements", "Units and Measurements", 1],
        ["electromagnetic-induction-and-alternating-currents", "Electromagnetic Induction and Alternating Currents", 1],
        ["electronic-devices", "Electronic Devices", 1],
        ["work-energy-and-power", "Work, Energy and Power", 1],
        ["gravitation", "Gravitation", 1],
        ["thermodynamics", "Thermodynamics", 1],
        ["kinetic-theory-of-gases", "Kinetic Theory of Gases", 1],
        ["laws-of-motion", "Laws of Motion", 1],
        ["electromagnetic-waves", "Electromagnetic Waves", 1]
      ]
    },
    {
      subject: "chemistry",
      difficulty: {
        easy: 9,
        medium: 14,
        hard: 2
      },
      minutes: 44,
      chapters: [
        ["some-basic-principles-of-organic-chemistry", "Some Basic Principles of Organic Chemistry", 3],
        ["redox-reactions-and-electrochemistry", "Redox Reactions and Electrochemistry", 2],
        ["organic-compounds-containing-oxygen", "Organic Compounds Containing Oxygen", 2],
        ["classification-of-elements-and-periodicity-in-properties", "Classification of Elements and Periodicity in Properties", 2],
        ["chemical-thermodynamics", "Chemical Thermodynamics", 2],
        ["atomic-structure", "Atomic Structure", 1],
        ["chemical-bonding-and-molecular-structure", "Chemical Bonding and Molecular Structure", 1],
        ["co-ordination-compounds", "Co-ordination Compounds", 1],
        ["hydrocarbons", "Hydrocarbons", 1],
        ["biomolecules", "Biomolecules", 1],
        ["equilibrium", "Equilibrium", 1],
        ["organic-compounds-containing-nitrogen", "Organic Compounds Containing Nitrogen", 1],
        ["principles-related-to-practical-chemistry", "Principles Related to Practical Chemistry", 1],
        ["organic-compounds-containing-halogens", "Organic Compounds Containing Halogens", 1],
        ["d-and-f-block-elements", "d- and f-Block Elements", 1],
        ["p-block-elements", "p-Block Elements", 1],
        ["chemical-kinetics", "Chemical Kinetics", 1],
        ["some-basic-concepts-in-chemistry", "Some Basic Concepts in Chemistry", 1],
        ["solutions", "Solutions", 1]
      ]
    }
  ],
  "jee-main-2027-predicted-paper-06": [
    {
      subject: "mathematics",
      difficulty: {
        easy: 3,
        medium: 19,
        hard: 3
      },
      minutes: 60,
      chapters: [
        ["co-ordinate-geometry", "Co-ordinate Geometry", 3],
        ["integral-calculus", "Integral Calculus", 3],
        ["limit-continuity-and-differentiability", "Limit, Continuity and Differentiability", 2],
        ["three-dimensional-geometry", "Three Dimensional Geometry", 2],
        ["matrices-and-determinants", "Matrices and Determinants", 2],
        ["complex-numbers-and-quadratic-equations", "Complex Numbers and Quadratic Equations", 2],
        ["sequence-and-series", "Sequence and Series", 2],
        ["statistics-and-probability", "Statistics and Probability", 2],
        ["vector-algebra", "Vector Algebra", 2],
        ["sets-relations-and-functions", "Sets, Relations and Functions", 1],
        ["trigonometry", "Trigonometry", 1],
        ["differential-equations", "Differential Equations", 1],
        ["binomial-theorem-and-its-simple-applications", "Binomial Theorem and its Simple Applications", 1],
        ["permutations-and-combinations", "Permutations and Combinations", 1]
      ]
    },
    {
      subject: "physics",
      difficulty: {
        easy: 10,
        medium: 13,
        hard: 2
      },
      minutes: 53,
      chapters: [
        ["optics", "Optics", 3],
        ["electrostatics", "Electrostatics", 3],
        ["properties-of-solids-and-liquids", "Properties of Solids and Liquids", 2],
        ["current-electricity", "Current Electricity", 2],
        ["kinematics", "Kinematics", 2],
        ["electromagnetic-induction-and-alternating-currents", "Electromagnetic Induction and Alternating Currents", 2],
        ["rotational-motion", "Rotational Motion", 1],
        ["atoms-and-nuclei", "Atoms and Nuclei", 1],
        ["oscillations-and-waves", "Oscillations and Waves", 1],
        ["magnetic-effects-of-current-and-magnetism", "Magnetic Effects of Current and Magnetism", 1],
        ["units-and-measurements", "Units and Measurements", 1],
        ["electronic-devices", "Electronic Devices", 1],
        ["gravitation", "Gravitation", 1],
        ["thermodynamics", "Thermodynamics", 1],
        ["dual-nature-of-matter-and-radiation", "Dual Nature of Matter and Radiation", 1],
        ["laws-of-motion", "Laws of Motion", 1],
        ["work-energy-and-power", "Work, Energy and Power", 1]
      ]
    },
    {
      subject: "chemistry",
      difficulty: {
        easy: 9,
        medium: 14,
        hard: 2
      },
      minutes: 50,
      chapters: [
        ["chemical-bonding-and-molecular-structure", "Chemical Bonding and Molecular Structure", 2],
        ["d-and-f-block-elements", "d- and f-Block Elements", 2],
        ["co-ordination-compounds", "Co-ordination Compounds", 2],
        ["redox-reactions-and-electrochemistry", "Redox Reactions and Electrochemistry", 2],
        ["some-basic-principles-of-organic-chemistry", "Some Basic Principles of Organic Chemistry", 2],
        ["organic-compounds-containing-oxygen", "Organic Compounds Containing Oxygen", 2],
        ["biomolecules", "Biomolecules", 2],
        ["atomic-structure", "Atomic Structure", 1],
        ["classification-of-elements-and-periodicity-in-properties", "Classification of Elements and Periodicity in Properties", 1],
        ["p-block-elements", "p-Block Elements", 1],
        ["hydrocarbons", "Hydrocarbons", 1],
        ["organic-compounds-containing-halogens", "Organic Compounds Containing Halogens", 1],
        ["organic-compounds-containing-nitrogen", "Organic Compounds Containing Nitrogen", 1],
        ["some-basic-concepts-in-chemistry", "Some Basic Concepts in Chemistry", 1],
        ["equilibrium", "Equilibrium", 1],
        ["chemical-thermodynamics", "Chemical Thermodynamics", 1],
        ["chemical-kinetics", "Chemical Kinetics", 1],
        ["solutions", "Solutions", 1]
      ]
    }
  ]
};
