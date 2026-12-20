'use strict';
const $=s=>document.querySelector(s), by=id=>document.getElementById(id), S=DATA.stocks, role=C.role,
news=role==='journalist',quant=role==='quant',broker=role==='securities',personal=role==='investor',
keys=Object.keys(S), all=keys.slice(5), index=keys.slice(0,4),byd='sz002594',bm='sh000300',
dates=news?DATA.months.map(m=>m.month):DATA.dates, end=dates.length-1, $name=k=>S[k].name,
cl=(k,a,b)=>S[k].rows.slice(a,b+1).map(r=>r[1]), sum=a=>a.reduce((x,y)=>x+y,0),avg=a=>sum(a)/a.length,
last=a=>a[a.length-1],change=a=>(last(a)/a[0]-1)*100, norm=a=>a.map(v=>v/a[0]*100),
rets=a=>a.slice(1).map((v,i)=>100*(v/a[i]-1)),sd=a=>Math.sqrt(sum(a.map(v=>(v-avg(a))**2))/(a.length-1)),
dd=a=>{let peak=0;return a.map(v=>100*(v/(peak=Math.max(peak,v))-1))},
corr=(a,b)=>{let ma=avg(a),mb=avg(b);return sum(a.map((v,i)=>(v-ma)*(b[i]-mb)))/((a.length-1)*sd(a)*sd(b))},
pct=n=>(n>0?'+':'')+n.toFixed(2)+'%', sign=n=>n>0?'up':n<0?'down':'', money=n=>n.toLocaleString('zh-CN',{maximumFractionDigits:2}),
buttons=(a,act)=>a.map(([v,t])=>`<button class="small" onclick="${act}('${v}')">${t}</button>`).join(''),
initA=dates.findIndex(d=>d>=C.start),initB=dates.filter(d=>d<=C.end).length-1;
let a=initA,b=initB,focus=C.focus,chosen=[...C.stocks],group='全部',month=b,threshold=C.threshold,brush=[],charts={},safe=C.palette==='safe';
document.body.className=role+(safe?' safe':''); document.title=C.title+' · StockLens';
const css=k=>getComputedStyle(document.body).getPropertyValue('--'+k).trim();
let ink,sub,line,up,down,accent,palette;
function colors(){
 ink=css('ink');sub=css('sub');line=css('line');up=css('up');down=css('down');accent=css('a');
 palette=broker?[accent,'#ffbe64','#b9a1ff','#f28eae','#94daa1','#bbbee2']:[accent,'#b46a08','#7556c1','#a43f76','#248880','#386888'];
}
colors();
const guide={securities:'对照四条宽基指数与产业链样本。选择分组或点击股票，核对异常区间。',quant:'比较前复权简单日收益。可框选散点、点选矩阵、导出当前研究样本。',investor:'先和市场从同一起点出发，再查看价格、成交和公告。所有比较均为历史描述。',journalist:'把经营月份与同月股价对齐，找出两者走向相反的月份，再回到企业快报核实。'};
by('top').innerHTML=`<nav><a class="brand" href="../index.html"><i></i>StockLens</a><small>${C.label}　 /　历史数据</small><div class="spacer"></div><button id="theme" onclick="theme()">${safe?'红绿':'橙蓝'}配色</button><button onclick="show('rules')">设计规则</button><button onclick="show('source')">来源</button></nav>`;
const story=news?DATA.months.map(m=>m.sales):cl(personal?byd:bm,0,end),smax=Math.max(...story),smin=Math.min(...story);
by('tools').innerHTML=`<div><strong id="range"></strong><br><small>拖动两端刷选 · ${news?'月销量':'收盘概览　'+$name(personal?byd:bm)}</small></div>
<div class="brush"><svg viewBox="0 0 900 60" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="${accent}" stroke-width="1.8" points="${story.map((x,i)=>i*900/end+','+(56-52*(x-smin)/(smax-smin))).join(' ')}"/></svg><div class="band"></div>${['起点','终点'].map((l,i)=>`<input type="range" min="0" max="${end}" id="r${i}" aria-label="刷选${l}" oninput="drag(${i},+this.value)">`).join('')}</div>
<div class="row">${buttons([['2024','2024'],['2025','2025'],['all','全部'],['reset','复位']],'period')}</div>`;
function drag(i,x){if(i)b=Math.max(a+2,x);else a=Math.min(b-2,x);update()}
function period(y){a=y==='reset'?initA:y==='all'?0:dates.findIndex(d=>d.startsWith(y));b=y==='reset'?initB:y==='all'?end:dates.filter(d=>d.slice(0,4)<=y).length-1;
 if(y==='reset'){focus=C.focus;chosen=[...C.stocks];chosen.forEach((id,i)=>fixedColors.set(id,palette[i]));group='全部';threshold=C.threshold;brush=[]}month=b;update()}
function theme(){safe=!safe;document.body.classList.toggle('safe',safe);by('theme').textContent=(safe?'红绿':'橙蓝')+'配色';colors();update()}
function reached(value,limit){return Math.abs(value)+1e-10>=limit}
function pick(k){if(!S[k])return;focus=k;update()}
const fixedColors=new Map(chosen.map((id,i)=>[id,palette[i]]));
function toggle(k){let s=chosen.includes(k)?chosen.filter(x=>x!==k):[...chosen,k];if(s.length<2||s.length>6){alert('请保持 2 至 6 只股票，便于对比。');return update()}chosen=s;if(!fixedColors.has(k)||s.some(id=>id!==k&&fixedColors.get(id)===fixedColors.get(k)))fixedColors.set(k,palette.find(v=>!s.some(id=>id!==k&&fixedColors.get(id)===v)));brush=[];update()}
function chooseMonth(i){month=i;update();by('status').scrollIntoView({block:'center'})}
function selected(){return quant?chosen:broker?all.filter(k=>group==='全部'||S[k].group===group):[byd]}
function setGroup(k){group=k;focus=selected()[0];update()}
function useBrush(){if(brush.length>=2){chosen=brush;focus=chosen[0];brush=[];update()}}
const link=m=>`<a target="_blank" rel="noopener" href="${m.url}">${m.filed} 快报 ↗</a>`;
function kpi(label,num,color=''){return `<div><small>${label}</small><b class="${color}">${num}</b></div>`}
function show(key){
 let html='';
 if(key==='source'){
 html=`<h2>数据从哪里来</h2><p>腾讯证券历史日线，复权股价为元，指数为点。成交量按手换算至万手。起点为所选首日收盘。前复权股票与价格指数口径有差异，不能等同可交易的组合收益。</p>
 <p>产业链样本由项目按主营方向人工分组。四条宽基反映不同市场范围，样本不代表全部上市公司。日线下载时间见下表，时区为北京时间。</p>
 <p>比亚迪产销快报来自巨潮资讯网。经营月份与公告日期分列。沿用课程作业一的本地快照，原始抓取时刻未记录，文件修改时间 ${DATA.cached}，本次读取 ${DATA.imported}。经营数据未经审计。</p>
 <p>月涨跌按本月末相对上月末收盘计算。销量同比按当期快报的去年同期数计算。历史数据仅供教学，不表示买卖建议。</p>`+
 keys.map(k=>`<p>${$name(k)}　${k}　${S[k].when.slice(0,19)}　${S[k].links.map((l,i)=>`<a href="${l}" target="_blank" rel="noopener">${2024+i} 日线</a>`).join(' ')}</p>`).join('')+`<details><summary>60 份产销快报原文</summary>${DATA.months.map(m=>`<p>${m.month}　${link(m)}</p>`).join('')}</details>`;
 }else{
 let card=C.cards[key];
 html=card?`<h2>${card.title}</h2><p>${card.kind}　${card.encoding}</p><p>操作　${card.interaction}</p><div class="callout">取舍　${card.loss}</div>`:`<h2>设计依据与自查</h2><p>${C.checks.length} 轮配置检查。R19 至 R26 检查基线、画幅、尺度、轴数、上下文、因果措辞、分组与标题。斜率与文字语境仍需人工核验。</p>`;
 html+=(card?card.rules:Object.keys(C.rules)).map(id=>{let r=C.rules[id];return `<details ${card?'open':''}><summary>${id}　${r.group} / ${r.when}</summary><p>${r.action}。${r.why}。</p><small>林荣恒《数据可视化》课件或原著　${r.source}</small></details>`}).join('');
 }
 $('#info article').innerHTML=html;by('info').showModal();by('info').scrollTop=0
}
function csv(){let ids=selected(),rows=[['交易日',...ids.map(k=>$name(k)+'前复权收盘价(元)')],...dates.slice(a,b+1).map((d,i)=>[d,...ids.map(k=>S[k].rows[i+a][1])])];
 const el=document.createElement('a');el.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.join(',')).join('\r\n')],{type:'text/csv'}));el.download='StockLens-'+dates[a]+'-'+dates[b]+'.csv';el.click();setTimeout(()=>URL.revokeObjectURL(el.href),2000)}
function save(k){let el=document.createElement('a');el.href=charts[k].getDataURL({pixelRatio:2,backgroundColor:css('panel')});el.download=C.cards[k].title+'.png';el.click()}
by('grid').innerHTML=C.views.map((k,i)=>`<section class="panel" data-key="${k}"><div class="head"><span class="num">${('0'+(i+1)).slice(-2)}</span><h2>${C.cards[k].title}</h2><button onclick="show('${k}')">设计理由</button>${['stats','events'].includes(k)?'':`<button aria-label="导出${C.cards[k].title}" onclick="save('${k}')">PNG</button>`}</div><div id="${k}" class="${['stats','events'].includes(k)?'scroll':'chart'}"></div><p class="caption" id="note-${k}"></p></section>`).join('');
$('footer').innerHTML=`<strong>StockLens　 /　${C.label}版</strong>　历史快照 · ${news?'2021–2025 月度，车企对照为 2024–2025':'2024–2025 日线'}<p>腾讯证券 · ${S[byd].when.slice(0,10)} 获取　 /　巨潮资讯网 · 比亚迪产销快报，${DATA.imported.slice(0,10)} 导入　 <button class="small" onclick="show('source')">原始链接与口径</button></p><p>区间比较以首个有效收盘为基准，交易日等距，价格与折线轴可不从零开始。股票为前复权，指数为收盘点位。历史表现仅作课程分析。</p><p>图表由 <a href="https://echarts.apache.org/" target="_blank" rel="noopener">Apache ECharts</a> ${echarts.version} 绘制 · <a href="../vendor/LICENSE">Apache 2.0</a> · <a href="../vendor/NOTICE">NOTICE</a>　理论依据见各图设计理由。</p>`;
function update(){
 let ids=selected();if(!ids.includes(focus))focus=ids[0];
 month=Math.max(a,Math.min(b,month));
 let d=dates.slice(a,b+1),n=d.length,months=news?DATA.months.slice(a,b+1):DATA.months.filter(m=>m.filed>=dates[a]&&m.filed<=dates[b]),
 rows=k=>S[k].rows.slice(a,b+1),close=k=>cl(k,a,b),ret=k=>change(close(k)),risk=k=>sd(rets(close(k))),loss=k=>Math.min(...dd(close(k))),
 grow=months.filter(m=>m.sales>m.prior),opposed=grow.filter(m=>m.ret<0),snap=DATA.months[month];
 let title=C.title,blurb=guide[role],kpis='';
 if(broker){
 kpis=kpi('沪深 300',pct(ret(bm)),sign(ret(bm)))+kpi('样本上涨',ids.filter(k=>ret(k)>0).length+' / '+ids.length)+kpi('触及阈值',ids.filter(k=>reached(ret(k),threshold)).length+' 家')
 }else if(quant){
 kpis=kpi('样本数',ids.length+' 股')+kpi('日收益观测',n-1+' 天')+kpi('关注股最大回撤',pct(loss(focus)),sign(loss(focus)))
 }else if(personal){
 let delta=ret(byd)-ret(bm);title=`比亚迪${delta>=0?'领先':'落后'}沪深 300 ${Math.abs(delta).toFixed(2)} 个百分点`;
 blurb='从首日收盘算起。'+guide[role];kpis=kpi('比亚迪',pct(ret(byd)),sign(ret(byd)))+kpi('沪深 300',pct(ret(bm)),sign(ret(bm)))+kpi('最大回撤',pct(loss(byd)),sign(loss(byd)))
 }else{
 blurb=`${grow.length?`销量同比增长的 ${grow.length} 个月中，有 ${opposed.length} 个月股价收跌。`:'该区间没有销量同比增长的月份。'}${guide[role]}`;
 kpis=kpi('观察月份',n)+kpi('同比增销',grow.length)+kpi('增销却收跌',opposed.length)
 }
 by('intro').innerHTML=`<div><div class="over">${['MARKET MONITOR','QUANT RESEARCH','HOLDING REVIEW','DATA JOURNAL'][['securities','quant','investor','journalist'].indexOf(role)]}　 /　 ${C.label}</div><h1 id="headline"></h1><p class="muted">${blurb}</p></div><div class="kpis">${kpis}</div>`;by('headline').textContent=title;
 by('range').textContent=dates[a]+' — '+dates[b];by('r0').value=a;by('r1').value=b;
 $('.band').style.left=a/end*100+'%';$('.band').style.width=(b-a)/end*100+'%';
 by('selector').innerHTML=broker?`<b>样本组</b>${buttons(['全部','整车','电池','零部件'].map(g=>[g,g]),'setGroup')}　<label>绝对涨跌阈值 <input type="number" min="1" max="999" value="${threshold}" style="width:75px" onchange="threshold=Math.max(1,Math.min(999,+this.value));update()"> %</label>`:quant?
 `<b>研究池</b>${all.map(k=>`<label><input type="checkbox" ${chosen.includes(k)?'checked':''} onchange="toggle('${k}')">${$name(k)}</label>`).join('')}<button onclick="csv()">导出 CSV ↓</button>`:'';
 if(broker&&C.views.includes("stats"))by("selector").insertAdjacentHTML("beforeend",'<button onclick="csv()">导出 CSV ↓</button>');if(broker)[...by('selector').querySelectorAll('button')].forEach(btn=>btn.classList.toggle('pick',btn.textContent===group));
 by('status').innerHTML=news?`选中 ${snap.month}　销量 ${money(snap.sales)} 辆　同比 ${pct((snap.sales/snap.prior-1)*100)}　当月股价 ${pct(snap.ret)}　${link(snap)}`:
 `${n} 个交易日　${personal?'以 100 为起点，向下看持有期间的波动':`<label>关注　<select onchange="pick(this.value)">${ids.map(k=>`<option value="${k}" ${k===focus?'selected':''}>${$name(k)}</option>`).join('')}</select></label> ${broker?'样本按主营方向分组，非全市场统计':'使用简单日收益，波动率未年化'}`}`;
 if(C.warning){let w=document.createElement('strong');w.textContent=C.warning;by('status').append(w)}
 for(const k of C.views)render(k,{ids,d,n,months,rows,close,ret,risk,loss})
}
function render(k,t){
 let {ids,d,n,months,rows,close,ret,risk,loss}=t,el=by(k),card=C.cards[k],note=by('note-'+k),
 mobile=el.clientWidth<480;
 if(['stats','events'].includes(k)){
 let head=k==='events'?['披露日','经营月','新能源车销量','原文']:['股票','区间涨跌','日波动','最大回撤'];
 let body=k==='events'?[...months].reverse().map(m=>[m.filed,m.month,money(m.sales)+' 辆',link(m).replace(m.filed+' ','')]):ids.map(id=>[`<button onclick="pick('${id}')">${$name(id)}</button>`,pct(ret(id)),risk(id).toFixed(2)+'%',pct(loss(id))]);
 el.innerHTML=body.length?`<table><thead><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${body.map(row=>`<tr>${row.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`:'此区间没有可核实的公告。';
 note.textContent=k==='events'?(news?'按经营月筛选，快报通常次月才披露。':'按实际披露日筛选，数据仅收录截至 2025 年 12 月的经营月份。'):'向下滚动查看明细。日波动取样本标准差，最大回撤从区间内先前最高收盘点起算。';return
 }
 if(!charts[k]){el.style.height=C.height+'px';charts[k]=echarts.init(el,null,{renderer:'canvas'})}
 const chart=charts[k];chart.off('click');chart.off('brushSelected');
 const axis={axisLabel:{color:sub,fontSize:11,hideOverlap:true},axisLine:{lineStyle:{color:line}},axisTick:{show:false},nameTextStyle:{color:sub,fontSize:11},splitLine:{lineStyle:{color:line,type:'dashed'}}},
 cat=(values,gap=false)=>({...axis,type:'category',data:values,boundaryGap:gap,splitLine:{show:false}}),
 val=(name,scale=false)=>({...axis,type:'value',name,scale,splitNumber:4,nameGap:12}),
 solo=(type,data,name,extra={})=>({type,name,data,...extra}),
 ln=(data,name,i=0)=>solo('line',data.map(v=>+v.toFixed(3)),name,{showSymbol:data.length<11,symbolSize:5,lineStyle:{width:2,type:personal&&i===1?'dashed':'solid'}}),
 fmt=x=>money(+x),
 bar=(data,name)=>solo('bar',data,name,{barMaxWidth:32,itemStyle:{borderRadius:[2,2,0,0]}}),
 zero={silent:true,symbol:'none',lineStyle:{color:sub,type:'dashed'},label:{show:false},data:[{xAxis:0},{yAxis:0}]};
 let opt={animation:false,color:palette,textStyle:{color:ink,fontFamily:'Microsoft YaHei, sans-serif'},aria:{enabled:true},tooltip:{trigger:'axis',confine:true,backgroundColor:css('panel'),textStyle:{color:ink,fontSize:12},borderColor:line,renderMode:'richText'},
 grid:{left:12,right:16,top:48,bottom:10,containLabel:true},xAxis:cat(d),yAxis:val('元',true),series:[]};
 let caption='',click=null;
 const multi=(series,x=d)=>{
 opt.xAxis=cat(x);opt.yAxis=val('基期 = 100',true);opt.series=series.map(([name,arr],i)=>ln(norm(arr),name,i));
 opt.legend={top:0,right:0,textStyle:{color:sub,fontSize:11},itemGap:10,itemWidth:15,itemHeight:8,type:'scroll',selectedMode:false};
 opt.grid.top=62;
 };
 if(k==='market'||k==='compare'||k==='relative'){
 let list=k==='market'?index:k==='compare'?ids:[byd,bm];
 multi(list.map(id=>[$name(id),close(id)]));
 
 if(k==='compare')opt.color=list.map(id=>fixedColors.get(id));
 caption='首个交易日收盘设为 100。'+(k==='market'?'宽基指数各有覆盖范围，不汇总为单一市场收益。':k==='relative'?'线在 100 以上，表示相对起点上涨。虚线为沪深 300。':'曲线比较所选区间表现，相关矩阵使用日收益。')
 }else if(k==='price'){
 opt.series=[ln(close(focus),$name(focus))];caption=$name(focus)+' · 前复权收盘。区间变化 '+pct(ret(focus))+'，价格轴随区间调整。'
 }else if(k==='candle'){
 opt.xAxis=cat(d,true);opt.series=[solo('candlestick',rows(focus).map(([o,c,h,l])=>[o,c,l,h]),$name(focus),{itemStyle:{color:up,color0:down,borderColor:up,borderColor0:down}})];
 opt.tooltip.formatter=ps=>{let i=ps[0].dataIndex,[o,c,h,l]=rows(focus)[i];return d[i]+'　'+(c>=o?'▲':'▼')+'\n开 '+o+'　收 '+c+'\n高 '+h+'　低 '+l};
 caption=$name(focus)+' · 前复权元。'+(safe?'橙涨蓝跌':'红涨绿跌')+'按当日开收比较。影线两端为最高与最低价格。'
 }else if(k==='volume'||k==='sales'){
 let sales=k==='sales',values=sales?months.map(m=>m.sales):rows(focus).map(r=>+(r[4]/10000).toFixed(3));
 opt.xAxis=cat(d,true);opt.yAxis=val(sales?'辆':'万手');opt.yAxis.min=0;
 opt.series=[bar(values,sales?'新能源车销量（辆）':'成交量（万手）')];
 if(sales){opt.series[0].data=values.map((v,i)=>({value:v,itemStyle:{color:i+a===month?accent:'#cb9276'}}));click=e=>chooseMonth(e.dataIndex+a)}
 caption=sales?'选择柱子核对当月快报。统计口径为比亚迪新能源汽车销量，含乘用车和商用车。':$name(focus)+' · 每手 100 股。成交量能反映活跃程度，无法据此判断净流入。'
 }else if(k==='dd'){
 let arr=dd(close(focus));opt.yAxis=val('%');opt.yAxis.max=0;opt.series=[{...ln(arr,'距前高变化 %'),areaStyle:{opacity:.13}}];
 caption=$name(focus)+' · 最大回撤 '+pct(Math.min(...arr))+'。零线代表回到或超过区间内此前最高收盘。'
 }else if(k==='rank'){
 let order=[...ids].sort((x,y)=>ret(x)-ret(y));
 opt.yAxis=cat(order.map($name),true);opt.yAxis.axisLabel={color:sub,fontSize:11,interval:0};
 opt.xAxis=val('');opt.grid.top=8;opt.grid.right=24;opt.xAxis.axisLabel={color:sub,formatter:'{value}%',hideOverlap:true};
 opt.series=[solo('bar',order.map(id=>({value:+ret(id).toFixed(2),itemStyle:{color:ret(id)>=0?up:down},label:{show:reached(ret(id),threshold),formatter:'●',position:'insideRight',color:css('panel')}})),'区间涨跌 %',{barMaxWidth:18})];
 click=p=>pick(order[p.dataIndex]);caption='圆点表示绝对涨跌幅达到 '+threshold+'%，判定以未四舍五入的数据为准。点选股票查看详情。区间表现最高为 '+$name(last(order))+'（'+pct(ret(last(order)))+'）。'
 }else if(k==='breadth'){
 let counts=[1,0,-1].map(v=>ids.filter(id=>Math.sign(ret(id))===v).length);
 opt.xAxis=cat(['上涨 +','持平','下跌 −'],true);opt.yAxis=val('家');opt.yAxis.min=0;opt.yAxis.minInterval=1;
 opt.series=[{...bar(counts,'家数'),colorBy:'data',label:{show:true,position:'top',color:ink}}];opt.color=[up,sub,down];
 caption='筛选后共 '+ids.length+' 家，区间上涨 '+counts[0]+' 家，下跌 '+counts[2]+' 家。仅统计研究样本。'
 }else if(k==='groups'||k==='corr'){
 let m=k==='corr',groups=[...new Set(ids.map(id=>S[id].group))],values=m?ids.flatMap((x,i)=>ids.map((y,j)=>[i,j,+corr(rets(close(x)),rets(close(y))).toFixed(3)])):ids.map((id,i)=>[i%4,groups.indexOf(S[id].group),+ret(id).toFixed(2)]);
 opt.xAxis=cat(m?ids.map($name):['1','2','3','4'],true);opt.xAxis.axisLabel={show:m,color:sub,interval:0,fontSize:10,rotate:mobile?40:0};
 opt.yAxis=cat(m?ids.map($name):groups,true);opt.yAxis.axisLabel={color:sub,interval:0,fontSize:11};
 opt.grid.top=12;opt.grid.right=10;let cap=m?1:Math.max(1,...values.map(r=>Math.abs(r[2])));
 opt.visualMap={show:false,min:-cap,max:cap,dimension:2,inRange:{color:[safe?'#84bce9':'#81cfbb','#f2f4f4',safe?'#f8b066':'#f39891']}};
 opt.series=[solo('heatmap',values,'',{label:{show:true,color:'#122333',fontSize:mobile?10:11,formatter:e=>m?e.value[2].toFixed(2):$name(ids[e.dataIndex])+'\n'+pct(e.value[2])},itemStyle:{borderColor:css('panel'),borderWidth:2}})];
 opt.tooltip={trigger:'item',confine:true,formatter:e=>m?$name(ids[e.value[0]])+' / '+$name(ids[e.value[1]])+'　'+e.value[2]:$name(ids[e.dataIndex])+' '+pct(e.value[2])};
 click=e=>pick(ids[m?e.value[0]:e.dataIndex]);caption=(safe?'蓝负、橙正':'绿负、红正')+'，浅色接近零。'+(m?'按 '+(n-1)+' 个共同日收益计算。点击方格聚焦列股票，线性相关不代表因果。':'每格一家，点选查看个股。颜色范围 ±'+cap.toFixed(1)+'%，公司按主营方向分组。')
 }else if(k==='dist'){
 let r=rets(close(focus)),w=Math.max(1,Math.ceil((Math.max(...r)-Math.min(...r))/13)),lo=Math.floor(Math.min(...r)/w)*w,bins=Array(Math.floor((Math.max(...r)-lo)/w)+1).fill(0);r.forEach(x=>bins[Math.floor((x-lo)/w)]++);
 opt.xAxis=cat(bins.map((_,i)=>String(lo+i*w)),true);opt.yAxis=val('交易日数');opt.yAxis.minInterval=1;opt.yAxis.min=0;opt.series=[{...bar(bins,'天数'),barCategoryGap:'3%',barMaxWidth:100}];
 caption=$name(focus)+' · '+r.length+' 个日收益。横轴为收益率下界（%），每箱 '+w+' 个百分点，左闭右开。'
 }else if(k==='risk'||k==='cloud'){
 let m=k==='cloud',yrs=[...new Set(months.map(t=>t.month.slice(0,4)))];
 opt.xAxis=val(m?'销量同比 %':'日波动 %',m);opt.xAxis.nameLocation='middle';opt.xAxis.nameGap=25;opt.grid.bottom=34;opt.grid.top=53;opt.grid.right=32;opt.grid.left=15;
 opt.yAxis=val(m?'月涨跌 %':'区间涨跌 %');opt.tooltip={trigger:'item',confine:true,formatter:e=>e.data.name+'<br>'+opt.xAxis.name+'　'+fmt(e.value[0])+'<br>'+opt.yAxis.name+'　'+fmt(e.value[1])};
 if(m){
 opt.legend={right:0,top:0,textStyle:{color:sub},type:'scroll',selectedMode:false};
 opt.series=yrs.map((y,j)=>solo('scatter',months.filter(x=>x.month.startsWith(y)).map(x=>({name:x.month,value:[(x.sales/x.prior-1)*100,x.ret],symbolSize:x.month===dates[month]?18:10})),y,{markLine:j?undefined:zero}));
 click=e=>chooseMonth(dates.indexOf(e.data.name));caption='右下方为销量同比增加、股价当月下跌。按年份检查分组变化。快报常在次月发布，散点不能解释因果。'
 }else{
 opt.series=[solo('scatter',ids.map(id=>({value:[risk(id),ret(id)],name:$name(id),symbolSize:id===focus?18:12})), '个股',{label:{show:!mobile,position:'top',color:ink,formatter:'{b}'},labelLayout:{hideOverlap:true}})];
 click=e=>pick(ids[e.dataIndex]);opt.brush={toolbox:['rect','clear'],xAxisIndex:0,yAxisIndex:0,brushMode:'single',throttleType:'debounce',throttleDelay:80};
 chart.on('brushSelected',e=>{brush=(e.batch[0]?.selected[0]?.dataIndex||[]).map(i=>ids[i]);let ctl=by('applyBrush');if(ctl){ctl.disabled=brush.length<2;ctl.textContent='保留框选 '+brush.length+' 只'}});
 caption='横轴为简单日收益样本标准差。右上角选矩形后拖框，至少保留两只。'
 }
 }else if(k==='sector'){
 let matches=DATA.history.filter(r=>r[0].slice(0,7)>=dates[a]&&r[0].slice(0,7)<=dates[b]),h=Object.values(Object.fromEntries(matches.map(r=>[r[0].slice(0,7),r])));
 multi([['比亚迪',h.map(r=>r[1])],['国证新能源车',h.map(r=>r[3])],['沪深300',h.map(r=>r[4])]]);caption='以第一个月末为 100，数据为月末收盘。行业指数包含零部件、电池等企业。'
 }else if(k==='peers'){
 let x=DATA.dates.filter(d=>d.slice(0,7)>=dates[a]&&d.slice(0,7)<=dates[b]);
 if(x.length){multi(all.slice(0,4).map(id=>[$name(id),cl(id,DATA.dates.indexOf(x[0]),DATA.dates.indexOf(last(x)))]),x);caption='同业日线仅覆盖 2024–2025 年，本图实际区间 '+x[0]+' 至 '+last(x)+'。'}
 else{caption='所选时间超出同业数据范围。请选择 2024 或 2025 年。';opt.xAxis.show=opt.yAxis.show=false}
 }
 note.textContent=caption;
 if(k==='risk')note.insertAdjacentHTML('beforeend',' <button id="applyBrush" class="small" disabled onclick="useBrush()">保留框选</button>');
 if(click)chart.on('click',click);
 for(const s of opt.series){
  if(s.type==='bar'){
   const v=opt.yAxis.type==='category'?opt.xAxis:opt.yAxis;
   v.scale=false;
   if(v.min>0)v.min=0;
   if(v.max<0)v.max=0;
  }
}
if(Array.isArray(opt.yAxis)&&opt.yAxis.length>1&&!C.warning)throw Error('R22 未说明双轴风险');
chart.setOption(opt,true);el.setAttribute('role','img');el.setAttribute('aria-label',card.title+'。'+caption);
}
window.addEventListener('resize',()=>Object.values(charts).forEach(c=>c.resize()));
update();




