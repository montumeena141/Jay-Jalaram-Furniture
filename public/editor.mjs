import { calculate, draft, includesMaterial, money, row, setMaterialMode, shownColumns, types } from './estimate.mjs';
import { localize, translate } from './language.mjs';
const root=document.querySelector('#editor');
const {record,templates,rates,formulas}=JSON.parse(root.dataset.state);
let data=record.data, id=record.id, version=record.version, dirty=false, pending, timer;
let cards=matchMedia('(max-width: 680px)').matches, undo=[], redo=[], dragged;
let imported;
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const options=(items,active)=>items.map(item=>{
  const [key,label]=Array.isArray(item)?item:[item,item];
  return '<option value="'+esc(key)+'" '+(key===active?'selected':'')+'>'+esc(label)+'</option>';
}).join('');
const btn=(key,label,extra='')=>'<button type="button" class="secondary" data-action="'+key+'" '+extra+'>'+label+'</button>';
const input=(label,key,type='text')=>'<label>'+label+'<input data-key="'+key+'" type="'+type+'" value="'+esc(data[key])+'"></label>';
const select=(label,key,items)=>'<label>'+label+'<select data-key="'+key+'">'+options(items,data[key])+'</select></label>';
const number=()=>id?'EST-'+String(id).padStart(5,'0'):'New estimate';
const base=()=>'/app/estimates/'+id;
const numeric=['number','currency','measurement','percentage','formula'];
const units=[['ft','Decimal feet'],['ft-in','Feet:inches'],['in','Inches'],['mm','Millimetres'],['cm','Centimetres'],['m','Metres']];
function status(message,error=false) {
  const el=root.querySelector('#save-status'); el.textContent=message; el.classList.toggle('error',error);
  localize(el.parentElement);
}
function capture() {
  undo.push(structuredClone(data));
  if (undo.length>30) undo.shift();
  redo=[];
}
function mark() {
  dirty=true; update(); clearTimeout(timer);
  if (id) { status('Changes pending…'); timer=setTimeout(save,850); }
  else status('Unsaved draft');
}
function cell(entry,col) {
  const value=entry.cells[col.id]??col.default??'';
  const attr='data-cell="'+esc(col.id)+'" aria-label="'+esc(col.label)+'"';
  if (col.type==='formula') return '<div class="computed"><output data-output="'+esc(col.id)+'"></output>'+btn('override',Object.hasOwn(entry.overrides,col.id)?'Reset':'Override','data-col="'+esc(col.id)+'"')+'</div>';
  if (col.type==='dropdown') return '<select '+attr+'>'+options(['',...String(col.options??'').split('|').filter(Boolean)],value)+'</select>';
  if (col.type==='checkbox') return '<input type="checkbox" '+attr+(value==='true'?' checked':'')+'>';
  return '<input '+attr+' type="'+(col.type==='date'?'date':'text')+'" '+(numeric.includes(col.type)&&!(col.type==='measurement'&&data.unit==='ft-in')?'inputmode="decimal"':'')+' value="'+esc(value)+'" '+(col.id==='item'?'list="rate-items"':'')+'>';
}
function rowActions(entry) {
  return '<details class="row-menu"><summary>Actions</summary><div>'+[
    ['duplicate-row','Duplicate'],['insert-above','Insert above'],['insert-below','Insert below'],['row-up','Move up'],['row-down','Move down'],['row-note','Row note'],['remove-row','Delete']
  ].map(([key,label])=>btn(key,label)).join('')+'</div></details>'+(entry.notes?'<small class="row-note">'+esc(entry.notes)+'</small>':'');
}
function grid() {
  const cols=shownColumns(data);
  if (cards) return '<div class="row-cards">'+data.rows.map((entry,i)=>'<section class="panel row-card" data-row="'+entry.id+'"><div class="row-top"><strong>Item '+(i+1)+'</strong>'+rowActions(entry)+'</div><div class="form-grid">'+cols.map(col=>'<div class="cell-card"><span>'+esc(col.label)+'</span>'+cell(entry,col)+'</div>').join('')+'</div></section>').join('')+'</div>';
  return '<div class="table-wrap editable"><table><colgroup><col class="col-xs">'+cols.map(c=>'<col class="col-'+(c.width<110?'sm':c.width<160?'md':c.width<220?'lg':'xl')+'">').join('')+'<col class="col-lg"></colgroup><thead><tr><th>#</th>'+cols.map(col=>'<th draggable="true" data-col="'+esc(col.id)+'">'+btn('edit-column',esc(col.label),'data-col="'+esc(col.id)+'" title="Edit or drag to reorder"')+'</th>').join('')+'<th>Row</th></tr></thead><tbody>'+data.rows.map((entry,i)=>'<tr data-row="'+entry.id+'"><td>'+(i+1)+'</td>'+cols.map(col=>'<td>'+cell(entry,col)+'</td>').join('')+'<td>'+rowActions(entry)+'</td></tr>').join('')+'</tbody></table></div>';
}
function update() {
  const error=root.querySelector('#calc-error'), total=root.querySelector('#quick-total'), summary=root.querySelector('#totals');
  try {
    const result=calculate(data);
    error.textContent='';
    const values=new Map(data.rows.map((r,i)=>[r.id,result.rows[i].display]));
    for (const output of root.querySelectorAll('[data-output]')) output.textContent=values.get(output.closest('[data-row]').dataset.row)[output.dataset.output];
    summary.innerHTML=[['Items',result.subtotal],['Transport',result.transport],['Discount',result.discount],['Tax'+(data.inclusive?' (included)':''),result.tax],['Advance',result.advance],['Balance due',result.advance?result.balance:0n]].filter(([label,amount])=>label==='Items'||amount!==0n).map(([label,amount])=>'<div><span>'+label+'</span><strong>'+money(amount)+'</strong></div>').join('');
    localize(summary);
    total.textContent=money(result.grand);
  } catch (err) {
    error.textContent=translate(err.message); total.textContent='—'; summary.replaceChildren();
    for (const output of root.querySelectorAll('[data-output]')) output.textContent='—';
  }
}
function drawGrid() { const target=root.querySelector('#grid'); target.innerHTML=grid(); localize(target); update(); }
function render() {
  const open=Array.from(root.querySelectorAll('details[id][open]'),el=>el.id);
  root.innerHTML='<div class="estimate-heading"><a class="text-link" href="/app/estimates">← All estimates</a><div class="page-head"><div><h1 id="estimate-number">'+number()+'</h1><p class="muted">Add your customer and work items. We’ll calculate the total.</p></div><span class="badge">Draft</span></div></div>'+
    '<section class="panel form-stack estimate-step"><h2><span class="step-number">01</span> Customer</h2>'+
    '<div class="form-grid">'+input('Customer name','customer')+input('Mobile (optional)','phone','tel')+input('Project name (optional)','title')+'</div><details class="estimate-options" id="customer-options"><summary>More customer details</summary><div class="form-grid">'+input('Customer address','address')+input('Work site address','site')+input('Work description','description')+input('Estimate date','date','date')+input('Valid through','validity','date')+'</div></details></section>'+
    '<section class="panel editor-panel estimate-step"><div class="section-head"><h2><span class="step-number">02</span> Work items</h2><div class="actions">'+btn('add-formula','ƒ Add formula')+btn('add-column','＋ Add column')+'</div></div>'+
    '<fieldset class="material-choice"><legend>What are you quoting?</legend><div class="material-segment">'+btn('without-material','Without material','aria-pressed="'+!includesMaterial(data)+'"')+btn('with-material','With material','aria-pressed="'+includesMaterial(data)+'"')+'</div></fieldset>'+
    '<div id="grid"></div><p id="calc-error" class="error" role="alert"></p><div class="items-footer">'+btn('add-row','＋ Add item')+
    '<details class="estimate-options" id="item-options"><summary>Table settings</summary><div class="toolbar">'+
    (!id?'<label id="new-tools">Pricing layout<select id="template">'+options([['','Choose a layout'],...templates])+'</select></label>':'')+select('Measurement units','unit',units)+'</div><div class="actions">'+btn('columns','Manage columns')+btn('view',cards?'Table view':'Card view')+btn('undo','Undo')+btn('redo','Redo')+btn('import','Import XLSX')+'</div><p class="muted">In feet:inches mode, enter values such as 10:5.</p></details></div></section>'+
    '<section class="panel estimate-step summary-layout"><h2><span class="step-number">03</span> Summary</h2><div id="totals" class="totals"></div>'+
    '<details class="estimate-options" id="charge-options"><summary>Add discount, tax or other charges</summary><div class="form-grid">'+input('Transport charge','transport')+input('Estimate discount','discount')+input('Tax rate (%)','tax')+input('Advance received','advance')+'</div><label class="check"><input type="checkbox" data-key="inclusive" '+(data.inclusive?'checked':'')+'> Prices include tax</label></details>'+
    '<details class="estimate-options" id="document-options"><summary>Notes and print settings</summary><div class="form-grid">'+select('Rounding','rounding',[['half-up','Half up'],['half-even','Half even'],['down','Truncate']])+select('Print style','theme',['classic','modern','detailed'])+select('Column used for line subtotal','totalColumn',data.columns.filter(c=>numeric.includes(c.type)).map(c=>[c.id,c.label]))+'</div>'+
    '<label class="check"><input type="checkbox" data-key="landscape" '+(data.landscape?'checked':'')+'> Landscape A4</label><label>Notes<textarea data-key="notes">'+esc(data.notes)+'</textarea></label><label>Terms<textarea data-key="terms">'+esc(data.terms)+'</textarea></label></details></section>'+
    '<div class="save-bar"><div><span class="total-caption">Estimate total</span><strong id="quick-total"></strong><small id="save-status" aria-live="polite">'+(dirty?'Changes pending…':id?'Saved':'New draft')+'</small></div><div class="actions"><details class="estimate-more"><summary>More actions</summary><div>'+btn('export','Export XLSX')+btn('template-save','Save as template')+btn('issue','Issue estimate')+'</div></details>'+btn('print','Preview / PDF')+btn('save','Save draft')+'</div></div>'+
    '<dialog id="column-dialog"></dialog><datalist id="rate-items">'+rates.map(r=>'<option value="'+esc(r.name)+'"></option>').join('')+'</datalist>';
  for (const id of open) root.querySelector('#'+id)?.setAttribute('open','');
  drawGrid();
  localize(root);
}
async function save() {
  clearTimeout(timer);
  while (pending) { if (!await pending) return false; }
  if (!dirty&&id) return true;
  try { calculate(data); } catch (error) { status(error.message,true); return false; }
  const snapshot=JSON.stringify(data);
  const creating=!id;
  status('Saving…');
  pending=(async()=>{
    try {
      const response=await fetch('/api/estimates'+(id?'/'+id:''),{method:id?'PUT':'POST',headers:{'Content-Type':'application/json'},body:creating?snapshot:JSON.stringify({data:JSON.parse(snapshot),version})});
      const saved=await response.json();
      if (!response.ok) throw new Error(saved.error);
      id=saved.id; version=saved.version;
      if (creating) {
        window.history.replaceState(null,'',base());
        root.querySelector('#estimate-number').textContent=number();
        root.querySelector('#new-tools')?.remove();
      }
      dirty=snapshot!==JSON.stringify(data);
      status(dirty?'Changes pending…':'Saved');
      if (dirty) timer=setTimeout(save,850);
      return true;
    } catch (error) { status('Save failed. '+error.message,true); return false; }
    finally { pending=null; }
  })();
  return pending;
}
function submit(action,fields) {
  const form=document.createElement('form');
  form.method='POST'; form.action=base()+'/'+action;
  for (const [key,value] of Object.entries(fields)) {
    const input=document.createElement('input');
    input.type='hidden';input.name=key;input.value=value;form.append(input);
  }
  document.body.append(form);form.submit();
}

function columnDialog(col,mode='currency') {
  const dialog=root.querySelector('#column-dialog');
  const current=col??{label:'',type:mode,width:135};
  const available=shownColumns(data).filter(c=>c.id!==current.id&&numeric.includes(c.type)).map(c=>[c.id,c.label]);
  const choices=options([['','Select a column'],...available],'');
  const operations=[['*','× Multiply'],['+','+ Add'],['-','− Subtract'],['/','÷ Divide'],['%','% Percentage of'],['ROUND','Round to 2 decimals'],['SUM','Sum'],['MIN','Minimum'],['MAX','Maximum']];
  dialog.innerHTML='<form id="column-form" class="form-stack"><div class="section-head"><h2>'+(col?'Edit column':mode==='formula'?'Add formula':'Add column')+'</h2>'+btn('close','Close')+'</div>'+
    '<label>Column name<input name="label" maxlength="80" required value="'+esc(current.label)+'"></label><fieldset class="column-kind"><legend>What goes in this column?</legend><div>'+[['text','Text'],['number','Number'],['currency','Amount ₹'],['formula','ƒ Formula']].map(([kind,label])=>btn('column-kind',label,'data-kind="'+kind+'" aria-pressed="'+(kind===current.type)+'"')).join('')+'</div></fieldset>'+
    '<fieldset id="formula-fields"><legend>How should this calculate?</legend><div class="form-grid"><label>First column<select name="left">'+choices+'</select></label><label>Operation<select name="op">'+options(operations)+'</select></label><label>Second column<select name="right">'+choices+'</select></label></div>'+
    '<output id="formula-preview" aria-live="polite"></output><details class="estimate-options"><summary>Write an expression</summary><label>Expression<textarea name="formula" maxlength="500">'+esc(current.formula)+'</textarea></label><small>Available references: '+available.map(([id,label])=>esc(label)+' ['+esc(id)+']').join(' · ')+'</small>'+
    (formulas.length?'<label>Saved formula<select name="preset">'+options([['','Choose a preset'],...formulas.map(f=>[f.expression,f.name])])+'</select></label>':'')+'</details></fieldset>'+
    '<label class="check"><input type="checkbox" name="total" '+(data.totalColumn===current.id?'checked':'')+'> Use this column for the estimate total</label>'+
    '<details class="estimate-options"><summary>Column settings</summary><div class="form-grid"><label>Column type<select name="type">'+options(types.map(type=>[type,type[0].toUpperCase()+type.slice(1)]),current.type)+'</select></label><label>Width (px)<input name="width" type="number" min="70" max="320" value="'+(current.width??135)+'"></label><label>Formula decimal places<input name="places" type="number" min="0" max="12" value="'+(current.places??2)+'"></label></div>'+
    '<label>Default value<input name="default" maxlength="1500" value="'+esc(current.default)+'"></label><label>Dropdown choices (separate with |)<input name="options" value="'+esc(current.options)+'"></label>'+
    [['required','Required when issuing',current.required],['hidden','Hide in editor',current.hidden],['pdf','Show in print',current.pdf!==false]].map(([key,label,checked])=>'<label class="check"><input type="checkbox" name="'+key+'" '+(checked?'checked':'')+'> '+label+'</label>').join('')+'</details>'+
    '<p class="error" id="column-error" role="alert"></p><div class="actions"><button>Save column</button>'+(col?btn('delete-column','Delete column','data-col="'+col.id+'"'):'')+'</div></form>';
  dialog.dataset.col=current.id??'';
  const form=dialog.querySelector('form').elements;
  const preview=dialog.querySelector('#formula-preview');
  const showExpression=()=>{preview.textContent=form.formula.value.replace(/\[([a-z0-9_]+)\]/gi,(ref,id)=>available.find(([key])=>key===id)?.[1]??ref)||'Choose columns and an operation.';};
  const build=()=>{
    const op=form.op.value, left=form.left.value, right=form.right.value;
    form.right.disabled=op==='ROUND';
    const a='['+left+']', b='['+right+']';
    form.formula.value=!left||(!right&&op!=='ROUND')?'':op==='ROUND'?'ROUND('+a+', 2)':['SUM','MIN','MAX'].includes(op)?op+'('+a+', '+b+')':a+' '+op+' '+b;
    showExpression();
  };
  const showFields=()=>{
    dialog.querySelector('#formula-fields').hidden=form.type.value!=='formula';
    for (const control of dialog.querySelectorAll('[data-kind]')) control.setAttribute('aria-pressed',String(control.dataset.kind===form.type.value));
  };
  showFields();
  showExpression();
  form.type.addEventListener('change',showFields);
  for (const control of dialog.querySelectorAll('[data-kind]')) control.addEventListener('click',()=>{form.type.value=control.dataset.kind;showFields();});
  for (const select of [form.left,form.op,form.right]) select.addEventListener('change',build);
  form.formula.addEventListener('input',showExpression);
  form.preset?.addEventListener('change',e=>{if(e.target.value) {form.formula.value=e.target.value;showExpression();}});
  localize(dialog);
  if (!dialog.open) dialog.showModal();
}
function manageColumns() {
  const dialog=root.querySelector('#column-dialog');
  dialog.innerHTML='<div class="section-head"><h2>Manage columns</h2>'+btn('close','Close')+'</div><div class="column-list">'+data.columns.map(c=>'<div><strong>'+esc(c.label)+(c.hidden?' (hidden)':'')+'</strong><div class="actions">'+btn('edit-column','Edit','data-col="'+c.id+'"')+btn('column-up','↑','data-col="'+c.id+'" aria-label="Move left"')+btn('column-down','↓','data-col="'+c.id+'" aria-label="Move right"')+'</div></div>').join('')+'</div>';
  localize(dialog);
  if (!dialog.open) dialog.showModal();
}
function replace(next) {
  capture(); data=next; render(); mark();
}
function importDialog(dialog) {
  imported=undefined;
  dialog.innerHTML='<div class="section-head"><h2>Import Excel rows</h2>'+btn('close','Close')+'</div><p>The first sheet is used. Put column names in the first row.</p><label>Workbook<input id="workbook" type="file" accept=".xlsx"></label><p class="error" id="import-error" role="alert"></p><div id="import-preview"></div>';
  dialog.showModal();
  dialog.querySelector('#workbook').addEventListener('change',async event=>{
    const file=event.target.files[0], error=dialog.querySelector('#import-error'), preview=dialog.querySelector('#import-preview');
    imported=undefined; preview.replaceChildren(); error.textContent='';
    if (!file) return;
    try {
      if (file.size>1_500_000) throw new Error('Choose a file under 1.5 MB.');
      const workbook=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result.split(',')[1]); reader.onerror=reject; reader.readAsDataURL(file);
      });
      const response=await fetch('/api/workbook/preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({workbook})});
      const result=await response.json();
      if (!response.ok) throw new Error(result.error);
      if (!dialog.open||!preview.isConnected||event.target.files[0]!==file) return;
      imported=result.rows;
      const [headers,...rows]=imported;
      const available=[['','Skip'],...headers.map((h,i)=>[String(i),h||'Column '+(i+1)])];
      preview.innerHTML='<p>'+rows.length+' data rows found. '+result.ignored+' formula cells skipped.</p><div class="table-wrap"><table><thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.slice(0,4).map(r=>'<tr>'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div><div class="form-grid">'+data.columns.filter(c=>c.type!=='formula').map(c=>{
        const match=headers.findIndex(h=>h.trim().toLowerCase()===c.label.toLowerCase());
        return '<label>'+esc(c.label)+'<select data-map="'+c.id+'">'+options(available,match<0?'':String(match))+'</select></label>';
      }).join('')+'</div>'+btn('confirm-import','Append mapped rows');
    } catch (failure) { error.textContent=failure.message||'The workbook could not be read.'; }
  });
}
root.addEventListener('submit',event=>{
  if (event.target.id!=='column-form') return;
  event.preventDefault();
  const form=new FormData(event.target), next=structuredClone(data);
  const existing=event.target.closest('dialog').dataset.col;
  const label=form.get('label').trim();
  const slug=label.toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^[^a-z]+|_+$/g,'').slice(0,34)||'column';
  const reserved=['material','material_name','material_quantity','material_rate'];
  const colId=existing||(reserved.includes(slug)||data.columns.some(c=>c.id===slug)?slug+'_'+crypto.randomUUID().slice(0,8):slug);
  const config={id:colId,label,type:form.get('type'),width:Number(form.get('width')||135),places:Number(form.get('places')||2),default:form.get('default'),options:form.get('options'),formula:form.get('formula'),required:form.has('required'),hidden:form.has('hidden'),pdf:form.has('pdf')};
  if (existing) next.columns[next.columns.findIndex(c=>c.id===existing)]=config;
  else next.columns.push(config);
  if (form.has('total')) next.totalColumn=colId;
  try { calculate(next); replace(next); }
  catch (error) { event.target.querySelector('#column-error').textContent=error.message; }
});
root.addEventListener('input',event=>{
  const el=event.target;
  const key=el.dataset.key, col=el.dataset.cell;
  if (!key&&!col) return;
  const value=el.type==='checkbox'?(key?el.checked:String(el.checked)):el.value;
  if (key) data[key]=value;
  else data.rows.find(r=>r.id===el.closest('[data-row]').dataset.row).cells[col]=value;
  mark();
});
root.addEventListener('focusin',event=>{
  if (event.target.matches('[data-cell],[data-key]')) capture();
});
root.addEventListener('change',event=>{
  const el=event.target;
  if (el.id==='template'&&el.value) {
    if (dirty&&!confirm('Replace the current columns and line items with this template?')) { el.value=''; return; }
    const chosen=draft(el.value);
    replace({...data,columns:chosen.columns,rows:chosen.rows,totalColumn:chosen.totalColumn,type:chosen.type,unit:chosen.unit,materialMode:includesMaterial(chosen)});
  }
  if (el.dataset.cell==='item') {
    const rate=rates.find(r=>r.name===el.value);
    const entry=data.rows.find(r=>r.id===el.closest('[data-row]').dataset.row);
    if (rate?.amount&&!entry.cells.rate&&data.columns.some(c=>c.id==='rate')) { entry.cells.rate=rate.amount; drawGrid(); mark(); }
  }
});
root.addEventListener('paste',event=>{
  const field=event.target.closest('[data-cell]');
  const clipboard=event.clipboardData.getData('text/plain');
  if (!field||!clipboard.includes('\t')&&!clipboard.trimEnd().includes('\n')) return;
  event.preventDefault();
  const cols=shownColumns(data);
  const x=cols.findIndex(c=>c.id===field.dataset.cell),y=data.rows.findIndex(r=>r.id===field.closest('[data-row]').dataset.row);
  const next=structuredClone(data);
  clipboard.replace(/\r\n/g,'\n').replace(/\n$/,'').split('\n').slice(0,1000-y).forEach((line,i)=>{
    const entry=next.rows[y+i]??(next.rows[y+i]=row());
    line.split('\t').slice(0,cols.length-x).forEach((value,j)=>{if(cols[x+j].type!=='formula') entry.cells[cols[x+j].id]=value;});
  });
  replace(next);
});
root.addEventListener('dragstart',event=>{
  dragged=event.target.closest('th[data-col]')?.dataset.col;
  if(dragged) event.dataTransfer.setData('text/plain',dragged);
});
root.addEventListener('dragover',event=>{if(dragged&&event.target.closest('th[data-col]')) event.preventDefault();});
root.addEventListener('dragend',()=>{dragged=null;});
root.addEventListener('drop',event=>{
  const target=event.target.closest('th[data-col]')?.dataset.col;
  if (!dragged||!target||dragged===target) return;
  event.preventDefault();
  const next=structuredClone(data);
  const from=next.columns.findIndex(c=>c.id===dragged), to=next.columns.findIndex(c=>c.id===target);
  next.columns.splice(to,0,next.columns.splice(from,1)[0]);
  replace(next); dragged=null;
});
root.addEventListener('click',async event=>{
  const control=event.target.closest('[data-action]');
  if (!control) return;
  const {action,col}=control.dataset, dialog=root.querySelector('#column-dialog');
  const rowIndex=data.rows.findIndex(r=>r.id===control.closest('[data-row]')?.dataset.row);
  const colIndex=data.columns.findIndex(c=>c.id===col);
  if (action==='with-material'||action==='without-material') {
    const enabled=action==='with-material';
    if (enabled===includesMaterial(data)) return;
    try { replace(setMaterialMode(data,enabled)); }
    catch (error) { status(error.message,true); }
    return;
  }
  if (action==='add-column'||action==='edit-column') return columnDialog(data.columns[colIndex]);
  if (action==='add-formula') return columnDialog(undefined,'formula');
  if (action==='columns') return manageColumns();
  if (action==='import') return importDialog(dialog);
  if (action==='confirm-import') {
    const mapping=Array.from(dialog.querySelectorAll('[data-map]')).filter(el=>el.value!=='');
    const error=dialog.querySelector('#import-error');
    if (!mapping.length) { error.textContent='Map at least one column.'; return; }
    const incoming=imported.slice(1).map(values=>Object.fromEntries(mapping.map(el=>[el.dataset.map,values[Number(el.value)]??'']))).filter(cells=>Object.values(cells).some(value=>value.trim())).map(cells=>row(cells));
    if (!incoming.length) { error.textContent='No rows match that mapping.'; return; }
    const existing=data.rows.length===1&&!Object.keys(data.rows[0].cells).length&&!data.rows[0].notes&&!Object.keys(data.rows[0].overrides).length?[]:data.rows;
    const next={...data,rows:[...existing,...incoming]};
    try { calculate(next); replace(next); }
    catch (failure) { error.textContent=failure.message; }
    return;
  }
  if (action==='close') return dialog.close();
  if (action==='view') { cards=!cards; control.textContent=cards?'Table view':'Card view'; return drawGrid(); }
  if (action==='undo'||action==='redo') {
    const from=action==='undo'?undo:redo, to=action==='undo'?redo:undo;
    if (!from.length) return;
    to.push(structuredClone(data)); data=from.pop(); render(); mark(); return;
  }
  if (['save','print','export','issue','template-save'].includes(action)) {
    control.disabled=true;
    try {
      if (action==='issue'&&!confirm('Issue and lock this estimate version?')) return;
      if (!await save()) return;
      if (action==='print') location.assign(base()+'/print');
      if (action==='export') location.assign(base()+'/xlsx');
      if (action==='issue') submit('issue',{version});
      if (action==='template-save') {
        const name=prompt('Name for this template');
        if (name?.trim()) submit('template',{name});
      }
    } finally { control.disabled=false; }
    return;
  }
  const next=structuredClone(data), entry=next.rows[rowIndex];
  if (action==='add-row') next.rows.push(row());
  else if (action==='remove-row') next.rows.splice(rowIndex,1);
  else if (action==='duplicate-row') next.rows.splice(rowIndex+1,0,{...structuredClone(entry),id:crypto.randomUUID()});
  else if (action==='insert-above'||action==='insert-below') next.rows.splice(rowIndex+Number(action==='insert-below'),0,row());
  else if (action==='row-note') {
    const note=prompt('Row note',entry.notes);
    if (note===null) return;
    entry.notes=note.slice(0,1000);
  } else if (action==='override') {
    if (Object.hasOwn(entry.overrides,col)) delete entry.overrides[col];
    else {
      const value=prompt('Enter a manual value for this cell');
      if (value===null||!value.trim()) return;
      entry.overrides[col]=value.trim();
    }
  } else if (['row-up','row-down','column-up','column-down'].includes(action)) {
    const isRow=action.startsWith('row');
    const list=isRow?next.rows:next.columns, from=isRow?rowIndex:colIndex;
    const to=from+(action.endsWith('up')?-1:1);
    if (to<0||to>=list.length) return;
    list.splice(to,0,list.splice(from,1)[0]); replace(next);
    if (!isRow) manageColumns();
    return;
  } else if (action==='delete-column') {
    if (!confirm('Delete this column and its saved values?')) return;
    next.columns.splice(colIndex,1);
    for (const r of next.rows) { delete r.cells[col]; delete r.overrides[col]; }
    try { calculate(next); }
    catch (error) { dialog.querySelector('#column-error').textContent=error.message; return; }
  } else return;
  replace(next);
  if (action==='add-row') root.querySelector('[data-row="'+next.rows.at(-1).id+'"] [data-cell]')?.focus();
});
window.addEventListener('keydown',event=>{
  if ((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='s') { event.preventDefault(); save(); }
});
window.addEventListener('beforeunload',event=>{if(dirty||pending) { event.preventDefault();event.returnValue=''; }});
render();
