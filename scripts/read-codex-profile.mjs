import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

export async function readCodexProfile() {
  const command = process.platform === 'win32' ? 'codex.exe' : 'codex';
  const child = spawn(command, ['app-server', '--listen', 'stdio://'], {
    stdio: ['pipe', 'pipe', 'ignore'],
  });
  const lines = createInterface({ input: child.stdout });
  const send = message => child.stdin.write(JSON.stringify(message) + '\n');

  try {
    return await new Promise((resolve, reject) => {
      const deadline = setTimeout(() => fail(new Error('Codex profile request timed out')), 15000);
      function fail(error) {
        clearTimeout(deadline);
        reject(error);
      }

      child.once('error', fail);
      child.stdin.once('error', fail);
      child.once('exit', code => fail(new Error('Codex app-server exited with code ' + code)));
      lines.on('line', line => {
        let reply;
        try {
          reply = JSON.parse(line);
        } catch (error) {
          fail(error);
          return;
        }
        if (reply.id !== 0 && reply.id !== 1) return;
        if (reply.error) {
          fail(new Error('Codex profile request failed: ' + reply.error.message));
          return;
        }
        if (reply.id === 0) {
          send({ method: 'initialized', params: {} });
          send({ id: 1, method: 'account/usage/read' });
        } else {
          clearTimeout(deadline);
          resolve(reply.result);
        }
      });
      send({
        id: 0,
        method: 'initialize',
        params: { clientInfo: { name: 'portfolio-token-activity', version: '1.0.0' } },
      });
    });
  } finally {
    lines.close();
    child.stdin.end();
    child.kill();
  }
}
