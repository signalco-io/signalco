import json
import unittest
from unittest.mock import patch

from deploy_next import deploy, NAMES


class NextDeploymentTests(unittest.TestCase):
    def setUp(self):
        self.env = dict(GITHUB_EVENT_NAME='push', GITHUB_REF='refs/heads/next',
                        GITHUB_REPOSITORY='signalco-io/signalco',
                        VERCEL_PROJECT_ID='prj_q8N5ElZfzvq4BjEMBIsyEfqe4jsI',
                        VERCEL_ORG_ID='team_Ade0MlfC3211ml3wYJZ4c9hn',
                        PULUMI_BACKEND_URL='azblob://states',
                        AZURE_STORAGE_KEY='backend', VERCEL_TOKEN='deploy')
        self.values = {name: 'test-' + name for name in NAMES}
        self.values.update(SIGNALCO_AUTH_ISSUER='https://app.signalco.dev',
                           SIGNALCO_AUTH_SENDER='system@signalco.dev')

    def test_only_trusted_next_can_read_credentials(self):
        with patch('deploy_next.subprocess.check_output') as read:
            for name in self.env.keys() - {'VERCEL_TOKEN', 'AZURE_STORAGE_KEY'}:
                with self.assertRaises(ValueError):
                    deploy({**self.env, name: 'other'})
            read.assert_not_called()

    def test_credential_values_never_in_arguments_or_build_environment(self):
        for client in ('', '123456-next.apps.googleusercontent.com'):
            with patch('deploy_next.subprocess.check_output', return_value=json.dumps(self.values)), \
                    patch('deploy_next.subprocess.run') as run:
                run.return_value.returncode = 0
                deploy(dict(self.env, SIGNALCO_GOOGLE_CLIENT_ID=client))
                command, = run.call_args.args
                runtime = run.call_args.kwargs['env']
                self.assertNotIn('--prod', command)
                self.assertNotIn('--build-env', command)
                self.assertNotIn('AZURE_STORAGE_KEY', runtime)
                self.assertNotIn('PULUMI_BACKEND_URL', runtime)
                self.assertNotIn('VERCEL_TOKEN', runtime)
                self.assertEqual('SIGNALCO_GOOGLE_CLIENT_ID' in command, bool(client))
                for key, value in self.values.items():
                    self.assertIn(key, command)
                    self.assertNotIn(value, ' '.join(command))
                    self.assertEqual(runtime[key], value)

    def test_production_and_incomplete_outputs_fail_closed(self):
        for data in ({}, dict(self.values, SIGNALCO_AUTH_ISSUER='https://app.signalco.io'),
                     dict(self.values, SIGNALCO_AUTH_STORAGE=''), dict(self.values, EXTRA='invalid')):
            with patch('deploy_next.subprocess.check_output', return_value=json.dumps(data)), \
                    patch('deploy_next.subprocess.run') as run, self.assertRaises(ValueError):
                deploy(self.env)
            run.assert_not_called()
