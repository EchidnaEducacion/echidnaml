'use strict';

const { spawn } = require('child_process');
const electron = require('electron');

const appArgs = process.argv.slice(2);
const electronArgs = process.platform === 'linux'
  ? ['--no-sandbox', '--disable-setuid-sandbox', ...appArgs]
  : appArgs;

const child = spawn(electron, electronArgs, {
  stdio: 'inherit',
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }

  process.exit(code ?? 0);
});

