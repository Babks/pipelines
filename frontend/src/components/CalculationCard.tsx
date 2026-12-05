import {FormulaTrace} from './FormulaTrace';
import {CalculationNote} from './CalculationNote';
import {Alert,Button,Descriptions,Drawer,Table,Tabs,Tag,Input,Select,InputNumber} from 'antd';
import {useState} from 'react';
import type {RecordDefect} from '../types/project';
const show=(v:unknown):string=>v==null?'Нет данных':typeof v==='object'?JSON.stringify(v):String(v);
export function CalculationCard({defect,onClose,onRecalculate,busy,onRm3}:{defect:RecordDefect|null;onClose:()=>void;onRecalculate:()=>void;busy:boolean;onRm3?:(evidence:string,parameters:Record<string,unknown>)=>void}) {
  const [evidence,setEvidence]=useState(defect?.assessment?.evidence??'');
  const [secondary,setSecondary]=useState(defect?.assessment?.secondary??'unknown');
  const [surfaceDepthMm,setSurface]=useState<number|null>(defect?.assessment?.surfaceDepthMm??null);
  const [sector,setSector]=useState(defect?.assessment?.sector??'unknown');
  const [weldZone,setWeld]=useState(defect?.assessment?.weldZone??'unknown');
  const [material,setMaterial]=useState<Record<string,number|string>>(defect?.assessment?.material??{});
  const [pressureSource,setPressureSource]=useState(defect?.assessment?.pressureSource??'manual');
  if(!defect)return null;
  const fields=Object.entries(defect.source.fields).map(([key,s])=>({key,field:key,address:`${s.sheet}!${s.cell}`,value:show(s.value)}));
  const r=defect.result;
  const data=<><Descriptions bordered column={1} size="small" items={[
    {key:'id',label:'Исходный ID',children:defect.sourceId},{key:'row',label:'Источник',children:`anom, строка ${defect.source.row}`},
    {key:'pipe',label:'Труба',children:defect.pipeNumber}]}/><h3>Исходные ячейки</h3>
    <Table size="small" rowKey="key" pagination={{pageSize:12}} dataSource={fields} columns={[
      {title:'Поле',dataIndex:'field'},{title:'Ячейка',dataIndex:'address'},{title:'Значение',dataIndex:'value'}]}/></>;
  const calc=<><p>{r.method??'Метод определяется по исходным данным и условиям применимости.'}</p>
    {defect.kind==='dent'&&onRm3&&<section><Alert type="info" title="Расчёт вмятины" description="Укажите обследование, вторичные повреждения, сектор и расположение относительно швов для выбора модели."/><Select aria-label="Вторичные повреждения" value={secondary} onChange={setSecondary} options={[{value:'unknown',label:'Повреждения: неизвестно'},{value:'absent',label:'Повреждения отсутствуют'},{value:'present',label:'Повреждения выявлены'}]}/>
    {secondary==='present'&&<InputNumber aria-label="Глубина вторичного повреждения, мм" min={0} value={surfaceDepthMm} onChange={setSurface} placeholder="Глубина, мм"/>}
    <Select aria-label="Сектор" value={sector} onChange={setSector} options={[{value:'unknown',label:'Сектор неизвестен'},{value:'upper',label:'Верхний сектор'},{value:'lower',label:'Нижний сектор'}]}/>
    <Select aria-label="Влияние шва" value={weldZone} onChange={setWeld} options={[{value:'unknown',label:'Влияние шва неизвестно'},{value:'yes',label:'В зоне влияния шва'},{value:'no',label:'Вне зоны влияния шва'}]}/>
    <h3>Материал и давление для РМ1/РМ2</h3>
    <label style={{display:'block'}}>Источник рабочего давления<Select aria-label="Источник рабочего давления" style={{width:'100%'}} value={pressureSource} onChange={setPressureSource} options={[{value:'manual',label:'Ручной ввод'},...Object.entries(defect.pressureCandidates??{}).map(([key,cell])=>({value:key,label:`${key} — ${cell.sheet}!${cell.cell}: ${show(cell.value)} МПа`}))]}/></label>
    {Object.entries({youngMpa:'Модуль Юнга, МПа',yieldMpa:'Предел текучести, МПа',tensileMpa:'Предел прочности, МПа',limitStrain:'Предельная деформация, доля',toughness:'Kc, МПа·√м',workingPressure:'Рабочее давление, МПа'}).map(([key,label])=>{
      const source=defect.materialSources?.[key];
      const original=defect.materialDefaults?.[key];
      const overridden=material[key]!=null;
      const pressureCell=key==='workingPressure'&&pressureSource!=='manual'?defect.pressureCandidates?.[pressureSource]:undefined;
      return <label key={key} style={{display:'block',margin:'8px 0'}}>{label} <InputNumber aria-label={label} min={0} disabled={key==='workingPressure'&&pressureSource!=='manual'} value={pressureCell?Number(String(pressureCell.value).replace(',','.')):typeof material[key]==='number'?material[key] as number:typeof original==='number'?original:null} onChange={v=>setMaterial(old=>{const next={...old};if(v==null)delete next[key];else next[key]=v;return next;})}/>
        <small style={{display:'block'}}>{pressureCell?`${pressureCell.sheet}!${pressureCell.cell}`:overridden?'Ручное значение':source?`Из Excel: ${source.sheet}!${source.cell}`:'Введите значение по документу'}{overridden&&source&&` · исходное: ${show(source.value)} (${source.sheet}!${source.cell})`}</small>
        {overridden&&original!=null&&<Button size="small" onClick={()=>setMaterial(old=>{const next={...old};delete next[key];return next;})}>Вернуть из Excel</Button>}
      </label>;
    })}
    <Select aria-label="Тип стали" placeholder="Тип стали" value={material.steel??defect.materialDefaults?.steel} onChange={v=>setMaterial(old=>({...old,steel:v}))} options={[{value:'domestic',label:'Отечественная'},{value:'imported',label:'Импортная'}]}/>
    <Input.TextArea value={evidence} onChange={e=>setEvidence(e.target.value)} placeholder="Документ и источник параметров материала и обследования"/><Button loading={busy} disabled={evidence.trim().length<10} onClick={()=>onRm3(evidence,{secondary,surfaceDepthMm,sector,weldZone,pressureSource,...(Object.keys(material).length?{material}:{})})}>Определить модель и рассчитать</Button></section>}
    <h3>Входы расчёта</h3><Descriptions bordered column={1} size="small" items={Object.entries(defect.inputs??{}).map(([key,v])=>({key,label:key,children:show(v)}))}/>
    <h3>Промежуточные результаты</h3><Descriptions bordered column={1} size="small" items={Object.entries(r.steps??{}).map(([key,v])=>({key,label:key,children:show(v)}))}/>
    {!!Object.keys(defect.assessmentSources??{}).length&&<><h3>Источники обследования и материала</h3><Descriptions column={1} items={Object.entries(defect.assessmentSources??{}).map(([key,s])=>({key,label:key,children:`${s.sheet}!${s.cell}: ${show(s.value)}`}))}/></>}
    <h3>Выбранные источники параметров трубы</h3><Descriptions column={1} items={Object.entries(defect.inputSources??{}).map(([key,s])=>({key,label:key,children:s?`${s.sheet}!${s.cell}: ${show(s.value)}`:'Нет данных'}))}/></>;
  const statusTitle=r.status==='awaiting_rm2'?'Ожидает дополнительного расчёта РМ2':r.status==='provisional'?'Предварительный результат':'Расчёт требует исходных данных';
  const result=<>{r.status==='invalid'?<Alert type="error" showIcon title="Ошибка данных" description={r.messages.join(' ')}/>:<>
    <p className="calculation-status">{statusTitle}</p>
    {r.categoryScope==='dent_only'&&<p className="calculation-status">Категория относится только к вмятине. Вторичное повреждение требует отдельной оценки.</p>}
    {!!r.messages.length&&<CalculationNote title="Пояснения к результату"><ul>{r.messages.map((m,i)=><li key={i}>{m}</li>)}</ul></CalculationNote>}
  </>}
    {r.preliminaryCategory&&<p>Предварительная оценка РМ3: {r.preliminaryCategory}. {r.status==='awaiting_rm2'?'Окончательная категория отсутствует.':''}</p>}
    <Descriptions bordered column={1} items={[{key:'p',label:'Разрушающее давление, МПа',children:r.pressureMpa?.toFixed(6)??'Не определено'},
      {key:'cat',label:r.categoryScope==='dent_only'?'Категория самой вмятины':'Предварительная категория',children:r.category?<Tag color="orange">{r.category}</Tag>:'Не определена'}]}/></>;
  return <Drawer open size={760} title={`Дефект ${defect.sourceId}`} onClose={onClose} mask={false}
    footer={<Button onClick={onRecalculate} loading={busy}>Пересчитать проект</Button>}>
    <Tabs items={[{key:'data',label:'Данные',children:data},{key:'formulas',label:'Формулы и методика',children:<FormulaTrace defect={defect}/>},{key:'calc',label:'Расчёт',children:calc},{key:'result',label:'Результат',children:result},...(defect.members?[{key:'members',label:'Состав группы',children:<Table rowKey="id" dataSource={defect.members} pagination={false} columns={[{title:'ID',dataIndex:'sourceId'},{title:'Длина, мм',dataIndex:'lengthMm'},{title:'Глубина, мм',dataIndex:'depthMm'},{title:'Положение, м',dataIndex:'positionM'}]}/>}]:[])]}/>
  </Drawer>;
}
