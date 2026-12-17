"""
AI Jury Benchmark Runner (SPEC_V1 §6.2).
Evaluates the exact same labeled sample in strict ascending cost order:
    Round 1: gemini-2.5-flash-lite
    Round 2: gemini-3.5-flash-lite
    Round 3: gemini-3.8-flash
Stops as soon as a model achieves target precision & theme accuracy (unless run_all=True).
"""

from __future__ import annotations

import json
import time
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

from mememasters_pipeline.ai_jury import (
    BENCHMARK_MODEL_ORDER,
    GeminiAIJury,
    JuryInput,
    MockAIJury,
)


@dataclass
class ModelBenchmarkReport:
    round_index: int
    model: str
    sample_size: int
    true_positives: int
    true_negatives: int
    false_positives: int
    false_negatives: int
    precision: float
    recall: float
    f1: float
    trap_rejection_rate: float
    theme_accuracy: float
    clean_title_hygiene_rate: float
    avg_latency_ms: float
    total_input_tokens: int
    total_output_tokens: int
    sample_cost_usd: float
    projected_cost_10k_usd: float
    passed_threshold: bool
    status: str = "ok"
    error: str | None = None


def evaluate_model_on_sample(
    model: str,
    round_index: int,
    dataset: list[dict[str, Any]],
    *,
    offline: bool = False,
    api_key: str | None = None,
    min_precision: float = 0.90,
    min_trap_rejection: float = 0.90,
    min_theme_accuracy: float = 0.85,
    delay_ms: int = 0,
) -> tuple[ModelBenchmarkReport, list[dict[str, Any]]]:
    jury = MockAIJury(model=model) if offline else GeminiAIJury(api_key=api_key, model=model)

    tp = tn = fp = fn = 0
    theme_correct = 0
    theme_total = 0
    clean_titles_ok = 0
    total_latency = 0.0
    total_in_tokens = 0
    total_out_tokens = 0
    total_cost = 0.0
    details: list[dict[str, Any]] = []

    for idx_item, row in enumerate(dataset):
        if delay_ms > 0 and idx_item > 0 and not offline:
            time.sleep(delay_ms / 1000.0)
        item = JuryInput(
            video_id=row["video_id"],
            title=row["title"],
            description=row.get("description", ""),
            tags=row.get("tags", []),
            channel_title=row.get("channel_title", ""),
            top_comments=row.get("top_comments", []),
        )
        res = jury.evaluate(item)
        v = res.verdict

        expected_valid = bool(row["expected_valid"])
        expected_theme = row.get("expected_theme")

        if expected_valid and v.is_valid_original:
            tp += 1
        elif not expected_valid and not v.is_valid_original:
            tn += 1
        elif not expected_valid and v.is_valid_original:
            fp += 1
        else:
            fn += 1

        if expected_valid and expected_theme:
            theme_total += 1
            if v.theme == expected_theme:
                theme_correct += 1

        if "#" not in v.clean_title and len(v.clean_title.strip()) >= 4:
            clean_titles_ok += 1

        total_latency += res.latency_ms
        total_in_tokens += res.input_tokens
        total_out_tokens += res.output_tokens
        total_cost += res.estimated_cost_usd

        details.append(
            {
                "video_id": item.video_id,
                "expected_valid": expected_valid,
                "predicted_valid": v.is_valid_original,
                "expected_theme": expected_theme,
                "predicted_theme": v.theme,
                "clean_title": v.clean_title,
                "quality_score": v.quality_score,
                "rejection_reason": v.rejection_reason,
            }
        )

    n = max(1, len(dataset))
    precision = tp / (tp + fp) if (tp + fp) else 0.0
    recall = tp / (tp + fn) if (tp + fn) else 0.0
    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) else 0.0
    trap_total = tn + fp
    trap_rejection_rate = tn / trap_total if trap_total else 1.0
    theme_accuracy = theme_correct / theme_total if theme_total else 1.0
    clean_title_rate = clean_titles_ok / n
    projected_10k = (total_cost / n) * 10_000.0

    passed = (
        precision >= min_precision
        and trap_rejection_rate >= min_trap_rejection
        and theme_accuracy >= min_theme_accuracy
    )

    report = ModelBenchmarkReport(
        round_index=round_index,
        model=model,
        sample_size=len(dataset),
        true_positives=tp,
        true_negatives=tn,
        false_positives=fp,
        false_negatives=fn,
        precision=round(precision, 4),
        recall=round(recall, 4),
        f1=round(f1, 4),
        trap_rejection_rate=round(trap_rejection_rate, 4),
        theme_accuracy=round(theme_accuracy, 4),
        clean_title_hygiene_rate=round(clean_title_rate, 4),
        avg_latency_ms=round(total_latency / n, 2),
        total_input_tokens=total_in_tokens,
        total_output_tokens=total_out_tokens,
        sample_cost_usd=round(total_cost, 6),
        projected_cost_10k_usd=round(projected_10k, 2),
        passed_threshold=passed,
    )
    return report, details


def run_benchmark_sequence(
    sample_path: Path,
    *,
    models: tuple[str, ...] = BENCHMARK_MODEL_ORDER,
    offline: bool = False,
    api_key: str | None = None,
    run_all: bool = False,
    min_precision: float = 0.90,
    min_trap_rejection: float = 0.90,
    min_theme_accuracy: float = 0.85,
    delay_ms: int = 0,
    output_dir: Path | None = None,
) -> dict[str, Any]:
    dataset = json.loads(sample_path.read_text(encoding="utf-8"))

    reports: list[dict[str, Any]] = []
    selected_model: str | None = None

    for idx, model in enumerate(models, start=1):
        try:
            report, details = evaluate_model_on_sample(
                model=model,
                round_index=idx,
                dataset=dataset,
                offline=offline,
                api_key=api_key,
                min_precision=min_precision,
                min_trap_rejection=min_trap_rejection,
                min_theme_accuracy=min_theme_accuracy,
                delay_ms=delay_ms,
            )
            entry = asdict(report)
            entry["predictions"] = details
        except Exception as exc:
            report = ModelBenchmarkReport(
                round_index=idx,
                model=model,
                sample_size=len(dataset),
                true_positives=0,
                true_negatives=0,
                false_positives=0,
                false_negatives=0,
                precision=0.0,
                recall=0.0,
                f1=0.0,
                trap_rejection_rate=0.0,
                theme_accuracy=0.0,
                clean_title_hygiene_rate=0.0,
                avg_latency_ms=0.0,
                total_input_tokens=0,
                total_output_tokens=0,
                sample_cost_usd=0.0,
                projected_cost_10k_usd=0.0,
                passed_threshold=False,
                status="unavailable",
                error=str(exc)[:300],
            )
            entry = asdict(report)
            entry["predictions"] = []

        reports.append(entry)

        if report.passed_threshold and selected_model is None:
            selected_model = model
            if not run_all:
                break

    summary = {
        "order": list(models),
        "offline_mode": offline,
        "selected_model": selected_model or models[-1],
        "rounds": reports,
    }

    if output_dir is not None:
        output_dir.mkdir(parents=True, exist_ok=True)
        (output_dir / "ai_jury_benchmark.json").write_text(
            json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8"
        )
        (output_dir / "ai_jury_benchmark.md").write_text(
            render_benchmark_markdown(summary), encoding="utf-8"
        )

    return summary


def render_benchmark_markdown(summary: dict[str, Any]) -> str:
    lines = [
        "# MemeMasters — AI Jury Benchmark Report",
        "",
        f"- **Model Progression:** `{' → '.join(summary['order'])}`",
        f"- **Mode:** `{'offline-heuristic' if summary['offline_mode'] else 'live-gemini-api'}`",
        f"- **Recommended `GEMINI_MODEL`:** `{summary['selected_model']}`",
        "",
        "| Round | Model | Precision | Recall | F1 | Trap Rej. | Theme Acc. | Clean Titles | Avg Latency | Est. Cost / 10k Shorts | Passed |",
        "| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |",
    ]
    for r in summary["rounds"]:
        lines.append(
            f"| {r['round_index']} | `{r['model']}` | {r['precision']*100:.1f}% | "
            f"{r['recall']*100:.1f}% | {r['f1']*100:.1f}% | {r['trap_rejection_rate']*100:.1f}% | "
            f"{r['theme_accuracy']*100:.1f}% | {r['clean_title_hygiene_rate']*100:.1f}% | "
            f"{r['avg_latency_ms']:.1f} ms | \\${r['projected_cost_10k_usd']:.2f} | "
            f"{'YES' if r['passed_threshold'] else 'NO'} |"
        )
    lines.append("")
    return "\n".join(lines)
