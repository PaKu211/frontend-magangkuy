"""Guard deployment boundaries and repository hygiene without reading secret values."""
import json
import subprocess
from pathlib import Path

root = Path(__file__).resolve().parents[1]


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def unique_keys(pairs):
    require(len(pairs) == len(dict(pairs)), 'Duplicate Worker configuration key')
    return dict(pairs)


targets = {
    'wrangler.jsonc': ('magangkuy-foundation', 'index'),
    'wrangler.staging.jsonc': ('magangkuy-staging', 'staging'),
    'wrangler.maintenance.jsonc': ('magangkuy-document-maintenance', 'document-maintenance'),
}
for file, (name, entry) in targets.items():
    config = json.loads((root / file).read_text(), object_pairs_hook=unique_keys)
    require(config['name'] == name and config['main'] == f'apps/api/src/{entry}.ts', file)
    require(config['workers_dev'] is (entry == 'staging') and config['preview_urls'] is False, file)
    if entry != 'document-maintenance':
        require(config['ratelimits'][0]['name'] == 'API_LIMIT', 'Missing edge API limiter')
    if entry == 'staging':
        require(not {'hyperdrive', 'r2_buckets', 'services', 'routes', 'route'}.intersection(config), file)
        require(config['vars']['DEMO_SOURCE'] == 'supabase_https', 'Public catalogue requires demo RPC')
        require(config['vars']['CATALOG_ENABLED'] == 'true', 'Missing demo catalogue')
        preview = config['previews']
        require(set(preview) == {'vars', 'ratelimits'}, 'Unexpected preview binding')
        require(preview['ratelimits'][0]['name'] == 'API_LIMIT' and
                preview['ratelimits'][0]['namespace_id'] == '141704', 'Separate preview limiter required')
        require(preview['vars']['DEMO_SOURCE'] == 'fixture' and
                preview['vars']['CATALOG_ENABLED'] == 'false', 'Preview must use local fixtures')
        for target in (config, preview):
            for flag in ('AUTH', 'DOCUMENTS', 'PARTNER', 'PERSONAL', 'CAMPUS'):
                require(target['vars'][flag + '_ENABLED'] == 'false', f'Private staging flag: {flag}')
        require(preview['vars']['SENTRY_SAMPLE_RATE'] == '0' and
                'SESSION_CHECK_ENABLED' not in preview['vars'], 'Preview must remain anonymous')
        require(config['vars']['SENTRY_ENVIRONMENT'] == 'staging' and
                config['ratelimits'][1]['name'] == 'EVENT_LIMIT' and
                config['ratelimits'][1]['simple'] == {'limit': 5, 'period': 60}, 'Missing telemetry budget')

tracked = subprocess.check_output(['git', 'ls-files', '-z'], cwd=root).split(b'\0')
for path in tracked:
    name = path.rsplit(b'/', 1)[-1].lower()
    if name == b'.env.example':
        continue
    require(not (name.startswith((b'.env', b'.dev.vars')) or name.endswith((b'.pem', b'.key', b'.p12', b'.pfx'))
                 or name in (b'credentials.json', b'auth.json', b'mcp-auth.json')),
            'Sensitive file tracked; remove from index and review exposure')

public = json.loads((root / 'wrangler.public.jsonc').read_text(), object_pairs_hook=unique_keys)
require(public['name'] == 'magangkuy-public' and public['main'] == 'apps/api/src/public.ts',
        'Unexpected public Worker')
require(public['assets'] == {'directory': 'apps/web/dist-public', 'binding': 'ASSETS',
                              'run_worker_first': True}, 'Public build must be isolated')
require(not public['workers_dev'] and not public['preview_urls'], 'Public domain only')
require(public['vars'].get('KEENABLE_MODE') in ('public', 'off', 'keyed', 'auto')
        and 'KEENABLE_API_KEY' not in public['vars'], 'Keep the provider key in Worker secrets')
require(public['vars'].get('AI_PROVIDER') in ('keenable', 'openai-compatible', 'openrouter-free', 'off')
        and not {'AI_API_KEY','OPENROUTER_API_KEY'}.intersection(public['vars']), 'Keep the chat API key in Worker secrets')
require(public['ratelimits'][0]['name'] == 'AI_LIMIT', 'Missing AI rate limiter')
require(not {'hyperdrive', 'r2_buckets', 'services'}.intersection(public),
        'Public Worker cannot access institutional bindings')
require(public['ratelimits'][1] == {'name': 'ACCOUNT_LIMIT', 'namespace_id': '141707',
        'simple': {'limit': 30, 'period': 60}}, 'Missing personal account rate limit')
require(public['d1_databases'] == [{'binding': 'PERSONAL_DB', 'database_name': 'magangkuy-personal',
        'database_id': '112e98e7-aadb-4e19-bd99-9a14a967ab66',
        'migrations_dir': 'packages/db/personal-d1'}], 'Only the dedicated personal DB is allowed')

pilot = json.loads((root / 'wrangler.pilot.jsonc').read_text(), object_pairs_hook=unique_keys)
require(pilot['name'] == 'magangkuy-clerk-pilot' and pilot['main'] == 'apps/api/src/clerk-pilot.ts'
        and pilot['routes'] == [{'pattern': 'uji.magangkuy.xyz/*', 'zone_name': 'magangkuy.xyz'}]
        and not pilot['workers_dev'] and not pilot['preview_urls']
        and pilot['assets']['directory'] == 'apps/web/dist-pilot', 'Check pilot isolation')
require(len(pilot['d1_databases']) == 1 and pilot['d1_databases'][0]['binding'] == 'PILOT_DB'
        and pilot['d1_databases'][0]['database_id'] != public['d1_databases'][0]['database_id']
        and not {'send_email', 'services', 'hyperdrive', 'r2_buckets', 'vars'}.intersection(pilot),
        'Keep pilot storage and permissions isolated')
mail = json.loads((root / 'wrangler.mail.jsonc').read_text(), object_pairs_hook=unique_keys)
require(mail['name'] == 'magangkuy-student-mail' and mail['main'] == 'apps/api/src/student-mail.ts'
        and not mail['workers_dev'] and not mail['preview_urls']
        and mail['d1_databases'] == public['d1_databases']
        and not {'routes', 'vars', 'send_email', 'services', 'hyperdrive', 'r2_buckets'}.intersection(mail),
        'Mail Worker must not expose HTTP routes or configure catch-all')
require('ROUTING_API_TOKEN' not in public['vars'], 'Routing token must be a secret')
print('OK: Worker targets, pilot and demo isolation, sensitive filenames')
