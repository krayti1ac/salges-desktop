const fs = require('fs');
const filePath = 'E:\\SALGES\\SALGES_Desktop\\app\\admin\\clients\\page.tsx';
let content = fs.readFileSync(filePath, 'utf8');

content = content.replace(" colis: 18 caisses (Danone UHT + Yaourt) \, \packaging: 18 صناديق (Danone UHT + Yaourt) \);
content = content.replace(\colis: 24 caisses (Raibi + Moufid) \, \packaging: 24 صناديق (Raibi + Moufid) \);
content = content.replace(\colis: 12 caisses (Lait pasteurisé) \, \packaging: 12 صناديق (Lait pasteurisé) \);
content = content.replace('<th className=\p-2\>Colisage / Détail</th>', '<th className=\p-2\>التغليف / Colisage</th>');
content = content.replace('<td className=\p-2 font-sans text-slate-600\>{liv.colis}</td>', '<td className=\p-2 font-sans text-slate-600\>{liv.packaging}</td>');

fs.writeFileSync(filePath, content, 'utf8');
console.log('Done');
