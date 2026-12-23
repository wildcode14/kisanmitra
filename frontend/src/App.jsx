import { useEffect, useMemo, useRef, useState } from 'react'

const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'
const fields = [
  ['N','Nitrogen (N)',0,160,'kg/ha'],['P','Phosphorus (P)',0,160,'kg/ha'],['K','Potassium (K)',0,230,'kg/ha'],
  ['temperature','Temperature',8,45,'°C'],['humidity','Humidity',5,100,'%'],['ph','Soil pH',3.5,9.5,'pH'],['rainfall','Rainfall',10,320,'mm']
]
const presets = {
  Rice:{N:80,P:47,K:40,temperature:23.7,humidity:82,ph:6.4,rainfall:236,crop:'rice'},
  Maize:{N:78,P:48,K:20,temperature:22.4,humidity:65,ph:6.2,rainfall:85,crop:'maize'},
  Banana:{N:100,P:82,K:50,temperature:27.4,humidity:80,ph:6.0,rainfall:105,crop:'banana'},
  Cotton:{N:118,P:46,K:20,temperature:24,humidity:80,ph:6.9,rainfall:80,crop:'cotton'},
}
const cropEmoji = {rice:'🌾',maize:'🌽',banana:'🍌',mango:'🥭',grapes:'🍇',apple:'🍎',orange:'🍊',papaya:'🧡',coconut:'🥥',coffee:'☕',watermelon:'🍉',muskmelon:'🍈',pomegranate:'❤️',cotton:'☁️',jute:'🧵'}

// Browser-side leaf analysis fallback. This guarantees a visible result even
// if the Python image endpoint is not running or an old backend is open.
async function analyzeLeafInBrowser(blob){
  const url = URL.createObjectURL(blob)
  try{
    const img = await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=url})
    const canvas=document.createElement('canvas'); const scale=Math.min(1,520/img.width)
    canvas.width=Math.max(1,Math.round(img.width*scale)); canvas.height=Math.max(1,Math.round(img.height*scale))
    const ctx=canvas.getContext('2d'); ctx.drawImage(img,0,0,canvas.width,canvas.height)
    const data=ctx.getImageData(0,0,canvas.width,canvas.height).data
    let total=0,green=0,yellow=0,brown=0,orange=0,dark=0,red=0
    for(let i=0;i<data.length;i+=16){ // sample every 4th pixel
      const r=data[i],g=data[i+1],b=data[i+2]
      const sat=Math.max(r,g,b)-Math.min(r,g,b)
      const leaf=!(r>228&&g>228&&b>228)&&sat>16
      if(!leaf) continue
      total++
      if(g>r+22&&g>b+8&&g>52) green++
      if(r>128&&g>118&&b<125&&Math.abs(r-g)<80) yellow++
      if(r>62&&r<190&&g>32&&g<128&&b<98&&r>g+18) brown++
      if(r>145&&g>65&&g<170&&b<95&&r>g+42) orange++
      if(r>105&&r>g+45&&r>b+45) red++
      if(r<98&&g<112&&b<88&&!(g>r+22)) dark++
    }
    if(!total) throw new Error('No leaf pixels found')
    const pct=v=>Math.round(v/total*1000)/10
    const shares={green:pct(green),yellow:pct(yellow),brown:pct(brown),orange_rust:pct(orange),red_patches:pct(red),dark_spots:pct(dark)}
    const lesion=Math.min(100,shares.brown+shares.dark_spots+shares.orange_rust*.8+shares.red_patches*.65)
    const health=Math.max(5,Math.min(99,Math.round(55+shares.green*.45-lesion*1.05-shares.yellow*.28)))
    let condition,confidence,action
    if(shares.orange_rust>=7){condition='Rust-like orange pustules';confidence=74;action='Isolate affected leaves, avoid overhead watering and confirm treatment with a local agriculture expert.'}
    else if(lesion>=16){condition='Leaf spot / blight-like damage';confidence=76;action='Remove heavily damaged leaves, improve airflow and drainage, and confirm before spraying.'}
    else if(shares.red_patches>=14){condition='Red patching — stress / disease pattern';confidence=72;action='Check nutrient stress, sun scorch and fungal infection. Photograph again in 48 hours to track spread.'}
    else if(shares.yellow>=26){condition='Yellowing — nutrient or water stress';confidence=70;action='Check nitrogen, irrigation and drainage. Confirm with a soil test before fertiliser.'}
    else if(health>=78){condition='Healthy-looking leaf';confidence=82;action='Continue monitoring and capture the same leaf after three days for comparison.'}
    else{condition='Mild leaf stress pattern';confidence=64;action='Monitor closely and capture a clearer close-up in daylight after 48 hours.'}
    return {condition,confidence,health_score:health,severity:lesion>=25||health<45?'High':lesion>=10||health<70?'Moderate':'Low',
      lesion_percent:Math.round(lesion*10)/10,colour_shares:shares,recommended_action:action,source:'On-device image analysis',
      disclaimer:'Screening result only. Confirm serious disease or treatment decisions with an agriculture expert.'}
  }finally{URL.revokeObjectURL(url)}
}


const TEXT={
 en:{advisory:'Advisory',leaf:'Leaf Doctor',twin:'Digital Twin',intelligence:'Intelligence',profiles:'Farm Profiles',scan:'Scan a Leaf',eyebrow:'Agricultural Intelligence Platform',hero1:'FARMING THAT',hero2:'REFUSES TO',hero3:'GUESS.',lead:'Soil, weather and leaf pictures become clear crop guidance — recommended crops, expected yield, disease screening, climate simulation and a practical action plan.',scanBtn:'📷 Scan Leaf Disease',plan:'Plan My Crop',records:'farm records analysed',crops:'crops supported',accuracy:'recommendation accuracy',groups:'growing profiles',recommended:'Recommended for your conditions',match:'match',expected:'quintal/acre expected',leafTitle:'Capture a leaf. See its health in seconds.',leafSub:'Use your camera or upload a clear close-up. KisanMitra scans colour patterns, estimates damaged area and tells you what to do next.',camera:'📷 Open Camera',capture:'Capture & Analyse',upload:'Upload Leaf Picture',report:'Leaf Health Report',health:'leaf health',confidence:'Confidence',damaged:'Damaged area',listen:'🔊 Listen to Advice',advisoryTitle:'Enter farm conditions. Get a clear plan.',generate:'Generate Advisory',futureTitle:'See tomorrow’s risk before it reaches your field.',sim:'Run Simulation',radar:'Refresh Radar'},
 hi:{advisory:'सलाह',leaf:'पत्ती डॉक्टर',twin:'डिजिटल ट्विन',intelligence:'बुद्धिमत्ता',profiles:'खेत प्रोफ़ाइल',scan:'पत्ती स्कैन करें',eyebrow:'कृषि बुद्धिमत्ता प्लेटफ़ॉर्म',hero1:'खेती जो',hero2:'अंदाज़ा लगाने से',hero3:'इनकार करे।',lead:'मिट्टी, मौसम और पत्ती की तस्वीर से स्पष्ट फसल सलाह — सही फसल, अपेक्षित उपज, रोग जांच, जलवायु सिमुलेशन और व्यावहारिक कार्य योजना।',scanBtn:'📷 पत्ती रोग स्कैन करें',plan:'मेरी फसल योजना',records:'खेत रिकॉर्ड विश्लेषण',crops:'समर्थित फसलें',accuracy:'सलाह सटीकता',groups:'खेती प्रोफ़ाइल',recommended:'आपकी परिस्थितियों के लिए सुझाव',match:'मेल',expected:'क्विंटल/एकड़ अपेक्षित',leafTitle:'पत्ती की तस्वीर लें। सेहत तुरंत देखें।',leafSub:'कैमरा या स्पष्ट पत्ती तस्वीर अपलोड करें। KisanMitra रंग पैटर्न, क्षतिग्रस्त क्षेत्र और अगला कदम बताएगा।',camera:'📷 कैमरा खोलें',capture:'तस्वीर लें और जांचें',upload:'पत्ती तस्वीर अपलोड करें',report:'पत्ती स्वास्थ्य रिपोर्ट',health:'पत्ती स्वास्थ्य',confidence:'विश्वास',damaged:'क्षतिग्रस्त क्षेत्र',listen:'🔊 सलाह सुनें',advisoryTitle:'खेत की जानकारी दें। स्पष्ट योजना पाएं।',generate:'सलाह बनाएं',futureTitle:'खेत में पहुंचने से पहले कल का जोखिम देखें।',sim:'सिमुलेशन चलाएं',radar:'रडार ताज़ा करें'},
 kn:{advisory:'ಸಲಹೆ',leaf:'ಎಲೆ ವೈದ್ಯ',twin:'ಡಿಜಿಟಲ್ ಟ್ವಿನ್',intelligence:'ಬುದ್ಧಿಮತ್ತೆ',profiles:'ಜಮೀನು ಪ್ರೊಫೈಲ್',scan:'ಎಲೆ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ',eyebrow:'ಕೃಷಿ ಬುದ್ಧಿಮತ್ತೆ ವೇದಿಕೆ',hero1:'ಊಹೆ ಮಾಡಲು',hero2:'ನಿರಾಕರಿಸುವ',hero3:'ಕೃಷಿ.',lead:'ಮಣ್ಣು, ಹವಾಮಾನ ಮತ್ತು ಎಲೆ ಚಿತ್ರದಿಂದ ಸ್ಪಷ್ಟ ಬೆಳೆ ಸಲಹೆ — ಸೂಕ್ತ ಬೆಳೆ, ನಿರೀಕ್ಷಿತ ಇಳುವರಿ, ರೋಗ ಪರೀಕ್ಷೆ, ಹವಾಮಾನ ಸಿಮ್ಯುಲೇಶನ್ ಮತ್ತು ಕಾರ್ಯ ಯೋಜನೆ.',scanBtn:'📷 ಎಲೆ ರೋಗ ಸ್ಕ್ಯಾನ್',plan:'ನನ್ನ ಬೆಳೆ ಯೋಜನೆ',records:'ಜಮೀನು ದಾಖಲೆ ವಿಶ್ಲೇಷಣೆ',crops:'ಬೆಂಬಲಿತ ಬೆಳೆಗಳು',accuracy:'ಸಲಹೆ ನಿಖರತೆ',groups:'ಬೆಳೆ ಪ್ರೊಫೈಲ್‌ಗಳು',recommended:'ನಿಮ್ಮ ಪರಿಸ್ಥಿತಿಗೆ ಶಿಫಾರಸು',match:'ಹೊಂದಾಣಿಕೆ',expected:'ಕ್ವಿಂಟಾಲ್/ಎಕರೆ ನಿರೀಕ್ಷೆ',leafTitle:'ಎಲೆ ಚಿತ್ರ ತೆಗೆಯಿರಿ. ಆರೋಗ್ಯ ತಕ್ಷಣ ನೋಡಿ.',leafSub:'ಕ್ಯಾಮೆರಾ ಬಳಸಿ ಅಥವಾ ಸ್ಪಷ್ಟ ಎಲೆ ಚಿತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ. KisanMitra ಬಣ್ಣ ಮಾದರಿ, ಹಾನಿಗೊಳಗಾದ ಭಾಗ ಮತ್ತು ಮುಂದಿನ ಕ್ರಮ ತಿಳಿಸುತ್ತದೆ.',camera:'📷 ಕ್ಯಾಮೆರಾ ತೆರೆಯಿರಿ',capture:'ಚಿತ್ರ ತೆಗೆದು ಪರೀಕ್ಷಿಸಿ',upload:'ಎಲೆ ಚಿತ್ರ ಅಪ್‌ಲೋಡ್',report:'ಎಲೆ ಆರೋಗ್ಯ ವರದಿ',health:'ಎಲೆ ಆರೋಗ್ಯ',confidence:'ವಿಶ್ವಾಸ',damaged:'ಹಾನಿಗೊಳಗಾದ ಭಾಗ',listen:'🔊 ಸಲಹೆ ಕೇಳಿ',advisoryTitle:'ಜಮೀನು ಮಾಹಿತಿ ನೀಡಿ. ಸ್ಪಷ್ಟ ಯೋಜನೆ ಪಡೆಯಿರಿ.',generate:'ಸಲಹೆ ರಚಿಸಿ',futureTitle:'ಜಮೀನಿಗೆ ತಲುಪುವ ಮೊದಲು ನಾಳೆಯ ಅಪಾಯ ನೋಡಿ.',sim:'ಸಿಮ್ಯುಲೇಶನ್ ಚಲಾಯಿಸಿ',radar:'ರೇಡಾರ್ ನವೀಕರಿಸಿ'}
}

export default function App(){
  const [lang,setLang]=useState('en'); const t=TEXT[lang]
  const [form,setForm]=useState({...presets.Rice,area_acres:2})
  const [result,setResult]=useState(null); const [metrics,setMetrics]=useState(null)
  const [clusters,setClusters]=useState([]); const [crops,setCrops]=useState(['rice','maize','banana','cotton'])
  const [loading,setLoading]=useState(false); const [error,setError]=useState(''); const [toast,setToast]=useState('')
  const [leafPreview,setLeafPreview]=useState(''); const [disease,setDisease]=useState(null)
  const [scanning,setScanning]=useState(false); const [leafError,setLeafError]=useState('')
  const [cameraOn,setCameraOn]=useState(false); const [scenario,setScenario]=useState('heatwave')
  const [simulation,setSimulation]=useState(null); const [radar,setRadar]=useState(null)
  const deckRef=useRef(null), videoRef=useRef(null), streamRef=useRef(null)

  useEffect(()=>{
    fetch(`${API}/api/metrics`).then(r=>r.json()).then(setMetrics).catch(()=>{})
    fetch(`${API}/api/clusters`).then(r=>r.json()).then(d=>setClusters(d.profiles||[])).catch(()=>{})
    fetch(`${API}/api/crops`).then(r=>r.json()).then(d=>setCrops(d.crops||[])).catch(()=>{})
    const io=new IntersectionObserver(es=>es.forEach(e=>e.isIntersecting&&e.target.classList.add('visible')),{threshold:.1})
    document.querySelectorAll('.reveal').forEach(el=>io.observe(el)); return ()=>io.disconnect()
  },[])

  const predict=async(e)=>{e?.preventDefault();setLoading(true);setError('')
    try{const r=await fetch(`${API}/api/predict`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(form)})
      if(!r.ok)throw new Error(); const d=await r.json(); setResult(d); setToast('Advisory generated'); runRadar(form)
      setTimeout(()=>document.getElementById('results')?.scrollIntoView({behavior:'smooth'}),80)
    }catch{setError('Advisory service is not reachable. Start the backend on port 8000 and try again.')}
    finally{setLoading(false);setTimeout(()=>setToast(''),2600)}}
  useEffect(()=>{predict()},[])

  const analyzeLeaf=async(blob)=>{
    setScanning(true);setLeafError('');setDisease(null)
    try{
      // Try server first with a short timeout; always fall back to browser analysis.
      const controller=new AbortController(); const timer=setTimeout(()=>controller.abort(),4500)
      try{
        const fd=new FormData();fd.append('file',blob,'leaf.jpg')
        const r=await fetch(`${API}/api/disease-analyze`,{method:'POST',body:fd,signal:controller.signal})
        clearTimeout(timer)
        if(!r.ok)throw new Error('server')
        const d=await r.json(); if(d.error)throw new Error(d.error)
        setDisease({...d,source:'KisanMitra image service'})
      }catch{
        clearTimeout(timer); setDisease(await analyzeLeafInBrowser(blob))
      }
      setToast('Leaf analysis complete')
    }catch{setLeafError('Could not analyse this picture. Try a clear, close-up leaf photo in daylight.')}
    finally{setScanning(false);setTimeout(()=>setToast(''),2600)}
  }
  const onLeafFile=file=>{if(!file)return;setLeafPreview(URL.createObjectURL(file));analyzeLeaf(file)}
  const startCamera=async()=>{try{const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});streamRef.current=stream;setCameraOn(true);setTimeout(()=>{if(videoRef.current)videoRef.current.srcObject=stream},80)}catch{setLeafError('Camera permission was denied. Upload a leaf picture instead.')}}
  const captureLeaf=()=>{const v=videoRef.current;if(!v)return;const c=document.createElement('canvas');c.width=v.videoWidth||640;c.height=v.videoHeight||480;c.getContext('2d').drawImage(v,0,0,c.width,c.height);setLeafPreview(c.toDataURL('image/jpeg'));c.toBlob(b=>b&&analyzeLeaf(b),'image/jpeg',.92);streamRef.current?.getTracks().forEach(t=>t.stop());setCameraOn(false)}
  const runSimulation=async()=>{setLoading(true);try{const r=await fetch(`${API}/api/simulate`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...form,scenario})});setSimulation(await r.json())}catch{setError('Simulation service is not reachable.')}finally{setLoading(false)}}
  const runRadar=async(payload=form)=>{try{const r=await fetch(`${API}/api/risk-radar`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});setRadar(await r.json())}catch{}}
  const speak=()=>{const text=disease?`${disease.condition}. Leaf health ${disease.health_score} percent. ${disease.recommended_action}`:result?`Recommended crop ${result.recommended_crops[0].crop}. ${result.advice.join(' ')}`:'Run an advisory first.';const u=new SpeechSynthesisUtterance(text);u.rate=.92;u.lang=lang==='kn'?'kn-IN':lang==='hi'?'hi-IN':'en-IN';speechSynthesis.speak(u)}
  const set=(k,v)=>setForm(f=>({...f,[k]:k==='crop'?v:Number(v)}))
  const suitability=result?.suitability_score||0
  const ring=useMemo(()=>({background:`conic-gradient(#16a34a ${suitability*3.6}deg,#e7f3df 0deg)`}),[suitability])

  return <div className="app"><div className="orb o1"/><div className="orb o2"/><div className="orb o3"/>
    <header className="nav"><a className="brand" href="#top"><span>🌱</span>Kisan<b>Mitra</b></a>
      <nav><a href="#advisory">{t.advisory}</a><a href="#disease">{t.leaf}</a><a href="#future">{t.twin}</a><a href="#intelligence">{t.intelligence}</a><a href="#profiles">{t.profiles}</a></nav><div className="langSwitch" aria-label="Language"><button className={lang==='kn'?'active':''} onClick={()=>setLang('kn')}>ಕನ್ನಡ</button><button className={lang==='hi'?'active':''} onClick={()=>setLang('hi')}>हिन्दी</button><button className={lang==='en'?'active':''} onClick={()=>setLang('en')}>English</button></div>
      <a className="navBtn" href="#disease">{t.scan} <span>↗</span></a></header>
    <main id="top">
      <section className="hero"><div className="heroText reveal visible">
        <p className="eyebrow">{t.eyebrow}</p>
        <h1>{t.hero1}<br/><span>{t.hero2}</span><br/>{t.hero3} <em>*</em></h1>
        <p className="lead">{t.lead}</p>
        <div className="heroBtns"><a href="#disease" className="primary">{t.scanBtn}</a><a href="#advisory" className="ghost">{t.plan}</a></div>
        <div className="stats">
          <div><strong>{metrics?.dataset_rows||'3,080'}</strong><span>{t.records}</span></div>
          <div><strong>{metrics?.crops||22}</strong><span>{t.crops}</span></div>
          <div><strong>{metrics?Math.round(metrics.classifier.accuracy*100)+'%':'90%'}</strong><span>{t.accuracy}</span></div>
          <div><strong>{metrics?.clustering.k||8}</strong><span>{t.groups}</span></div>
        </div></div>
        <div className="heroCard reveal visible"><div className="sun"/><div className="field"><i/><i/><i/><i/><i/></div>
          <div className="floatCard fc1">🌾 Yield Forecast<small>Expected harvest per acre</small></div>
          <div className="floatCard fc2">🍃 Leaf Doctor<small>Picture-based disease screening</small></div>
          <div className="floatCard fc3">🌍 Climate Twin<small>Heatwave · drought · flood simulation</small></div>
          <div className="heroResult"><span>{t.recommended}</span><strong>{result?`${cropEmoji[result.recommended_crops[0].crop]||'🌱'} ${result.recommended_crops[0].crop}`:'Analysing your farm…'}</strong><small>{result?`${result.recommended_crops[0].confidence}% ${t.match} · ${result.yield_quintal_per_acre} ${t.expected}`:'Connecting to advisory service'}</small></div>
        </div></section>

      <div className="ticker"><div>Soil Intelligence ✦ Leaf Disease Screening ✦ Yield Forecast ✦ Climate Simulation ✦ Risk Radar ✦ Smart Irrigation ✦ Soil Intelligence ✦ Leaf Disease Screening ✦ Yield Forecast ✦ Climate Simulation ✦ Risk Radar ✦ Smart Irrigation ✦</div></div>

      <section id="disease" className="section reveal visible">
        <div className="sectionHead"><p className="eyebrow">Leaf Doctor</p><h2>{t.leafTitle}</h2><p className="sectionSub">{t.leafSub}</p></div>
        <div className="diseaseGrid">
          <article className="panel cameraPanel">
            <div className="leafStage">
              {cameraOn?<video ref={videoRef} autoPlay playsInline className="leafMedia"/>:leafPreview?<img src={leafPreview} className="leafMedia" alt="Leaf being analysed"/>:<div className="leafPlaceholder">🍃<span>Your leaf picture will appear here</span></div>}
              {scanning&&<><div className="scanLine"/><div className="scanBadge">Scanning leaf…</div></>}
            </div>
            <div className="btnRow">
              {!cameraOn?<button className="primary" onClick={startCamera}>{t.camera}</button>:<button className="primary" onClick={captureLeaf}>{t.capture}</button>}
              <label className="uploadBtn">{t.upload}<input type="file" accept="image/*" hidden onChange={e=>onLeafFile(e.target.files[0])}/></label>
            </div>
            <p className="photoTip">Best result: one leaf filling the frame, daylight, no shadow, camera 20–30 cm away.</p>
          </article>
          <article className="panel diseaseResult" aria-live="polite">
            {scanning?<div className="scanningBox"><div className="spinner"/><h3>Analysing leaf patterns…</h3><p>Measuring healthy green, yellowing, spots, rust and damaged area.</p></div>
            :disease?<>
              <p className="mini">{t.report}</p><h3>{disease.condition}</h3>
              <div className="healthRow"><strong>{disease.health_score}%</strong><span>{t.health}</span><b className="severity">{disease.severity} severity</b></div>
              <div className="bar"><i style={{width:disease.health_score+'%'}}/></div>
              <p><b>{t.confidence}:</b> {disease.confidence}% · <b>{t.damaged}:</b> {disease.lesion_percent}%</p>
              {Object.entries(disease.colour_shares).map(([k,v])=><div className="rec" key={k}><span>{k.replaceAll('_',' ')}</span><div className="bar"><i style={{width:Math.min(100,v)+'%'}}/></div><b>{v}%</b></div>)}
              <p className="actionBox">🧑‍🌾 {disease.recommended_action}</p>
              <div className="btnRow"><button className="ghost" onClick={speak}>{t.listen}</button><span className="sourceTag">{disease.source}</span></div>
              <p className="disclaimer">{disease.disclaimer}</p>
            </>:<div className="emptyReport"><span>🍃</span><h3>Your report will appear here</h3><p>Capture or upload a leaf picture. The health score, damaged area, likely condition and next action will be shown immediately.</p>{leafError&&<p className="error">{leafError}</p>}</div>}
          </article>
        </div>
      </section>

      <section id="advisory" className="section reveal">
        <div className="sectionHead"><p className="eyebrow">Crop Advisory</p><h2>{t.advisoryTitle}</h2></div>
        <div className="presetRow">{Object.keys(presets).map(name=><button key={name} onClick={()=>setForm(f=>({...f,...presets[name]}))}>{name} profile</button>)}</div>
        <form className="panel formPanel" onSubmit={predict}><div className="formGrid">
          {fields.map(([key,label,min,max,unit])=><label key={key} className="sliderField"><span>{label}<b>{form[key]} {unit}</b></span>
            <input type="range" min={min} max={max} step={key==='ph'||key==='temperature'?.1:1} value={form[key]} onChange={e=>set(key,e.target.value)}/>
            <input type="number" min={min} max={max} step="any" value={form[key]} onChange={e=>set(key,e.target.value)}/></label>)}
          <label className="selectField"><span>Crop you plan to grow</span><select value={form.crop} onChange={e=>set('crop',e.target.value)}>{crops.map(c=><option key={c} value={c}>{cropEmoji[c]||'🌱'} {c}</option>)}</select></label>
          <label className="selectField"><span>Farm area (acres)</span><input type="number" min=".1" step=".1" value={form.area_acres} onChange={e=>set('area_acres',e.target.value)}/></label>
        </div>{error&&<p className="error">{error}</p>}<button className="primary big" disabled={loading}>{loading?'Analysing…':t.generate}</button></form>
      </section>

      {result&&<section id="results" className="section reveal visible">
        <div className="sectionHead"><p className="eyebrow">Your Farm Report</p><h2>What your conditions say</h2></div>
        <div className="resultGrid">
          <article className="panel scorePanel"><div className="ring" style={ring}><div><strong>{suitability}%</strong><span>suitability</span></div></div><h3>{cropEmoji[result.selected_crop]||'🌱'} {result.selected_crop}</h3><p>Match between your farm conditions and this crop’s ideal profile.</p></article>
          <article className="panel"><p className="mini">Expected Yield</p><h3 className="bigNum">{result.yield_quintal_per_acre}<small> quintal/acre</small></h3><p>Estimated total for {result.area_acres} acres: <b>{result.total_yield_quintal} quintal</b></p><div className="bar"><i style={{width:Math.min(100,result.yield_quintal_per_acre)+'%'}}/></div></article>
          <article className="panel"><p className="mini">Growing Profile</p><h3>{result.cluster.name}</h3><p>Farms like yours commonly grow: {result.cluster.top_crops.map(x=>x.crop).join(', ')}.</p></article>
        </div>
        <div className="resultGrid two">
          <article className="panel"><h3>Best crop matches</h3>{result.recommended_crops.map((r,i)=><div className="rec" key={r.crop}><span>{i+1}. {cropEmoji[r.crop]||'🌱'} {r.crop}</span><div className="bar"><i style={{width:r.confidence+'%'}}/></div><b>{r.confidence}%</b></div>)}</article>
          <article className="panel"><h3>Practical next steps</h3><ul className="advice">{result.advice.map(a=><li key={a}>{a}</li>)}</ul><button className="ghost" onClick={speak}>🔊 Listen</button></article>
        </div>
      </section>}

      <section id="future" className="section reveal">
        <div className="sectionHead"><p className="eyebrow">Future-Ready Farming</p><h2>{t.futureTitle}</h2></div>
        <div className="resultGrid two">
          <article className="panel twinPanel"><h3>🌍 Climate Digital Twin</h3><p>Test the same farm under heatwave, drought, flood or future climate conditions.</p>
            <div className="btnRow">{[['heatwave','Heatwave'],['drought','Drought'],['flood','Heavy Rain'],['future2035','2035 Climate']].map(([v,l])=><button key={v} className={scenario===v?'chip active':'chip'} onClick={()=>setScenario(v)}>{l}</button>)}</div>
            <button className="primary" onClick={runSimulation}>{t.sim}</button>
            {simulation&&<div className="simResult"><h4>{simulation.scenario}</h4><p>Expected yield change: <b className={simulation.yield_change_percent<0?'neg':'pos'}>{simulation.yield_change_percent}%</b></p><p>Crop suitability change: <b>{simulation.suitability_change} points</b></p><p>Best crop under this scenario: <b>{simulation.future.recommended_crops[0].crop}</b></p></div>}
          </article>
          <article className="panel radarPanel"><h3>🛰️ Farm Risk Radar</h3><p>Drought, waterlogging, disease, nutrient and heat risk — with a seven-day action plan.</p>
            <button className="primary" onClick={()=>runRadar()}>{t.radar}</button>
            {radar&&<><p className="topRisk">Highest risk: {radar.top_risk} · Overall {radar.overall_risk}%</p>{Object.entries(radar.risks).map(([k,v])=><div className="rec" key={k}><span>{k}</span><div className="bar"><i style={{width:v+'%'}}/></div><b>{v}%</b></div>)}<ol className="plan">{radar.action_plan_7_day.map(x=><li key={x}>{x}</li>)}</ol></>}
          </article>
        </div>
      </section>

      <section id="intelligence" className="section reveal">
        <div className="sectionHead"><p className="eyebrow">How KisanMitra Thinks</p><h2>Three intelligence engines, one farmer answer.</h2></div>
        <div className="modelGrid">
          <article className="modelCard green"><span>01</span><h3>Yield Forecast</h3><p>Estimates harvest from soil nutrients, weather and crop conditions.</p><strong>{metrics?`Model quality R² ${metrics.regressor.r2}`:'Live model'}</strong><small>Average error {metrics?.regressor.mae||'—'} quintal/acre</small></article>
          <article className="modelCard orange"><span>02</span><h3>Crop Match</h3><p>Ranks suitable crops and shows confidence instead of forcing one answer.</p><strong>{metrics?`${Math.round(metrics.classifier.accuracy*100)}% accuracy`:'Live model'}</strong><small>22 crops · top three matches</small></article>
          <article className="modelCard purple"><span>03</span><h3>Farm Profiles</h3><p>Groups similar farms so guidance fits local growing conditions.</p><strong>{metrics?`${metrics.clustering.k} profiles discovered`:'Live model'}</strong><small>Profile quality {metrics?.clustering.silhouette||'—'}</small></article>
        </div>
      </section>

      <section id="profiles" className="section reveal">
        <div className="sectionHead row"><div><p className="eyebrow">Growing Profiles</p><h2>Farms grouped by real conditions</h2></div><div className="arrows"><button onClick={()=>deckRef.current?.scrollBy({left:-340,behavior:'smooth'})}>←</button><button onClick={()=>deckRef.current?.scrollBy({left:340,behavior:'smooth'})}>→</button></div></div>
        <div className="deck" ref={deckRef}>{clusters.map(c=><article className="clusterCard" key={c.cluster}><span className="badge">Profile {c.cluster+1}</span><h3>{c.name}</h3><p>{c.count} similar farm records</p>
          <div className="avgGrid">{Object.entries(c.averages).map(([k,v])=><div key={k}><span>{k}</span><b>{v}</b></div>)}</div>
          <p className="topCrops">Common crops: {c.top_crops.map(x=>`${x.crop} ${x.share}%`).join(' · ')}</p></article>)}</div>
        <div className="ethics panel"><h3>Responsible guidance</h3><p>KisanMitra supports decisions; it does not replace soil testing, local weather advice or an agriculture expert. Confirm serious disease, fertiliser and pesticide decisions before acting.</p></div>
      </section>
    </main>
    <footer><b>KisanMitra</b> · Agricultural intelligence for better harvests</footer>
    {toast&&<div className="toast">✅ {toast}</div>}
  </div>
}
