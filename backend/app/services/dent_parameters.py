"""Чтение дополнительного листа по точному ключу объекта, прохода, трубы и дефекта.

Лист формируется из паспортов/обследований поставщиком данных. Его значения
поступают в тот же расчёт, что и API, но сохраняют адреса исходных ячеек.
"""
from pydantic import ValidationError
from ..schemas import DentAssessment
from .legacy_core import _as_text

KEYS = ('id_mu', 'pass_vtd', 'n_tube', 'n_defekta')
MATERIAL = {
    'young_mpa': 'youngMpa', 'yield_mpa': 'yieldMpa', 'tensile_mpa': 'tensileMpa',
    'limit_strain': 'limitStrain', 'toughness_mpa_sqrt_m': 'toughness',
    'working_pressure_mpa': 'workingPressure', 'steel_origin': 'steel',
}
ASSESSMENT = {
    'source_document': 'evidence', 'secondary': 'secondary', 'sector': 'sector',
    'weld_zone': 'weldZone', 'surface_depth_mm': 'surfaceDepthMm',
    'pressure_source': 'pressureSource',
}


def key(row):
    return tuple(_as_text(row.get(k)) for k in KEYS)


def read_parameters(tables):
    dents = {key(r) for r in tables['anom'] if str(r.get('osob_character', '')).strip().upper() == 'DENT'}
    result = {}
    for row in tables.get('dent_parameters', []):
        prefix = f"dent_parameters, строка {row['_excel_row']}: "
        identity = key(row)
        if any(v is None for v in identity) or identity not in dents:
            raise ValueError(prefix + 'ключ не соответствует вмятине в anom')
        if identity in result:
            raise ValueError(prefix + 'повторный ключ вмятины')
        payload, material, sources = {'secondary': 'unknown'}, {}, {}
        for field, cell in row['_sources'].items():
            if cell['value'] in (None, ''):
                continue
            if field not in {*KEYS, *MATERIAL, *ASSESSMENT}:
                raise ValueError(prefix + f'неизвестная колонка {field}')
            if cell.get('formula'):
                raise ValueError(prefix + f'{field}: требуется значение, а не формула')
            if field in KEYS:
                continue
            target = MATERIAL.get(field) or ASSESSMENT[field]
            value = cell['value']
            if target in ('youngMpa', 'yieldMpa', 'tensileMpa', 'limitStrain', 'toughness', 'workingPressure', 'surfaceDepthMm'):
                if isinstance(value, bool):
                    raise ValueError(prefix + f'{field}: требуется число')
                if isinstance(value, str):
                    value = value.strip().replace(',', '.')
            (material if field in MATERIAL else payload)[target] = value
            sources[target] = cell
        if material:
            payload['material'] = material
        if material.get('workingPressure') is not None and payload.get('pressureSource', 'manual') != 'manual':
            raise ValueError(prefix + 'задайте либо working_pressure_mpa, либо pressure_source')
        try:
            parsed = DentAssessment.model_validate(payload).model_dump(exclude_none=True)
            parsed['evidence'] = parsed['evidence'].strip()
            if len(parsed['evidence']) < 10:
                raise ValueError('source_document: укажите документ-источник (от 10 символов)')
        except (ValidationError, ValueError) as exc:
            raise ValueError(prefix + str(exc)) from exc
        result[identity] = (parsed, sources)
    return result
