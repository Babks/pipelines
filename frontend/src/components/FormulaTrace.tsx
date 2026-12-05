import {Empty} from 'antd';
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
   add('(2.5), (2.7), (2.6), (2.4) · п. 2.2.19','l=min(L,W)/2; r=(l²+w²)/(2w); α=asin(2lw/(l²+w²)); S=rα; ε=(S−l)/l',s);
  }
  if(s.sizeDepthRatio!=null)add('П. 2.2.20','q=min(L,W)/w; q>6 → C; 4,5<q≤6 → B; q≤4,5 → A',{q:s.sizeDepthRatio,preliminaryCategory:defect.result.preliminaryCategory});
  if(s.epsilonP!=null){
   add('П. 2.2.7; §2.5.1, стр. 23–24 (без отдельного номера)','aᵣ=π(L/2)/[2acos((Δ/w)^(1/3))]; bᵣ=π(W/2)/[2acos((Δ/w)^(1/3))]',{deltaMm:s.deltaMm,halfLengthMm:s.halfLengthMm,halfWidthMm:s.halfWidthMm});
   add('(2.5.1.8)–(2.5.1.10); п. 2.2.8','ε₁=3wπ²t/(8aᵣ²); ε₂=2wt/D²·[3π²D²/(16bᵣ²)−1]; εeq=2/√3·√(ε₁²+ε₂²+ε₁ε₂); εp=0,5max(ε₁,ε₂,εeq)',{epsilon1:s.epsilon1,epsilon2:s.epsilon2,epsilonEq:s.epsilonEq,epsilonP:s.epsilonP});
   add('(2.5.2.1); (2.5.2.2–3) для отечественной / (2.5.2.4–5) для импортной стали','ε=σ/E·[1+(3/7)(σ/σy)^(n−1)]',{material:s.materialInputs,n:s.n,sigmaY:s.sigmaY,sigmaP:s.sigmaP});
   add('(2.5.3.1)–(2.5.3.3)','εB*=εB−εP; σ₀,₂*=2σ₀,₂−σP; σB*=σB+σ₀,₂−σP',{usedStrain:s.usedStrain,corrected:s.corrected,nCorrected:s.nCorrected,sigmaYCorrected:s.sigmaYCorrected});
   add('(2.5.4.4)–(2.5.4.8)','β=h/t; σn=σ₀/(1−β); εn=σn/E·[1+(3/7)(σn/σy*)^(n*−1)]; K₁=σ₀√(πh)F(β); F=0,265(1−β)⁴+(0,857+0,265β)/(1−β)^0,2');
   const models=s.models as Record<string,unknown>;
   for(const [model,values] of Object.entries(models??{})){
    add(model==='РМ1'?'РМ1: (2.5.4.9)–(2.5.4.11); таблица 2.2':'РМ2: (2.5.4.12); давление и запас — §2.5.4, стр. 31; таблица 2.3','(K₁/Kc)²+(εn/εB*)²=1; P_lim=(σ₀_lim−σR)·2t/D; k=P_lim/Pw',values);
   }
  }
 }else if(defect.result.pressureMpa!=null){
  if(defect.kind==='single'){
   add('(6.5)','Q=√(1+0,31l²/(D·t))',s.Q??s.q);
   add('(6.4)','pразр=2tσвр(1−d/t)/[(D−t)(1−d/(tQ))]',{inputs:defect.inputs,pressureMpa:defect.result.pressureMpa});
  }else{
   add('(7.3)–(7.6)','l_nm = длина последовательности с промежутками; d_nm=Σ(dᵢlᵢ)/l_nm; Q_nm=√(1+0,31l_nm²/(Dt)); p_nm=2tσвр(1−d_nm/t)/[(D−t)(1−d_nm/(tQ_nm))]',s.critical);
   add('(7.7)','pразр=min(pᵢ, p_nm)',defect.result.pressureMpa);
  }
  add('(5.3), (5.2), (5.1)','R₁=mσвр/(k₁kн); γ=1−np/R₁; K_STO=0,9γnk₁kн/m',s);
  add(defect.kind==='single'?'(6.6)':'(7.8)','pдоп=pразр/K_STO',s.p_allow_mpa);
  if(s.forecast)add('Дополнительный источник: ТЗ на ВТД 2025, приложение В, пп. В.2.4–В.2.9','Прогноз: d(T)=d₀+0,2T; l(T)=l₀+4T; порог=(1+K_TZ)·p/2; повторный расчёт взаимодействия',s.forecast);
 }
 return <section><h3>Применённые формулы</h3><p>{source}</p>
 {dent&&<p className="calculation-status">Копия источника: e37e9674-af8f-40a5-a5bb-c483c7d0d21a.pdf. Номера страниц — печатные. Размеры — мм; давления — МПа; деформации — доли единицы. В K₁ глубина h переводится в метры.</p>}
 {!rows.length?<Empty description="Для этой записи нет завершённых расчётных этапов с формулами"/>:rows.map((r,i)=><article className="formula-step" key={i}><strong>{r.ref}</strong><p className="formula-expression">{r.expression}</p>{r.values!=null&&<details><summary>Значения этого этапа</summary><pre>{JSON.stringify(r.values,null,2)}</pre></details>}</article>)}
 </section>;
}
