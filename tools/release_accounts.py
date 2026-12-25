"""Build the verified-email account Worker. No upload unless --deploy is explicit."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from check_private import binding, build_account, root

NAME = 'magangkuy-accounts'
ORIGIN = f'https://{NAME}.mlar.workers.dev'
DEMO = 'https://magangkuy-staging.mlar.workers.dev'


def account_config(foundation, drive, variables):
    enabled = ('AUTH_ENABLED', 'PERSONAL_ENABLED', 'CATALOG_ENABLED', 'CAMPUS_ENABLED', 'PARTNER_ENABLED')
    if (variables.get('APP_ORIGIN') != ORIGIN or
            any(variables.get(flag) != 'true' for flag in enabled) or
            any(v != 'false' for k, v in variables.items() if k.endswith('_ENABLED') and
                k not in enabled)):
        raise SystemExit('Invalid account release policy')
    return {
        'name': NAME, 'workersDev': True, 'previewUrls': False,
        'compatibilityDate': foundation['compatibility_date'],
        'compatibilityFlags': foundation['compatibility_flags'],
        'manifest': {'type': 'complete', 'mainModule': 'accounts.js',
                     'modules': {'accounts.js': {'type': 'esm'}}},
        'assets': {'notFoundHandling': 'single-page-application', 'runWorkerFirst': ['/api', '/api/*']},
        'env': {
            **{k: {'type': 'text', 'value': v} for k, v in variables.items()},
            'HYPERDRIVE': {'type': 'hyperdrive', 'id': drive['id']},
            'API_LIMIT': {'type': 'unsafe:ratelimit', 'namespace_id': '141703',
                          'simple': {'limit': 120, 'period': 60}},
        },
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--deploy', action='store_true')
    args = parser.parse_args()
    subprocess.run(['python3', 'tools/check_security.py'], cwd=root, check=True)
    key = os.environ.get('VITE_CLERK_PUBLISHABLE_KEY', '')
    # Pin the approved development instance, not just the Clerk domain suffix.
    if hashlib.sha256(key.encode()).hexdigest() != '5c631e1dbc50fb920a109dbc4269e03b3f2da033c6dba5a6bcdeb5b24d25ce59':
        raise SystemExit('Unexpected Clerk instance')
    drives = json.loads(subprocess.check_output(['cf', 'hyperdrive', 'list'], timeout=20))
    drive = binding(drives, 'anztzioepxyiqjyvogik')
    foundation = json.loads((root / 'wrangler.jsonc').read_text())
    with TemporaryDirectory() as folder:
        output = Path(folder) / '.cloudflare/output/v1'
        worker = output / 'workers/default'
        worker.mkdir(parents=True)
        assets = worker / 'assets'
        config = {'vars': {'CATALOG_ENABLED': 'true', 'SENTRY_SAMPLE_RATE': '0'}}
        build_account(config, foundation, assets, key)
        config['vars']['APP_ORIGIN'] = ORIGIN
        (assets / '_redirects').write_text(''.join(
            f'{path} {DEMO}{path.replace("*", ":splat")} 302\n'
            for path in ['/jelajah', '/lowongan/*', '/beranda', '/panduan']))
        (output / 'config.json').write_text(json.dumps({'buildContext': {'mode': 'account', 'isPreview': False}}))
        (worker / 'worker.config.json').write_text(json.dumps(account_config(foundation, drive, config['vars'])))
        subprocess.run(['pnpm', 'exec', 'wrangler', 'deploy', 'apps/api/src/accounts.ts', '--dry-run',
                        '--assets', str(assets), '--outdir', str(worker / 'bundle')], cwd=root,
                       env={**os.environ, 'WRANGLER_SEND_METRICS': 'false'}, check=True, timeout=90)
        command = ['cf', 'deploy', '--prebuilt', '--no-provision']
        subprocess.run([*command, '--dry-run'], cwd=folder, check=True, timeout=90)
        if args.deploy:
            subprocess.run(command, cwd=folder, check=True, timeout=150)
