"""Fast scope-policy regressions, including conservative fallbacks and release gates."""
import importlib.util
import unittest
from pathlib import Path
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('ci_scope', Path(__file__).resolve().parents[1] / 'scripts/ci_scope.py')
assert spec and spec.loader
scope = importlib.util.module_from_spec(spec)
spec.loader.exec_module(scope)


class ScopeTests(unittest.TestCase):
    def test_docs_skip_heavy_jobs(self):
        self.assertFalse(any(scope.classify(['docs/api.md', 'README.md']).values()))

    def test_ui_excludes_database_and_backend(self):
        value = scope.classify(['frontend/src/App.tsx'])
        self.assertTrue(value['frontend'] and value['app'])
        self.assertFalse(value['backend'] or value['postgres'])

    def test_database_only_image(self):
        value = scope.classify(['docker/postgres/Dockerfile'])
        self.assertTrue(value['postgres'])
        self.assertFalse(value['app'] or value['frontend'])

    def test_dependency_changes_are_not_skipped(self):
        for filename, key in [('requirements.txt', 'pip'), ('frontend/package-lock.json', 'npm')]:
            self.assertTrue(scope.classify([filename])[key])

    def test_unknown_and_workflow_inputs_are_conservative(self):
        for filename in ['new-build-input', '.github/workflows/ci.yml', 'scripts/ci_scope.py']:
            self.assertTrue(all(scope.classify([filename]).values()))

    def test_main_reuses_develop_web_checks_but_refreshes_audits(self):
        value = scope.plan(['frontend/src/App.tsx'], 'push', 'main')
        self.assertFalse(value['frontend'] or value['backend'])
        self.assertTrue(value['pip'] and value['npm'])
        self.assertEqual([item['name'] for item in value['images']], ['app'])

    def test_manual_all_retains_every_gate(self):
        value = scope.plan([], 'workflow_dispatch', 'main')
        self.assertTrue(value['frontend'] and value['backend'] and value['pip'] and value['npm'])
        self.assertEqual(len(value['images']), 2)

    def test_manual_target_is_explicit(self):
        self.assertFalse(scope.plan([], 'workflow_dispatch', 'main', 'frontend')['backend'])
        self.assertEqual([item['name'] for item in scope.plan([], 'workflow_dispatch', 'main', 'postgres')['images']], ['postgres'])

    def test_missing_bases_never_skip_checks(self):
        self.assertEqual(scope.changed_paths('', 'HEAD'), ['__all__'])
        self.assertEqual(scope.changed_paths('0' * 40, 'HEAD'), ['__all__'])
        with patch.object(scope.subprocess, 'run') as run:
            run.return_value.returncode = 128
            self.assertEqual(scope.changed_paths('f' * 40, 'a' * 40), ['__all__'])

    def test_deleted_runtime_path_still_selects_image(self):
        self.assertTrue(scope.classify(['backend/deleted.py', 'docs/renamed.md'])['app'])

    def test_readable_diff_uses_both_rename_sides(self):
        with patch.object(scope.subprocess, 'run') as run:
            run.return_value.returncode = 0
            run.return_value.stdout = b'backend/old.py\0docs/new.md\0'
            self.assertEqual(scope.changed_paths('f' * 40, 'a' * 40), ['backend/old.py', 'docs/new.md'])
            self.assertIn('--no-renames', run.call_args.args[0])


if __name__ == '__main__':
    unittest.main()
