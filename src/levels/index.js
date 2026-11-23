import { flowLevels } from './flow.js';
import { supportLevels } from './support.js';
import { chaseLevels } from './chase.js';
import { machineLevels } from './machines.js';
import { combinedLevels } from './combined.js';

export const expandedLevels = [...flowLevels,...supportLevels,...chaseLevels,...machineLevels,...combinedLevels];
