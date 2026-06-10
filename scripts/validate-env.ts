import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

function validateEnv() {
  const envPath = path.resolve(process.cwd(), '.env');
  
  if (!fs.existsSync(envPath)) {
    console.error('❌ .env file not found. Please create one based on .env.example');
    process.exit(1);
  }

  dotenv.config({ path: envPath });

  const requiredVars = [
    'MONGODB_URI',
    'JWT_SECRET',
    'NEXT_PUBLIC_APP_NAME'
  ];

  let missing = false;

  for (const v of requiredVars) {
    if (!process.env[v]) {
      console.error(`❌ Missing required environment variable: ${v}`);
      missing = true;
    }
  }

  if (process.env.MONGODB_URI && !process.env.MONGODB_URI.startsWith('mongodb')) {
    console.error('❌ MONGODB_URI must start with mongodb:// or mongodb+srv://');
    missing = true;
  }

  if (missing) {
    console.error('❌ Environment validation failed.');
    process.exit(1);
  }

  console.log('✅ Environment validation passed.');
}

validateEnv();
