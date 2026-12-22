import { readFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { calculate, plain } from '../public/estimate.mjs';

export const initialBusiness = {
  name:'Jay Jalaram Furniture', owners:'Jamunaprasad Mistry · Dipesh Vishwakarma', phone:'+91 9978817508', phone2:'+91 7436022917', whatsapp:'919978817508',
  address:'231, Jay Santoshi Nagar, Near Khodiyar Nagar Char Rasta, New VIP Road, Vadodara – 390019, Gujarat, India.', hours:'', email:'', gst:'', story:'Furniture work, carpentry and installation in Vadodara, Gujarat.', terms:'', rounding:'half-up', theme:'modern'
};
export const secret=()=>randomBytes(32).toString('base64url');
export const digest=value=>createHash('sha256').update(value).digest('hex');
export const serialize=value=>JSON.stringify(value);
export const unpack=record=>record&&({...record,data:JSON.parse(record.data)});
export const problem=(status,message)=>Object.assign(new Error(message),{status});
export function passwordHash(password,salt=randomBytes(16).toString('hex')) { return salt+':'+scryptSync(password,salt,64).toString('hex'); }
const dummy=passwordHash('timing-only');
export function verify(password,stored=dummy) { return timingSafeEqual(Buffer.from(stored),Buffer.from(passwordHash(password,stored.split(':')[0]))); }
export function credentials(username,password) {
  if(typeof username!=='string'||!/^[a-z0-9_.-]{3,40}$/i.test(username)) throw problem(400,'Use 3–40 letters, digits, dots, dashes or underscores for the username.');
  if(typeof password!=='string'||password.length<12||password.length>128) throw problem(400,'Use a password of 12–128 characters.');
}

// A shared async interface keeps local file: development and remote libSQL
// serverless deployments on the same code path.
export async function open({url,authToken,file='data/business.sqlite',stage=()=>{}}={}) {
  stage('Check libSQL client installation and endpoint configuration.');
  const databaseUrl=url||(file===':memory:'?'file::memory:':pathToFileURL(resolve(file)).href);
  if (!url && file!==':memory:') await mkdir(dirname(resolve(file)),{recursive:true});
  const {createClient}=url ? await import('@libsql/client/http') : await import('@libsql/client');
  const client=createClient({url:databaseUrl,...(authToken?{authToken}:{}),timeout:5000});
  const wrap=executor=>({
    get:async(sql,...args)=>(await executor.execute({sql,args})).rows[0],
    all:async(sql,...args)=>(await executor.execute({sql,args})).rows,
    run:async(sql,...args)=>{const result=await executor.execute({sql,args});return {changes:result.rowsAffected,lastInsertRowid:result.lastInsertRowid===undefined?undefined:Number(result.lastInsertRowid)};}
  });
  const base=wrap(client);
  const tx=async fn=>{
    const transaction=await client.transaction('write');
    try { const result=await fn(wrap(transaction)); await transaction.commit(); return result; }
    catch(error) { if (!transaction.closed) await transaction.rollback().catch(()=>{}); throw error; }
    finally { transaction.close(); }
  };
  try {
    stage('Check that lib/schema.sql is included and readable.');
    const schema=await readFile(new URL('./schema.sql',import.meta.url),'utf8');
    stage('Database initialization failed. Check connectivity, token and schema write permissions.');
    await client.batch([...schema.split(';').map(s=>s.trim()).filter(Boolean),
      {sql:'INSERT OR IGNORE INTO settings(id,data) VALUES(1,?)',args:[serialize(initialBusiness)]}],'write');
  } catch(error) { client.close(); throw error; }
  const business=async executor=>({...initialBusiness,...unpack(await (executor??base).get('SELECT data FROM settings WHERE id=1')).data});
  const audit=async(user,action,entity,executor=base)=>executor.run('INSERT INTO audit(user_id,action,entity) VALUES(?,?,?)',user,action,String(entity));
  const find=async(id,user,executor=base)=>{
    const record=unpack(await executor.get('SELECT * FROM estimates WHERE id=?',id));
    if(!record||(user.role==='staff'&&record.author!==user.id)) throw problem(404,'Estimate not found.');
    return record;
  };
  const revision=async(id,version,executor=base)=>{
    const record=unpack(await executor.get('SELECT * FROM revisions WHERE estimate_id=? AND version=?',id,version));
    if(!record) throw problem(404,'Revision not found.');
    return {...record,business:JSON.parse(record.business)};
  };
  async function save(data,user,id,version) {
    let total; try { total=plain(calculate(data).grand,2); } catch(error) { throw problem(400,error.message); }
    return tx(async db=>{
      if(id) {
        const current=await find(id,user,db);
        if(current.version!==version||current.status!=='Draft') throw problem(409,'This estimate changed or was issued. Reload before editing.');
        await db.run('UPDATE estimates SET data=?,total=?,version=version+1,changed=CURRENT_TIMESTAMP WHERE id=?',serialize(data),total,id);
      } else {
        id=(await db.run('INSERT INTO estimates(author,data,total) VALUES(?,?,?)',user.id,serialize(data),total)).lastInsertRowid;
        await audit(user.id,'create estimate',id,db);
      }
      return find(id,user,db);
    });
  }
  async function issue(id,user,version) {
    return tx(async db=>{
      const estimate=await find(id,user,db);
      if(estimate.version!==version||estimate.status!=='Draft') throw problem(409,'Save the current draft before issuing it.');
      if(!estimate.data.customer.trim()||!estimate.data.rows.length) throw problem(400,'Enter a customer and at least one item before issuing.');
      try { calculate(estimate.data,true); } catch(error) { throw problem(400,error.message); }
      await db.run('INSERT INTO revisions VALUES(?,?,?,?,?)',id,version,serialize(estimate.data),serialize(await business(db)),estimate.total);
      await db.run("UPDATE estimates SET status='Sent',changed=CURRENT_TIMESTAMP WHERE id=?",id);
      await audit(user.id,'issue estimate',id,db);
      return find(id,user,db);
    });
  }
  async function accept(hash) {
    return tx(async db=>{
      const share=await db.get('SELECT * FROM shares WHERE token=? AND expires>?',hash,Date.now());
      if(!share) throw problem(404,'This link has expired or was revoked.');
      const estimate=await db.get('SELECT version,status FROM estimates WHERE id=?',share.estimate_id);
      if(estimate.version!==share.version||!['Sent','Accepted'].includes(estimate.status)) throw problem(409,'This estimate version is no longer open for approval.');
      await db.run('UPDATE shares SET accepted=COALESCE(accepted,CURRENT_TIMESTAMP) WHERE token=?',hash);
      await db.run("UPDATE estimates SET status='Accepted' WHERE id=?",share.estimate_id);
      if(estimate.status!=='Accepted') await audit(null,'accept estimate',share.estimate_id,db);
    });
  }
  return {client,close:()=>client.close(),...base,tx,business,audit,find,save,issue,revision,accept};
}
