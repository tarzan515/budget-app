import React, { useState, useEffect, useMemo } from 'react';

// --- 1. FIREBASE IMPORTS ---
import { initializeApp } from "firebase/app";
import { 
  getAuth, 
  signInAnonymously, 
  onAuthStateChanged
} from "firebase/auth";
import { 
  getFirestore, 
  doc, 
  setDoc, 
  onSnapshot, 
  updateDoc, 
  arrayUnion,
} from "firebase/firestore";

// --- 2. ICON IMPORTS (lucide-react) ---
import { 
  Wallet, 
  Plus, 
  Trash2, 
  LogOut, 
  TrendingDown, 
  CreditCard,
  User,
  Users,
  Save,
  ArrowRight,
  AlertCircle,
  Loader2,
  Copy,
  Check
} from 'lucide-react';

// --- 3. DEINE KONFIGURATION ---
const firebaseConfig = {
  apiKey: "AIzaSyCkTi-0fJmafffIGaFLBDBDfvPkx7YhNgA",
  authDomain: "budget-app-c2aef.firebaseapp.com",
  projectId: "budget-app-c2aef",
  storageBucket: "budget-app-c2aef.firebasestorage.app",
  messagingSenderId: "656412997674",
  appId: "1:656412997674:web:1a768e00999fc8e83c6b53",
  measurementId: "G-5SEWXYJY8F"
};

// --- 4. INITIALISIERUNG ---
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Ein fester Name für deine App-Instanz
const appId = 'budget-app-live'; 

// --- HELFER-FUNKTIONEN ---
const formatCurrency = (amount) => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(amount);

const stringToColor = (str) => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const c = (hash & 0x00FFFFFF).toString(16).toUpperCase();
  return '#' + '00000'.substring(0, 6 - c.length) + c;
};

// --- HAUPT-KOMPONENTE ---
export default function App() {
  const [user, setUser] = useState(null); 
  
  // Login Form States
  const [inputBudgetName, setInputBudgetName] = useState(''); 
  const [inputUserName, setInputUserName] = useState('');

  // Active Session States
  const [activeBudgetId, setActiveBudgetId] = useState(null); 
  const [displayBudgetName, setDisplayBudgetName] = useState(''); 
  const [currentUser, setCurrentUser] = useState(''); 

  const [budgetData, setBudgetData] = useState(null); 
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  // --- Auth ---
  useEffect(() => {
    // Einfache anonyme Anmeldung für deine Web-Version
    signInAnonymously(auth).catch((error) => {
      console.error("Auth Error:", error);
      setErrorMsg("Anmeldung fehlgeschlagen.");
    });

    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // --- Data Sync ---
  useEffect(() => {
    if (!user || !activeBudgetId) return;

    setDataLoading(true);
    // Pfad: public/data/budget_rooms/{roomID}
    const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'budget_rooms', activeBudgetId);

    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        setBudgetData(docSnap.data());
      } else {
        // Neues Budget erstellen
        const newData = {
          name: displayBudgetName,
          startAmount: 0,
          expenses: [],
          createdAt: new Date().toISOString(),
          participants: [currentUser] 
        };
        setDoc(docRef, newData).catch(err => setErrorMsg("Fehler beim Erstellen des Budgets"));
        setBudgetData(newData); // Optimistisches Update
      }
      setDataLoading(false);
    }, (error) => {
      console.error(error);
      setErrorMsg("Verbindung unterbrochen. Prüfe deine Internetverbindung.");
      setDataLoading(false);
    });

    return () => unsubscribe();
  }, [user, activeBudgetId]);

  // --- Actions ---

  const handleJoin = (e) => {
    e.preventDefault();
    if (!inputBudgetName.trim() || !inputUserName.trim()) return;

    const safeId = inputBudgetName.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
    setActiveBudgetId(safeId);
    setDisplayBudgetName(inputBudgetName.trim());
    setCurrentUser(inputUserName.trim());
  };

  const handleLogout = () => {
    setActiveBudgetId(null);
    setBudgetData(null);
    setInputBudgetName('');
  };

  const updateStartAmount = async (newAmount) => {
    if (!activeBudgetId) return;
    const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'budget_rooms', activeBudgetId);
    await updateDoc(docRef, { startAmount: parseFloat(newAmount) });
  };

  const addExpense = async (description, amount) => {
    if (!activeBudgetId) return;
    const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'budget_rooms', activeBudgetId);
    
    const newExpense = {
      id: crypto.randomUUID(),
      description,
      amount: parseFloat(amount),
      by: currentUser, 
      date: new Date().toISOString()
    };

    await updateDoc(docRef, {
      expenses: arrayUnion(newExpense),
      participants: arrayUnion(currentUser) 
    });
  };

  const deleteExpense = async (expenseToDelete) => {
    if (!activeBudgetId || !budgetData) return;
    const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'budget_rooms', activeBudgetId);
    const updatedExpenses = budgetData.expenses.filter(e => e.id !== expenseToDelete.id);
    await updateDoc(docRef, { expenses: updatedExpenses });
  };

  // --- Calculations ---
  const totalExpenses = useMemo(() => budgetData?.expenses?.reduce((sum, item) => sum + item.amount, 0) || 0, [budgetData]);
  const remainingBalance = useMemo(() => (budgetData?.startAmount || 0) - totalExpenses, [budgetData, totalExpenses]);

  // --- Render ---

  if (authLoading) return <div className="h-screen flex items-center justify-center bg-slate-50"><Loader2 className="animate-spin text-blue-600" /></div>;

  // LOGIN SCREEN
  if (!activeBudgetId) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-blue-800 to-blue-600 flex items-center justify-center p-4 font-sans">
        <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-8">
          <div className="text-center mb-8">
            <div className="bg-blue-50 w-20 h-20 rounded-2xl rotate-3 flex items-center justify-center mx-auto mb-6 shadow-inner">
              <Users className="w-10 h-10 text-blue-600" />
            </div>
            <h1 className="text-2xl font-bold text-slate-800">Team Budget</h1>
            <p className="text-slate-500 mt-2">Verwalte Ausgaben gemeinsam mit anderen.</p>
          </div>

          <form onSubmit={handleJoin} className="space-y-5">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Budget Name (Raum)</label>
              <div className="relative">
                <Wallet className="absolute left-3 top-3.5 w-5 h-5 text-slate-400" />
                <input
                  type="text"
                  required
                  value={inputBudgetName}
                  onChange={(e) => setInputBudgetName(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all font-medium"
                  placeholder="z.B. Urlaub2024"
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1 ml-1">Teile diesen Namen mit anderen, um zusammenzuarbeiten.</p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Dein Name</label>
              <div className="relative">
                <User className="absolute left-3 top-3.5 w-5 h-5 text-slate-400" />
                <input
                  type="text"
                  required
                  value={inputUserName}
                  onChange={(e) => setInputUserName(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all font-medium"
                  placeholder="z.B. Anna"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 px-4 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-blue-600/20 hover:-translate-y-0.5"
            >
              Beitreten <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  // DASHBOARD SCREEN
  return (
    <div className="min-h-screen bg-slate-50 font-sans pb-20">
      {errorMsg && (
        <div className="fixed top-4 left-4 right-4 z-50 flex justify-center">
          <div className="bg-red-500 text-white px-4 py-2 rounded-full shadow-lg flex items-center gap-2 text-sm font-medium animate-in slide-in-from-top-2">
            <AlertCircle className="w-4 h-4" /> {errorMsg}
            <button onClick={() => setErrorMsg(null)} className="ml-2">✕</button>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20 shadow-sm/50 backdrop-blur-md bg-white/90">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Budget</span>
            <div className="flex items-center gap-1 font-bold text-slate-800">
               {displayBudgetName}
               <CopyButton text={displayBudgetName} />
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-blue-50 px-3 py-1.5 rounded-full border border-blue-100">
              <User className="w-3 h-3 text-blue-600" />
              <span className="text-sm font-semibold text-blue-900 max-w-[80px] truncate">
                {currentUser}
              </span>
            </div>
            <button onClick={handleLogout} className="text-slate-400 hover:text-red-500 p-2">
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto p-4 space-y-6">
        
        {/* Balance Card */}
        {dataLoading && !budgetData ? (
           <div className="bg-white rounded-2xl p-12 flex justify-center border border-slate-200"><Loader2 className="w-8 h-8 animate-spin text-blue-500" /></div>
        ) : (
          <div className="bg-slate-900 rounded-2xl shadow-xl shadow-slate-900/20 text-white p-6 relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-opacity">
              <Users className="w-48 h-48 transform -rotate-12 translate-x-10 -translate-y-10" />
            </div>
            
            <div className="relative z-10">
              <div className="flex justify-between items-start mb-4">
                <h2 className="text-slate-400 text-xs font-bold uppercase tracking-wider">Verfügbar</h2>
                <StartAmountEditor currentAmount={budgetData?.startAmount || 0} onSave={updateStartAmount} />
              </div>
              
              <div className={`text-4xl sm:text-6xl font-bold mb-8 tracking-tight ${remainingBalance < 0 ? 'text-red-400' : 'text-white'}`}>
                {formatCurrency(remainingBalance)}
              </div>

              <div className="flex gap-4 border-t border-white/10 pt-4">
                <div className="flex-1">
                  <div className="text-slate-400 text-xs font-medium uppercase mb-1">Budget</div>
                  <div className="font-mono text-lg">{formatCurrency(budgetData?.startAmount || 0)}</div>
                </div>
                <div className="w-px bg-white/10"></div>
                <div className="flex-1">
                  <div className="text-slate-400 text-xs font-medium uppercase mb-1">Ausgaben</div>
                  <div className="font-mono text-lg text-red-300">-{formatCurrency(totalExpenses)}</div>
                </div>
              </div>
            </div>
          </div>
        )}

        <AddExpenseForm onAdd={addExpense} loading={dataLoading} />

        {/* Expenses List */}
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2 px-1">
            Verlauf
          </h3>
          
          {budgetData?.expenses?.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-2xl border border-dashed border-slate-300">
               <p className="text-slate-400 text-sm">Noch keine Ausgaben in diesem Budget.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {[...(budgetData?.expenses || [])].reverse().map((expense) => (
                <div key={expense.id} className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex items-center justify-between group hover:border-blue-200 transition-all">
                  
                  <div className="flex items-center gap-3 overflow-hidden">
                    {/* User Avatar */}
                    <div 
                      className="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold shadow-sm shrink-0"
                      style={{ backgroundColor: stringToColor(expense.by || 'Unknown') }}
                      title={`Bezahlt von ${expense.by}`}
                    >
                      {(expense.by || '?').charAt(0).toUpperCase()}
                    </div>

                    <div className="min-w-0">
                      <div className="font-bold text-slate-800 truncate">{expense.description}</div>
                      <div className="text-xs text-slate-400 flex items-center gap-1">
                        <span className="font-medium text-slate-500">{expense.by === currentUser ? 'Du' : expense.by}</span>
                        <span>•</span>
                        {new Date(expense.date).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 pl-2">
                    <span className="font-mono font-bold text-slate-700">
                      -{formatCurrency(expense.amount)}
                    </span>
                    <button 
                      onClick={() => deleteExpense(expense)}
                      className="text-slate-300 hover:text-red-500 hover:bg-red-50 p-2 rounded-lg opacity-0 group-hover:opacity-100 transition-all focus:opacity-100"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

// --- SUB-COMPONENTS ---

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button onClick={handleCopy} className="text-slate-400 hover:text-blue-500 transition-colors ml-1 p-1">
      {copied ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
    </button>
  );
}

function StartAmountEditor({ currentAmount, onSave }) {
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(currentAmount);

  useEffect(() => setValue(currentAmount), [currentAmount]);

  const handleSave = () => {
    onSave(value);
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <div className="flex items-center gap-2 bg-white/10 p-1 rounded-lg backdrop-blur-md animate-in zoom-in duration-200">
        <input 
          type="number" 
          value={value} 
          onChange={(e) => setValue(e.target.value)}
          className="w-24 bg-transparent border-b border-white/50 text-white outline-none text-right font-mono text-sm"
          autoFocus
          onKeyDown={(e) => e.key === 'Enter' && handleSave()}
        />
        <button onClick={handleSave} className="text-green-400 hover:bg-white/10 p-1 rounded"><Check className="w-4 h-4" /></button>
      </div>
    );
  }

  return (
    <button onClick={() => setIsEditing(true)} className="text-[10px] font-bold bg-white/10 hover:bg-white/20 text-white px-2 py-1 rounded transition-colors backdrop-blur-sm">
      ÄNDERN
    </button>
  );
}

function AddExpenseForm({ onAdd, loading }) {
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!desc || !amount) return;
    onAdd(desc, amount);
    setDesc('');
    setAmount('');
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 relative">
       {loading && <div className="absolute inset-0 bg-white/60 z-10 cursor-not-allowed" />}
      <div className="flex gap-3">
        <div className="flex-1 space-y-2">
          <input
            type="text"
            placeholder="Wofür? (z.B. Einkauf)"
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none font-medium"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
          />
          <div className="relative">
             <span className="absolute left-3 top-2 text-slate-400 text-sm">€</span>
             <input
              type="number"
              step="0.01"
              placeholder="0.00"
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-6 pr-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none font-mono font-bold"
              value={amount}
              onKeyDown={(e) => e.key === 'Enter' && handleSubmit(e)}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
        </div>
        <button 
          type="submit" 
          disabled={!desc || !amount}
          className="bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-lg w-16 flex items-center justify-center transition-all shadow-lg shadow-blue-600/20"
        >
          <Plus className="w-6 h-6" />
        </button>
      </div>
    </form>
  );
}

