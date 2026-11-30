import { SeedMaterialInput } from './curriculumSeed';
import { A1_READINGS } from './readings/a1Readings';
import { A2_READINGS } from './readings/a2Readings';
import { B1_READINGS } from './readings/b1Readings';
import { B2_READINGS } from './readings/b2Readings';
import { C1_READINGS } from './readings/c1Readings';
import { C2_READINGS } from './readings/c2Readings';

export const ALL_READING_MATERIALS: SeedMaterialInput[] = [
  ...A1_READINGS,
  ...A2_READINGS,
  ...B1_READINGS,
  ...B2_READINGS,
  ...C1_READINGS,
  ...C2_READINGS,
];
