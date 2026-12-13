import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import Supercluster from 'supercluster'
import sources from './sources.json'
import './style.css' 
import tokyo from './data.json'
import {createElement,Bookmark,MapPin,Search,Accessibility,Baby,Plus,Minus,LocateFixed,Maximize,Footprints,HeartPulse,ArrowUpRight} from 'lucide'
const $=s=>document.querySelector(s)
const icon=(type,size=17)=>createElement(type,{width:size,height:size,'stroke-width':1.9}).outerHTML
const wc='<svg width="26" height="26" viewBox="0 0 28 28" fill="currentColor"><circle cx="6" cy="5" r="2.4"/><circle cx="22" cy="5" r="2.4"/><path d="M2 16V10Q2 8 4 8H8Q10 8 10 10V16H8.6V25H6.6V17H5.4V25H3.4V16ZM13.4 3H14.6V25H13.4ZM17 18L19.5 9Q20 8 21 8H23Q24 8 24.5 9L27 18H24.4V25H22.6V19H21.4V25H19.6V18Z"/></svg>'
$('#logo').innerHTML=wc
$('#area').insertAdjacentHTML('afterbegin',icon(MapPin))
$('#saved').insertAdjacentHTML('afterbegin',icon(Bookmark))
$('label').insertAdjacentHTML('afterbegin',icon(Search,20))
const map=L.map('map',{zoomControl:false,zoomSnap:.25}).setView([36.5,137.2],5.5)
map.attributionControl.setPrefix(false)
L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png',{maxZoom:18,attribution:'<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> · <a href="https://maps.gsi.go.jp/development/ichiran.html">地理院タイル（淡色地図）</a>'}).addTo(map)
const group=L.layerGroup().addTo(map)
const kind=r=>r.source==='osm'?'OpenStreetMap':r.source==='83'?'公共施設等':r.source==='84'?'鉄道駅':'自治体一覧'
const data=tokyo.map(r=>({...r,pref:'東京都'}))
const prefs='北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県'.split(' ')
function cities(){
 const pref=$('#pref').value
 $('#city').length=1
 $('#city').disabled=!pref
 if(pref)for(const city of [...new Set(data.filter(r=>r.pref===pref&&r.city).map(r=>r.city))].sort((a,b)=>a.localeCompare(b,'ja')))$('#city').add(new Option(city))
}
$('#pref').onchange=()=>{cities();refresh()}
for(const [id,[city,slug]] of Object.entries(sources)){
 $('dialog').insertAdjacentHTML('beforeend','<a target="_blank" href="https://catalog.data.metro.tokyo.lg.jp/dataset/'+slug+'">'+city+' '+kind({source:id})+'</a><br>')
}
$('#about').onclick=()=>$('dialog').showModal()
$('#city').onchange=$('#kind').onchange=()=>refresh()
const escapeText=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll(String.fromCharCode(34),'&quot;')
const norm=s=>s.normalize('NFKC').replace(/\s/g,'').toLowerCase()
function prepare(r){
 r.query=norm(r.pref+r.city+r.name+r.addr)
 r.name=escapeText(r.name)
 r.addr=escapeText(r.addr)
}
const saved=new Set(JSON.parse(localStorage.toilets||'[]'))
const labels=['バリアフリー','乳幼児設備','オストメイト']
const symbols=[Accessibility,Baby,HeartPulse]
const filters=labels.map((name,i)=>{
 const b=document.createElement('button')
 b.innerHTML=icon(symbols[i],16)+name
 b.onclick=()=>{b.classList.toggle('on');refresh()}
 $('#filters').append(b)
 return b
})
let only=false,selected,rows,locationMarker,timer
function notice(msg){
 $('output').hidden=false
 $('output').textContent=msg
 clearTimeout(timer)
 timer=setTimeout(()=>$('output').hidden=true,4500)
}
function fit(){
 const points=rows.filter(r=>r.point).map(r=>r.point)
 if(points.length)map.fitBounds(points,{padding:[48,55],maxZoom:17})
}
function locate(){
 navigator.geolocation.getCurrentPosition(({coords:c})=>{
 const p=[c.latitude,c.longitude]
 locationMarker?.remove()
 locationMarker=L.circleMarker(p,{radius:9,color:'white',fillColor:'#327af4',fillOpacity:1}).addTo(map)
 map.setView(p,16)
 if(!rows.some(r=>r.point&&map.distance(p,r.point)<1500))notice('近くに該当施設がありません。')
 },()=>notice('現在地を取得できません。位置情報の許可をご確認ください。'),{timeout:10000})
}
for(const [name,symbol,action] of [['全体を表示',Maximize,fit],['現在地',LocateFixed,locate],['拡大',Plus,()=>map.zoomIn()],['縮小',Minus,()=>map.zoomOut()]]){
 const b=document.createElement('button')
 b.title=name;b.setAttribute('aria-label',name);b.innerHTML=icon(symbol,21);b.onclick=action
 $('#controls').append(b)
}
function toggleList(show){
 document.body.classList.toggle('open',show)
 $('#mobile').textContent=show?'地図を見る':'一覧を見る'
}
$('#mobile').onclick=()=>toggleList(!document.body.classList.contains('open'))
function choose(r){
 selected=r
 if(r.point){
 toggleList(false)
 map.setView(r.point,Math.max(16,map.getZoom()),{animate:false})
 } 
 render()
 const el=$('.active')
 el?.scrollIntoView({block:'nearest'})
 if(r.point)L.popup({offset:[0,-32],autoPan:false}).setLatLng(r.point).setContent("<b>"+r.name+"</b><br>"+r.addr+"<br>"+el.querySelector("a").outerHTML).openOn(map)
}
let limit=60
function render(){
 if(!rows)return
 draw()
 const center=map.getCenter()
 for(const r of rows)r.distance=r.point?center.distanceTo(r.point):Infinity
 const distance=r=>r.distance
 const byName=$('#sort').selectedIndex
 rows.sort((a,b)=>byName?a.name.localeCompare(b.name,'ja'):distance(a)-distance(b))
 $('#summary span').textContent=rows.length+'件'

 $('#list').innerHTML=rows.length?'':'<p>該当するトイレがありません</p>'
 const visible=rows.slice(0,limit)
 if(selected&&!visible.includes(selected))visible.unshift(selected)
 for(const r of visible){
 const d=Math.round(distance(r))
 const active=r===selected
 const row=document.createElement('div')
 row.className='row'+(active?' active':'')
 const tags=labels.map((name,i)=>r.features[i]?'<small>'+icon(symbols[i],14)+name+'</small>':'').join('')
 const route='<a target="_blank" href="https://www.google.com/maps/dir/?api=1&travelmode=walking&destination='+encodeURIComponent(r.point?.join(',')||r.addr+r.name)+'">徒歩ルートを開く '+icon(ArrowUpRight,15)+'</a>'
 row.innerHTML='<button class="entry"><b>'+r.name+'</b><em>'+(r.point?icon(Footprints,14)+(d<1000?d+' m':(d/1000).toFixed(1)+' km'):'座標なし')+'</em><div>'+kind(r)+' · '+r.addr+'</div><div class="tags">'+tags+'</div></button><button class="save '+(saved.has(r.id)?'on':'')+'" aria-label="'+r.name+'の保存切替">'+icon(Bookmark,19)+'</button>'+(active?route:'')
 row.querySelector('.entry').onclick=()=>choose(r)
 row.querySelector('.save').onclick=()=>{
 if(saved.has(r.id))saved.delete(r.id);else saved.add(r.id)
 localStorage.toilets=JSON.stringify([...saved])
 refresh(false)
 }
 $('#list').append(row)
 }
 if(rows.length>limit){
  const more=document.createElement('button')
  more.textContent='さらに表示'
  more.onclick=()=>{limit+=60;render()}
  $('#list').append(more)
 }
}
let index
function markers(){
 index=new Supercluster({radius:85,maxZoom:17}).load(rows.filter(r=>r.point).map(r=>({
  type:'Feature',geometry:{type:'Point',coordinates:[r.point[1],r.point[0]]},properties:{r}
 })))
}
function draw(){
 group.clearLayers()
 const bounds=map.getBounds().pad(.12)
 for(const item of index.getClusters([bounds.getWest(),bounds.getSouth(),bounds.getEast(),bounds.getNorth()],Math.floor(map.getZoom()))){
  const [x,y]=item.geometry.coordinates
  const {cluster,cluster_id,point_count,r}=item.properties
  if(cluster){
   L.marker([y,x],{title:point_count+'件',icon:L.divIcon({className:'count',html:String(point_count),iconSize:[44,44]})})
    .on('click',()=>map.setView([y,x],index.getClusterExpansionZoom(cluster_id))).addTo(group)
  }else{
   L.marker(r.point,{title:r.name,icon:L.divIcon({className:'marker',html:'<span>'+wc+'</span>',iconSize:[36,40],iconAnchor:[18,40]})})
    .on('click',()=>choose(r)).addTo(group)
  }
 }
}
function refresh(recenter=true){
 const query=norm($('input').value)
 limit=60
 $('#list').scrollTop=0
 const pref=$('#pref').value, city=$('#city').value, source=$('#kind').value
 rows=data.filter(r=>(!pref||r.pref===pref)&&(!only||saved.has(r.id))&&(!city||r.city===city)&&(!source||kind(r)===source)&&r.query.includes(query)&&filters.every((b,i)=>!b.classList.contains('on')||r.features[i]))
 if(!rows.includes(selected)||recenter){selected=null;map.closePopup()}
 markers()
 if(recenter){fit();if(!rows.some(r=>r.point))toggleList(true);else if(!document.body.classList.contains("open")&&rows.length===1)choose(rows[0])}
 render()
}
$('#saved').onclick=()=>{only=!only;$('#saved').classList.toggle('on',only);refresh();if(!rows.length)toggleList(true)}
let searchTimer
$('input').oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>refresh(),180)}
$('#sort').onchange=render
map.on('moveend',render)
map.on('click',()=>{selected=null;render()})

data.forEach(prepare)
cities()
refresh(false)
$('#summary span').textContent='全国データ読込中'
async function loadJapan(){
 const response=await fetch('./osm.json')
 if(!response.ok)throw Error('OSM '+response.status)
 for(const [id,pref,city,lat,lon,title,wheel,baby,ost,fee] of await response.json()){
  const r={id,pref,city,source:'osm',name:(title||'公衆トイレ')+(fee?'（有料）':''),addr:pref+city,point:[lat,lon],features:[wheel,baby,ost]}
  prepare(r)
  data.push(r)
 }
 for(const p of prefs)$('#pref').add(new Option(p))
 refresh(Boolean($('input').value))
}
loadJapan().catch(e=>{console.error(e);refresh(false);notice('全国データを読み込めませんでした。東京都の追加分のみ表示しています。')})
