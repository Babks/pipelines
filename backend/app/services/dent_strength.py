"""РМ1/РМ2, §2.5.1–2.5.4: размеры мм, напряжения МПа, деформации доли."""
from math import acos, isfinite, log, pi, sqrt


def ro_parameters(e, yield_mpa, tensile, limit, steel):
    """Две точки диаграммы определяют n и характерное напряжение σy (§2.5.2)."""
    if not 0<yield_mpa<tensile<e or not 0<limit<1:
        raise ValueError('Проверьте E, пределы текучести/прочности и предельную деформацию')
    a=.002*e/yield_mpa if steel=='domestic' else .005*e/yield_mpa-1
    b=limit*e/tensile-1
    if min(a,b)<=0:raise ValueError('Недопустимые точки диаграммы материала')
    n=1+log(a/b)/log(yield_mpa/tensile)
    if n<=1:raise ValueError('Показатель Рамберга–Осгуда должен превышать 1')
    return n,yield_mpa/((7/3*a)**(1/(n-1)))


def strain(stress,e,n,y):
    try:return stress/e*(1+3/7*(stress/y)**(n-1))
    except OverflowError:return float('inf')


def root_increasing(function,target):
    """Бисекция монотонной функции: расширяем интервал, затем 100 уточнений."""
    low,high=0.,1.
    for _ in range(60):
        if function(high)>=target:break
        high*=2
    else:raise ValueError('Не найден интервал корня')
    for _ in range(100):
        mid=(low+high)/2
        if function(mid)<target:low=mid
        else:high=mid
    return (low+high)/2


def regular(d,t,length,width,depth,material,crack=None):
    required=('youngMpa','yieldMpa','tensileMpa','limitStrain','toughness','workingPressure','steel')
    missing=[k for k in required if material.get(k) is None]
    if missing:raise ValueError('Заполните параметры: '+', '.join(missing))
    e,ys,ts,limit,kc,p=[material[k] for k in required[:-1]]
    if any(isinstance(v,bool) or not isinstance(v,(int,float)) or not isfinite(v) or v<=0 for v in (e,ys,ts,limit,kc,p)):
        raise ValueError('Параметры материала и давление должны быть положительными конечными числами')
    steel=material['steel']
    if steel not in ('domestic','imported'):raise ValueError('Выберите тип стали')
    # П. 2.2.7: отклонение на контуре — половина порога 1/3 мм.
    # Для примера табл. 2.5.5.6 это даёт 0,47984%; его 0,41% воспроизводятся при delta=3 мм.
    delta=.5 if d<=700 else 1.5
    if depth<=delta:raise ValueError('Глубина должна превышать отклонение на контуре')
    scale=pi/(2*acos((delta/depth)**(1/3)))
    ar,br=length/2*scale,width/2*scale
    e1=3*depth*pi*pi*t/(8*ar*ar)
    e2=2*depth*t/d**2*(3*pi*pi*d*d/(16*br*br)-1)
    eq=2/sqrt(3)*sqrt(e1*e1+e2*e2+e1*e2)
    ep=.5*max(e1,e2,eq)
    # Для высокой деформации таблицы 2.2/2.3 задают расчёт при 0,9 εB.
    used=min(ep,.9*limit)
    n,y=ro_parameters(e,ys,ts,limit,steel)
    sp=root_increasing(lambda stress:strain(stress,e,n,y),used) if used else 0.
    corrected=(2*ys-sp,ts+ys-sp,limit-used) if used else (ys,ts,limit)
    ns,sy=ro_parameters(e,*corrected,steel)
    models={}
    for model,h in ([('РМ1',crack),('РМ2',.001)] if crack is not None else [('РМ2',.001)]):
        if not 0<h<t:raise ValueError('Для трещины требуется 0 < h < t')
        beta=h/t
        factor=.265*(1-beta)**4+(.857+.265*beta)/(1-beta)**.2
        def criterion(stress):
            ki=stress*sqrt(pi*h/1000)*factor  # h переводится в метры только в КИН.
            en=strain(stress/(1-beta),e,ns,sy)
            try:return (ki/kc)**2+(en/corrected[2])**2
            except OverflowError:return float('inf')
        stress=root_increasing(criterion,1.)
        pressure=(stress-50)*2*t/d
        if pressure<=0:raise ValueError('Предельное давление неположительно')
        k=pressure/p
        high=ep>.9*limit if model=='РМ1' else ep>=.9*limit
        category=('A' if k<1 else 'B') if high else ('C' if model=='РМ1' and ep<.15*limit else 'A' if k<1 else 'B' if (k<=1.15 if model=='РМ1' else k<1.15) else 'C')
        models[model]={'pressureMpa':pressure,'factor':k,'category':category,'crackMm':h,'criterion':criterion(stress),'stressMpa':stress}
    return {'pressureMpa':min(v['pressureMpa'] for v in models.values()),'category':min(v['category'] for v in models.values()),
            'steps':{'models':models,'epsilon1':e1,'epsilon2':e2,'epsilonEq':eq,'epsilonP':ep,'usedStrain':used,'n':n,'sigmaY':y,'sigmaP':sp,'corrected':corrected,'nCorrected':ns,'sigmaYCorrected':sy,'residualStressMpa':50,'deltaMm':delta,'halfLengthMm':ar,'halfWidthMm':br}}
