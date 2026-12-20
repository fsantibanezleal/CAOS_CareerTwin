"""Keep the published design's discovery coverage tied to executable source hosts."""

import ast
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class DesignProviderCatalogTests(unittest.TestCase):
    """Inspect source literals without importing runtime dependencies or opening a database."""

    def test_design_names_every_discovery_host(self) -> None:
        """Every registered fixed-host adapter must be visible in the design baseline."""
        source = ROOT / "backend/careertwin/services/job_discovery.py"
        module = ast.parse(source.read_text(encoding="utf-8"))
        registry = next(
            node.value
            for node in module.body
            if isinstance(node, ast.Assign)
            and any(isinstance(target, ast.Name) and target.id == "HOSTS" for target in node.targets)
        )
        hosts = ast.literal_eval(registry)
        self.assertIsInstance(hosts, dict)
        self.assertTrue(hosts, "An empty registry cannot establish documentation coverage")
        design = (ROOT / "docs/design/SDD.md").read_text(encoding="utf-8")
        for provider, host in hosts.items():
            with self.subTest(provider=provider):
                self.assertTrue(host in design, f"Design baseline omits the {provider} source host")


if __name__ == "__main__":
    unittest.main()
