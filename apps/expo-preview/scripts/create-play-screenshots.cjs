const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'assets', 'marketing', 'phone-screenshots');
fs.mkdirSync(out, { recursive: true });
const logo = fs.readFileSync(path.join(root, 'assets', 'play-store-icon-512.png')).toString('base64');
const C = { bg: '#161514', card: '#1F1D1C', soft: '#2A2725', border: '#3A3532', red: '#E83929', gold: '#F2A900', white: '#FAF9F6', dim: '#B3ABA2', muted: '#8F8983' };
const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const rect = (x,y,w,h,fill,rx=0,stroke='',sw=1) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}/>`;
const txt = (x,y,value,size=16,color=C.white,weight=600,extra='') => `<text x="${x}" y="${y}" fill="${color}" font-family="Arial, 'Yu Gothic', sans-serif" font-size="${size}" font-weight="${weight}" ${extra}>${esc(value)}</text>`;
const circ = (x,y,r,fill,stroke='',sw=1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}/>`;
const top = () => [rect(0,0,390,850,C.bg),txt(23,28,'9:41',14,C.white,700),rect(327,16,17,10,'none',2,C.white,2),rect(349,17,15,9,'none',2,C.white,2),rect(367,17,3,9,C.white,1)].join('');
const nav = active => {
  const labels = ['Bosh','Lug‘at','', 'O‘yinlar','Lug‘atlarim'];
  const icons = ['▦','▤','+','◇','▥'];
  let s = rect(0,776,390,74,C.card)+rect(0,776,390,1,C.border);
  labels.forEach((label,i)=>{
    const x=40+i*78, color=i===active?C.red:C.dim;
    if(i===2){s+=circ(x,801,22,C.red)+txt(x,810,'+',28,'#fff',400,'text-anchor="middle"');return;}
    s+=txt(x,808,icons[i],22,color,700,'text-anchor="middle"')+txt(x,833,label,10,color,700,'text-anchor="middle"');
  });
  return s;
};
const heading = (title,sub) => txt(20,78,title,28,C.white,900)+txt(20,101,sub,12,C.muted,500);
const pill=(x,y,w,label,active=false)=>rect(x,y,w,33,active?C.red:C.card,10,active?'':C.border)+txt(x+w/2,y+21,label,12,active?'#fff':C.dim,800,'text-anchor="middle"');

function home(){
 let s=top()+txt(20,65,'✦  YAPON TILI SARI OLG‘A',12,C.red,900)+circ(350,58,20,C.soft)+txt(350,65,'E',20,C.white,900,'text-anchor="middle"');
 s+=txt(20,122,'Konnichiwa,',35,C.white,900)+txt(20,162,'EduJP!',37,C.white,900);
 s+=rect(20,190,350,177,'#31211E',24,'#713A31')+txt(42,224,'BUGUNGI VAZIFA',11,C.gold,900)+txt(42,272,'Takrorlash vaqti',25,C.white,900)+txt(42,298,'12 ta so‘z · 5 ta yangi so‘z',13,C.dim,500)+rect(42,315,290,38,C.red,11)+txt(187,340,'Takrorlashni boshlash  →',13,'#fff',800,'text-anchor="middle"');
 s+=txt(20,410,'Tezkor kirish',19,C.white,900)+txt(344,410,'Barchasi →',11,C.red,800,'text-anchor="end"');
 const items=[['▤','Lug‘at','So‘z qidiring'],['◇','O‘yinlar','Mashq qiling'],['◉','JLPT','Sinov testlari'],['▥','Lug‘atlarim','Saqlanganlar']];
 items.forEach(([ic,title,sub],i)=>{let x=20+(i%2)*180,y=430+Math.floor(i/2)*114;s+=rect(x,y,170,104,C.card,17,C.border)+txt(x+16,y+38,ic,25,C.red,700)+txt(x+16,y+65,title,15,C.white,800)+txt(x+16,y+85,sub,11,C.dim,500);});
 s+=txt(20,690,'Har kuni bir qadam',19,C.white,900)+rect(20,709,350,53,C.card,15,C.border)+txt(38,741,'Yangi so‘zlar sizni kutmoqda',13,C.dim,600);
 return s+nav(0);
}

function dictionary(){
 let s=top()+heading('Lug‘at','Yaponcha va o‘zbekcha so‘zlar');
 s+=rect(20,123,350,49,C.card,14,C.border)+txt(39,154,'⌕',25,C.red,700)+txt(72,153,'So‘z yoki ma’no qidiring',15,C.muted,500);
 s+=pill(20,187,83,'So‘zlar',true)+pill(110,187,86,'Mavzular')+pill(203,187,76,'Kitoblar')+pill(286,187,84,'Mualliflar');
 s+=txt(20,260,'So‘zlar',17,C.white,900);
 const words=[['こんにちは','konnichiwa','Salom'],['ありがとう','arigatou','Rahmat'],['学校','gakkou','Maktab'],['先生','sensei','O‘qituvchi'],['友達','tomodachi','Do‘st']];
 words.forEach(([jp,reading,meaning],i)=>{let y=279+i*95;s+=rect(20,y,350,84,C.card,13,C.border)+txt(36,y+32,jp,22,C.white,800)+txt(36,y+51,reading,11,C.red,700)+txt(36,y+70,meaning,12,C.dim,600)+txt(341,y+47,i<2?'◆':'◇',21,C.red,700,'text-anchor="end"');});
 return s+nav(1);
}

function games(){
 let s=top()+heading('O‘yinlar','O‘yin tanlang va darhol boshlang.');
 s+=txt(20,143,'Tavsiya etiladi',17,C.white,900);
 s+=rect(20,160,350,101,'url(#gameBlue)',18)+rect(35,180,57,57,'#ffffff33',14)+txt(63,218,'▣',27,'#fff',700,'text-anchor="middle"')+txt(109,199,'Flashcard',17,'#fff',900)+txt(109,220,'Chapga yoki o‘ngga suring',12,'#ffffffdd',500)+txt(344,218,'›',29,'#fff',500,'text-anchor="end"');
 s+=txt(20,302,'Barcha mashqlar',17,C.white,900);
 const data=[['Aralash mashq','Test, juftlik va yozish','url(#gamePurple)','✣'],['Variantli test','To‘g‘ri javobni tanlang','url(#gameGreen)','☷'],['Mos juftliklar','So‘z va ma’noni ulang','url(#gameGray)','∞'],['Yozish amaliyoti','So‘zni eslab yozing','url(#gameRed)','✎'],['Blok jumboq','Bloklarni sudrab joylang','url(#gameOrange)','▦']];
 data.forEach(([title,sub,fill,ic],i)=>{const y=318+i*89;s+=rect(20,y,350,80,fill,17)+rect(33,y+15,49,49,'#ffffff2b',12)+txt(58,y+46,ic,23,'#fff',800,'text-anchor="middle"')+txt(96,y+35,title,16,'#fff',900)+txt(96,y+54,sub,11,'#ffffffdf',500)+txt(349,y+48,'›',27,'#fff',500,'text-anchor="end"');});
 return s+nav(3);
}

function jlpt(){
 let s=top()+txt(20,75,'‹   JLPT',18,C.white,800)+txt(20,130,'JLPT sinovlari',29,C.white,900)+txt(20,153,'Rasmiy imtihon uslubida tayyorlaning',12,C.dim,500);
 ['N5','N4','N3','N2','N1'].forEach((v,i)=>s+=pill(20+i*71,177,65,v,i===0));
 s+=txt(20,252,'To‘liq imtihonlar',18,C.white,900);
 s+=rect(20,272,350,105,C.card,18,C.border)+rect(35,292,52,52,'#3C2421',13)+txt(61,325,'◉',25,C.red,700,'text-anchor="middle"')+txt(100,307,'N5 to‘liq sinov',16,C.white,800)+txt(100,329,'Savollar · 90 daqiqa',12,C.dim,500)+txt(100,352,'Natijangizni kuzating',11,C.red,700);
 s+=txt(20,422,'Bo‘lim testlari',18,C.white,900);
 const tests=[['So‘z va ierogliflar','20 savol · 25 daqiqa'],['Grammatika','25 savol · 30 daqiqa'],['O‘qish','18 savol · 30 daqiqa'],['Tinglash','20 savol · 25 daqiqa']];
 tests.forEach(([title,sub],i)=>{const y=441+i*88;s+=rect(20,y,350,78,C.card,16,C.border)+rect(34,y+16,45,45,'#3C2421',12)+txt(56,y+45,'◉',19,C.red,700,'text-anchor="middle"')+txt(93,y+31,title,15,C.white,800)+txt(93,y+53,sub,11,C.dim,500)+txt(349,y+46,'›',22,C.dim,500,'text-anchor="end"');});
 return s;
}

function blocks(){
 let s=top()+txt(19,73,'‹   Blok jumboq',18,C.white,800);
 s+=txt(20,118,'BLOCK PUZZLE',11,C.muted,800,'letter-spacing="2"')+txt(20,147,'Joyla. Tozala. Yut!',21,C.white,900)+rect(325,111,45,43,C.soft,13,C.border)+txt(348,139,'♫',22,C.white,700,'text-anchor="middle"');
 s+=rect(20,170,350,76,C.card,17,C.border)+txt(39,193,'BALL',10,C.dim,900)+txt(39,226,'1 240',28,C.gold,900)+txt(193,193,'QATOR',10,C.dim,900)+txt(201,225,'3',22,C.white,900)+txt(283,193,'KOMBO',10,C.dim,900)+txt(289,225,'2×',22,C.red,900);
 s+=rect(20,261,350,350,'#42342B',20)+rect(29,270,332,332,C.bg,13);
 const grid=[
  [-1,-1,-1,0,0,-1,-1,-1],
  [-1,1,-1,0,0,3,-1,-1],
  [-1,1,1,-1,-1,3,-1,-1],
  [2,2,-1,-1,4,4,4,-1],
  [-1,2,-1,5,-1,-1,4,-1],
  [-1,-1,-1,5,-1,0,0,-1],
  [1,1,-1,5,-1,-1,0,-1],
  [1,-1,-1,-1,-1,-1,0,-1]
 ];
 const colors=['#E83929','#F2A900','#B82216','#E86B58','#D49643','#BA7A62'];
 grid.forEach((row,r)=>row.forEach((v,c)=>{const x=33+c*40.4,y=274+r*40.4;s+=rect(x,y,36,36,v<0?C.soft:colors[v],5,v<0?C.border:'#ffffff50',1);if(v>=0)s+=rect(x+5,y+5,25,3,'#ffffff38',2);}));
 s+=txt(22,646,'BLOKLARNI SUDRANG',11,C.dim,900,'letter-spacing="1"')+txt(349,646,'8 ta joylandi',11,C.muted,500,'text-anchor="end"');
 for(let i=0;i<3;i++){let x=20+i*120;s+=rect(x,660,110,83,C.card,15,C.border);let p=i===0?[[0,0],[1,0],[1,1],[2,1]]:i===1?[[0,0],[0,1],[0,2]]:[[0,0],[1,0],[0,1],[1,1]];p.forEach(([a,b])=>s+=rect(x+32+a*16,670+b*16,13,13,colors[[1,3,0][i]],3));}
 s+=txt(22,765,'Blokni taxtaga sudrab joylang.',12,C.dim,500);
 return s;
}

const defs=`<defs>
<linearGradient id="poster" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="VAR_A"/><stop offset="1" stop-color="VAR_B"/></linearGradient>
<linearGradient id="gameBlue" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#0EA5E9"/><stop offset="1" stop-color="#4338CA"/></linearGradient>
<linearGradient id="gamePurple" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#6366F1"/><stop offset="1" stop-color="#6D28D9"/></linearGradient>
<linearGradient id="gameGreen" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#10B981"/><stop offset="1" stop-color="#065F46"/></linearGradient>
<linearGradient id="gameGray" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#78716C"/><stop offset="1" stop-color="#292524"/></linearGradient>
<linearGradient id="gameRed" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#EF4444"/><stop offset="1" stop-color="#7F1D1D"/></linearGradient>
<linearGradient id="gameOrange" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#E83929"/><stop offset="1" stop-color="#7F1D1D"/></linearGradient>
<filter id="shadow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="36"/></filter>
<clipPath id="display"><rect x="0" y="0" width="390" height="850" rx="23"/></clipPath>
</defs>`;

const posters=[
 {file:'01-bosh-sahifa.png',screen:home},
 {file:'02-lugat.png',screen:dictionary},
 {file:'03-oyinlar.png',screen:games},
 {file:'04-jlpt.png',screen:jlpt},
 {file:'05-blok-oyini.png',screen:blocks},
];

function lightScreen(screen){
 const replacements={
  '#161514':'#FAF7F2','#1F1D1C':'#FFFFFF','#2A2725':'#F2EBE3','#3A3532':'#E4D9CE',
  '#FAF9F6':'#29221D','#B3ABA2':'#655B51','#8F8983':'#796E63','#3C2421':'#FCEAE6',
  '#42342B':'#DFC7AA','#31211E':'#FCEAE6','#713A31':'#EDC9C0',
 };
 for(const [from,to] of Object.entries(replacements)) screen=screen.replaceAll(from,to);
 // The home review card uses white text on the dark theme, but dark text on the pale card.
 screen=screen.replaceAll('BUGUNGI VAZIFA</text>','BUGUNGI VAZIFA</text>');
 return screen;
}

function phone(screen,x,y,scale,angle=0){
 return `<g transform="translate(${x} ${y}) scale(${scale}) rotate(${angle} 215 455)">
   ${rect(9,17,430,910,'#51454a52',67)}
   ${rect(0,0,430,910,'#141414',65,'#303030',3)}
   ${rect(15,15,400,880,'#f8f5f0',48)}
   <g transform="translate(20 20) scale(1.025)" clip-path="url(#display)">${lightScreen(screen)}</g>
   ${rect(149,13,132,25,'#141414',0)}
   ${rect(2,265,3,65,'#535353',1)}
   ${rect(425,325,4,89,'#535353',1)}
 </g>`;
}

function posterSvg(i,screen){
 const d=defs+`<linearGradient id="fade" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#ffffff" stop-opacity="1"/></linearGradient><clipPath id="panelClip"><rect x="28" y="28" width="1024" height="1864" rx="68"/></clipPath>`;
 let body=rect(0,0,1080,1920,'#EBA9AE')+rect(28,28,1024,1864,'#FFFFFF',68);
 const smallLogo=`<image href="data:image/png;base64,${logo}" x="91" y="1758" width="57" height="57"/>${txt(164,1797,'EduJP',30,'#29221D',900)}`;
 const fadeToWhite=(start,end)=>rect(29,start,1022,end-start,'url(#fade)')+rect(29,end,1022,1880-end,'#FFFFFF');
 if(i===0){
  body+=txt(88,201,'Yapon tilini',73,'#161616',900)+txt(88,287,'har kuni',73,'#A9A9A9',900)+txt(88,373,'o‘rganing',73,'#161616',900);
  body+=phone(screen,167,444,1.73);
  body+=fadeToWhite(1290,1600)+txt(89,1715,'Kunlik mashqlar bilan davom eting',39,'#161616',800)+smallLogo;
 }else if(i===1){
  body+=phone(screen,158,132,1.68,-7);
  body+=fadeToWhite(1180,1480);
  body+=`<g transform="rotate(8 780 1260)">${rect(609,1177,372,186,'#ded7d4',28)}${rect(601,1169,372,186,'#fff',28,'#eee4de',2)}${txt(634,1224,'ありがとう',35,'#29221D',900)}${txt(634,1267,'arigatou',22,'#E83929',700)}${txt(634,1315,'Rahmat',27,'#655B51',700)}${txt(919,1245,'◆',35,'#E83929',700,'text-anchor="end"')}</g>`;
  body+=txt(90,1573,'So‘zlarni toping,',70,'#161616',900)+txt(90,1657,'saqlang va',70,'#A9A9A9',900)+txt(90,1741,'yodlang',70,'#161616',900);
  body+=`<image href="data:image/png;base64,${logo}" x="922" y="1760" width="59" height="59"/>`;
 }else if(i===2){
  body+=phone(screen,178,135,1.68);
  body+=fadeToWhite(1220,1500);
  body+=`<g transform="rotate(7 813 1140)">${rect(696,1062,275,145,'#d9d1d1',24)}${rect(687,1054,275,145,'#fff',24,'#eee4de',2)}${circ(747,1122,36,'#FCEAE6')}${txt(747,1134,'✓',38,'#E83929',900,'text-anchor="middle"')}${txt(805,1114,'Mashq',27,'#29221D',900)}${txt(805,1152,'Har kuni',21,'#A3A3A3',700)}</g>`;
  body+=txt(90,1592,'O‘yin bilan',74,'#A9A9A9',900)+txt(90,1682,'mustahkamlang',74,'#161616',900)+smallLogo;
 }else if(i===3){
  body+=txt(88,207,'JLPT N5–N1',75,'#161616',900)+txt(88,294,'sinovlari',75,'#A9A9A9',900)+txt(88,381,'bir joyda',75,'#161616',900);
  body+=phone(screen,170,468,1.7);
  body+=fadeToWhite(1430,1700)+smallLogo;
  body+=`<g transform="rotate(8 859 1195)">${circ(869,1199,91,'#fff','#E8DEDA',3)}${circ(869,1199,69,'#FCEAE6')}${txt(869,1223,'N5',61,'#E83929',900,'text-anchor="middle"')}</g>`;
 }else{
  body+=txt(88,207,'Blok jumboq',75,'#161616',900)+txt(88,294,'o‘ynab',75,'#A9A9A9',900)+txt(88,381,'so‘z yodlang',75,'#161616',900);
  body+=phone(screen,170,468,1.7);
  body+=fadeToWhite(1370,1710);
  body+=`<g transform="rotate(-7 555 1565)">${rect(120,1490,840,172,'#ddd6d4',31)}${rect(112,1482,840,172,'#fff',31,'#eee5e3',2)}${rect(148,1517,115,104,'#FCEAE6',24)}${txt(206,1588,'▦',63,'#E83929',800,'text-anchor="middle"')}${txt(293,1550,'Joyla. Tozala. Yut!',47,'#161616',900)}${txt(293,1610,'Bloklar bilan so‘z mashqi',31,'#A3A3A3',700)}</g>`;
  body+=smallLogo;
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">${d}${rect(0,0,1080,1920,'#EBA9AE')}<g clip-path="url(#panelClip)">${body}</g></svg>`;
}

async function main(){
 for(let i=0;i<posters.length;i++){
  const p=posters[i];
  const svg=posterSvg(i,p.screen());
  const target=path.join(out,p.file);
  await sharp(Buffer.from(svg)).png({compressionLevel:9}).toFile(target);
  const m=await sharp(target).metadata();
  console.log(`${p.file} ${m.width}x${m.height} ${fs.statSync(target).size} bytes`);
 }
 const thumbs=await Promise.all(posters.map(async (p,i)=>({
  input:await sharp(path.join(out,p.file)).resize(270,480).png().toBuffer(),left:i*270,top:0
 })));
 await sharp({create:{width:1350,height:480,channels:3,background:'#ffffff'}})
  .composite(thumbs).jpeg({quality:88}).toFile(path.join(out,'preview-all-five.jpg'));
}
main().catch(err=>{console.error(err);process.exitCode=1});
