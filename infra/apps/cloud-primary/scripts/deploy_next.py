"""Supply runtime secrets only to the trusted Signalco next deployment."""
import json
import os
import re
from pathlib import Path
import subprocess
import sys


NAMES = {
    'SIGNALCO_AUTH_ISSUER', 'SIGNALCO_AUTH_SIGNING_KEY', 'SIGNALCO_AUTH_STORAGE',
    'SIGNALCO_AUTH_EMAIL', 'SIGNALCO_AUTH_SENDER',
}


def deploy(env):
    if (env.get('GITHUB_EVENT_NAME') != 'push'
            or env.get('GITHUB_REPOSITORY') != 'signalco-io/signalco'
            or env.get('GITHUB_REF') != 'refs/heads/next'
            or env.get('VERCEL_PROJECT_ID') != 'prj_q8N5ElZfzvq4BjEMBIsyEfqe4jsI'
            or env.get('VERCEL_ORG_ID') != 'team_Ade0MlfC3211ml3wYJZ4c9hn'
            or env.get('PULUMI_BACKEND_URL') != 'azblob://states'):
        raise ValueError('Unexpected next deployment target')
    stack = 'organization/cloud-primary/cloud-primary-next'
    raw = subprocess.check_output(
        ['pulumi', 'stack', 'output', 'nextSignIn', '--json', '--show-secrets', '--stack', stack],
        cwd=Path(__file__).resolve().parents[1], env=env, stderr=subprocess.PIPE)
    values = json.loads(raw)
    if (set(values) != NAMES or values['SIGNALCO_AUTH_ISSUER'] != 'https://app.signalco.dev'
            or values['SIGNALCO_AUTH_SENDER'] != 'system@signalco.dev'
            or any(not isinstance(v, str) or not v or not v.isprintable() for v in values.values())):
        raise ValueError('Invalid staging configuration')

    google = env.get('SIGNALCO_GOOGLE_CLIENT_ID')
    if google:
        if not re.fullmatch(r'[0-9]+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com', google):
            raise ValueError('Unexpected Google client ID')
        values['SIGNALCO_GOOGLE_CLIENT_ID'] = google

    # Vercel reads bare --env names from its environment. Do not write sign-in
    # credentials to files, build inputs, workflow outputs or command arguments.
    deploy_env = {k: v for k, v in env.items() if not k.startswith(('AZURE_', 'ARM_', 'PULUMI_'))}
    args = ['vercel', 'deploy', '--prebuilt', '--archive=tgz', '--token', deploy_env.pop('VERCEL_TOKEN')]
    for name in sorted(values):
        args.extend(['--env', name])
    result = subprocess.run(args, env={**deploy_env, **values}, capture_output=True, text=True)
    if result.returncode:
        # CLI failures can include the request payload. Never forward it to a public job log.
        raise RuntimeError('Vercel deployment failed')


if __name__ == '__main__':
    try:
        deploy(dict(os.environ))
        print('Deployed Signalco next with isolated runtime credentials.')
    except Exception as error:
        print(f'Signalco next release failed ({type(error).__name__})', file=sys.stderr)
        sys.exit(1)
