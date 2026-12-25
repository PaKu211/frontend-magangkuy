"""Validate a private dry-run against cf metadata. Do not create a route or enable accounts."""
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
    identifier = matches[0].get('id')
    if not isinstance(identifier, str) or not re.fullmatch('[0-9a-f]{32}', identifier):
        raise SystemExit('Malformed Hyperdrive ID')
    return {'binding': 'HYPERDRIVE', 'id': identifier}


if __name__ == '__main__':
    subprocess.run(['python3', 'tools/check_security.py'], cwd=root, check=True)
    foundation = json.loads((root / 'wrangler.jsonc').read_text())
    demo = json.loads((root / 'wrangler.staging.jsonc').read_text())
    source = re.fullmatch(r'https://([a-z0-9]{20})\.supabase\.co', demo['vars']['DEMO_CATALOG_URL'])
    if not source:
        raise SystemExit('Invalid synthetic project')
    drives = subprocess.check_output(['cf', 'hyperdrive', 'list'], timeout=20, cwd=root)
    config = {
        'name': 'magangkuy-private-check', 'workers_dev': False, 'preview_urls': False,
        'main': str(root / foundation['main']), 'compatibility_date': foundation['compatibility_date'],
        'compatibility_flags': foundation['compatibility_flags'],
        'ratelimits': [{**foundation['ratelimits'][0], 'namespace_id': '141703'}],
        'hyperdrive': [binding(json.loads(drives), source[1])],
        'vars': {'AUTH_ENABLED': 'false', 'CATALOG_ENABLED': 'true', 'SENTRY_SAMPLE_RATE': '0'},
    }
    with TemporaryDirectory() as folder:
        path = Path(folder) / 'wrangler.json'
        path.write_text(json.dumps(config))
        result = subprocess.run(['pnpm', 'exec', 'wrangler', 'deploy', '--dry-run', '--config', str(path)],
                                cwd=root, env={**os.environ, 'WRANGLER_SEND_METRICS':'false'},
                                capture_output=True, timeout=90)
        if result.returncode or b'HYPERDRIVE' not in result.stdout:
            raise SystemExit('Worker dry-run failed or missing HYPERDRIVE binding')
    print('OK: matching synthetic origin, runtime role, cache off, private Worker dry-run only')
