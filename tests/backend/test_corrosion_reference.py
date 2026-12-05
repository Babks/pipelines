"""Числа из приложения В СТО 2-2.3-112-2007, печатные стр. 32–33."""
import pytest
from backend.app.services.legacy_core import calculate_single_defect


@pytest.mark.parametrize('length,depth,q,pressure,passes', [
    (500, 5.3, 1.98, 13.13, True),
    (1000, 6.8, 3.56, 11.13, False),
])
def test_sto_single_examples(length, depth, q, pressure, passes):
    result = calculate_single_defect(1420, 18.7, 588.4, length, depth, 7.4, 1.1, 1.34, 1.1, .9)
    assert result['Q'] == pytest.approx(q, abs=.005)
    assert result['p_cr_mpa'] == pytest.approx(pressure, abs=.005)
    assert result['R1_mpa'] == pytest.approx(359.27, abs=.005)
    assert result['K_STO'] == pytest.approx(1.58466, abs=.000005)
    assert result['passes'] is passes
    # В примерах K округлён до 1,6; в приложении деление выполняется без округления.
    assert result['p_allow_mpa'] == pytest.approx(result['p_cr_mpa']/result['K_STO'])
