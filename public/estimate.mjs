// Fixed-point decimal arithmetic with twelve fractional digits for intermediates.
const SCALE = 10n ** 12n;

export function decimal(value) {
  const match = /^([+-]?)(\d{1,16})(?:\.(\d{1,12}))?$/.exec(String(value ?? '').trim());
  if (!match) throw new Error('Enter a decimal number with up to 16 whole and 12 fractional digits.');
  const [, sign, whole, fraction = ''] = match;
  return (sign === '-' ? -1n : 1n) * (BigInt(whole) * SCALE + BigInt(fraction.padEnd(12, '0')));
}
function divide(a, b) {
  if (!b) throw new Error('Cannot divide by zero.');
  return a * SCALE / b;
}
const multiply = (a, b) => a * b / SCALE;
export function round(value, places, mode = 'half-up') {
  if (!Number.isInteger(places) || places < 0 || places > 12) throw new Error('Rounding precision must be between 0 and 12.');
  const unit = 10n ** BigInt(12 - places);
  const abs = value < 0n ? -value : value;
  const rest = abs % unit;
  let whole = abs / unit;
  if (mode !== 'down' && (rest * 2n > unit || (rest * 2n === unit && (mode === 'half-up' || whole % 2n)))) whole++;
  return (value < 0n ? -whole : whole) * unit;
}
export function plain(value, places = 12) {
  const abs = value < 0n ? -value : value;
  const fraction = String(abs % SCALE).padStart(12, '0').slice(0, places);
  return (value < 0n ? '-' : '') + String(abs / SCALE) + (places ? '.' + fraction : '');
}
export function money(value) {
  const [whole, fraction] = plain(value, 2).split('.');
  return '₹' + BigInt(whole).toLocaleString('en-IN') + '.' + fraction;
}

function parse(source) {
  if (typeof source !== 'string' || source.length > 500) throw new Error('A formula can contain at most 500 characters.');
  const tokens = source.match(/\[[a-z][a-z0-9_]*\]|\d+(?:\.\d+)?|[a-z]+|[()+*/%,-]|\S/gi) ?? [];
  let index = 0;
  const references = new Set();
  const consume = (token) => tokens[index] === token && ++index;
  function primary() {
    const token = tokens[index++] ?? '';
    if (token === '+' || token === '-') return [token === '-' ? 'negate' : 'positive', primary()];
    if (token === '(') {
      const node = expression();
      if (!consume(')')) throw new Error('Expected a closing parenthesis.');
      return node;
    }
    if (token.startsWith('[')) {
      const id = token.slice(1, -1);
      references.add(id);
      return ['reference', id];
    }
    if (/^\d/.test(token)) return ['value', decimal(token)];
    const name = token.toUpperCase();
    if (!['ROUND', 'SUM', 'MIN', 'MAX'].includes(name) || !consume('(')) throw new Error('Expected a number, column reference or supported function.');
    const args = [expression()];
    while (consume(',')) args.push(expression());
    if (!consume(')')) throw new Error('Expected a closing parenthesis.');
    if (name === 'ROUND' && args.length !== 2) throw new Error('ROUND requires a value and a precision.');
    return [name, ...args];
  }
  function product() {
    let node = primary();
    while (['*', '/', '%'].includes(tokens[index])) node = [tokens[index++], node, primary()];
    return node;
  }
  function expression() {
    let node = product();
    while (['+', '-'].includes(tokens[index])) node = [tokens[index++], node, product()];
    return node;
  }
  const node = expression();
  if (index !== tokens.length) throw new Error('Unexpected text at the end of the formula.');
  return { node, references };
}

function evaluate([operator, ...args], values, mode) {
  if (operator === 'reference') return values.get(args[0]);
  if (operator === 'value') return args[0];
  const numbers = args.map(arg => evaluate(arg, values, mode));
  const [a, b] = numbers;
  switch (operator) {
    case 'positive': return a;
    case 'negate': return -a;
    case '+': return a + b;
    case '-': return a - b;
    case '*': return multiply(a, b);
    case '/': return divide(a, b);
    case '%': return multiply(a, b) / 100n;
    case 'ROUND': return round(a, Number(plain(b)), mode);
    case 'SUM': return numbers.reduce((sum, n) => sum + n, 0n);
    case 'MIN': return numbers.reduce((min, n) => n < min ? n : min);
    case 'MAX': return numbers.reduce((max, n) => n > max ? n : max);
    default: throw new Error('Unsupported formula operation.');
  }
}

export const types = ['text', 'number', 'currency', 'date', 'dropdown', 'measurement', 'percentage', 'formula', 'checkbox'];
const numeric = new Set(['number', 'currency', 'measurement', 'percentage', 'formula']);
const lengthUnits = { ft: '1', in: '12', mm: '304.8', cm: '30.48', m: '0.3048' };
export function feet(value, unit = 'ft') {
  if (unit === 'ft-in') {
    const match = /^(\d{1,12})\s*:\s*(\d{1,2}(?:\.\d{1,8})?)$/.exec(String(value).trim());
    if (!match || decimal(match[2]) >= decimal('12')) throw new Error('Use feet:inches, with inches from 0 up to 12.');
    return decimal(match[1]) + divide(decimal(match[2]), decimal('12'));
  }
  if (!Object.hasOwn(lengthUnits, unit)) throw new Error('Select a valid length unit.');
  return divide(decimal(value), decimal(lengthUnits[unit]));
}
const columns = [
  { id:'item', label:'Item', type:'text', required:true, width:245 },
  { id:'width', label:'Width', type:'measurement', width:95 },
  { id:'height', label:'Height', type:'measurement', width:95 },
  { id:'area', label:'Square feet', type:'formula', formula:'ROUND([width] * [height], 2)', places:2, width:115 },
  { id:'rate', label:'Labour rate', type:'currency', width:115 },
  { id:'labour', label:'Total labour', type:'formula', formula:'[area] * [rate]', places:2, width:128 }
];
export const kinds = ['Labour Only', 'With Material', 'Custom Estimate'];
export const templateNames = ['Labour-Only Square-Foot', 'Labour + Material', 'Per-Piece Furniture', 'Modular Kitchen', 'Wardrobe and Cupboard', 'Repair Work', 'Blank Custom'];
export const row = (cells = {}) => ({ id: globalThis.crypto.randomUUID(), cells, notes:'', overrides:{} });
const materialColumns = [
  { id:'material_name',label:'Material',type:'text',width:150 },
  { id:'material_quantity',label:'Material quantity',type:'number',default:'1',width:135 },
  { id:'material_rate',label:'Material rate',type:'currency',width:135 },
  { id:'material',label:'Material total',type:'formula',formula:'[material_quantity] * [material_rate]',width:135,places:2 }
];
const materialIds = new Set(materialColumns.map(column=>column.id));
const hasMaterialFields = doc => materialColumns.every(field=>doc.columns.some(column=>column.id===field.id));
export const includesMaterial = doc => doc.materialMode ?? hasMaterialFields(doc);
const suppressMaterials = doc => doc.materialMode===false && hasMaterialFields(doc);
export function shownColumns(doc) {
  const withoutMaterial=suppressMaterials(doc);
  return doc.columns.filter(column=>!column.hidden && (!withoutMaterial || !materialIds.has(column.id)));
}
export function setMaterialMode(doc, enabled) {
  const next=structuredClone(doc);
  next.materialMode=enabled;
  next.type=enabled?kinds[1]:kinds[0];
  if (!enabled) return next;
  if (!hasMaterialFields(next)) {
    if (next.columns.some(column=>materialIds.has(column.id))) throw new Error('A custom column already uses a material field ID.');
    next.columns.push(...structuredClone(materialColumns));
  }
  const visited=new Set();
  function usesMaterial(id) {
    if (id==='material') return true;
    if (visited.has(id)) return false;
    visited.add(id);
    const column=next.columns.find(candidate=>candidate.id===id);
    return column?.type==='formula' && [...parse(column.formula).references].some(usesMaterial);
  }
  if (usesMaterial(next.totalColumn)) return next;
  let id='item_total';
  let suffix=1;
  while (next.columns.some(column=>column.id===id)) id='item_total_'+suffix++;
  next.columns.push({id,label:'Item total',type:'formula',formula:'['+next.totalColumn+'] + [material]',width:135,places:2});
  next.totalColumn=id;
  return next;
}

export function draft(template = templateNames[0]) {
  let chosen = structuredClone(columns);
  const material = template === templateNames[1] || template === templateNames[3];
  const piece = template === templateNames[2] || template === templateNames[5];
  if (piece) {
    chosen.splice(1, 3, {id:'quantity',label:template === templateNames[5] ? 'Hours' : 'Quantity',type:'number',default:'1',width:100});
    chosen.at(-1).formula = '[quantity] * [rate]';
  }
  if (material) chosen.push(...structuredClone(materialColumns),
    { id:'total',label:'Item total',type:'formula',formula:'[labour] + [material]',width:135,places:2 }
  );
  if (template === templateNames[6]) chosen = [chosen[0], {id:'amount', label:'Amount',type:'currency',width:150}];
  return {
    customer:'', phone:'', address:'', site:'', title:'', description:'', validity:'', notes:'', terms:'',
    date:new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),
    type: material ? kinds[1] : template === templateNames[6] ? kinds[2] : kinds[0],
    columns:chosen, rows:[row()], totalColumn:chosen.at(-1).id,
    rounding:'half-up', unit:'ft', discount:'0', transport:'0', tax:'0', inclusive:false, advance:'0',
    theme:'modern', landscape:false
  };
}



export function calculate(doc, strict = false) {
  if (!Array.isArray(doc.columns) || !doc.columns.length || doc.columns.length > 50) throw new Error('Use between 1 and 50 columns.');
  if (!Array.isArray(doc.rows) || doc.rows.length > 1000) throw new Error('Use up to 1,000 rows.');
  const lookup = new Map();
  for (const col of doc.columns) {
    if (!/^[a-z][a-z0-9_]{0,47}$/.test(col.id) || lookup.has(col.id)) throw new Error('Invalid or duplicate column ID.');
    if (typeof col.label !== 'string' || !col.label.trim() || col.label.length > 80 || !types.includes(col.type)) throw new Error('Every column needs a valid name and type.');
    if (col.width != null && (!Number.isInteger(col.width) || col.width < 70 || col.width > 320)) throw new Error('Column width must be between 70 and 320 pixels.');
    if (col.places != null && (!Number.isInteger(col.places) || col.places < 0 || col.places > 12)) throw new Error('Invalid column precision.');
    lookup.set(col.id, col);
  }
  if (!numeric.has(lookup.get(doc.totalColumn)?.type)) throw new Error('Choose a numeric column for the estimate total.');
  const compiled = new Map();
  const visiting = new Set();
  function visit(id) {
    if (visiting.has(id)) throw new Error('Circular formula involving ' + lookup.get(id).label + '.');
    if (compiled.has(id) || lookup.get(id).type !== 'formula') return;
    visiting.add(id);
    const parsed = parse(lookup.get(id).formula);
    for (const dep of parsed.references) {
      if (!numeric.has(lookup.get(dep)?.type)) throw new Error('Missing or non-numeric column [' + dep + '].');
      visit(dep);
    }
    visiting.delete(id);
    compiled.set(id, parsed.node);
  }
  for (const id of lookup.keys()) visit(id);
  const mode = doc.rounding;
  if (!['half-up','half-even','down'].includes(mode)) throw new Error('Select a valid rounding rule.');
  const seen = new Set();
  const withoutMaterial=suppressMaterials(doc);
  const rows = doc.rows.map((entry, index) => {
    if (!entry || !/^[a-z0-9-]{1,50}$/i.test(entry.id) || seen.has(entry.id)) throw new Error('Invalid or duplicate row ID.');
    seen.add(entry.id);
    const values = new Map();
    const display = Object.create(null);
    for (const col of lookup.values()) {
      if (col.type === 'formula') continue;
      if (withoutMaterial && materialIds.has(col.id)) {
        display[col.id]='';
        if (numeric.has(col.type)) values.set(col.id,0n);
        continue;
      }
      const input = entry.cells?.[col.id] ?? col.default ?? '';
      if (typeof input !== 'string' || input.length > 1500) throw new Error('Invalid cell in row ' + (index + 1) + '.');
      if (strict && col.required && !input.trim()) throw new Error('Enter ' + col.label + ' in row ' + (index + 1) + '.');
      if (input && col.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(input)) throw new Error('Enter a date in row ' + (index + 1) + '.');
      if (input && col.type === 'checkbox' && !['true','false'].includes(input)) throw new Error('Invalid checkbox value.');
      if (input && col.type === 'dropdown' && !String(col.options ?? '').split('|').includes(input)) throw new Error('Choose a listed option in row ' + (index + 1) + '.');
      display[col.id] = input;
      if (!numeric.has(col.type)) continue;
      const value = !input ? 0n : col.type === 'measurement' ? feet(input, doc.unit) : decimal(input);
      if (value < 0n && ['measurement','number'].includes(col.type)) throw new Error(col.label + ' cannot be negative in row ' + (index + 1) + '.');
      values.set(col.id, value);
    }
    for (const [id, node] of compiled) {
      const col = lookup.get(id);
      const override = Object.hasOwn(entry.overrides ?? {}, id) ? entry.overrides[id] : undefined;
      const value = withoutMaterial && id==='material' ? 0n : round(override === undefined ? evaluate(node, values, mode) : decimal(override), col.places ?? 2, mode);
      values.set(id, value);
      display[id] = plain(value, col.places ?? 2);
    }
    return { display, values };
  });
  const sum = id => round(rows.reduce((total, entry) => total + (entry.values.get(id) ?? 0n), 0n), 2, mode);
  const subtotal = sum(doc.totalColumn);
  const labour = sum('labour');
  const material = sum('material');
  const transport = decimal(doc.transport);
  const discount = decimal(doc.discount);
  const rate = decimal(doc.tax);
  const advance = round(decimal(doc.advance), 2, mode);
  if ([transport,discount,rate,advance].some(value => value < 0n) || rate > decimal('100')) throw new Error('Charges, discounts and advance must be nonnegative. Tax must be between 0 and 100%.');
  const net = round(subtotal + transport - discount, 2, mode);
  if (net < 0n) throw new Error('The estimate total cannot be negative.');
  const tax = round(doc.inclusive ? multiply(net, divide(rate, decimal('100') + rate)) : multiply(net, rate) / 100n, 2, mode);
  const grand = net + (doc.inclusive ? 0n : tax);
  if (grand >= 10n ** 16n * SCALE) throw new Error('The grand total exceeds the supported limit.');
  if (advance > grand) throw new Error('Advance cannot exceed the grand total.');
  return { rows, subtotal, labour, material, transport, discount, tax, grand, advance, balance:grand - advance };
}
