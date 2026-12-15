import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const input = path.join(root, 'dist/index.html');
if (!fs.existsSync(input)) throw new Error('Run npm run build first.');
const out = path.join(root, 'web-export');
fs.mkdirSync(out, { recursive: true });
let html = fs.readFileSync(input, 'utf8');

// Extract the real build tags by position, not a global regex: Source Code
// strings inside the bundle also contain HTML snippets and could match it.
const scriptStart = html.indexOf('<script type="module" crossorigin>');
const scriptEnd = html.lastIndexOf('</script>');
if (scriptStart < 0 || scriptEnd < scriptStart) throw new Error('Vite module script not found.');
const scriptOpenEnd = html.indexOf('>', scriptStart) + 1;
const script = html.slice(scriptOpenEnd, scriptEnd);
html = html.slice(0, scriptStart) + html.slice(scriptEnd + '</script>'.length);

const styleStart = html.indexOf('<style');
const styleEnd = html.indexOf('</style>', styleStart);
let style = '';
if (styleStart >= 0 && styleEnd > styleStart) {
  const styleOpenEnd = html.indexOf('>', styleStart) + 1;
  style = html.slice(styleOpenEnd, styleEnd);
  html = html.slice(0, styleStart) + html.slice(styleEnd + '</style>'.length);
}
html = html.replace('</head>', '<link rel="stylesheet" href="./style.css"></head>');
html = html.replace('</body>', '<script type="module" src="./app.js"></script></body>');
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.writeFileSync(path.join(out, 'style.css'), style);
fs.writeFileSync(path.join(out, 'app.js'), script);
for (const name of ['icons', 'manifest.webmanifest', 'sw.js', 'api']) {
  const src = path.join(root, 'public', name); const dest = path.join(out, name);
  if (fs.existsSync(src)) fs.cpSync(src, dest, { recursive: true });
}
fs.writeFileSync(path.join(out, 'README.txt'), 'HNS TV — HTML / CSS / JavaScript export\n\nOpen index.html or serve this folder with any static host.\nThe full Node.js server (accounts, admin and paid receipts) is in ../server/.\nRun npm start from the project root for the full application.\n');
console.log(`Exported HTML/CSS/JavaScript to ${out}`);
