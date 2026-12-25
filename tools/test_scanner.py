"""Run T12 against a foreground ClamAV test fixture, never the live socket."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import time

parser = argparse.ArgumentParser()
parser.add_argument('--worker', action='store_true', help='Include disposable PostgreSQL and workerd')
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
source = Path(os.environ['CLAMAV_DATABASE'])
with tempfile.TemporaryDirectory(prefix='mk-clam-') as tmp:
    folder = Path(tmp)
    db = folder / 'db'
    db.mkdir()
    for name in ('daily', 'main', 'bytecode'):
        for suffix in ('cvd', 'cld'):
            file = source / f'{name}.{suffix}'
            if file.is_file():
                shutil.copyfile(file, db / file.name)
                break
        else:
            raise SystemExit(f'Missing {name} database')
    for signature in source.glob('*.sign'):
        shutil.copyfile(signature, db / signature.name)
    marker = b'MK-TEST-SCANNER-MARKER'.hex()
    (db / 'test.ndb').write_text(f'Magangkuy.Test:0:*:{marker}\n')
    socket = folder / 'clam.sock'
    config = folder / 'clamd.conf'
    config.write_text((root / 'tools/clamd.conf').read_text() +
                      f'LocalSocket {socket}\nDatabaseDirectory {db}\nTemporaryDirectory {folder}\n')
    started = time.monotonic()
    with subprocess.Popen(['clamd', '--config-file', str(config)], env={**os.environ, 'TZ':'UTC'}) as daemon:
        try:
            while not socket.is_socket():
                if daemon.poll() is not None or time.monotonic() - started > 120:
                    raise SystemExit('ClamAV not ready')
                time.sleep(0.2)
            print(f'ClamAV ready in {time.monotonic() - started:.1f}s', flush=True)
            command = (['pnpm', 'test:postgres'] if args.worker else
                       ['pnpm', 'exec', 'vitest', 'run', 'tests/scanner.test.ts', '--reporter=verbose'])
            subprocess.run(command, cwd=root, env={**os.environ, 'MK_TEST_CLAMD': str(socket)},
                           check=True, timeout=240 if args.worker else 60)
        finally:
            daemon.terminate()
            try:
                daemon.wait(timeout=10)
            except subprocess.TimeoutExpired:
                daemon.kill()
