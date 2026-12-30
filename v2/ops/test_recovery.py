"""Offline drills using a disposable recipient, mocked PostgreSQL and in-memory file data."""
import copy
import hashlib
import os
from pathlib import Path
import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import patch

import recovery as r


class Recovery(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory(dir=os.environ.get('TEST_TMPDIR'))
        self.addCleanup(work.cleanup)
        self.root=Path(work.name).resolve()
        self.target=self.root/'safe.cms'
        self.obj={'key':'اسناد/برگه ١.pdf','bucket':'project-documents','size':7}
        self.inv={'objects':[self.obj],'tables':['public.projects'],'rows':{'public.projects':'1|abc'},'buckets':[]}
        self.stored=b'payload'
        self.env={'PGHOST':'source.invalid','PGPORT':'5432'}
        self.fileops=[]
        self.real=r.run
        self.real(['openssl','req','-x509','-newkey','rsa:3072','-nodes','-days','1',
                   '-subj','/CN=V2 offline test/','-keyout',str(self.root/'key'),'-out',str(self.root/'cert')])
        fingerprint=hashlib.sha256(self.real(['openssl','x509','-in',str(self.root/'cert'),'-outform','DER'])).hexdigest()
        self.enterContext(patch.dict(os.environ, {'V2_RECIPIENT_CERT':str(self.root/'cert'),
            'V2_RECIPIENT_KEY':str(self.root/'key'),'V2_RECIPIENT_SHA256':fingerprint,
            'V2_KEY_PASSPHRASE_FILE':'','V2_STORAGE_URL':'https://source.invalid'}))
        self.enterContext(patch.object(r,'REPO',self.root/'checkout'))
        self.enterContext(patch.object(r,'run',self.command))
        self.enterContext(patch.object(r,'transfer',self.object_transfer))
        self.enterContext(patch.object(r,'db_env',lambda:self.env))
        self.enterContext(patch.object(r,'inventory',lambda env:copy.deepcopy(self.inv)))

    def command(self,args,output=None,env=None):
        if args[0]=='openssl':
            return self.real(args,output,env)
        if args[0] in ('pg_dump','pg_dumpall') or 'archive' in args:
            output.write(b'offline fixture')
        elif args[0]=='pg_restore':
            self.assertIn('--list',args)
        elif 'rev-parse' in args:
            return b'0123'
        elif 'status' in args:
            return b''
        else:
            self.fail(str(args[0]))

    def object_transfer(self,obj,dest,upload=False):
        self.fileops.append(upload)
        if upload:
            self.assertEqual(dest.read_bytes(),b'payload')
        else:
            dest.write_bytes(self.stored)

    def perform(self,cmd,**options):
        with tempfile.TemporaryDirectory(dir=self.root) as d:
            args=SimpleNamespace(cmd=cmd,path=self.target,**options)
            if cmd=='backup':
                return r.backup(args,Path(d))
            return r.restore_check(args,Path(d))

    def test_roundtrip(self):
        with self.assertRaisesRegex(ValueError,'Pause'):
            self.perform('backup',writes_paused=False)
        self.perform('backup',writes_paused=True)
        self.assertNotIn(b'offline fixture',self.target.read_bytes())
        with self.assertRaisesRegex(ValueError,'new .cms'):
            self.perform('backup',writes_paused=True)
        self.perform('unpack',directory=self.root/'restore')
        self.assertEqual((self.root/'restore'/'object-0').read_bytes(),b'payload')
        with self.assertRaisesRegex(ValueError,'loopback'):
            self.perform('copy-files',empty_lab=True)
        self.env['PGHOST']='127.0.0.1'
        os.environ['V2_STORAGE_URL']='http://127.0.0.1:8000'
        with self.assertRaisesRegex(ValueError,'empty lab'):
            self.perform('copy-files',empty_lab=True)
        self.inv['objects']=[]
        self.perform('copy-files',empty_lab=True)
        self.assertEqual(self.fileops,[False,True])
        self.inv['objects']=[self.obj]
        self.perform('compare')
        self.inv['rows']['public.projects']='1|xyz'
        with self.assertRaisesRegex(ValueError,'public.projects'):
            self.perform('compare')
        self.inv['rows']['public.projects']='1|abc'
        self.stored=b'changed'
        with self.assertRaisesRegex(ValueError,'mismatch'):
            self.perform('compare')
        content=bytearray(self.target.read_bytes())
        content[len(content)//2]^=1
        self.target.write_bytes(content)
        with self.assertRaisesRegex(ValueError,'openssl failed'):
            self.perform('unpack',directory=self.root/'bad')
        self.assertFalse((self.root/'bad').exists())

    def test_reject_unsafe_paths_and_endpoints(self):
        with self.assertRaisesRegex(ValueError,'repository'):
            r.private_path(r.REPO/'private')
        for address in ['http://example.invalid','https://user@example.invalid','https://example.invalid/?p=a']:
            os.environ['V2_STORAGE_URL']=address
            with self.assertRaises(ValueError):
                r.endpoint()
        os.environ['V2_RECIPIENT_SHA256']='0'*64
        with self.assertRaisesRegex(ValueError,'certificate'):
            self.perform('backup',writes_paused=True)


if __name__=='__main__':
    unittest.main()
