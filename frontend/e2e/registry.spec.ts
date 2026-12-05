import {test,expect} from '@playwright/test';
import {resolve} from 'node:path';
const sample=resolve('../docs/reference/received/0936a617-4998-43d9-8020-97b5606c3f69.xlsx');

test('real Excel import, card, group, persistence and export',async({page})=>{
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles(sample);
  await page.getByRole('button',{name:'Проверить и импортировать'}).click();
  await expect(page.getByRole('heading',{name:'Общий реестр дефектов'})).toBeVisible();
  const search=page.getByPlaceholder('Поиск по ID');
  await search.fill('91199328');
  await page.locator('tr[data-row-key="91199328@31"]').click();
  const drawer=page.getByRole('dialog');
  await expect(drawer).toContainText('anom, строка 31');
  await drawer.getByRole('tab',{name:'Формулы и методика',exact:true}).click();
  await expect(drawer).toContainText('(6.4)');
  await expect(drawer).toContainText('СТО 2-2.3-112-2007');
  await expect(drawer.locator('.formula-expression sub').filter({hasText:/^разр$/}).first()).toBeVisible();
  await expect(drawer.locator('.formula-expression sub').filter({hasText:/^вр$/}).first()).toBeVisible();
  await expect(drawer.locator('.formula-expression sup').first()).toHaveText('2');
  await drawer.getByRole('tab',{name:'Результат',exact:true}).click();
  await expect(drawer).toContainText('13.595063');
  await drawer.getByRole('button',{name:'Закрыть',exact:true}).click();
  await expect(search).toHaveValue('91199328');
  await search.fill('91198158');
  await page.locator('.ant-table-row-expand-icon').first().click();
  await expect(page.locator('.ant-table-expanded-row')).toContainText('91198158');
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'Экспорт Excel'}).click();
  expect((await download).suggestedFilename()).toBe('vtd-results.xlsx');
  await page.reload();
  await page.locator('.topbar .ant-select').click();
  await expect(page.locator('.ant-select-dropdown')).toContainText('0936a617');
});

test('malformed workbook shows an error',async({page})=>{
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({name:'bad.xlsx',mimeType:'application/octet-stream',buffer:Buffer.from('bad zip')});
  await page.getByRole('button',{name:'Проверить и импортировать'}).click();
  await expect(page.getByText('Ошибка импорта', {exact:true})).toBeVisible();
});


test('dent material sources and reversible manual override',async({page})=>{
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles(resolve('../docs/reference/received/c97310d0-f636-4aeb-ab6f-9eeb7e05df57.xlsx'));
  const imported=page.waitForResponse(r=>r.url().endsWith('/api/import')&&r.request().method()==='POST');
  await page.getByRole('button',{name:'Проверить и импортировать'}).click();
  const project=await (await imported).json();
  const dent=project.defects.find((d:{kind:string})=>d.kind==='dent');
  await page.getByPlaceholder('Поиск по ID').fill(dent.sourceId);
  await page.locator(`tr[data-row-key="${dent.id}"]`).click();
  const drawer=page.getByRole('dialog');
  await drawer.getByRole('tab',{name:'Расчёт',exact:true}).click();
  const strength=drawer.getByRole('spinbutton',{name:'Предел прочности, МПа',exact:true});
  await expect(strength).toHaveValue(String(dent.materialDefaults.tensileMpa));
  await strength.fill('600');
  await expect(drawer.getByText('Ручное значение', {exact:false})).toBeVisible();
  await drawer.getByRole('button',{name:'Вернуть из Excel'}).click();
  await expect(strength).toHaveValue(String(dent.materialDefaults.tensileMpa));
  await drawer.getByRole('combobox',{name:'Источник рабочего давления'}).click();
  await page.getByText(/^anom.pd —/).click();
  await expect(drawer.getByRole('spinbutton',{name:'Рабочее давление, МПа',exact:true})).toBeDisabled();
});


test('import conditions are compact and keyboard accessible',async({page})=>{
  await page.goto('/');
  const note=page.locator('details.calculation-note');
  await expect(note).not.toHaveAttribute('open','');
  await note.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(note).toHaveAttribute('open','');
  await expect(note).toContainText('исходные значения и адреса ячеек');
  await page.keyboard.press('Enter');
  await expect(note).not.toHaveAttribute('open','');
});
