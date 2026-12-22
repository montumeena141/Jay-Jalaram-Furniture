import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { calculate, plain } from '../public/estimate.mjs';

export const initialBusiness = {
  name:'Jay Jalaram Furniture', owners:'Jamunaprasad Mistry · Dipesh Vishwakarma',
  phone:'+91 9978817508', phone2:'+91 7436022917', whatsapp:'919978817508',
  address:'231, Jay Santoshi Nagar, Near Khodiyar Nagar Char Rasta, New VIP Road, Vadodara – 390019, Gujarat, India.',
  hours:'', email:'', gst:'', story:'Furniture work, carpentry and installation in Vadodara, Gujarat.',
  terms:'', rounding:'half-up', theme:'modern'
};
export const secret = () => randomBytes(32).toString('base64url');
export const digest = value => createHash('sha256').update(value).digest('hex');
export const serialize = value => JSON.stringify(value);
export const unpack = record => record && ({...record,data:JSON.parse(record.data)});
export const problem = (status, message) => Object.assign(new Error(message), { status });

export function passwordHash(password, salt = randomBytes(16).toString('hex')) {
  return salt + ':' + scryptSync(password, salt, 64).toString('hex');
}
const dummy = passwordHash('timing-only');
export function verify(password, stored = dummy) {
  const expected = Buffer.from(stored);
  return timingSafeEqual(expected, Buffer.from(passwordHash(password, stored.split(':')[0])));
}
export function credentials(username, password) {
  if (typeof username !== 'string' || !/^[a-z0-9_.-]{3,40}$/i.test(username)) throw problem(400,'Use 3–40 letters, digits, dots, dashes or underscores for the username.');
  if (typeof password !== 'string' || password.length < 12 || password.length > 128) throw problem(400,'Use a password of 12–128 characters.');
}
export function open(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive:true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;');
  const tx = fn => {
    db.exec('BEGIN IMMEDIATE');
    try { const result = fn(); db.exec('COMMIT'); return result; }
    catch (error) { db.exec('ROLLBACK'); throw error; }
  };
  const get = (sql, ...args) => db.prepare(sql).get(...args);
  const all = (sql, ...args) => db.prepare(sql).all(...args);
  const run = (sql, ...args) => db.prepare(sql).run(...args);
  tx(() => {
    if (get('PRAGMA user_version').user_version) return;
    db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
    run('INSERT INTO settings VALUES(1,?)',serialize(initialBusiness));
    db.exec('PRAGMA user_version=1');
  });
  const business = () => ({...initialBusiness,...unpack(get('SELECT data FROM settings WHERE id=1')).data});
  const audit = (user, action, entity) => run('INSERT INTO audit(user_id,action,entity) VALUES(?,?,?)',user,action,String(entity));
  const snapshot = (id, version, data, total) => run('INSERT INTO revisions VALUES(?,?,?,?,?)',id,version,serialize(data),serialize(business()),total);
  const find = (id, user) => {
    const record = unpack(get('SELECT * FROM estimates WHERE id=?',id));
    if (!record || (user.role === 'staff' && record.author !== user.id)) throw problem(404,'Estimate not found.');
    return record;
  };
  function save(data, user, id, version) {
    let total;
    try { total = plain(calculate(data).grand,2); }
    catch (error) { throw problem(400,error.message); }
    return tx(() => {
      if (id) {
        const current = find(id,user);
        if (current.version !== version || current.status !== 'Draft') throw problem(409,'This estimate changed or was issued. Reload before editing.');
        run('UPDATE estimates SET data=?,total=?,version=version+1,changed=CURRENT_TIMESTAMP WHERE id=?',serialize(data),total,id);
      } else {
        id = Number(run('INSERT INTO estimates(author,data,total) VALUES(?,?,?)',user.id,serialize(data),total).lastInsertRowid);
        audit(user.id,'create estimate',id);
      }
      return find(id,user);
    });
  }
  function issue(id,user,version) {
    return tx(() => {
      const estimate = find(id,user);
      if (estimate.version !== version || estimate.status !== 'Draft') throw problem(409,'Save the current draft before issuing it.');
      if (!estimate.data.customer.trim() || !estimate.data.rows.length) throw problem(400,'Enter a customer and at least one item before issuing.');
      try { calculate(estimate.data,true); } catch (error) { throw problem(400,error.message); }
      snapshot(id,version,estimate.data,estimate.total);
      run("UPDATE estimates SET status='Sent',changed=CURRENT_TIMESTAMP WHERE id=?",id);
      audit(user.id,'issue estimate',id);
      return find(id,user);
    });
  }
  const revision = (id, version) => {
    const record = unpack(get('SELECT * FROM revisions WHERE estimate_id=? AND version=?',id,version));
    if (!record) throw problem(404,'Revision not found.');
    return {...record,business:JSON.parse(record.business)};
  };
  function accept(hash) {
    return tx(() => {
      const share = get('SELECT * FROM shares WHERE token=? AND expires>?',hash,Date.now());
      if (!share) throw problem(404,'This link has expired or was revoked.');
      const estimate = get('SELECT version,status FROM estimates WHERE id=?',share.estimate_id);
      if (estimate.version !== share.version || !['Sent','Accepted'].includes(estimate.status)) throw problem(409,'This estimate version is no longer open for approval.');
      run("UPDATE shares SET accepted=COALESCE(accepted,CURRENT_TIMESTAMP) WHERE token=?",hash);
      run("UPDATE estimates SET status='Accepted' WHERE id=?",share.estimate_id);
      if (estimate.status !== 'Accepted') audit(null,'accept estimate',share.estimate_id);
    });
  }
  return { db, get, all, run, tx, business, audit, find, save, issue, revision, accept };
}

