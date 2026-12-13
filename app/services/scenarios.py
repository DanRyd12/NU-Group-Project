from app.repositories import scenarios as scen_repo
from app.models import Scenario, AnswerOption


def db_to_dict(scenario):
    return {
        "id": scenario.id,
        "question": scenario.question,
        "context": scenario.context,
        "options": [
            {"id": c.id, "text": c.text}
            for c in scenario.options
        ],
    }

def create_scenario(scenario):
    scores = [o["score"] for o in scenario["options"]]
    if sorted(scores) != [0, 1, 3]:
        raise ValueError("Options must be scored 3, 1 and 0 (one each).")

    scenario = Scenario(
        question=scenario["question"].strip(),
        context=(scenario["context"] or "").strip(),
        options=[AnswerOption(**o) for o in scenario["options"]],
        is_active=scenario["is_active"],
    )
    return scen_repo.add(scenario)


def edit_scenario(scenario, data):
    scores = [o["score"] for o in data["options"]]
    if sorted(scores) != [0, 1, 3]:
        raise ValueError("Options must be scored 3, 1 and 0 (one each).")

    scenario.question = data["question"].strip()
    scenario.context = (data["context"] or "").strip()
    scenario.is_active = data["is_active"]

    for option, new in zip(scenario.options, data["options"]):
        option.text = new["text"]
        option.score = new["score"]
        option.feedback = new["feedback"]
    
    return scen_repo.add(scenario)


def miss_rates():
    rows = scen_repo.get_miss_counts()
    result = [
        {
            "id": r.id,
            "question": r.question,
            "total": r.total,
            "missed": r.missed,
            "percent": round(100 * r.missed / r.total) if r.total else 0,
        }
        for r in rows
    ]

   # Lamba suggestion by claude
    return sorted(result, key=lambda d: d["percent"], reverse=True)