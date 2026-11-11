import pytest
from backend.app.services.dent_inputs import resolve_material


def row(sheet, **values):
    return {'_sources': {key: {'sheet': sheet, 'cell': f'A{i+2}', 'value': value, 'formula': False} for i, (key, value) in enumerate(values.items())}}


def test_excel_defaults_and_explicit_pressure():
    raw = row('anom', predel_tekuchesti=400, predel_prochnosti=510, pd=5.39, psw=3.82)
    pipe = row('weld', predel_tekuchesti=400, predel_prochnosti=510)
    defaults, sources, candidates, material, provenance = resolve_material(raw, pipe, {})
    assert defaults == {'yieldMpa': 400, 'tensileMpa': 510}
    assert sources['yieldMpa']['sheet'] == 'weld'
    assert 'workingPressure' not in material
    result = resolve_material(raw, pipe, {'pressureSource': 'anom.psw'})
    assert result[3]['workingPressure'] == 3.82
    assert result[4]['workingPressure']['sheet'] == 'anom'


def test_override_conflict_and_formula():
    raw = row('anom', predel_tekuchesti=400, predel_prochnosti=510, pd=5.39)
    pipe = row('weld', predel_tekuchesti=450)
    raw['_sources']['pd']['formula'] = True
    result = resolve_material(raw, pipe, {'material': {'yieldMpa': 420}, 'evidence': 'Сертификат 12'})
    assert 'yieldMpa' not in result[0]
    assert result[3]['yieldMpa'] == 420
    assert result[4]['yieldMpa']['kind'] == 'manual'
    assert raw['_sources']['predel_tekuchesti']['value'] == 400
    with pytest.raises(ValueError):
        resolve_material(raw, pipe, {'pressureSource': 'anom.pd'})
