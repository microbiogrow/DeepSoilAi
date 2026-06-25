// Re-export from the refactored database module.
// All public API is preserved; implementations are now in database/index.ts
// and its repository modules.

export { DatabaseService } from './database/index';
export { isValidGridPosition, getAllGridPositions } from './database/utils';
export type { Sample, Slide, Frame, MediaFile, Analysis } from './database/types';
export { default } from './database/index';

