'use strict'
// Export a clean commit, never the working directory with its local .env.
const fs=require('node:fs')
const path=require('node:path')
const {execFileSync}=require('node:child_process')
process.chdir(path.join(__dirname,'..'))
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:16*1024*1024}).trim()
if(git('status','--porcelain'))throw Error('Commit your changes before packaging.')
const entries=git('ls-tree','-r','--name-only','-z','HEAD').split('\0').filter(Boolean)
for(const file of entries){
 if(/(^|\/)(\.env(?:\..*)?|\.archive|node_modules|dist)(\/|$)|\.(key|pem|pfx|log|bundle|zip)$/i.test(file)&&file!=='.env.example')
  throw Error('Do not export '+file)
 const source=fs.readFileSync(file,'utf8')
 if(/^\s*AMAP_WEB_KEY\s*=\s*["']?[\w-]{12,}|[?&]key=[a-z\d_-]{16,}|-----BEGIN [A-Z ]*PRIVATE KEY-----/im.test(source))
  throw Error('Check possible credentials in '+file)
}
const branch=git('symbolic-ref','--short','HEAD')
const name='meetpoint-'+require('../package.json').version+'-'+git('rev-parse','--short','HEAD')
fs.mkdirSync('dist',{recursive:true})
const zip='dist/'+name+'.zip',bundle='dist/'+name+'.bundle'
git('archive','--format=zip','--prefix=meetpoint/','--output='+zip,'HEAD')
git('bundle','create',bundle,'refs/heads/'+branch,'HEAD')
git('bundle','verify',bundle)
console.log('Source ZIP:',zip)
console.log('Git history:',bundle)
console.log('Check the complete commit history for private material before distributing a bundle.')
