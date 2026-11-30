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
