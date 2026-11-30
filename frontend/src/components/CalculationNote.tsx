import type {ReactNode} from 'react';

/** Общие условия доступны по раскрытию; статус результата остаётся видимым. */
export function CalculationNote({title,children}:{title:string;children:ReactNode}) {
  return <details className="calculation-note"><summary>{title}</summary><div>{children}</div></details>;
}
