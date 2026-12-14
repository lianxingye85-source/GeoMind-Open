"""Preserve student text when opening teacher exports in spreadsheet software."""
import re

_FORMULA_PREFIX = re.compile(r'^[\s\ufeff]*[=+@＝＋－＠-]')


def literal_text(value):
    text = "" if value is None else str(value)
    return "'" + text if _FORMULA_PREFIX.match(text) else text
