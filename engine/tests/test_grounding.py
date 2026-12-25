import pytest
from app.core.errors import EngineError
from app.services.generation import Candidate, LocalGroundedGenerator
from app.services.grounded import clean_candidates, generate_grounded_cards, locate_excerpt

SOURCE = (
    "Cellular respiration is the set of metabolic reactions that convert nutrients into adenosine triphosphate. "
    "Mitochondria are membrane-bound organelles that generate most of the cell's supply of adenosine triphosphate. "
    "Glycolysis is the first stage of cellular respiration and takes place in the cytoplasm of the cell."
)


class FakeGenerator:
    mode = "fake"

    def __init__(self, batches: list[list[Candidate]]) -> None:
        self.batches = batches
        self.calls = 0

    async def generate(self, source_text: str) -> list[Candidate]:
        batch = self.batches[min(self.calls, len(self.batches) - 1)]
        self.calls += 1
        return batch


def candidate(index: int, excerpt: str) -> Candidate:
    return Candidate(
        question=f"What is concept {index}?",
        answer=f"Concept {index} is explained in the passage.",
        source_excerpt=excerpt,
    )


def test_locate_excerpt_returns_exact_source_substring() -> None:
    source = "Alpha   beta\ngamma delta epsilon. Omega."
    located = locate_excerpt(source, "alpha beta gamma delta")
    assert located == "Alpha   beta\ngamma delta"
    assert locate_excerpt(source, "not in the source at all") is None
    assert locate_excerpt(source, "Alpha beta") is None


def test_clean_candidates_rejects_invalid_and_duplicate() -> None:
    raw = [
        candidate(1, "Cellular respiration is the set of metabolic reactions"),
        candidate(1, "Cellular respiration is the set of metabolic reactions"),
        candidate(2, "not present in source"),
        Candidate(
            question="No question mark", answer="Answer", source_excerpt="Mitochondria are membrane-bound organelles"
        ),
    ]
    cleaned = clean_candidates(raw, SOURCE)
    assert len(cleaned) == 1
    assert cleaned[0].source_excerpt in SOURCE


async def test_generate_grounded_cards_retries_and_drops_unsupported() -> None:
    batches = [
        [candidate(1, "Cellular respiration is the set of metabolic reactions")],
        [
            candidate(2, "Mitochondria are membrane-bound organelles"),
            candidate(3, "Glycolysis is the first stage of cellular respiration"),
            candidate(1, "Cellular respiration is the set of metabolic reactions"),
        ],
    ]
    generator = FakeGenerator(batches)
    cards = await generate_grounded_cards(
        SOURCE,
        generator,
        minimum=3,
        maximum=4,
        max_calls=2,  # type: ignore[arg-type]
    )
    assert generator.calls == 2
    assert len(cards) == 3
    assert len({card.question for card in cards}) == 3


async def test_generate_grounded_cards_fails_when_too_few() -> None:
    generator = FakeGenerator([[candidate(1, "Cellular respiration is the set of metabolic reactions")]])
    with pytest.raises(EngineError) as error:
        await generate_grounded_cards(SOURCE, generator, minimum=10, max_calls=2)  # type: ignore[arg-type]
    assert error.value.code == "insufficient_grounded_cards"
    assert generator.calls == 2


async def test_generate_grounded_cards_caps_at_maximum() -> None:
    excerpts = [
        "Cellular respiration is the set of metabolic reactions",
        "Mitochondria are membrane-bound organelles",
        "Glycolysis is the first stage of cellular respiration",
    ]
    batch = [candidate(index, excerpts[index % len(excerpts)]) for index in range(20)]
    generator = FakeGenerator([batch])
    cards = await generate_grounded_cards(
        SOURCE,
        generator,
        minimum=1,
        maximum=15,
        max_calls=1,  # type: ignore[arg-type]
    )
    assert len(cards) == 15


async def test_local_generator_handles_lowercase_sentences_and_repeated_terms() -> None:
    source = (
        "soundgraph treats music as a graph where records and relationships are stored separately. "
        "each relationship links a source record with a target record inside the same structure. "
        "genres subgenres artists and albums exist together so listeners can compare how music connects. "
        "knowledge graphs represent information through entities and connections rather than isolated facts."
    )
    cards = await generate_grounded_cards(
        source, LocalGroundedGenerator(), minimum=10, maximum=15, max_calls=1
    )
    assert 10 <= len(cards) <= 15
    assert len({card.question for card in cards}) == len(cards)
    for card in cards:
        assert card.source_excerpt in source
        assert card.question.endswith("?")


async def test_local_generator_is_extractive_and_produces_ten_to_fifteen() -> None:
    source = (
        "Cellular respiration is the set of metabolic reactions that convert nutrients into adenosine triphosphate. "
        "Mitochondria are membrane-bound organelles that generate most of the cell's supply of adenosine triphosphate. "
        "Glycolysis is the first stage of cellular respiration and takes place in the cytoplasm of the cell. "
        "The citric acid cycle is a series of chemical reactions that release stored energy through oxidation. "
        "Oxidative phosphorylation is the process in which cells use enzymes to oxidize nutrients. "
        "Adenosine triphosphate is the principal energy carrier for most cellular processes. "
        "Enzymes are proteins that act as biological catalysts by lowering activation energy. "
        "Diffusion is the passive movement of molecules from higher to lower concentration. "
        "Osmosis is the movement of water across a semipermeable membrane toward higher solute concentration. "
        "The cell membrane is a selectively permeable barrier that controls what enters and leaves the cell. "
        "Photosynthesis is the process by which green plants convert light energy into chemical energy. "
        "Chlorophyll is the green pigment in plants that absorbs light energy for photosynthesis. "
    )
    generator = LocalGroundedGenerator()
    cards = await generate_grounded_cards(source, generator, minimum=10, maximum=15, max_calls=1)
    assert 10 <= len(cards) <= 15
    for card in cards:
        assert card.source_excerpt in source
        assert card.question.endswith("?")
        assert card.answer
