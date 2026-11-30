import pytest
from backend.app.services.dent_selection import assess_geometry


def assess(d=530,t=7,l=200,w=150,h=10,**kw):
    return assess_geometry(d,t,l,w,h,{'evidence':'Акт обследования 12','secondary':'absent',**kw})


def test_shallow_strict_boundary():
    assert assess(h=.999,secondary='present')['category']=='C'
    assert assess(h=1)['category'] is None
    assert assess(d=701,h=2.999)['category']=='C'
    assert assess(d=700,h=2.999)['category'] is None


def test_surface_threshold_and_unknown():
    assert assess(l=80,w=80,h=10,secondary='present',surfaceDepthMm=.7)['model']=='РМ3'
    assert assess(l=80,w=80,h=10,secondary='present',surfaceDepthMm=.71,sector='upper')['model']=='РМ1+РМ2'
    assert assess(l=80,w=80,h=10,secondary='unknown')['category'] is None


def test_regular_lower_weld_crack_floor():
    r=assess(sector='lower',weldZone='yes',secondary='present',surfaceDepthMm=.2)
    assert r['model']=='РМ1+РМ2'
    assert r['steps']['crackDepthMm']==pytest.approx(.7)
    assert r['pressureMpa'] is None


def test_regular_upper_without_damage():
    assert assess(sector='upper')['model']=='РМ2'


@pytest.mark.parametrize('length,width,depth,category',[(32,31,6.89,'C'),(19,107,4.24,'A'),(61,30,5.14,'B'),(66,90,3.18,'C')])
def test_method_examples(length,width,depth,category):
    r=assess(l=length,w=width,h=depth)
    assert r['preliminaryCategory']==category


@pytest.mark.parametrize('secondary', ['present', 'absent', 'unknown'])
def test_shallow_category_applies_only_to_dent(secondary):
    result=assess(h=.9,secondary=secondary)
    assert result['category']=='C'
    assert result['categoryScope']=='dent_only'
    assert result['pressureMpa'] is None
    assert 'отдельная дополнительная оценка' in ' '.join(result['messages'])
    assert 'не распространяется' in ' '.join(result['messages'])


@pytest.mark.parametrize('diameter,depth', [(530,1),(700,1),(701,3)])
def test_exact_depth_boundary_is_not_shallow(diameter,depth):
    assert assess(d=diameter,h=depth).get('categoryScope')!='dent_only'


@pytest.mark.parametrize('length,width,depth',[(19,107,4.24),(61,30,5.14)])
def test_reference_small_examples_require_rm2(length,width,depth):
    result=assess(l=length,w=width,h=depth)
    assert result['status']=='awaiting_rm2'
    assert result['category'] is None
