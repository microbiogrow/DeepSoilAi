// Shared utilities — moved out of the monolith.
import { randomUUID } from 'crypto';

export const isValidGridPosition = (position: string): boolean => {
  return /^[A-E][1-5]$/.test(position);
};

export const getAllGridPositions = (): string[] => {
  const positions: string[] = [];
  for (let row = 1; row <= 5; row++) {
    for (let col = 1; col <= 5; col++) {
      const rowLetter = String.fromCharCode(64 + row);
      positions.push(`${rowLetter}${col}`);
    }
  }
  return positions;
};

export function newId(): string {
  return randomUUID();
}

export function nowISO(): string {
  return new Date().toISOString();
}

export async function generateFileName(params: {
  userId: string;
  sampleId: string;
  slideId: string;
  gridPosition: string;
  depthLevel: number;
  mediaNumber: number;
  mediaType: 'Img' | 'Vid';
  fileType: 'jpg' | 'png' | 'mp4';
  timestamp?: Date;
}): Promise<string> {
  const timestamp = params.timestamp || new Date();
  const timestampStr = timestamp.toISOString()
    .replace(/[-:T.]/g, '')
    .slice(0, 14);

  const components = [
    'DSAI',
    timestampStr,
    params.sampleId,
    params.slideId,
    params.gridPosition,
    `depth${params.depthLevel}`,
  ];

  if (params.mediaNumber > 1) {
    components.push(`media${String(params.mediaNumber).padStart(2, '0')}`);
  }

  return `${components.join('_')}.${params.fileType}`;
}
