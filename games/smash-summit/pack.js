/* Makes the one-file version that runs without Wi-Fi:  node pack.js "Smash Summit.html" */
const fs = require('fs'), path = require('path'), D = __dirname, rd = f => fs.readFileSync(path.join(D, f)), b64 = (f, t) => `data:${t};base64,${rd(f).toString('base64')}`;
let h = fs.readFileSync(path.join(D, '..', 'smash-summit.html'), 'utf8');
const put = (a, b) => { if (!a.test(h)) throw Error('missing ' + a); h = h.replace(a, () => b); };
put(/<script src="\.\.\/profiles\.js"[^>]*><\/script>\n/, ''); put(/<link rel="stylesheet"[^>]*>/, '<style>' + rd('style.css').toString().replace('url(lilita.woff2)', `url(${b64('lilita.woff2', 'font/woff2')})`) + '</style>');
h = h.replace(/<script src="smash-summit\/([\w.]+)\?v=\d+"><\/script>/g, (m, f) => (f === 'sound.js' ? `<script>window.SS_SONGS=${JSON.stringify(Object.fromEntries(fs.readdirSync(path.join(D, 'songs')).filter(n => /\.mp3$/.test(n)).map(n => [n.slice(0, -4), rd('songs/' + n).toString('base64')])))}</script>\n` : f === 'game.js' ? `<script>window.SS_PIC=${JSON.stringify({ smash: b64('smash.jpg', 'image/jpeg'), race: b64('race.jpg', 'image/jpeg'), boss: b64('boss.jpg', 'image/jpeg') })}</script>\n` : '') + '<script>' + rd(f).toString().replace(/<\/script/g, '<\\/script') + '</script>');
fs.writeFileSync(process.argv[2] || 'Smash Summit.html', h); console.log(Math.round(h.length / 1024) + ' KB');
