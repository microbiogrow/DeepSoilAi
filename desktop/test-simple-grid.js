// Test the simplified grid approach
const isValidGridPosition = (position) => {
  return /^[A-E][1-5]$/.test(position);
};

const getAllGridPositions = () => {
  const positions = [];
  for (let row = 1; row <= 5; row++) {
    for (let col = 1; col <= 5; col++) {
      const rowLetter = String.fromCharCode(64 + row);
      positions.push(`${rowLetter}${col}`);
    }
  }
  return positions;
};

console.log('Testing Simplified Grid Approach:');
console.log('isValidGridPosition("A1"):', isValidGridPosition('A1')); // true
console.log('isValidGridPosition("B3"):', isValidGridPosition('B3')); // true
console.log('isValidGridPosition("E5"):', isValidGridPosition('E5')); // true
console.log('isValidGridPosition("F1"):', isValidGridPosition('F1')); // false
console.log('isValidGridPosition("A6"):', isValidGridPosition('A6')); // false

console.log('\nAll grid positions:');
console.log(getAllGridPositions());

console.log('\nExample filename generation:');
const userId = 'user123';
const sampleId = 'sample456';
const slideId = 'slide001';
const gridPosition = 'A1';
const depthLevel = 1;
const mediaNumber = 1;
const mediaType = 'Img';
const fileType = 'jpg';

const filename = `${userId}.${sampleId}.${slideId}.${gridPosition}.${depthLevel}.${mediaType}${mediaNumber.toString().padStart(2, '0')}.${fileType}`;
console.log('Filename:', filename); 