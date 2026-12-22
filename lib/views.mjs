import { calculate, money, decimal, plain, shownColumns } from '../public/estimate.mjs';
import { amountWords } from './words.mjs';
export const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const estimateNo = id => 'EST-' + String(id).padStart(5,'0');
export const invoiceNo = id => 'INV-' + String(id).padStart(5,'0');
const slugPhone = phone => phone.replace(/\D/g,'');
const directions = address => 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(address);
export const field = (label,name,value='',type='text',required=false) => '<label>'+esc(label)+'<input name="'+esc(name)+'" type="'+type+'" value="'+esc(value)+'" '+(required?'required':'')+'></label>';
export const area = (label,name,value='') => '<label>'+esc(label)+'<textarea name="'+esc(name)+'">'+esc(value)+'</textarea></label>';
export const button = (label,href,style='button') => '<a class="'+style+'" href="'+esc(href)+'">'+esc(label)+'</a>';
export const select = (label,name,values,current) => '<label>'+esc(label)+'<select name="'+esc(name)+'">'+values.map(v=>'<option'+(v===current?' selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>';
export const post = (action,label,extra='') => '<form method="post" action="'+esc(action)+'">'+extra+'<button>'+esc(label)+'</button></form>';
export const hidden = (name,value) => '<input type="hidden" name="'+esc(name)+'" value="'+esc(value)+'">';
export const table = (headers, rows) => '<div class="table-wrap"><table><thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
export const cash = value => money(decimal(value));
const image = (src,alt,style='media-thumb') => src?'<img class="'+style+'" src="'+esc(src)+'" alt="'+esc(alt)+'" loading="lazy">':'';
const brand = '<a class="brand" href="/"><span class="mark">JJ</span><span>Jay Jalaram<small>FURNITURE</small></span></a>';
const preferences = '<details class="preferences"><summary aria-label="Appearance and language"><span aria-hidden="true">◐</span> <span>Language</span></summary><div class="preference-panel">'+
  '<label>Language<select data-language><option value="en">English</option><option value="hi" lang="hi">हिन्दी</option><option value="gu" lang="gu">ગુજરાતી</option></select></label>'+
  '<label>Appearance<select data-theme><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label><button type="button" data-install hidden>Install app</button><p data-install-help hidden role="status"></p></div></details>';
export function layout(title,body,{app=false,owner=false,staff=false,section='',bare=false,extra='',lang='en'}={}) {
  const tabs = [['Overview','/app'],['Estimates','/app/estimates'],['Invoices & payments','/app/invoices'],...(!staff ? [['Customers','/app/catalog/customers'],['Projects','/app/catalog/projects'],['Rate library','/app/catalog/rates'],['Materials','/app/catalog/materials'],['Templates','/app/templates'],['Formula presets','/app/catalog/formulas'],['Expenses','/app/catalog/expenses'],['Reports','/app/reports'],['Enquiries','/app/enquiries']] : []),...(owner?[['Services','/app/catalog/services'],['Portfolio','/app/catalog/portfolio'],['Staff','/app/staff'],['Settings','/app/settings']]:[]),['My account','/app/account']];
  const navLink = ([label,url]) => '<a '+(url===section?'aria-current="page" ':'')+'href="'+url+'">'+label+'</a>';
  const primary = tabs.slice(0,3);
  const tools = tabs.slice(3,-1);
  const nav = app ? '<aside>'+brand+'<p class="eyebrow">WORKSPACE</p><nav aria-label="Workspace">'+primary.map(navLink).join('')+(tools.length?'<details class="workspace-tools"'+(tools.some(([,url])=>url===section)?' open':'')+'><summary>Business tools</summary>'+tools.map(navLink).join('')+'</details>':'')+navLink(tabs.at(-1))+'</nav><div class="sidefoot">'+preferences+post('/logout','Sign out')+'</div></aside>' :
    '<header class="public-nav"><div class="container nav-inner">'+brand+'<nav>'+[['About','/about'],['Services','/services'],['Our work','/portfolio'],['Contact','/contact']].map(([t,u])=>button(t,u,'navlink')).join('')+'</nav><div class="actions">'+preferences+button('Workspace','/app','button ghost')+'</div></div></header>';
  return '<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#302720"><title>'+esc(title)+' · Jay Jalaram Furniture</title><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/design.css"><link rel="manifest" href="/manifest.webmanifest">'+extra+'</head><body class="'+(app?'app-shell':'public-shell')+'">'+(bare?'':nav)+'<main class="'+(app?'workspace':'')+'">'+body+'</main>'+(app||bare?'':'<footer><div class="container">'+brand+'<p>Furniture work & carpentry · Vadodara, Gujarat</p></div></footer>')+'<script src="/shell.mjs" type="module"></script></body></html>';
}
export const heading = (tag,title,description='',actions='') => '<div class="page-head"><div><p class="eyebrow">'+esc(tag)+'</p><h1>'+esc(title)+'</h1><p class="muted">'+esc(description)+'</p></div><div class="actions">'+actions+'</div></div>';
export const empty = (title,description) => '<div class="empty"><strong>'+esc(title)+'</strong><p>'+esc(description)+'</p></div>';
export function publicPage(path,business,services,projects,lang) {
  const gu = lang === 'gu';
  const contact = '<div class="actions">'+button(gu?'ફોન કરો':'Call us','tel:+'+slugPhone(business.phone))+button('WhatsApp','https://wa.me/'+slugPhone(business.whatsapp)+'?text='+encodeURIComponent('Hello, I would like to discuss furniture work.'),'button ghost')+'</div>';
  const form = '<form action="/enquire" method="post" class="panel form-stack">'+field('Your name','name','','text',true)+field('Mobile number','phone','','tel',true)+area('Tell us about your work','message')+'<div class="trap" aria-hidden="true"><input name="website" tabindex="-1" autocomplete="off"></div><button>Send enquiry</button></form>';
  const serviceGrid = services.length ? '<div class="cards">'+services.map(({data})=>'<article class="panel"><p class="eyebrow">FURNITURE WORK</p><h3>'+esc(data.name)+'</h3><p>'+esc(data.notes)+'</p></article>').join('')+'</div>' : empty('Discuss your requirements','Call us to discuss custom furniture, carpentry or installation.');
  const categories = [...new Set(projects.map(p=>p.data.category).filter(Boolean))];
  const gallery = projects.length ? (path==='/portfolio'&&categories.length?'<div class="actions gallery-filter">'+button('All projects','/portfolio','button ghost')+categories.map(category=>button(category,'/portfolio?category='+encodeURIComponent(category),'button ghost')).join('')+'</div>':'')+'<div class="cards">'+projects.map(({data})=>'<article class="panel">'+image(data.after,data.name+' after completion','portfolio-photo')+image(data.before,data.name+' before work','portfolio-photo')+'<p class="eyebrow">'+esc(data.category)+'</p><h3>'+esc(data.name)+'</h3><p>'+esc([data.location,data.date].filter(Boolean).join(' · '))+'</p><p>'+esc(data.notes)+'</p></article>').join('')+'</div>' : empty('Portfolio','Published projects will appear here.');
  const address = '<div class="panel"><h3>Visit or call</h3><p>'+esc(business.address)+'</p><p><a href="tel:+'+slugPhone(business.phone)+'">'+esc(business.phone)+'</a> · <a href="tel:+'+slugPhone(business.phone2)+'">'+esc(business.phone2)+'</a></p><p>'+esc(business.hours)+'</p>'+button('Map directions',directions(business.address),'button ghost')+'</div>';
  const pages = {
    '/':'<section class="studio-hero container"><div class="studio-copy"><p class="eyebrow"><span></span> '+(gu?'વડોદરા · ગુજરાત':'VADODARA, GUJARAT')+'</p><h1>'+(gu?'તમારા ઘર માટે<br><em>ખાસ ફર્નિચર.</em>':'Furniture made<br><em>for your home.</em>')+'</h1><p>'+esc(gu?'ફર્નિચર કામ, સુથારી અને ફિટિંગ.':business.story)+'</p>'+contact+'</div><figure><img src="/studio.png" alt="Walnut wall cabinetry and a sunlit window seat" fetchpriority="high" width="1536" height="1024"><figcaption>Design inspiration</figcaption></figure></section>'+
      '<section class="studio-strip"><div class="container"><span>01 / CUSTOM FURNITURE</span><span>02 / CARPENTRY</span><span>03 / INSTALLATION</span></div></section>'+
      '<div class="container content studio-content"><section><div class="studio-section-head"><div><p class="eyebrow">THE MATERIALS</p><h2>Wood, in good light.</h2></div><p>Ideas for cabinetry, finishes and details to bring to your first conversation.</p></div><div class="studio-pair"><figure><img src="/joinery.png" loading="lazy" alt="Fluted walnut cabinetry with a curved pull" width="1024" height="1024"><figcaption><small>01 / DESIGN INSPIRATION</small>Walnut details</figcaption></figure><figure><img src="/kitchen.png" loading="lazy" alt="Oak and walnut kitchen cabinetry" width="1024" height="1024"><figcaption><small>02 / DESIGN INSPIRATION</small>Kitchen cabinetry</figcaption></figure></div></section>'+
      (services.length?'<section><p class="eyebrow">WHAT WE DO</p><h2>Furniture work & services</h2>'+serviceGrid+'</section>':'')+
      (projects.length?'<section><p class="eyebrow">PROJECTS</p><h2>Our work</h2>'+gallery+'</section>':'')+
      '<section id="enquiry"><p class="eyebrow">GET IN TOUCH</p><h2>Tell us what you’re planning.</h2><div class="two">'+form+address+'</div></section></div>',
    '/about':'<div class="container content">'+heading('ABOUT US',business.name,business.story)+image(business.logo,business.name)+'<div class="panel"><h2>Owners</h2><p>'+esc(business.owners)+'</p>'+contact+'</div>'+gallery+'</div>',
    '/services':'<div class="container content">'+heading('SERVICES','Furniture work','Discuss your space and furniture requirements with us.')+serviceGrid+'</div>',
    '/portfolio':'<div class="container content">'+heading('PORTFOLIO','Our work')+gallery+'</div>',
    '/contact':'<div class="container content">'+heading('CONTACT','Let’s discuss your furniture project')+'<div class="two">'+form+address+'</div></div>'
  };
  return layout(path==='/'?'Home':path.slice(1),pages[path],{lang});
}
export function documentView(data,business,number,{kind='Estimate',shared=false,accept=false,accepted='',payments=[],status='',print=false}={}) {
  const summary = calculate(data);
  const columns = shownColumns(data).filter(col => col.pdf !== false);
  const detail = [['Labour',summary.labour],['Material',summary.material],['Line items',summary.subtotal],['Transport',summary.transport],['Discount',summary.discount],['Tax'+(data.inclusive?' (included)':''),summary.tax],['Grand total',summary.grand],['Advance',summary.advance],['Balance due',summary.balance]];
  const grid = table(['#',...columns.map(c=>c.label)],summary.rows.map(({display},i)=>[String(i+1),...columns.map(c=>esc(display[c.id]))]));
  const actions = '<div class="actions no-print"><button type="button" data-print>Print / Save PDF</button>'+(shared&&accept?post('','Accept this estimate version'):'')+'</div>';
  const paymentList = payments.length ? '<h2>Payments</h2>'+table(['Date','Method','Amount'],payments.map(p=>[esc(p.created),esc(p.method),cash(p.amount)])) : '';
  const body = '<article class="paper theme-'+esc(data.theme)+'"><div class="doc-head"><div><p class="eyebrow">'+esc(kind)+'</p><h1>'+esc(business.name)+'</h1><p>'+esc(business.owners)+'<br>'+esc(business.address)+'<br>'+esc(business.phone)+' · '+esc(business.phone2)+(business.gst?'<br>GSTIN '+esc(business.gst):'')+'</p></div><div><strong>'+esc(number)+'</strong><p>'+esc(data.date)+'</p>'+(data.validity?'<p>Valid until '+esc(data.validity)+'</p>':'')+'<p>'+esc(status)+'</p></div></div><div class="doc-client"><p class="eyebrow">CUSTOMER</p><h2>'+esc(data.customer||'Draft')+'</h2><p>'+esc(data.phone)+' '+esc(data.address)+'</p><p>'+esc(data.site)+'</p><strong>'+esc(data.title)+'</strong><p>'+esc(data.description)+'</p></div>'+grid+'<div class="totals doc-totals">'+detail.filter(([label,value])=>value||['Grand total','Balance due'].includes(label)).map(([label,value])=>'<div><span>'+label+'</span><strong>'+money(value)+'</strong></div>').join('')+'</div><p>'+esc(amountWords(plain(summary.grand,2)))+'</p>'+paymentList+'<p class="preserve">'+esc(data.notes)+'</p><p class="preserve">'+esc(data.terms)+'</p><p class="signature">Authorized signature</p>'+(accepted?'<p>Approval recorded '+esc(accepted)+' UTC</p>':'')+actions+'</article>';
  const branded = body.replace('<div class="doc-head"><div>',()=>'<div class="doc-head"><div>'+image(business.logo,business.name))
    .replace('<p class="signature">',()=>image(business.signature,'Signature')+image(business.stamp,'Business stamp')+'<p class="signature">');
  return layout(kind+' '+number,branded,{bare:true,extra:'<link rel="stylesheet" href="/'+(data.landscape?'landscape':'portrait')+'.css">',section:print?'print':''});
}

