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
  if(defect.result.categoryScope==='dent_only')add('Таблица 2.4, строка 3','D ≤ 700 мм и w < 1 мм; либо D > 700 мм и w < 3 мм → C только для вмятины',{D:defect.inputSources?.diameter?.value,w:defect.depthMm});
  if(s.noCalculationLimitMm!=null)add('П. 2.2.18','L, W ≤ 1,25√(Dt/2); w ≤ t → C',s);
  if(s.radiusMm!=null){
   add('(2.5), (2.7), (2.6), (2.4) · п. 2.2.19','l=min(L,W)/2; r=(l^{2}+w^{2})/(2w); α=asin(2lw/(l^{2}+w^{2})); S=rα; ε=(S−l)/l',s);
  }
  if(s.sizeDepthRatio!=null)add('П. 2.2.20','q=min(L,W)/w; q>6 → C; 4,5<q≤6 → B; q≤4,5 → A',{q:s.sizeDepthRatio,preliminaryCategory:defect.result.preliminaryCategory});
  if(s.epsilonP!=null){
   add('П. 2.2.7; §2.5.1, стр. 23–24 (без отдельного номера)','a_{r}=π(L/2)/[2acos((Δ/w)^{1/3})]; b_{r}=π(W/2)/[2acos((Δ/w)^{1/3})]',{deltaMm:s.deltaMm,halfLengthMm:s.halfLengthMm,halfWidthMm:s.halfWidthMm});
   add('(2.5.1.8)–(2.5.1.10); п. 2.2.8','ε_{1}=3wπ^{2}t/(8a_{r}^{2}); ε_{2}=2wt/D^{2}·[3π^{2}D^{2}/(16b_{r}^{2})−1]; ε_{eq}=2/√3·√(ε_{1}^{2}+ε_{2}^{2}+ε_{1}ε_{2}); ε_{p}=0,5max(ε_{1},ε_{2},ε_{eq})',{epsilon1:s.epsilon1,epsilon2:s.epsilon2,epsilonEq:s.epsilonEq,epsilonP:s.epsilonP});
   add('(2.5.2.1); (2.5.2.2–3) для отечественной / (2.5.2.4–5) для импортной стали','ε=σ/E·[1+(3/7)(σ/σ_{y})^{n−1}]',{material:s.materialInputs,n:s.n,sigmaY:s.sigmaY,sigmaP:s.sigmaP});
   add('(2.5.3.1)–(2.5.3.3)','ε_{B}^{*}=ε_{B}−ε_{P}; σ_{0,2}^{*}=2σ_{0,2}−σ_{P}; σ_{B}^{*}=σ_{B}+σ_{0,2}−σ_{P}',{usedStrain:s.usedStrain,corrected:s.corrected,nCorrected:s.nCorrected,sigmaYCorrected:s.sigmaYCorrected});
   add('(2.5.4.4)–(2.5.4.8)','β=h/t; σ_{n}=σ_{0}/(1−β); ε_{n}=σ_{n}/E·[1+(3/7)(σ_{n}/σ_{y}^{*})^{n*−1}]; K_{1}=σ_{0}√(πh)F(β); F=0,265(1−β)^{4}+(0,857+0,265β)/(1−β)^{0,2}');
   const models=s.models as Record<string,unknown>;
   for(const [model,values] of Object.entries(models??{})){
    add(model==='РМ1'?'РМ1: (2.5.4.9)–(2.5.4.11); таблица 2.2':'РМ2: (2.5.4.12); давление и запас — §2.5.4, стр. 31; таблица 2.3','(K_{1}/K_{c})^{2}+(ε_{n}/ε_{B}^{*})^{2}=1; P_{lim}=(σ_{0,lim}−σ_{R})·2t/D; k=P_{lim}/P_{w}',values);
   }
  }
 }else if(defect.result.pressureMpa!=null){
  if(defect.kind==='single'){
   add('(6.5)','Q=√(1+0,31l^{2}/(D·t))',s.Q??s.q);
   add('(6.4)','p_{разр}=2tσ_{вр}(1−d/t)/[(D−t)(1−d/(tQ))]',{inputs:defect.inputs,pressureMpa:defect.result.pressureMpa});
  }else{
   add('(7.3)–(7.6)','l_{nm} = длина последовательности с промежутками; d_{nm}=Σ(d_{i}l_{i})/l_{nm}; Q_{nm}=√(1+0,31l_{nm}^{2}/(Dt)); p_{nm}=2tσ_{вр}(1−d_{nm}/t)/[(D−t)(1−d_{nm}/(tQ_{nm}))]',s.critical);
   add('(7.7)','p_{разр}=min(p_{i}, p_{nm})',defect.result.pressureMpa);
  }
  add('(5.3), (5.2), (5.1)','R_{1}=mσ_{вр}/(k_{1}k_{н}); γ=1−np/R_{1}; K_{STO}=0,9γnk_{1}k_{н}/m',s);
  add(defect.kind==='single'?'(6.6)':'(7.8)','p_{доп}=p_{разр}/K_{STO}',s.p_allow_mpa);
  if(s.forecast)add('Дополнительный источник: ТЗ на ВТД 2025, приложение В, пп. В.2.4–В.2.9','Прогноз: d(T)=d_{0}+0,2T; l(T)=l_{0}+4T; порог=(1+K_{TZ})·p/2; повторный расчёт взаимодействия',s.forecast);
 }
 return <section><h3>Применённые формулы</h3><p>{source}</p>
 {dent&&<p className="calculation-status">Копия источника: e37e9674-af8f-40a5-a5bb-c483c7d0d21a.pdf. Номера страниц — печатные. Размеры — мм; давления — МПа; деформации — доли единицы. В K₁ глубина h переводится в метры.</p>}
 {!rows.length?<Empty description="Для этой записи нет завершённых расчётных этапов с формулами"/>:rows.map((r,i)=><article className="formula-step" key={i}><strong>{r.ref}</strong><p className="formula-expression"><FormulaExpression expression={r.expression}/></p>{r.values!=null&&<details><summary>Значения этого этапа</summary><pre>{JSON.stringify(r.values,null,2)}</pre></details>}</article>)}
 </section>;
}
