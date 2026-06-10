import fs from 'fs';
import path from 'path';

const dirs = ['app', 'components'];

const replacements = [
  // Paths
  { from: /\/petani\//g, to: '/umkm/' },
  { from: /\/api\/petani\//g, to: '/api/umkm/' },
  
  // Texts
  { from: /\bPetani\b/g, to: 'Pengusaha' },
  { from: /\bpetani\b/g, to: 'pengusaha' },
  { from: /\bPertanian\b/g, to: 'Bisnis UMKM' },
  { from: /\bpertanian\b/g, to: 'bisnis UMKM' },
  { from: /\bAgriculture\b/gi, to: 'UMKM' },
  { from: /\bagriculture\b/gi, to: 'umkm' },
  { from: /\bLahan\b/g, to: 'Tempat Usaha' },
  { from: /\blahan\b/g, to: 'tempat usaha' },
  { from: /\bPanen\b/g, to: 'Penyelesaian' },
  { from: /\bpanen\b/g, to: 'penyelesaian' },
  { from: /\bFarm\b/g, to: 'Bisnis' },
  { from: /\bfarm\b/g, to: 'bisnis' },
  { from: /\bFarmer\b/g, to: 'Pengusaha' },
  { from: /\bfarmer\b/g, to: 'pengusaha' }
];

function processFile(filePath: string) {
  if (!filePath.endsWith('.tsx') && !filePath.endsWith('.ts')) return;
  
  let content = fs.readFileSync(filePath, 'utf8');
  let original = content;
  
  for (const { from, to } of replacements) {
    content = content.replace(from, to);
  }
  
  if (content !== original) {
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`Updated: ${filePath}`);
  }
}

function walkDir(dir: string) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      walkDir(fullPath);
    } else {
      processFile(fullPath);
    }
  }
}

dirs.forEach(dir => {
  const fullPath = path.resolve(process.cwd(), dir);
  if (fs.existsSync(fullPath)) {
    walkDir(fullPath);
  }
});

console.log('Terminology replacement complete.');
