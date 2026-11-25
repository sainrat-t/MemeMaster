"""Text-only Gemini AI Jury with strict structured JSON output and configurable GEMINI_MODEL."""

from __future__ import annotations

import json
import re
import time
from dataclasses import dataclass
from typing import Literal

from pydantic import BaseModel, Field

from mememasters_pipeline.config import get_pipeline_settings

OFFICIAL_THEMES = (
    "humor",
    "gaming",
    "sports",
    "science",
    "animals",
    "arts",
    "skills",
    "culture",
    "cooking",
)

ThemeLiteral = Literal[
    "humor", "gaming", "sports", "science", "animals", "arts", "skills", "culture", "cooking"
]

# Active Gemini Flash / Flash-Lite pricing (Nov 2026 — SPEC_V1 §6.2)
GEMINI_PRICING_PER_1M: dict[str, dict[str, float]] = {
    "gemini-2.5-flash-lite": {"input": 0.10, "output": 0.40},
    "gemini-3.1-flash-lite": {"input": 0.25, "output": 1.50},
    "gemini-3.5-flash-lite": {"input": 0.30, "output": 2.50},
    "gemini-3.6-flash": {"input": 0.75, "output": 3.75},
    "gemini-3.8-flash": {"input": 0.75, "output": 3.75},
}

# Exact benchmark order specified in SPEC_V1 §6.2
BENCHMARK_MODEL_ORDER: tuple[str, ...] = (
    "gemini-2.5-flash-lite",
    "gemini-3.5-flash-lite",
    "gemini-3.8-flash",
)


class JuryInput(BaseModel):
    video_id: str
    title: str
    description: str = ""
    tags: list[str] = Field(default_factory=list)
    channel_title: str = ""
    top_comments: list[str] = Field(default_factory=list)
    default_theme: str | None = None


class JuryVerdict(BaseModel):
    is_valid_original: bool = Field(
        description=(
            "True ONLY if this is an original creator Short suitable for a Pop-Culture TCG. "
            "False for meme compilations, TikTok reposts, aggregator accounts, generic brainrot, "
            "ads/promotions, politics/hate/NSFW/drama."
        )
    )
    clean_title: str = Field(
        max_length=120,
        description="Clean card title stripped of hashtags (#shorts, #fyp, #viral), clickbait caps, and emojis spam.",
    )
    theme: ThemeLiteral = Field(
        description="Primary theme among: humor, gaming, sports, science, animals, arts, skills, culture, cooking."
    )
    quality_score: float = Field(
        ge=1.0,
        le=10.0,
        description="Collectibility / iconic appeal score from 1 (low effort) to 10 (cult classic).",
    )
    rejection_reason: str | None = Field(
        default=None,
        description="Concise reason if is_valid_original is False, otherwise null.",
    )


@dataclass
class JuryEvalResult:
    verdict: JuryVerdict
    model: str
    latency_ms: float
    input_tokens: int
    output_tokens: int
    estimated_cost_usd: float


SYSTEM_PROMPT = """You are the strict Editorial Curation Jury for MemeMasters, a global English Pop-Culture YouTube Shorts collectible card game.
Evaluate each candidate Short from its text metadata ONLY and return strict JSON matching the schema.

HARD REJECTION RULES (set is_valid_original = false):
1. Compilations or aggregators (meme compilations, "daily dose", "tiktoks that...", "top 10 clips", "part 1/2" clip dumps).
2. Obvious reposts / stolen clips ("credit: @...", repost channels, split-screen subway-surfers brainrot).
3. Generic low-effort AI slop / brainrot / engagement bait ("like if you agree", "comment your battery %").
4. Ads, sponsored promos, crypto/betting/scam promos, giveaways.
5. Divisive politics, hate speech, drama/gossip beef, NSFW or shocking gore.

TITLE CLEANING RULES (clean_title):
- Strip all hashtags (#shorts, #fyp, #viral, #memes, etc.), excessive emojis, and redundant channel tags.
- Keep it punchy, readable, and faithful to the video (max 90 chars).

OFFICIAL THEMES (choose exactly one):
- humor: Original sketches, absurd comedy, punchlines, parodies
- gaming: Gameplay clips, speedruns, reactions, easter eggs
- sports: Spectacular plays, trickshots, iconic athletic moments
- science: Experiments, science explainers, space, engineering, tech demos
- animals: Funny pets, unusual wildlife, animal moments
- arts: Musical performances, VFX breakdowns, cinema behind-the-scenes, animation
- skills: DIY, crafts, woodworking, painting/drawing, parkour, real-life feats, original challenges
- cooking: Recipes, street food, chef skills, baking, pastry, food hacks
- culture: Unusual history, trivia, Internet culture, fun facts
"""


def estimate_cost_usd(model: str, input_tokens: int, output_tokens: int) -> float:
    pricing = GEMINI_PRICING_PER_1M.get(model, {"input": 0.30, "output": 2.50})
    return (input_tokens / 1_000_000.0) * pricing["input"] + (
        output_tokens / 1_000_000.0
    ) * pricing["output"]


def build_user_prompt(item: JuryInput) -> str:
    payload = {
        "video_id": item.video_id,
        "channel_title": item.channel_title,
        "raw_title": item.title,
        "description": item.description[:400],
        "tags": item.tags[:12],
        "top_comments": item.top_comments[:8],
    }
    return json.dumps(payload, ensure_ascii=False)


class GeminiAIJury:
    """Calls Gemini Flash/Flash-Lite API in text-only structured JSON mode."""

    def __init__(
        self,
        api_key: str | None = None,
        model: str | None = None,
        max_retries: int = 4,
        base_backoff_sec: float = 2.0,
    ) -> None:
        settings = get_pipeline_settings()
        self.api_key = api_key if api_key is not None else settings.GEMINI_API_KEY
        self.model = model or settings.GEMINI_MODEL
        self.max_retries = max_retries
        self.base_backoff_sec = base_backoff_sec
        self._client = None

    def _get_client(self):
        if self._client is None:
            from google import genai  # lazy import so tests work without SDK network

            self._client = genai.Client(api_key=self.api_key)
        return self._client

    def evaluate(self, item: JuryInput) -> JuryEvalResult:
        if not self.api_key:
            return MockAIJury(model=self.model).evaluate(item)

        from google.genai import types

        client = self._get_client()
        last_exc: Exception | None = None
        response = None
        latency_ms = 0.0

        for attempt in range(self.max_retries + 1):
            t0 = time.perf_counter()
            try:
                response = client.models.generate_content(
                    model=self.model,
                    contents=build_user_prompt(item),
                    config=types.GenerateContentConfig(
                        system_instruction=SYSTEM_PROMPT,
                        response_mime_type="application/json",
                        response_schema=JuryVerdict,
                        temperature=0.1,
                    ),
                )
                latency_ms = (time.perf_counter() - t0) * 1000.0
                break
            except Exception as exc:
                last_exc = exc
                msg = str(exc)
                is_retryable = any(
                    code in msg
                    for code in (
                        "429",
                        "RESOURCE_EXHAUSTED",
                        "500",
                        "INTERNAL",
                        "503",
                        "UNAVAILABLE",
                        "504",
                        "DEADLINE_EXCEEDED",
                    )
                )
                if not is_retryable or attempt >= self.max_retries:
                    raise
                time.sleep(self.base_backoff_sec * (2 ** attempt))

        if response is None:
            assert last_exc is not None
            raise last_exc

        raw_text = response.text or "{}"
        verdict = JuryVerdict.model_validate_json(raw_text)

        usage = getattr(response, "usage_metadata", None)
        input_tokens = int(getattr(usage, "prompt_token_count", 0) or 600)
        output_tokens = int(getattr(usage, "candidates_token_count", 0) or 120)

        return JuryEvalResult(
            verdict=verdict,
            model=self.model,
            latency_ms=round(latency_ms, 2),
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            estimated_cost_usd=estimate_cost_usd(self.model, input_tokens, output_tokens),
        )


# --- Deterministic offline heuristic evaluator for tests & local demo without API keys ---
HASHTAG_RE = re.compile(r"#\w+", re.IGNORECASE)
WHITESPACE_RE = re.compile(r"\s+")

TRAP_RULES: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("compilation", re.compile(r"\b(compilation|memes?\s+that|daily\s+dose|tiktoks?\s+that|top\s+\d+\s+(memes?|clips?)|try\s+not\s+to\s+laugh|part\s*\d+/\d+)\b", re.I)),
    ("repost", re.compile(r"\b(repost|stolen|credit\s*:\s*@|clips?\s+hub|aggregator|viral\s+reposts?)\b", re.I)),
    ("brainrot", re.compile(r"\b(skibidi|subway\s+surfers\s+split|like\s+if\s+you\s+agree|comment\s+your\s+battery|free\s+robux|brainrot)\b", re.I)),
    ("ad_promo", re.compile(r"\b(use\s+code\s+\w+\s+for\s+\d+%|sponsored\s+promo|buy\s+my\s+course|crypto\s+signals|casino\s+bonus|get\s+rich\s+fast)\b", re.I)),
    ("nsfw_or_divisive", re.compile(r"\b(nsfw|onlyfans\s+leak|election\s+rigged|hate\s+speech|political\s+rant|drama\s+exposed\s+beef)\b", re.I)),
)

THEME_KEYWORDS: dict[str, tuple[str, ...]] = {
    "gaming": ("speedrun", "minecraft", "elden ring", "fps", "clutch", "zelda", "boss fight", "gaming", "xbox", "playstation", "esports", "nintendo", "mario"),
    "sports": ("trickshot", "dunk", "goal", "basketball", "soccer", "football", "tennis", "skate", "olympic", "f1", "formula 1", "nba", "baseball", "volleyball"),
    "science": ("physics", "nasa", "quantum", "chemistry", "experiment", "black hole", "robot", "engineering", "laser", "rocket", "biology", "science", "atom", "dna"),
    "animals": ("cat", "dog", "puppy", "kitten", "owl", "penguin", "shark", "wildlife", "parrot", "bear", "otter", "fox", "animal", "golden retriever"),
    "arts": ("piano", "guitar", "vfx", "cinema", "movie", "orchestra", "beatbox", "singing", "violin", "film", "animation", "music", "drum", "soundtrack"),
    "skills": ("parkour", "woodworking", "origami", "calligraphy", "painting", "backflip", "rubik", "diy", "craft", "drawing", "juggling"),
    "cooking": ("cooking", "chef", "recipe", "baking", "pastry", "kitchen", "dish", "food", "chocolate", "knife", "steak", "pasta"),
    "culture": ("history", "ancient", "fact", "trivia", "etymology", "museum", "internet lore", "wikipedia", "geography", "language", "century", "roman empire"),
    "humor": ("sketch", "parody", "comedy", "punchline", "pov:", "when your", "standup", "meme", "dad joke", "funny", "sarcastic"),
}


def clean_short_title(raw_title: str) -> str:
    cleaned = HASHTAG_RE.sub("", raw_title)
    cleaned = re.sub(r"[\[\(]\s*(shorts?|viral|fyp)\s*[\]\)]", "", cleaned, flags=re.IGNORECASE)
    cleaned = WHITESPACE_RE.sub(" ", cleaned).strip(" -|!:")
    return cleaned[:90] or raw_title[:90]


class MockAIJury:
    """Offline heuristic AI Jury used automatically when GEMINI_API_KEY is unset or --offline is passed."""

    def __init__(self, model: str = "gemini-2.5-flash-lite") -> None:
        self.model = model

    def evaluate(self, item: JuryInput) -> JuryEvalResult:
        t0 = time.perf_counter()
        blob = " ".join(
            [
                item.title,
                item.description,
                item.channel_title,
                " ".join(item.tags),
                " ".join(item.top_comments),
            ]
        )

        # Check rejection rules
        rejection_reason = None
        for reason, pattern in TRAP_RULES:
            if pattern.search(blob):
                rejection_reason = reason
                break

        # Detect theme via keyword scoring
        lowered = blob.lower()
        scores: dict[str, int] = {t: 0 for t in OFFICIAL_THEMES}
        for theme, keywords in THEME_KEYWORDS.items():
            for kw in keywords:
                if kw in lowered:
                    scores[theme] += 1

        best_theme = max(scores, key=lambda k: scores[k])
        if scores[best_theme] == 0:
            best_theme = item.default_theme if item.default_theme in OFFICIAL_THEMES else "humor"

        is_valid = rejection_reason is None
        quality = 8.4 if is_valid else 2.2
        if is_valid and len(item.top_comments) >= 2:
            quality = min(9.5, quality + 0.5)

        verdict = JuryVerdict(
            is_valid_original=is_valid,
            clean_title=clean_short_title(item.title),
            theme=best_theme,  # type: ignore[arg-type]
            quality_score=round(quality, 1),
            rejection_reason=rejection_reason,
        )

        input_tokens = max(250, int(len(build_user_prompt(item)) / 3.5) + 350)
        output_tokens = 115
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)

        return JuryEvalResult(
            verdict=verdict,
            model=self.model,
            latency_ms=latency_ms,
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            estimated_cost_usd=estimate_cost_usd(self.model, input_tokens, output_tokens),
        )
