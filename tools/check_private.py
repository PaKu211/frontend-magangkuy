"""Validate a private dry-run against cf metadata. Never create routes or deploy."""
import argparse
import base64
import json
import os
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory

root = Path(__file__).resolve().parents[1]


def binding(drives, project):
    expected = {'host': f'db.{project}.supabase.co', 'port': 5432, 'database': 'postgres',
                'user': 'mk_portal_backend', 'scheme': 'postgres'}
    matches = [drive for drive in drives if drive.get('origin') == expected]
    if len(matches) != 1 or matches[0].get('caching', {}).get('disabled') is not True:
        raise SystemExit('Expected one matching Hyperdrive with caching disabled')
    tls = matches[0].get('mtls')
    if (not isinstance(tls, dict) or tls.get('sslmode') != 'verify-full' or
            not re.fullmatch(r'[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}', str(tls.get('ca_certificate_id')))):
        raise SystemExit('Hyperdrive requires verify-full with a CA certificate')
    identifier = matches[0].get('id')
    if not isinstance(identifier, str) or not re.fullmatch('[0-9a-f]{32}', identifier):
        raise SystemExit('Malformed Hyperdrive ID')
    return {'binding': 'HYPERDRIVE', 'id': identifier}


def development_issuer(key):
    if not re.fullmatch(r'pk_test_[A-Za-z0-9_-]+={0,2}', key):
        raise SystemExit('Clerk development publishable key required')
    try:
        host = base64.b64decode(key[8:] + '=' * (-len(key[8:]) % 4), altchars=b'-_', validate=True).decode('ascii')
    except ValueError:
        raise SystemExit('Invalid Clerk key encoding') from None
    if not re.fullmatch(r'[a-z0-9-]+\.clerk\.accounts\.dev\$', host):
        raise SystemExit('Invalid Clerk development host')
    return 'https://' + host[:-1]


def build_account(config, foundation, assets, key):
    issuer = development_issuer(key)
    config['vars'].update(AUTH_ENABLED='true', PERSONAL_ENABLED='true', CLERK_ISSUER=issuer,
                          APP_ORIGIN='https://accounts.invalid', DOCUMENTS_ENABLED='false',
                          PARTNER_ENABLED='true', CAMPUS_ENABLED='true', IMPORT_ENABLED='false',
                          INTERNAL_DEMO_ENABLED='false')
    config['assets'] = {**foundation['assets'], 'directory': str(assets)}
    env = {**os.environ, 'VITE_CLERK_PUBLISHABLE_KEY': key, 'VITE_PERSONAL_WORKSPACE_ENABLED': 'true',
           'VITE_INTERNAL_DEMO_ENABLED': 'false', 'VITE_CAMPUS_REPORTS_ENABLED': 'true',
           'VITE_SENTRY_SAMPLE_RATE': '0', 'VITE_SENTRY_DSN': ''}
    result = subprocess.run(['pnpm', 'exec', 'vite', 'build', 'apps/web', '--mode', 'account',
                             '--outDir', str(assets)], cwd=root, env=env, capture_output=True, timeout=90)
    if result.returncode or not any(key in f.read_text() for f in (assets / 'assets').glob('*.js')):
        raise SystemExit('Private frontend build failed or missing Clerk')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--account', action='store_true', help='Include Clerk and personal workspace in local dry-run')
    args = parser.parse_args()
    subprocess.run(['python3', 'tools/check_security.py'], cwd=root, check=True)
    foundation = json.loads((root / 'wrangler.jsonc').read_text())
    demo = json.loads((root / 'wrangler.staging.jsonc').read_text())
    source = re.fullmatch(r'https://([a-z0-9]{20})\.supabase\.co', demo['vars']['DEMO_CATALOG_URL'])
    if not source:
        raise SystemExit('Invalid synthetic project')
    drives = subprocess.check_output(['cf', 'hyperdrive', 'list'], timeout=20, cwd=root)
    config = {
        'name': 'magangkuy-private-check', 'workers_dev': False, 'preview_urls': False,
        'main': str(root / ('apps/api/src/accounts.ts' if args.account else foundation['main'])), 'compatibility_date': foundation['compatibility_date'],
        'compatibility_flags': foundation['compatibility_flags'],
        'ratelimits': [{**foundation['ratelimits'][0], 'namespace_id': '141703'}],
        'hyperdrive': [binding(json.loads(drives), source[1])],
        'vars': {'AUTH_ENABLED': 'false', 'CATALOG_ENABLED': 'true', 'SENTRY_SAMPLE_RATE': '0'},
    }
    with TemporaryDirectory() as folder:
        if args.account:
            build_account(config, foundation, Path(folder) / 'web', os.environ.get('VITE_CLERK_PUBLISHABLE_KEY', ''))
        path = Path(folder) / 'wrangler.json'
        path.write_text(json.dumps(config))
        result = subprocess.run(['pnpm', 'exec', 'wrangler', 'deploy', '--dry-run', '--config', str(path)],
                                cwd=root, env={**os.environ, 'WRANGLER_SEND_METRICS':'false'},
                                capture_output=True, timeout=90)
        if result.returncode or b'HYPERDRIVE' not in result.stdout:
            raise SystemExit('Worker dry-run failed or missing HYPERDRIVE binding')
    if args.account:
        print('OK: development Clerk frontend, private workspace, reserved origin, no routes')
    print('OK: matching synthetic origin, runtime role, verify-full, cache off, private Worker dry-run only')
