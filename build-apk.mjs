import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import AdmZip from 'adm-zip';

const root = process.cwd();
process.env.VITE_SHELL = 'android';
const android = path.join(root, 'hnstv-web/android-app');
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || path.join(os.homedir(), 'Android/Sdk');
const bt = path.join(sdk, 'build-tools/34.0.0');
const jar = path.join(sdk, 'platforms/android-34/android.jar');
const java = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin') : '';
const run = (cmd, args, cwd = android) => { const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' && cmd.endsWith('.bat') }); if (r.status !== 0) throw new Error(`${cmd} failed (${r.status})`); };
const tool = (name) => path.join(bt, name + (process.platform === 'win32' ? '.bat' : ''));
const jtool = (name) => java ? path.join(java, name) : name;
if (!fs.existsSync(jar)) throw new Error(`Android SDK 34 not found. Set ANDROID_HOME. Expected ${jar}`);

const apkDir = path.join(root, 'hnstv-web/static/app');
fs.mkdirSync(apkDir, { recursive: true });
const apkFile = path.join(apkDir, 'HNS-TV.apk');
const backup = `${apkFile}.backup`;
if (fs.existsSync(apkFile)) fs.renameSync(apkFile, backup);
try {
  run('npx', ['vite', 'build', '--outDir', 'hnstv-web/android-app/assets/web', '--emptyOutDir'], root);
} finally {
  if (fs.existsSync(backup)) fs.renameSync(backup, apkFile);
}
for (const name of fs.readdirSync(path.join(android, 'assets/web'))) if (name !== 'index.html') fs.rmSync(path.join(android, 'assets/web', name), { recursive: true, force: true });
const build = path.join(android, 'build'); fs.rmSync(build, { recursive: true, force: true }); fs.mkdirSync(path.join(build, 'classes'), { recursive: true }); fs.mkdirSync(path.join(build, 'dex'), { recursive: true });
run(tool('aapt2'), ['compile', '--dir', 'res', '-o', 'build/res.zip']);
run(tool('aapt2'), ['link', '-o', 'build/base.apk', '-I', jar, '--manifest', 'AndroidManifest.xml', '-A', 'assets', 'build/res.zip', '--min-sdk-version', '21', '--target-sdk-version', '34', '--version-code', '4', '--version-name', '1.3']);
const javaFiles = fs.readdirSync(path.join(android, 'src/com/hnstv/app')).filter(f=>f.endsWith('.java')).map(f=>`src/com/hnstv/app/${f}`);
run(jtool('javac'), ['-source','8','-target','8','-bootclasspath',jar,'-encoding','UTF-8','-Xlint:-options','-d','build/classes',...javaFiles]);
const classes = fs.readdirSync(path.join(build, 'classes/com/hnstv/app')).filter(f=>f.endsWith('.class')).map(f=>`build/classes/com/hnstv/app/${f}`);
run(tool('d8'), ['--release','--min-api','21','--lib',jar,'--output','build/dex',...classes]);
const zip = new AdmZip(path.join(build,'base.apk')); zip.addLocalFile(path.join(build,'dex/classes.dex'), '', 'classes.dex'); zip.writeZip(path.join(build,'base.apk'));
run(tool('zipalign'), ['-p','-f','4','build/base.apk','build/aligned.apk']);
const key = path.join(android,'hnstv.keystore');
if (!fs.existsSync(key) && fs.existsSync(`${key}.b64`)) fs.writeFileSync(key, Buffer.from(fs.readFileSync(`${key}.b64`,'utf8'),'base64'));
if (!fs.existsSync(key)) run(jtool('keytool'), ['-genkeypair','-keystore','hnstv.keystore','-alias','hnstv','-keyalg','RSA','-keysize','2048','-validity','10000','-storepass','hnstv123','-keypass','hnstv123','-dname','CN=HNS TV, O=HNS TV, C=PK']);
run(tool('apksigner'), ['sign','--v4-signing-enabled','false','--ks','hnstv.keystore','--ks-key-alias','hnstv','--ks-pass','pass:hnstv123','--key-pass','pass:hnstv123','--out','HNS-TV.apk','build/aligned.apk']);
run(tool('apksigner'), ['verify','HNS-TV.apk']);
fs.copyFileSync(path.join(android,'HNS-TV.apk'), apkFile);
console.log(`HNS TV APK built: ${apkFile}`);
