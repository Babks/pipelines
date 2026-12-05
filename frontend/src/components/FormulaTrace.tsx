import {Empty} from 'antd';
import {FormulaExpression} from './FormulaExpression';
import type {RecordDefect} from '../types/project';
type Formula={ref:string;expression:string;values?:unknown};

/** Показываем только этапы, для которых расчёт сохранил результат. Нумерация РМ2
 * давления и запаса отсутствует в PDF: указываем раздел и страницу, не придумывая номер. */
export function FormulaTrace({defect}:{defect:RecordDefect}) {
 const s=defect.result.steps??{};
 const rows:Formula[]=[];
 const add=(ref:string,expression:string,values?:unknown)=>rows.push({ref,expression,values});
 const dent=defect.kind==='dent';
 const source=dent?'Методика расчёта вмятин · предоставленный PDF, раздел 2':'СТО 2-2.3-112-2007 · разделы 5–7';
 if(dent){
  if(defect.result.categoryScope==='dent_only')add('Таблица 2.3, строка 3, стр. 16; таблица 2.2, строка 4, стр. 15','D ≤ 700 мм и w < 1 мм; либо D > 700 мм и w < 3 мм → C только для вмятины',{D:defect.inputSources?.diameter?.value,w:defect.depthMm});
  if(s.noCalculationLimitMm!=null)add('П. 2.2.18, стр. 16 (R=D/2, h=t)','L, W ≤ 1,25√(Dt/2); w ≤ t → C',s);
  if(s.radiusMm!=null){
   add('(2.5), (2.7), (2.6), (2.4) · п. 2.2.19','l=min(L,W)/2; r=(l^{2}+w^{2})/(2w); α=asin(2lw/(l^{2}+w^{2})); S=rα; ε_{pmax}=(S−l)/l',s);
  }
  if(s.sizeDepthRatio!=null)add('П. 2.2.20','q=min(L,W)/w; q>6 → C; 4,5<q≤6 → B; q≤4,5 → A',{q:s.sizeDepthRatio,preliminaryCategory:defect.result.preliminaryCategory});
  if(s.epsilonP!=null){
   add('П. 2.2.7; §2.5.1, стр. 23–24 (без отдельного номера)','a_{r}=π(L/2)/[2acos((Δ/w)^{1/3})]; b_{r}=π(W/2)/[2acos((Δ/w)^{1/3})]',{deltaMm:s.deltaMm,halfLengthMm:s.halfLengthMm,halfWidthMm:s.halfWidthMm});
   add('(2.5.1.8)–(2.5.1.10); п. 2.2.8','ε_{1}=3wπ^{2}t/(8a_{r}^{2}); ε_{2}=2wt/D^{2}·[3π^{2}D^{2}/(16b_{r}^{2})−1]; ε_{eq}=2/√3·√(ε_{1}^{2}+ε_{2}^{2}+ε_{1}ε_{2}); ε_{P}=0,5max(ε_{1},ε_{2},ε_{eq})',{epsilon1:s.epsilon1,epsilon2:s.epsilon2,epsilonEq:s.epsilonEq,epsilonP:s.epsilonP});
   add('(2.5.2.1), стр. 25','ε=σ/E·[1+(3/7)(σ/σ_{y})^{n−1}]',{material:s.materialInputs,n:s.n,sigmaY:s.sigmaY,sigmaP:s.sigmaP});
   const material=s.materialInputs as Record<string,unknown>|undefined;
   if(material?.steel==='domestic') {
    add('(2.5.2.2), (2.5.2.3), (2.5.2.6)–(2.5.2.8), стр. 25–26',
     'A=0,002E/σ_{0,2}; B=ε_{B}E/σ_{B}−1; n=1+ln(A/B)/ln(σ_{0,2}/σ_{B}); σ_{y}=σ_{0,2}/[(7/3)A]^{1/(n−1)}', {n:s.n,sigmaY:s.sigmaY});
   } else if(material?.steel==='imported') {
    add('(2.5.2.4), (2.5.2.5), (2.5.2.8)–(2.5.2.10), стр. 25–26',
     'A=0,005E/σ_{YS}−1; B=ε_{B}E/σ_{B}−1; n=1+ln(A/B)/ln(σ_{YS}/σ_{B}); σ_{y}=σ_{YS}/[(7/3)A]^{1/(n−1)}', {n:s.n,sigmaY:s.sigmaY});
   }
   add('Таблицы 2.2–2.3, стр. 14–16; §2.5.3, стр. 27',
    'ε_{P,расч}=min(ε_{P}, 0,9ε_{B}); ε(σ_{P})=ε_{P,расч}', {usedStrain:s.usedStrain,sigmaP:s.sigmaP});
   add('(2.5.3.1)–(2.5.3.3), стр. 27–28','ε_{B}^{*}=ε_{B}−ε_{P,расч}; σ_{0,2}^{*}=2σ_{0,2}−σ_{P}; σ_{B}^{*}=σ_{B}+σ_{0,2}−σ_{P}',{usedStrain:s.usedStrain,corrected:s.corrected,nCorrected:s.nCorrected,sigmaYCorrected:s.sigmaYCorrected});
   add('(2.5.4.4)–(2.5.4.8)','β=h/t; σ_{n}=σ_{0}/(1−β); ε_{n}=σ_{n}/E·[1+(3/7)(σ_{n}/σ_{y}^{*})^{n*−1}]; K_{1}=σ_{0}√(πh/1000)F(β); F=0,265(1−β)^{4}+(0,857+0,265β)/(1−β)^{0,2}');
   add('(2.5.4.3), стр. 29','σ_{0}=PD/(2t)+σ_{R}; σ_{R}=50 МПа',s.residualStressMpa);
   const models=s.models as Record<string,unknown>;
   for(const [model,values] of Object.entries(models??{})){
    const index=model==='РМ1'?'1':'2';
    add(model==='РМ1'?'РМ1: (2.5.4.9)–(2.5.4.11), стр. 30; таблица 2.2':'РМ2: (2.5.4.12), стр. 31; давление и запас — формулы без номера на стр. 31; таблица 2.3',
     `(K_{1}/K_{c})^{s}+(ε_{n}/ε_{f})^{s}=1; s=2; ε_{f}=ε_{B}^{*}; P_{${index}}^{lim}=(σ_{0}^{${index}}−σ_{R})·2t/D; k_{${model==='РМ1'?'cr':'p'}}=P_{${index}}^{lim}/P_{w}`+(model==='РМ2'?'; h_{min}=0,001 мм':''),values);
   }
  }
 }else if(defect.result.pressureMpa!=null){
  if(defect.kind==='single'){
   add('(6.5), стр. 13','Q=√(1+0,31(l/√(D_{н}t))^{2})',s.Q??s.q);
   add('(6.4), стр. 13','p_{р}^{о}=2tσ_{вр}(1−d/t)/[(D_{н}−t)(1−d/(tQ))]',{inputs:defect.inputs,pressureMpa:defect.result.pressureMpa});
  }else{
   add('(7.1), (7.2), стр. 20','Q_{i}=√(1+0,31(l_{i}/√(D_{н}t))^{2}); p_{i}=2tσ_{вр}(1−d_{i}/t)/[(D_{н}−t)(1−d_{i}/(tQ_{i}))]');
   add('(7.3), стр. 21','l_{nm}=l_{m}+Σ_{i=n}^{m−1}(l_{i}+s_{i})',s.critical);
   add('(7.4), стр. 21','d_{nm}=Σ_{i=n}^{m}(d_{i}l_{i})/l_{nm}',s.critical);
   add('(7.6), стр. 22','Q_{nm}=√(1+0,31(l_{nm}/√(D_{н}t))^{2})',s.critical);
   add('(7.5), стр. 22','p_{nm}=2tσ_{вр}(1−d_{nm}/t)/[(D_{н}−t)(1−d_{nm}/(tQ_{nm}))]',s.critical);
   add('(7.7), стр. 22','p_{р}=min(p_{1}, …, p_{N}, все p_{nm})',defect.result.pressureMpa);
  }
  add('(5.3), стр. 9','R_{1}=mσ_{вр}/(k_{1}k_{н})',s.R1_mpa);
  add('(5.2), стр. 9','γ≈1−n_{p}p/R_{1}',s.gamma);
  add('(5.1), стр. 9','K_{STO}=0,9γn_{p}k_{1}k_{н}/m',s.K_STO);
  add(defect.kind==='single'?'(6.6), стр. 13':'(7.8), стр. 23',defect.kind==='single'?'p_{доп}=p_{р}^{о}/K_{STO}':'p_{доп}=p_{р}/K_{STO}',s.p_allow_mpa);
  add('(5.5), стр. 10','p_{доп}≥p');
  if(s.forecast){
   const forecast=s.forecast as Record<string,unknown>;
   add('ТЗ на ВТД 2025, приложение В: (В.2)–(В.4), стр. 21',
    'k_{0}=1/k_{1}; k_{п}=nk_{н}/m; U_{p}=2,33; K_{TZ}=[1+(U_{p}/3,1)√((1−k_{0})^{2}+(k_{п}−1)^{2}−(U_{p}/3,1)^{2}(1−k_{0})^{2}(k_{п}−1)^{2})]/[1−(U_{p}/3,1)^{2}(1−k_{0})^{2}]',forecast.K_TZ);
   add('Приложение В: (В.1), п. В.2.1, стр. 21','p_{кр}≤(1+K_{TZ})p/2 или d>0,5t → A',forecast.thresholdMpa);
   if(forecast.forecast3y!=null){
    add('Приложение В: (В.5), (В.6), пп. В.2.4–В.2.5, стр. 23–24','h_{ВТД}=h_{0}+V_{h}T_{ВТД}; l_{ВТД}=l_{0}+V_{l}T_{ВТД}; V_{h}=0,2 мм/год; V_{l}=4 мм/год; T_{ВТД}=3 года',forecast.forecast3y);
    add('Приложение В: (В.8), (В.9), стр. 24','p_{кр}^{пр}≤(1+K_{TZ})p/2 → B; p_{кр}^{пр}>(1+K_{TZ})p/2 → C',forecast.category);
    add('Приложение В: (В.10), п. В.2.9, стр. 24','p_{кр}(T_{р})=(1+K_{TZ})p/2; T_{НО}<3 месяца → A',forecast.tnoYears);
   }
  }
 }
 return <section><h3>Применённые формулы</h3><p>{source}</p>
 {dent&&<p className="calculation-status">Копия источника: e37e9674-af8f-40a5-a5bb-c483c7d0d21a.pdf. Номера страниц — печатные. Размеры — мм; давления — МПа; деформации — доли единицы. L=2a и W=2b — измеренные размеры, w=w₀ — глубина, t — толщина стенки. В K₁ деление h на 1000 переводит мм в метры. A и B в формулах материала — вспомогательные величины. При импортной стали σ₀,₂ в коррекции означает σYS. Параметры n* и σy* определяются повторно по скорректированным свойствам.</p>}
 {!dent&&<p className="calculation-status">Номера страниц — печатные. K_STO — K из СТО; K_TZ — K из приложения В. Обозначение n в приложении В соответствует nₚ в СТО; pкр — разрушающее давление. В прогнозе h₀=d.</p>}
 {!rows.length?<Empty description="Для этой записи нет завершённых расчётных этапов с формулами"/>:rows.map((r,i)=><article className="formula-step" key={i}><strong>{r.ref}</strong><p className="formula-expression"><FormulaExpression expression={r.expression}/></p>{r.values!=null&&<details><summary>Значения этого этапа</summary><pre>{JSON.stringify(r.values,null,2)}</pre></details>}</article>)}
 </section>;
}
