import type {ReactNode} from 'react';

/** Индексы задаются явно: p_{разр}, l^{2}. Текст остаётся обычным React-текстом. */
export function FormulaExpression({expression}:{expression:string}) {
 const parts:ReactNode[]=[];
 const scripts=/([_^])\{([^{}]+)\}/g;
 let start=0;
 for(const match of expression.matchAll(scripts)) {
  parts.push(expression.slice(start,match.index));
  parts.push(match[1]==='_'?<sub key={match.index}>{match[2]}</sub>:<sup key={match.index}>{match[2]}</sup>);
  start=match.index!+match[0].length;
 }
 parts.push(expression.slice(start));
 return <span>{parts}</span>;
}
