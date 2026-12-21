"""Conservative, dependency-free changed-component routing for trunk CI and release scans."""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
from pathlib import Path


def classify(paths: list[str]) -> dict[str, bool]:
    """Unknown build inputs enable all checks; documentation alone enables no heavy job."""
    result = dict.fromkeys(('backend', 'frontend', 'app', 'postgres', 'pip', 'npm'), False)
    for path in paths:
        flags: tuple[str, ...]
        if path.startswith(('.github/workflows/', 'scripts/ci_scope', 'tests/test_ci_scope')):
            flags = tuple(result)
        elif path.startswith('docker/postgres/') or path == 'scripts/verify-postgres-image.sh':
            flags = ('postgres',)
        elif path in ('pyproject.toml', 'requirements.txt') or path.startswith('requirements-'):
            flags = ('backend', 'app', 'pip')
        elif path in ('frontend/package.json', 'frontend/package-lock.json'):
            flags = ('frontend', 'app', 'npm')
        elif path.startswith('frontend/'):
            flags = ('frontend', 'app')
        elif path.startswith(('backend/', 'alembic/')):
            flags = ('backend', 'app')
        elif path.startswith(('tests/', 'evals/', 'benchmarks/')):
            flags = ('backend',)
        elif path in ('Dockerfile', '.dockerignore', 'VERSION', 'alembic.ini'):
            flags = ('app',)
        elif path.startswith('security/') or path in ('compose.yaml', 'compose.yml'):
            flags = ('app', 'postgres')
        elif path.startswith('scripts/'):
            flags = ('backend', 'app', 'postgres')
        elif path.startswith(('docs/', '.agents/', '.github/ISSUE_TEMPLATE/')) or path.endswith('.md') or path in ('LICENSE', '.gitignore', '.gitattributes', '.github/dependabot.yml'):
            flags = ()
        else:
            flags = tuple(result)
        for flag in flags:
            result[flag] = True
    return result


def changed_paths(before: str, head: str) -> list[str]:
    """Missing/zero/unreachable event bases fail open to full checks, never to no checks."""
    if not re.fullmatch(r'[0-9a-f]{40}', before) or not re.fullmatch(r'[0-9a-f]{40}', head) or set(before) == {'0'}:
        return ['__all__']
    git = shutil.which('git')
    if not git:
        return ['__all__']
    # Validated commit IDs and an absolute executable, never shell-interpolated input.
    value = subprocess.run([git, 'diff', '--no-renames', '--name-only', '-z', before, head, '--'], capture_output=True)  # noqa: S603
    return value.stdout.decode().split('\0')[:-1] if value.returncode == 0 else ['__all__']


def plan(paths: list[str], event: str, branch: str, scope: str = 'all') -> dict[str, object]:
    """Heavy web/static checks run on develop; image acceptance runs once on main."""
    flags = classify(paths)
    manual = event == 'workflow_dispatch'
    if manual:
        flags = dict.fromkeys(flags, True)
        if scope in ('frontend', 'backend'):
            flags['backend'] = scope == 'backend'
            flags['frontend'] = scope == 'frontend'
        if scope in ('app', 'postgres'):
            flags['app'] = scope == 'app'
            flags['postgres'] = scope == 'postgres'
    release = branch == 'main'
    images = [{'name': name, 'dockerfile': file, 'image': image} for name, file, image in (
        ('app', 'Dockerfile', 'careertwin'), ('postgres', 'docker/postgres/Dockerfile', 'careertwin-db')
    ) if flags[name]]
    # A real runtime release refreshes vulnerability intelligence even with unchanged locks.
    return {
        'backend': flags['backend'] and (manual or not release),
        'frontend': flags['frontend'] and (manual or not release),
        'pip': flags['pip'] or (release and bool(images)),
        'npm': flags['npm'] or (release and bool(images)),
        'images': images,
        'languages': [name for name, enabled in (('python', flags['backend']), ('javascript-typescript', flags['frontend'])) if enabled],
    }


def main() -> None:
    """Read event data without shell interpolation and emit small job outputs."""
    event = os.environ.get('GITHUB_EVENT_NAME', '')
    payload = json.loads(Path(os.environ['GITHUB_EVENT_PATH']).read_text(encoding='utf-8'))
    values = payload.get('inputs') or {}
    scope = values.get('validation_scope', values.get('image_scope', 'all'))
    result = plan(changed_paths(payload.get('before', ''), os.environ['GITHUB_SHA']), event, os.environ.get('GITHUB_REF_NAME', ''), scope)
    with Path(os.environ['GITHUB_OUTPUT']).open('a', encoding='utf-8') as output:
        for key, value in result.items():
            output.write(f'{key}={json.dumps(value, separators=(",", ":"))}\n')
    print(json.dumps(result))


if __name__ == '__main__':
    main()
