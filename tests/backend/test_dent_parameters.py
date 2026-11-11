import pytest
from backend.app.services.dent_parameters import read_parameters


def tables(**fields):
    identity = dict(id_mu=1, pass_vtd=2, n_tube='3a', n_defekta=4)
    row = dict(identity, source_document='Паспорт и акт обследования', **fields)
    row['_sources'] = {k: {'sheet':'dent_parameters', 'cell':f'A{i+2}', 'value':v, 'formula':False}
                       for i,(k,v) in enumerate(row.items())}
    row['_excel_row'] = 2
    return {'anom':[dict(identity, osob_character='DENT')], 'dent_parameters':[row]}


def test_missing_secondary_is_unknown_and_decimal_comma():
    parsed, sources = next(iter(read_parameters(tables(limit_strain='0,14')).values()))
    assert parsed['secondary']=='unknown'
    assert parsed['material']['limitStrain']==.14
    assert sources['limitStrain']['value']=='0,14'


@pytest.mark.parametrize('fields', [dict(limit_strain=14), dict(young_mpa=True), dict(steel_origin='guess'),
    dict(working_pressure_mpa=5, pressure_source='anom.pd'), dict(secondary=''), dict(extra_column=123)])
def test_invalid_values(fields):
    if fields == {'secondary':''}:
        assert next(iter(read_parameters(tables(**fields)).values()))[0]['secondary']=='unknown'
    else:
        with pytest.raises(ValueError): read_parameters(tables(**fields))


def test_formula_and_wrong_identity_rejected():
    data=tables(young_mpa=206000)
    data['dent_parameters'][0]['_sources']['young_mpa']['formula']=True
    with pytest.raises(ValueError, match='формула'): read_parameters(data)
    data=tables()
    data['anom'][0]['pass_vtd']=99
    with pytest.raises(ValueError, match='ключ'): read_parameters(data)
