import pytest
from backend.app.services.dent_strength import ro_parameters,regular

M=dict(youngMpa=206000,yieldMpa=460,tensileMpa=589,limitStrain=.14,toughness=65,workingPressure=7.4,steel='domestic')

def test_reference_material():
    n,y=ro_parameters(206000,460,589,.14,'domestic')
    assert n==pytest.approx(17.10301786,rel=1e-7)
    assert y==pytest.approx(439.419,abs=.001)

def test_models_root_and_order():
    r=regular(1420,15.7,1571,1097,55.38,M,1.57)
    models=r['steps']['models']
    assert models['РМ1']['pressureMpa']<models['РМ2']['pressureMpa']
    for model in models.values():assert model['criterion']==pytest.approx(1,abs=1e-10)
    assert r['category']=='C'

def test_invalid_crack_and_material():
    with pytest.raises(ValueError):regular(1420,15.7,1571,1097,55.38,M,15.7)
    with pytest.raises(ValueError):regular(1420,15.7,1571,1097,55.38,{},1)
