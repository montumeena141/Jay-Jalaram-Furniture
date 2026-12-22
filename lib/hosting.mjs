export function options(env,stage=()=>{}) {
  const prefix=env.LIBSQL_DATABASE_URL || env.LIBSQL_AUTH_TOKEN ? 'LIBSQL' : 'TURSO';
  const databaseUrl=env[prefix+'_DATABASE_URL']?.trim();
  const authToken=env[prefix+'_AUTH_TOKEN']?.trim();
  stage(prefix==='LIBSQL'?'LIBSQL pair selected. Check both LIBSQL variables or remove both to use TURSO.':'Check TURSO_DATABASE_URL and TURSO_AUTH_TOKEN.');
  if (!authToken || !databaseUrl || /[\s"']/.test(authToken)) throw Error('Missing or malformed database configuration');
  stage('Check database URL. Use a bare libsql or HTTPS endpoint without query parameters.');
  const db=new URL(databaseUrl);
  if (!['libsql:','https:'].includes(db.protocol) || !db.hostname || !['','/'].includes(db.pathname) || db.search || db.hash ||
      db.username || db.password) throw Error('Invalid database URL');
  stage('Check PUBLIC_ORIGIN. Use the HTTPS origin without a path.');
  const site=new URL(env.PUBLIC_ORIGIN);
  if (site.protocol!=='https:' || site.href!==site.origin+'/') throw Error('Invalid HTTPS origin');
  stage('Set OWNER_USERNAME and OWNER_PASSWORD together or remove both.');
  const {OWNER_USERNAME:username,OWNER_PASSWORD:password}=env;
  if (!!username!==!!password) throw Error('Incomplete owner configuration');
  return {databaseUrl:'https://'+db.host+db.pathname,authToken,origin:site.origin,
    owner:username?{username,password}:undefined,production:true};
}

export function renderOptions(env,stage=()=>{}) {
  stage('Check Render PORT. Expected an integer from 1 to 65535.');
  const port=Number(env.PORT);
  if (!Number.isInteger(port) || port<1 || port>65535) throw Error('Invalid PORT');
  return {...options(env,stage),host:'0.0.0.0',port,render:true,stage};
}

// Never interpolate driver messages, stacks, codes or response bodies.
export function failureHint(error) {
  for (let i=0;i<6 && error;i++,error=error.cause) {
    if ([401,403].includes(error.status)) return ' Check database token, target database and permissions.';
    if (error.status===429) return ' Check database quota and throttling.';
    if (error.code==='SQLITE_READONLY') return ' Database requires write access.';
    if (['ENOTFOUND','EAI_AGAIN','ECONNREFUSED','ETIMEDOUT','UND_ERR_CONNECT_TIMEOUT'].includes(error.code))
      return ' Check database hostname and network reachability.';
  }
  return '';
}
