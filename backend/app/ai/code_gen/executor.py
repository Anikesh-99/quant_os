import json
import subprocess
import sys
import tempfile
import textwrap
from pathlib import Path

_VENV_PYTHON = str(Path(__file__).parents[4] / "venv" / "bin" / "python")

_PREAMBLE = textwrap.dedent("""\
    import warnings
    warnings.filterwarnings("ignore")
    import json
    import numpy as np
    import pandas as pd
    import yfinance as yf
    import vectorbt as vbt
""")


def run_strategy_code(code: str) -> dict:
    full = _PREAMBLE + "\n" + code

    with tempfile.NamedTemporaryFile(mode="w", suffix=".py", delete=False) as f:
        f.write(full)
        path = f.name

    try:
        result = subprocess.run(
            [_VENV_PYTHON, path],
            capture_output=True,
            text=True,
            timeout=60,
        )
        stdout = result.stdout.strip()
        if not stdout:
            return {"error": (result.stderr or "No output produced")[:500]}

        for line in reversed(stdout.splitlines()):
            try:
                return json.loads(line)
            except json.JSONDecodeError:
                continue

        return {"error": f"No valid JSON in output: {stdout[:300]}"}

    except subprocess.TimeoutExpired:
        return {"error": "Execution timed out (60 s limit)"}
    except Exception as exc:
        return {"error": str(exc)}
    finally:
        Path(path).unlink(missing_ok=True)
