import {render} from '@testing-library/react';
import {FormulaExpression} from '../components/FormulaExpression';

it('выводит буквенные индексы и составные степени отдельными элементами',()=>{
 const {container}=render(<FormulaExpression expression="p_{разр}=σ_{вр}l_{nm}^{2}/K_{STO}; (1−β)^{0,2}; ε_{B}^{*}"/>);
 expect([...container.querySelectorAll('sub')].map(e=>e.textContent)).toEqual(['разр','вр','nm','STO','B']);
 expect([...container.querySelectorAll('sup')].map(e=>e.textContent)).toEqual(['2','0,2','*']);
 expect(container.textContent).not.toMatch(/[{}_]/);
});
