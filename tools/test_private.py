import unittest

from check_private import binding


class PrivateWorkerTest(unittest.TestCase):
    def test_binding_requires_exclusive_uncached_runtime_origin(self):
        origin = dict(host='db.example.supabase.co', port=5432, scheme='postgres',
                      user='mk_portal_backend', database='postgres')
        drive = dict(origin=origin, id='a' * 32, caching={'disabled': True})
        self.assertEqual(binding([drive], 'example'), {'binding':'HYPERDRIVE', 'id':'a' * 32})
        for inputs in ([], [drive, drive], [dict(drive, caching={})],
                       [dict(drive, caching={'disabled': False})], [dict(drive, id='bad')],
                       [dict(drive, origin=dict(origin, user='postgres'))],
                       [dict(drive, origin=dict(origin, host='db.other.supabase.co'))]):
            with self.assertRaises(SystemExit):
                binding(inputs, 'example')


if __name__ == '__main__':
    unittest.main()
