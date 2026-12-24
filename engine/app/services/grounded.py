import re

from app.core.errors import EngineError
from app.services.generation import Candidate, DeckGenerator


def locate_excerpt(source_text: str, excerpt: str) -> str | None:
    tokens = excerpt.split()
    if len(tokens) < 3:
        return None
    pattern = r"\s+".join(re.escape(token) for token in tokens)
    match = re.search(pattern, source_text)
    if match is None:
        match = re.search(pattern, source_text, flags=re.IGNORECASE)
    if match is None:
        return None
    return match.group(0)


def _normalized_question(question: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", question.lower()).strip()


def clean_candidates(candidates: list[Candidate], source_text: str) -> list[Candidate]:
    cleaned: list[Candidate] = []
    seen_questions: set[str] = set()
    for candidate in candidates:
        question = " ".join(candidate.question.split()).strip()
        answer = " ".join(candidate.answer.split()).strip()
        excerpt = " ".join(candidate.source_excerpt.split()).strip()
        if not (8 <= len(question) <= 260 and question.endswith("?")):
            continue
        if not (2 <= len(answer) <= 900):
            continue
        if not (12 <= len(excerpt) <= 900):
            continue
        located = locate_excerpt(source_text, excerpt)
        if located is None:
            continue
        key = _normalized_question(question)
        if not key or key in seen_questions:
            continue
        seen_questions.add(key)
        cleaned.append(Candidate(question=question, answer=answer, source_excerpt=located))
    return cleaned


async def generate_grounded_cards(
    source_text: str,
    generator: DeckGenerator,
    minimum: int = 10,
    maximum: int = 15,
    max_calls: int = 2,
) -> list[Candidate]:
    collected: list[Candidate] = []
    seen_questions: set[str] = set()
    for _ in range(max_calls):
        raw = await generator.generate(source_text)
        for candidate in clean_candidates(raw, source_text):
            key = _normalized_question(candidate.question)
            if key in seen_questions:
                continue
            seen_questions.add(key)
            collected.append(candidate)
        if len(collected) >= minimum:
            break
    if len(collected) < minimum:
        raise EngineError(
            "insufficient_grounded_cards",
            "Pebble could not find 10 supported Cards in this material. Try a richer passage.",
            422,
        )
    return collected[:maximum]
