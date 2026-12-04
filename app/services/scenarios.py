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
    )
    return scen_repo.add(scenario)


def edit_scenario(scenario):
    scores = [o["score"] for o in scenario["options"]]
    if sorted(scores) != [0, 1, 3]:
        raise ValueError("Options must be scored 3, 1 and 0 (one each).")

    scenario = Scenario(
        question=scenario["question"].strip(),
        context=(scenario["context"] or "").strip(),
        options=[AnswerOption(**o) for o in scenario["options"]],
    )
    
    return scen_repo.ed(scenario)