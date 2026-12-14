"""Validate the published course registry and externally supplied state selections."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def load_registry():
    rows = json.loads((ROOT / "courses/registry.json").read_text(encoding="utf-8"))
    if not isinstance(rows, list) or not rows:
        raise ValueError("课程注册表为空")
    for row in rows:
        if (type(row.get("id")) is not int or not isinstance(row.get("key"), str)
                or not re.fullmatch(r"[A-Z][A-Z0-9_]*", row.get("code", ""))
                or not isinstance(row.get("stages"), list) or len(row["stages"]) != 4):
            raise ValueError("课时须有稳定编号、代码、名称和四个阶段")
    for field in ("id", "key", "code"):
        if len({r[field] for r in rows}) != len(rows):
            raise ValueError("课时注册冲突")
    return rows


def validate_selection(changes, keys, stages):
    if not changes or set(changes) - set(keys):
        raise ValueError("课时未注册")
    for value in changes.values():
        if stages:
            if not isinstance(value, list) or len(value) != 4 or any(type(v) is not bool for v in value):
                raise ValueError("每课时须提供四个环节的开放状态")
        elif type(value) is not bool:
            raise ValueError("请提供课程的开放状态")


def validate_state(state, registry):
    # These containers are consumed by both generations of the teacher dashboard.
    for key, kind in (("fields", dict), ("completed", list), ("aiHistory", list), ("logs", list)):
        if key in state and state[key] is not None and not isinstance(state[key], kind):
            raise ValueError("学习记录字段格式错误：" + key)
    numbered = {str(r["id"]).zfill(3) for r in registry}
    keyed = {r["key"] for r in registry}
    for key in ("investigationCasesV43",):
        entries = state.get(key, {})
        if not isinstance(entries, dict) or set(entries) - numbered:
            raise ValueError("包含未注册的案卷")
    ai = state.get("lessonAI", {})
    if not isinstance(ai, dict) or set(ai) - keyed:
        raise ValueError("包含未注册的课时")
    if any(re.fullmatch(r"(?:climate(?:9|Lesson[12])?|lesson(?:9|10|11|12)|topic[56]Lesson[12])", key, re.I) for key in state):
        raise ValueError("包含未注册的课时记录")
    # These structures are accessed by the legacy write/merge path.
    lesson = state.get("topic1Lesson2", {})
    if not isinstance(lesson, dict) or any(not isinstance(lesson.get(k, {}), dict)
                                           for k in ("fields", "signedReviewReport") if lesson.get(k) is not None):
        raise ValueError("案卷记录格式错误")
    if not isinstance(lesson.get("completed", []), list):
        raise ValueError("案卷进度格式错误")
