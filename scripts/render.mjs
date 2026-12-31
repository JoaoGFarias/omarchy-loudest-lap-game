// Plays jobs (see testlib/render.html) in a headless browser without a loudspeaker and hands back the sound as numbers.
import http from 'node:http';
import fs from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
const root = new URL('../', import.meta.url);
const lane = process.env.IN_LANE ? [] : [`${process.env.HOME}/.cache/game-vibes-dev/lane.sh`];
const kind = { js: 'text/javascript', html: 'text/html' };

if (fs.existsSync(`${process.env.HOME}/.cache/game-vibes-dev/QUIET`)) {
  console.error('Quiet time: try again later.');
  process.exit(3);
}

// `each` gets every result as soon as it is there, so that nothing is lost if the run is cut short.
export function render(jobs, { port = 8791 + (process.pid % 500), each = () => {} } = {}) {
  return new Promise((resolve, reject) => {
    const got = {};
    let browser;
    const server = http
      .createServer((q, a) => {
        const url = new URL(q.url, 'http://x');
        if (url.pathname === '/jobs') return a.end(JSON.stringify(jobs));
        if (url.pathname === '/done') {
          const parts = [];
          q.on('data', d => parts.push(d)).on('end', () => {
            a.end();
            const name = url.searchParams.get('name');
            const error = url.searchParams.get('error');
            const raw = Buffer.concat(parts);
            got[name] = error
              ? { error }
              : {
                  cost: Number(url.searchParams.get('cost')),
                  data: new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)),
                };
            each(name, got[name]);
            if (Object.keys(got).length === jobs.length) {
              server.close();
              server.closeAllConnections();
              browser.stdin.end();
              resolve(got);
            }
          });
          return;
        }
        try {
          a.setHeader('content-type', kind[url.pathname.split('.').pop()] ?? 'text/plain');
          a.end(fs.readFileSync(new URL(`.${url.pathname}`, root)));
        } catch {
          a.statusCode = 404;
          a.end();
        }
      })
      .listen(port, '127.0.0.1', () => {
        // The lane is taken (unless whoever called us holds one: IN_LANE=1) for as long as the browser runs: until `read` sees the end of our side.
        {
          const [run, ...rest] = [
            ...lane,
            'nice',
            '-n',
            '19',
            'bash',
            '-c',
            `[ -e ~/.cache/game-vibes-dev/QUIET ] && { echo "Quiet time began while waiting: try again later." >&2; exit 3; }; cd "$(mktemp -d)" && playwright-cli -s=loudest-lap-render open http://127.0.0.1:${port}/testlib/render.html >/dev/null; read -r _; playwright-cli -s=loudest-lap-render close >/dev/null`,
          ];
          browser = spawn(run, rest, { stdio: ['pipe', 'inherit', 'inherit'] });
        }
        browser.on('error', reject);
        browser.on('exit', code => {
          if (code === 3) process.exit(3);
        });
      });
  });
}

export function wav(data, rate = 48000) {
  const b = Buffer.alloc(44 + data.length * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + data.length * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(2, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 4, 28);
  b.writeUInt16LE(4, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(data.length * 2, 40);
  for (let i = 0; i < data.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, data[i])) * 32767), 44 + i * 2);
  return b;
}

// Loudness as broadcasters measure it (EBU R 128), by ffmpeg.
export function loudness(file) {
  const said = execFileSync(
    'bash',
    ['-c', `ffmpeg -nostats -hide_banner -i "$1" -af ebur128=peak=true -f null - 2>&1 | tail -14`, '-', file],
    { encoding: 'utf8' },
  );
  return {
    lufs: Number(/I:\s+(-?[\d.]+|nan)/.exec(said)[1]),
    range: Number(/LRA:\s+(-?[\d.]+|nan)/.exec(said)[1]),
    truePeak: Number(/Peak:\s+(-?[\d.]+|-inf)/.exec(said)[1]),
  };
}
