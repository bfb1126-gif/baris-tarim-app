import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, addDoc, query, orderBy, onSnapshot, deleteDoc, doc, updateDoc, serverTimestamp, limit } from 'firebase/firestore';
// DÜZELTME: 'X' ikonu ve diğerleri eklendi. Beyaz ekran sorunu çözüldü.
import { Users, Banknote, Truck, AlertTriangle, Calendar, Search, Activity, Minus, Sprout, Share, PlusSquare, LogOut, ChevronRight, Plus, Trash2, Sparkles, TrendingDown, X, ShieldCheck, Clock } from 'lucide-react';

// --- FIREBASE AYARLARI ---
const firebaseConfig = {
  apiKey: "AIzaSyBeuR2XCfpPUkk9OnEL_Oa4u5Uo4qalZ2w",
  authDomain: "baristarim-69c23.firebaseapp.com",
  projectId: "baristarim-69c23",
  storageBucket: "baristarim-69c23.firebasestorage.app",
  messagingSenderId: "937099987128",
  appId: "1:937099987128:web:a480c3ff8f68dc39c54c4d"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// --- GÜVENLİ HAFIZA ---
const safeStorage = {
  getItem: (key) => { try { return localStorage.getItem(key); } catch (e) { return null; } },
  setItem: (key, value) => { try { localStorage.setItem(key, value); } catch (e) { console.log("Storage writing blocked", e); } },
  removeItem: (key) => { try { localStorage.removeItem(key); } catch (e) { } }
};

// --- GİRİŞ EKRANI ---
function LoginScreen({ onLogin }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const handleLogin = (e) => {
    e.preventDefault();
    const cleanCode = code.trim().toLowerCase().replace(/\s/g, '');
    if (cleanCode.length < 3) { setError('Geçerli bir kod giriniz.'); return; }
    onLogin(cleanCode);
  };
  return (
    <div className="flex flex-col h-screen bg-white items-center justify-center p-6">
      <div className="w-24 h-24 bg-black rounded-3xl flex items-center justify-center mb-6 shadow-xl"><Sprout size={48} className="text-white" /></div>
      <h1 className="text-3xl font-extrabold text-gray-900 mb-2">Barış Tarım</h1>
      <p className="text-gray-500 mb-8 text-center">Firma kodunuzu giriniz.</p>
      <form onSubmit={handleLogin} className="w-full max-w-xs space-y-4">
        <input type="password" className="w-full bg-gray-100 p-4 rounded-2xl font-bold text-lg text-center outline-none focus:ring-2 focus:ring-black/10 transition-all" placeholder="Kodu Giriniz" value={code} onChange={(e) => setCode(e.target.value)} />
        {error && <p className="text-red-500 text-sm text-center font-medium">{error}</p>}
        <button type="submit" className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold text-lg shadow-lg active:scale-95 transition-transform">Giriş Yap</button>
      </form>
      <p className="mt-8 text-xs text-gray-400">Güvenli Bulut Sistemi v2.2</p>
    </div>
  );
}

// --- ANA UYGULAMA ---
export default function App() {
  const [user, setUser] = useState(null);
  const [sharedId, setSharedId] = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [showInstallPrompt, setShowInstallPrompt] = useState(false);
  const [showAI, setShowAI] = useState(false);
  
  const [transactions, setTransactions] = useState([]);
  const [checks, setChecks] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [expenses, setExpenses] = useState([]);

  useEffect(() => {
    const initAuth = async () => { try { await signInAnonymously(auth); } catch (error) { console.error("Auth Error:", error); } };
    initAuth();
    const savedCode = safeStorage.getItem('baris_code');
    if(savedCode) setSharedId(savedCode);
    onAuthStateChanged(auth, (u) => { setUser(u); setLoading(false); });
    const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    const isStandalone = window.navigator.standalone || window.matchMedia('(display-mode: standalone)').matches;
    if (isIos && !isStandalone) setTimeout(() => setShowInstallPrompt(true), 3000);
  }, []);

  const handleLogin = (c) => { safeStorage.setItem('baris_code', c); setSharedId(c); };
  const handleLogout = () => { safeStorage.removeItem('baris_code'); setSharedId(null); setTransactions([]); setChecks([]); setInventory([]); setVehicles([]); setExpenses([]); };

  useEffect(() => {
    if(!user || !sharedId) return;
    const path = `artifacts/baristarim-v1/users/${sharedId}`;
    
    const unsubTrans = onSnapshot(query(collection(db, `${path}/transactions`), orderBy('date', 'desc'), limit(50)), (s) => setTransactions(s.docs.map(d => ({id:d.id, ...d.data()}))));
    const unsubChecks = onSnapshot(query(collection(db, `${path}/checks`), orderBy('dueDate', 'asc')), (s) => setChecks(s.docs.map(d => ({id:d.id, ...d.data()}))));
    const unsubVehicles = onSnapshot(query(collection(db, `${path}/vehicles`)), (s) => setVehicles(s.docs.map(d => ({id:d.id, ...d.data()}))));
    const unsubInventory = onSnapshot(query(collection(db, `${path}/inventory`), orderBy('itemName', 'asc')), (s) => setInventory(s.docs.map(d => ({id:d.id, ...d.data()}))));
    const unsubExpenses = onSnapshot(query(collection(db, `${path}/expenses`), orderBy('date', 'desc'), limit(50)), (s) => setExpenses(s.docs.map(d => ({id:d.id, ...d.data()}))));
    
    return () => { unsubTrans(); unsubChecks(); unsubVehicles(); unsubInventory(); unsubExpenses(); };
  }, [user, sharedId]);

  const balances = useMemo(() => {
    const b = {};
    transactions.forEach(t => {
      if(!b[t.customerName]) b[t.customerName] = { total: 0, last: t.date };
      b[t.customerName].total += (t.type === 'debt' ? t.amount : -t.amount);
    });
    return Object.entries(b).map(([n,d]) => ({name:n, ...d})).sort((a,b)=>b.total-a.total);
  }, [transactions]);

  const totalReceivables = balances.reduce((acc,c) => acc + c.total, 0);
  const pendingChecks = checks.filter(c=>c.status==='pending').reduce((acc,c)=>acc+c.amount, 0);
  const totalExpenses = expenses.reduce((acc,e) => acc + parseFloat(e.amount), 0);

  const formatCurrency = (a) => new Intl.NumberFormat('tr-TR', {style:'currency', currency:'TRY'}).format(a);
  const getDays = (d) => { if(!d) return 0; return Math.ceil((new Date(d) - new Date()) / (86400000)); };

  if(loading) return <div className="h-screen flex items-center justify-center text-gray-400 font-bold animate-pulse">Yükleniyor...</div>;
  if(!sharedId) return <LoginScreen onLogin={handleLogin} />;

  return (
    <div className="flex flex-col h-screen bg-gray-100 font-sans text-gray-900 select-none">
      {/* ÜST BAR */}
      <div className="bg-white/80 backdrop-blur-md border-b pt-12 pb-3 px-5 sticky top-0 z-20 flex justify-between items-end shadow-sm">
        <div><p className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">Firma: {sharedId}</p><h1 className="text-2xl font-extrabold text-gray-900">Barış Tarım</h1></div>
        <div className="text-right"><button onClick={handleLogout} className="text-[10px] text-gray-400 flex items-center justify-end w-full hover:text-red-500 transition-colors mb-1"><LogOut size={12} className="mr-1"/> Çıkış</button><p className="text-lg font-bold text-blue-600">{formatCurrency(totalReceivables + pendingChecks)}</p></div>
      </div>

      {/* İÇERİK */}
      <div className="flex-1 overflow-y-auto p-4 pb-28 space-y-4">
        {activeTab === 'dashboard' && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
             <div className="grid grid-cols-2 gap-3">
               <div onClick={()=>setActiveTab('cari')} className="bg-white p-4 rounded-2xl shadow-sm active:scale-95 transition-transform border border-gray-100"><div className="flex items-center gap-2 text-gray-400 mb-2"><Users size={16}/><span className="text-[10px] font-bold uppercase">ALACAKLAR</span></div><p className="text-xl font-bold text-green-600">{formatCurrency(totalReceivables)}</p></div>
               <div onClick={()=>setActiveTab('gider')} className="bg-white p-4 rounded-2xl shadow-sm active:scale-95 transition-transform border border-gray-100"><div className="flex items-center gap-2 text-gray-400 mb-2"><TrendingDown size={16}/><span className="text-[10px] font-bold uppercase">GİDERLER</span></div><p className="text-xl font-bold text-red-500">{formatCurrency(totalExpenses)}</p></div>
             </div>
             {inventory.filter(i=>i.quantity<=i.criticalLevel).length > 0 && (
               <div onClick={()=>setActiveTab('stok')} className="bg-white p-4 rounded-2xl shadow-sm border-l-4 border-red-500"><h3 className="text-red-600 font-bold text-sm mb-3 flex items-center"><AlertTriangle size={16} className="mr-2"/> Kritik Stok</h3><div className="space-y-2">{inventory.filter(i=>i.quantity<=i.criticalLevel).map(i=>(<div key={i.id} className="flex justify-between text-xs py-1 border-b border-gray-50 last:border-0"><span className="font-medium">{i.itemName}</span><span className="font-bold text-red-500">{i.quantity} {i.unit}</span></div>))}</div></div>
             )}
             {checks.filter(c=>c.status==='pending' && getDays(c.dueDate)<=15).length > 0 && (
               <div onClick={()=>setActiveTab('cekler')} className="bg-white p-4 rounded-2xl shadow-sm border-l-4 border-orange-500"><h3 className="text-orange-600 font-bold text-sm mb-3 flex items-center"><Calendar size={16} className="mr-2"/> Yaklaşan Ödemeler</h3><div className="space-y-2">{checks.filter(c=>c.status==='pending' && getDays(c.dueDate)<=15).map(c=>(<div key={c.id} className="flex justify-between text-xs py-2 border-b border-gray-50 last:border-0"><span className="font-medium">{c.source}</span><span className="font-bold text-orange-600">{getDays(c.dueDate)} Gün Kaldı</span></div>))}</div></div>
             )}
          </div>
        )}
        {activeTab === 'cari' && <CariView txs={transactions} bals={balances} userId={sharedId} formatCurrency={formatCurrency} />}
        {activeTab === 'cekler' && <CheckView checks={checks} userId={sharedId} formatCurrency={formatCurrency} />}
        {activeTab === 'stok' && <InventoryView items={inventory} userId={sharedId} />}
        {activeTab === 'gider' && <ExpenseView expenses={expenses} userId={sharedId} formatCurrency={formatCurrency} />}
        {activeTab === 'araclar' && <VehicleView vehicles={vehicles} userId={sharedId} />}
      </div>

      {/* ALT MENÜ (DÜZELTİLDİ: Araçlar en sağa alındı) */}
      <div className="bg-white/90 backdrop-blur-xl border-t flex justify-around pb-8 pt-3 fixed bottom-0 w-full z-30">
        <NavBtn active={activeTab==='dashboard'} onClick={()=>setActiveTab('dashboard')} icon={<Activity size={24}/>} label="Özet"/>
        <NavBtn active={activeTab==='cari'} onClick={()=>setActiveTab('cari')} icon={<Users size={24}/>} label="Cari"/>
        <div className="w-12"></div>
        <button onClick={()=>setShowAI(true)} className="absolute -top-6 left-1/2 transform -translate-x-1/2 bg-black text-white p-4 rounded-full shadow-xl border-4 border-gray-100 active:scale-95 transition-transform animate-bounce-slow"><Sparkles size={28}/></button>
        <NavBtn active={activeTab==='gider'} onClick={()=>setActiveTab('gider')} icon={<TrendingDown size={24}/>} label="Gider"/>
        <NavBtn active={activeTab==='araclar'} onClick={()=>setActiveTab('araclar')} icon={<Truck size={24}/>} label="Araçlar"/>
      </div>

      {/* YAPAY ZEKA ASİSTANI MODALI (DÜZELTİLDİ: X Tuşu çalışıyor) */}
      {showAI && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl animate-in zoom-in-95">
            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center gap-2"><div className="bg-purple-100 p-2 rounded-full"><Sparkles size={20} className="text-purple-600"/></div><h3 className="font-bold text-lg">Barış Asistan</h3></div>
              <button onClick={()=>setShowAI(false)}><X size={24} className="text-gray-400"/></button>
            </div>
            <div className="space-y-4">
              <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100">
                <p className="text-xs text-gray-500 font-bold uppercase mb-2">Finansal Özet</p>
                <div className="flex justify-between text-sm mb-1"><span>Toplam Alacak:</span><span className="font-bold text-green-600">{formatCurrency(totalReceivables)}</span></div>
                <div className="flex justify-between text-sm mb-1"><span>Bekleyen Çekler:</span><span className="font-bold text-blue-600">{formatCurrency(pendingChecks)}</span></div>
                <div className="flex justify-between text-sm mb-2"><span>Toplam Gider:</span><span className="font-bold text-red-500">-{formatCurrency(totalExpenses)}</span></div>
                <div className="border-t pt-2 flex justify-between font-bold text-lg"><span>Net Durum:</span><span>{formatCurrency(totalReceivables + pendingChecks - totalExpenses)}</span></div>
              </div>
              
              <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100">
                <p className="text-xs text-blue-500 font-bold uppercase mb-2">Tahsilat Mesajı Oluştur</p>
                <p className="text-sm text-gray-700 italic">"Sayın müşterimiz, Barış Tarım olarak cari hesap bakiyenizi hatırlatmak isteriz. Ödeme planınızı bekliyoruz, iyi çalışmalar."</p>
                <button className="w-full mt-3 bg-blue-600 text-white py-2 rounded-xl text-xs font-bold active:scale-95">Kopyala</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* İNDİRME UYARISI */}
      {showInstallPrompt && (
        <div className="fixed bottom-0 w-full bg-white p-6 pb-12 rounded-t-3xl shadow-[0_-10px_40px_rgba(0,0,0,0.1)] z-50 animate-in slide-in-from-bottom duration-500">
           <div className="flex justify-between mb-4"><h3 className="font-bold text-lg">Uygulamayı İndir</h3><button onClick={()=>setShowInstallPrompt(false)} className="bg-gray-100 p-1 rounded-full"><X size={20}/></button></div>
           <div className="space-y-2"><div className="flex items-center gap-3 text-blue-700 bg-blue-50 p-3 rounded-xl text-sm font-bold"><Share size={20}/> 1. Paylaş'a basın</div><div className="flex items-center gap-3 text-blue-700 bg-blue-50 p-3 rounded-xl text-sm font-bold"><PlusSquare size={20}/> 2. Ana Ekrana Ekle</div></div>
        </div>
      )}
    </div>
  );
}

// --- ALT BİLEŞENLER ---
function NavBtn({active, onClick, icon, label}) { return (<button onClick={onClick} className={`flex flex-col items-center w-full transition-colors duration-200 ${active?'text-blue-600':'text-gray-400 hover:text-gray-600'}`}>{icon}<span className="text-[10px] font-bold mt-1">{label}</span></button>) }

function ExpenseView({expenses, userId, formatCurrency}) {
  const [modal, setModal] = useState(false);
  return (
    <div className="animate-in fade-in">
      <div className="flex justify-between items-center mb-4 px-2 sticky top-0 bg-gray-100 py-2 z-10"><h2 className="font-bold text-2xl">Giderler</h2><button onClick={()=>setModal(true)} className="bg-red-500 text-white p-2 px-4 rounded-full text-sm font-bold shadow-lg active:scale-95">+ Harcama</button></div>
      <div className="space-y-3">{expenses.map(e=>(<div key={e.id} className="bg-white p-4 rounded-2xl shadow-sm border border-gray-50 flex justify-between items-center"><div><h3 className="font-bold text-gray-900">{e.category}</h3><p className="text-xs text-gray-400">{e.description} • {e.date}</p></div><div className="text-right"><p className="font-bold text-red-500">-{formatCurrency(e.amount)}</p><button onClick={()=>deleteDoc(doc(db, `artifacts/baristarim-v1/users/${userId}/expenses/${e.id}`))} className="text-gray-300 text-xs mt-1"><Trash2 size={14}/></button></div></div>))}{expenses.length === 0 && <div className="text-center py-10 text-gray-400">Gider kaydı yok.</div>}</div>
      {modal && <AddExpenseModal close={()=>setModal(false)} uid={userId}/>}
    </div>
  );
}
function AddExpenseModal({close, uid}) {
  const [form, setForm] = useState({category:'İşçi Ücreti', description:'', amount:'', date: new Date().toISOString().split('T')[0]});
  const save = async () => { if(!form.amount) return; await addDoc(collection(db, `artifacts/baristarim-v1/users/${uid}/expenses`), {...form, amount:parseFloat(form.amount)}); close(); };
  const categories = ['İşçi Ücreti', 'Mazot', 'Gübre', 'İlaç', 'Yem', 'Elektrik', 'Diğer'];
  return (<div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"><div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl"><div className="flex justify-between items-center mb-6"><h3 className="font-bold text-xl">Harcama Ekle</h3><button onClick={close}><X size={24} className="text-gray-400"/></button></div><div className="flex flex-wrap gap-2 mb-4">{categories.map(c=>(<button key={c} onClick={()=>setForm({...form, category:c})} className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors ${form.category===c?'bg-red-500 text-white border-red-500':'bg-white text-gray-500 border-gray-200'}`}>{c}</button>))}</div><input className="w-full bg-gray-50 p-3 rounded-xl mb-2" placeholder="Açıklama (Opsiyonel)" value={form.description} onChange={e=>setForm({...form, description:e.target.value})}/><div className="relative"><input type="number" className="w-full bg-gray-50 p-3 rounded-xl mb-4 font-bold text-lg" placeholder="0.00" value={form.amount} onChange={e=>setForm({...form, amount:e.target.value})}/><span className="absolute right-4 top-3 text-gray-400">TL</span></div><input type="date" className="w-full bg-gray-50 p-3 rounded-xl mb-4" value={form.date} onChange={e=>setForm({...form, date:e.target.value})}/><button onClick={save} className="w-full py-3 bg-black text-white rounded-xl font-bold">Kaydet</button></div></div>);
}

function CariView({txs, bals, userId, formatCurrency}) {
  const [search, setSearch] = useState(''); const [sel, setSel] = useState(null); const [modal, setModal] = useState(false);
  const list = bals.filter(c=>c.name.toLowerCase().includes(search.toLowerCase()));
  if(sel) return (<div className="animate-in slide-in-from-right duration-300"><button onClick={()=>setSel(null)} className="mb-4 text-blue-600 font-bold flex items-center"><ChevronRight className="rotate-180 mr-1"/> Geri Dön</button><div className="bg-white p-6 rounded-3xl text-center shadow-sm mb-4"><h2 className="text-2xl font-bold text-gray-900">{sel.name}</h2><p className={`text-3xl font-extrabold mt-2 ${sel.total>0?'text-red-500':'text-green-500'}`}>{formatCurrency(sel.total)}</p></div><div className="flex justify-between items-center mb-3 px-2"><h3 className="font-bold text-gray-900">Hareketler</h3><button onClick={()=>setModal(true)} className="bg-black text-white px-4 py-2 rounded-full text-xs font-bold shadow-lg">+ İşlem</button></div><div className="space-y-3 pb-20">{txs.filter(t=>t.customerName===sel.name).map(t=>(<div key={t.id} className="bg-white p-4 rounded-2xl flex justify-between items-center text-sm shadow-sm border border-gray-50"><div><p className="text-[10px] text-gray-400 font-bold mb-1">{t.date}</p><p className="font-bold text-gray-900">{t.description}</p></div><span className={`font-bold text-base ${t.type==='debt'?'text-red-500':'text-green-500'}`}>{t.type==='debt'?'-':'+'}{t.amount}</span></div>))}</div>{modal && <AddTxModal close={()=>setModal(false)} uid={userId} def={sel.name}/>}</div>);
  return (<div className="h-full flex flex-col animate-in fade-in duration-300"><div className="flex gap-3 mb-4 sticky top-0 z-10"><div className="bg-white flex-1 p-3 rounded-2xl flex items-center px-4 shadow-sm border border-gray-100"><Search size={20} className="text-gray-400 mr-2"/><input value={search} onChange={e=>setSearch(e.target.value)} className="w-full outline-none text-sm font-medium" placeholder="Müşteri Ara..."/></div><button onClick={()=>{setSel(null);setModal(true)}} className="bg-blue-600 text-white p-3 rounded-2xl shadow-lg"><Plus/></button></div><div className="space-y-3 overflow-y-auto pb-20">{list.map((c,i)=>(<div key={i} onClick={()=>setSel(c)} className="bg-white p-4 rounded-2xl flex justify-between items-center shadow-sm border border-gray-50 active:scale-[0.98] transition-transform"><div className="flex items-center gap-3"><div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center font-bold text-gray-500">{c.name.charAt(0)}</div><h3 className="font-bold text-gray-900">{c.name}</h3></div><div className="text-right"><p className={`font-bold text-base ${c.total>0?'text-red-500':'text-green-500'}`}>{formatCurrency(c.total)}</p></div></div>))}</div>{modal && <AddTxModal close={()=>setModal(false)} uid={userId} def={sel?.name}/>}</div>);
}
function AddTxModal({close, uid, def}) {
  const [form, setForm] = useState({type:'debt', name:def||'', desc:'', amount:'', date: new Date().toISOString().split('T')[0]});
  const save = async (e) => { e.preventDefault(); if(!form.name || !form.amount) return; await addDoc(collection(db, `artifacts/baristarim-v1/users/${uid}/transactions`), {...form, amount:parseFloat(form.amount), createdAt:serverTimestamp()}); close(); };
  return (<div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"><div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl"><div className="flex justify-between items-center mb-6"><h3 className="font-bold text-xl">İşlem Ekle</h3><button onClick={close}><X size={24} className="text-gray-400"/></button></div><div className="flex bg-gray-100 p-1 rounded-xl mb-4"><button onClick={()=>setForm({...form, type:'debt'})} className={`flex-1 py-3 rounded-lg font-bold text-sm transition-all ${form.type==='debt'?'bg-white shadow text-red-500':'text-gray-500'}`}>Borç</button><button onClick={()=>setForm({...form, type:'payment'})} className={`flex-1 py-3 rounded-lg font-bold text-sm transition-all ${form.type==='payment'?'bg-white shadow text-green-500':'text-gray-500'}`}>Tahsilat</button></div><div className="space-y-3"><input className="w-full bg-gray-50 p-4 rounded-2xl outline-none font-bold" placeholder="Müşteri Adı" value={form.name} onChange={e=>setForm({...form, name:e.target.value})}/><input className="w-full bg-gray-50 p-4 rounded-2xl outline-none" placeholder="Açıklama (Örn: Gübre)" value={form.desc} onChange={e=>setForm({...form, desc:e.target.value})}/><div className="relative"><input type="number" className="w-full bg-gray-50 p-4 rounded-2xl outline-none text-lg font-bold" placeholder="0.00" value={form.amount} onChange={e=>setForm({...form, amount:e.target.value})}/><span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 font-bold">TL</span></div><input type="date" className="w-full bg-gray-50 p-4 rounded-2xl outline-none font-medium text-gray-500" value={form.date} onChange={e=>setForm({...form, date:e.target.value})}/></div><button onClick={save} className="w-full py-4 bg-black text-white rounded-2xl font-bold mt-6 text-lg shadow-xl">Kaydet</button></div></div>)
}
function CheckView({checks, userId, formatCurrency}) {
  const [modal, setModal] = useState(false);
  return (<div className="pb-20 animate-in fade-in"><div className="flex justify-between items-center mb-4 px-2 sticky top-0 bg-gray-100 py-2 z-10"><h2 className="font-bold text-2xl">Çek & Senet</h2><button onClick={()=>setModal(true)} className="bg-blue-600 text-white p-2 px-4 rounded-full text-sm font-bold shadow-lg">+ Yeni</button></div><div className="space-y-3">{checks.map(c=>(<div key={c.id} className="bg-white p-4 rounded-2xl shadow-sm flex justify-between relative overflow-hidden border border-gray-50"><div className={`absolute left-0 top-0 bottom-0 w-1.5 ${c.status==='collected'?'bg-green-500':'bg-blue-500'}`}></div><div className="pl-2"><h3 className="font-bold text-gray-900">{c.source}</h3><p className="text-xs text-gray-400 font-medium mt-1 flex items-center"><Calendar size={12} className="mr-1"/> {c.dueDate}</p></div><div className="text-right"><p className="font-bold text-lg">{formatCurrency(c.amount)}</p>{c.status==='pending' ? (<button onClick={()=>updateDoc(doc(db, `artifacts/baristarim-v1/users/${userId}/checks/${c.id}`), {status:'collected'})} className="text-[10px] bg-blue-50 text-blue-600 px-3 py-1 rounded-full font-bold mt-2">Tahsil Et</button>) : (<span className="text-[10px] text-green-500 font-bold flex items-center justify-end mt-2">Tahsil Edildi</span>)}</div><button onClick={()=>deleteDoc(doc(db, `artifacts/baristarim-v1/users/${userId}/checks/${c.id}`))} className="absolute top-2 right-2 text-gray-300 p-1"><Trash2 size={14}/></button></div>))}</div>{modal && <AddCheckModal close={()=>setModal(false)} uid={userId}/>}</div>);
}
function AddCheckModal({close, uid}) {
  const [f, sF] = useState({source:'', amount:'', dueDate:'', type:'Çek'});
  const sv = async () => { if(!f.source) return; await addDoc(collection(db, `artifacts/baristarim-v1/users/${uid}/checks`), {...f, amount:parseFloat(f.amount), status:'pending'}); close(); };
  return (<div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"><div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl"><div className="flex justify-between items-center mb-6"><h3 className="font-bold text-xl">Çek Ekle</h3><button onClick={close}><X size={24} className="text-gray-400"/></button></div><input className="w-full bg-gray-50 p-3 rounded-xl mb-2" placeholder="Kimden" value={f.source} onChange={e=>sF({...f, source:e.target.value})}/><input type="number" className="w-full bg-gray-50 p-3 rounded-xl mb-2" placeholder="Tutar" value={f.amount} onChange={e=>sF({...f, amount:e.target.value})}/><input type="date" className="w-full bg-gray-50 p-3 rounded-xl mb-4" value={f.dueDate} onChange={e=>sF({...f, dueDate:e.target.value})}/><button onClick={sv} className="w-full py-3 bg-black text-white rounded-xl font-bold">Kaydet</button></div></div>);
}
function InventoryView({items, userId}) {
  const [modal, setModal] = useState(false);
  const up = (id, q, d) => updateDoc(doc(db, `artifacts/baristarim-v1/users/${userId}/inventory/${id}`), {quantity: parseInt(q)+d});
  return (<div className="pb-20 animate-in fade-in"><div className="flex justify-between items-center mb-4 px-2"><h2 className="font-bold text-2xl">Stok</h2><button onClick={()=>setModal(true)} className="bg-green-600 text-white p-2 px-4 rounded-full text-sm font-bold shadow-lg">+ Ürün</button></div><div className="space-y-3">{items.map(i=><div key={i.id} className="bg-white p-4 rounded-2xl shadow-sm flex justify-between items-center border border-gray-50"><div><h3 className="font-bold text-gray-900">{i.itemName}</h3><p className="text-xs text-gray-400 font-bold">{i.unit}</p></div><div className="flex items-center gap-3 bg-gray-50 p-1.5 rounded-xl"><button onClick={()=>up(i.id, i.quantity, -1)} className="p-2 bg-white rounded-lg shadow-sm"><Minus size={14}/></button><span className="font-bold w-8 text-center">{i.quantity}</span><button onClick={()=>up(i.id, i.quantity, 1)} className="p-2 bg-white rounded-lg shadow-sm"><Plus size={14}/></button></div></div>)}</div>{modal && <AddInvModal close={()=>setModal(false)} uid={userId}/>}</div>);
}
function AddInvModal({close, uid}) {
  const [f, sF] = useState({itemName:'', quantity:'', unit:'Adet', criticalLevel:'10'});
  const sv = async () => { if(!f.itemName) return; await addDoc(collection(db, `artifacts/baristarim-v1/users/${uid}/inventory`), {...f, quantity:parseInt(f.quantity), criticalLevel:parseInt(f.criticalLevel)}); close(); };
  return (<div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"><div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl"><div className="flex justify-between items-center mb-6"><h3 className="font-bold text-xl">Stok Ekle</h3><button onClick={close}><X size={24} className="text-gray-400"/></button></div><input className="w-full bg-gray-50 p-3 rounded-xl mb-2" placeholder="Ürün Adı" value={f.itemName} onChange={e=>sF({...f, itemName:e.target.value})}/><input type="number" className="w-full bg-gray-50 p-3 rounded-xl mb-4" placeholder="Miktar" value={f.quantity} onChange={e=>sF({...f, quantity:e.target.value})}/><button onClick={sv} className="w-full py-3 bg-green-600 text-white rounded-xl font-bold">Kaydet</button></div></div>);
}

// DÜZELTİLEN ARAÇLAR MODÜLÜ (Eski detaylı haline geri döndü)
function VehicleView({vehicles, userId}) {
  const [modal, setModal] = useState(false);
  return (<div className="pb-20 animate-in fade-in"><div className="flex justify-between items-center mb-4 px-2"><h2 className="font-bold text-2xl">Araçlar</h2><button onClick={()=>setModal(true)} className="bg-black text-white p-2 px-4 rounded-full text-sm font-bold shadow-lg">+ Araç</button></div><div className="space-y-3">{vehicles.map(v=><div key={v.id} className="bg-white p-4 rounded-2xl shadow-sm border border-gray-50"><div><h3 className="font-bold text-lg">{v.plate}</h3><p className="text-xs text-gray-400 font-bold uppercase tracking-wide">{v.model}</p></div><div className="mt-3 space-y-1 bg-gray-50 p-3 rounded-xl text-sm"><div className="flex justify-between"><span>Son Bakım:</span><span className="font-bold">{v.lastMaintenanceKm} KM</span></div><div className="flex justify-between"><span>Muayene:</span><span className={`font-bold ${new Date(v.inspectionDate)<new Date()?'text-red-500':''}`}>{v.inspectionDate||'-'}</span></div><div className="flex justify-between"><span>Sigorta:</span><span className={`font-bold ${new Date(v.insuranceDate)<new Date()?'text-red-500':''}`}>{v.insuranceDate||'-'}</span></div></div><button onClick={()=>deleteDoc(doc(db, `artifacts/baristarim-v1/users/${userId}/vehicles/${v.id}`))} className="text-red-500 text-xs font-bold mt-3 w-full text-right">Sil</button></div>)}</div>{modal && <AddVehModal close={()=>setModal(false)} uid={userId}/>}</div>);
}
function AddVehModal({close, uid}) {
  const [f, sF] = useState({plate:'', model:'', currentKm:'', lastMaintenanceKm:'', inspectionDate:'', insuranceDate:''});
  const sv = async () => { if(!f.plate) return; await addDoc(collection(db, `artifacts/baristarim-v1/users/${uid}/vehicles`), f); close(); };
  return (<div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"><div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl"><div className="flex justify-between items-center mb-6"><h3 className="font-bold text-xl">Araç Ekle</h3><button onClick={close}><X size={24} className="text-gray-400"/></button></div><div className="space-y-3"><input className="w-full bg-gray-50 p-3 rounded-xl" placeholder="Plaka (26 AB 123)" value={f.plate} onChange={e=>sF({...f, plate:e.target.value})}/><input className="w-full bg-gray-50 p-3 rounded-xl" placeholder="Model (Traktör 2020)" value={f.model} onChange={e=>sF({...f, model:e.target.value})}/><div className="flex gap-2"><input type="number" className="w-full bg-gray-50 p-3 rounded-xl" placeholder="Şu Anki KM" value={f.currentKm} onChange={e=>sF({...f, currentKm:e.target.value})}/><input type="number" className="w-full bg-gray-50 p-3 rounded-xl" placeholder="Son Bakım KM" value={f.lastMaintenanceKm} onChange={e=>sF({...f, lastMaintenanceKm:e.target.value})}/></div><div className="text-xs font-bold text-gray-400 uppercase mt-2">Muayene Tarihi</div><input type="date" className="w-full bg-gray-50 p-3 rounded-xl" value={f.inspectionDate} onChange={e=>sF({...f, inspectionDate:e.target.value})}/><div className="text-xs font-bold text-gray-400 uppercase mt-2">Sigorta Tarihi</div><input type="date" className="w-full bg-gray-50 p-3 rounded-xl" value={f.insuranceDate} onChange={e=>sF({...f, insuranceDate:e.target.value})}/></div><button onClick={sv} className="w-full py-3 bg-black text-white rounded-xl font-bold mt-4">Kaydet</button></div></div>);
}