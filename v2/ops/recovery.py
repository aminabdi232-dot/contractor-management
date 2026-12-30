#!/usr/bin/env python3
"""Encrypted V2 recovery bundle. Database connections are read-only by design."""
import argparse
import base64
import hashlib
import http.client
import json
import os
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path
from urllib.parse import quote, urlsplit

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
LOCAL = {"localhost", "127.0.0.1", "::1"}
NEEDED = {"public.companies", "public.company_memberships", "public.projects",
          "public.contracts", "public.progress_bills", "auth.users", "auth.identities"}
BUCKETS = {"project-documents", "tender-documents", "contract-amendments"}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def private_path(path):
    resolved = Path(path).expanduser().resolve()
    require(not resolved.is_relative_to(REPO), "Choose a path outside the repository")
    return resolved


def private_file(path):
    file = private_path(path)
    require(file.is_file() and not file.stat().st_mode & 0o077 and file.stat().st_uid == os.geteuid(),
            "Use a private, owner-only credential file")
    return file


def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def run(args, output=None, env=None):
    # A row, SQL statement or object path in a diagnostic can be sensitive.
    result = subprocess.run(args, stdin=subprocess.DEVNULL, env=env, stderr=subprocess.PIPE,
                            stdout=output or subprocess.PIPE)
    require(result.returncode == 0, f"{args[0]} failed (exit {result.returncode}). Check tools, permissions and endpoint.")
    return result.stdout


def db_env():
    env = {k:v for k,v in os.environ.items() if not k.startswith('PG')}
    for k in ('PGHOST','PGPORT','PGUSER','PGDATABASE','PGPASSFILE'):
        env[k] = os.environ[k]
    env['PGPASSFILE'] = str(private_file(env['PGPASSFILE']))
    require(re.fullmatch(r'[a-zA-Z0-9.:_-]+', env['PGHOST']) and env['PGPORT'].isdigit() and
            re.fullmatch(r'[a-zA-Z0-9_-]+', env['PGDATABASE']), "Use a single explicit host and database")
    env['PGSSLMODE'] = 'disable' if env['PGHOST'] in LOCAL else 'verify-full'
    if os.getenv('PGSSLROOTCERT'):
        env['PGSSLROOTCERT'] = os.environ['PGSSLROOTCERT']
    env['PGCONNECT_TIMEOUT'] = '15'
    env['PGOPTIONS'] = '-c default_transaction_read_only=on -c timezone=UTC -c datestyle=ISO,MDY -c search_path=pg_catalog'
    return env


def sql(query, env):
    return run(['psql','-X','-qAtw','-v','ON_ERROR_STOP=1','-c',query], env=env)


def inventory(env):
    # Refuse a filtered result. SELECT permissions alone cannot prove RLS completeness.
    require(sql("SELECT rolsuper OR rolbypassrls FROM pg_roles WHERE rolname=current_user",env).strip()==b't',
            "A controlled backup account with full row visibility is required")
    state = json.loads(sql((HERE/'catalog.sql').read_text(),env))
    require(NEEDED.issubset(state['tables'] or []), "Missing V2 tables or Auth identities")
    require(BUCKETS.issubset({b[0] for b in state['buckets'] or []}), "Missing Storage buckets")
    state['rows'] = {}
    for table in state['tables']:
        # Identifiers come from PostgreSQL format('%I.%I'). Hash in SQL, never print row contents.
        query = ("SELECT count(*), encode(sha256(convert_to(coalesce(string_agg(h,'' order by h collate \"C\"),''),'UTF8')),'hex') "
                 "FROM (SELECT encode(sha256(convert_to(to_jsonb(t)::text,'UTF8')),'hex') h FROM "+table+" t) x")
        state['rows'][table] = sql(query,env).decode().strip()
    return state


def endpoint():
    url = urlsplit(os.environ['V2_STORAGE_URL'])
    require(url.hostname and not (url.username or url.password or url.query or url.fragment) and
            (url.scheme=='https' or (url.scheme=='http' and url.hostname in LOCAL)),
            "Storage requires HTTPS except on loopback")
    return url


def transfer(obj, dest, upload=False):
    url = endpoint()
    require(not upload or url.hostname in LOCAL, "File restore is limited to loopback")
    key = private_file(os.environ['V2_STORAGE_KEY_FILE']).read_text().strip()
    require(key and '\n' not in key and '\r' not in key, "Invalid Storage key")
    parts = [obj['bucket'], *obj['key'].split('/')]
    require(all(p not in ('','.','..') for p in parts), "Ambiguous Storage key")
    route = url.path.rstrip('/') + '/storage/v1/object/' + ('' if upload else 'authenticated/')
    route += '/'.join(quote(p,safe='') for p in parts)
    headers = {'apikey':key}
    if not key.startswith('sb_secret_'):
        headers['Authorization'] = 'Bearer '+key
    if upload and obj.get('owner'):
        # An admin upload can silently strip owner_id. Act as the restored owner in the lab.
        owner=obj['owner']
        require(re.fullmatch(r'[A-Fa-f0-9-]{36}',owner), "Unexpected owner ID")
        jwt=private_file(Path(os.environ['V2_LAB_TOKENS'])/(owner+'.jwt')).read_text().strip()
        require(jwt and '\n' not in jwt and '\r' not in jwt,"Invalid lab token")
        headers['Authorization']='Bearer '+jwt
        headers['apikey']=os.environ['V2_LAB_PUBLIC_KEY']
    cls = http.client.HTTPSConnection if url.scheme=='https' else http.client.HTTPConnection
    conn = cls(url.hostname, url.port, timeout=120)
    try:
        if upload:
            headers.update({'Content-Type':obj['type'] or 'application/octet-stream',
                            'Content-Length':str(dest.stat().st_size), 'x-upsert':'false'})
            if obj.get('custom') is not None:
                headers['x-metadata']=base64.b64encode(json.dumps(obj['custom']).encode()).decode()
            if obj.get('cache'):
                headers['Cache-Control']=obj['cache']
            with dest.open('rb') as f:
                conn.request('POST',route,body=f,headers=headers)
        else:
            conn.request('GET',route,headers=headers)
        res=conn.getresponse()
        require(res.status in ((200,201) if upload else (200,)), f"Storage request failed ({res.status})")
        if not upload:
            with dest.open('xb') as f:
                shutil.copyfileobj(res,f)
            require(obj['size'] is not None and dest.stat().st_size==obj['size'], "Object size mismatch")
    finally:
        conn.close()


def files(path):
    return {f.name:digest(f) for f in sorted(path.iterdir()) if f.name != 'manifest.json'}


def write_json(path, value):
    path.write_text(json.dumps(value,ensure_ascii=False,sort_keys=True,indent=2)+'\n',encoding='utf-8')


def certificate():
    cert = str(private_path(os.environ['V2_RECIPIENT_CERT']))
    der = run(['openssl','x509','-in',cert,'-outform','DER'])
    require(hashlib.sha256(der).hexdigest()==os.environ['V2_RECIPIENT_SHA256'].lower().replace(':',''),
            "Recipient certificate mismatch")
    return cert


def backup(args, tmp):
    require(args.writes_paused, "Pause all application writes, uploads and account changes before capture")
    archive = private_path(args.path)
    require(not archive.exists() and archive.suffix=='.cms', "Choose a new .cms file")
    recipient = certificate()
    revision=run(['git','-C',str(REPO),'rev-parse','HEAD']).decode().strip()
    require(not run(['git','-C',str(REPO),'status','--porcelain']).strip(), "Use a clean checkout for code provenance")
    env=db_env()
    # These are the only production endpoints ever used for read operations.
    endpoint()
    before = inventory(env)
    bundle = tmp/'parts'
    bundle.mkdir()
    with (bundle/'roles.sql').open('xb') as out:
        run(['pg_dumpall','--no-password','--roles-only','--no-role-passwords'],out,env)
    with (bundle/'database.dump').open('xb') as out:
        run(['pg_dump','--no-password','--format=custom','--serializable-deferrable'],out,env)
    run(['pg_restore','--list',str(bundle/'database.dump')])
    for i, obj in enumerate(before['objects']):
        transfer(obj,bundle/f'object-{i}')
    require(inventory(env)==before, "Data changed during capture. Resume only after a stable backup")
    write_json(bundle/'inventory.json',before)
    with (bundle/'code.tar').open('xb') as out:
        run(['git','-C',str(REPO),'archive',revision],out)
    write_json(bundle/'manifest.json',dict(version=1,revision=revision,files=files(bundle),
               database=env['PGHOST'],storage=endpoint().hostname,db_port=env['PGPORT'],storage_port=endpoint().port))
    with tarfile.open(tmp/'bundle.tar','w') as tar:
        for f in bundle.iterdir():
            tar.add(f,arcname=f.name,recursive=False)
    with tempfile.TemporaryDirectory(dir=archive.parent) as temp:
        target=Path(temp)/'sealed'
        run(['openssl','cms','-encrypt','-aes-256-gcm','-binary','-stream',
             '-in',str(tmp/'bundle.tar'),'-outform','DER','-out',str(target),
             '-recip',recipient,'-keyopt','rsa_padding_mode:oaep','-keyopt','rsa_oaep_md:sha256'])
        os.link(target,archive)  # Atomic, no overwrite even with two concurrent jobs.
    print("Encrypted backup created. Perform a separate restore drill.")


def open_archive(path,tmp):
    tar=tmp/'archive.tar'
    options=[]
    if os.getenv('V2_KEY_PASSPHRASE_FILE'):
        options=['-passin','file:'+str(private_file(os.environ['V2_KEY_PASSPHRASE_FILE']))]
    run(['openssl','cms','-decrypt','-binary','-inform','DER','-in',str(private_path(path)),
         '-recip',certificate(),'-inkey',str(private_file(os.environ['V2_RECIPIENT_KEY'])),
         '-out',str(tar),*options])
    bundle=tmp/'checked'
    bundle.mkdir()
    with tarfile.open(tar,mode='r:') as src:
        for m in src:
            require(m.isfile() and re.fullmatch(r'(manifest|inventory)\.json|database\.dump|roles\.sql|code\.tar|object-[0-9]+',m.name),
                    'Unexpected archive member')
            with (bundle/m.name).open('xb') as out:
                shutil.copyfileobj(src.extractfile(m),out)
    manifest=json.loads((bundle/'manifest.json').read_text())
    require(manifest['version']==1 and manifest['files']==files(bundle), 'Archive integrity failure')
    inv=json.loads((bundle/'inventory.json').read_text())
    require(set(manifest['files'])=={'database.dump','roles.sql','inventory.json','code.tar'} |
            {f'object-{i}' for i,_ in enumerate(inv['objects'])}, "Incomplete archive")
    run(['pg_restore','--list',str(bundle/'database.dump')])
    return bundle,manifest,inv


def restore_check(args,tmp):
    bundle, manifest, expected=open_archive(args.path,tmp)
    if args.cmd=='unpack':
        dest=private_path(args.directory)
        dest.mkdir(mode=0o700)
        for f in bundle.iterdir():
            shutil.copyfile(f,dest/f.name)
        require(files(dest)==manifest['files'], "Output integrity failure")
        print('Archive integrity verified. Decrypted files are confidential.')
        return
    env=db_env()
    require(env['PGHOST'] in LOCAL and endpoint().hostname in LOCAL and
            (manifest['database'] not in LOCAL or manifest['db_port']!=env['PGPORT']) and
            (manifest['storage'] not in LOCAL or manifest['storage_port']!=endpoint().port),
            'Use an isolated loopback restore target and a distinct remote source')
    actual=inventory(env)
    if args.cmd=='copy-files':
        require(args.empty_lab and not actual['objects'] and expected['buckets']==actual['buckets'],
                'Expected a separate empty lab with matching buckets')
        for i,obj in enumerate(expected['objects']):
            transfer(obj,bundle/f'object-{i}',upload=True)
        print('Files copied without upsert. Check ownership and metadata, then run compare.')
        return
    changed=[k for k in expected if expected[k]!=actual.get(k)]
    if 'rows' in changed:
        changed.extend(t for t,value in expected['rows'].items() if actual['rows'].get(t)!=value)
    require(not changed, 'Restore mismatch in '+', '.join(changed))
    for i,obj in enumerate(expected['objects']):
        saved=tmp/'compare'
        transfer(obj,saved)
        require(digest(saved)==manifest['files'][f'object-{i}'], "Storage content mismatch")
        saved.unlink()
    print("Inventories and file bytes match. Check authentication and company isolation before cutover.")


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    modes=parser.add_subparsers(dest='cmd',required=True)
    for name in ('backup','unpack','copy-files','compare'):
        cmd=modes.add_parser(name)
        cmd.add_argument('path')
        if name=='backup':
            cmd.add_argument('--writes-paused',action='store_true')
        if name=='unpack':
            cmd.add_argument('directory')
        if name=='copy-files':
            cmd.add_argument('--empty-lab',action='store_true')
    args=parser.parse_args()
    os.umask(0o077)
    scratch=private_path(os.environ['V2_PRIVATE_TMP'])
    require(scratch.is_dir() and not scratch.stat().st_mode & 0o077 and scratch.stat().st_uid==os.geteuid(), "Use a private temporary directory")
    with tempfile.TemporaryDirectory(dir=scratch) as root:
        (backup if args.cmd=='backup' else restore_check)(args,Path(root))


if __name__=='__main__':
    try:
        main()
    except (ValueError, KeyError) as err:
        sys.exit(f"Stopped: {err}")
    except (OSError,tarfile.TarError,http.client.HTTPException) as err:
        sys.exit("Stopped: "+type(err).__name__+" (check tools, trusted endpoint and private paths)")
