const methodSelect=document.getElementById('method');
const soilSelect=document.getElementById('soil');
const recommendationCard=document.getElementById('recommendationCard');
const components=document.getElementById('components');
const hardwareTable=document.getElementById('hardwareTable');
let allRows=[];
const soilField='soil_type';
const dataStatus=document.getElementById('dataStatus');
const money=n=>'₹'+Math.round(n).toLocaleString('en-IN');
const hardware={
 Linear:{tier:'Balanced · recommended baseline',cost:'₹18,000–22,000 (project reference estimate)',reason:'Linear interpolation is the project’s recommended starting method. The four-zone configuration is a practical prototype baseline; validate it with field measurements.',calibration:'Calibrate each capacitive probe using local soil samples and establish crop-specific moisture thresholds.',items:[
  ['ESP32 DevKit development board','Main controller for sensor reading and node logic','1','₹450–800','₹450–800','Controller'],
  ['Capacitive soil-moisture probe','Measures relative soil moisture; calibrate in the target soil','4','₹250–450','₹1,000–1,800','Sensor'],
  ['LoRa SX1276 module','Long-range radio link between field nodes and gateway','5','₹500–900','₹2,500–4,500','Communication'],
  ['BME280 environment sensor','Measures air temperature, humidity and pressure','1','₹250–500','₹250–500','Sensor'],
  ['DS18B20 temperature probe','Waterproof digital temperature measurement','1','₹100–200','₹100–200','Sensor'],
  ['Water flow sensor','Measures water flow for monitoring and verification','1','₹350–800','₹350–800','Monitoring'],
  ['Water-line pressure sensor','Monitors pressure in the irrigation line','1','₹500–1,200','₹500–1,200','Monitoring'],
  ['12 V normally-closed solenoid valve','Zone-wise water isolation; driver circuit required','4','₹500–1,000','₹2,000–4,000','Actuator'],
  ['Solar panel + charge controller + battery','Off-grid power option; size to actual load and sunlight','1 set','₹2,500–4,500','₹2,500–4,500','Power'],
  ['IP65 weather-resistant enclosure','Protects controller/electronics from dust and splashes','5','₹250–500','₹1,250–2,500','Protection'],
  ['DC-DC regulator and protection','Stable regulated supply for controller and sensors','5','₹100–250','₹500–1,250','Power'],
  ['Cables, glands, connectors and mounting','Field wiring and installation accessories','1 lot','₹500–1,000','₹500–1,000','Accessories']
 ]},
 Piecewise:{tier:'Balanced · zone-upgrade configuration',cost:'₹18,000–22,000 (project reference estimate)',reason:'Piecewise interpolation can be evaluated across locally different sections. Add boundary probes only where field measurements show that extra sampling is useful; this mapping is an engineering proposal, not a proven optimum.',calibration:'Calibrate each zone separately and compare readings near transitions between adjacent sections.',items:null},
 Lagrange:{tier:'Advanced · higher-resolution sensing',cost:'₹30,000–40,000 (project reference estimate)',reason:'Higher-order interpolation is a reason to evaluate denser, better-calibrated measurements. The source project does not experimentally prove that this hardware tier is optimal for Lagrange.',calibration:'Use reference soil samples to calibrate each probe and check for unrealistic overshoot between measured points.',items:null}
};
const cloneItems=(method)=>{
 let a=hardware.Linear.items.map(x=>[...x]);
 if(method==='Piecewise'){
   a.find(x=>x[0]==='Capacitive soil-moisture probe')[2]='6';
   a.find(x=>x[0]==='Capacitive soil-moisture probe')[4]='₹1,500–2,700';
   a.find(x=>x[0]==='LoRa SX1276 module')[2]='7';
   a.find(x=>x[0]==='LoRa SX1276 module')[4]='₹3,500–6,300';
 } else if(method==='Lagrange'){
   let p=a.find(x=>x[0]==='Capacitive soil-moisture probe');
   p[0]='Field-grade FDR/TDR soil-moisture probe';p[1]='Higher-grade dielectric moisture measurement; requires soil-specific calibration';p[3]='₹2,500–6,000';p[4]='₹10,000–24,000';
   a.find(x=>x[0]==='LoRa SX1276 module')[2]='7';
   a.find(x=>x[0]==='LoRa SX1276 module')[4]='₹3,500–6,300';
   a.push(['Additional calibration/reference kit','Reference measurements for checking probe accuracy','1 lot','₹1,000–2,500','₹1,000–2,500','Calibration']);
 }
 a.push(['Optional pump (not specified as a fixed project component)','Select only after checking source, head, flow and irrigation layout','Optional','₹1,500–4,000','₹1,500–4,000','Optional']);
 a.push(['Optional filter, mainline and drip laterals','Hydraulic distribution items; size to field layout','Optional set','₹1,500–3,500','₹1,500–3,500','Optional']);
 return a;
};
function soilNote(soil){return ({Clay:'Clay may retain water for longer; compare sensor readings with field-capacity references.',Sandy:'Sandy soil can drain faster; validate sampling frequency and thresholds in the field.','Clay Loam':'Calibrate by zone because texture and water retention can vary.','Sandy Loam':'Validate readings against local samples and crop-stage needs.',Loam:'Establish local field-capacity and wilting-point references.','Silty Loam':'Confirm the soil classification and calibrate using local samples.'})[soil]||'Confirm soil classification with field sampling.';}
function updateRecommendation(){
 const method=methodSelect.value, soil=soilSelect.value, r=hardware[method];
 recommendationCard.innerHTML=`<div class="rec-top"><div><div class="rec-label">Suggested starting configuration</div><h3>${r.tier}</h3><div class="muted">${method} interpolation · ${soil} soil</div></div></div><p class="reason">${r.reason}</p><div class="calibration"><b>Soil guidance:</b> ${r.calibration} ${soilNote(soil)}</div>`;
 const items=cloneItems(method);
 const base=[['Controller','ESP32 development board'],['Soil moisture sensing',method==='Lagrange'?'Field-grade FDR/TDR probes (or calibrated capacitive probes)':'Capacitive probes; one per zone, with extra boundary probes for Piecewise'],['Communication','LoRa SX1276 radio modules'],['Environment','BME280 and DS18B20'],['Water monitoring','Flow meter and pressure sensor'],['Actuation','12 V normally-closed valves (driver stage required)'],['Power and protection','Solar supply option, regulated DC power, IP65 enclosures']];
 components.innerHTML=base.map(([k,v])=>`<div class="component"><span>${k}</span><b>${v}</b></div>`).join('');
 document.getElementById('costSummary').innerHTML=`<div class="cost-summary-main"><div><span class="rec-label">Selected method · ${method} interpolation</span><h3>${r.cost}</h3><p class="muted">Project reference estimate · ${soil} soil selected</p></div><div class="cost-summary-side"><b>Pricing notes</b><span>Indicative India-market ranges</span><span>Optional pump and drip-line items listed separately</span></div></div>`;
 hardwareTable.innerHTML=`<div class="table-scroll"><table><thead><tr><th>Component</th><th>Purpose / key detail</th><th>Qty</th><th>Indicative unit price</th><th>Estimated line total</th></tr></thead><tbody>${items.map(x=>`<tr><td><b>${x[0]}</b><small class="kind">${x[5]}</small></td><td>${x[1]}</td><td>${x[2]}</td><td>${x[3]}</td><td><b>${x[4]}</b></td></tr>`).join('')}</tbody></table></div><p class="note">Prices are broad illustrative India-market planning ranges, not live quotations. The project reference budget is summarized immediately above; optional pump and drip-line items are separate. Confirm exact specifications, quantities, taxes, shipping and supplier rates before procurement.</p>`;
 document.getElementById('selectedMethod').textContent=method;
}
function setStatus(text){
 if(dataStatus)dataStatus.innerHTML=`<span class="dot"></span> ${text}`;
}
function filteredRows(){return allRows.filter(r=>soilSelect.value==='All'||r[soilField]===soilSelect.value);}
function updateDataset(){
 const rows=filteredRows();
 const valid=rows.filter(r=>[r.soil_moisture,r.environment_temperature,r.environment_humidity].every(v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))));
 const avg=k=>valid.length?valid.reduce((s,r)=>s+Number(r[k]),0)/valid.length:0;
 document.getElementById('records').textContent=rows.length.toLocaleString('en-IN');
 document.getElementById('moisture').textContent=valid.length?avg('soil_moisture').toFixed(1)+'%':'—';
 document.getElementById('temperature').textContent=valid.length?avg('environment_temperature').toFixed(1)+'°C':'—';
 document.getElementById('humidity').textContent=valid.length?avg('environment_humidity').toFixed(1)+'%':'—';
}
async function fetchSupabaseRows(url,anonKey){
 const pageSize=1000;
 const rows=[];
 for(let offset=0;;offset+=pageSize){
  const endpoint=`${url}/rest/v1/sensor_readings?select=entry_id,soil_type,soil_moisture,environment_temperature,environment_humidity&order=entry_id.asc`;
  const headers={
   apikey:anonKey,
   Range:`${offset}-${offset+pageSize-1}`,
   'Range-Unit':'items'
  };
  if(anonKey.startsWith('eyJ'))headers.Authorization=`Bearer ${anonKey}`;
  const res=await fetch(endpoint,{headers});
  if(!res.ok){
   const detail=await res.text();
   throw new Error(`Supabase query failed (${res.status}): ${detail}`);
  }
  const page=await res.json();
  rows.push(...page);
  if(page.length<pageSize)break;
 }
 return rows;
}
async function loadData(){
 try{
  const cfg=window.AGROSMART_SUPABASE||{};
  const url=(cfg.url||'').replace(/\/+$/,'');
  const anonKey=cfg.anonKey||'';
  if(!url||!anonKey||anonKey==='YOUR_SUPABASE_ANON_KEY'){
   setStatus('Supabase key needed');
   throw new Error('Set your Supabase anon public key in web/config.js.');
  }
  allRows=await fetchSupabaseRows(url,anonKey);
  const soils=[...new Set(allRows.map(r=>r[soilField]).filter(Boolean))].sort();
  soilSelect.innerHTML='<option>All</option>'+soils.map(s=>`<option>${s}</option>`).join('');
  soilSelect.value='All';
  setStatus('Supabase connected');
  updateDataset();
 }catch(e){
  if(dataStatus&&dataStatus.textContent.includes('Connecting'))setStatus('Supabase error');
  console.error(e);
 }
}
methodSelect.addEventListener('change',updateRecommendation);
soilSelect.addEventListener('change',()=>{updateRecommendation();updateDataset();});
const navLinks=[...document.querySelectorAll('.sidebar .nav')];
function setActiveNav(hash){
 navLinks.forEach(a=>a.classList.toggle('active',a.getAttribute('href')===hash));
}
let lockScrollSpyUntil=0;
navLinks.forEach(a=>a.addEventListener('click',()=>{
 lockScrollSpyUntil=Date.now()+600;
 setActiveNav(a.getAttribute('href'));
}));
const sectionIds=['#overview','#recommendation','#hardware'];
window.addEventListener('scroll',()=>{
 if(Date.now()<lockScrollSpyUntil)return;
 if(window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-20){setActiveNav('#hardware');return;}
 let current='#overview';
 for(const id of sectionIds){
  const el=document.querySelector(id);
  if(el&&el.getBoundingClientRect().top<=140)current=id;
 }
 setActiveNav(current);
},{passive:true});
if(location.hash&&sectionIds.includes(location.hash))setActiveNav(location.hash);
updateRecommendation();loadData();
