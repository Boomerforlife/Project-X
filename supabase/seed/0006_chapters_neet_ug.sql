-- Seed 0006: NEET (UG) chapters (added 2026-12-05).
-- Physics and Chemistry: the 20 + 20 units of the NMC "Syllabus for NEET (UG)-2026" (NTA site, uploads/2026/01/
-- 202601081066816297.pdf). They are word for word the JEE Main units, so the segments match the JEE Main chapters and the
-- keyword rules (apps/api/src/content/chapter-keywords.ts) apply unchanged.
-- Botany and Zoology: the syllabus has 10 Biology units that mix plants and animals, while the paper has a Botany and a
-- Zoology section, so the chapters are the NCERT chapters the units list, each under one of the two. NTA does not split
-- its sections by those lines (NEET 2021's Zoology section asks cell division and molecular biology; NEET 2020 prints
-- one Biology block), so a Biology question's subject follows its chapter, not the section it was printed in.
-- Chapters the NMC dropped from the 2024+ syllabus but earlier papers (2020-2023) asked are kept and say so in their
-- description, so those previous-year questions still have a home.
-- Each subject also gets the hidden "Not yet tagged" chapter (as migration 0028 does for JEE Main): paper-only questions.
-- Idempotent: re-running updates names, order and descriptions, never ids.
insert into chapters (subject_id, slug, segment, name, unit_number, class_level, description, is_active, sort_order)
select s.id, s.slug || '-' || app_private.slugify(v.name), app_private.slugify(v.name), v.name, v.unit::smallint,
       v.class_level::smallint, nullif(v.description, ''), true, v.unit
from (values
  ('neet-ug-physics', 1,  11, 'Units and Measurements', ''),
  ('neet-ug-physics', 2,  11, 'Kinematics', ''),
  ('neet-ug-physics', 3,  11, 'Laws of Motion', ''),
  ('neet-ug-physics', 4,  11, 'Work, Energy and Power', ''),
  ('neet-ug-physics', 5,  11, 'Rotational Motion', ''),
  ('neet-ug-physics', 6,  11, 'Gravitation', ''),
  ('neet-ug-physics', 7,  11, 'Properties of Solids and Liquids', ''),
  ('neet-ug-physics', 8,  11, 'Thermodynamics', ''),
  ('neet-ug-physics', 9,  11, 'Kinetic Theory of Gases', ''),
  ('neet-ug-physics', 10, 11, 'Oscillations and Waves', ''),
  ('neet-ug-physics', 11, 12, 'Electrostatics', ''),
  ('neet-ug-physics', 12, 12, 'Current Electricity', ''),
  ('neet-ug-physics', 13, 12, 'Magnetic Effects of Current and Magnetism', ''),
  ('neet-ug-physics', 14, 12, 'Electromagnetic Induction and Alternating Currents', ''),
  ('neet-ug-physics', 15, 12, 'Electromagnetic Waves', ''),
  ('neet-ug-physics', 16, 12, 'Optics', ''),
  ('neet-ug-physics', 17, 12, 'Dual Nature of Matter and Radiation', ''),
  ('neet-ug-physics', 18, 12, 'Atoms and Nuclei', ''),
  ('neet-ug-physics', 19, 12, 'Electronic Devices', ''),
  ('neet-ug-physics', 20, 12, 'Experimental Skills', ''),
  ('neet-ug-chemistry', 1,  11, 'Some Basic Concepts in Chemistry', ''),
  ('neet-ug-chemistry', 2,  11, 'Atomic Structure', ''),
  ('neet-ug-chemistry', 3,  11, 'Chemical Bonding and Molecular Structure', ''),
  ('neet-ug-chemistry', 4,  11, 'Chemical Thermodynamics', ''),
  ('neet-ug-chemistry', 5,  12, 'Solutions', ''),
  ('neet-ug-chemistry', 6,  11, 'Equilibrium', ''),
  ('neet-ug-chemistry', 7,  12, 'Redox Reactions and Electrochemistry', ''),
  ('neet-ug-chemistry', 8,  12, 'Chemical Kinetics', ''),
  ('neet-ug-chemistry', 9,  11, 'Classification of Elements and Periodicity in Properties', ''),
  ('neet-ug-chemistry', 10, 12, 'p-Block Elements', ''),
  ('neet-ug-chemistry', 11, 12, 'd- and f-Block Elements', ''),
  ('neet-ug-chemistry', 12, 12, 'Co-ordination Compounds', ''),
  ('neet-ug-chemistry', 13, 11, 'Purification and Characterisation of Organic Compounds', ''),
  ('neet-ug-chemistry', 14, 11, 'Some Basic Principles of Organic Chemistry', ''),
  ('neet-ug-chemistry', 15, 11, 'Hydrocarbons', ''),
  ('neet-ug-chemistry', 16, 12, 'Organic Compounds Containing Halogens', ''),
  ('neet-ug-chemistry', 17, 12, 'Organic Compounds Containing Oxygen', ''),
  ('neet-ug-chemistry', 18, 12, 'Organic Compounds Containing Nitrogen', ''),
  ('neet-ug-chemistry', 19, 12, 'Biomolecules', ''),
  ('neet-ug-chemistry', 20, 12, 'Principles Related to Practical Chemistry', ''),
  ('neet-ug-chemistry', 21, 11, 'States of Matter: Gases and Liquids', 'Not in the NEET syllabus from 2024; asked in earlier papers.'),
  ('neet-ug-chemistry', 22, 12, 'The Solid State', 'Not in the NEET syllabus from 2024; asked in earlier papers.'),
  ('neet-ug-chemistry', 23, 12, 'Surface Chemistry', 'Not in the NEET syllabus from 2024; asked in earlier papers.'),
  ('neet-ug-chemistry', 24, 12, 'General Principles and Processes of Isolation of Elements', 'Not in the NEET syllabus from 2024; asked in earlier papers.'),
  ('neet-ug-chemistry', 25, 11, 'Hydrogen', 'Not in the NEET syllabus from 2024; asked in earlier papers.'),
  ('neet-ug-chemistry', 26, 11, 'The s-Block Elements', 'Not in the NEET syllabus from 2024; asked in earlier papers.'),
  ('neet-ug-chemistry', 27, 11, 'Environmental Chemistry', 'Not in the NEET syllabus from 2024; asked in earlier papers.'),
  ('neet-ug-chemistry', 28, 12, 'Polymers', 'Not in the NEET syllabus from 2024; asked in earlier papers.'),
  ('neet-ug-chemistry', 29, 12, 'Chemistry in Everyday Life', 'Not in the NEET syllabus from 2024; asked in earlier papers.'),
  ('neet-ug-botany', 1,  11, 'The Living World', ''),
  ('neet-ug-botany', 2,  11, 'Biological Classification', ''),
  ('neet-ug-botany', 3,  11, 'Plant Kingdom', ''),
  ('neet-ug-botany', 4,  11, 'Morphology of Flowering Plants', ''),
  ('neet-ug-botany', 5,  11, 'Anatomy of Flowering Plants', ''),
  ('neet-ug-botany', 6,  11, 'Cell: The Unit of Life', ''),
  ('neet-ug-botany', 7,  11, 'Cell Cycle and Cell Division', ''),
  ('neet-ug-botany', 8,  11, 'Transport in Plants', 'Not in the NEET syllabus from 2024; asked in earlier papers.'),
  ('neet-ug-botany', 9,  11, 'Mineral Nutrition', 'Not in the NEET syllabus from 2024; asked in earlier papers.'),
  ('neet-ug-botany', 10, 11, 'Photosynthesis in Higher Plants', ''),
  ('neet-ug-botany', 11, 11, 'Respiration in Plants', ''),
  ('neet-ug-botany', 12, 11, 'Plant Growth and Development', ''),
  ('neet-ug-botany', 13, 12, 'Reproduction in Organisms', 'Not in the NEET syllabus from 2024; asked in earlier papers.'),
  ('neet-ug-botany', 14, 12, 'Sexual Reproduction in Flowering Plants', ''),
  ('neet-ug-botany', 15, 12, 'Principles of Inheritance and Variation', ''),
  ('neet-ug-botany', 16, 12, 'Molecular Basis of Inheritance', ''),
  ('neet-ug-botany', 17, 12, 'Strategies for Enhancement in Food Production', 'Not in the NEET syllabus from 2024; asked in earlier papers.'),
  ('neet-ug-botany', 18, 12, 'Microbes in Human Welfare', ''),
  ('neet-ug-botany', 19, 12, 'Organisms and Populations', ''),
  ('neet-ug-botany', 20, 12, 'Ecosystem', ''),
  ('neet-ug-botany', 21, 12, 'Biodiversity and Conservation', ''),
  ('neet-ug-botany', 22, 12, 'Environmental Issues', 'Not in the NEET syllabus from 2024; asked in earlier papers.'),
  ('neet-ug-zoology', 1,  11, 'Animal Kingdom', ''),
  ('neet-ug-zoology', 2,  11, 'Structural Organisation in Animals', ''),
  ('neet-ug-zoology', 3,  11, 'Biomolecules', ''),
  ('neet-ug-zoology', 4,  11, 'Digestion and Absorption', 'Not in the NEET syllabus from 2024; asked in earlier papers.'),
  ('neet-ug-zoology', 5,  11, 'Breathing and Exchange of Gases', ''),
  ('neet-ug-zoology', 6,  11, 'Body Fluids and Circulation', ''),
  ('neet-ug-zoology', 7,  11, 'Excretory Products and their Elimination', ''),
  ('neet-ug-zoology', 8,  11, 'Locomotion and Movement', ''),
  ('neet-ug-zoology', 9,  11, 'Neural Control and Coordination', ''),
  ('neet-ug-zoology', 10, 11, 'Chemical Coordination and Integration', ''),
  ('neet-ug-zoology', 11, 12, 'Human Reproduction', ''),
  ('neet-ug-zoology', 12, 12, 'Reproductive Health', ''),
  ('neet-ug-zoology', 13, 12, 'Evolution', ''),
  ('neet-ug-zoology', 14, 12, 'Human Health and Disease', ''),
  ('neet-ug-zoology', 15, 12, 'Biotechnology: Principles and Processes', ''),
  ('neet-ug-zoology', 16, 12, 'Biotechnology and its Applications', '')
) as v(subject_slug, unit, class_level, name, description)
join subjects s on s.slug = v.subject_slug
on conflict (slug) do update
  set name = excluded.name,
      unit_number = excluded.unit_number,
      class_level = excluded.class_level,
      description = excluded.description,
      sort_order = excluded.sort_order;

insert into chapters (subject_id, slug, segment, name, unit_number, class_level, description, is_active, sort_order)
select s.id, s.slug || '-not-yet-tagged', 'not-yet-tagged', 'Not yet tagged', null, null,
       'Previous-year questions published for full papers only, until a person sets their chapter.', false, 999
  from subjects s join exams e on e.id = s.exam_id
 where e.slug = 'neet-ug'
on conflict (slug) do nothing;
