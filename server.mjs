import { createServer } from 'node:http';
import { isIP } from 'node:net';
import { renderOptions, failureHint } from './lib/hosting.mjs';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { open, unpack, serialize, secret, digest, credentials, passwordHash, verify, problem } from './lib/store.mjs';
import { area, field, select, layout, publicPage, documentView, heading, empty, button, post, hidden, table, esc, cash, estimateNo, invoiceNo } from './lib/views.mjs';
import { calculate, decimal, plain, money, draft, templateNames } from './public/estimate.mjs';
import { exportWorkbook, previewWorkbook } from './lib/workbook.mjs';
import { imageField, preserveImage } from './lib/images.mjs';

const catalog = {
  customers:['Customers',{name:'Name',phone:'Mobile',address:'Address',site:'Work site',email:'Email',notes:'Notes'}],
  projects:['Projects',{name:'Project name',customer:'Customer',site:'Site',category:'Category',status:['Planned','In Progress','On Hold','Completed','Cancelled'],due:'Expected completion',notes:'Notes'}],
  rates:['Rate library',{name:'Work item',amount:'Rate',unit:'Unit',date:'Effective date',notes:'Notes'}],
  materials:['Material catalog',{name:'Material',category:'Category',unit:'Unit',amount:'Selling rate',supplier:'Supplier',notes:'Notes'}],
  formulas:['Formula presets',{name:'Preset name',expression:'Expression',notes:'Notes'}],
  expenses:['Expenses',{name:'Description',date:'Date',category:'Category',amount:'Amount',project:'Project',notes:'Notes'}],
  services:['Services',{name:'Service name',notes:'Public description'}],
  portfolio:['Portfolio',{name:'Public project name',category:'Category',date:'Completion date',location:'Public location (optional)',notes:'Public description'}]
};
const mediaFields = {portfolio:{before:'Before photo',after:'After photo'},expenses:{receipt:'Receipt image'},settings:{logo:'Business logo',stamp:'Business stamp',signature:'Signature image'}};
const imageFields=(kind,current)=>Object.entries(mediaFields[kind]??{}).map(([key,label])=>imageField(label,key,current?.[key])).join('');
function withImages(kind,form,current) {
  return Object.fromEntries(Object.keys(mediaFields[kind]??{}).map(key=>[key,preserveImage(form,key,current?.[key])]));
}
const assets = new Map(Object.entries({
  '/style.css':'text/css', '/landscape.css':'text/css','/portrait.css':'text/css','/editor.mjs':'text/javascript',
  '/estimate.mjs':'text/javascript','/shell.mjs':'text/javascript','/language.mjs':'text/javascript','/sw.js':'text/javascript',
  '/manifest.webmanifest':'application/manifest+json','/icon.svg':'image/svg+xml',
  '/design.css':'text/css','/studio.png':'image/png','/joinery.png':'image/png','/kitchen.png':'image/png',
  '/app-192.png':'image/png','/app-512.png':'image/png'
}));
const text = (data,key,limit=2000) => {
  const value = data?.[key] ?? '';
  if (typeof value !== 'string' || value.length > limit) throw problem(400,'Invalid ' + key + '.');
  return value.trim();
};
const date = value => !value || /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
function checkedDoc(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw problem(400,'Invalid estimate.');
  for (const key of ['customer','phone','address','site','title','description','date','validity','notes','terms']) data[key] = text(data,key,key==='terms'?5000:2000);
  if (!data.date || !date(data.date) || !date(data.validity) || (data.validity && data.validity < data.date)) throw problem(400,'Enter valid estimate and validity dates.');
  if (!['Labour Only','With Material','Custom Estimate'].includes(data.type) || !['ft','ft-in','in','mm','cm','m'].includes(data.unit) ||
      !['classic','modern','detailed'].includes(data.theme) || typeof data.inclusive!=='boolean' || typeof data.landscape!=='boolean') throw problem(400,'Check estimate settings.');
  if (data.materialMode!==undefined && typeof data.materialMode!=='boolean') throw problem(400,'Choose whether the estimate includes material.');
  for (const key of ['discount','transport','tax','advance']) data[key] = text(data,key,30);
  return data;
}
const sheet = values => values.map(row=>row.map(value=>{
  let cell = String(value ?? '');
  if (/^[\s]*[=+\-@]/.test(cell) || /^[\t\r\n]/.test(cell)) cell = "'"+cell;
  return '"'+cell.replaceAll('"','""')+'"';
}).join(',')).join('\r\n');
async function payload(req) {
  const chunks=[]; let size=0;
  if (req.readableEnded && req.body!==undefined) {
    const body=req.body;
    if (typeof body==='object' && body && !Buffer.isBuffer(body) && !Array.isArray(body)) {
      if (Buffer.byteLength(JSON.stringify(body))>3_000_000) throw problem(413,'Request is too large.');
      return body;
    }
    if (typeof body!=='string' && !Buffer.isBuffer(body)) throw problem(400,'Invalid request.');
    req=Object.assign([Buffer.from(body)],{headers:req.headers});
  }
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 3_000_000) throw problem(413,'Request is too large.');
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString();
  try {
    const data=req.headers['content-type']?.startsWith('application/json') ? JSON.parse(raw) : Object.fromEntries(new URLSearchParams(raw));
    if (!data || typeof data!=='object' || Array.isArray(data)) throw Error();
    return data;
  } catch { throw problem(400,'Invalid request.'); }
}
export async function createApp({file='data/business.sqlite',databaseUrl,authToken,store:providedStore,origin='http://localhost:3000',owner,production=false,render=false,stage=()=>{}}={}) {
  if (render && !providedStore && (!databaseUrl || !authToken)) throw Error('Remote database required');
  const store = providedStore ?? await open({file,url:databaseUrl,authToken,stage});
  const {get,all,run,tx,business,audit,find,save,issue,revision,accept} = store;
  try {
    stage('Owner lookup failed. Check database read permissions and schema.');
    if (owner && !await get('SELECT id FROM users LIMIT 1')) {
      stage('Check OWNER_USERNAME (3-40 ASCII letters, digits, dot, dash or underscore) and OWNER_PASSWORD (12-128 characters).');
      credentials(owner.username,owner.password);
      stage('Owner creation failed. Check database write access and schema.');
      await run("INSERT INTO users(username,password,role) SELECT ?,?,'owner' WHERE NOT EXISTS (SELECT 1 FROM users)",owner.username.toLowerCase(),passwordHash(owner.password));
    }
    stage('Enabled owner lookup failed. Check database read permissions.');
    if (render && !await get("SELECT id FROM users WHERE role='owner' AND enabled=1 LIMIT 1")) {
      stage('Enabled owner required. Set both owner variables for an empty database or recover the existing owner.');
      throw Error('An enabled owner is required');
    }
  } catch(error) {
    if (!providedStore) store.close();
    throw error;
  }
  async function throttle(key,max,window) {
    const now = Date.now();
    await tx(async db => {
      await db.run('DELETE FROM rate_limits WHERE expires<=?',now);
      const entry=await db.get('SELECT count,expires FROM rate_limits WHERE key=?',key);
      if (entry && entry.count>=max) throw problem(429,'Too many attempts. Try again later.');
      if (entry) await db.run('UPDATE rate_limits SET count=count+1 WHERE key=?',key);
      else await db.run('INSERT INTO rate_limits(key,count,expires) VALUES(?,?,?)',key,1,now+window);
    });
  }
  const getCatalog = async (kind,includeArchived=false) => (await all('SELECT * FROM catalog WHERE kind=? AND (archived=0 OR ?=1) ORDER BY id DESC',kind,Number(includeArchived))).map(unpack);
  const invoicesFor = async user => (await all('SELECT i.*,r.data,r.total,e.author FROM invoices i JOIN revisions r ON r.estimate_id=i.estimate_id AND r.version=i.version JOIN estimates e ON e.id=i.estimate_id WHERE (?<>? OR e.author=?) ORDER BY i.id DESC',user.role,'staff',user.id)).map(unpack);
  async function invoice(id,user,executor) {
    const query=executor??store;
    const item = await query.get('SELECT * FROM invoices WHERE id=?',id);
    if (!item) throw problem(404,'Invoice not found.');
    await find(item.estimate_id,user,executor);
    const rev = await revision(item.estimate_id,item.version,executor);
    const payments = await query.all('SELECT * FROM payments WHERE invoice_id=? ORDER BY id',id);
    const paid = payments.reduce((sum,p)=>sum+decimal(p.amount),calculate(rev.data).advance);
    return {item,rev,payments,paid,due:decimal(rev.total)-paid};
  }
  const handle = async (req,res) => {
    let url;
    try { url = new URL(req.url,origin); }
    catch { res.writeHead(400).end('Invalid request URL.'); return; }
    const path = url.pathname;
    const method = req.method;
    const forwarded=render && req.headers['x-forwarded-for']?.split(',').at(-1).trim();
    const ip = forwarded && isIP(forwarded) ? forwarded : req.clientIp ?? req.socket?.remoteAddress ?? 'unknown';
    const send = (content,type='text/html; charset=utf-8',status=200,headers={}) => {
      res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','X-Frame-Options':'DENY',
        'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",...headers});
      res.end(content);
    };
    const redirect = (target,headers={}) => send('',undefined,303,{Location:target,...headers});
    const json = (data,status=200) => send(serialize(data),'application/json; charset=utf-8',status);
    const csv = (name,rows) => send('\ufeff'+sheet(rows),'text/csv; charset=utf-8',200,{'Content-Disposition':'attachment; filename="'+name+'.csv"'});
    const rawToken = /(?:^|;\s*)jj_session=([a-zA-Z0-9_-]{43})(?:;|$)/.exec(req.headers.cookie??'')?.[1];
    const token = rawToken && digest(rawToken);
    const cookie = (value,age) => 'jj_session='+value+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age+(production?'; Secure':'');
    let user;
    const requireUser = (allowed) => {
      if (!user) throw problem(401,'Sign in to continue.');
      if (allowed && !allowed.includes(user.role)) throw problem(403,'You do not have access to this section.');
    };
    const page = (title,body,section=path) => send(layout(title,body,{app:true,owner:user.role==='owner',staff:user.role==='staff',section}));
    try {
      if (method === 'GET' && assets.has(path)) return send(await readFile(new URL('./public'+path,import.meta.url)),assets.get(path));
      if (!['GET','POST','PUT'].includes(method)) throw problem(405,'Method not allowed.');
      if (method !== 'GET' && req.headers.origin !== origin) throw problem(403,'Open the application at its configured address before submitting.');
      if (token) user = await get('SELECT u.id,u.username,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>? AND u.enabled=1',token,Date.now());

      if (method==='GET' && ['/', '/about','/services','/portfolio','/contact'].includes(path))
        return send(publicPage(path,await business(),await getCatalog('services'),(await getCatalog('portfolio')).filter(p=>!url.searchParams.get('category')||p.data.category===url.searchParams.get('category')),url.searchParams.get('lang')==='gu'?'gu':'en'));
      if (path==='/enquire' && method==='POST') {
        await throttle('enquire:'+ip,5,3600000);
        const data = await payload(req);
        const name=text(data,'name',100), phone=text(data,'phone',25), message=text(data,'message');
        if (!data.website && name && /^\+?[\d ()-]{8,22}$/.test(phone) && message) await run('INSERT INTO enquiries(name,phone,message) VALUES(?,?,?)',name,phone,message);
        else if (!data.website) throw problem(400,'Enter your name, phone number and enquiry.');
        return send(layout('Enquiry received','<div class="container content">'+heading('THANK YOU','Your enquiry was received')+button('Back to contact','/contact')+'</div>'));
      }
      if (path==='/login') {
        if (method==='GET') return send(layout('Sign in','<div class="container narrow content">'+heading('STAFF WORKSPACE','Sign in','Use your business account.')+post('/login','Sign in',field('Username','username','','text',true)+field('Password','password','','password',true))+'</div>'));
        if (method==='POST') {
          await throttle('login:'+ip,8,900000);
          const data = await payload(req);
          const username=text(data,'username',40).toLowerCase();
          const record=await get('SELECT * FROM users WHERE username=?',username);
          if (typeof data.password!=='string'||data.password.length>128||!verify(data.password,record?.password)||!record?.enabled) throw problem(401,'Check your username and password.');
          const raw=secret();
          await tx(async db=>{await db.run('DELETE FROM sessions WHERE expires<=?',Date.now());await db.run('INSERT INTO sessions VALUES(?,?,?)',digest(raw),record.id,Date.now()+28800000);await audit(record.id,'sign in',record.id,db);});
          return redirect('/app',{'Set-Cookie':cookie(raw,28800)});
        }
      }
      if (path==='/logout' && method==='POST') {
        if (token) await run('DELETE FROM sessions WHERE token=?',token);
        return redirect('/login',{'Set-Cookie':cookie('',0)});
      }
      const shareMatch = /^\/s\/([a-zA-Z0-9_-]{43})$/.exec(path);
      if (shareMatch) {
        const hash=digest(shareMatch[1]);
        const shared=await get('SELECT * FROM shares WHERE token=? AND expires>?',hash,Date.now());
        if (!shared) throw problem(404,'This link has expired or was revoked.');
        if (method==='POST') { await accept(hash); return redirect(path); }
        if (method==='GET') {
          const rev=await revision(shared.estimate_id,shared.version);
          const current=await get('SELECT version,status FROM estimates WHERE id=?',shared.estimate_id);
          return send(documentView(rev.data,rev.business,estimateNo(shared.estimate_id),{shared:true,accept:!shared.accepted&&current.version===shared.version&&current.status==='Sent',accepted:shared.accepted,status:'Version '+shared.version}));
        }
      }
      if (!path.startsWith('/app') && !path.startsWith('/api/')) throw problem(404,'Page not found.');
      if (!user && method==='GET' && !path.startsWith('/api/')) return redirect('/login');
      requireUser();
      if (path==='/app' && method==='GET') {
        const estimates=await all('SELECT status FROM estimates WHERE (?<>? OR author=?)',user.role,'staff',user.id);
        const invoices=await invoicesFor(user);
        const due=(await Promise.all(invoices.map(i=>invoice(i.id,user)))).reduce((sum,i)=>sum+i.due,0n);
        const projects=user.role==='staff'?[]:await getCatalog('projects');
        const monthly=new Map();
        for (const item of invoices) {
          const month=item.created.slice(0,7);
          monthly.set(month,(monthly.get(month)??0n)+decimal(item.total));
        }
        const month=draft().date.slice(0,7);
        const stats=[['Estimates',estimates.length],['Drafts',estimates.filter(e=>e.status==='Draft').length],['Sent',estimates.filter(e=>e.status==='Sent').length],['Accepted',estimates.filter(e=>e.status==='Accepted').length],['Invoices',invoices.length],['Outstanding',money(due)],['Billed this month',money(monthly.get(month)??0n)]];
        if(user.role!=='staff') stats.push(['Active projects',projects.filter(p=>['Planned','In Progress','On Hold'].includes(p.data.status)).length],['Completed projects',projects.filter(p=>p.data.status==='Completed').length]);
        const amounts=[...monthly].slice(0,6).reverse();
        const peak=amounts.reduce((max,[,amount])=>amount>max?amount:max,0n);
        const chart=peak?'<div class="panel quick"><h2>Monthly billed amounts</h2>'+amounts.map(([label,amount])=>'<div class="billing-bar"><span>'+label+'</span><progress max="100" value="'+String(amount*100n/peak)+'" aria-label="Billed '+label+'"></progress><strong>'+money(amount)+'</strong></div>').join('')+'</div>':'';
        return page('Overview','<section class="workspace-welcome"><div><p class="eyebrow">JAY JALARAM FURNITURE</p><h1>Your workshop.</h1><p>Prepare estimates, keep track of jobs and see what’s been paid.</p><div class="actions">'+button('＋ Create estimate','/app/estimates/new')+button('View estimates','/app/estimates','button ghost')+'</div></div><img src="/joinery.png" alt="" width="1024" height="1024"></section><div class="cards stats">'+stats.map(([label,count])=>'<section class="panel"><p>'+esc(label)+'</p><strong>'+esc(count)+'</strong></section>').join('')+'</div>'+chart);
      }
      if (path==='/app/estimates' && method==='GET') {
        const query=(url.searchParams.get('q')??'').toLowerCase();
        const items=(await all('SELECT * FROM estimates WHERE (?<>? OR author=?) ORDER BY id DESC',user.role,'staff',user.id)).map(unpack).filter(e=>[estimateNo(e.id),e.data.customer,e.data.title,e.status].join(' ').toLowerCase().includes(query));
        return page('Estimates',heading('SALES','Estimates','Create, revise and share furniture estimates.',button('＋ Create estimate','/app/estimates/new'))+'<form class="search">'+field('Search estimates','q',query)+'<button>Search</button></form>'+(items.length?table(['Estimate','Customer','Project','Status','Type','Total'],items.map(e=>[button(estimateNo(e.id),'/app/estimates/'+e.id,'text-link'),esc(e.data.customer||'Draft'),esc(e.data.title),'<span class="badge">'+esc(e.status)+'</span>',esc(e.data.type),cash(e.total)])):empty('No estimates found','Create an estimate or adjust your search.')));
      }
      const editor = async record => {
        const encoded = esc(serialize({record,templates:templateNames,rates:(await getCatalog('rates')).filter(r=>!r.data.date||r.data.date<=record.data.date).map(r=>r.data),formulas:(await getCatalog('formulas')).map(r=>r.data)}));
        return page(record.id?estimateNo(record.id):'Create estimate','<div id="editor" data-state="'+encoded+'"></div><script type="module" src="/editor.mjs"></script>','/app/estimates');
      };
      if (path==='/app/estimates/new' && method==='GET') {
        const tpl=Number(url.searchParams.get('template'));
        const template=(await getCatalog('templates')).find(t=>t.id===tpl);
        const data=template?{...structuredClone(template.data.estimate),date:draft().date,validity:''}:draft(url.searchParams.get('preset')??undefined);
        if (!template) { const details=await business(); Object.assign(data,{terms:details.terms,rounding:details.rounding,theme:details.theme}); }
        return await editor({data,status:'Draft',version:0});
      }
      if (path==='/api/estimates' && method==='POST') return json(await save(checkedDoc(await payload(req)),user),201);
      if (path==='/api/workbook/preview' && method==='POST') {
        await throttle('workbook:'+user.id,10,60000);
        const {workbook}=await payload(req);
        try { return json(await previewWorkbook(workbook)); }
        catch { throw problem(400,'Choose a valid .xlsx file under 1.5 MB with a first sheet of up to 1,001 rows and 50 columns. Active content is unsupported.'); }
      }
      const api=/^\/api\/estimates\/(\d+)$/.exec(path);
      if (api) {
        const id=Number(api[1]);
        if (method==='GET') return json(await find(id,user));
        if (method==='PUT') {
          const {data,version}=await payload(req);
          return json(await save(checkedDoc(data),user,id,version));
        }
      }
      const est=/^\/app\/estimates\/(\d+)(?:\/([a-z]+)(?:\/(\d+))?)?$/.exec(path);
      if (est) {
        const id=Number(est[1]), action=est[2], version=Number(est[3]);
        const record=await find(id,user), base='/app/estimates/'+id;
        if (!action && method==='GET' && record.status==='Draft') return await editor(record);
        if (!action && method==='GET') {
          const revisions=await all('SELECT version FROM revisions WHERE estimate_id=? ORDER BY version DESC',id);
          return page(estimateNo(id),heading('ESTIMATE',estimateNo(id),record.status+' · '+record.data.customer,button('Open print view',base+'/print')+button('Export XLSX',base+'/xlsx','button ghost'))+
            '<div class="panel form-stack"><h2>'+esc(record.data.title||'Estimate')+'</h2><p class="large">'+cash(record.total)+'</p><div class="actions">'+post(base+'/duplicate','Duplicate')+
            (['Sent','Accepted'].includes(record.status)?post(base+'/share','Create sharing link')+post(base+'/revoke','Revoke links'):'')+
            (record.status==='Sent'?post(base+'/revise','Create revision'):'')+
            (record.status==='Accepted'?post(base+'/invoice','Create / open invoice'):'')+
            (record.status==='Accepted'&&user.role!=='staff'?post(base+'/project','Create / open project'):'')+
            (record.status!=='Archived'?post(base+'/archive','Archive'):'')+'</div></div><div class="panel quick"><h2>Issued versions</h2>'+revisions.map(r=>button('Version '+r.version,base+'/print/'+r.version,'button ghost')).join(' ')+'</div>','/app/estimates');
        }
        if (action==='print' && method==='GET') {
          const snapshot=version || record.status!=='Draft' ? await get('SELECT version FROM revisions WHERE estimate_id=? AND version=?',id,version||record.version) : null;
          if (version && !snapshot) throw problem(404,'Revision not found.');
          const document=snapshot?await revision(id,snapshot.version):{data:record.data,business:await business()};
          return send(documentView(document.data,document.business,estimateNo(id),{status:snapshot?'Version '+snapshot.version:record.status}));
        }
        if (action==='csv' && method==='GET') {
          const result=calculate(record.data);
          return csv(estimateNo(id),[record.data.columns.map(c=>c.label),...result.rows.map(r=>record.data.columns.map(c=>r.display[c.id])),['Grand total',plain(result.grand,2)]]);
        }
        if (action==='xlsx' && method==='GET') {
          return send(await exportWorkbook(record.data),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',200,{'Content-Disposition':'attachment; filename="'+estimateNo(id)+'.xlsx"'});
        }
        if (method==='POST') {
          const data=await payload(req);
          if (action==='issue') await issue(id,user,Number(data.version));
          else if (action==='duplicate') {
            const copy={...record.data,date:draft().date,validity:'',advance:'0'};
            return redirect('/app/estimates/'+(await save(copy,user)).id);
          } else if (action==='template') {
            requireUser(['owner','estimator']);
            const name=text(data,'name',80);
            if (!name) throw problem(400,'Enter a template name.');
            const clean={...record.data,customer:'',phone:'',address:'',site:'',title:'',description:'',notes:'',rows:draft().rows,advance:'0'};
            await run("INSERT INTO catalog(kind,data) VALUES('templates',?)",serialize({name,estimate:clean}));
            return redirect('/app/templates');
          } else if (action==='share' && ['Sent','Accepted'].includes(record.status)) {
            const raw=secret(), link=origin+'/s/'+raw;
            await run('INSERT INTO shares(token,estimate_id,version,expires) VALUES(?,?,?,?)',digest(raw),id,record.version,Date.now()+14*86400000);
            await audit(user.id,'share estimate',id);
            return page('Share estimate',heading('CUSTOMER SHARING','Share estimate','This link expires in 14 days.')+'<div class="panel form-stack">'+field('Customer link','link',link)+button('Open customer view',link,'button ghost')+button('Share on WhatsApp','https://wa.me/?text='+encodeURIComponent('Estimate '+estimateNo(id)+' from '+(await business()).name+' '+link))+'</div>','/app/estimates');
          } else if (action==='revoke') {
            await run('DELETE FROM shares WHERE estimate_id=?',id);await audit(user.id,'revoke estimate links',id);
          } else if (action==='revise' && record.status==='Sent') {
            await run("UPDATE estimates SET status='Draft',version=version+1 WHERE id=? AND version=? AND status='Sent'",id,record.version);await audit(user.id,'revise estimate',id);
          } else if (action==='archive') {
            await run("UPDATE estimates SET status='Archived' WHERE id=?",id);await audit(user.id,'archive estimate',id);
          } else if (action==='invoice' && record.status==='Accepted') {
            const item=await tx(async db=>{
              await db.run('INSERT INTO invoices(estimate_id,version) VALUES(?,?) ON CONFLICT(estimate_id) DO NOTHING',id,record.version);
              return db.get('SELECT id FROM invoices WHERE estimate_id=?',id);
            });
            return redirect('/app/invoices/'+item.id);
          } else if (action==='project' && record.status==='Accepted') {
            requireUser(['owner','estimator']);
            const projectId=await tx(async db=>{
              const item=await db.get("SELECT id FROM catalog WHERE kind='projects' AND json_extract(data,'$.estimateId')=?",id);
              if (item) return item.id;
              const project={name:record.data.title||record.data.customer,customer:record.data.customer,site:record.data.site,status:'Planned',notes:record.data.description,estimateId:id};
              const created=(await db.run("INSERT INTO catalog(kind,data) VALUES('projects',?)",serialize(project))).lastInsertRowid;
              await audit(user.id,'create project',created,db);
              return created;
            });
            return redirect('/app/catalog/projects/'+projectId);
          } else throw problem(409,'This action is unavailable for the current estimate.');
          return redirect(base);
        }
      }
      if (path==='/app/invoices' && method==='GET') {
        const items=await invoicesFor(user);
        const details=await Promise.all(items.map(i=>invoice(i.id,user)));
        return page('Invoices',heading('BILLING','Invoices & payments','Convert an accepted estimate into an invoice to record payments.')+(items.length?table(['Invoice','Customer','Total','Balance'],items.map((i,index)=>[button(invoiceNo(i.id),path+'/'+i.id,'text-link'),esc(i.data.customer),cash(i.total),money(details[index].due)])):empty('No invoices yet','Accepted estimates can be converted from their detail page.')));
      }
      const inv=/^\/app\/invoices\/(\d+)(?:\/(print|payment))?$/.exec(path);
      if (inv) {
        const id=Number(inv[1]),action=inv[2],base='/app/invoices/'+id;
        const {item,rev,payments,paid,due}=await invoice(id,user);
        const status=due===0n?'Paid':paid>0n?'Partially paid':'Unpaid';
        if (method==='GET' && action==='print') return send(documentView({...rev.data,date:item.created.slice(0,10),validity:'',advance:plain(paid,2)},rev.business,invoiceNo(id),{kind:'Invoice',payments,status}));
        if (method==='GET' && !action) return page(invoiceNo(id),heading('BILLING',invoiceNo(id),rev.data.customer+' · '+status,button('Open print view',base+'/print'))+
          '<div class="two"><div class="panel"><h2>Payment history</h2><p>Estimate advance '+cash(rev.data.advance)+'</p><p>Balance '+money(due)+'</p>'+table(['Date','Method','Amount'],payments.map(p=>[esc(p.created),esc(p.method),cash(p.amount)]))+'</div>'+
          (due?'<div class="panel"><h2>Record a payment</h2>'+post(base+'/payment','Record payment',field('Amount received','amount','','text',true)+select('Method','method',['Cash','UPI','Bank transfer','Cheque','Other'],'Cash'))+'</div>':'')+'</div>','/app/invoices');
        if (method==='POST' && action==='payment') {
          const data=await payload(req);
          let amount;
          try { amount=decimal(text(data,'amount',28)); } catch (error) { throw problem(400,error.message); }
          if (!['Cash','UPI','Bank transfer','Cheque','Other'].includes(data.method)) throw problem(400,'Choose a payment method.');
          await tx(async db=>{
            if (amount<=0n || amount%decimal('0.01')!==0n || amount>(await invoice(id,user,db)).due) throw problem(400,'Enter a positive amount in rupees and paise within the balance due.');
            await db.run('INSERT INTO payments(invoice_id,amount,method) VALUES(?,?,?)',id,plain(amount,2),data.method);
            await audit(user.id,'record payment',id,db);
          });
          return redirect(base);
        }
      }
      const cat=/^\/app\/catalog\/([a-z]+)(?:\/(\d+))?$/.exec(path);
      if (cat && Object.hasOwn(catalog,cat[1])) {
        const [,kind,key]=cat;
        requireUser(['services','portfolio'].includes(kind)?['owner']:['owner','estimator']);
        const [label,fields]=catalog[kind], base='/app/catalog/'+kind;
        const item=key?unpack(await get('SELECT * FROM catalog WHERE id=? AND kind=?',Number(key),kind)):null;
        if (key&&!item) throw problem(404,'Record not found.');
        if (method==='POST') {
          const data=await payload(req);
          if (data.toggle && item) await run('UPDATE catalog SET archived=1-archived WHERE id=?',item.id);
          else {
            const clean=Object.assign(Object.fromEntries(Object.keys(fields).map(name=>[name,text(data,name,name==='notes'?2000:500)])),withImages(kind,data,item?.data));
            if (kind==='projects'&&item?.data.estimateId) clean.estimateId=item.data.estimateId;
            if (!clean.name) throw problem(400,'Enter a name.');
            if (clean.amount) { try { if (decimal(clean.amount)<0n) throw new Error('Amount must be positive.'); } catch (error) { throw problem(400,error.message); } }
            if (clean.date&&!date(clean.date) || clean.due&&!date(clean.due)) throw problem(400,'Enter a valid date.');
            if (kind==='projects'&&!fields.status.includes(clean.status)) throw problem(400,'Choose a project status.');
            if (kind==='customers'&&clean.phone&&await get("SELECT id FROM catalog WHERE kind='customers' AND archived=0 AND json_extract(data,'$.phone')=? AND id<>?",clean.phone,item?.id??0)) throw problem(409,'A customer with this mobile number already exists.');
            if (item) await run('UPDATE catalog SET data=? WHERE id=?',serialize(clean),item.id);
            else await run('INSERT INTO catalog(kind,data,archived) VALUES(?,?,?)',kind,serialize(clean),Number(['portfolio','services'].includes(kind)));
          }
          await audit(user.id,'update '+kind,item?.id??kind);
          return redirect(base);
        }
        if (method==='GET') {
          const list=await getCatalog(kind,true);
          if (url.searchParams.has('csv')&&kind==='customers') return csv('customers',[Object.values(fields),...list.map(r=>Object.keys(fields).map(k=>r.data[k]))]);
          const query=(url.searchParams.get('q')??'').toLowerCase();
          return page(label,heading('BUSINESS RECORDS',label,'',kind==='customers'?button('Export CSV',base+'?csv=1','button ghost'):'')+
            '<div class="two"><div><form class="search" action="'+base+'">'+field('Search','q',query)+'<button>Search</button></form>'+table(['Name','Details','Status'],list.filter(r=>Object.keys(fields).map(key=>r.data[key]).join(' ').toLowerCase().includes(query)).map(r=>[button(r.data.name,base+'/'+r.id,'text-link'),esc(r.data.phone||r.data.category||r.data.amount||r.data.status||''),r.archived?'Hidden / archived':'Active']))+'</div>'+
            '<div class="panel"><h2>'+(item?'Edit':'Add record')+'</h2>'+post(path,item?'Save changes':'Create',Object.entries(fields).map(([name,label])=>Array.isArray(label)?select(name,name,label,item?.data[name]):name==='notes'?area(label,name,item?.data[name]):field(label,name,item?.data[name],['date','due'].includes(name)?'date':'text',name==='name')).join('')+imageFields(kind,item?.data))+
            (item?.data.estimateId?button('Source estimate','/app/estimates/'+item.data.estimateId,'button ghost'):'')+
            (item?post(path,item.archived?'Restore / publish':'Archive / hide',hidden('toggle','1')):'')+'</div></div>',base);
        }
      }
      if (path==='/app/templates' && method==='GET') {
        requireUser(['owner','estimator']);
        return page('Templates',heading('ESTIMATE TOOLS','Estimate templates','Start with a built-in layout or save your own from the estimate editor.')+'<div class="cards">'+templateNames.map(t=>'<div class="panel"><h3>'+esc(t)+'</h3>'+button('Use template','/app/estimates/new?preset='+encodeURIComponent(t),'button ghost')+'</div>').concat((await getCatalog('templates')).map(t=>'<div class="panel"><h3>'+esc(t.data.name)+'</h3>'+button('Use template','/app/estimates/new?template='+t.id,'button ghost')+'</div>')).join('')+'</div>');
      }
      if (path==='/app/enquiries' && method==='GET') {
        requireUser(['owner','estimator']);
        const items=await all('SELECT * FROM enquiries ORDER BY id DESC');
        return page('Enquiries',heading('CUSTOMER CONTACT','Enquiries')+(items.length?table(['Received','Name','Mobile','Message'],items.map(e=>[esc(e.created),esc(e.name),esc(e.phone),esc(e.message)])):empty('No enquiries yet','Website enquiries will appear here.')));
      }
      if (path==='/app/reports' && method==='GET') {
        requireUser(['owner','estimator']);
        const from=url.searchParams.get('from')??'',to=url.searchParams.get('to')??'';
        if (!date(from)||!date(to)||(from&&to&&to<from)) throw problem(400,'Enter a valid reporting date range.');
        const lines=await Promise.all((await invoicesFor(user)).filter(i=>(!from||i.created.slice(0,10)>=from)&&(!to||i.created.slice(0,10)<=to)).map(async i=>{
          const info=await invoice(i.id,user);
          return [invoiceNo(i.id),i.created.slice(0,10),i.data.customer,i.total,plain(info.paid,2),plain(info.due,2)];
        }));
        const headers=['Invoice','Date','Customer','Billed','Received on invoices','Outstanding'];
        if (url.searchParams.has('csv')) return csv('invoice-report',[headers,...lines]);
        return page('Reports',heading('FINANCES','Billing report','Filter by invoice date. Receipts reflect payments recorded against each invoice.')+
          '<form class="search">'+field('From','from',from,'date')+field('To','to',to,'date')+'<button>Apply</button><button name="csv" value="1">Export CSV</button></form>'+table(headers,lines.map(line=>line.map(esc))));
      }
      if (path==='/app/settings') {
        requireUser(['owner']);
        const current=await business();
        const fields={name:'Business name',owners:'Owners',phone:'Primary mobile',phone2:'Second mobile',whatsapp:'WhatsApp number with country code',address:'Address',email:'Email',hours:'Business hours',gst:'GSTIN (optional)',story:'Public introduction',terms:'Default terms'};
        if (method==='POST') {
          const body=await payload(req);
          const data=Object.fromEntries(Object.keys(fields).map(key=>[key,text(body,key,key==='terms'?5000:1000)]));
          if (!data.name || !data.phone || !/^\d{8,15}$/.test(data.whatsapp.replace(/\D/g,'')) || !['half-up','half-even','down'].includes(body.rounding) || !['classic','modern','detailed'].includes(body.theme)) throw problem(400,'Check the business name, contact and estimate defaults.');
          await run('UPDATE settings SET data=? WHERE id=1',serialize({...data,...withImages('settings',body,current),rounding:body.rounding,theme:body.theme}));
          await audit(user.id,'change business settings',1);
          return redirect(path);
        }
        if (method==='GET') return page('Settings',heading('ADMINISTRATION','Business settings','Update the website and defaults for new estimates.')+'<div class="panel">'+post(path,'Save settings',Object.entries(fields).map(([k,l])=>['address','story','terms'].includes(k)?area(l,k,current[k]):field(l,k,current[k])).join('')+select('Default rounding','rounding',['half-up','half-even','down'],current.rounding)+select('Document style','theme',['classic','modern','detailed'],current.theme)+imageFields('settings',current))+'</div>');
      }
      if (path==='/app/staff') {
        requireUser(['owner']);
        if (method==='POST') {
          const data=await payload(req);
          if (data.toggle) {
            const id=Number(data.toggle);
            await tx(async db=>{
              await db.run("UPDATE users SET enabled=1-enabled WHERE id=? AND role<>'owner'",id);
              await db.run("DELETE FROM sessions WHERE user_id=? AND user_id IN (SELECT id FROM users WHERE role<>'owner')",id);
              await audit(user.id,'toggle staff account',id,db);
            });
          } else {
            credentials(data.username,data.password);
            if (!['estimator','staff'].includes(data.role)) throw problem(400,'Select an account role.');
            if (await get('SELECT id FROM users WHERE username=?',data.username.toLowerCase())) throw problem(409,'This username already exists.');
            const id=(await run('INSERT INTO users(username,password,role) VALUES(?,?,?)',data.username.toLowerCase(),passwordHash(data.password),data.role)).lastInsertRowid;
            await audit(user.id,'create staff account',id);
          }
          return redirect(path);
        }
        if (method==='GET') return page('Staff',heading('ADMINISTRATION','Staff')+'<div class="two"><div class="panel">'+table(['Username','Role','Access'],(await all('SELECT id,username,role,enabled FROM users ORDER BY id')).map(u=>[esc(u.username),esc(u.role),u.role==='owner'?'Owner':post(path,u.enabled?'Disable':'Enable',hidden('toggle',u.id))]))+'</div><div class="panel"><h2>Create account</h2>'+post(path,'Create account',field('Username','username','','text',true)+field('Temporary password (12+ characters)','password','','password',true)+select('Role','role',['estimator','staff'],'staff'))+'</div></div>');
      }
      if (path==='/app/account') {
        if (method==='POST') {
          const data=await payload(req);
          await throttle('password:'+user.id,6,900000);
          if (typeof data.current!=='string'||data.current.length>128||!verify(data.current,(await get('SELECT password FROM users WHERE id=?',user.id)).password)) throw problem(400,'Current password is incorrect.');
          credentials(user.username,data.password);
          await tx(async db=>{await db.run('UPDATE users SET password=? WHERE id=?',passwordHash(data.password),user.id);await db.run('DELETE FROM sessions WHERE user_id=?',user.id);await audit(user.id,'change password',user.id,db);});
          return redirect('/login',{'Set-Cookie':cookie('',0)});
        }
        if (method==='GET') return page('My account',heading('ACCOUNT',user.username,user.role)+'<div class="panel">'+post(path,'Change password',field('Current password','current','','password',true)+field('New password (12+ characters)','password','','password',true))+'</div>');
      }
      throw problem(404,'Page not found.');
    } catch (error) {
      const status=[400,401,403,404,405,409,413,429].includes(error.status)?error.status:500;
      if (status===500) console.error('Request failed');
      const message=status===500?'Something went wrong. Please try again.':error.message;
      if (path.startsWith('/api/')) return json({error:message},status);
      return send(layout('Request could not be completed','<div class="container narrow content">'+heading(String(status),'Request could not be completed',message)+button(user?'Workspace':'Home',user?'/app':'/')+'</div>'),undefined,status);
    }
  };
  return {server:createServer(handle),handle,store};
}
async function start(stage) {
  if (process.argv.includes('--render') || process.env.RENDER==='true') {
    const config=renderOptions(process.env,stage);
    const {server,store}=await createApp(config);
    stage('Listener failed. Check Render PORT and port availability.');
    try {
      server.listen(config.port,config.host);
      await once(server,'listening');
    } catch(error) { store.close(); throw error; }
    console.log('Web service listening');
    return;
  }
  const port=Number(process.env.PORT??3000), host=process.env.HOST??'127.0.0.1';
  const origin=new URL(process.env.PUBLIC_ORIGIN??'http://localhost:'+port).origin;
  const production=process.env.NODE_ENV==='production';
  if (production&&!origin.startsWith('https://')) throw new Error('Production requires an HTTPS PUBLIC_ORIGIN.');
  const owner=process.env.OWNER_USERNAME&&process.env.OWNER_PASSWORD?{username:process.env.OWNER_USERNAME,password:process.env.OWNER_PASSWORD}:undefined;
  const {server,store}=await createApp({file:process.env.DATABASE_FILE,origin,owner,production});
  if (!await store.get('SELECT id FROM users LIMIT 1')) console.log('Set OWNER_USERNAME and OWNER_PASSWORD in .env and restart to create the first owner.');
  server.listen(port,host,()=>console.log('Web service listening'));
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  let diagnostic='Check local configuration and storage.';
  try { await start(message=>{ diagnostic=message; }); }
  catch (error) {
    console.error('Startup failed. '+diagnostic+failureHint(error));
    process.exitCode=1;
  }
}
