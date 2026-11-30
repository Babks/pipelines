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


@pytest.mark.parametrize('eps,stress',[(.01,497),(.02,522),(.03,536),(.04,545),(.05,553),(.06,560)])
def test_reference_table_2552(eps,stress):
    # Таблица 2.5.5.2, печатная стр. 34: напряжения округлены до МПа.
    from backend.app.services.dent_strength import root_increasing,strain
    n,y=ro_parameters(206000,460,589,.14,'domestic')
    actual=root_increasing(lambda s:strain(s,206000,n,y),eps)
    assert actual==pytest.approx(stress,abs=1)


def test_reference_table_2556_both_categories():
    result=regular(1420,15.7,1571,1097,55.38,M,1.57)
    assert {v['category'] for v in result['steps']['models'].values()}=={'C'}


@pytest.mark.parametrize('delta,expected_percent',[(1.5,.47983878192863066),(3.,.4130577231297623)])
def test_reference_contour_threshold_discrepancy(delta,expected_percent):
    # Независимая подстановка в (2.5.1.8–10) и п.2.2.8.
    # Альтернативный delta=3 воспроизводит округлённые 0,41% таблицы,
    # но не заменяет правило половины типового порога в production.
    from math import pi,acos,sqrt
    d,t,l,w,h=1420,15.7,1571,1097,55.38
    ar=pi*(l/2)/(2*acos((delta/h)**(1/3)))
    br=pi*(w/2)/(2*acos((delta/h)**(1/3)))
    e1=3*h*pi*pi*t/(8*ar*ar)
    e2=2*h*t/d**2*(3*pi*pi*d*d/(16*br*br)-1)
    ep=.5*max(e1,e2,2/sqrt(3)*sqrt(e1*e1+e2*e2+e1*e2))
    assert ep*100==pytest.approx(expected_percent)
    actual=regular(d,t,l,w,h,M,1.57)['steps']
    assert actual['deltaMm']==1.5
    assert actual['epsilonP']*100==pytest.approx(.47983878192863066)
