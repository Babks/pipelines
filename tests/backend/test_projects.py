from io import BytesIO
from pathlib import Path
from fastapi.testclient import TestClient
from openpyxl import load_workbook
from backend.app.main import app

SAMPLE = Path(__file__).resolve().parents[2] / 'docs/reference/received/0936a617-4998-43d9-8020-97b5606c3f69.xlsx'


def test_import_persistence_recalculation_export(tmp_path, monkeypatch):
    monkeypatch.setenv('VTD_DATA_DIR', str(tmp_path))
    client = TestClient(app)
    response = client.post('/api/import', files={'file': ('sample.xlsx', SAMPLE.read_bytes())})
    assert response.status_code == 200, response.text
    project = response.json()
    assert sum(len(d.get('members',[])) or 1 for d in project['defects']) == 61
    d = next(d for d in project['defects'] if d['sourceId'] == '91199328')
    assert abs(d['result']['pressureMpa'] - 13.5950631787) < 1e-8
    assert d['result']['status'] == 'provisional'
    assert d['source']['fields']['osob_dlina']['cell'] == 'AL31'
    assert 'tables' not in project
    restored = client.get('/api/projects/' + project['id']).json()
    assert restored == project
    recalculated = client.post('/api/projects/' + project['id'] + '/recalculate').json()
    assert recalculated['defects'] == project['defects']
    export = client.get('/api/projects/' + project['id'] + '/export')
    wb = load_workbook(BytesIO(export.content), data_only=True)
    assert wb['Результаты'].max_row == len(project['defects'])+1
    row = next(row for row in wb['Результаты'].values if row[0]=='91199328')
    assert isinstance(row[7], float)
    wb.close()


def test_invalid_book_is_not_saved(tmp_path, monkeypatch):
    monkeypatch.setenv('VTD_DATA_DIR', str(tmp_path))
    client = TestClient(app)
    response = client.post('/api/import', files={'file': ('bad.xlsx', b'not a workbook')})
    assert response.status_code == 422
    assert client.get('/api/projects').json() == []


def test_desktop_session_requires_token(monkeypatch):
    monkeypatch.setenv('VTD_SESSION_TOKEN', 'test-secret')
    client = TestClient(app)
    assert client.get('/api/health').status_code == 403
    assert client.get('/api/health', headers={'X-VTD-Session': 'test-secret'}).status_code == 200


def test_dent_assessment_persists_and_recalculates(tmp_path, monkeypatch):
    monkeypatch.setenv('VTD_DATA_DIR',str(tmp_path))
    wb=load_workbook(SAMPLE)
    ws=wb['anom']; columns={c.value:c.column for c in ws[1]}
    for field,value in {'osob_character':'DENT','osob_dlina':19,'osob_shirina':107,'osob_glubina':4.24}.items():
        ws.cell(2,columns[field],value)
    stream=BytesIO();wb.save(stream);wb.close()
    client=TestClient(app)
    p=client.post('/api/import',files={'file':('dent.xlsx',stream.getvalue())}).json()
    dent=next(d for d in p['defects'] if d['kind']=='dent')
    url=f"/api/projects/{p['id']}/dents/{dent['id']}/rm3"
    assert client.post(url,json={'evidence':'Акт обследования 12','surfaceDepthMm':-1}).status_code==422
    result=client.post(url,json={'evidence':'Акт обследования 12','secondary':'absent','sector':'upper'}).json()
    d=next(d for d in result['defects'] if d['kind']=='dent')
    assert d['result']['status']=='awaiting_rm2'
    assert d['result']['category'] is None
    assert d['assessment']['sector']=='upper'
    restored=client.get(f"/api/projects/{p['id']}").json()
    assert restored==result


def test_regular_calculation_through_api(tmp_path, monkeypatch):
    monkeypatch.setenv('VTD_DATA_DIR',str(tmp_path))
    wb=load_workbook(SAMPLE);ws=wb['anom'];cols={c.value:c.column for c in ws[1]}
    for key,value in {'osob_character':'DENT','osob_dlina':500,'osob_shirina':400,'osob_glubina':10}.items():ws.cell(2,cols[key],value)
    buf=BytesIO();wb.save(buf);wb.close()
    client=TestClient(app);p=client.post('/api/import',files={'file':('dent.xlsx',buf.getvalue())}).json()
    d=next(d for d in p['defects'] if d['kind']=='dent')
    payload={'evidence':'Паспорт материала и акт обследования','secondary':'absent','sector':'upper',
             'material':dict(youngMpa=206000,yieldMpa=460,tensileMpa=589,limitStrain=.14,toughness=65,workingPressure=5.39,steel='domestic')}
    response=client.post(f"/api/projects/{p['id']}/dents/{d['id']}/rm3",json=payload)
    assert response.status_code==200
    result=next(d for d in response.json()['defects'] if d['kind']=='dent')['result']
    assert result['pressureMpa']>0
    assert 'РМ2' in result['steps']['models']
    assert result['category'] in ['A','B','C']


def test_automatic_dent_parameters_import(tmp_path, monkeypatch):
    """Полный расчёт запускается загрузкой книги, без POST настроек карточки."""
    monkeypatch.setenv('VTD_DATA_DIR', str(tmp_path))
    wb = load_workbook(SAMPLE)
    ws = wb['anom']; cols = {c.value:c.column for c in ws[1]}
    for field, value in {'osob_character':'DENT','osob_dlina':500,'osob_shirina':400,'osob_glubina':10}.items():
        ws.cell(2, cols[field], value)
    params = wb.create_sheet('dent_parameters')
    fields = ['id_mu','pass_vtd','n_tube','n_defekta','source_document','secondary','sector',
              'young_mpa','yield_mpa','tensile_mpa','limit_strain','toughness_mpa_sqrt_m','pressure_source','steel_origin']
    values = [ws.cell(2, cols[k]).value for k in fields[:4]]
    params.append(fields)
    params.append(values + ['Паспорт трубы и акт ВТД 12','absent','upper',206000,460,589,.14,65,'anom.pd','domestic'])
    stream=BytesIO(); wb.save(stream)
    client=TestClient(app)
    response=client.post('/api/import',files={'file':('automatic.xlsx',stream.getvalue())})
    assert response.status_code==200, response.text
    project=response.json(); d=next(d for d in project['defects'] if d['kind']=='dent')
    assert d['result']['pressureMpa']>0
    assert d['result']['steps']['materialSources']['youngMpa']['sheet']=='dent_parameters'
    assert d['result']['steps']['materialSources']['workingPressure']['sheet']=='anom'
    assert 'material' not in d['assessment']
    assert d['materialDefaults']['youngMpa']==206000
    assert client.get('/api/projects/'+project['id']).json()==project
    assert client.post('/api/projects/'+project['id']+'/recalculate').json()['defects']==project['defects']
    # Дубликаты запрещены: нельзя неявно выбрать один из паспортов.
    params.append(values + ['Другой паспорт трубы','absent','upper',206000,460,589,.14,65,'anom.pd','domestic'])
    stream=BytesIO();wb.save(stream);wb.close()
    bad=client.post('/api/import',files={'file':('duplicate.xlsx',stream.getvalue())})
    assert bad.status_code==422
    assert 'повторный ключ' in bad.json()['detail']
