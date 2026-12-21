"use strict";
const $ = s => document.querySelector(s);
const app = $('#app'), overlay = $('#overlay'), role = $('#role');
const esc = s => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const icon = (n,w=17) => `<span class="icon" aria-hidden="true">${icons[n].replaceAll('"18"', '"'+w+'"')}</span>`;
const button = (text,act,cls='btn',ico='',attr='') => `<button type="button" class="${cls}" data-act="${act}" ${attr}>${ico?icon(ico,16):''}${text}</button>`;
const link = (text,act,arrow=true) => button(text+(arrow?icon('ChevronRight',13):''),act,'arrow');
const note = s=>`<div class="note">${icon("Info",16)}<div>${s}</div></div>`;
const tag = (s,c='tag')=>`<span class="${c}">${s}</span>`;
const options=(values,selected)=>values.map(x=>`<option ${x===selected?'selected':''}>${esc(x)}</option>`).join('');
const field=(label,body)=>`<label class="field">${label}${body}</label>`;
const select=(key,items,value)=>`<select name="${key}" aria-label="${esc(items[0])}">${options(items,value)}</select>`;
const heading=(title,extra='',description='')=>`<div class="spread prefTitle"><div><h2>${title}</h2>${description?'<p>'+description+'</p>':''}</div>${extra}</div>`;
function table(headers, widths, rows, right=[]){
  if(!rows.length) return empty("没有匹配记录","请更改筛选条件或重置查询。");
  const row=(cells,t)=>'<tr>'+cells.map((s,i)=>`<${t} class="${right.includes(i)?'right':''}">${s}</${t}>`).join('')+'</tr>';
  return `<div class="table"><table><colgroup>${widths.map(n=>'<col style="width:'+n+'%">').join('')}</colgroup><thead>${row(headers,'th')}</thead><tbody>${rows.map(r=>row(r,'td')).join('')}</tbody></table></div>`;
}
const summary=list=>'<div class="mini box">'+list.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')+'</div>';
const empty=(a,b)=>`<div class="nodata">${icon('FileText',31)}<h3>${a}</h3><p class="muted">${b}</p></div>`;
const dl=rows=>'<dl class="dl">'+rows.map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')+'</dl>';
const genreList=['仙侠玄幻','现代都市','悬疑灵异','架空历史'];
const kinds=['生图','生视频','生文'];
const recommended='跟随系统推荐';
const defaults=()=>({models:[recommended,recommended,recommended],stars:[[],[],[]],genres:[],watermark:false});
const key='bollo.web.prototype.v1';
const fresh=()=>({name:'林小禾',prefs:defaults(),invoices:[],bugs:[],read:false,signed:false});
let data=fresh();
try{data=JSON.parse(localStorage.getItem(key))||data}catch{}
const clone=v=>JSON.parse(JSON.stringify(v));
let prefs=clone(data.prefs),sectionTab=0,apply=null,profile=[],filters={},toastId;
const tabs={
 overview:['账户概览','LayoutGrid'],security:['资料与安全','User'],points:['积分明细','Coins'],tasks:['任务明细','Layers'],bills:['账单','Document'],invoice:['开发票','FileText'],
 preferences:['创作偏好','Settings'],invite:['邀请好友','Gift'],help:['帮助与反馈','HelpCircle'],team:['我的团队','Users']
};
const groups=[['我的账户','overview','security'],['消费与记录','points','tasks','bills','invoice'],['偏好与活动','preferences','invite'],['支持','help']];
const teamName=()=>role.selectedIndex===2?'团队管理':'我的团队';
const pageName=t=>t==='team'?teamName():tabs[t][0];
const safePage=t=>Object.hasOwn(tabs,t)&&(t!=='team'||role.selectedIndex)?t:'overview';
let page=safePage(location.hash.slice(1));
function toast(text){
 const el=$('#toast');el.textContent=text;el.style.display='block';clearTimeout(toastId);toastId=setTimeout(()=>el.style.display='none',2600);
}
function persist(message){
 try {localStorage.setItem(key,JSON.stringify(data));if(message)toast(message);return true}
 catch {toast("浏览器未允许存储，修改只在本次预览中生效");return false}
}
const changed=()=>JSON.stringify(prefs)!==JSON.stringify(data.prefs);
function discard(){
 if((changed()||apply)&&!confirm("有尚未保存的内容，放弃修改并离开吗？"))return false;
 prefs=clone(data.prefs);apply=null;sectionTab=0;return true
}
function go(t){
 const target=safePage(t);
 if(!discard()){history.replaceState(null,'','#'+page);return}
 overlay.close();page=target;history.replaceState(null,'','#'+target);render()
}
window.addEventListener('hashchange',()=>go(location.hash.slice(1)));
function position(){
 const rect=app.getBoundingClientRect();
 overlay.style.setProperty('--right',Math.max(0,window.innerWidth-rect.right)+'px');
 overlay.style.setProperty('--top',rect.top+'px')
}
window.addEventListener('resize',position);
function modal(title,body,cls=''){
 if(overlay.open)overlay.close();
 position();overlay.className=cls;overlay.scrollTop=0;
 overlay.setAttribute('aria-label',title||'头像菜单');
 overlay.innerHTML=(title?`<header><h2>${title}</h2>${button(icon('Close'),'close','close','','aria-label="关闭"')}</header>`:'')+body;
 overlay.showModal()
}
overlay.addEventListener('click',event=>{
 const r=overlay.getBoundingClientRect();
 if(event.target===overlay&&(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom))overlay.close()
});
function menuMarkup(r,highlight=false){
 const row=(n,act,info='',name='',active=false)=>button(icon(tabs[n]?.[1]||n)+(name||tabs[n][0])+`<small>${info}</small>`,act,'gesture'+(active&&highlight?' special':''));
 return `<div class="pop"><div class="id"><div class="face">${esc(data.name[0])}</div><div><h3>${esc(data.name)}</h3><div class="muted s12">个人会员</div></div>
 <div style="margin-left:auto">${link('个人中心','go:overview')}</div></div>
 <div class="cred">${button("个人积分　<strong>"+balance()+"</strong>","go:points","")}${button(data.signed?'已签到':'签到','sign','btn pri','',data.signed?'disabled':'')}</div>
 ${['tasks','bills','invoice','invite'].map(n=>row(n,'go:'+n)).join('')}${row('Bell','messages',data.read?'':tag('2 条未读'),'消息中心')}<hr>
 ${r?row('team','go:team','海风工作室',r===1?'我的团队':'团队管理',true):''}
 ${row('preferences','go:preferences')}${row('help','go:help')}${row('Star','partner','','超创合伙人')}<hr>${row('Logout','logout','','退出登录')}</div>`
}
const navRow=n=>button(icon(tabs[n][1])+pageName(n),'go:'+n,'item'+(n===page?' sel':''),'',n===page?'aria-current="page"':'');
function render(keep=false){
 const y=keep?($('section')?.scrollTop||0):0;
 const nav=groups.map(([g,...items])=>`<div class="group">${g}</div>`+items.map(navRow).join('')).join('')+(role.selectedIndex?'<div class="group">团队</div>'+navRow('team'):'');
 const body={overview,security,points:records,tasks:records,bills:records,invoice,preferences,invite,help,team:teamView}[page]();
 $('#avatar').textContent=data.name[0];
 app.innerHTML=`<div class="shell"><aside><div class="brand"><img src="bollo.svg" alt="Bollo"><em></em>个人中心</div><nav>${nav}</nav>
 ${button(icon('Logout')+'退出登录','logout','logout')}</aside><main><header>${button(icon('Menu'),'nav','mobile-nav','','aria-label="打开导航"')}<h1>${pageName(page)}</h1>
 ${button(icon('Close',19),'exit','close','','aria-label="关闭个人中心"')}</header><section>${body}</section></main></div>`;
 $('section').scrollTop=y;document.title=pageName(page)+' · Bollo 菠萝视频';
}
function preferenceTabs(){
 return `<div class="labels">${['模型与题材','生成水印'].map((v,i)=>button(v,'tab:'+i,i===sectionTab?'on':'')).join('')}</div>`
}
function preferences(){
 const modelRows=kinds.map((v,i)=>`<div class="model"><div class="modelmark t${i}">${icon(['Image','Play','Edit3'][i],20)}</div>
 <div><h3>${v}默认模型</h3><p class="muted s12">${['角色、场景与分镜图','分镜视频与动态镜头','剧本、对白与提示词'][i]} · ${prefs.stars[i].length?'常用 '+prefs.stars[i].length+' 个':catalogue[i].length+' 个'+(i===2?'演示选项':'选项')}</p></div>
 ${button(esc(prefs.models[i])+icon('ChevronDown',15),'pick:'+i,'btn modelpick','',`aria-label="选择${v}默认模型"`)}</div>`).join('');
 const core=heading('模型偏好',link('预览新建创作','try'),'每类可选一个默认模型，标星的常用模型会排在前面。')+
 `<div class="box">${modelRows}</div><div class="spaced">${heading('题材偏好',prefs.genres.length?link('清空','clearGenres',false):'','可多选。新建项目会优先带入首选题材，点击已选题材可取消。')}
 <div class="chips">${genreList.map((g,i)=>button((prefs.genres[0]===g?'首选 · ':'')+g,'genre:'+i,'chip'+(prefs.genres.includes(g)?' on':''),prefs.genres.includes(g)?'Check':'',`aria-pressed="${prefs.genres.includes(g)}"`)).join('')}
 ${prefs.genres.length>1?link('更改首选','primary',false):''}</div></div>`;
 const mark=`<div class="box well">${heading("去除生成水印",button('','water','toggle'+(prefs.watermark?' on':''),'',`role="switch" aria-label="去除生成水印" aria-checked="${prefs.watermark}"`),'控制新作品的「AI 生成」可见标识。品牌水印单独保留。')}
 <div class="screens">${['当前效果','修改后'].map((t,i)=>`<div><div class="preview"><span>${(i?prefs.watermark:data.prefs.watermark)?'':'AI 生成'}</span><img width="60" src="bollo.svg" alt="Bollo"></div><p class="subtext">${t}</p></div>`).join('')}</div></div>
 <div class="spaced">${note('更改仅对保存后新生成的作品生效。实际效果以账户权益为准。')}</div>`;
 return preferenceTabs()+(sectionTab?mark:core)+`<div class="prefActions">${button('恢复默认','restore','btn ghost push','RefreshCw')}${button('取消','undo','btn','',changed()?'':'disabled')}${button('保存设置','save','btn pri','',changed()?'':'disabled')}</div>`
}
function pick(i){
 const current=prefs.models[i],stars=[...prefs.stars[i]];
 modal('选择'+kinds[i]+'默认模型',`<div class="muted">${i===2?'生文模型用于交互演示，实际可用项以后台配置为准。':'点击名称设为默认，点击星标可收藏多个常用模型。'}</div>
 <input id="query" class="search" placeholder="搜索模型" aria-label="搜索模型"><div class="list"></div>
 <div class="prefActions">${button('取消','close')}${button('确定','choose','btn pri')}</div>`);
 let selected=current;
 function list(){
  const all=[recommended,...catalogue[i].slice().sort((a,b)=>Number(stars.includes(b))-Number(stars.includes(a)))];
  $('.list').innerHTML=all.filter(s=>s.toLowerCase().includes($('#query').value.trim().toLowerCase())).map(m=>{
    const star=stars.includes(m);
    return `<div class="listrow"><button data-model="${m}" aria-pressed="${selected===m}"><span class="circle ${selected===m?'on':''}"></span>${m}${i===2&&m!==recommended?tag(m==='Doubao Pro'?'后台示例':'候选演示'):''}</button>
    ${m!==recommended?`<button class="favorite ${star?'on':''}" aria-pressed="${star}" aria-label="收藏 ${m}" data-star="${m}">${icon('Star')}</button>`:''}</div>`
   }).join('')||'<p class="muted">没有匹配的模型</p>';
 }
 list();$('#query').oninput=list;
 $('.list').onclick=e=>{
  const t=e.target.closest('button');if(!t)return;
  if(t.dataset.star){const m=t.dataset.star;stars.includes(m)?stars.splice(stars.indexOf(m),1):stars.push(m)}
  if(t.dataset.model)selected=t.dataset.model;
  list();
 };
 $('[data-act="choose"]').onclick=()=>{prefs.models[i]=selected;prefs.stars[i]=stars;overlay.close();render(true)};
}
function preview(){
 modal('新建创作预览',`<div class="stack">${note('当前选择会带入新项目。这里可临时改选，不会改写个人偏好，也不会发起生成。')}
 ${kinds.map((k,i)=>field(k+'模型',select('model'+i,[recommended,...new Set([...prefs.stars[i],...catalogue[i]])],prefs.models[i]))).join('')}
 ${field('首选题材',select('genre',['不限',...new Set([...prefs.genres,...genreList])],prefs.genres[0]||'不限'))}${button('返回偏好','close','btn pri')}</div>`)
}

// Only fictional demo data. Dates are relative to the sample statement.
const balance=()=>data.signed?'2,600':'2,580';
const member=()=>`<div class="spread me"><div class="id"><div class="face">${esc(data.name[0])}</div><div><div class="row"><h2>${esc(data.name)}</h2>${tag('个人会员')}</div><p class="muted">用户编号　${button('B100826','copyid','')}　 ·　会员有效期至 2027 年 3 月 31 日</p></div></div>${button('编辑资料','edit','btn','Edit')}</div>`;
const bills=[
 ['B20261221001','积分充值','¥10.00','支付成功','12 月 21 日 14:05'],
 ['B20261220002','积分充值','—','待支付','12 月 20 日 20:13'],
 ['B20261218001','个人会员','¥198.00','支付成功','12 月 18 日 09:23'],
 ['B20261216001','积分充值','¥60.00','已退款','12 月 16 日 12:40'],
 ['B20261215003','积分充值','—','已关闭','12 月 15 日 21:12']
];
const tasks=[
 ['片尾 · 云海','视频生成','12 月 21 日 17:23','生成中','—','T20261221009','Seedance 2.0'],
 ['分镜 08 · 生成视频','视频生成','12 月 21 日 16:42','成功','80 积分','T20261221008','Seedance 2.5'],
 ['角色定妆','图片生成','12 月 21 日 15:20','成功','20 积分','T20261221007','Seedream 5.0 Pro'],
 ['分镜 07 · 生成视频','视频生成','12 月 20 日 19:30','失败','已返还','T20261220006','Seedance 2.5'],
 ['场景 · 山顶','图片生成','12 月 20 日 16:19','成功','20 积分','T20261220005','Seedream 4.5']
];
function points(){
 const rows=[
 ['12 月 21 日　16:42','视频生成','会员积分','−80','2,580','task:1','《山海来信》 · 分镜 08','P20261221042'],
 ['12 月 21 日　15:20','图片生成','会员积分','−20','2,660','task:2','《山海来信》 · 角色定妆','P20261221041'],
 ['12 月 21 日　14:05','积分充值','充值积分','+100','2,680','bill:0','微信支付','P20261221040'],
 ['12 月 20 日　19:31','任务返还','赠送积分','+30','2,580','task:3','任务返还','P20261220039'],
 ['12 月 20 日　19:30','视频生成','赠送积分','−30','2,550','task:3','分镜 07','P20261220038'],
 ['12 月 20 日　16:19','图片生成','会员积分','−20','2,580','task:4','场景 · 山顶','P20261220037'],
 ['12 月 19 日　10:02','邀请奖励','赠送积分','+60','2,600','go:invite','邀请奖励','P20261219036']];
 if(data.signed)rows.unshift(['12 月 21 日　18:30','每日签到','赠送积分','+20','2,600','signed','会员签到','P20261221043']);
 return rows
}
const money=n=>'¥'+(n/100).toFixed(2);
const available=()=>1000-data.invoices.reduce((s,i)=>s+i.cents,0);
const gain=v=>v.startsWith('+')?`<span style="color:#79d899">${v}</span>`:v;
function overview(){
 const quick=[['tasks','查找生成任务与消耗'],['bills','查询订单与支付状态'],['invoice','可申请 '+money(available())]];
 return member()+`<div class="box overview"><div class="spread"><div><p class="muted">个人可用积分</p><div class="big">${balance()} <small>积分</small></div></div>
 <div class="acts">${button('查看明细','go:points')}${button('充值积分','recharge','btn pri','Plus')}</div></div><div class="bar"></div>
 <div class="breakdown">${[['#c8ff71','充值积分','1,580'],['#97aa82','会员积分','800'],['#636d60','赠送积分',data.signed?'220':'200']].map(([c,t,v])=>`<span><i style="background:${c}"></i>${t}<b>${v}</b></span>`).join('')}</div></div>
 <div class="quick">${quick.map(([n,d])=>`<div role="button" tabindex="0" data-act="go:${n}">${icon(tabs[n][1],20)}<div><h3>${tabs[n][0]}</h3><p class="muted s12">${d}</p></div>${icon('ChevronRight',14)}</div>`).join('')}</div>
 <div class="spread"><h2>最近积分变动</h2>${link('查看全部','go:points')}</div>`+
 table(['时间','类型','来源','变动积分','变动后余额'],[22,16,33,14,15],points().slice(0,3).map(r=>[r[0],r[1],button(r[6],r[5],''),gain(r[3]),r[4]]),[3,4])
}
function security(){
 const row=(n,t,d,b,a)=>`<div class="line"><div class="row">${icon(n,18)}<h3>${t}</h3></div><div>${d}</div>${button(b,a)}</div>`;
 return member()+'<h2 style="margin:30px 0 14px">账号绑定</h2><div class="box">'+
 row('Smartphone','手机号码','138 **** 0000　'+tag('已绑定','ok'),'更换手机号','binding')+
 row('Mail','邮箱','li***@example.com　'+tag('已绑定','ok'),'更换邮箱','binding')+
 row('WeChat','微信',tag('未绑定')+'　绑定后可扫码登录','绑定微信','binding')+'</div><div class="spaced">'+
 note('更换绑定前需验证现有登录方式，账号至少保留一种可用的登录方式。')+'</div><h2 class="spaced">会员与权益</h2><div class="box" style="margin-top:12px">'+
 row('Star','个人会员','有效期至 2027 年 3 月 31 日','查看权益','benefits')+'</div>'
}
const status=s=>tag(s,['成功','支付成功','已到账'].includes(s)?'ok':['待支付','生成中','待处理','处理中'].includes(s)?'warn':s==='失败'?'bad':'tag');
function records(){
 const pts=page==='points',bill=page==='bills';
 const all=pts?points():bill?bills:tasks;
 const f=filters[page]||{};
 const second=pts?2:3;
 const menus=[['全部类型',...new Set(all.map(x=>x[1]))],[pts?'全部来源':'全部状态',...new Set(all.map(x=>x[second]))],['近 30 天','近 7 天','当天']];
 const shown=all.map((r,i)=>[r,i]).filter(([r])=>
  (!f.q||r.join(' ').toLowerCase().includes(f.q.toLowerCase()))&&
  (!f.a||f.a===menus[0][0]||f.a===r[1])&&(!f.b||f.b===menus[1][0]||f.b===r[second])&&
  (f.d!=='当天'||r.join('').includes('21 日')));
 const sum=sign=>shown.filter(([r])=>r[3][0]===sign).reduce((total,[r])=>total+Number(r[3].slice(1)),0);
 const top=pts?summary([['个人可用积分',balance()],[ (f.d||'近 30 天')+'获得','+'+sum('+')],[(f.d||'近 30 天')+'消耗','−'+sum('−')]]):
 `<div class="spread divided"><p class="muted">${bill?'仅显示本人支付的个人订单。':'查看本人发起的生成任务，实际消耗以积分明细为准。'}</p>
 ${bill?button('开发票','go:invoice','btn pri','FileText'):link('查看积分明细','go:points')}</div>`;
 const toolbar=`<form class="tools" id="filter"><input type="search" name="q" value="${esc(f.q)}" placeholder="${pts?'输入交易单号':bill?'输入订单号':'搜索任务名称或任务编号'}">
 ${menus.map((m,i)=>select(['a','b','d'][i],m,f[['a','b','d'][i]])).join('')}<button class="btn">查询</button>${button('重置','clear','btn ghost')}</form>`;
 const rows=shown.map(([r,i])=>pts?[r[0],r[1],r[2],gain(r[3]),r[4],link(({task:'查看任务',bill:'查看订单',go:'查看邀请',signed:'查看签到'})[r[5].split(':')[0]],r[5])]:
 [r[0],r[1],r[2],status(r[3]),r[4],link('详情',(bill?'bill:':'task:')+i)]);
 const grid=pts?table(['时间','类型','积分来源','变动积分','变动后余额','关联记录'],[23,15,16,14,16,16],rows,[3,4,5]):
 bill?table(['订单编号','商品','实付金额','支付状态','创建时间','操作'],[22,18,14,15,19,12],rows,[2,5]):
 table(['任务名称','类型','生成时间','任务状态','实际消耗','操作'],[24,14,21,15,14,12],rows,[4,5]);
 return top+toolbar+grid+`<div class="pager">共 ${rows.length} 条　每页 10 条</div>`+
 (pts?'':'<div class="spaced">'+note(bill?'可申请金额按符合条件的充值汇总，筛选账单不会改变开票额度。':'任务失败时，可在详情中查看失败原因、原扣款和返还记录。')+'</div>')
}
function detail(i,bill){
 const r=(bill?bills:tasks)[i],code=bill?r[0]:r[5],id=(bill?'bill:':'task:')+i;
 const flows=points().filter(p=>p[5]===id);
 const meta=bill?[['订单编号',code],['商品',r[1]],['实付金额',r[2]],['创建时间',r[4]],['支付渠道',r[2]==='—'?'—':'微信支付']]:
 [['任务编号',code],['所属项目','山海来信'],['任务类型',r[1]],['模型',r[6]],['生成时间',r[2]],['实际消耗',i===3?'0 积分':r[4]],['扣减账户',flows.length?'个人 · '+flows[0][2]:'待结算']];
 if(!bill&&i===3)meta.push(['失败原因','生成超时，积分已原路返还']);
 flows.forEach(f=>meta.push(['交易单号',f[7]+'　'+f[3]]));
 modal(bill?'订单详情':'任务详情',`<div class="inner"><div class="box spread well"><h3>${bill?r[1]:r[0]}</h3>${status(r[3])}</div>
 ${dl(meta)}${note(flows.length?'已关联本次积分变动。':'当前没有关联的积分变动。')}
 <div class="prefActions">${button(bill?'复制订单号':'复制任务编号','copy:'+code)}${bill?button('开发票','go:invoice','btn pri'):button('反馈问题','report:'+code,'btn pri')}</div></div>`,'drawer')
}
function invite(){
 return `<div class="box well divided">${heading('邀请好友一起创作',link('活动规则','rules'),'好友通过专属链接或二维码注册，双方可按活动规则获得积分。')}
 <div class="spread spaced"><div class="row"><span class="muted">我的邀请码</span><h2>BL8Q6P</h2>${link('复制','copy:BL8Q6P',false)}</div>
 <div class="acts">${button('邀请二维码','qr')}${button('复制邀请链接','inviteLink','btn pri','Link')}</div></div></div>`+
 summary([['成功邀请','3 人'],['待到账','60 积分'],['累计到账','120 积分']])+heading('邀请记录',link('查看奖励明细','rewards'))+
 table(['受邀用户','注册时间','邀请状态','奖励积分','到账状态'],[19,26,20,15,20],[
 ['北***','12 月 21 日　15:10',tag('已注册'),'60','发放中'],['如***','12 月 19 日　09:50',tag('已注册'),'+60','已到账'],
 ['小***','11 月 16 日　11:06',tag('已注册'),'+60','已到账']],[3,4])+
 '<div class="spaced">'+note('邀请奖励按好友注册时的活动规则计算，到账后可在积分明细中查看。')+'</div>'
}
function teamView(){
 return heading('海风工作室',tag(role.selectedIndex===2?'管理员':'普通成员'))+
 note('原型仅演示已加入团队的入口与角色。当前账户的积分、偏好与账单均为个人数据。')
}

const demo='演示模式，仅使用虚构信息。不会提交到飞书或发起真实开票。';
function invoice(){
 if(apply){
 const radio=profile.map((s,i)=>`<label class="profileTab"><input type="radio" name="profile" value="${i}" ${apply.profile===i?'checked':''} required>
 <span class="push">${esc(s.title)}　${tag(s.kind)}<p class="subtext">${esc(s.mail)}</p></span></label>`).join('');
 return heading('申请开票',link('返回申请记录','cancelApply',false),'当前可申请金额　'+money(available()))+
 `<form class="stack" id="apply">${field('开票金额（元）',`<input name="amount" inputmode="decimal" placeholder="0.00" value="${esc(apply.amount)}" required>`)}
 ${heading('选择发票抬头',button('新增抬头','title','btn','Plus'),'仅支持普通发票。抬头仅在本次预览期间复用。')}
 ${radio||note('还没有保存发票抬头，请先新增个人或企业抬头。')}
 ${field('备注（选填）',`<textarea maxlength="300" name="memo" placeholder="如有特殊说明请填写">${esc(apply.memo)}</textarea>`)}
 ${note(demo)}<div class="acts" style="justify-content:flex-end">${button('取消','cancelApply')}<button class="btn pri" ${profile.length?'':'disabled'}>提交申请</button></div></form>`
 }
 const filter=filters.status||'全部状态';
 const results=data.invoices.map((s,i)=>[s,i]).filter(([s])=>filter==='全部状态'||filter===s.state);
 const tableMarkup=results.length?table(['申请编号','主体','开票金额','进度','操作'],[24,16,17,18,25],
 results.map(([s,i])=>[esc(s.id),esc(s.kind),money(s.cents),status(s.state),link('详情与反馈','invoiceRecord:'+i)]),[2,4]):
 empty(data.invoices.length?'没有符合条件的记录':'暂无开票申请记录',data.invoices.length?'请尝试其他状态。':'提交开票申请后，记录会显示在这里。');
 return summary([['积分累计可开票充值','¥10.00'],['当前可申请金额',money(available())]])+
 heading('申请记录',button('申请开票','apply','btn pri','Plus',available()?'':'disabled'),'查看开票进度或补充开票反馈。')+
 `<div class="tools spaced">${select('invoiceStatus',['全部状态','处理中','已开票','已驳回'],filter)}
 ${link('开票反馈','invoiceFeedback',false)}</div>${tableMarkup}<div class="spaced">${note(available()?'申请提交后自动生成开票反馈记录，补充说明或催办无需重新申请。':'暂无剩余可申请金额，可查看已有记录和反馈进度。')}</div>`
}
function newTitle(){
 modal('新增发票抬头',`<form id="newTitle">${note('请使用示例数据，勿输入真实税号和邮箱。')}
 <div class="screens">${field('发票主体',select('kind',['个人','企业']))}${field('发票类型','<input value="普通发票" disabled>')}</div>
 ${field('发票抬头','<input required maxlength="120" name="title" placeholder="示例个人或企业名称">')}
 <label class="field hide" id="taxLabel">纳税人识别号<input name="tax" placeholder="15 至 20 位字母或数字" pattern="[A-Za-z0-9]{15,20}" disabled></label>
 ${field('接收邮箱','<input required name="mail" type="email" maxlength="254" placeholder="demo@example.com">')}
 <div class="prefActions">${button('取消','close')}<button class="btn pri">保存</button></div></form>`);
 $('[name=kind]').onchange=e=>{
  const corporate=e.target.value==='企业';$('#taxLabel').classList.toggle('hide',!corporate);
  const input=$('[name=tax]');input.value='';input.disabled=!corporate;input.required=corporate;
  $('[name=title]').value=''
 }
}
function invoiceRecord(i){
 const s=data.invoices[i];
 modal('开票反馈',`<form id="supplement" data-id="${i}">${dl([['申请编号',s.id],['申请主体',s.kind],['金额',money(s.cents)],['进度',s.state],['补充次数',s.count]])}
 ${note('补充信息会更新这笔申请，不会重复占用金额。演示仅保存次数。')}
 ${field('反馈类型',select('reason',['补充说明','催办进度','开票信息有误']))}
 ${field('问题描述','<textarea required name="more" maxlength="500" placeholder="请简述需要协助的事项"></textarea>')}
 <button class="btn pri">提交反馈</button></form>`)
}
function help(){
 const faq=[
 ['任务失败后，消耗的积分会返还吗？','在任务详情中查看扣减和返还流水。如状态与扣分不一致，请从详情提交问题。','tasks','查任务'],
 ['如何申请发票、查询进度或催办？','进入开发票，提交后可从对应记录补充说明或催办。同一笔申请无需重复提交。','invoice','开发票'],
 ['怎么修改生图、视频和文本的默认模型？','在创作偏好里分别选定并保存。新任务使用所选默认模型，已有项目保持不变。','preferences','创作偏好']
 ];
 const bugs=data.bugs.length?table(['反馈编号','所属页面','提交日期','状态','操作'],[25,21,21,15,18],data.bugs.map((x,i)=>[esc(x.id),esc(x.area),esc(x.date),status('待处理'),link('详情','bugDetail:'+i)]),[4]):note('还没有 Bug 反馈。提交后可以在这里查看处理进度。');
 return heading('需要帮助？','','选择对应入口，或先查看常见问题。')+
 `<div class="help-tiles"><button class="box well" data-act="invoiceFeedback"><span class="cardtitle">${icon('FileText')}开票反馈</span><span class="muted">申请开票、查看进度或补充说明</span>${linkText('查看申请')}</button>
 <button class="box well" data-act="report"><span class="cardtitle">${icon('HelpCircle')}用户的 bug 反馈</span><span class="muted">反馈生成失败、页面异常等问题</span>${linkText('提交问题')}</button></div>
 <h2>常见问题 FAQ</h2>${faq.map(([q,a,path,name])=>`<details><summary>${q}</summary><p>${a}　${link(name,'go:'+path)}　${link('仍未解决，反馈问题','report')}</p></details>`).join('')}
 <div class="spaced">${heading('我的 Bug 反馈')}${bugs}</div>`
}
function linkText(s){return `<span class="arrow">${s}${icon('ChevronRight',14)}</span>`}
function report(code=''){
 modal('用户的 bug 反馈',`<form id="bug">${note('只演示提交流程。请勿填写真实个人信息或上传敏感截图。')}
 <div class="screens">${field('所属页面',select('area',['创作工作台','任务明细','积分明细','账单','开发票','创作偏好','其他'],code?'任务明细':'创作工作台'))}
 ${field('问题类型',select('category',['功能异常','生成失败','积分异常','页面显示','其他']))}</div>
 ${field('问题摘要','<input name="subject" placeholder="例如，生成完成后无法预览" maxlength="80" required>')}
 ${field('复现步骤与预期结果','<textarea name="description" placeholder="操作步骤、实际结果、预期结果" required maxlength="1000"></textarea>')}
 ${field('关联任务编号（选填）',`<input name="task" maxlength="60" value="${esc(code)}">`)}
 ${field('截图（选填，仅预览文件名）','<input name="shot" type="file" accept="image/*">')}
 <div class="prefActions">${button('取消','close')}<button class="btn pri">提交反馈</button></div></form>`)
}
const summaries={};
function submit(e){
 e.preventDefault();
 const form=e.target,fields=Object.fromEntries(new FormData(form));
 for(const item of form.querySelectorAll('input[required],textarea[required]')){
  if(!item.value.trim()){item.setCustomValidity('请填写有效内容');item.reportValidity();item.oninput=()=>item.setCustomValidity('');return}
 }
 switch(form.id){
  case 'filter':filters[page]=fields;render();return;
  case 'newTitle':
   profile.unshift({kind:fields.kind,title:fields.title.trim(),mail:fields.mail.trim()});apply.profile=0;overlay.close();render(true);return;
  case 'apply':{
   const amount=fields.amount.trim(),cents=Math.round(Number(amount)*100);
   if(!/^\d+(\.\d{1,2})?$/.test(amount)||cents<1||cents>available()){toast('请输入有效金额，最高 '+money(available())+'，最多两位小数');return}
   if(!profile[fields.profile]){toast('请选择发票抬头');return}
   data.invoices.unshift({id:'FP'+(10001+data.invoices.length),kind:profile[fields.profile].kind,cents,count:0,state:'处理中'});
   apply=null;filters.status='全部状态';persist('已创建演示申请和开票反馈记录');render();return
  }
  case 'supplement':data.invoices[form.dataset.id].count++;overlay.close();persist('已补充至原申请，未重复开票');render();return;
  case 'bug':{
   const id='BUG'+(10001+data.bugs.length);
   summaries[id]=[fields.subject,fields.description,fields.task];
   data.bugs.unshift({id,area:fields.area,category:fields.category,date:new Date().toLocaleDateString('zh-CN')});
   overlay.close();persist('已生成演示反馈 '+id);go('help');return
  }
  case 'nickname':data.name=fields.name.trim();overlay.close();persist('资料已保存');render();return
 }
}
document.addEventListener('submit',submit);
app.addEventListener('input',e=>{
 if(e.target.form?.id==='apply')apply[e.target.name]=e.target.value
});
app.addEventListener('change',e=>{if(e.target.name==='invoiceStatus'){filters.status=e.target.value;render()}});
role.onchange=()=>{page=safePage(page);history.replaceState(null,'','#'+page);render()};
async function copy(v){
 try{await navigator.clipboard.writeText(v);toast('已复制')}
 catch{modal('复制内容',field('请选择并复制',`<input readonly value="${esc(v)}">`));overlay.querySelector('input').select()}
}
function closed(){
 if(!discard())return;
 overlay.close();app.innerHTML=`<div class="shell" style="justify-content:center;align-items:center"><div class="stack" style="text-align:center"><img src="bollo.svg" width="106" alt="菠萝视频" style="margin:auto"><h2>创作工作台</h2><p class="muted">个人中心交互原型</p>${button('打开个人中心','go:overview','btn pri')}${button('设置创作偏好','go:preferences')}</div></div>`
}
function handle(act){
 const [a,x]=act.split(':'),i=Number(x);
 const tips={
  signed:['每日签到','今天已领取 20 赠送积分。'],partner:['超创合伙人','合作计划由原有页面承接，演示版仅展示入口。'],
  recharge:['充值积分','本原型不发起支付。可在账单查看示例充值记录。'],binding:['账号验证','正式更换前需先验证原登录方式。演示版不会发短信或更改账号。'],
  benefits:['个人会员','有效期至 2027 年 3 月 31 日。当前有 800 会员积分。'],rules:['活动规则','示例中每名有效邀请奖励 60 积分，到账后可在积分明细中查看。']
 };
 if(tips[a]){modal(tips[a][0],note(tips[a][1]));return}
 switch(a){
  case 'go':go(x);break;
  case 'close':overlay.close();break;
  case 'exit':closed();break;
  case 'nav':modal('个人中心','<nav>'+groups.flatMap(g=>g.slice(1)).map(navRow).join('')+(role.selectedIndex?navRow('team'):'')+'</nav>');break;
  case 'menu':modal('',menuMarkup(role.selectedIndex),'popup');break;
  case 'sign':data.signed=true;overlay.close();persist('已签到，赠送积分 +20');render(true);break;
  case 'messages':modal('消息中心',heading('公告与消息',link('一键已读','read',false))+note('本周创作指南已更新')+'<div class="spaced">'+link('视频任务已完成，查看详情','task:1')+'</div>');break;
  case 'read':data.read=true;overlay.close();persist('已全部标为已读');break;
  case 'logout':if(confirm('退出本次演示并清空本机示例记录？'))reset();break;
  case 'reset':if(confirm('恢复默认偏好，清空本机演示记录？'))reset();break;
  case 'edit':modal('编辑资料',`<form id="nickname">${field('昵称',`<input name="name" required value="${esc(data.name)}" maxlength="12">`)}<button class="btn pri">保存资料</button></form>`);break;
  case 'copyid':copy('B100826');break;
  case 'copy':overlay.close();copy(x);break;
  case 'tab':sectionTab=i;render();break;
  case 'genre':{
   const g=genreList[i],sel=prefs.genres;
   sel.includes(g)?sel.splice(sel.indexOf(g),1):sel.push(g);render(true);break
  }
  case 'clearGenres':prefs.genres=[];render(true);break;
  case 'primary':modal('选择首选题材','<div class="stack">'+prefs.genres.map((g,j)=>button(g,'first:'+j,j?'btn':'btn pri')).join('')+'</div>');break;
  case 'first':prefs.genres.unshift(prefs.genres.splice(i,1)[0]);overlay.close();render(true);break;
  case 'pick':pick(i);break;
  case 'try':preview();break;
  case 'water':if(prefs.watermark||confirm('该设置只影响后续作品的可见标识，品牌水印保留。确认开启？')){prefs.watermark=!prefs.watermark;render(true)}break;
  case 'save':data.prefs=clone(prefs);persist('创作偏好已保存在本机');render(true);break;
  case 'restore':prefs=defaults();render(true);toast('已恢复默认选项，点击保存后生效');break;
  case 'undo':prefs=clone(data.prefs);render(true);break;
  case 'task':case 'bill':detail(i,a==='bill');break;
  case 'clear':delete filters[page];render();break;
  case 'rewards':filters.points={a:'邀请奖励'};go('points');break;
  case 'inviteLink':copy('https://rikre.github.io/bollo-agent/#invite');break;
  case 'qr':modal('邀请二维码','<div class="stack"><img style="align-self:center" width="200" src="invite.svg" alt="预览二维码">'+note('扫码打开演示原型，不会注册或发放奖励。')+'</div>');break;
  case 'apply':apply={amount:'',memo:'',profile:0};render();break;
  case 'cancelApply':go('invoice');break;
  case 'title':newTitle();break;
  case 'invoiceRecord':invoiceRecord(i);break;
  case 'invoiceFeedback':if(page!=='invoice'){go('invoice')}else if(data.invoices.length===1)invoiceRecord(0);else toast(data.invoices.length?'请点击对应申请的「详情与反馈」':'请先提交一笔开票申请');break;
  case 'report':report(x);break;
  case 'bugDetail':{
   const b=data.bugs[i],entry=summaries[b.id];
   modal('反馈详情',dl([['反馈编号',b.id],['所属页面',b.area],['问题类型',b.category],['状态','待处理'],...(entry?[['摘要',entry[0]],['复现步骤',entry[1]],['关联任务',entry[2]||'—']]:[])])+note('演示不上传任何内容，关闭或刷新页面后仅保留编号、分类和日期。'));break
  }
 }
}
function reset(){
 data=fresh();profile=[];filters={};apply=null;prefs=defaults();role.selectedIndex=0;sectionTab=0;
 Object.keys(summaries).forEach(k=>delete summaries[k]);persist('已清空演示数据');go('overview')
}
document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(el&&!el.disabled)handle(el.dataset.act)});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!overlay.open&&$('.shell main'))closed();
 if(e.target.matches('[role="button"]')&&[' ','Enter'].includes(e.key)){e.preventDefault();e.target.click()}
});
render();
