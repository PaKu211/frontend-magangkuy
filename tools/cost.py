"""Estimate a month of pilot use from a local JSON rate sheet. No network access."""
import json
import sys
from decimal import Decimal
from pathlib import Path

METERS = {"compute", "database", "storage", "backup", "egress", "auth", "ai", "email"}


def number(value):
    if type(value) not in (int, Decimal) or not Decimal(value).is_finite() or value < 0:
        raise ValueError("Nilai wajib berupa angka nonnegatif.")
    return Decimal(value)


def estimate(sheet):
    meters = sheet["meters"]
    if not isinstance(meters, dict) or set(meters) != METERS:
        raise ValueError("Lengkapi komponen " + ", ".join(sorted(METERS)))
    budget = number(sheet["budget"])
    requests = number(sheet["requests"])
    if not budget or not requests or requests != int(requests):
        raise ValueError("Anggaran dan jumlah permintaan harus positif. Permintaan harus bulat.")
    parts = {}
    for name, row in meters.items():
        if not isinstance(row, dict) or set(row) != {"fixed", "units", "included", "rate"}:
            raise ValueError(f"Data {name} tidak lengkap.")
        billable = max(0, number(row["units"]) - number(row["included"]))
        parts[name] = number(row["fixed"]) + billable * number(row["rate"])
    total = sum(parts.values())
    credit = number(sheet["credit"])

    def summary(cost):
        percent = cost * 100 / budget
        threshold = next((n for n in (100, 95, 80, 50) if percent >= n), 0)
        return {"monthly": str(cost), "per1000": f"{cost * 1000 / requests:.4f}",
                "percent": f"{percent:.2f}", "threshold": threshold}

    return {"components": {k: str(v) for k, v in parts.items()},
            "withCredit": summary(max(Decimal(0), total - credit)),
            "normal": summary(total)}


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Gunakan python3 tools/cost.py <berkas.json>")
    try:
        data = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"), parse_float=Decimal)
        print(json.dumps(estimate(data), indent=2))
    except (OSError, KeyError, ValueError, TypeError, ArithmeticError) as error:
        sys.exit(f"Perhitungan gagal. {error}")
