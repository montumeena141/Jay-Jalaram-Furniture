export function options(env) {
  const prefix=env.LIBSQL_DATABASE_URL || env.LIBSQL_AUTH_TOKEN ? 'LIBSQL' : 'TURSO';
  const databaseUrl=env[prefix+'_DATABASE_URL'];
  const authToken=env[prefix+'_AUTH_TOKEN'];
  if (!authToken?.trim() || !databaseUrl) throw Error('Missing database configuration');
  const db=new URL(databaseUrl);
  const site=new URL(env.PUBLIC_ORIGIN);
  if (!['libsql:','https:'].includes(db.protocol) || !db.hostname || !['','/'].includes(db.pathname) || db.search || db.hash ||
      db.username || db.password || site.protocol!=='https:' || site.href!==site.origin+'/')
    throw Error('Invalid database URL or HTTPS origin');
  const {OWNER_USERNAME:username,OWNER_PASSWORD:password}=env;
  if (!!username!==!!password) throw Error('Incomplete owner configuration');
  return {databaseUrl:'https://'+db.host+db.pathname,authToken,origin:site.origin,
    owner:username?{username,password}:undefined,production:true};
}

export function renderOptions(env) {
  const port=Number(env.PORT);
  if (!Number.isInteger(port) || port<1 || port>65535) throw Error('Invalid PORT');
  return {...options(env),host:'0.0.0.0',port,render:true};
}
