"""Параметры вмятины: исходные ячейки и ручные поправки хранятся раздельно."""
from math import isfinite


def numeric(cell):
    if not cell or cell.get('formula'):
        return None
    try:
        value = float(str(cell['value']).replace(',', '.'))
        return value if isfinite(value) and value > 0 else None
    except (ValueError, TypeError, KeyError):
        return None


def resolve_material(raw, pipe, assessment, imported=None, imported_sources=None):
    defaults, sources, candidates = {}, {}, {}
    # Значение трубы используется первым; anom служит запасным источником.
    for key, field in {'yieldMpa': 'predel_tekuchesti', 'tensileMpa': 'predel_prochnosti'}.items():
        p, a = pipe['_sources'].get(field), raw['_sources'].get(field)
        if numeric(p) is not None and numeric(a) is not None and numeric(p) != numeric(a):
            continue  # При конфликте пользователь задаёт значение по документу.
        cell = p if numeric(p) is not None else a
        if numeric(cell) is not None:
            defaults[key], sources[key] = numeric(cell), cell
    # Сохраняем обе ячейки: одинаковое название поля не устраняет расхождения.
    for sheet, row in [('anom', raw), ('weld', pipe)]:
        for field in ('pd', 'maop', 'psw'):
            cell = row['_sources'].get(field)
            if numeric(cell) is not None:
                candidates[f'{sheet}.{field}'] = cell
    for key, value in ((imported or {}).get('material') or {}).items():
        defaults[key] = value
        sources[key] = (imported_sources or {})[key]
    material = {**defaults, **{k: v for k, v in (assessment.get('material') or {}).items() if v is not None}}
    provenance = {k: {'kind': 'excel', **v} for k, v in sources.items()}
    for key, value in (assessment.get('material') or {}).items():
        if value is not None:
            provenance[key] = {'kind': 'manual', 'value': value, 'evidence': assessment.get('evidence', '')}
    selected = assessment.get('pressureSource', 'manual')
    if selected != 'manual':
        if selected not in candidates:
            raise ValueError('Выбранная ячейка давления не содержит положительного числа')
        material['workingPressure'] = numeric(candidates[selected])
        provenance['workingPressure'] = {'kind': 'excel', **candidates[selected]}
    return defaults, sources, candidates, material, provenance
