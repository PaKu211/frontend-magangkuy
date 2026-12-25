import base64
import unittest

from check_private import binding, development_issuer
from release_accounts import ORIGIN, account_config


class PrivateWorkerTest(unittest.TestCase):
    def test_issuer_only_accepts_clerk_development_hosts(self):
        def key(host):
            return 'pk_test_' + base64.urlsafe_b64encode(host.encode()).decode().rstrip('=')
        host = 'synthetic.clerk.accounts.dev'
        valid = key(host + '$')
        self.assertEqual(development_issuer(valid), 'https://' + host)
        for value in ['', 'pk_test_a', valid.replace('_test_', '_live_'), key(host),
                      key(host + '.example.org$'), key('user@' + host + '$'), key(host + '/$')]:
            with self.assertRaises(SystemExit):
                development_issuer(value)

    def test_account_release_requires_isolated_origin_and_personal_flags(self):
        foundation = {'compatibility_date': '2026-01-01', 'compatibility_flags': ['nodejs_compat']}
        flags = dict(APP_ORIGIN=ORIGIN, PERSONAL_ENABLED='true', AUTH_ENABLED='true', CATALOG_ENABLED='true',
                     PARTNER_ENABLED='true', CAMPUS_ENABLED='true', INTERNAL_DEMO_ENABLED='false')
        drive = {'id': 'a' * 32}
        release = account_config(foundation, drive, flags)
        self.assertFalse(release['previewUrls'])
        self.assertEqual(release['manifest']['mainModule'], 'accounts.js')
        self.assertEqual(release['env']['API_LIMIT']['simple'], {'limit': 120, 'period': 60})
        for change in [dict(APP_ORIGIN='https://demo.example.org'), dict(AUTH_ENABLED='false'),
                       dict(PARTNER_ENABLED='false'), dict(DOCUMENTS_ENABLED='true'), dict(CAMPUS_ENABLED='false'),
                       dict(INTERNAL_DEMO_ENABLED='true')]:
            with self.assertRaises(SystemExit):
                account_config(foundation, drive, {**flags, **change})

    def test_binding_requires_exclusive_uncached_runtime_origin(self):
        origin = dict(host='db.example.supabase.co', port=5432, scheme='postgres',
                      user='mk_portal_backend', database='postgres')
        tls = dict(sslmode='verify-full', ca_certificate_id='00000000-1111-2222-3333-444444444444')
        drive = dict(origin=origin, id='a' * 32, caching={'disabled': True}, mtls=tls)
        self.assertEqual(binding([drive], 'example'), {'binding':'HYPERDRIVE', 'id':'a' * 32})
        for inputs in ([], [drive, drive], [dict(drive, caching={})],
                       [dict(drive, caching={'disabled': False})], [dict(drive, id='bad')],
                       [dict(drive, mtls=None)], [dict(drive, mtls={'sslmode': 'verify-full'})],
                       [dict(drive, mtls=dict(tls, sslmode='require'))],
                       [dict(drive, mtls=dict(tls, sslmode='verify-ca'))],
                       [dict(drive, mtls=dict(tls, ca_certificate_id='invalid'))],
                       [dict(drive, origin=dict(origin, user='postgres'))],
                       [dict(drive, origin=dict(origin, host='db.other.supabase.co'))]):
            with self.assertRaises(SystemExit):
                binding(inputs, 'example')


if __name__ == '__main__':
    unittest.main()
