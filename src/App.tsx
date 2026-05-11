/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Clock, 
  Calendar, 
  Users, 
  LogOut, 
  Edit3, 
  Instagram, 
  MessageCircle, 
  Music,
  MapPin,
  X,
  LogIn,
  Trash2,
  CheckCircle,
  Instagram as InstagramIcon
} from 'lucide-react';
import { WhatsAppIcon, TikTokIcon } from './components/SocialIcons';
import { 
  collection, 
  addDoc, 
  setDoc, 
  doc, 
  onSnapshot, 
  serverTimestamp,
  query,
  orderBy,
  deleteDoc,
  updateDoc
} from 'firebase/firestore';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  signOut,
  User
} from 'firebase/auth';
import { db, auth } from './lib/firebase';

// Helper for firestore error handling
enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
}

interface RestaurantSettings {
  name: string;
  eyebrow: string;
  headline: string;
  subtitle: string;
  badgeNum: string;
  badgeLabel: string;
  about1: string;
  about2: string;
  stat1: string;
  stat1l: string;
  stat2: string;
  stat2l: string;
  stat3: string;
  stat3l: string;
  addr1: string;
  addr2: string;
  phone: string;
  email: string;
  footerTag: string;
  h1: string;
  h2: string;
  h3: string;
  h4: string;
  heroImg: string;
  aboutImg: string;
  g1: string;
  g2: string;
  g3: string;
  g4: string;
  g5: string;
  whatsapp: string;
  instagram: string;
  tiktok: string;
}

const DEFAULT_SETTINGS: RestaurantSettings = {
  name: "Go Yummy Restaurant",
  eyebrow: "KG 18 Ave, Kigali, Rwanda",
  headline: "Exceptional Cuisine, Timeless Dining",
  subtitle: "An unforgettable fine dining experience where every dish tells a story of elegance and craft.",
  badgeNum: "25",
  badgeLabel: "Years",
  about1: "Born from a love of culinary tradition, Go Yummy brings the warmth of a world-class kitchen to the heart of the city.",
  about2: "Our chef sources local, seasonal ingredients combined with international staples to create an experience that is both authentic and alive.",
  stat1: "4.6★",
  stat1l: "Guest Rating",
  stat2: "80+",
  stat2l: "Menu Items",
  stat3: "12k+",
  stat3l: "Happy Guests",
  addr1: "KG 18 Ave, Kigali, Rwanda",
  addr2: "Kigali, Rwanda",
  phone: "+250 798 284 365",
  email: "hello@goyummy.rw",
  footerTag: "Where every meal matters",
  h1: "Mon– Thu: 12pm – 10pm",
  h2: "Fri – Sat: 12pm – 11pm",
  h3: "Sunday: 12pm – 9pm",
  h4: "",
  heroImg: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1600&q=80",
  aboutImg: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800&q=80",
  g1: "https://images.unsplash.com/photo-1498654896293-37aacf113fd9?w=900&q=80",
  g2: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&q=80",
  g3: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400&q=80",
  g4: "https://images.unsplash.com/photo-1473093295043-cdd812d0e601?w=400&q=80",
  g5: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=400&q=80",
  whatsapp: "",
  instagram: "",
  tiktok: "",
};

interface MenuItem {
  name: string;
  price: string;
  desc: string;
}

const INITIAL_MENUS: Record<string, MenuItem[]> = {
  starters: [
    { name: "Bruschetta al Pomodoro", price: "$12", desc: "Grilled bread, heirloom tomatoes, fresh basil, aged balsamic" },
    { name: "Burrata e Prosciutto", price: "$18", desc: "Creamy burrata, 24-month prosciutto, fig jam, arugula" },
  ],
  mains: [
    { name: "Tagliatelle al Ragù", price: "$28", desc: "Hand-rolled egg pasta, slow-braised Bolognese, Parmigiano Reggiano" },
  ],
  desserts: [
    { name: "Tiramisù Classico", price: "$12", desc: "Savoiardi, espresso, mascarpone, Marsala, cocoa dusting" },
  ],
  drinks: [
    { name: "Negroni", price: "$14", desc: "Campari, vermouth rosso, gin, orange peel, on the rocks" },
  ]
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<'admin' | 'staff' | null>(null);
  const [settings, setSettings] = useState<RestaurantSettings>(DEFAULT_SETTINGS);
  const [menus] = useState(INITIAL_MENUS);
  const [currentTab, setCurrentTab] = useState('starters');
  const [editorOpen, setEditorOpen] = useState(false);
  const [activeEditorTab, setActiveEditorTab] = useState<'info' | 'reservations'>('info');
  const [reservations, setReservations] = useState<any[]>([]);
  
  const [resForm, setResForm] = useState({
    fullName: '',
    contactInfo: '',
    date: '',
    time: '19:00',
    guests: '2 Guests',
    occasion: 'Dinner'
  });
  const [resStatus, setResStatus] = useState<null | 'sending' | 'success' | 'error'>(null);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) {
        // Bootstrap admin
        const isBootstrap = u.email === 'ntwalipaccy360@gmail.com';
        if (isBootstrap) setUserRole('admin');
        
        // Listen for specific admin/staff doc
        const unsubAdmin = onSnapshot(doc(db, 'admins', u.uid), (docSnap) => {
          if (docSnap.exists()) {
            setUserRole(docSnap.data().role as 'admin' | 'staff');
          } else if (isBootstrap) {
            setUserRole('admin');
          } else {
            setUserRole(null);
          }
        }, () => {
          if (isBootstrap) setUserRole('admin');
          else setUserRole(null);
        });
        return () => unsubAdmin();
      } else {
        setUserRole(null);
      }
    });

    const unsubSettings = onSnapshot(doc(db, 'settings', 'restaurant'), (docSnap) => {
      if (docSnap.exists()) {
        setSettings(docSnap.data() as RestaurantSettings);
      }
    }, (err) => handleFirestoreError(err, OperationType.GET, 'settings/restaurant'));

    return () => {
      unsubAuth();
      unsubSettings();
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    
    const q = query(collection(db, 'reservations'), orderBy('createdAt', 'desc'));
    const unsubRes = onSnapshot(q, (snap) => {
      const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setReservations(docs);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'reservations'));

    return () => unsubRes();
  }, [user]);

  const handleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err) {
      console.error(err);
    }
  };

  const handleLogout = () => signOut(auth);

  const handleReservationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resForm.fullName || !resForm.contactInfo || !resForm.date) {
      alert("Please fill in all required fields.");
      return;
    }

    setResStatus('sending');
    try {
      await addDoc(collection(db, 'reservations'), {
        ...resForm,
        status: 'pending',
        createdAt: serverTimestamp()
      });
      setResStatus('success');
      setResForm({
        fullName: '',
        contactInfo: '',
        date: '',
        time: '19:00',
        guests: '2 Guests',
        occasion: 'Dinner'
      });
      setTimeout(() => setResStatus(null), 3000);
    } catch (err) {
      console.error(err);
      setResStatus('error');
    }
  };

  const handleUpdateReservationStatus = async (id: string, status: string) => {
    try {
      await updateDoc(doc(db, 'reservations', id), { status });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reservations/${id}`);
    }
  };

  const handleDeleteReservation = async (id: string) => {
    if (!window.confirm("Are you sure you want to remove this reservation?")) return;
    try {
      await deleteDoc(doc(db, 'reservations', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `reservations/${id}`);
    }
  };

  const handleSettingsUpdate = async (newSettings: Partial<RestaurantSettings>) => {
    const updated = { ...settings, ...newSettings };
    setSettings(updated);
    if (user) {
      try {
        await setDoc(doc(db, 'settings', 'restaurant'), updated);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'settings/restaurant');
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#1C1C1A] text-[#FAF6EF] font-['Jost'] selection:bg-[#B8883A] selection:text-[#1C1C1A] overflow-x-hidden">
      <style>
        {`
          @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700;1,400&family=Jost:wght@300;400;500&display=swap');
          :root {
            --gold: #B8883A;
            --gold-light: #D4A85A;
            --charcoal: #1C1C1A;
            --cream: #FAF6EF;
          }
           html { scroll-behavior: smooth; }
        `}
      </style>

      {/* NAVBAR */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-[#1C1C1A]/85 backdrop-blur-xl border-b border-[#B8883A]/25 px-4 md:px-16 py-4 flex items-center justify-between">
        <div className="font-['Playfair_Display'] text-xl md:text-2xl tracking-tight text-[#B8883A] truncate max-w-[150px] md:max-w-none">
          {settings.name}
        </div>
        <div className="hidden md:flex gap-6 items-center">
          {settings.whatsapp && (
            <a href={settings.whatsapp} target="_blank" rel="noreferrer" className="text-[#6B6560] hover:text-[#25D366] transition-all">
              <WhatsAppIcon size={18} />
            </a>
          )}
          {settings.instagram && (
            <a href={settings.instagram} target="_blank" rel="noreferrer" className="text-[#6B6560] hover:text-[#E4405F] transition-all">
              <InstagramIcon size={18} />
            </a>
          )}
          {settings.tiktok && (
            <a href={settings.tiktok} target="_blank" rel="noreferrer" className="text-[#6B6560] hover:text-[#000000] transition-all">
              <TikTokIcon size={18} />
            </a>
          )}
        </div>
        <ul className="hidden md:flex gap-10 list-none">
          {['Our Story', 'Menu', 'Gallery', 'Contact'].map(link => (
            <li key={link}>
              <a 
                href={`#${link.toLowerCase().replace(' ', '')}`} 
                className="text-[0.8rem] tracking-[0.15em] uppercase opacity-75 hover:opacity-100 hover:text-[#D4A85A] transition-all no-underline"
              >
                {link}
              </a>
            </li>
          ))}
        </ul>
        <a 
          href="#reserve" 
          className="text-[0.6rem] md:text-[0.75rem] tracking-[0.1em] md:tracking-[0.15em] uppercase border border-[#B8883A] text-[#B8883A] px-3 md:px-6 py-2 md:py-2.5 hover:bg-[#B8883A] hover:text-[#1C1C1A] transition-all no-underline whitespace-nowrap"
        >
          Reserve a Table
        </a>
      </nav>

      {/* HERO */}
      <section 
        className="min-h-screen flex flex-col items-center justify-center text-center relative px-6 bg-center bg-cover"
        style={{ 
          backgroundImage: `linear-gradient(180deg, rgba(28,28,26,0.6) 0%, rgba(28,28,26,0.75) 100%), url('${settings.heroImg}')` 
        }}
      >
        <motion.p 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-[0.7rem] tracking-[0.3em] uppercase text-[#B8883A] mb-6 flex items-center gap-2"
        >
          <MapPin size={12} />
          <a 
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.eyebrow)}`}
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#D4A85A] transition-all no-underline text-inherit"
          >
            {settings.eyebrow}
          </a>
        </motion.p>
        <motion.h1 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="font-['Playfair_Display'] text-[clamp(2.5rem,8vw,6rem)] font-normal leading-[1.1] mb-6"
        >
          {settings.headline.split(' ').map((w, i, arr) => (
            <React.Fragment key={i}>
              {i === arr.length - 1 ? <em className="not-italic text-[#D4A85A] italic">{w}</em> : w}{' '}
              {i === Math.floor(arr.length / 2) - 1 && <br />}
            </React.Fragment>
          ))}
        </motion.h1>
        <motion.p 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="mt-6 text-lg font-light text-[#FAF6EF]/70 max-w-md"
        >
          {settings.subtitle}
        </motion.p>
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="flex gap-4 mt-12"
        >
          <a href="#reserve" className="bg-[#B8883A] text-[#1C1C1A] px-10 py-4 no-underline text-[0.78rem] tracking-[0.15em] uppercase font-medium hover:bg-[#D4A85A] transition-all">
            Reserve Your Table
          </a>
          <a href="#menu" className="border border-[#FAF6EF]/40 text-[#FAF6EF] px-10 py-4 no-underline text-[0.78rem] tracking-[0.15em] uppercase hover:border-[#FAF6EF] transition-all">
            View Our Menu
          </a>
        </motion.div>
      </section>

      {/* ABOUT */}
      <section id="ourstory" className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-24 px-6 md:px-16 py-32">
        <div className="relative">
          <img src={settings.aboutImg} className="w-full h-[520px] object-cover sepia-[0.1] contrast-[1.05]" alt="About Us" />
          <div className="absolute -bottom-6 right-0 md:-right-6 w-24 h-24 md:w-32 md:h-32 bg-[#B8883A] flex flex-col items-center justify-center font-['Playfair_Display']">
            <span className="text-2xl md:text-3xl font-bold text-[#1C1C1A]">{settings.badgeNum}</span>
            <span className="text-[0.5rem] md:text-[0.6rem] tracking-[0.15em] uppercase text-[#1C1C1A]">{settings.badgeLabel}</span>
          </div>
        </div>
        <div className="flex flex-col justify-center">
          <p className="text-[0.68rem] tracking-[0.3em] uppercase text-[#B8883A] mb-5">Our Story</p>
          <h2 className="font-['Playfair_Display'] text-5xl font-normal leading-[1.2] mb-6">
            Crafted with Passion,<br />Served with <em className="italic text-[#D4A85A]">Heart</em>
          </h2>
          <p className="text-[#FAF6EF]/60 leading-[1.9] font-light mb-4">{settings.about1}</p>
          <p className="text-[#FAF6EF]/60 leading-[1.9] font-light mb-4">{settings.about2}</p>
          <div className="flex gap-10 mt-8 pt-8 border-t border-[#B8883A]/25">
            {[
              { num: settings.stat1, label: settings.stat1l },
              { num: settings.stat2, label: settings.stat2l },
              { num: settings.stat3, label: settings.stat3l },
            ].map((s, i) => (
              <div key={i}>
                <div className="font-['Playfair_Display'] text-3xl text-[#B8883A]">{s.num}</div>
                <div className="text-[0.7rem] tracking-[0.1em] uppercase text-[#6B6560] mt-1">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* MENU */}
      <section id="menu" className="bg-[#161614] px-6 md:px-16 py-32">
        <div className="text-center mb-20">
          <p className="text-[0.68rem] tracking-[0.3em] uppercase text-[#B8883A] mb-5">Curated for You</p>
          <h2 className="font-['Playfair_Display'] text-5xl font-normal">Our <em className="italic text-[#D4A85A]">Signature</em> Menu</h2>
        </div>
        
        <div className="flex border border-[#B8883A]/25 w-fit mx-auto mb-16 overflow-hidden">
          {Object.keys(menus).map(cat => (
            <button 
              key={cat}
              onClick={() => setCurrentTab(cat)}
              className={
                `px-8 py-3.5 text-[0.72rem] tracking-[0.2em] uppercase cursor-pointer border-none transition-all border-r border-[#B8883A]/25 last:border-r-0 ${
                currentTab === cat ? "bg-[#B8883A] text-[#1C1C1A]" : "text-[#6B6560] bg-transparent"}`
              }
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 border border-[#B8883A]/25">
          {menus[currentTab].map((item, i) => (
            <div key={i} className="p-8 border-b border-r last:border-b-0 md:last:border-r-0 border-[#B8883A]/25 hover:bg-[#B8883A]/5 transition-all">
              <div className="flex justify-between items-baseline mb-2">
                <span className="font-['Playfair_Display'] text-lg">{item.name}</span>
                <span className="text-[#B8883A] text-sm font-medium">{item.price}</span>
              </div>
              <p className="text-[0.82rem] text-[#6B6560] font-light leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* GALLERY */}
      <section id="gallery" className="grid grid-cols-2 md:grid-cols-4 gap-1">
        <div className="col-span-2 row-span-2 h-[600px]">
          <img src={settings.g1} className="w-full h-full object-cover sepia-[0.1] hover:sepia-0 transition-all duration-500" alt="Gallery" />
        </div>
        <div className="h-[300px]">
          <img src={settings.g2} className="w-full h-full object-cover sepia-[0.1] hover:sepia-0 transition-all duration-500" alt="Gallery" />
        </div>
        <div className="h-[300px]">
          <img src={settings.g3} className="w-full h-full object-cover sepia-[0.1] hover:sepia-0 transition-all duration-500" alt="Gallery" />
        </div>
        <div className="h-[300px]">
          <img src={settings.g4} className="w-full h-full object-cover sepia-[0.1] hover:sepia-0 transition-all duration-500" alt="Gallery" />
        </div>
        <div className="h-[300px]">
          <img src={settings.g5} className="w-full h-full object-cover sepia-[0.1] hover:sepia-0 transition-all duration-500" alt="Gallery" />
        </div>
      </section>

      {/* RESERVATION */}
      <section id="reserve" className="max-w-2xl mx-auto px-6 py-32 text-center">
        <p className="text-[0.68rem] tracking-[0.3em] uppercase text-[#B8883A] mb-5">Join Us</p>
        <h2 className="font-['Playfair_Display'] text-[2.8rem] leading-tight mb-4">
          Reserve Your <em className="italic text-[#D4A85A]">Table</em>
        </h2>
        <p className="text-[#6B6560] font-light mb-12">We'd love to host you. Book your table and let us take care of the rest.</p>
        
        <form onSubmit={handleReservationSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col text-left">
              <label className="text-[0.65rem] tracking-[0.2em] uppercase text-[#B8883A] mb-2">Full Name</label>
              <input 
                type="text" 
                placeholder="Your name" 
                className="bg-[#FAF6EF]/5 border border-[#B8883A]/25 text-[#FAF6EF] p-3.5 focus:border-[#B8883A] outline-none transition-all"
                value={resForm.fullName}
                onChange={(e) => setResForm({...resForm, fullName: e.target.value})}
              />
            </div>
            <div className="flex flex-col text-left">
              <label className="text-[0.65rem] tracking-[0.2em] uppercase text-[#B8883A] mb-2">Phone / Email</label>
              <input 
                type="text" 
                placeholder="Contact info" 
                className="bg-[#FAF6EF]/5 border border-[#B8883A]/25 text-[#FAF6EF] p-3.5 focus:border-[#B8883A] outline-none transition-all"
                value={resForm.contactInfo}
                onChange={(e) => setResForm({...resForm, contactInfo: e.target.value})}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col text-left">
              <label className="text-[0.65rem] tracking-[0.2em] uppercase text-[#B8883A] mb-2">Date</label>
              <input 
                type="date" 
                className="bg-[#FAF6EF]/5 border border-[#B8883A]/25 text-[#FAF6EF] p-3.5 focus:border-[#B8883A] outline-none transition-all"
                value={resForm.date}
                onChange={(e) => setResForm({...resForm, date: e.target.value})}
              />
            </div>
            <div className="flex flex-col text-left">
              <label className="text-[0.65rem] tracking-[0.2em] uppercase text-[#B8883A] mb-2">Time</label>
              <input 
                type="time" 
                className="bg-[#FAF6EF]/5 border border-[#B8883A]/25 text-[#FAF6EF] p-3.5 focus:border-[#B8883A] outline-none transition-all"
                value={resForm.time}
                onChange={(e) => setResForm({...resForm, time: e.target.value})}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col text-left">
              <label className="text-[0.65rem] tracking-[0.2em] uppercase text-[#B8883A] mb-2">Guests</label>
              <select 
                className="bg-[#FAF6EF]/5 border border-[#B8883A]/25 text-[#FAF6EF] p-3.5 focus:border-[#B8883A] outline-none transition-all"
                value={resForm.guests}
                onChange={(e) => setResForm({...resForm, guests: e.target.value})}
              >
                <option value="1 Guest">1 Guest</option>
                <option value="2 Guests">2 Guests</option>
                <option value="3 Guests">3 Guests</option>
                <option value="4 Guests">4 Guests</option>
                <option value="5+ Guests">5+ Guests</option>
              </select>
            </div>
            <div className="flex flex-col text-left">
              <label className="text-[0.65rem] tracking-[0.2em] uppercase text-[#B8883A] mb-2">Occasion</label>
              <select 
                className="bg-[#FAF6EF]/5 border border-[#B8883A]/25 text-[#FAF6EF] p-3.5 focus:border-[#B8883A] outline-none transition-all"
                value={resForm.occasion}
                onChange={(e) => setResForm({...resForm, occasion: e.target.value})}
              >
                <option value="Dinner">Dinner</option>
                <option value="Birthday">Birthday</option>
                <option value="Anniversary">Anniversary</option>
                <option value="Business">Business</option>
              </select>
            </div>
          </div>
          <button 
            type="submit"
            disabled={resStatus === 'sending'}
            className={
              `w-full mt-6 py-4 px-10 text-[0.78rem] tracking-[0.2em] uppercase font-medium transition-all cursor-pointer border-none ${
              resStatus === 'success' ? "bg-[#2d6a2d] text-white" : "bg-[#B8883A] text-[#1C1C1A] hover:bg-[#D4A85A]"}`
            }
          >
            {resStatus === 'sending' ? 'Sending...' : resStatus === 'success' ? 'Reservation Sent ✓' : 'Confirm Reservation'}
          </button>
        </form>
      </section>

      {/* FOOTER */}
      <footer id="contact" className="border-t border-[#B8883A]/25 px-6 md:px-16 py-20 grid grid-cols-1 md:grid-cols-3 gap-12">
        <div>
          <div className="font-['Playfair_Display'] text-2xl text-[#B8883A] mb-4">{settings.name}</div>
          <p className="text-[0.8rem] text-[#6B6560] font-light leading-relaxed max-w-xs">{settings.footerTag}</p>
        </div>
        <div>
          <h4 className="text-[0.65rem] tracking-[0.2em] uppercase text-[#B8883A] mb-6">Hours</h4>
          <p className="text-[0.85rem] text-[#6B6560] leading-8 font-light">{settings.h1}</p>
          <p className="text-[0.85rem] text-[#6B6560] leading-8 font-light">{settings.h2}</p>
          <p className="text-[0.85rem] text-[#6B6560] leading-8 font-light">{settings.h3}</p>
          {settings.h4 && <p className="text-[0.85rem] text-[#6B6560] leading-8 font-light">{settings.h4}</p>}
        </div>
        <div>
          <h4 className="text-[0.65rem] tracking-[0.2em] uppercase text-[#B8883A] mb-6">Find Us</h4>
          <a 
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${settings.addr1} ${settings.addr2}`)}`}
            target="_blank"
            rel="noreferrer"
            className="text-[0.85rem] text-[#6B6560] leading-8 font-light hover:text-[#B8883A] transition-all no-underline block"
          >
            {settings.addr1}
          </a>
          <p className="text-[0.85rem] text-[#6B6560] leading-8 font-light">{settings.addr2}</p>
          <div className="mt-4 flex flex-col items-start">
            <a href={`tel:${settings.phone}`} className="text-[0.85rem] text-[#B8883A] hover:text-[#D4A85A] leading-8 transition-all">{settings.phone}</a>
            <a href={`mailto:${settings.email}`} className="text-[0.85rem] text-[#B8883A] hover:text-[#D4A85A] leading-8 transition-all">{settings.email}</a>
          </div>
          <div className="flex gap-4 mt-6">
            {settings.whatsapp && (
              <a href={settings.whatsapp} target="_blank" rel="noreferrer" className="text-[#6B6560] hover:text-[#25D366] transition-all">
                <WhatsAppIcon size={20} />
              </a>
            )}
            {settings.instagram && (
              <a href={settings.instagram} target="_blank" rel="noreferrer" className="text-[#6B6560] hover:text-[#E4405F] transition-all">
                <InstagramIcon size={20} />
              </a>
            )}
            {settings.tiktok && (
              <a href={settings.tiktok} target="_blank" rel="noreferrer" className="text-[#6B6560] hover:text-[#000000] transition-all">
                <TikTokIcon size={20} />
              </a>
            )}
          </div>
        </div>
      </footer>
      <div className="border-t border-[#B8883A]/25 px-6 md:px-16 py-10 flex flex-col md:flex-row justify-between items-center text-[0.75rem] text-[#6B6560]">
        <div className="flex flex-col md:flex-row items-center gap-4">
          <p>© 2025 {settings.name}. All rights reserved.</p>
          <button 
            onClick={() => setEditorOpen(true)}
            className="text-[#6B6560] hover:text-[#B8883A] transition-all bg-transparent border-none cursor-pointer flex items-center gap-1 uppercase tracking-widest text-[0.6rem]"
          >
            <Edit3 size={10} /> Admin Access
          </button>
        </div>
        <p className="text-[#B8883A] mt-4 md:mt-0">Crafted with Fine Taste</p>
      </div>

      {/* EDITOR PANEL */}
      <AnimatePresence>
        {editorOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditorOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[1000]"
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 w-full md:w-[480px] h-full bg-[#111110] border-l border-[#B8883A]/25 z-[1001] shadow-2xl overflow-y-auto flex flex-col"
            >
              <div className="sticky top-0 bg-[#111110] border-b border-[#B8883A]/25 p-6 flex items-center justify-between z-10">
                <div>
                  <h2 className="font-['Playfair_Display'] text-xl text-[#B8883A]">Control Center</h2>
                  <p className="text-[0.7rem] text-[#6B6560] tracking-wider uppercase mt-1">Manage your restaurant online</p>
                </div>
                <button 
                  onClick={() => setEditorOpen(false)}
                  className="bg-[#FAF6EF]/10 p-2 hover:bg-[#FAF6EF]/20 text-[#FAF6EF] transition-all border-none cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              {!user ? (
                <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
                  <div className="w-20 h-20 bg-[#B8883A]/10 flex items-center justify-center rounded-full mb-6">
                    <LogIn size={32} className="text-[#B8883A]" />
                  </div>
                  <h3 className="text-xl font-['Playfair_Display'] mb-4">Authentication Required</h3>
                  <p className="text-sm text-[#6B6560] mb-8 leading-relaxed">Please sign in with Google to access the website editor and manage reservations.</p>
                  <button 
                    onClick={handleLogin}
                    className="w-full bg-[#B8883A] text-[#1C1C1A] py-4 rounded-none font-semibold tracking-widest uppercase text-xs flex items-center justify-center gap-3 hover:bg-[#D4A85A] transition-all cursor-pointer border-none"
                  >
                    <LogIn size={16} /> Sign in with Google
                  </button>
                </div>
              ) : !userRole ? (
                <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
                  <div className="w-20 h-20 bg-red-500/10 flex items-center justify-center rounded-full mb-6">
                    <X size={32} className="text-red-500" />
                  </div>
                  <h3 className="text-xl font-['Playfair_Display'] mb-4">Access Denied</h3>
                  <p className="text-sm text-[#6B6560] mb-8 leading-relaxed">Your account ({user.email}) is not authorized to access the staff panel. Only registered staff or administrators can manage this site.</p>
                  <button 
                    onClick={handleLogout}
                    className="w-full border border-[#B8883A]/25 text-[#B8883A] py-4 rounded-none font-semibold tracking-widest uppercase text-xs hover:bg-[#B8883A]/5 transition-all cursor-pointer bg-transparent"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="flex-1 flex flex-col">
                  {/* TABS */}
                  <div className="flex border-b border-[#B8883A]/25">
                    {userRole === 'admin' && (
                      <button 
                        onClick={() => setActiveEditorTab('info')}
                        className={
                          `flex-1 py-4 text-[0.65rem] tracking-[0.25em] uppercase font-semibold transition-all cursor-pointer border-none ${
                          activeEditorTab === 'info' ? "text-[#B8883A] bg-[#B8883A]/5 border-b-2 border-b-[#B8883A]" : "text-[#6B6560] bg-transparent"}`
                        }
                      >
                        Website Info
                      </button>
                    )}
                    <button 
                      onClick={() => {
                        setActiveEditorTab('reservations');
                      }}
                      className={
                        `flex-1 py-4 text-[0.65rem] tracking-[0.25em] uppercase font-semibold transition-all cursor-pointer border-none ${
                        activeEditorTab === 'reservations' || userRole === 'staff' ? "text-[#B8883A] bg-[#B8883A]/5 border-b-2 border-b-[#B8883A]" : "text-[#6B6560] bg-transparent"}`
                      }
                    >
                      Reservations ({reservations.length})
                    </button>
                  </div>

                  <div className="p-6">
                    {(activeEditorTab === 'info' && userRole === 'admin') ? (
                      <div className="space-y-8">
                        <section>
                          <div className="text-[0.6rem] tracking-[0.3em] uppercase text-[#B8883A] mb-6 flex items-center gap-3">
                            <span className="w-4 h-px bg-[#B8883A]/40" /> Essentials
                          </div>
                          <div className="space-y-4">
                            <EditorField label="Restaurant Name" value={settings.name} onChange={(v) => handleSettingsUpdate({name: v})} />
                            <EditorField label="Location Key" value={settings.eyebrow} onChange={(v) => handleSettingsUpdate({eyebrow: v})} />
                            <EditorField label="Hero Title" value={settings.headline} onChange={(v) => handleSettingsUpdate({headline: v})} />
                            <EditorField label="Hero Subtitle" value={settings.subtitle} type="textarea" onChange={(v) => handleSettingsUpdate({subtitle: v})} />
                          </div>
                        </section>

                        <section>
                          <div className="text-[0.6rem] tracking-[0.3em] uppercase text-[#B8883A] mb-6 flex items-center gap-3">
                            <span className="w-4 h-px bg-[#B8883A]/40" /> Social Presence
                          </div>
                          <div className="space-y-4">
                            <EditorField label="WhatsApp Link" value={settings.whatsapp} onChange={(v) => handleSettingsUpdate({whatsapp: v})} />
                            <EditorField label="Instagram Link" value={settings.instagram} onChange={(v) => handleSettingsUpdate({instagram: v})} />
                            <EditorField label="TikTok Link" value={settings.tiktok} onChange={(v) => handleSettingsUpdate({tiktok: v})} />
                          </div>
                        </section>

                        <section>
                          <div className="text-[0.6rem] tracking-[0.3em] uppercase text-[#B8883A] mb-6 flex items-center gap-3">
                            <span className="w-4 h-px bg-[#B8883A]/40" /> Contact & Hours
                          </div>
                          <div className="space-y-4">
                            <EditorField label="Phone" value={settings.phone} onChange={(v) => handleSettingsUpdate({phone: v})} />
                            <EditorField label="Email" value={settings.email} onChange={(v) => handleSettingsUpdate({email: v})} />
                            <EditorField label="Address Line 1" value={settings.addr1} onChange={(v) => handleSettingsUpdate({addr1: v})} />
                            <EditorField label="Address Line 2" value={settings.addr2} onChange={(v) => handleSettingsUpdate({addr2: v})} />
                            <EditorField label="Hours (Weekdays)" value={settings.h1} onChange={(v) => handleSettingsUpdate({h1: v})} />
                            <EditorField label="Hours (Weekend)" value={settings.h2} onChange={(v) => handleSettingsUpdate({h2: v})} />
                          </div>
                        </section>

                        <button 
                          onClick={handleLogout}
                          className="w-full mt-12 py-4 text-[#6B6560] hover:text-[#B8883A] transition-all text-xs tracking-widest uppercase flex items-center justify-center gap-2 border-t border-[#B8883A]/10 bg-transparent cursor-pointer border-none"
                        >
                          <LogOut size={14} /> Sign Out
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {reservations.length === 0 ? (
                          <div className="text-center py-20">
                            <Calendar size={48} className="text-[#B8883A]/20 mx-auto mb-4" />
                            <p className="text-[#6B6560] text-sm">No reservations yet.</p>
                          </div>
                        ) : (
                          reservations.map((res) => (
                            <div key={res.id} className="bg-[#FAF6EF]/5 border border-[#B8883A]/25 p-5 space-y-3">
                              <div className="flex justify-between items-start">
                                <div>
                                  <h4 className="font-medium text-[#FAF6EF]">{res.fullName}</h4>
                                  <p className="text-xs text-[#B8883A] mt-1">{res.contactInfo}</p>
                                </div>
                                <div className="flex flex-col items-end gap-2">
                                  <span className={
                                    `text-[0.6rem] uppercase font-bold tracking-widest px-2 py-1 ${
                                    res.status === 'pending' ? "bg-[#B8883A] text-[#1C1C1A]" : "bg-[#2d6a2d] text-white"}`
                                  }>
                                    {res.status}
                                  </span>
                                  <div className="flex gap-2">
                                    {res.status === 'pending' && (
                                      <button 
                                        onClick={() => handleUpdateReservationStatus(res.id, 'completed')}
                                        className="bg-transparent border border-[#2d6a2d]/40 p-1.5 text-[#2d6a2d] hover:bg-[#2d6a2d] hover:text-white transition-all cursor-pointer"
                                        title="Mark as Completed"
                                      >
                                        <CheckCircle size={14} />
                                      </button>
                                    )}
                                    <button 
                                      onClick={() => handleDeleteReservation(res.id)}
                                      className="bg-transparent border border-red-500/40 p-1.5 text-red-500 hover:bg-red-500 hover:text-white transition-all cursor-pointer"
                                      title="Delete Reservation"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </div>
                                </div>
                              </div>
                              <div className="flex gap-4 text-xs text-[#6B6560]">
                                <span className="flex items-center gap-1.5"><Calendar size={12} /> {res.date}</span>
                                <span className="flex items-center gap-1.5"><Clock size={12} /> {res.time}</span>
                                <span className="flex items-center gap-1.5"><Users size={12} /> {res.guests}</span>
                              </div>
                              <div className="pt-2 border-t border-[#B8883A]/10 text-[0.7rem] text-[#6B6560]">
                                {res.occasion} · Made on {res.createdAt?.toDate().toLocaleDateString()}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function EditorField({ label, value, onChange, type = 'text' }: { label: string, value: string, onChange: (v: string) => void, type?: 'text' | 'textarea' }) {
  return (
    <div className="flex flex-col">
      <label className="text-[0.6rem] tracking-wider uppercase text-[#6B6560] mb-2">{label}</label>
      {type === 'textarea' ? (
        <textarea 
          value={value} 
          onChange={(e) => onChange(e.target.value)}
          className="bg-[#FAF6EF]/5 border border-[#B8883A]/20 text-[#FAF6EF] text-sm p-3 focus:border-[#B8883A] outline-none transition-all resize-none h-24"
        />
      ) : (
        <input 
          type="text" 
          value={value} 
          onChange={(e) => onChange(e.target.value)}
          className="bg-[#FAF6EF]/5 border border-[#B8883A]/20 text-[#FAF6EF] text-sm p-3 focus:border-[#B8883A] outline-none transition-all"
        />
      )}
    </div>
  );
}
