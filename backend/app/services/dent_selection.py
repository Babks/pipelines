"""Выбор ветви по таблицам 2.3/2.4 и пп. 2.2.3, 2.2.17–20."""
from math import isfinite, sqrt
from .dent_rm3 import calculate_rm3


def assess_geometry(diameter, wall, length, width, depth, assessment):
    values=(diameter,wall,length,width,depth)
    if any(isinstance(v,bool) or not isinstance(v,(float,int)) or not isfinite(v) or v<=0 for v in values) or diameter<=2*wall:
        raise ValueError('Проверьте геометрию: положительные размеры и D > 2t')
    threshold=min(.1*wall,1.)
    steps={'surfaceThresholdMm':threshold,'smallLimitMm':2.5*sqrt(diameter/2*wall)}
    result={'status':'needs_parameters','category':None,'pressureMpa':None,'steps':steps,'messages':[]}
    if depth < (1 if diameter<=700 else 3):
        return {**result,'status':'provisional','category':'C','method':'Таблица 2.3, строка 3',
                'categoryScope':'dent_only',
                'messages':['Категория C относится только к самой вмятине по условию очень малой глубины. '
                            'При наличии вторичного повреждения требуется его отдельная дополнительная оценка; '
                            'категория C на него не распространяется.']}
    secondary=assessment.get('secondary', 'absent' if assessment.get('evidence') else 'unknown')
    surface=assessment.get('surfaceDepthMm')
    if secondary=='present' and surface is not None and (not isfinite(surface) or surface<0):
        raise ValueError('Глубина вторичного повреждения должна быть неотрицательной')
    if secondary=='unknown':
        result['messages']=['Укажите сведения о вторичных повреждениях.'];return result
    if max(length,width)<=steps['smallLimitMm'] and (secondary=='absent' or surface is not None and surface<=threshold):
        rm3=calculate_rm3(diameter,wall,length,width,depth,True)
        # Уточнение РМ3 применяется без других дефектов внутри контура.
        if secondary=='present' and rm3.get('preliminaryCategory') in ('A','B'):
            rm3['status']='awaiting_rm2'
        return {**result,**rm3,'steps':steps|rm3['steps'],'messages':['Основание: '+assessment.get('evidence','')]}
    sector=assessment.get('sector','unknown');weld=assessment.get('weldZone','unknown')
    if sector=='unknown' or sector=='lower' and weld=='unknown':
        result['messages']=['Для регулярной модели укажите сектор и влияние сварного соединения.'];return result
    pair=secondary=='present' or sector=='lower' and weld=='yes'
    crack=(surface if surface is not None else .1*wall) if secondary=='present' else .1*wall if pair else None
    if pair and sector=='lower' and weld=='yes':crack=max(crack,.1*wall)
    # Пункт 2.2.3 исключает РМ1 для измеренного повреждения строго меньше порога.
    if secondary=='present' and surface is not None and surface<threshold and not (sector=='lower' and weld=='yes'):pair=False;crack=None
    return {**result,'status':'calculation_unavailable','model':'РМ1+РМ2' if pair else 'РМ2',
            'method':'Таблица 2.4; п. 2.2.3','steps':steps|{'crackDepthMm':crack},
            'messages':['Выбрана расчётная ветвь РМ1/РМ2. Для расчёта используется комплект параметров материала и давления.']}
