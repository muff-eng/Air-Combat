// Build: concatenates src/*.js into a single self-contained HTML (dist/SteelSkies.html)
// and a dev index.html that loads the sources individually.
const fs = require('fs'), path = require('path');
const root = __dirname;
const files = fs.readdirSync(path.join(root, 'src')).filter((f) => f.endsWith('.js')).sort();
const tpl = fs.readFileSync(path.join(root, 'template.html'), 'utf8');
const three = fs.readFileSync(path.join(root, 'vendor/three.min.js'), 'utf8');
const game = files.map((f) => `// ==== ${f} ====\n` + fs.readFileSync(path.join(root, 'src', f), 'utf8')).join('\n');
const single = tpl.replace('<!--SCRIPTS-->', () => `<script>${three}</script>\n<script>\n(function(){\n${game}\n})();\n</script>`);
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/SteelSkies.html'), single);
const dev = tpl.replace('<!--SCRIPTS-->', () => `<script src="vendor/three.min.js"></script>\n` + files.map((f) => `<script src="src/${f}"></script>`).join('\n'));
fs.writeFileSync(path.join(root, 'index.html'), dev);
console.log('Built dist/SteelSkies.html (' + (single.length / 1024 / 1024).toFixed(2) + ' MB) from ' + files.length + ' modules');
