import { spawn } from 'child_process';
import { join } from 'path';

const server = spawn('npx', ['ts-node-dev', 'src/server.ts'], {
  cwd: join(process.cwd(), 'backend'),
  env: { ...process.env, PORT: '3000' },
  stdio: 'inherit'
});

server.on('close', (code) => {
  console.log(`Server process exited with code ${code}`);
});
