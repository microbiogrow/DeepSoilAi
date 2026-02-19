// Grid utility functions for the renderer process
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

export const navigateGridPosition = (direction: 'up' | 'down' | 'left' | 'right', currentPos: string): string => {
  const row = currentPos.charCodeAt(0) - 64; // A=1, B=2, etc.
  const col = parseInt(currentPos.slice(1));
  
  let newRow = row;
  let newCol = col;
  
  switch (direction) {
    case 'up':
      newRow = Math.max(1, row - 1);
      break;
    case 'down':
      newRow = Math.min(5, row + 1);
      break;
    case 'left':
      newCol = Math.max(1, col - 1);
      break;
    case 'right':
      newCol = Math.min(5, col + 1);
      break;
  }
  
  return `${String.fromCharCode(64 + newRow)}${newCol}`;
}; 