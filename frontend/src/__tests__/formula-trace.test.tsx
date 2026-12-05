import {render, screen} from '@testing-library/react';
import {FormulaTrace} from '../components/FormulaTrace';
import type {RecordDefect} from '../types/project';

const defect=(kind:RecordDefect['kind'],steps:Record<string,unknown>,categoryScope?:'dent_only'):RecordDefect=>({
 id:'test',sourceId:'test',kind,pipeNumber:'1',positionM:0,lengthMm:100,widthMm:100,depthMm:1,side:'EXT',
 source:{sheet:'anom',row:2,fields:{}},raw:{},
 result:{status:'provisional',pressureMpa:kind==='dent'?null:13,category:null,messages:[],steps,categoryScope},
});

it('связывает малую глубину с таблицей 2.3, а не таблицей выбора модели 2.4',()=>{
 render(<FormulaTrace defect={defect('dent',{},'dent_only')}/>);
 expect(screen.getByText('Таблица 2.3, строка 3, стр. 16; таблица 2.2, строка 4, стр. 15')).toBeInTheDocument();
});

it('показывает пределы сумм группы и точные номера формул прогноза',()=>{
 const {container}=render(<FormulaTrace defect={defect('group',{forecast:{K_TZ:1.3,forecast3y:{pressureMpa:12},tnoYears:10}})}/>);
 expect(screen.getByText('(7.3), стр. 21')).toBeInTheDocument();
 expect(container.querySelector('.formula-step:nth-of-type(2)')?.textContent).toContain('Σi=nm−1');
 expect(screen.getByText('Приложение В: (В.10), п. В.2.9, стр. 24')).toBeInTheDocument();
 expect([...container.querySelectorAll('sub')].some(s=>s.textContent==='p')).toBe(true);
});

it('различает РМ1/РМ2, единицы глубины и формулы импортной стали',()=>{
 const {container}=render(<FormulaTrace defect={defect('dent',{epsilonP:.01,materialInputs:{steel:'imported'},models:{'РМ1':{},'РМ2':{}}})}/>);
 expect(container.textContent).toContain('√(πh/1000)');
 expect(container.textContent).toContain('hmin=0,001 мм');
 expect(container.textContent).toContain('A=0,005E/σYS−1');
 expect(container.textContent).not.toContain('A=0,002E');
 expect(container.textContent).toContain('s=2');
});
