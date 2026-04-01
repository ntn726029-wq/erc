import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleReCaptchaProvider, useGoogleReCaptcha } from "react-google-recaptcha-v3";
import { 
  User as UserIcon, 
  Phone, 
  MapPin, 
  Lock, 
  LogOut, 
  CheckCircle, 
  Clock, 
  Radio, 
  Plus, 
  Users, 
  Shield,
  ShieldCheck,
  ChevronRight,
  Trash2,
  Ban,
  Map as MapIcon,
  AlertCircle,
  Settings,
  RefreshCw,
  Mic,
  MicOff,
  Globe,
  MessageSquare,
  Heart,
  MessageCircle,
  Share2,
  X,
  Send,
  Image as ImageIcon,
  Loader2,
  Check,
  Camera,
  Mail,
  Bell,
  Volume2,
  XCircle
} from 'lucide-react';
import { User, Channel, Location, Message, Post, SOSAlert, Notification } from './types';
import { FIELD_LABELS, REGISTRATION_FIELDS } from './constants';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { uploadImageToDrive } from './lib/upload';
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut,
  sendPasswordResetEmail,
  confirmPasswordReset,
  verifyPasswordResetCode,
  sendEmailVerification,
  applyActionCode,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  GoogleAuthProvider,
  signInWithPopup
} from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc, 
  onSnapshot, 
  collection, 
  query, 
  orderBy, 
  addDoc, 
  updateDoc, 
  deleteDoc,
  where,
  serverTimestamp,
  getDocs,
  limit
} from 'firebase/firestore';

import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import AgoraRTC, { IAgoraRTCClient, ILocalAudioTrack, IRemoteAudioTrack } from 'agora-rtc-sdk-ng';

// Fix Leaflet marker icon issue
const DefaultIcon = L.icon({
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

const GOVERNORATES = [
  "مطروح", "القاهرة", "الإسكندرية", "الجيزة", "القليوبية", "الدقهلية", "البحيرة", 
  "الشرقية", "الغربية", "المنوفية", "دمياط", "كفر الشيخ", "بورسعيد", 
  "الإسماعيلية", "السويس", "الفيوم", "بني سويف", "المنيا", "أسيوط", 
  "سوهاج", "قنا", "الأقصر", "أسوان", "البحر الأحمر", "الوادي الجديد", 
  "شمال سيناء", "جنوب سيناء"
];

const PRIMARY_COLOR = "#ED1C24";

// Input Sanitization helper
const sanitizeInput = (text: string, maxLength: number = 255) => {
  if (!text) return '';
  // Remove HTML tags
  let sanitized = text.replace(/<[^>]*>?/gm, '');
  // Remove potential script/link injections
  sanitized = sanitized.replace(/javascript:/gi, '');
  sanitized = sanitized.replace(/on\w+=/gi, '');
  // Limit length
  return sanitized.slice(0, maxLength);
};

// reCAPTCHA v3 Site Key
const RECAPTCHA_SITE_KEY = (import.meta as any).env.VITE_RECAPTCHA_SITE_KEY || "6LcyGZssAAAAAHGBvyrpSNnRT5pSHb6MgILJXi47";

// Visual CAPTCHA Component for Password Reset
function VisualCaptcha({ onVerify }: { onVerify: (isValid: boolean) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [captchaText, setCaptchaText] = useState('');
  const [userInput, setUserInput] = useState('');

  const generateCaptcha = useCallback(() => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    let result = '';
    for (let i = 0; i < 6; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setCaptchaText(result);
    setUserInput('');
    onVerify(false);

    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        // Clear background with a slight gradient or pattern
        const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        gradient.addColorStop(0, '#f1f5f9');
        gradient.addColorStop(1, '#e2e8f0');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Add background noise (lines)
        for (let i = 0; i < 25; i++) {
          ctx.strokeStyle = `rgba(${Math.random() * 150}, ${Math.random() * 150}, ${Math.random() * 150}, 0.3)`;
          ctx.lineWidth = Math.random() * 3;
          ctx.beginPath();
          ctx.moveTo(Math.random() * canvas.width, Math.random() * canvas.height);
          ctx.lineTo(Math.random() * canvas.width, Math.random() * canvas.height);
          ctx.stroke();
        }

        // Add background noise (circles)
        for (let i = 0; i < 15; i++) {
          ctx.strokeStyle = `rgba(${Math.random() * 100}, ${Math.random() * 100}, ${Math.random() * 100}, 0.2)`;
          ctx.beginPath();
          ctx.arc(Math.random() * canvas.width, Math.random() * canvas.height, Math.random() * 25, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Draw text with heavy distortion
        ctx.textBaseline = 'middle';
        const startX = 10;

        for (let i = 0; i < result.length; i++) {
          ctx.save();
          const x = startX + i * 22 + (Math.random() - 0.5) * 8;
          const y = canvas.height / 2 + (Math.random() - 0.5) * 12;
          
          ctx.translate(x, y);
          ctx.rotate((Math.random() - 0.5) * 1.2); // Even more rotation
          ctx.scale(0.7 + Math.random() * 0.6, 0.7 + Math.random() * 0.6); // Random scale
          
          // Random font for each character
          const fonts = ['bold 26px "Courier New"', 'bold 28px "Georgia"', 'bold 24px "Arial"', 'bold 27px "Verdana"', 'italic bold 25px serif'];
          ctx.font = fonts[Math.floor(Math.random() * fonts.length)];
          
          // Random color for each character
          ctx.fillStyle = `rgb(${Math.random() * 80}, ${Math.random() * 80}, ${Math.random() * 80})`;
          
          // Add shadow/glow to make it harder for OCR but readable for humans
          ctx.shadowBlur = 4;
          ctx.shadowColor = 'rgba(0,0,0,0.5)';
          
          ctx.fillText(result[i], 0, 0);
          ctx.restore();
        }

        // Add foreground noise (curves)
        for (let i = 0; i < 6; i++) {
          ctx.strokeStyle = `rgba(${Math.random() * 255}, ${Math.random() * 255}, ${Math.random() * 255}, 0.5)`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, Math.random() * canvas.height);
          ctx.bezierCurveTo(
            canvas.width / 3, Math.random() * canvas.height,
            (canvas.width / 3) * 2, Math.random() * canvas.height,
            canvas.width, Math.random() * canvas.height
          );
          ctx.stroke();
        }

        // Add some "salt and pepper" noise
        for (let i = 0; i < 100; i++) {
          ctx.fillStyle = `rgba(${Math.random() * 255}, ${Math.random() * 255}, ${Math.random() * 255}, 0.5)`;
          ctx.fillRect(Math.random() * canvas.width, Math.random() * canvas.height, 1.5, 1.5);
        }

        // Add foreground noise (dots)
        for (let i = 0; i < 100; i++) {
          ctx.fillStyle = `rgba(${Math.random() * 255}, ${Math.random() * 255}, ${Math.random() * 255}, 0.5)`;
          ctx.beginPath();
          ctx.arc(Math.random() * canvas.width, Math.random() * canvas.height, 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }, [onVerify]);

  useEffect(() => {
    generateCaptcha();
  }, [generateCaptcha]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setUserInput(val);
    onVerify(val.toLowerCase() === captchaText.toLowerCase());
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <canvas 
          ref={canvasRef} 
          width={150} 
          height={50} 
          className="rounded-lg border border-slate-200 bg-slate-50 shadow-inner"
        />
        <button 
          type="button"
          onClick={generateCaptcha}
          className="p-2 text-slate-400 hover:text-[#ED1C24] transition-colors"
          title="تغيير الرمز"
        >
          <RefreshCw className="w-5 h-5" />
        </button>
      </div>
      <input 
        type="text"
        placeholder="أدخل الرمز الظاهر أعلاه"
        className="input-field text-center tracking-[0.5em] font-mono"
        value={userInput}
        onChange={handleInputChange}
        required
      />
    </div>
  );
}

export default function App() {
  return (
    <GoogleReCaptchaProvider reCaptchaKey={RECAPTCHA_SITE_KEY} language="ar">
      <AppContent />
    </GoogleReCaptchaProvider>
  );
}

function ResetPasswordScreen({ code, onComplete }: { code: string, onComplete: () => void }) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const verifyCode = async () => {
      try {
        await verifyPasswordResetCode(auth, code);
        setVerifying(false);
      } catch (err: any) {
        console.error("Verify reset code error:", err);
        setError('رابط إعادة تعيين كلمة المرور غير صالح أو منتهي الصلاحية.');
        setVerifying(false);
      }
    };
    verifyCode();
  }, [code]);

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setNewPassword(val);
    if (val && val.length < 6) {
      setValidationErrors(prev => ({ ...prev, password: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' }));
    } else {
      setValidationErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.password;
        return newErrors;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError('كلمات المرور غير متطابقة');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await confirmPasswordReset(auth, code, newPassword);
      setSuccess(true);
      setTimeout(onComplete, 5000);
    } catch (err: any) {
      console.error("Reset confirm error:", err);
      setError('فشل إعادة تعيين كلمة المرور. ربما انتهت صلاحية الرابط أو تم استخدامه من قبل.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 font-sans" dir="rtl">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white rounded-[32px] w-full max-w-md overflow-hidden shadow-2xl border border-red-50"
      >
        <div className="bg-[#ED1C24] p-8 text-white text-center">
          <div className="w-20 h-20 bg-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
            <Logo className="w-16 h-16" />
          </div>
          <h3 className="text-xl font-bold">الهلال الأحمر المصري</h3>
          <p className="text-white/80 text-sm mt-1">فرع مطروح - إعادة تعيين كلمة المرور</p>
        </div>
        
        <div className="p-8 space-y-6">
          {verifying ? (
            <div className="text-center py-8 space-y-4">
              <Loader2 className="w-12 h-12 text-[#ED1C24] animate-spin mx-auto" />
              <p className="text-slate-500">جاري التحقق من الرابط...</p>
            </div>
          ) : success ? (
            <div className="text-center py-8 space-y-4">
              <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle className="w-10 h-10 text-green-500" />
              </div>
              <h4 className="text-xl font-bold text-slate-900">تم تغيير كلمة المرور بنجاح</h4>
              <p className="text-slate-500">يمكنكم الآن تسجيل الدخول باستخدام كلمة المرور الجديدة.</p>
              <button 
                onClick={onComplete}
                className="btn-primary w-full py-3 mt-4"
              >
                العودة لتسجيل الدخول
              </button>
            </div>
          ) : error && !newPassword ? (
            <div className="text-center py-8 space-y-4">
              <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto">
                <X className="w-10 h-10 text-red-500" />
              </div>
              <h4 className="text-xl font-bold text-slate-900">فشل الطلب</h4>
              <p className="text-red-600">{error}</p>
              <button 
                onClick={onComplete}
                className="btn-primary w-full py-3 mt-4"
              >
                العودة لتسجيل الدخول
              </button>
            </div>
          ) : (
            <>
              <div className="text-center">
                <p className="text-slate-500 text-sm leading-relaxed">
                  يرجى إدخال كلمة المرور الجديدة لحسابكم الموقر.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 mr-1 uppercase tracking-wider">كلمة المرور الجديدة</label>
                  <div className="relative">
                    <Lock className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                    <input 
                      type="password" 
                      placeholder="••••••••"
                      className={`input-field pr-12 ${validationErrors.password ? 'border-red-300' : ''}`} 
                      value={newPassword}
                      onChange={handlePasswordChange}
                      required
                    />
                  </div>
                  {validationErrors.password && <p className="text-[11px] text-red-500 mr-1">{validationErrors.password}</p>}
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 mr-1 uppercase tracking-wider">تأكيد كلمة المرور</label>
                  <div className="relative">
                    <Lock className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                    <input 
                      type="password" 
                      placeholder="••••••••"
                      className="input-field pr-12" 
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {error && (
                  <div className="p-4 bg-red-50 text-red-700 rounded-2xl text-sm flex items-center gap-3 border border-red-100">
                    <AlertCircle className="w-5 h-5 flex-shrink-0" />
                    <p className="font-medium">{error}</p>
                  </div>
                )}

                <button 
                  type="submit" 
                  disabled={loading}
                  className="btn-primary w-full py-4 text-lg shadow-lg shadow-red-200"
                >
                  {loading ? 'جاري الحفظ...' : 'حفظ كلمة المرور الجديدة'}
                </button>
              </form>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}

function VerifyEmailScreen({ code, onComplete }: { code: string, onComplete: () => void }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const verify = async () => {
      try {
        await applyActionCode(auth, code);
        setSuccess(true);
        setTimeout(onComplete, 3000);
      } catch (err: any) {
        console.error("Verify email error:", err);
        setError('فشل التحقق من البريد الإلكتروني. ربما انتهت صلاحية الرابط أو تم استخدامه من قبل.');
      } finally {
        setLoading(false);
      }
    };
    verify();
  }, [code, onComplete]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 font-sans" dir="rtl">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white rounded-[32px] w-full max-w-md overflow-hidden shadow-2xl border border-red-50"
      >
        <div className="bg-[#ED1C24] p-8 text-white text-center">
          <div className="w-20 h-20 bg-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
            <Logo className="w-16 h-16" />
          </div>
          <h3 className="text-xl font-bold">الهلال الأحمر المصري</h3>
          <p className="text-white/80 text-sm mt-1">فرع مطروح - التحقق من البريد الإلكتروني</p>
        </div>
        
        <div className="p-8 space-y-6 text-center">
          {loading ? (
            <div className="py-8 space-y-4">
              <Loader2 className="w-12 h-12 text-[#ED1C24] animate-spin mx-auto" />
              <p className="text-slate-500">جاري التحقق من بريدكم الإلكتروني...</p>
            </div>
          ) : success ? (
            <div className="py-8 space-y-4">
              <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle className="w-10 h-10 text-green-500" />
              </div>
              <h4 className="text-xl font-bold text-slate-900">تم التحقق بنجاح</h4>
              <p className="text-slate-500">شكراً لكم، تم تفعيل بريدكم الإلكتروني بنجاح. سيتم تحويلكم الآن...</p>
            </div>
          ) : (
            <div className="py-8 space-y-4">
              <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto">
                <X className="w-10 h-10 text-red-500" />
              </div>
              <h4 className="text-xl font-bold text-slate-900">فشل التحقق</h4>
              <p className="text-red-600">{error}</p>
              <button 
                onClick={onComplete}
                className="btn-primary w-full py-3"
              >
                العودة لتسجيل الدخول
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

function AppContent() {
  const [user, setUser] = useState<User | null>(null);
  const [screen, setScreen] = useState<'login' | 'register' | 'dashboard' | 'admin' | 'adminLogin'>(
    window.location.pathname.includes('admin-tool') ? 'adminLogin' : 'login'
  );
  const [loading, setLoading] = useState(true);
  const [isAdminPath, setIsAdminPath] = useState(window.location.pathname.includes('admin-tool'));
  const [resetCode, setResetCode] = useState<string | null>(null);
  const [verifyCode, setVerifyCode] = useState<string | null>(null);
  const [prefilledEmail, setPrefilledEmail] = useState<string>('');
  
  useEffect(() => {
    const bootstrapAdmin = async () => {
      try {
        const adminConfigRef = doc(db, 'system_config', 'admin');
        const adminConfigSnap = await getDoc(adminConfigRef);

        // If admin config doesn't exist, we try to set a default or wait for first user
        if (!adminConfigSnap.exists()) {
          console.log("Admin config not found. Will be set upon first registration.");
        }
      } catch (err: any) {
        // Only log if it's not a permission error during initial load (which is expected if not logged in)
        if (err.code === 'permission-denied') {
          // Silent failure is expected during initial load when not logged in
          return;
        }
        handleFirestoreError(err, OperationType.GET, 'system_config/admin');
      }
    };
    bootstrapAdmin();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode');
    const code = params.get('oobCode');
    if (mode === 'resetPassword' && code) {
      setResetCode(code);
    } else if (mode === 'verifyEmail' && code) {
      setVerifyCode(code);
    }
  }, []);

  useEffect(() => {
    console.log("AppContent state:", { screen, user: user?.id, isAdminPath });
  }, [screen, user, isAdminPath]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      const currentIsAdminPath = window.location.pathname.includes('admin-tool');
      if (firebaseUser) {
        try {
          const userRef = doc(db, 'users', firebaseUser.uid);
          let userDoc = await getDoc(userRef);
          
          // Force admin role for the specific admin email if it's not set
          if (firebaseUser.email === 'ntn726029@gmail.com') {
            if (!userDoc.exists() || userDoc.data()?.role !== 'admin' || userDoc.data()?.status !== 'approved') {
              console.log("Ensuring admin role and active status for:", firebaseUser.email);
              const adminData = {
                uid: firebaseUser.uid,
                email: firebaseUser.email,
                name: userDoc.exists() ? (userDoc.data()?.name || 'مدير النظام') : 'مدير النظام',
                role: 'admin',
                status: 'approved',
                is_email_verified: firebaseUser.emailVerified,
                created_at: userDoc.exists() ? (userDoc.data()?.created_at || new Date().toISOString()) : new Date().toISOString()
              };
              await setDoc(userRef, adminData, { merge: true });
              userDoc = await getDoc(userRef);
            }
          }

          if (userDoc.exists()) {
            const userData = { id: firebaseUser.uid, ...userDoc.data() } as User;
            
            // Final check for admin email to ensure role is correct in state
            if (firebaseUser.email === 'ntn726029@gmail.com' && userData.role !== 'admin') {
              userData.role = 'admin';
              userData.status = 'approved';
            }

            setUser(userData);
            if (userData.role === 'admin') {
              setScreen('admin');
            } else {
              setScreen('dashboard');
            }
          } else {
            // User exists in Auth but not in Firestore
            if (firebaseUser.email === 'ntn726029@gmail.com') {
              // If it's the admin, we've already tried to bootstrap it above.
              // We'll set a temporary admin state to avoid the login screen.
              const tempAdmin: User = {
                id: firebaseUser.uid,
                email: firebaseUser.email,
                name: 'مدير النظام',
                role: 'admin',
                status: 'approved',
                is_email_verified: firebaseUser.emailVerified,
                created_at: new Date().toISOString(),
                phone: '',
                membership_number: '',
                emergency_phone: '',
                governorate: '',
                channel_id: null,
                is_banned: 0
              };
              setUser(tempAdmin);
              setScreen('admin');
            } else {
              setUser(null);
              if (!currentIsAdminPath) setScreen('login');
            }
          }
        } catch (error) {
          console.error("Error fetching user data:", error);
          setUser(null);
          if (!currentIsAdminPath) setScreen('login');
        }
      } else {
        setUser(null);
        if (!currentIsAdminPath) setScreen('login');
        else setScreen('adminLogin');
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [isAdminPath]);

  const handleLogout = async () => {
    await signOut(auth);
    setUser(null);
    setScreen(isAdminPath ? 'adminLogin' : 'login');
  };

  if (resetCode) {
    return <ResetPasswordScreen code={resetCode} onComplete={() => {
      setResetCode(null);
      window.history.replaceState({}, document.title, window.location.pathname);
      setScreen(isAdminPath ? 'adminLogin' : 'login');
    }} />;
  }

  if (verifyCode) {
    return <VerifyEmailScreen code={verifyCode} onComplete={() => {
      setVerifyCode(null);
      window.history.replaceState({}, document.title, window.location.pathname);
      setScreen('login');
    }} />;
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#ED1C24]"></div>
      </div>
    );
  }

  // If user is trying to access admin dashboard but not on the secret path
  if (screen === 'admin' && !isAdminPath) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-white p-6 text-center font-sans">
        <div className="w-20 h-20 bg-red-50 rounded-2xl flex items-center justify-center mb-6">
          <ShieldCheck className="w-10 h-10 text-[#ED1C24]" />
        </div>
        <h2 className="text-2xl font-bold text-slate-800">أنت مسجل كمدير نظام</h2>
        <p className="text-slate-500 mt-4 max-w-md leading-relaxed">
          يرجى استخدام الرابط الخاص بلوحة التحكم للوصول إلى أدوات الإدارة.
        </p>
        <div className="mt-8 p-4 bg-slate-50 rounded-2xl border border-slate-100 w-full max-w-sm">
          <p className="text-xs text-slate-400 mb-2 uppercase font-bold tracking-wider">رابط لوحة التحكم</p>
          <code className="text-sm text-[#ED1C24] font-mono break-all">
            {window.location.origin}/admin-tool
          </code>
        </div>
        <div className="flex flex-col gap-3 mt-8 w-full max-w-sm">
          <button 
            onClick={() => window.location.href = '/admin-tool'}
            className="btn-primary w-full py-3"
          >
            الانتقال للوحة التحكم
          </button>
          <button 
            onClick={handleLogout}
            className="text-slate-500 text-sm hover:underline"
          >
            تسجيل الخروج
          </button>
        </div>
      </div>
    );
  }

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 font-sans">
      <AnimatePresence mode="wait">
        {screen === 'login' && !isAdminPath && (
          <LoginScreen 
            key="login" 
            setPrefilledEmail={setPrefilledEmail}
            onLogin={(u) => { 
              setUser(u); 
              setScreen(u.role === 'admin' ? 'admin' : 'dashboard'); 
            }} 
            onSwitch={() => setScreen('register')} 
          />
        )}
        {screen === 'register' && !isAdminPath && (
          <RegisterScreen 
            key="register" 
            prefilledEmail={prefilledEmail}
            onRegister={() => {
              setPrefilledEmail('');
              setScreen('login');
            }} 
            onSwitch={() => {
              setPrefilledEmail('');
              setScreen('login');
            }} 
          />
        )}
        {screen === 'adminLogin' && (
          <AdminLoginScreen 
            key="adminLogin" 
            onSuccess={() => {}} 
          />
        )}
        {screen === 'dashboard' && user && (
          <UserDashboard key="dashboard" user={user} onLogout={handleLogout} />
        )}
        {screen === 'admin' && user && user.role === 'admin' && isAdminPath && (
          <AdminDashboard key="admin" onLogout={handleLogout} />
        )}
      </AnimatePresence>
      <div id="recaptcha-container" style={{ display: 'none' }}></div>
    </div>
  );
}

function AdminLoginScreen({ onSuccess }: { onSuccess: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { executeRecaptcha } = useGoogleReCaptcha();
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetStatus, setResetStatus] = useState<{ type: 'success' | 'error' | '', text: string }>({ type: '', text: '' });
  const [lastResetTime, setLastResetTime] = useState(0);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [showOTPStep, setShowOTPStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [userPhone, setUserPhone] = useState('');
  const [adminEmail, setAdminEmail] = useState('');

  useEffect(() => {
    const fetchAdminEmail = async () => {
      try {
        const adminConfigRef = doc(db, 'system_config', 'admin');
        const adminConfigSnap = await getDoc(adminConfigRef);
        if (adminConfigSnap.exists()) {
          setAdminEmail(adminConfigSnap.data().admin_email);
        }
      } catch (err) {
        console.error("Error fetching admin email:", err);
      }
    };
    fetchAdminEmail();
  }, []);
  const [showNewPasswordStep, setShowNewPasswordStep] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const validateEmail = (email: string) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  };

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setEmail(val);
    if (val && !validateEmail(val)) {
      setValidationErrors(prev => ({ ...prev, email: 'يرجى إدخال بريد إلكتروني صحيح' }));
    } else {
      setValidationErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.email;
        return newErrors;
      });
    }
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setPassword(val);
    if (val && val.length < 6) {
      setValidationErrors(prev => ({ ...prev, password: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' }));
    } else {
      setValidationErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.password;
        return newErrors;
      });
    }
  };

  const handleResetEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setResetEmail(val);
    if (val && !validateEmail(val)) {
      setValidationErrors(prev => ({ ...prev, resetEmail: 'يرجى إدخال بريد إلكتروني صحيح' }));
    } else {
      setValidationErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.resetEmail;
        return newErrors;
      });
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!executeRecaptcha) {
      setError('جاري تحميل نظام التحقق...');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const token = await executeRecaptcha('admin_login');
      
      // Use adminEmail from DB if available, otherwise fallback
      const targetEmail = adminEmail || 'ntn726029@gmail.com';
      const normalizedEmail = targetEmail.toLowerCase().trim();
      const loginPassword = password;
      
      if (!loginPassword) {
        setError('يرجى إدخال كلمة المرور');
        setLoading(false);
        return;
      }

      const userCredential = await signInWithEmailAndPassword(auth, normalizedEmail, loginPassword);
      
      const user = userCredential.user;
      const userRef = doc(db, 'users', user.uid);
      let userDoc = await getDoc(userRef);
      
      // Force admin role for the specific admin email if it's not set correctly
      if (normalizedEmail === 'ntn726029@gmail.com' || (adminEmail && normalizedEmail === adminEmail.toLowerCase().trim())) {
        if (!userDoc.exists() || userDoc.data()?.role !== 'admin' || userDoc.data()?.status !== 'approved') {
          console.log("Ensuring admin role and active status for:", normalizedEmail);
          const adminData = {
            uid: user.uid,
            email: normalizedEmail,
            name: userDoc.exists() ? (userDoc.data()?.name || 'مدير النظام') : 'مدير النظام',
            role: 'admin',
            status: 'approved',
            is_email_verified: user.emailVerified,
            created_at: userDoc.exists() ? (userDoc.data()?.created_at || new Date().toISOString()) : new Date().toISOString()
          };
          await setDoc(userRef, adminData, { merge: true });
          userDoc = await getDoc(userRef);
        }
      }

      const isKnownAdmin = normalizedEmail === 'ntn726029@gmail.com' || (adminEmail && normalizedEmail === adminEmail.toLowerCase().trim());

      if (userDoc.exists() && userDoc.data()?.role === 'admin') {
        onSuccess();
      } else if (isKnownAdmin) {
        // If it's a known admin but the role isn't set yet, we've already tried to set it above.
        // We'll wait a brief moment for the Firestore update to propagate or just proceed
        // as the onAuthStateChanged listener will handle the final state.
        onSuccess();
      } else {
        setError('عذراً، هذا الحساب ليس لديه صلاحيات مدير');
        await signOut(auth);
      }
    } catch (err: any) {
      console.error("Admin login error:", err);
      if (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential' || err.code === 'auth/invalid-email') {
        setError('بيانات الدخول غير صحيحة. يرجى التأكد من كلمة المرور.');
      } else if (err.code === 'auth/wrong-password') {
        setError('كلمة المرور غير صحيحة');
      } else if (err.code === 'auth/network-request-failed') {
        setError('فشل الاتصال بالشبكة. يرجى التحقق من اتصالك');
      } else if (err.code === 'auth/too-many-requests') {
        setError('محاولات كثيرة خاطئة. تم حظر الدخول مؤقتاً');
      } else if (err.code === 'auth/operation-not-allowed') {
        setError('خاصية الدخول بالبريد غير مفعلة. يرجى تفعيل "Email/Password" من Firebase Console.');
      } else {
        setError(`فشل تسجيل الدخول: ${err.message || 'يرجى المحاولة لاحقاً'}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Use adminEmail from DB if available, otherwise fallback (though it should be bootstrapped)
    const targetEmail = adminEmail || 'ntn726029@gmail.com';
    const normalizedResetEmail = targetEmail.toLowerCase().trim();
    
    // 1. Rate Limiting (2 minutes)
    const now = Date.now();
    if (now - lastResetTime < 120000) {
      const remainingSeconds = Math.ceil((120000 - (now - lastResetTime)) / 1000);
      setResetStatus({ type: 'error', text: `يرجى الانتظار ${remainingSeconds} ثانية قبل محاولة إرسال طلب آخر.` });
      return;
    }
    
    setLoading(true);
    setResetStatus({ type: '', text: '' });
    
    try {
      const actionCodeSettings = {
        url: `${window.location.origin}/?mode=resetPassword`,
        handleCodeInApp: true,
      };
      
      /* 
       * NOTE FOR USER: To include the Egyptian Red Crescent logo in the email and improve deliverability:
       * 1. Go to Firebase Console -> Authentication -> Templates -> Password reset.
       * 2. Add the logo URL: https://ultimate-pink-yrfl2dtdcd.edgeone.app/g,g.png
       * 3. Ensure your domain is verified in Firebase to avoid the "Spam" folder.
       * 4. Set the sender name to "الهلال الأحمر المصري".
       */
      await sendPasswordResetEmail(auth, normalizedResetEmail, actionCodeSettings);
      
      // Create a reset request in Firestore for admin visibility
      try {
        await addDoc(collection(db, 'reset_requests'), {
          email: normalizedResetEmail,
          status: 'sent',
          createdAt: new Date().toISOString(),
          source: 'admin_panel'
        });
      } catch (err) {
        console.error("Error creating reset request record:", err);
      }

      setLastResetTime(now);
      setResetStatus({ 
        type: 'success', 
        text: `تم إرسال رابط إعادة تعيين كلمة المرور بنجاح.` 
      });
    } catch (err: any) {
      console.error("Reset error:", err);
      if (err.code === 'auth/too-many-requests') {
        setResetStatus({ type: 'error', text: 'لقد قمت بطلب إعادة تعيين كلمة المرور عدة مرات. تم حظر الطلبات مؤقتاً لحماية حسابك.' });
      } else {
        setResetStatus({ 
          type: 'error', 
          text: 'فشل إرسال رابط إعادة التعيين. يرجى التأكد من إعدادات البريد الإلكتروني في لوحة تحكم Firebase.' 
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen flex items-center justify-center p-6 bg-slate-50"
    >
      <div className="w-full max-w-md bg-white rounded-3xl p-8 shadow-xl border border-slate-100">
        <div className="flex flex-col items-center mb-8">
          <div className="w-20 h-20 bg-red-50 rounded-2xl flex items-center justify-center mb-4">
            <ShieldCheck className="w-10 h-10 text-[#ED1C24]" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">دخول المسؤول</h1>
          <p className="text-slate-500 text-center mt-2">
            يرجى إدخال كلمة مرور مدير النظام للمتابعة.
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
          <div className="space-y-2">
            <div className="flex justify-between items-center mr-1">
              <label className="text-sm font-medium text-slate-700">كلمة المرور</label>
              <button 
                type="button"
                onClick={() => setShowResetModal(true)}
                className="text-xs text-[#ED1C24] hover:underline"
              >
                نسيت كلمة المرور؟
              </button>
            </div>
            <div className="relative">
              <input 
                type="password" 
                placeholder="أدخل كلمة المرور"
                className={`input-field ${validationErrors.password ? 'border-red-300' : ''}`}
                value={password}
                onChange={handlePasswordChange}
                required
                autoFocus
              />
            </div>
            {validationErrors.password && <p className="text-[11px] text-red-500 mr-1">{validationErrors.password}</p>}
          </div>

          {error && (
            <div className="flex items-center gap-2 p-4 bg-red-50 text-red-600 rounded-2xl text-sm">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <p>{error}</p>
            </div>
          )}

          <button 
            type="submit" 
            disabled={loading}
            className="btn-primary w-full py-4 text-lg"
          >
            {loading ? 'جاري التحقق...' : 'دخول'}
          </button>
          
          <p className="text-[10px] text-center text-slate-400">
            هذا الموقع محمي بواسطة reCAPTCHA وتطبق <a href="https://policies.google.com/privacy" className="underline">سياسة الخصوصية</a> و <a href="https://policies.google.com/terms" className="underline">بنود الخدمة</a> من Google.
          </p>
        </form>
      </div>

      {/* Reset Password Modal */}
      <AnimatePresence>
        {showResetModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white rounded-[32px] w-full max-w-md overflow-hidden shadow-2xl border border-red-50 max-h-[85vh] flex flex-col"
            >
              <div className="bg-[#ED1C24] p-6 text-white text-center relative flex-shrink-0">
                <button 
                  onClick={() => setShowResetModal(false)} 
                  className="absolute top-2 right-2 p-2 hover:bg-white/20 rounded-full transition-colors z-10"
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="w-16 h-16 sm:w-20 sm:h-20 bg-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
                  <Logo className="w-12 h-12 sm:w-16 sm:h-16" />
                </div>
                <h3 className="text-xl font-bold">الهلال الأحمر المصري</h3>
                <p className="text-white/80 text-sm mt-1">فرع مطروح - نظام إدارة المتطوعين</p>
              </div>
              
              <div className="p-6 sm:p-8 space-y-6 overflow-y-auto custom-scrollbar">
                <div className="text-center">
                  <h4 className="text-lg font-bold text-slate-900">إعادة تعيين كلمة المرور</h4>
                </div>

                <form onSubmit={showOTPStep ? (e) => { e.preventDefault(); setShowOTPStep(false); setResetStatus({ type: 'success', text: 'تم التحقق من الرمز بنجاح. يرجى التواصل مع المدير العام للحصول على كلمة المرور الجديدة.' }); } : handleForgotPassword} className="space-y-4">
                  {showOTPStep && (
                    <div className="space-y-4">
                      <div className="text-center p-4 bg-blue-50 rounded-2xl border border-blue-100">
                        <p className="text-blue-700 text-sm font-medium">تم إرسال طلبك بنجاح</p>
                        <p className="text-blue-600 text-[12px] mt-1">يرجى إدخال الرمز المكون من 4 أرقام للمتابعة</p>
                      </div>
                      <div className="flex justify-center gap-3">
                        <input 
                          type="text" 
                          maxLength={4} 
                          placeholder="0000"
                          className="w-32 text-center text-2xl font-black tracking-[1em] py-3 border-2 border-slate-200 rounded-2xl focus:border-[#007AFF] outline-none transition-all"
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                          required
                        />
                      </div>
                    </div>
                  )}

                  {resetStatus.text && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className={`p-4 rounded-2xl text-sm flex items-center gap-3 ${resetStatus.type === 'success' ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-red-50 text-red-700 border border-red-100'}`}
                    >
                      {resetStatus.type === 'success' ? <CheckCircle className="w-5 h-5 flex-shrink-0" /> : <AlertCircle className="w-5 h-5 flex-shrink-0" />}
                      <p className="font-medium">{resetStatus.text}</p>
                    </motion.div>
                  )}

                  <button 
                    type="submit" 
                    disabled={loading || (showOTPStep && otpCode.length !== 4)}
                    className="btn-primary w-full py-4 text-lg shadow-lg shadow-red-200 active:scale-[0.98] transition-transform"
                  >
                    {loading ? (
                      <div className="flex items-center justify-center gap-2">
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>جاري المعالجة...</span>
                      </div>
                    ) : (
                      <div className="flex items-center justify-center gap-2">
                        <CheckCircle className="w-5 h-5" />
                        <span>{showOTPStep ? 'تحقق من الرمز' : 'إرسال طلب التعيين'}</span>
                      </div>
                    )}
                  </button>
                </form>
                
                <p className="text-[11px] text-center text-slate-400 leading-relaxed">
                  في حال واجهتكم أي صعوبة، يرجى التواصل مع الدعم الفني للمؤسسة.
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

const Logo = ({ className = "w-20 h-20" }: { className?: string }) => (
  <img 
    src="https://ultimate-pink-yrfl2dtdcd.edgeone.app/g,g.png" 
    alt="Egyptian Red Crescent Logo" 
    className={`${className} object-contain`}
    referrerPolicy="no-referrer"
  />
);

function LoginScreen({ onLogin, onSwitch, setPrefilledEmail }: { onLogin: (u: User) => void, onSwitch: () => void, setPrefilledEmail: (e: string) => void, key?: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { executeRecaptcha } = useGoogleReCaptcha();
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetStatus, setResetStatus] = useState<{ type: 'success' | 'error' | '', text: string }>({ type: '', text: '' });
  const [lastResetTime, setLastResetTime] = useState(0);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [showOTPStep, setShowOTPStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [userPhone, setUserPhone] = useState('');
  const [adminEmail, setAdminEmail] = useState('');

  useEffect(() => {
    const fetchAdminEmail = async () => {
      try {
        const adminConfigRef = doc(db, 'system_config', 'admin');
        const adminConfigSnap = await getDoc(adminConfigRef);
        if (adminConfigSnap.exists()) {
          setAdminEmail(adminConfigSnap.data().admin_email);
        }
      } catch (err) {
        console.error("Error fetching admin email:", err);
      }
    };
    fetchAdminEmail();
  }, []);
  const [showNewPasswordStep, setShowNewPasswordStep] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [captchaVerified, setCaptchaVerified] = useState(false);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError('');
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const user = result.user;
      
      const userDocRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userDocRef);
      
      if (userDoc.exists()) {
        const userData = { id: user.uid, ...userDoc.data() } as User;
        onLogin(userData);
      } else {
        // New user from Google - redirect to register with pre-filled email
        setPrefilledEmail(user.email || '');
        onSwitch();
      }
    } catch (err: any) {
      console.error("Google login error:", err);
      setError('فشل تسجيل الدخول باستخدام جوجل. يرجى المحاولة لاحقاً.');
    } finally {
      setLoading(false);
    }
  };

  const validateEmail = (email: string) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  };

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = sanitizeInput(e.target.value, 100);
    setEmail(val);
    if (val && !validateEmail(val)) {
      setValidationErrors(prev => ({ ...prev, email: 'يرجى إدخال بريد إلكتروني صحيح' }));
    } else {
      setValidationErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.email;
        return newErrors;
      });
    }
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = sanitizeInput(e.target.value, 50);
    setPassword(val);
    if (val && val.length < 6) {
      setValidationErrors(prev => ({ ...prev, password: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' }));
    } else {
      setValidationErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.password;
        return newErrors;
      });
    }
  };

  const handleResetEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = sanitizeInput(e.target.value, 100);
    setResetEmail(val);
    if (val && !validateEmail(val)) {
      setValidationErrors(prev => ({ ...prev, resetEmail: 'يرجى إدخال بريد إلكتروني صحيح' }));
    } else {
      setValidationErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.resetEmail;
        return newErrors;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!executeRecaptcha) {
      setError('جاري تحميل نظام الأمان...');
      return;
    }
    setLoading(true);
    setError('');
    
    try {
      const token = await executeRecaptcha('login');
      const normalizedEmail = email.toLowerCase().trim();
      
      const userCredential = await signInWithEmailAndPassword(auth, normalizedEmail, password);
      const user = userCredential.user;
      const userDocRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userDocRef);
      
      if (userDoc.exists()) {
        const userData = { id: user.uid, ...userDoc.data() } as User;
        
        // Update email verification status in Firestore if it changed
        if (user.emailVerified && !userData.is_email_verified) {
          await updateDoc(userDocRef, { is_email_verified: true });
          userData.is_email_verified = true;
        }

        if (userData.is_banned) {
          setError('هذا الحساب محظور');
          await signOut(auth);
          return;
        }

        if (!user.emailVerified) {
          setError('يرجى تفعيل حسابك من خلال الرابط المرسل لبريدك الإلكتروني أولاً.');
          await signOut(auth);
          return;
        }

        onLogin(userData);
      } else {
        setError('لم يتم العثور على بيانات المستخدم في قاعدة البيانات');
        await signOut(auth);
      }
    } catch (err: any) {
      console.error("Login error:", err);
      if (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential') {
        setError('هذا البريد الإلكتروني غير مسجل في النظام. يرجى أن يكتب من كتابه بشكل صحيح.');
      } else if (err.code === 'auth/wrong-password') {
        setError('كلمة المرور غير صحيحة');
      } else if (err.code === 'auth/network-request-failed') {
        setError('فشل الاتصال بالشبكة. يرجى التحقق من اتصالك');
      } else if (err.code === 'auth/too-many-requests') {
        setError('محاولات كثيرة خاطئة. تم حظر الدخول مؤقتاً');
      } else if (err.code === 'auth/operation-not-allowed') {
        setError('خاصية الدخول بالبريد غير مفعلة. يرجى تفعيل "Email/Password" من Firebase Console.');
      } else {
        setError(`فشل تسجيل الدخول: ${err.message || 'يرجى المحاولة لاحقاً'}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!captchaVerified) {
      setResetStatus({ type: 'error', text: 'يرجى التحقق من الرمز الظاهر (CAPTCHA) أولاً.' });
      return;
    }

    // Use adminEmail from DB if available, otherwise fallback
    const targetEmail = adminEmail || 'ntn726029@gmail.com';
    const normalizedResetEmail = targetEmail.toLowerCase().trim();
    
    // 1. Rate Limiting (2 minutes)
    const now = Date.now();
    if (now - lastResetTime < 120000) {
      const remainingSeconds = Math.ceil((120000 - (now - lastResetTime)) / 1000);
      setResetStatus({ type: 'error', text: `يرجى الانتظار ${remainingSeconds} ثانية قبل محاولة إرسال طلب آخر.` });
      return;
    }
    
    setLoading(true);
    setResetStatus({ type: '', text: '' });
    
    try {
      const actionCodeSettings = {
        url: `${window.location.origin}/?mode=resetPassword`,
        handleCodeInApp: true,
      };
      
      await sendPasswordResetEmail(auth, normalizedResetEmail, actionCodeSettings);
      
      // Create a reset request in Firestore for admin visibility
      try {
        await addDoc(collection(db, 'reset_requests'), {
          email: normalizedResetEmail,
          status: 'sent',
          createdAt: new Date().toISOString(),
          source: 'user_login'
        });
      } catch (err) {
        console.error("Error creating reset request record:", err);
      }

      setLastResetTime(now);
      setResetStatus({ 
        type: 'success', 
        text: `تم إرسال رابط إعادة تعيين كلمة المرور بنجاح.` 
      });
    } catch (err: any) {
      console.error("Reset error:", err);
      if (err.code === 'auth/too-many-requests') {
        setResetStatus({ type: 'error', text: 'لقد قمت بطلب إعادة تعيين كلمة المرور عدة مرات. تم حظر الطلبات مؤقتاً لحماية حسابك.' });
      } else {
        setResetStatus({ 
          type: 'error', 
          text: 'فشل إرسال رابط إعادة التعيين. يرجى التأكد من إعدادات البريد الإلكتروني في لوحة تحكم Firebase.' 
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className="app-container p-6 pt-24"
    >
      <div className="mb-12 text-center">
        <div className="w-24 h-24 bg-white rounded-[22px] mx-auto mb-6 flex items-center justify-center shadow-lg overflow-hidden border border-red-50">
          <Logo className="w-20 h-20" />
        </div>
        <h1 className="text-[34px] font-extrabold tracking-tight text-black mb-2">تسجيل الدخول</h1>
        <p className="text-[#8E8E93] text-[17px]">مرحباً بك مجدداً في الهلال الأحمر</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-4">
          <div className="relative">
            <input 
              type="email" 
              id="login-email"
              name="email"
              autoComplete="email"
              placeholder="البريد الإلكتروني"
              className={`input-field ${validationErrors.email ? 'border-red-300' : ''}`} 
              value={email}
              onChange={handleEmailChange}
              required
            />
            {validationErrors.email && <p className="text-[11px] text-red-500 mr-1 mt-1">{validationErrors.email}</p>}
          </div>
          <div className="relative">
            <input 
              type="password" 
              id="login-password"
              name="password"
              autoComplete="current-password"
              placeholder="كلمة المرور"
              className={`input-field ${validationErrors.password ? 'border-red-300' : ''}`} 
              value={password}
              onChange={handlePasswordChange}
              required
              maxLength={50}
            />
            {validationErrors.password && <p className="text-[11px] text-red-500 mr-1 mt-1">{validationErrors.password}</p>}
          </div>
          <div className="flex justify-end px-1">
            <button 
              type="button"
              onClick={() => setShowResetModal(true)}
              className="text-sm text-[#007AFF] hover:underline"
            >
              نسيت كلمة المرور؟
            </button>
          </div>
        </div>

        {error && (
          <motion.p 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-[#FF3B30] text-[13px] text-center font-bold bg-red-50 p-3 rounded-lg"
          >
            {error}
          </motion.p>
        )}
        <button type="submit" disabled={loading} className="btn-primary mt-8">
          {loading ? 'جاري التحميل...' : 'دخول'}
        </button>
      </form>

      <div className="mt-6 flex flex-col gap-4">
        <div className="relative flex items-center justify-center">
          <div className="border-t border-slate-200 w-full absolute"></div>
          <span className="bg-slate-50 px-4 text-slate-400 text-xs font-bold uppercase tracking-widest relative z-10">أو</span>
        </div>

        <button 
          onClick={handleGoogleLogin}
          disabled={loading}
          className="flex items-center justify-center gap-3 w-full py-4 bg-white border border-slate-200 rounded-2xl text-slate-700 font-bold hover:bg-slate-50 active:scale-[0.98] transition-all shadow-sm"
        >
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-5 h-5" alt="Google" />
          <span>الدخول باستخدام جوجل</span>
        </button>
      </div>

      <button onClick={onSwitch} className="mt-8 text-[#007AFF] text-[17px] font-semibold text-center w-full active:opacity-60 transition-opacity">
        إنشاء حساب جديد
      </button>

      {/* Reset Password Modal */}
      <AnimatePresence>
        {showResetModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white rounded-[32px] w-full max-w-md overflow-hidden shadow-2xl border border-red-50 max-h-[85vh] flex flex-col"
            >
              <div className="bg-[#ED1C24] p-6 text-white text-center relative flex-shrink-0">
                <button 
                  onClick={() => setShowResetModal(false)} 
                  className="absolute top-2 right-2 p-2 hover:bg-white/20 rounded-full transition-colors z-10"
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="w-16 h-16 sm:w-20 sm:h-20 bg-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
                  <Logo className="w-12 h-12 sm:w-16 sm:h-16" />
                </div>
                <h3 className="text-xl font-bold">الهلال الأحمر المصري</h3>
                <p className="text-white/80 text-sm mt-1">فرع مطروح - نظام إدارة المتطوعين</p>
              </div>
              
              <div className="p-6 sm:p-8 space-y-6 overflow-y-auto custom-scrollbar">
                <div className="text-center">
                  <h4 className="text-lg font-bold text-slate-900">إعادة تعيين كلمة المرور</h4>
                </div>

                <form onSubmit={handleForgotPassword} className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 mr-1 uppercase tracking-wider">التحقق البشري</label>
                    <VisualCaptcha onVerify={setCaptchaVerified} />
                  </div>

                  {resetStatus.text && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className={`p-4 rounded-2xl text-sm flex items-center gap-3 ${resetStatus.type === 'success' ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-red-50 text-red-700 border border-red-100'}`}
                    >
                      {resetStatus.type === 'success' ? <CheckCircle className="w-5 h-5 flex-shrink-0" /> : <AlertCircle className="w-5 h-5 flex-shrink-0" />}
                      <p className="font-medium">{resetStatus.text}</p>
                    </motion.div>
                  )}

                  <button 
                    type="submit" 
                    disabled={loading || !captchaVerified}
                    className="btn-primary w-full py-4 text-lg shadow-lg shadow-red-200 active:scale-[0.98] transition-transform disabled:opacity-50 disabled:grayscale"
                  >
                    {loading ? (
                      <div className="flex items-center justify-center gap-2">
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>جاري المعالجة...</span>
                      </div>
                    ) : (
                      <div className="flex items-center justify-center gap-2">
                        <CheckCircle className="w-5 h-5" />
                        <span>إرسال طلب التعيين</span>
                      </div>
                    )}
                  </button>
                </form>
                
                <p className="text-[11px] text-center text-slate-400 leading-relaxed">
                  في حال واجهتكم أي صعوبة، يرجى التواصل مع الدعم الفني للمؤسسة.
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function RegisterScreen({ onRegister, onSwitch, prefilledEmail = '' }: { onRegister: () => void, onSwitch: () => void, prefilledEmail?: string, key?: string }) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    REGISTRATION_FIELDS.forEach(f => {
      initial[f.id] = f.id === 'governorate' ? 'مطروح' : '';
    });
    if (prefilledEmail) initial.email = prefilledEmail;
    return initial;
  });
  const [personalPhoto, setPersonalPhoto] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { executeRecaptcha } = useGoogleReCaptcha();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        setError('حجم الملف كبير جداً (الحد الأقصى 10 ميجابايت)');
        return;
      }
      
      const reader = new FileReader();
      reader.onloadend = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          const maxSide = 1024;

          if (width > height) {
            if (width > maxSide) {
              height *= maxSide / width;
              width = maxSide;
            }
          } else {
            if (height > maxSide) {
              width *= maxSide / height;
              height = maxSide;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          
          const compressedBase64 = canvas.toDataURL('image/jpeg', 0.8);
          setPersonalPhoto(compressedBase64);
        };
        img.src = reader.result as string;
      };
      reader.readAsDataURL(file);
    }
  };

  const validateStep1 = () => {
    const arabicRegex = /^[\u0600-\u06FF\s]+$/;
    if (!form.first_name || !form.middle_name || !form.last_name || !form.email || !form.password || !form.confirmPassword) {
      setError('يرجى ملء جميع الحقول المطلوبة');
      return false;
    }
    if (!arabicRegex.test(form.first_name) || !arabicRegex.test(form.middle_name) || !arabicRegex.test(form.last_name)) {
      setError('الأسماء يجب أن تكون باللغة العربية فقط');
      return false;
    }
    if (!form.email.toLowerCase().endsWith('@gmail.com')) {
      setError('يجب استخدام بريد إلكتروني ينتهي بـ @gmail.com');
      return false;
    }
    const passwordRegex = /^(?=.*[a-zA-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{6,}$/;
    if (!passwordRegex.test(form.password)) {
      setError('كلمة المرور يجب أن تحتوي على أحرف وأرقام ورموز (6 رموز على الأقل)');
      return false;
    }
    if (form.password !== form.confirmPassword) {
      setError('كلمات المرور غير متطابقة');
      return false;
    }
    setError('');
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      if (validateStep1()) setStep(2);
      return;
    }

    if (!executeRecaptcha) {
      setError('جاري تحميل نظام الأمان...');
      return;
    }

    if (!form.phone || !form.emergency_phone || !form.membership_number || !personalPhoto) {
      setError('يرجى ملء جميع الحقول ورفع الصورة الشخصية');
      return;
    }

    if (form.phone.length !== 11 || form.emergency_phone.length !== 11) {
      setError('رقم الهاتف يجب أن يكون 11 رقماً');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const normalizedEmail = form.email.toLowerCase().trim();
      
      let drivePhotoUrl = "";
      try {
        const res = await fetch(personalPhoto);
        const blob = await res.blob();
        drivePhotoUrl = await uploadImageToDrive(blob, `profile_${Date.now()}.jpg`);
      } catch (uploadErr) {
        console.error("Drive upload error:", uploadErr);
        setError('فشل رفع الصورة الشخصية إلى Google Drive. يرجى المحاولة لاحقاً.');
        setLoading(false);
        return;
      }

      const userCredential = await createUserWithEmailAndPassword(auth, normalizedEmail, form.password);
      const uid = userCredential.user.uid;

      const actionCodeSettings = {
        url: `${window.location.origin}/?mode=verifyEmail`,
        handleCodeInApp: true,
      };
      
      await sendEmailVerification(userCredential.user, actionCodeSettings);

      const userData: Partial<User> = {
        name: `${sanitizeInput(form.first_name, 30)} ${sanitizeInput(form.middle_name, 30)} ${sanitizeInput(form.last_name, 30)}`,
        phone: sanitizeInput(form.phone, 20),
        membership_number: sanitizeInput(form.membership_number, 50),
        emergency_phone: sanitizeInput(form.emergency_phone, 20),
        email: normalizedEmail,
        governorate: sanitizeInput(form.governorate, 50),
        status: 'pending',
        role: 'user',
        is_banned: 0,
        personal_photo_url: drivePhotoUrl || personalPhoto || "",
        created_at: new Date().toISOString(),
        channel_id: null,
        is_email_verified: false,
        is_phone_verified: true
      };

      await setDoc(doc(db, 'users', uid), userData);
      
      alert('تم إنشاء الحساب بنجاح! يرجى التحقق من بريدك الإلكتروني لتفعيل الحساب، ثم انتظر موافقة الإدارة.');
      onRegister();
    } catch (err: any) {
      console.error("Registration error:", err);
      if (err.code === 'auth/email-already-in-use') {
        setError('البريد الإلكتروني مستخدم بالفعل. يرجى تسجيل الدخول بدلاً من ذلك.');
      } else {
        setError('فشل إنشاء الحساب. يرجى المحاولة لاحقاً');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className="app-container p-6 pt-16 overflow-y-auto"
    >
      <div className="mb-8 flex items-center gap-4">
        <div className="w-16 h-16 bg-white rounded-[16px] flex items-center justify-center shadow-md overflow-hidden border border-red-50">
          <Logo className="w-12 h-12" />
        </div>
        <div>
          <h1 className="text-[34px] font-extrabold tracking-tight text-black mb-1">حساب جديد</h1>
          <p className="text-[#8E8E93] text-[17px]">الخطوة {step} من 2</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 pb-10">
        <AnimatePresence mode="wait">
          {step === 1 ? (
            <motion.div 
              key="step1"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div className="flex flex-col items-center mb-4">
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className="relative w-32 h-32 rounded-full bg-slate-100 border-4 border-white shadow-xl overflow-hidden cursor-pointer group"
                >
                  {personalPhoto ? (
                    <img src={personalPhoto} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-400">
                      <Camera className="w-8 h-8 mb-1" />
                      <span className="text-[10px] font-bold">ارفع صورتك</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Camera className="text-white w-6 h-6" />
                  </div>
                </div>
                <input 
                  type="file" 
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept="image/*"
                  className="hidden"
                />
                <p className="text-[12px] text-slate-500 mt-3 font-medium">الصورة الشخصية (وجهك داخل الدائرة)</p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <input 
                  type="text" 
                  id="reg-first-name"
                  name="given-name"
                  autoComplete="given-name"
                  placeholder="الاسم الأول"
                  className="input-field" 
                  value={form.first_name}
                  onChange={e => setForm({...form, first_name: sanitizeInput(e.target.value, 30)})}
                  required
                />
                <input 
                  type="text" 
                  id="reg-middle-name"
                  name="additional-name"
                  autoComplete="additional-name"
                  placeholder="اسم الأب"
                  className="input-field" 
                  value={form.middle_name}
                  onChange={e => setForm({...form, middle_name: sanitizeInput(e.target.value, 30)})}
                  required
                />
                <input 
                  type="text" 
                  id="reg-last-name"
                  name="family-name"
                  autoComplete="family-name"
                  placeholder="اللقب"
                  className="input-field" 
                  value={form.last_name}
                  onChange={e => setForm({...form, last_name: sanitizeInput(e.target.value, 30)})}
                  required
                />
              </div>
              <input 
                type="email" 
                id="reg-email"
                name="email"
                autoComplete="email"
                placeholder="البريد الإلكتروني (Gmail فقط)"
                className="input-field" 
                value={form.email}
                onChange={e => setForm({...form, email: sanitizeInput(e.target.value, 100)})}
                required
              />
              <input 
                type="password" 
                id="reg-password"
                name="new-password"
                autoComplete="new-password"
                placeholder="كلمة المرور"
                className="input-field" 
                value={form.password}
                onChange={e => setForm({...form, password: sanitizeInput(e.target.value, 50)})}
                required
              />
              <input 
                type="password" 
                id="reg-confirm-password"
                name="new-password"
                autoComplete="new-password"
                placeholder="تأكيد كلمة المرور"
                className="input-field" 
                value={form.confirmPassword}
                onChange={e => setForm({...form, confirmPassword: sanitizeInput(e.target.value, 50)})}
                required
              />
            </motion.div>
          ) : (
            <motion.div 
              key="step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div className="space-y-4">
                <input 
                  type="text" 
                  id="reg-membership"
                  name="membership"
                  autoComplete="off"
                  placeholder="رقم العضوية"
                  className="input-field" 
                  value={form.membership_number}
                  onChange={e => setForm({...form, membership_number: sanitizeInput(e.target.value.replace(/\D/g, ''), 50)})}
                  required
                />
                <input 
                  type="tel" 
                  id="reg-phone"
                  name="tel"
                  autoComplete="tel"
                  placeholder="رقم الهاتف"
                  className="input-field" 
                  value={form.phone}
                  onChange={e => setForm({...form, phone: sanitizeInput(e.target.value.replace(/\D/g, ''), 11)})}
                  required
                />
                <input 
                  type="tel" 
                  id="reg-emergency-phone"
                  name="tel-emergency"
                  autoComplete="tel"
                  placeholder="هاتف الطوارئ"
                  className="input-field" 
                  value={form.emergency_phone}
                  onChange={e => setForm({...form, emergency_phone: sanitizeInput(e.target.value.replace(/\D/g, ''), 11)})}
                  required
                />
                <div className="relative">
                  <select 
                    id="reg-governorate"
                    name="address-level1"
                    autoComplete="address-level1"
                    className="input-field appearance-none" 
                    value={form.governorate}
                    onChange={e => setForm({...form, governorate: sanitizeInput(e.target.value, 50)})}
                    required
                  >
                    {GOVERNORATES.map(g => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                  <ChevronRight className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8E8E93] w-5 h-5 rotate-90" />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {error && (
          <motion.p 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-[#FF3B30] text-[13px] text-center font-bold bg-red-50 p-3 rounded-lg"
          >
            {error}
          </motion.p>
        )}

        <div className="flex gap-3">
          {step === 2 && (
            <button 
              type="button" 
              onClick={() => setStep(1)}
              className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold text-[17px] active:scale-95 transition-all"
            >
              السابق
            </button>
          )}
          <button type="submit" disabled={loading} className="btn-primary flex-[2]">
            {loading ? 'جاري المعالجة...' : step === 1 ? 'التالي' : 'إرسال الطلب'}
          </button>
        </div>
      </form>

      <button onClick={onSwitch} className="mt-2 mb-10 text-[#007AFF] text-[17px] font-semibold text-center w-full active:opacity-60 transition-opacity">
        لديك حساب بالفعل؟ سجل دخولك
      </button>
    </motion.div>
  );
}

function UserDashboard({ user, onLogout }: { user: User, onLogout: () => void, key?: string }) {
  const [myChannels, setMyChannels] = useState<Channel[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<Channel | null>(null);
  const [allChannels, setAllChannels] = useState<Channel[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [volunteers, setVolunteers] = useState<User[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [activeTab, setActiveTab] = useState<'channel' | 'forum' | 'messages' | 'settings' | 'profile'>('channel');
  const [userLocation, setUserLocation] = useState<{lat: number, lng: number} | null>(user.lat && user.lng ? {lat: user.lat, lng: user.lng} : null);
  const [isJoined, setIsJoined] = useState(false);
  const [agoraClient, setAgoraClient] = useState<IAgoraRTCClient | null>(null);
  const [localAudioTrack, setLocalAudioTrack] = useState<ILocalAudioTrack | null>(null);
  
  // Forum states
  const [postContent, setPostContent] = useState('');
  const [postImage, setPostImage] = useState('');
  const [isPosting, setIsPosting] = useState(false);
  const [showPostModal, setShowPostModal] = useState(false);
  const [commentText, setCommentText] = useState<{[key: string]: string}>({});
  const [showComments, setShowComments] = useState<{[key: string]: boolean}>({});
  const [forumSort, setForumSort] = useState<'newest' | 'trending'>('newest');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [mentionSearch, setMentionSearch] = useState('');
  const [showMentionList, setShowMentionList] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showSOSModal, setShowSOSModal] = useState(false);
  const [sosData, setSosData] = useState({ cross_street: '', escape_route: '' });
  const [isSendingSOS, setIsSendingSOS] = useState(false);

  const handleSOS = async () => {
    if (!user.channel_id || isSendingSOS) return;
    
    setIsSendingSOS(true);
    try {
      const channel = allChannels.find(c => c.id === user.channel_id);
      
      // Get current location again for accuracy
      let lat = user.lat;
      let lng = user.lng;
      
      if ("geolocation" in navigator) {
        try {
          const position = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true });
          });
          lat = position.coords.latitude;
          lng = position.coords.longitude;
        } catch (err) {
          console.error("Geolocation error during SOS:", err);
        }
      }

      const sosAlert = {
        user_id: user.id,
        user_name: user.name,
        user_phone: user.phone,
        channel_id: user.channel_id,
        channel_name: channel?.name || 'غير معروف',
        lat: lat || 0,
        lng: lng || 0,
        cross_street: sanitizeInput(sosData.cross_street, 200),
        escape_route: sanitizeInput(sosData.escape_route, 200),
        status: 'active',
        created_at: new Date().toISOString()
      };

      await addDoc(collection(db, 'sos_alerts'), sosAlert);
      
      // Notify channel (via system message or similar)
      await addDoc(collection(db, 'messages'), {
        from_user_id: 'system',
        to_user_id: 'channel_' + user.channel_id,
        content: `🚨 نداء استغاثة (SOS) من ${user.name}!`,
        sent_at: new Date().toISOString()
      });

      setShowSOSModal(false);
      setSosData({ cross_street: '', escape_route: '' });
      alert('تم إرسال نداء الاستغاثة بنجاح. الإدارة تتابع موقعك الآن.');
    } catch (err) {
      console.error("SOS error:", err);
      handleFirestoreError(err, OperationType.CREATE, 'sos_alerts');
    } finally {
      setIsSendingSOS(false);
    }
  };
  const [activeSpeaker, setActiveSpeaker] = useState<string | null>(null);
  const [isTalking, setIsTalking] = useState(false);
  const [globalFrequency, setGlobalFrequency] = useState(60);
  const updateIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (selectedChannel) {
      const unsub = onSnapshot(doc(db, 'channels', selectedChannel.id), (snapshot) => {
        const data = snapshot.data();
        setActiveSpeaker(data?.active_speaker || null);
      });
      return () => unsub();
    }
  }, [selectedChannel]);

  const handleTalkStart = async () => {
    if (!isJoined || activeSpeaker || isTalking) return;
    
    try {
      await updateDoc(doc(db, 'channels', selectedChannel!.id), { active_speaker: user.id });
      setIsTalking(true);
      if (localAudioTrack) {
        await localAudioTrack.setEnabled(true);
      }
    } catch (err) {
      console.error("Talk start error:", err);
    }
  };

  const handleTalkEnd = async () => {
    if (!isTalking) return;
    
    try {
      if (localAudioTrack) {
        await localAudioTrack.setEnabled(false);
      }
      await updateDoc(doc(db, 'channels', selectedChannel!.id), { active_speaker: null });
      setIsTalking(false);
    } catch (err) {
      console.error("Talk end error:", err);
    }
  };

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editedProfileData, setEditedProfileData] = useState<Partial<User>>({});
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const profilePhotoInputRef = useRef<HTMLInputElement>(null);

  const handleProfilePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUpdatingProfile(true);
    try {
      const driveImageUrl = await uploadImageToDrive(file);
      setEditedProfileData(prev => ({ ...prev, personal_photo_url: driveImageUrl }));
    } catch (err) {
      console.error("Profile photo upload error:", err);
      alert('فشل رفع الصورة الشخصية');
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdatingProfile(true);
    try {
      await updateDoc(doc(db, 'users', user.id), editedProfileData);
      setIsEditingProfile(false);
      alert('تم تحديث البيانات بنجاح');
    } catch (err) {
      console.error("Update profile error:", err);
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.id}`);
      alert('فشل تحديث البيانات');
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const requestLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          setUserLocation({ lat: latitude, lng: longitude });
          
          // Update location in Firestore
          try {
            await updateDoc(doc(db, 'users', user.id), { lat: latitude, lng: longitude });
          } catch (error) {
            handleFirestoreError(error, OperationType.UPDATE, `users/${user.id}`);
          }
        },
        (error) => {
          console.error("Location error:", error);
          alert("يجب السماح بمشاركة الموقع للدخول إلى القناة");
        }
      );
    }
  };

  const joinVoice = async () => {
    if (!selectedChannel?.agoraAppId) {
      alert("لم يتم إعداد خدمة الصوت لهذه القناة");
      return;
    }

    try {
      const client = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' });
      const uid = await client.join(selectedChannel.agoraAppId, selectedChannel.name, null, user.id);
      const audioTrack = await AgoraRTC.createMicrophoneAudioTrack();
      // Start muted by default for PTT
      await audioTrack.setEnabled(false);
      await client.publish([audioTrack]);
      
      setAgoraClient(client);
      setLocalAudioTrack(audioTrack);
      setIsJoined(true);

      client.on('user-published', async (remoteUser, mediaType) => {
        if (mediaType === 'audio') {
          await client.subscribe(remoteUser, mediaType);
          // Only play if it's not us (Agora handles this, but good to be explicit)
          if (remoteUser.uid !== user.id) {
            remoteUser.audioTrack?.play();
          }
        }
      });
    } catch (err) {
      console.error("Agora error:", err);
    }
  };

  const leaveVoice = async () => {
    localAudioTrack?.close();
    await agoraClient?.leave();
    setIsJoined(false);
  };

  useEffect(() => {
    if (user.status === 'approved') {
      // Listen to all channels
      const unsubChannels = onSnapshot(collection(db, 'channels'), (snapshot) => {
        const channelsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Channel));
        setAllChannels(channelsData);
        const myChans = channelsData.filter(c => c.governorate === user.governorate);
        setMyChannels(myChans);
        if (myChans.length > 0 && !selectedChannel) setSelectedChannel(myChans[0]);
      }, (error) => handleFirestoreError(error, OperationType.LIST, 'channels'));

      // Listen to locations
      const unsubLocations = onSnapshot(collection(db, 'locations'), (snapshot) => {
        setLocations(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Location)));
      }, (error) => handleFirestoreError(error, OperationType.LIST, 'locations'));

      // Listen to messages for this user
      const qMessages = query(collection(db, 'messages'), where('to_user_id', '==', user.id), orderBy('sent_at', 'desc'));
      const unsubMessages = onSnapshot(qMessages, (snapshot) => {
        setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Message)));
      }, (error) => handleFirestoreError(error, OperationType.LIST, 'messages'));

      // Listen to volunteers (all approved users with location)
      const qVolunteers = query(collection(db, 'users'), where('status', '==', 'approved'));
      const unsubVolunteers = onSnapshot(qVolunteers, (snapshot) => {
        const volunteersData = snapshot.docs
          .map(doc => ({ id: doc.id, ...doc.data() } as User))
          .filter(u => u.id !== user.id && u.lat && u.lng);
        setVolunteers(volunteersData);
      }, (error) => handleFirestoreError(error, OperationType.LIST, 'users'));

      // Listen to global config
      const unsubConfig = onSnapshot(doc(db, 'system_config', 'location'), (snapshot) => {
        if (snapshot.exists()) {
          setGlobalFrequency(snapshot.data().frequency || 60);
        }
      });

      // Listen to posts (only approved or own posts)
      const qPosts = query(collection(db, 'posts'), orderBy('created_at', 'desc'));
      const unsubPosts = onSnapshot(qPosts, (snapshot) => {
        const allPosts = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Post));
        // Filter in memory to show approved posts or user's own posts
        setPosts(allPosts.filter(p => p.status === 'approved' || p.user_id === user.id));
      }, (error) => handleFirestoreError(error, OperationType.LIST, 'posts'));

      // Listen to notifications
      const qNotifs = query(collection(db, 'notifications'), where('to_user_id', '==', user.id), orderBy('created_at', 'desc'));
      const unsubNotifs = onSnapshot(qNotifs, (snapshot) => {
        setNotifications(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      }, (error) => handleFirestoreError(error, OperationType.LIST, 'notifications'));

      return () => {
        unsubChannels();
        unsubLocations();
        unsubMessages();
        unsubVolunteers();
        unsubConfig();
        unsubPosts();
        unsubNotifs();
      };
    }
  }, [user.status, user.governorate, user.id]);

  // Location Tracking Interval
  useEffect(() => {
    if (user.status === 'approved' && user.agreed_location_id) {
      const freq = user.location_update_frequency || selectedChannel?.location_update_frequency || globalFrequency || 60;
      
      const updateLocation = () => {
        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            async (position) => {
              const { latitude, longitude } = position.coords;
              try {
                await updateDoc(doc(db, 'users', user.id), { 
                  lat: latitude, 
                  lng: longitude,
                  last_location_update: new Date().toISOString()
                });
              } catch (error) {
                console.error("Auto location update error:", error);
              }
            },
            (error) => console.error("Auto location error:", error)
          );
        }
      };

      // Initial update
      updateLocation();
      
      updateIntervalRef.current = setInterval(updateLocation, freq * 1000);
      
      return () => {
        if (updateIntervalRef.current) clearInterval(updateIntervalRef.current);
      };
    }
  }, [user.status, user.agreed_location_id, user.location_update_frequency, selectedChannel?.location_update_frequency, globalFrequency, user.id]);

  const handleAgreeToReach = async (locationId: string) => {
    try {
      await updateDoc(doc(db, 'users', user.id), { agreed_location_id: locationId });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.id}`);
    }
  };

  const handleCancelReach = async () => {
    try {
      await updateDoc(doc(db, 'users', user.id), { agreed_location_id: null });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.id}`);
    }
  };

  const handleCreatePost = async () => {
    if (!postContent.trim()) return;
    setIsPosting(true);
    try {
      let driveImageUrl = "";
      if (postImage) {
        try {
          const res = await fetch(postImage);
          const blob = await res.blob();
          driveImageUrl = await uploadImageToDrive(blob, `post_${Date.now()}.jpg`);
        } catch (uploadErr) {
          console.error("Drive upload error (post):", uploadErr);
          // We can decide to fail or continue without image. 
          // User said "it will go to Google Apps Script", so we should probably fail if it fails.
          alert("فشل رفع الصورة إلى Google Drive. يرجى المحاولة لاحقاً.");
          setIsPosting(false);
          return;
        }
      }

      const newPostData = {
        user_id: user.id,
        user_name: user.name,
        user_image: user.personal_photo_url || "",
        content: sanitizeInput(postContent, 1000),
        image: driveImageUrl || "",
        created_at: new Date().toISOString(),
        likes: [],
        comments: [],
        status: 'pending'
      };
      const postRef = await addDoc(collection(db, 'posts'), newPostData);

      // Check for mentions
      const mentions = postContent.match(/@\[([^\]]+)\]\(([^)]+)\)/g);
      if (mentions) {
        for (const mention of mentions) {
          const match = mention.match(/@\[([^\]]+)\]\(([^)]+)\)/);
          if (match) {
            const mentionedUserId = match[2];
            if (mentionedUserId !== user.id) {
              await addDoc(collection(db, 'notifications'), {
                to_user_id: mentionedUserId,
                from_user_id: user.id,
                from_user_name: user.name,
                type: 'mention',
                post_id: postRef.id,
                content: `قام ${user.name} بالإشارة إليك في منشور`,
                created_at: new Date().toISOString(),
                is_read: false
              });
            }
          }
        }
      }

      setPostContent('');
      setPostImage('');
      setShowPostModal(false);
    } catch (err) {
      console.error("Post error:", err);
      handleFirestoreError(err, OperationType.CREATE, 'posts');
    } finally {
      setIsPosting(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 800000) { // ~800KB limit for Firestore safety
        alert("حجم الصورة كبير جداً. يرجى اختيار صورة أقل من 800 كيلوبايت.");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setPostImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleContentChange = (val: string) => {
    setPostContent(val);
    const lastAtIdx = val.lastIndexOf('@');
    if (lastAtIdx !== -1 && lastAtIdx >= val.length - 15) {
      const search = val.slice(lastAtIdx + 1);
      if (!search.includes(' ')) {
        setMentionSearch(search);
        setShowMentionList(true);
        return;
      }
    }
    setShowMentionList(false);
  };

  const insertMention = (targetUser: User) => {
    const lastAtIdx = postContent.lastIndexOf('@');
    const before = postContent.slice(0, lastAtIdx);
    const after = postContent.slice(lastAtIdx + mentionSearch.length + 1);
    setPostContent(`${before}@[${targetUser.name}](${targetUser.id})${after}`);
    setShowMentionList(false);
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    // In a real app, we might re-fetch or just wait a bit to simulate
    await new Promise(resolve => setTimeout(resolve, 1000));
    setIsRefreshing(false);
  };

  const sortedPosts = [...posts].sort((a, b) => {
    if (forumSort === 'trending') {
      const scoreA = (a.likes?.length || 0) + (a.comments?.length || 0);
      const scoreB = (b.likes?.length || 0) + (b.comments?.length || 0);
      return scoreB - scoreA;
    }
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  const handleLike = async (postId: string, currentLikes: string[] = []) => {
    const isLiked = currentLikes.includes(user.id);
    const newLikes = isLiked 
      ? currentLikes.filter(id => id !== user.id)
      : [...currentLikes, user.id];
    
    try {
      await updateDoc(doc(db, 'posts', postId), { likes: newLikes });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `posts/${postId}`);
    }
  };

  const handleComment = async (postId: string) => {
    const text = commentText[postId];
    if (!text?.trim()) return;

    const post = posts.find(p => p.id === postId);
    if (!post) return;

    const newComment = {
      id: Math.random().toString(36).substr(2, 9),
      user_id: user.id,
      user_name: user.name,
      content: sanitizeInput(text, 500),
      created_at: new Date().toISOString(),
      is_blocked: false
    };

    const newComments = [...(post.comments || []), newComment];

    try {
      await updateDoc(doc(db, 'posts', postId), { comments: newComments });
      setCommentText(prev => ({ ...prev, [postId]: '' }));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `posts/${postId}`);
    }
  };

  const handleShare = async (post: Post) => {
    setIsPosting(true);
    try {
      const shareData = {
        user_id: user.id,
        user_name: user.name,
        user_image: user.personal_photo_url || "",
        content: post.content,
        image: post.image || "",
        created_at: new Date().toISOString(),
        likes: [],
        comments: [],
        original_post_id: post.id,
        original_user_name: post.user_name,
        status: 'pending'
      };
      await addDoc(collection(db, 'posts'), shareData);
      alert("تمت مشاركة المنشور في حسابك بنجاح!");
      setActiveTab('profile');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'posts');
    } finally {
      setIsPosting(false);
    }
  };

  // Auto-request location if not set
  useEffect(() => {
    if (user.status === 'approved' && !userLocation) {
      requestLocation();
    }
  }, [user.status, userLocation]);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="app-container pb-20"
    >
      <header className="ios-header flex items-center px-4 gap-2">
        <Logo className="w-8 h-8" />
        <h1 className="text-[17px] font-semibold">
          {activeTab === 'channel' ? 'القناة' : activeTab === 'forum' ? 'المنتدى' : activeTab === 'messages' ? 'الرسائل' : 'الإعدادات'}
        </h1>
      </header>

      <main className="flex-1 overflow-y-auto pt-12">
        {user.status === 'pending' ? (
          <div className="p-6 text-center space-y-6 mt-10">
            <div className="w-20 h-20 bg-[#F2F2F7] rounded-full flex items-center justify-center mx-auto text-[#ED1C24]">
              <Clock className="w-10 h-10 animate-pulse" />
            </div>
            <div className="space-y-2">
              <h3 className="text-[22px] font-bold text-black">طلبك قيد المراجعة</h3>
              <p className="text-[#8E8E93] text-[15px] leading-relaxed">
                شكراً لتسجيلك. حسابك الآن قيد المراجعة من قبل الإدارة. سيتم إخطارك فور الموافقة.
              </p>
            </div>
            <button 
              onClick={onLogout}
              className="mt-10 text-[#ED1C24] font-bold text-[17px] hover:underline"
            >
              تسجيل الخروج
            </button>
          </div>
        ) : (
          <div className="p-4">
            {activeTab === 'channel' && (
              <div className="space-y-6">
                {!userLocation ? (
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 text-center space-y-4">
                    <MapPin className="w-12 h-12 text-[#ED1C24] mx-auto" />
                    <h3 className="text-[18px] font-bold">مشاركة الموقع مطلوبة</h3>
                    <p className="text-[#8E8E93] text-[14px]">يجب مشاركة موقعك لتتمكن من الدخول إلى القناة والتواصل مع الفريق.</p>
                    <button onClick={requestLocation} className="btn-primary">مشاركة الموقع الآن</button>
                  </div>
                ) : (
                  <>
                    <div className="ios-list">
                      <div className="ios-list-item">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-[#34C759] rounded-lg flex items-center justify-center text-white">
                            <CheckCircle className="w-5 h-5" />
                          </div>
                          <span className="text-[17px] font-medium">حالة الحساب</span>
                        </div>
                        <span className="text-[#34C759] font-semibold">مفعل</span>
                      </div>
                      <div className="ios-list-item">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-[#ED1C24] rounded-lg flex items-center justify-center text-white">
                            <Radio className="w-5 h-5" />
                          </div>
                          <span className="text-[17px] font-medium">القناة</span>
                        </div>
                        <select 
                          className="bg-transparent text-[#8E8E93] outline-none text-left"
                          value={selectedChannel?.id || ''}
                          onChange={(e) => {
                            const chan = myChannels.find(c => c.id === e.target.value);
                            if (chan) setSelectedChannel(chan);
                          }}
                        >
                          {myChannels.map(c => (
                            <option key={c.id} value={c.id}>{c.name} {c.is_closed ? '(مغلقة)' : ''}</option>
                          ))}
                          {myChannels.length === 0 && <option value="">لا توجد قنوات</option>}
                        </select>
                      </div>
                    </div>

                    {/* SOS Button */}
                    <button 
                      onClick={() => setShowSOSModal(true)}
                      className="w-full py-4 bg-red-600 text-white rounded-2xl font-bold text-[18px] shadow-lg shadow-red-200 flex items-center justify-center gap-3 active:scale-95 transition-all"
                    >
                      <AlertCircle className="w-6 h-6 animate-pulse" />
                      <span>إرسال نداء استغاثة (SOS)</span>
                    </button>

                    <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100 text-center space-y-8">
                      <div className="space-y-2">
                        <h3 className="text-[22px] font-bold">{selectedChannel?.name}</h3>
                        <p className="text-[#8E8E93] text-[14px]">
                          {selectedChannel?.is_closed ? 'هذه القناة مغلقة حالياً من قبل الإدارة' : (isJoined ? (activeSpeaker ? (activeSpeaker === user.id ? 'أنت تتحدث الآن...' : 'شخص آخر يتحدث...') : 'القناة هادئة، اضغط للتحدث') : 'اضغط على الزر أدناه لبدء التواصل')}
                        </p>
                      </div>

                      <div className="flex flex-col items-center justify-center gap-6">
                        <div className="relative">
                          {/* Pulsing background when someone is talking */}
                          {(activeSpeaker || isTalking) && (
                            <motion.div 
                              initial={{ scale: 1, opacity: 0.5 }}
                              animate={{ scale: 1.5, opacity: 0 }}
                              transition={{ duration: 1.5, repeat: Infinity }}
                              className={`absolute inset-0 rounded-full ${isTalking ? 'bg-[#ED1C24]' : 'bg-blue-500'}`}
                            />
                          )}
                          
                          <button 
                            onPointerDown={handleTalkStart}
                            onPointerUp={handleTalkEnd}
                            onPointerLeave={handleTalkEnd}
                            disabled={!isJoined || (activeSpeaker && activeSpeaker !== user.id) || selectedChannel?.is_closed}
                            className={`relative w-40 h-40 rounded-full flex flex-col items-center justify-center gap-2 shadow-2xl transition-all active:scale-90 disabled:opacity-50 disabled:grayscale disabled:active:scale-100 ${
                              isTalking ? 'bg-[#ED1C24] shadow-[#ED1C24]/40' : 
                              (activeSpeaker ? 'bg-slate-200' : 'bg-[#ED1C24] shadow-[#ED1C24]/20')
                            }`}
                          >
                            <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center">
                              <Mic className={`w-8 h-8 text-white ${isTalking ? 'animate-pulse' : ''}`} />
                            </div>
                            <span className="text-white font-black text-[20px]">تحدث</span>
                          </button>
                        </div>

                        {activeSpeaker && activeSpeaker !== user.id && (
                          <div className="flex items-center gap-2 text-blue-600 font-bold animate-bounce">
                            <Radio className="w-4 h-4" />
                            <span>جاري الاستقبال...</span>
                          </div>
                        )}
                      </div>
                      
                      <button 
                        onClick={isJoined ? leaveVoice : joinVoice}
                        disabled={selectedChannel?.is_closed}
                        className={`w-full py-4 rounded-2xl font-bold text-[17px] transition-all active:scale-95 ${isJoined ? 'bg-slate-100 text-slate-600' : 'bg-[#34C759] text-white shadow-lg shadow-[#34C759]/20'} disabled:opacity-50`}
                      >
                        {isJoined ? 'خروج من القناة' : 'دخول القناة الصوتية'}
                      </button>
                    </div>


                    {/* Map Section */}
                    <div className="h-[300px] rounded-[32px] overflow-hidden border border-slate-100 shadow-sm relative">
                      <MapContainer 
                        center={[userLocation?.lat || 30.0444, userLocation?.lng || 31.2357]} 
                        zoom={13} 
                        className="h-full w-full z-0"
                      >
                        <TileLayer
                          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                        />
                        
                        {/* Current User */}
                        {userLocation && (
                          <Marker 
                            position={[userLocation.lat, userLocation.lng]}
                            icon={L.divIcon({
                              className: 'custom-div-icon',
                              html: `<div style="background-color: #007AFF; width: 14px; height: 14px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 10px rgba(0,122,255,0.5);"></div>`,
                              iconSize: [14, 14],
                              iconAnchor: [7, 7]
                            })}
                          >
                            <Popup>أنت هنا</Popup>
                          </Marker>
                        )}

                        {/* Other Drivers */}
                        {volunteers.filter(v => v.id !== user.id && v.lat && v.lng && v.agreed_location_id).map(v => (
                          <Marker 
                            key={v.id} 
                            position={[v.lat!, v.lng!]}
                            icon={L.divIcon({
                              className: 'custom-div-icon',
                              html: `<div style="background-color: #ED1C24; width: 12px; height: 12px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 10px rgba(237,28,36,0.3);"></div>`,
                              iconSize: [12, 12],
                              iconAnchor: [6, 6]
                            })}
                          >
                            <Popup>
                              <div className="text-center">
                                <div className="font-bold">{v.name}</div>
                                <div className="text-[10px] text-slate-500">{v.governorate}</div>
                              </div>
                            </Popup>
                          </Marker>
                        ))}

                        {/* Locations */}
                        {locations.map(loc => (
                          <Marker key={loc.id} position={[loc.lat, loc.lng]}>
                            <Popup>
                              <div className="text-center">
                                <div className="font-bold">{loc.name}</div>
                                <div className="text-[10px] text-[#ED1C24]">{loc.type}</div>
                              </div>
                            </Popup>
                          </Marker>
                        ))}
                      </MapContainer>
                    </div>

                    {/* Locations Section */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between px-2">
                        <h4 className="text-[18px] font-bold text-black">المواقع المتاحة</h4>
                        <MapIcon className="w-5 h-5 text-[#8E8E93]" />
                      </div>
                      <div className="space-y-3">
                        {locations.map(loc => (
                          <div key={loc.id} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center text-[#ED1C24]">
                                <MapPin className="w-5 h-5" />
                              </div>
                              <div>
                                <p className="font-bold text-slate-900">{loc.name}</p>
                                <p className="text-xs text-slate-500">{loc.type}</p>
                              </div>
                            </div>
                            {user.agreed_location_id === loc.id ? (
                              <button 
                                onClick={handleCancelReach}
                                className="px-4 py-2 bg-slate-100 text-slate-600 rounded-xl text-sm font-bold"
                              >
                                إلغاء
                              </button>
                            ) : (
                              <button 
                                onClick={() => handleAgreeToReach(loc.id)}
                                disabled={!!user.agreed_location_id}
                                className="px-4 py-2 bg-[#ED1C24] text-white rounded-xl text-sm font-bold disabled:opacity-50"
                              >
                                التوجه للموقع
                              </button>
                            )}
                          </div>
                        ))}
                        {locations.length === 0 && (
                          <p className="text-center text-slate-400 text-sm py-4">لا توجد مواقع مضافة حالياً</p>
                        )}
                      </div>
                    </div>

                    <div className="ios-list">
                      <div className="ios-list-item">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-[#007AFF] rounded-lg flex items-center justify-center text-white">
                            <ShieldCheck className="w-5 h-5" />
                          </div>
                          <span className="text-[17px] font-medium">حالة السيرفر</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 bg-[#34C759] rounded-full"></span>
                          <span className="text-[#34C759] font-semibold">متصل</span>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {activeTab === 'forum' && (
              <div className="space-y-6 pb-20">
                <div className="flex items-center justify-between px-2">
                  <div className="flex items-center gap-4">
                    <h3 className="text-[20px] font-bold text-black">المنتدى</h3>
                    <button 
                      onClick={handleRefresh}
                      className={`p-2 bg-white rounded-full shadow-sm border border-slate-100 transition-all ${isRefreshing ? 'animate-spin' : ''}`}
                    >
                      <RefreshCw className="w-5 h-5 text-[#ED1C24]" />
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => setForumSort('newest')}
                      className={`px-3 py-1 rounded-full text-[12px] font-bold transition-all ${forumSort === 'newest' ? 'bg-[#ED1C24] text-white' : 'bg-white text-slate-500 border border-slate-100'}`}
                    >
                      الأحدث
                    </button>
                    <button 
                      onClick={() => setForumSort('trending')}
                      className={`px-3 py-1 rounded-full text-[12px] font-bold transition-all ${forumSort === 'trending' ? 'bg-[#ED1C24] text-white' : 'bg-white text-slate-500 border border-slate-100'}`}
                    >
                      الأكثر تفاعلاً
                    </button>
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-slate-100 overflow-hidden">
                    {user.personal_photo_url ? <img src={user.personal_photo_url} className="w-full h-full object-cover" /> : <UserIcon className="w-6 h-6 m-2 text-slate-400" />}
                  </div>
                  <button 
                    onClick={() => setShowPostModal(true)}
                    className="flex-1 text-right px-4 py-2.5 bg-slate-50 rounded-full text-slate-500 text-[14px]"
                  >
                    بماذا تفكر يا {user.name.split(' ')[0]}؟
                  </button>
                </div>

                <div className="space-y-4">
                  {sortedPosts.map(post => (
                    <div key={post.id} className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                      <div className="p-4 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-slate-100 overflow-hidden border border-slate-200">
                            {post.user_image ? (
                              <img src={post.user_image} alt={post.user_name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-slate-400">
                                <UserIcon className="w-5 h-5" />
                              </div>
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-[15px] font-bold">{post.user_name}</h4>
                              {post.original_user_name && (
                                <span className="text-[11px] text-[#8E8E93]">مشاركة من {post.original_user_name}</span>
                              )}
                            </div>
                            <span className="text-[11px] text-[#8E8E93]">{new Date(post.created_at).toLocaleString('ar-EG')}</span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="px-4 pb-3">
                        <p className="text-[15px] text-slate-800 leading-relaxed whitespace-pre-wrap">
                          {post.content.split(/(@\[[^\]]+\]\([^)]+\))/g).map((part, i) => {
                            const match = part.match(/@\[([^\]]+)\]\(([^)]+)\)/);
                            if (match) {
                              return <span key={i} className="text-[#007AFF] font-bold">@{match[1]}</span>;
                            }
                            return part;
                          })}
                        </p>
                      </div>

                      {post.image && (
                        <div className="w-full aspect-square bg-slate-50">
                          <img src={post.image} alt="Post" className="w-full h-full object-cover" />
                        </div>
                      )}

                      <div className="p-3 flex items-center gap-6">
                        <button 
                          onClick={() => handleLike(post.id, post.likes)}
                          className={`flex items-center gap-1.5 transition-colors ${post.likes?.includes(user.id) ? 'text-[#ED1C24]' : 'text-[#8E8E93]'}`}
                        >
                          <Heart className={`w-6 h-6 ${post.likes?.includes(user.id) ? 'fill-current' : ''}`} />
                          <span className="text-[13px] font-bold">{post.likes?.length || 0}</span>
                        </button>
                        <button 
                          onClick={() => setShowComments(prev => ({ ...prev, [post.id]: !prev[post.id] }))}
                          className="flex items-center gap-1.5 text-[#8E8E93] active:text-[#007AFF] transition-colors"
                        >
                          <MessageCircle className="w-6 h-6" />
                          <span className="text-[13px] font-bold">{post.comments?.length || 0}</span>
                        </button>
                        <button 
                          onClick={() => handleShare(post)}
                          className="flex items-center gap-1.5 text-[#8E8E93] active:text-[#34C759] transition-colors"
                        >
                          <Share2 className="w-6 h-6" />
                        </button>
                      </div>

                      {showComments[post.id] && (
                        <div className="px-4 pb-4 space-y-3 border-t border-slate-50 pt-3">
                          <div className="max-h-40 overflow-y-auto space-y-2">
                            {post.comments?.filter(c => !c.is_blocked).map((comment, idx) => (
                              <div key={comment.id || idx} className="flex gap-2 text-[13px]">
                                <span className="font-bold">{comment.user_name}:</span>
                                <span className="text-slate-700">{comment.content}</span>
                              </div>
                            ))}
                          </div>
                          <div className="flex gap-2">
                            <input 
                              type="text"
                              value={commentText[post.id] || ''}
                              onChange={(e) => setCommentText(prev => ({ ...prev, [post.id]: e.target.value }))}
                              placeholder="أضف تعليقاً..."
                              className="flex-1 bg-slate-50 rounded-full px-4 py-2 text-[13px] outline-none border border-slate-100 focus:border-[#ED1C24]/30"
                            />
                            <button 
                              onClick={() => handleComment(post.id)}
                              className="text-[#007AFF] font-bold text-[13px] px-2"
                            >
                              نشر
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}

                  {posts.length === 0 && (
                    <div className="p-12 text-center text-[#8E8E93]">
                      <ImageIcon className="w-12 h-12 mx-auto mb-3 opacity-20" />
                      <p>لا توجد منشورات حالياً. كن أول من ينشر!</p>
                    </div>
                  )}
                </div>

                {/* Post Creation Modal */}
                {showPostModal && (
                  <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[1000] flex items-end sm:items-center justify-center p-0 sm:p-4">
                    <motion.div 
                      initial={{ y: "100%" }}
                      animate={{ y: 0 }}
                      className="bg-white w-full max-w-lg rounded-t-[32px] sm:rounded-[32px] p-6 space-y-6 shadow-2xl"
                    >
                      <div className="flex justify-between items-center">
                        <h3 className="text-[20px] font-bold">منشور جديد</h3>
                        <button onClick={() => setShowPostModal(false)} className="p-2 bg-slate-100 rounded-full">
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      <div className="space-y-4 relative">
                        <div className="relative">
                          <textarea 
                            className="w-full h-32 p-4 bg-slate-50 rounded-2xl outline-none focus:ring-2 focus:ring-[#ED1C24]/20 transition-all resize-none text-[16px]"
                            placeholder="ماذا يدور في ذهنك؟ استخدم @ للإشارة لشخص"
                            value={postContent}
                            onChange={(e) => handleContentChange(e.target.value)}
                          />
                          
                          {showMentionList && (
                            <div className="absolute bottom-full left-0 w-full bg-white rounded-xl shadow-xl border border-slate-100 max-h-40 overflow-y-auto z-50 mb-2">
                              {volunteers.filter(v => v.name.includes(mentionSearch)).map(v => (
                                <button 
                                  key={v.id}
                                  onClick={() => insertMention(v)}
                                  className="w-full px-4 py-3 text-right hover:bg-slate-50 flex items-center gap-3 border-b border-slate-50 last:border-0"
                                >
                                  <div className="w-8 h-8 rounded-full bg-slate-100 overflow-hidden">
                                    {v.personal_photo_url ? <img src={v.personal_photo_url} className="w-full h-full object-cover" /> : <UserIcon className="w-4 h-4 m-2 text-slate-400" />}
                                  </div>
                                  <span className="text-sm font-bold">{v.name}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex gap-2">
                          <button 
                            onClick={() => fileInputRef.current?.click()}
                            className="flex-1 py-3 bg-slate-50 rounded-xl flex items-center justify-center gap-2 text-slate-600 hover:bg-slate-100 transition-all"
                          >
                            <Camera className="w-5 h-5" />
                            <span className="text-sm font-bold">إرفاق صورة</span>
                          </button>
                          <input 
                            type="file"
                            ref={fileInputRef}
                            onChange={handleImageUpload}
                            accept="image/*"
                            className="hidden"
                          />
                        </div>

                        {postImage && (
                          <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                            <img src={postImage} alt="Preview" className="w-full h-full object-cover" />
                            <button 
                              onClick={() => setPostImage('')}
                              className="absolute top-2 right-2 p-1.5 bg-black/50 text-white rounded-full backdrop-blur-md"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        )}

                        <button 
                          onClick={handleCreatePost}
                          disabled={!postContent.trim() || isPosting}
                          className="w-full py-4 bg-[#ED1C24] text-white rounded-2xl font-bold text-[17px] shadow-lg shadow-[#ED1C24]/20 active:scale-95 disabled:opacity-50 disabled:active:scale-100 transition-all flex items-center justify-center gap-2"
                        >
                          {isPosting ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                          ) : (
                            <>
                              <Send className="w-5 h-5" />
                              <span>نشر الآن</span>
                            </>
                          )}
                        </button>
                      </div>
                    </motion.div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'messages' && (
              <div className="space-y-4">
                <h3 className="text-[20px] font-bold text-black px-2 mb-2">الرسائل الخاصة</h3>
                <div className="space-y-3">
                  {messages.map(msg => (
                    <div key={msg.id} className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                      <div className="flex justify-between items-start mb-2">
                        <span className="text-[12px] font-bold text-[#ED1C24]">رسالة من الإدارة</span>
                        <span className="text-[11px] text-[#8E8E93]">{new Date(msg.sent_at).toLocaleString('ar-EG')}</span>
                      </div>
                      <p className="text-[15px] text-slate-800 leading-relaxed">{msg.content}</p>
                    </div>
                  ))}
                  {messages.length === 0 && (
                    <div className="p-12 text-center text-[#8E8E93]">
                      <AlertCircle className="w-12 h-12 mx-auto mb-3 opacity-20" />
                      <p>لا توجد رسائل حالياً</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'profile' && (
              <div className="space-y-6 pb-20">
                <div className="bg-white rounded-[32px] p-6 shadow-sm border border-slate-100 text-center">
                  <div className="w-24 h-24 rounded-full bg-slate-100 mx-auto overflow-hidden border-4 border-white shadow-lg">
                    {user.personal_photo_url ? (
                      <img src={user.personal_photo_url} alt={user.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                        <UserIcon className="w-12 h-12" />
                      </div>
                    )}
                  </div>
                  <h2 className="text-[24px] font-bold mt-4">{user.name}</h2>
                  <p className="text-[#8E8E93] text-[14px]">{user.governorate}</p>
                  
                  <div className="flex justify-center gap-8 mt-6 border-t border-slate-50 pt-6">
                    <div className="text-center">
                      <span className="block text-[18px] font-bold">{posts.filter(p => p.user_id === user.id).length}</span>
                      <span className="text-[12px] text-[#8E8E93]">منشور</span>
                    </div>
                    <div className="text-center">
                      <span className="block text-[18px] font-bold">{posts.filter(p => p.likes?.includes(user.id)).length}</span>
                      <span className="text-[12px] text-[#8E8E93]">إعجاب</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-[18px] font-bold px-2">منشوراتي</h3>
                  {posts.filter(p => p.user_id === user.id).map(post => (
                    <div key={post.id} className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                      {post.image && (
                        <div className="w-full aspect-square bg-slate-50">
                          <img src={post.image} alt="Post" className="w-full h-full object-cover" />
                        </div>
                      )}
                      <div className="p-4">
                        <p className="text-[14px] text-slate-800 line-clamp-2">{post.content}</p>
                        <div className="flex items-center gap-4 mt-3 text-[#8E8E93] text-[12px]">
                          <span className="flex items-center gap-1"><Heart className="w-4 h-4" /> {post.likes?.length || 0}</span>
                          <span className="flex items-center gap-1"><MessageCircle className="w-4 h-4" /> {post.comments?.length || 0}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                  {posts.filter(p => p.user_id === user.id).length === 0 && (
                    <div className="p-12 text-center text-[#8E8E93]">
                      <p>لم تقم بنشر أي شيء بعد.</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'settings' && (
              <div className="space-y-6">
                <div className="flex flex-col items-center mb-6">
                  <div className="w-24 h-24 rounded-full bg-slate-100 border-4 border-white shadow-md overflow-hidden">
                    {user.personal_photo_url ? (
                      <img src={user.personal_photo_url} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-slate-200 text-slate-400">
                        <UserIcon className="w-10 h-10" />
                      </div>
                    )}
                  </div>
                  <h2 className="text-[20px] font-bold mt-3">{user.name}</h2>
                  <p className="text-[#8E8E93] text-[14px]">{user.membership_number}</p>
                </div>

                <div className="ios-list">
                    {Object.entries(user).map(([key, value]) => {
                      // Skip internal/sensitive fields
                      if (['id', 'password', 'confirmPassword', 'recaptchaToken', 'personal_photo_url', 'lat', 'lng', 'channel_id', 'role', 'is_admin', 'is_banned', 'status', 'is_phone_verified', 'is_email_verified', 'created_at'].includes(key)) return null;
                      if (!value && typeof value !== 'number') return null;

                    const label = FIELD_LABELS[key] || key;

                    if (key.includes('photo_url')) {
                      return (
                        <div key={key} className="ios-list-item">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 bg-[#8E8E93] rounded-lg flex items-center justify-center text-white">
                              <Camera className="w-5 h-5" />
                            </div>
                            <span className="text-[17px] font-medium">{label}</span>
                          </div>
                          <a href={value as string} target="_blank" rel="noopener noreferrer" className="text-[#007AFF] text-[14px] font-semibold">عرض</a>
                        </div>
                      );
                    }

                    return (
                      <div key={key} className="ios-list-item">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-[#8E8E93] rounded-lg flex items-center justify-center text-white">
                            {key === 'phone' ? <Phone className="w-5 h-5" /> : 
                             key === 'email' ? <Globe className="w-5 h-5" /> :
                             key === 'governorate' ? <MapPin className="w-5 h-5" /> :
                             <UserIcon className="w-5 h-5" />}
                          </div>
                          <span className="text-[17px] font-medium">{label}</span>
                        </div>
                        <span className="text-[#8E8E93]">{String(value)}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="ios-list">
                  <button 
                    onClick={() => {
                      setEditedProfileData({
                        name: user.name,
                        phone: user.phone,
                        membership_number: user.membership_number,
                        emergency_phone: user.emergency_phone,
                        governorate: user.governorate,
                        personal_photo_url: user.personal_photo_url
                      });
                      setIsEditingProfile(true);
                    }}
                    className="ios-list-item w-full text-[#007AFF] font-semibold justify-center"
                  >
                    تعديل البيانات الشخصية
                  </button>
                  <button onClick={onLogout} className="ios-list-item w-full text-[#FF3B30] font-semibold justify-center">
                    تسجيل الخروج
                  </button>
                </div>

                {/* Edit Profile Modal */}
                {isEditingProfile && (
                  <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[2000] flex items-end sm:items-center justify-center p-0 sm:p-4">
                    <motion.div 
                      initial={{ y: "100%" }}
                      animate={{ y: 0 }}
                      className="bg-white w-full max-w-lg rounded-t-[32px] sm:rounded-[32px] p-6 space-y-6 shadow-2xl overflow-y-auto max-h-[90vh]"
                    >
                      <div className="flex justify-between items-center">
                        <h3 className="text-[20px] font-bold">تعديل البيانات</h3>
                        <button onClick={() => setIsEditingProfile(false)} className="p-2 bg-slate-100 rounded-full">
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      <form onSubmit={handleUpdateProfile} className="space-y-4">
                        <div className="flex flex-col items-center mb-4">
                          <div className="relative group cursor-pointer" onClick={() => profilePhotoInputRef.current?.click()}>
                            <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-slate-100 shadow-sm">
                              <img src={editedProfileData.personal_photo_url || user.personal_photo_url || "https://picsum.photos/seed/user/200/200"} alt="" className="w-full h-full object-cover" />
                            </div>
                            <div className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                              <Camera className="text-white w-5 h-5" />
                            </div>
                          </div>
                          <input 
                            type="file" 
                            ref={profilePhotoInputRef}
                            onChange={handleProfilePhotoUpload}
                            accept="image/*"
                            className="hidden"
                          />
                          <p className="text-[12px] text-slate-400 mt-2">اضغط لتغيير الصورة</p>
                        </div>

                        <div className="space-y-3">
                          <input 
                            type="text" 
                            placeholder="الاسم بالكامل"
                            className="input-field"
                            value={editedProfileData.name || ''}
                            onChange={e => setEditedProfileData({...editedProfileData, name: sanitizeInput(e.target.value, 100)})}
                            required
                          />
                          <input 
                            type="tel" 
                            placeholder="رقم الهاتف"
                            className="input-field"
                            value={editedProfileData.phone || ''}
                            onChange={e => setEditedProfileData({...editedProfileData, phone: sanitizeInput(e.target.value, 20)})}
                            required
                          />
                          <input 
                            type="text" 
                            placeholder="رقم العضوية"
                            className="input-field"
                            value={editedProfileData.membership_number || ''}
                            onChange={e => setEditedProfileData({...editedProfileData, membership_number: sanitizeInput(e.target.value, 50)})}
                            required
                          />
                          <input 
                            type="tel" 
                            placeholder="هاتف الطوارئ"
                            className="input-field"
                            value={editedProfileData.emergency_phone || ''}
                            onChange={e => setEditedProfileData({...editedProfileData, emergency_phone: sanitizeInput(e.target.value, 20)})}
                            required
                          />
                          <select 
                            className="input-field appearance-none"
                            value={editedProfileData.governorate || ''}
                            onChange={e => setEditedProfileData({...editedProfileData, governorate: e.target.value})}
                            required
                          >
                            {GOVERNORATES.map(g => <option key={g} value={g}>{g}</option>)}
                          </select>
                        </div>

                        <button 
                          type="submit" 
                          disabled={isUpdatingProfile}
                          className="w-full py-4 bg-[#ED1C24] text-white rounded-2xl font-bold text-[17px] shadow-lg shadow-[#ED1C24]/20 active:scale-95 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                        >
                          {isUpdatingProfile ? <Loader2 className="w-5 h-5 animate-spin" /> : 'حفظ التغييرات'}
                        </button>
                      </form>
                    </motion.div>
                  </div>
                )}
              </div>
            )}

            {showNotifications && (
              <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[2000] flex items-center justify-center p-4">
                <motion.div 
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="bg-white w-full max-w-md rounded-[32px] p-6 space-y-6 shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
                >
                  <div className="flex justify-between items-center">
                    <h3 className="text-[20px] font-bold">التنبيهات</h3>
                    <button onClick={() => setShowNotifications(false)} className="p-2 bg-slate-100 rounded-full">
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  
                  <div className="flex-1 overflow-y-auto space-y-3 no-scrollbar">
                    {notifications.map(notif => (
                      <div 
                        key={notif.id} 
                        className={`p-4 rounded-2xl border transition-all ${notif.is_read ? 'bg-white border-slate-100 opacity-60' : 'bg-red-50 border-red-100 shadow-sm'}`}
                        onClick={async () => {
                          if (!notif.is_read) {
                            try {
                              await updateDoc(doc(db, 'notifications', notif.id), { is_read: true });
                            } catch (err) {
                              handleFirestoreError(err, OperationType.UPDATE, `notifications/${notif.id}`);
                            }
                          }
                          if (notif.post_id) {
                            setActiveTab('forum');
                            setShowNotifications(false);
                          }
                        }}
                      >
                        <div className="flex gap-3">
                          <div className="w-10 h-10 rounded-full bg-white border border-red-100 flex items-center justify-center text-[#ED1C24] flex-shrink-0">
                            <Bell className="w-5 h-5" />
                          </div>
                          <div className="flex-1">
                            <p className="text-[14px] text-slate-800 font-medium">{notif.content}</p>
                            <span className="text-[11px] text-[#8E8E93] mt-1 block">{new Date(notif.created_at).toLocaleString('ar-EG')}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                    {notifications.length === 0 && (
                      <div className="py-12 text-center text-[#8E8E93]">
                        <Bell className="w-12 h-12 mx-auto mb-3 opacity-20" />
                        <p>لا توجد تنبيهات حالياً</p>
                      </div>
                    )}
                  </div>
                </motion.div>
                {/* SOS Confirmation Modal */}
                {showSOSModal && (
                  <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[3000] flex items-center justify-center p-4">
                    <motion.div 
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="bg-white w-full max-w-md rounded-[32px] p-8 space-y-6 shadow-2xl text-center"
                    >
                      <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mx-auto text-red-600">
                        <AlertCircle className="w-10 h-10 animate-ping" />
                      </div>
                      <div>
                        <h3 className="text-[24px] font-black text-red-600">تأكيد نداء الاستغاثة</h3>
                        <p className="text-slate-500 mt-2">سيتم إرسال موقعك الحالي وتفاصيلك فوراً لغرفة العمليات</p>
                      </div>

                      <div className="space-y-4 text-right">
                        <div>
                          <label className="text-xs font-bold text-slate-400 mr-1">أقرب شارع جانبي / علامة مميزة</label>
                          <input 
                            type="text"
                            placeholder="مثال: بجوار صيدلية كذا..."
                            className="input-field mt-1"
                            value={sosData.cross_street}
                            onChange={e => setSosData({...sosData, cross_street: e.target.value})}
                          />
                        </div>
                        <div>
                          <label className="text-xs font-bold text-slate-400 mr-1">طريق الهروب المتاح (إن وجد)</label>
                          <input 
                            type="text"
                            placeholder="مثال: الشارع الخلفي مفتوح..."
                            className="input-field mt-1"
                            value={sosData.escape_route}
                            onChange={e => setSosData({...sosData, escape_route: e.target.value})}
                          />
                        </div>
                      </div>

                      <div className="flex gap-3">
                        <button 
                          onClick={handleSOS}
                          disabled={isSendingSOS}
                          className="flex-1 py-4 bg-red-600 text-white rounded-2xl font-bold text-[17px] shadow-lg shadow-red-200 flex items-center justify-center gap-2"
                        >
                          {isSendingSOS ? <Loader2 className="w-5 h-5 animate-spin" /> : 'إرسال الآن'}
                        </button>
                        <button 
                          onClick={() => setShowSOSModal(false)}
                          className="px-6 py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold"
                        >
                          إلغاء
                        </button>
                      </div>
                    </motion.div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      <nav className="ios-tab-bar">
        <button 
          onClick={() => setActiveTab('channel')}
          className={`ios-tab-item ${activeTab === 'channel' ? 'active' : ''}`}
        >
          <Radio className="w-6 h-6" />
          <span>القناة</span>
        </button>
        <button 
          onClick={() => setActiveTab('forum')}
          className={`ios-tab-item ${activeTab === 'forum' ? 'active' : ''}`}
        >
          <Globe className="w-6 h-6" />
          <span>المنتدى</span>
        </button>
        <button 
          onClick={() => setActiveTab('messages')}
          className={`ios-tab-item ${activeTab === 'messages' ? 'active' : ''}`}
        >
          <div className="relative">
            <Mail className="w-6 h-6" />
            {messages.length > 0 && (
              <span className="absolute -top-1 -right-1 w-3 h-3 bg-[#ED1C24] rounded-full border-2 border-white"></span>
            )}
          </div>
          <span>الرسائل</span>
        </button>
        <button 
          onClick={() => setShowNotifications(true)}
          className={`ios-tab-item relative`}
        >
          <div className="relative">
            <Bell className="w-6 h-6 text-[#8E8E93]" />
            {notifications.filter(n => !n.is_read).length > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-[#ED1C24] text-white text-[10px] flex items-center justify-center rounded-full border-2 border-white font-bold">
                {notifications.filter(n => !n.is_read).length}
              </span>
            )}
          </div>
          <span>تنبيهات</span>
        </button>
        <button 
          onClick={() => setActiveTab('profile')}
          className={`ios-tab-item ${activeTab === 'profile' ? 'active' : ''}`}
        >
          <UserIcon className="w-6 h-6" />
          <span>حسابي</span>
        </button>
        <button 
          onClick={() => setActiveTab('settings')}
          className={`ios-tab-item ${activeTab === 'settings' ? 'active' : ''}`}
        >
          <Settings className="w-6 h-6" />
          <span>الإعدادات</span>
        </button>
      </nav>
    </motion.div>
  );
}

function AdminDashboard({ onLogout }: { onLogout: () => void }) {
  const [users, setUsers] = useState<User[]>([]);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [sosAlerts, setSosAlerts] = useState<SOSAlert[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [editingChannel, setEditingChannel] = useState<Channel | null>(null);
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [isMapFullScreen, setIsMapFullScreen] = useState(false);
  const [newChannel, setNewChannel] = useState({ name: '', governorate: GOVERNORATES[0], agoraAppId: '', lat: 30.0444, lng: 31.2357 });
  const [newLocation, setNewLocation] = useState({ name: '', lat: 30.0444, lng: 31.2357, type: 'مركز إغاثة' });
  const [activeTab, setActiveTab] = useState<'users' | 'sos' | 'channels' | 'map' | 'forum' | 'messages' | 'management' | 'settings'>('users');
  const [globalFrequency, setGlobalFrequency] = useState(60);
  const [userFilter, setUserFilter] = useState<'all' | 'pending' | 'approved' | 'banned'>('all');
  const [postFilter, setPostFilter] = useState<'all' | 'pending' | 'approved' | 'blocked'>('all');
  const [confirmModal, setConfirmModal] = useState<{ show: boolean, title: string, onConfirm: () => void } | null>(null);
  const [messageData, setMessageData] = useState({ userId: '', message: '' });
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });
  const [resetRequests, setResetRequests] = useState<any[]>([]);
  const [listeningChannelId, setListeningChannelId] = useState<string | null>(null);
  const [adminAgoraClient, setAdminAgoraClient] = useState<IAgoraRTCClient | null>(null);
  const adminFileInputRef = useRef<HTMLInputElement>(null);

  const handleListenChannel = async (channel: Channel) => {
    if (listeningChannelId === channel.id) {
      await adminAgoraClient?.leave();
      setAdminAgoraClient(null);
      setListeningChannelId(null);
      return;
    }

    if (listeningChannelId) {
      await adminAgoraClient?.leave();
    }

    if (!channel.agoraAppId) {
      alert("لم يتم إعداد خدمة الصوت لهذه القناة");
      return;
    }

    try {
      const client = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' });
      await client.join(channel.agoraAppId, channel.name, null, 'admin_' + Math.random().toString(36).substr(2, 5));
      
      client.on('user-published', async (remoteUser, mediaType) => {
        if (mediaType === 'audio') {
          await client.subscribe(remoteUser, mediaType);
          remoteUser.audioTrack?.play();
        }
      });

      setAdminAgoraClient(client);
      setListeningChannelId(channel.id);
      setStatusMsg({ type: 'info', text: `أنت تستمع الآن إلى قناة: ${channel.name}` });
    } catch (err) {
      console.error("Admin Agora error:", err);
      alert("فشل الانضمام للقناة الصوتية");
    }
  };

  const handleToggleChannelStatus = async (channel: Channel) => {
    try {
      await updateDoc(doc(db, 'channels', channel.id), { is_closed: !channel.is_closed });
      setStatusMsg({ type: 'success', text: channel.is_closed ? 'تم فتح القناة بنجاح' : 'تم إغلاق القناة بنجاح' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `channels/${channel.id}`);
    }
  };

  const handleAdminPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingUser) return;

    setIsActionLoading(true);
    try {
      const driveImageUrl = await uploadImageToDrive(file);
      setEditingUser({ ...editingUser, personal_photo_url: driveImageUrl });
      setStatusMsg({ type: 'success', text: 'تم رفع الصورة بنجاح' });
    } catch (err) {
      console.error("Admin photo upload error:", err);
      setStatusMsg({ type: 'error', text: 'فشل رفع الصورة' });
    } finally {
      setIsActionLoading(false);
    }
  };

  useEffect(() => {
    const handleError = (error: any, path: string) => {
      console.error(`Firestore Error on ${path}:`, error);
      setStatusMsg({ type: 'error', text: `فشل تحميل البيانات من ${path}. يرجى التحقق من صلاحياتك.` });
    };

    // Listen to users
    const unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      setUsers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User)));
    }, (error) => {
      if (error.code === 'permission-denied') {
        handleFirestoreError(error, OperationType.LIST, 'users');
      }
      handleError(error, 'users');
    });

    // Listen to reset requests
    const unsubResets = onSnapshot(query(collection(db, 'reset_requests'), orderBy('createdAt', 'desc')), (snapshot) => {
      setResetRequests(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => {
      if (error.code === 'permission-denied') {
        handleFirestoreError(error, OperationType.LIST, 'reset_requests');
      }
      handleError(error, 'reset_requests');
    });

    // Listen to channels
    const unsubChannels = onSnapshot(collection(db, 'channels'), (snapshot) => {
      setChannels(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Channel)));
    }, (error) => {
      if (error.code === 'permission-denied') {
        handleFirestoreError(error, OperationType.LIST, 'channels');
      }
      handleError(error, 'channels');
    });

    // Listen to locations
    const unsubLocations = onSnapshot(collection(db, 'locations'), (snapshot) => {
      setLocations(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Location)));
    }, (error) => {
      if (error.code === 'permission-denied') {
        handleFirestoreError(error, OperationType.LIST, 'locations');
      }
      handleError(error, 'locations');
    });

    // Listen to messages
    const unsubMessages = onSnapshot(collection(db, 'messages'), (snapshot) => {
      setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Message)));
    }, (error) => {
      if (error.code === 'permission-denied') {
        handleFirestoreError(error, OperationType.LIST, 'messages');
      }
      handleError(error, 'messages');
    });

    // Listen to global config
    const unsubConfig = onSnapshot(doc(db, 'system_config', 'location'), (snapshot) => {
      if (snapshot.exists()) {
        setGlobalFrequency(snapshot.data().frequency || 60);
      }
    }, (error) => {
      if (error.code === 'permission-denied') {
        handleFirestoreError(error, OperationType.GET, 'system_config/location');
      }
    });

    // Listen to posts
    const unsubPosts = onSnapshot(collection(db, 'posts'), (snapshot) => {
      setPosts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Post)));
    }, (error) => {
      if (error.code === 'permission-denied') {
        handleFirestoreError(error, OperationType.LIST, 'posts');
      }
      handleError(error, 'posts');
    });

    // Listen to SOS alerts
    const unsubSOS = onSnapshot(query(collection(db, 'sos_alerts'), orderBy('created_at', 'desc')), (snapshot) => {
      setSosAlerts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SOSAlert)));
    }, (error) => {
      if (error.code === 'permission-denied') {
        handleFirestoreError(error, OperationType.LIST, 'sos_alerts');
      }
      handleError(error, 'sos_alerts');
    });

    return () => {
      unsubUsers();
      unsubResets();
      unsubChannels();
      unsubLocations();
      unsubMessages();
      unsubPosts();
      unsubConfig();
    };
  }, []);

  const handleApprove = async (userId: string) => {
    if (isActionLoading) return;
    setIsActionLoading(true);
    setStatusMsg({ type: '', text: '' });
    try {
      await updateDoc(doc(db, 'users', userId), { status: 'approved' });
      setStatusMsg({ type: 'success', text: 'تمت الموافقة على المستخدم بنجاح' });
    } catch (err) {
      console.error("Approve error:", err);
      handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
      setStatusMsg({ type: 'error', text: 'فشلت عملية الموافقة' });
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleDeleteUser = (userId: string) => {
    setConfirmModal({
      show: true,
      title: 'هل أنت متأكد من حذف هذا المستخدم؟',
      onConfirm: async () => {
        if (isActionLoading) return;
        setIsActionLoading(true);
        try {
          await deleteDoc(doc(db, 'users', userId));
          setSelectedUser(null);
          setConfirmModal(null);
        } catch (err) {
          console.error("Delete error:", err);
          handleFirestoreError(err, OperationType.DELETE, `users/${userId}`);
        } finally {
          setIsActionLoading(false);
        }
      }
    });
  };

  const handleBanUser = async (userId: string, banned: boolean) => {
    if (isActionLoading) return;
    setIsActionLoading(true);
    setStatusMsg({ type: '', text: '' });
    try {
      await updateDoc(doc(db, 'users', userId), { is_banned: !banned ? 1 : 0 });
      setStatusMsg({ type: 'success', text: !banned ? 'تم حظر المستخدم بنجاح' : 'تم إلغاء حظر المستخدم' });
    } catch (err) {
      console.error("Ban error:", err);
      handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
      setStatusMsg({ type: 'error', text: 'فشلت العملية' });
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleClearDatabase = async () => {
    setConfirmModal({
      show: true,
      title: 'هل أنت متأكد من مسح جميع البيانات؟ (المستخدمين، القنوات، الرسائل، المواقع)',
      onConfirm: async () => {
        setIsActionLoading(true);
        setStatusMsg({ type: 'info', text: 'جاري مسح البيانات...' });
        try {
          const collections = ['users', 'channels', 'messages', 'locations', 'reset_requests', 'posts', 'notifications'];
          for (const collName of collections) {
            const q = query(collection(db, collName));
            const snapshot = await getDocs(q);
            const deletePromises = snapshot.docs.map(doc => deleteDoc(doc.ref));
            await Promise.all(deletePromises);
          }
          setStatusMsg({ type: 'success', text: 'تم مسح جميع البيانات بنجاح' });
          setConfirmModal(null);
        } catch (err) {
          console.error("Clear DB error:", err);
          setStatusMsg({ type: 'error', text: 'فشل مسح البيانات. يرجى التحقق من الصلاحيات.' });
        } finally {
          setIsActionLoading(false);
        }
      }
    });
  };

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isActionLoading) return;
    setIsActionLoading(true);
    try {
      if (editingChannel) {
        await updateDoc(doc(db, 'channels', editingChannel.id), newChannel);
        setEditingChannel(null);
      } else {
        await addDoc(collection(db, 'channels'), newChannel);
      }
      setNewChannel({ name: '', governorate: GOVERNORATES[0], agoraAppId: '', lat: 30.0444, lng: 31.2357 });
    } catch (err) {
      console.error("Create/Edit channel error:", err);
      handleFirestoreError(err, editingChannel ? OperationType.UPDATE : OperationType.CREATE, 'channels');
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleDeleteChannel = (id: string) => {
    setConfirmModal({
      show: true,
      title: 'هل أنت متأكد من حذف هذه القناة؟',
      onConfirm: async () => {
        if (isActionLoading) return;
        setIsActionLoading(true);
        try {
          await deleteDoc(doc(db, 'channels', id));
          setConfirmModal(null);
        } catch (err) {
          console.error("Delete channel error:", err);
          handleFirestoreError(err, OperationType.DELETE, `channels/${id}`);
        } finally {
          setIsActionLoading(false);
        }
      }
    });
  };

  const handleCreateLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isActionLoading) return;
    setIsActionLoading(true);
    try {
      await addDoc(collection(db, 'locations'), newLocation);
      setNewLocation({ name: '', lat: 30.0444, lng: 31.2357, type: 'مركز إغاثة' });
    } catch (err) {
      console.error("Create location error:", err);
      handleFirestoreError(err, OperationType.CREATE, 'locations');
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleDeleteLocation = (id: string) => {
    setConfirmModal({
      show: true,
      title: 'هل أنت متأكد من حذف هذا الموقع؟',
      onConfirm: async () => {
        if (isActionLoading) return;
        setIsActionLoading(true);
        try {
          await deleteDoc(doc(db, 'locations', id));
          setConfirmModal(null);
        } catch (err) {
          console.error("Delete location error:", err);
          handleFirestoreError(err, OperationType.DELETE, `locations/${id}`);
        } finally {
          setIsActionLoading(false);
        }
      }
    });
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageData.userId || !messageData.message.trim() || isActionLoading) return;
    setIsActionLoading(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const newMessage = {
        from_user_id: 'admin',
        to_user_id: messageData.userId,
        content: sanitizeInput(messageData.message, 500),
        sent_at: new Date().toISOString()
      };
      await addDoc(collection(db, 'messages'), newMessage);
      setMessageData({ userId: '', message: '' });
      setStatusMsg({ type: 'success', text: 'تم إرسال الرسالة بنجاح' });
    } catch (err) {
      console.error("Send message error:", err);
      handleFirestoreError(err, OperationType.CREATE, 'messages');
      setStatusMsg({ type: 'error', text: 'فشل إرسال الرسالة' });
    } finally {
      setIsActionLoading(false);
    }
  };

  const handlePostAction = async (postId: string, action: 'approve' | 'block' | 'delete') => {
    if (isActionLoading) return;
    setIsActionLoading(true);
    try {
      if (action === 'delete') {
        await deleteDoc(doc(db, 'posts', postId));
      } else {
        await updateDoc(doc(db, 'posts', postId), { status: action === 'approve' ? 'approved' : 'blocked' });
      }
    } catch (err) {
      handleFirestoreError(err, action === 'delete' ? OperationType.DELETE : OperationType.UPDATE, `posts/${postId}`);
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleCommentAction = async (postId: string, commentId: string, action: 'block' | 'delete') => {
    if (isActionLoading) return;
    setIsActionLoading(true);
    try {
      const post = posts.find(p => p.id === postId);
      if (!post || !post.comments) return;

      let newComments;
      if (action === 'delete') {
        newComments = post.comments.filter(c => c.id !== commentId);
      } else {
        newComments = post.comments.map(c => c.id === commentId ? { ...c, is_blocked: !c.is_blocked } : c);
      }

      await updateDoc(doc(db, 'posts', postId), { comments: newComments });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `posts/${postId}`);
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || isActionLoading) return;
    setIsActionLoading(true);
    try {
      const { id, ...updateData } = editingUser;
      await updateDoc(doc(db, 'users', id), updateData);
      setEditingUser(null);
      setStatusMsg({ type: 'success', text: 'تم تحديث بيانات المستخدم بنجاح' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${editingUser.id}`);
      setStatusMsg({ type: 'error', text: 'فشل تحديث بيانات المستخدم' });
    } finally {
      setIsActionLoading(false);
    }
  };

  const filteredUsers = users.filter(u => {
    const matchesFilter = () => {
      if (userFilter === 'all') return true;
      if (userFilter === 'pending') return u.status === 'pending';
      if (userFilter === 'approved') return u.status === 'approved' && !u.is_banned;
      if (userFilter === 'banned') return u.is_banned === 1;
      return true;
    };
    return matchesFilter();
  });

  return (
    <div className="flex h-screen bg-[#F2F2F7] overflow-hidden">
      {/* Sidebar for Desktop */}
      <aside className="hidden lg:flex flex-col w-64 bg-white border-l border-[#C7C7CC]/30 shadow-sm z-20">
        <div className="p-6 border-b border-[#C7C7CC]/30 flex items-center gap-3">
          <div className="w-10 h-10 bg-[#ED1C24] rounded-xl flex items-center justify-center text-white shadow-lg">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-[18px] font-bold text-black">لوحة التحكم</h1>
            <p className="text-[11px] text-[#8E8E93]">نظام الإدارة الشامل</p>
          </div>
        </div>
        
        <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
          {[
            { id: 'users', label: 'المستخدمين', icon: Users },
            { id: 'sos', label: 'الاستغاثات', icon: AlertCircle, count: sosAlerts.filter(a => a.status === 'active').length },
            { id: 'channels', label: 'القنوات', icon: Radio },
            { id: 'map', label: 'الخريطة', icon: MapIcon },
            { id: 'forum', label: 'المنتدى', icon: MessageSquare },
            { id: 'messages', label: 'الرسائل', icon: Mail },
            { id: 'management', label: 'الإدارة', icon: Shield },
            { id: 'settings', label: 'الإعدادات', icon: Settings },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-[15px] font-semibold transition-all ${activeTab === tab.id ? 'bg-[#ED1C24] text-white shadow-md' : 'text-[#8E8E93] hover:bg-slate-50'}`}
            >
              <div className="flex items-center gap-3">
                <tab.icon className="w-5 h-5" />
                {tab.label}
              </div>
              {tab.count !== undefined && tab.count > 0 && (
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${activeTab === tab.id ? 'bg-white text-[#ED1C24]' : 'bg-[#ED1C24] text-white'}`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-[#C7C7CC]/30">
          <button 
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-[15px] font-semibold text-[#FF3B30] hover:bg-red-50 transition-all"
          >
            <LogOut className="w-5 h-5" />
            تسجيل الخروج
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        {/* Header for Mobile */}
        <header className="lg:hidden ios-header flex items-center justify-between px-4 z-30">
          <div className="flex items-center gap-2">
            <Logo className="w-8 h-8" />
            <h1 className="text-[17px] font-semibold">لوحة التحكم</h1>
          </div>
          <button onClick={onLogout} className="text-[#ED1C24] font-semibold">خروج</button>
        </header>

        {/* Tab Bar for Mobile */}
        <div className="lg:hidden bg-[#F2F2F7] p-1 rounded-lg flex m-4 mt-16 z-20 overflow-x-auto no-scrollbar">
          {[
            { id: 'users', label: 'المستخدمين' },
            { id: 'sos', label: 'الاستغاثات' },
            { id: 'channels', label: 'القنوات' },
            { id: 'map', label: 'الخريطة' },
            { id: 'forum', label: 'المنتدى' },
            { id: 'messages', label: 'الرسائل' },
            { id: 'management', label: 'الإدارة' },
            { id: 'settings', label: 'الإعدادات' },
          ].map((tab) => (
            <button 
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex-1 min-w-[80px] py-1.5 rounded-md text-[12px] font-semibold transition-all ${activeTab === tab.id ? 'bg-white shadow-sm text-black' : 'text-[#8E8E93]'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <main className={`flex-1 overflow-y-auto p-4 lg:p-8 ${activeTab === 'map' && isMapFullScreen ? 'p-0' : ''}`}>
          <div className="max-w-6xl mx-auto">
            {statusMsg.text && (
              <div className={`p-4 rounded-xl mb-6 flex items-center gap-2 shadow-sm border ${statusMsg.type === 'success' ? 'bg-green-50 border-green-100 text-green-600' : 'bg-red-50 border-red-100 text-red-600'}`}>
                {statusMsg.type === 'success' ? <CheckCircle className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
                <p className="text-sm font-bold">{statusMsg.text}</p>
              </div>
            )}

            {activeTab === 'users' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <h2 className="text-[24px] font-bold text-black">إدارة المستخدمين</h2>
                  <div className="flex gap-2 overflow-x-auto pb-2 sm:pb-0 no-scrollbar">
                    {[
                      { id: 'all', label: 'الكل', color: '#007AFF' },
                      { id: 'pending', label: 'قيد الانتظار', color: '#FF9500' },
                      { id: 'approved', label: 'المقبولين', color: '#34C759' },
                      { id: 'banned', label: 'المحظورين', color: '#FF3B30' },
                    ].map((f) => (
                      <button 
                        key={f.id}
                        onClick={() => setUserFilter(f.id as any)}
                        className={`px-4 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap transition-all ${userFilter === f.id ? 'text-white' : 'bg-white text-[#8E8E93] border border-[#C7C7CC]/30'}`}
                        style={{ backgroundColor: userFilter === f.id ? f.color : undefined }}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-white rounded-[24px] shadow-sm border border-[#C7C7CC]/30 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-right border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-[#C7C7CC]/30">
                          <th className="p-4 text-[13px] font-bold text-[#8E8E93]">المستخدم</th>
                          <th className="p-4 text-[13px] font-bold text-[#8E8E93] hidden md:table-cell">المحافظة</th>
                          <th className="p-4 text-[13px] font-bold text-[#8E8E93] hidden lg:table-cell">رقم العضوية</th>
                          <th className="p-4 text-[13px] font-bold text-[#8E8E93]">الحالة</th>
                          <th className="p-4 text-[13px] font-bold text-[#8E8E93]">الإجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#C7C7CC]/20">
                        {filteredUsers.map(u => (
                          <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                            <td className="p-4">
                              <div className="flex items-center gap-3">
                                <div className={`w-10 h-10 rounded-full flex items-center justify-center overflow-hidden border border-slate-200 ${u.is_banned ? 'bg-[#FF3B30]/10 text-[#FF3B30]' : 'bg-[#F2F2F7] text-[#8E8E93]'}`}>
                                  {u.personal_photo_url ? (
                                    <img src={u.personal_photo_url} alt={u.name} className="w-full h-full object-cover" />
                                  ) : (
                                    u.is_banned ? <Ban className="w-5 h-5" /> : <UserIcon className="w-5 h-5" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="text-[15px] font-bold text-black truncate">{u.name}</div>
                                  <div className="text-[12px] text-[#8E8E93] truncate">{u.phone}</div>
                                </div>
                              </div>
                            </td>
                            <td className="p-4 text-[14px] text-slate-600 hidden md:table-cell">{u.governorate}</td>
                            <td className="p-4 text-[14px] text-slate-600 hidden lg:table-cell font-mono">{u.membership_number}</td>
                            <td className="p-4">
                              <span className={`text-[11px] px-2 py-1 rounded-full font-bold ${u.is_banned ? 'bg-red-100 text-red-600' : u.status === 'approved' ? 'bg-green-100 text-green-600' : 'bg-orange-100 text-orange-600'}`}>
                                {u.is_banned ? 'محظور' : u.status === 'approved' ? 'مفعل' : 'انتظار'}
                              </span>
                            </td>
                            <td className="p-4">
                              <div className="flex items-center gap-2">
                                {u.status === 'pending' && (
                                  <button 
                                    onClick={() => handleApprove(u.id)}
                                    className="bg-[#34C759] text-white p-2 rounded-lg shadow-sm hover:bg-[#2ead4e] transition-colors"
                                    title="موافقة"
                                  >
                                    <Check className="w-4 h-4" />
                                  </button>
                                )}
                                <button 
                                  onClick={() => setEditingUser(u)}
                                  className="bg-[#007AFF]/10 text-[#007AFF] p-2 rounded-lg hover:bg-[#007AFF]/20 transition-colors"
                                  title="تعديل"
                                >
                                  <Settings className="w-4 h-4" />
                                </button>
                                <button 
                                  onClick={() => handleBanUser(u.id, u.is_banned === 1)}
                                  className={`p-2 rounded-lg transition-colors ${u.is_banned ? 'bg-[#34C759]/10 text-[#34C759] hover:bg-[#34C759]/20' : 'bg-[#FF9500]/10 text-[#FF9500] hover:bg-[#FF9500]/20'}`}
                                  title={u.is_banned ? 'فك الحظر' : 'حظر'}
                                >
                                  {u.is_banned ? <CheckCircle className="w-4 h-4" /> : <Ban className="w-4 h-4" />}
                                </button>
                                <button 
                                  onClick={() => handleDeleteUser(u.id)}
                                  className="p-2 bg-[#FF3B30]/10 text-[#FF3B30] rounded-lg hover:bg-[#FF3B30]/20 transition-colors"
                                  title="حذف"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {filteredUsers.length === 0 && <div className="p-12 text-center text-[#8E8E93] bg-white">لا يوجد مستخدمين في هذا القسم</div>}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'sos' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-[24px] font-bold text-black">نداءات الاستغاثة (SOS)</h2>
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 bg-red-500 rounded-full animate-pulse"></span>
                    <span className="text-sm font-bold text-red-600">نشط الآن: {sosAlerts.filter(a => a.status === 'active').length}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {sosAlerts.map(alert => (
                    <motion.div 
                      key={alert.id}
                      initial={{ scale: 0.95, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className={`bg-white rounded-[24px] p-6 shadow-sm border-2 ${alert.status === 'active' ? 'border-red-500' : 'border-slate-100'}`}
                    >
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-12 h-12 rounded-full flex items-center justify-center ${alert.status === 'active' ? 'bg-red-50 text-red-600' : 'bg-slate-50 text-slate-400'}`}>
                            <AlertCircle className="w-6 h-6" />
                          </div>
                          <div>
                            <h4 className="font-black text-[18px]">{alert.user_name}</h4>
                            <p className="text-xs text-slate-500 font-mono">{alert.user_phone}</p>
                          </div>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-[11px] font-bold ${alert.status === 'active' ? 'bg-red-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                          {alert.status === 'active' ? 'نشط' : 'تم الحل'}
                        </span>
                      </div>

                      <div className="space-y-3 mb-6">
                        <div className="flex items-center gap-2 text-[14px]">
                          <Radio className="w-4 h-4 text-slate-400" />
                          <span className="text-slate-500">القناة:</span>
                          <span className="font-bold">{alert.channel_name}</span>
                        </div>
                        <div className="flex items-center gap-2 text-[14px]">
                          <MapPin className="w-4 h-4 text-slate-400" />
                          <span className="text-slate-500">الموقع:</span>
                          <span className="font-mono text-[12px]">{alert.lat.toFixed(4)}, {alert.lng.toFixed(4)}</span>
                        </div>
                        <div className="p-3 bg-slate-50 rounded-xl space-y-2">
                          <div className="text-[13px]">
                            <span className="font-bold text-slate-700">الشارع الجانبي: </span>
                            <span className="text-slate-600">{alert.cross_street || 'غير محدد'}</span>
                          </div>
                          <div className="text-[13px]">
                            <span className="font-bold text-slate-700">طريق الهروب: </span>
                            <span className="text-slate-600">{alert.escape_route || 'غير محدد'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <button 
                          onClick={() => {
                            setActiveTab('map');
                            // Map will center on this alert if we implement it
                          }}
                          className="flex-1 py-3 bg-slate-900 text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2"
                        >
                          <MapIcon className="w-4 h-4" />
                          تتبع الموقع
                        </button>
                        {alert.status === 'active' && (
                          <button 
                            onClick={async () => {
                              await updateDoc(doc(db, 'sos_alerts', alert.id), { status: 'resolved' });
                            }}
                            className="flex-1 py-3 bg-green-600 text-white rounded-xl font-bold text-sm"
                          >
                            تم الحل
                          </button>
                        )}
                      </div>
                    </motion.div>
                  ))}
                  {sosAlerts.length === 0 && (
                    <div className="col-span-full p-20 text-center bg-white rounded-[32px] border border-dashed border-slate-200">
                      <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto text-slate-300 mb-4">
                        <AlertCircle className="w-8 h-8" />
                      </div>
                      <p className="text-slate-400 font-bold">لا توجد نداءات استغاثة حالياً</p>
                    </div>
                  )}
                </div>
              </div>
            )}

        {activeTab === 'channels' && (
          <div className="space-y-6">
            <div className="ios-list p-4">
              <h3 className="text-[17px] font-bold mb-4">{editingChannel ? 'تعديل قناة' : 'إضافة قناة'}</h3>
              <form onSubmit={handleCreateChannel} className="space-y-3">
                <input 
                  type="text" 
                  placeholder="اسم القناة"
                  className="input-field" 
                  value={newChannel.name}
                  onChange={e => setNewChannel({...newChannel, name: sanitizeInput(e.target.value, 50)})}
                  required
                  maxLength={50}
                />
                <select 
                  className="input-field appearance-none" 
                  value={newChannel.governorate}
                  onChange={e => setNewChannel({...newChannel, governorate: sanitizeInput(e.target.value, 50)})}
                >
                  {GOVERNORATES.map(g => <option key={g} value={g}>{g}</option>)}
                </select>
                <input 
                  type="text" 
                  placeholder="Agora App ID (إجباري)"
                  className="input-field" 
                  value={newChannel.agoraAppId}
                  onChange={e => setNewChannel({...newChannel, agoraAppId: sanitizeInput(e.target.value, 100)})}
                  required
                  maxLength={100}
                />
                <div className="flex gap-2">
                  <button type="submit" className="btn-primary flex-1">{editingChannel ? 'تحديث' : 'إنشاء'}</button>
                  {editingChannel && (
                    <button 
                      type="button" 
                      onClick={() => {
                        setEditingChannel(null);
                        setNewChannel({ name: '', governorate: GOVERNORATES[0], agoraAppId: '', lat: 30.0444, lng: 31.2357 });
                      }}
                      className="px-4 py-2 bg-slate-100 text-slate-600 rounded-lg font-bold"
                    >
                      إلغاء
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="ios-list">
              {channels.map(c => (
                <div key={c.id} className="ios-list-item">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-[#ED1C24] rounded-lg flex items-center justify-center text-white">
                      <Radio className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-[17px] font-medium">{c.name}</div>
                      <div className="text-[13px] text-[#8E8E93]">{c.governorate}</div>
                    </div>
                  </div>
                    <div className="flex gap-2">
                      <button 
                        onClick={() => handleListenChannel(c)}
                        className={`p-2 rounded-lg transition-colors ${listeningChannelId === c.id ? 'bg-red-600 text-white' : 'bg-blue-50 text-blue-600'}`}
                        title="استماع"
                      >
                        <Volume2 className="w-5 h-5" />
                      </button>
                      <button 
                        onClick={() => handleToggleChannelStatus(c)}
                        className={`p-2 rounded-lg transition-colors ${c.is_closed ? 'bg-green-50 text-green-600' : 'bg-orange-50 text-orange-600'}`}
                        title={c.is_closed ? 'فتح القناة' : 'إغلاق القناة'}
                      >
                        {c.is_closed ? <CheckCircle className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                      </button>
                      <button 
                        onClick={() => {
                          setEditingChannel(c);
                          setNewChannel({ 
                            name: c.name, 
                            governorate: c.governorate, 
                            agoraAppId: c.agoraAppId || '', 
                            lat: c.lat || 30.0444, 
                            lng: c.lng || 31.2357 
                          });
                          setActiveTab('channels');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }} 
                        className="p-2 bg-slate-50 text-slate-600 rounded-lg"
                      >
                        <Settings className="w-5 h-5" />
                      </button>
                      <button onClick={() => handleDeleteChannel(c.id)} className="p-2 bg-red-50 text-[#FF3B30] rounded-lg">
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'map' && (
          <div className={`space-y-6 ${isMapFullScreen ? 'fixed inset-0 z-[1000] bg-white p-0 m-0' : 'h-[calc(100vh-180px)] overflow-y-auto'}`}>
            <div className={`${isMapFullScreen ? 'h-full w-full' : 'h-[400px] rounded-2xl'} overflow-hidden border border-slate-200 shadow-sm relative`}>
              <button 
                onClick={() => setIsMapFullScreen(!isMapFullScreen)}
                className="absolute top-4 right-4 z-[1001] bg-white p-2 rounded-full shadow-md hover:bg-slate-50"
              >
                {isMapFullScreen ? <X className="w-6 h-6" /> : <Globe className="w-6 h-6" />}
              </button>
              <MapContainer 
                center={[30.0444, 31.2357]} 
                zoom={6} 
                className="h-full w-full z-0"
              >
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                />
                
                {/* Volunteers */}
                {users.filter(u => u.lat && u.lng).map(u => {
                  const isActiveDriver = !!u.agreed_location_id;
                  const agreedLoc = locations.find(l => l.id === u.agreed_location_id);
                  
                  return (
                    <Marker 
                      key={u.id} 
                      position={[u.lat!, u.lng!]}
                      icon={L.divIcon({
                        className: 'custom-div-icon',
                        html: `<div style="background-color: ${isActiveDriver ? '#ED1C24' : '#007AFF'}; width: ${isActiveDriver ? '16px' : '12px'}; height: ${isActiveDriver ? '16px' : '12px'}; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 10px rgba(0,0,0,0.2); display: flex; align-items: center; justify-content: center;">
                          ${isActiveDriver ? '<i class="fas fa-car" style="color: white; font-size: 8px;"></i>' : ''}
                        </div>`,
                        iconSize: isActiveDriver ? [16, 16] : [12, 12],
                        iconAnchor: isActiveDriver ? [8, 8] : [6, 6]
                      })}
                    >
                      <Popup>
                        <div className="text-center space-y-1">
                          <div className="font-bold text-slate-900">{u.name}</div>
                          <div className="text-[11px] text-slate-500">{u.phone}</div>
                          <div className="text-[11px] font-bold text-[#ED1C24]">{u.governorate}</div>
                          {isActiveDriver && agreedLoc && (
                            <div className="mt-2 p-2 bg-red-50 rounded-lg border border-red-100">
                              <p className="text-[10px] font-bold text-red-600">متوجه إلى:</p>
                              <p className="text-[11px] font-black text-red-700">{agreedLoc.name}</p>
                              <p className="text-[9px] text-red-500 mt-1">تحديث كل {u.location_update_frequency || 60} ثانية</p>
                            </div>
                          )}
                        </div>
                      </Popup>
                    </Marker>
                  );
                })}

                {/* Channels */}
                {channels.filter(c => c.lat && c.lng).map(c => (
                  <Marker 
                    key={c.id} 
                    position={[c.lat!, c.lng!]}
                    icon={L.divIcon({
                      className: 'custom-div-icon',
                      html: `<div style="background-color: #ED1C24; width: 16px; height: 16px; border-radius: 50%; border: 2px solid white; display: flex; align-items: center; justify-content: center; color: white; font-size: 8px;"><i class="fas fa-broadcast-tower"></i></div>`,
                      iconSize: [16, 16],
                      iconAnchor: [8, 8]
                    })}
                  >
                    <Popup>
                      <div className="text-center">
                        <div className="font-bold text-[#ED1C24]">{c.name}</div>
                        <div className="text-xs text-slate-500">{c.governorate}</div>
                      </div>
                    </Popup>
                  </Marker>
                ))}

                {/* Locations */}
                {locations.map(loc => (
                  <Marker key={loc.id} position={[loc.lat, loc.lng]}>
                    <Popup>
                      <div className="text-center">
                        <div className="font-bold">{loc.name}</div>
                        <div className="text-xs text-[#ED1C24]">{loc.type}</div>
                      </div>
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            </div>

            <div className="ios-list p-4">
              <h3 className="text-[17px] font-bold mb-4">تحديد موقع</h3>
              <form onSubmit={handleCreateLocation} className="space-y-3">
                <input 
                  type="text" 
                  placeholder="اسم الموقع"
                  className="input-field" 
                  value={newLocation.name}
                  onChange={e => setNewLocation({...newLocation, name: sanitizeInput(e.target.value, 50)})}
                  required
                  maxLength={50}
                />
                <div className="grid grid-cols-2 gap-3">
                  <input 
                    type="number" 
                    step="any"
                    placeholder="خط العرض"
                    className="input-field" 
                    value={newLocation.lat}
                    onChange={e => setNewLocation({...newLocation, lat: parseFloat(e.target.value)})}
                    required
                  />
                  <input 
                    type="number" 
                    step="any"
                    placeholder="خط الطول"
                    className="input-field" 
                    value={newLocation.lng}
                    onChange={e => setNewLocation({...newLocation, lng: parseFloat(e.target.value)})}
                    required
                  />
                </div>
                <select 
                  className="input-field appearance-none" 
                  value={newLocation.type}
                  onChange={e => setNewLocation({...newLocation, type: sanitizeInput(e.target.value, 50)})}
                >
                  <option value="مركز إغاثة">مركز إغاثة</option>
                  <option value="مستشفى ميداني">مستشفى ميداني</option>
                  <option value="نقطة تجمع">نقطة تجمع</option>
                  <option value="مخزن مؤن">مخزن مؤن</option>
                </select>
                <button type="submit" disabled={isActionLoading} className="btn-primary flex items-center justify-center gap-2">
                  {isActionLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
                  <span>إضافة</span>
                </button>
              </form>
            </div>

            <div className="ios-list">
              {locations.map(loc => (
                <div key={loc.id} className="ios-list-item">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-[#ED1C24] rounded-lg flex items-center justify-center text-white">
                      <MapPin className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-[17px] font-medium">{loc.name}</div>
                      <div className="text-[13px] text-[#8E8E93]">{loc.type} • {loc.lat}, {loc.lng}</div>
                    </div>
                  </div>
                  <button 
                    onClick={() => handleDeleteLocation(loc.id)} 
                    disabled={isActionLoading}
                    className="text-[#FF3B30] disabled:opacity-50"
                  >
                    {isActionLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Trash2 className="w-5 h-5" />}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="p-6 space-y-8">
            <div className="bg-white rounded-[32px] p-8 shadow-sm border border-slate-100 space-y-8">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-red-50 rounded-2xl flex items-center justify-center text-[#ED1C24]">
                  <MapPin className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-[20px] font-bold">إعدادات تتبع المواقع</h3>
                  <p className="text-slate-500 text-sm">تحكم في وتيرة تحديث مواقع السائقين</p>
                </div>
              </div>

              <div className="space-y-6">
                <div className="space-y-4">
                  <label className="text-sm font-bold text-slate-700 block">التردد العالمي (لجميع السائقين)</label>
                  <div className="flex items-center gap-4">
                    <select 
                      className="input-field flex-1"
                      value={globalFrequency}
                      onChange={async (e) => {
                        const val = parseInt(e.target.value);
                        setGlobalFrequency(val);
                        try {
                          await setDoc(doc(db, 'system_config', 'location'), { frequency: val }, { merge: true });
                        } catch (err) {
                          handleFirestoreError(err, OperationType.WRITE, 'system_config/location');
                        }
                      }}
                    >
                      <option value={30}>كل 30 ثانية</option>
                      <option value={60}>كل دقيقة</option>
                      <option value={300}>كل 5 دقائق</option>
                      <option value={1800}>كل 30 دقيقة</option>
                      <option value={3600}>كل ساعة</option>
                    </select>
                    <div className="w-12 h-12 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400">
                      <Clock className="w-5 h-5" />
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-6 space-y-4">
                  <label className="text-sm font-bold text-slate-700 block">تردد التحديث حسب المحافظة</label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {GOVERNORATES.map(gov => {
                      const govChannel = channels.find(c => c.governorate === gov);
                      return (
                        <div key={gov} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                          <span className="font-bold text-slate-700">{gov}</span>
                          <select 
                            className="bg-transparent text-sm font-bold text-[#ED1C24] outline-none"
                            value={govChannel?.location_update_frequency || globalFrequency}
                            onChange={async (e) => {
                              if (!govChannel) {
                                alert(`يرجى إنشاء قناة لمحافظة ${gov} أولاً لتخصيص التردد لها.`);
                                return;
                              }
                              const val = parseInt(e.target.value);
                              try {
                                await updateDoc(doc(db, 'channels', govChannel.id), { location_update_frequency: val });
                              } catch (err) {
                                handleFirestoreError(err, OperationType.UPDATE, `channels/${govChannel.id}`);
                              }
                            }}
                          >
                            <option value={30}>30 ث</option>
                            <option value={60}>1 د</option>
                            <option value={300}>5 د</option>
                            <option value={1800}>30 د</option>
                            <option value={3600}>1 س</option>
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'forum' && (
          <div className="space-y-6">
            {editingPost && (
              <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[2000] flex items-center justify-center p-4">
                <div className="bg-white w-full max-w-lg rounded-[32px] p-6 space-y-6 shadow-2xl">
                  <div className="flex justify-between items-center">
                    <h3 className="text-[20px] font-bold">تعديل المنشور</h3>
                    <button onClick={() => setEditingPost(null)} className="p-2 bg-slate-100 rounded-full">
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <textarea 
                    className="w-full h-32 p-4 bg-slate-50 rounded-2xl outline-none border border-slate-100"
                    value={editingPost.content}
                    onChange={e => setEditingPost({...editingPost, content: sanitizeInput(e.target.value, 2000)})}
                  />
                  <input 
                    type="url"
                    className="w-full px-4 py-3 bg-slate-50 rounded-xl outline-none border border-slate-100"
                    placeholder="رابط الصورة"
                    value={editingPost.image || ''}
                    onChange={e => setEditingPost({...editingPost, image: sanitizeInput(e.target.value, 500)})}
                  />
                  <button 
                    onClick={async () => {
                      if (isActionLoading) return;
                      setIsActionLoading(true);
                      try {
                        await updateDoc(doc(db, 'posts', editingPost.id), { 
                          content: editingPost.content,
                          image: editingPost.image || ""
                        });
                        setEditingPost(null);
                      } catch (err) {
                        handleFirestoreError(err, OperationType.UPDATE, `posts/${editingPost.id}`);
                      } finally {
                        setIsActionLoading(false);
                      }
                    }}
                    className="w-full py-4 bg-[#007AFF] text-white rounded-2xl font-bold"
                  >
                    حفظ التعديلات
                  </button>
                </div>
              </div>
            )}
            <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
              {['all', 'pending', 'approved', 'blocked'].map((f) => (
                <button 
                  key={f}
                  onClick={() => setPostFilter(f as any)}
                  className={`px-4 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap transition-all ${postFilter === f ? 'bg-[#007AFF] text-white' : 'bg-white text-[#8E8E93] border border-[#C7C7CC]/30'}`}
                >
                  {f === 'all' ? 'الكل' : f === 'pending' ? 'قيد المراجعة' : f === 'approved' ? 'المقبولة' : 'المحظورة'}
                </button>
              ))}
            </div>

            <div className="space-y-4">
              {posts.filter(p => postFilter === 'all' || p.status === postFilter).map(post => (
                <div key={post.id} className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                  <div className="p-4 flex items-center justify-between border-b border-slate-50">
                    <div className="flex items-center gap-3">
                      <img src={post.user_image || "https://picsum.photos/seed/user/100/100"} className="w-10 h-10 rounded-full object-cover" alt="" />
                      <div>
                        <div className="font-bold text-[15px]">{post.user_name}</div>
                        <div className="text-[11px] text-slate-400">{new Date(post.created_at).toLocaleString('ar-EG')}</div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => setEditingPost(post)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-full">
                        <Settings className="w-5 h-5" />
                      </button>
                      {post.status !== 'approved' && (
                        <button onClick={() => handlePostAction(post.id, 'approve')} className="p-2 text-green-600 hover:bg-green-50 rounded-full">
                          <CheckCircle className="w-5 h-5" />
                        </button>
                      )}
                      {post.status !== 'blocked' && (
                        <button onClick={() => handlePostAction(post.id, 'block')} className="p-2 text-orange-600 hover:bg-orange-50 rounded-full">
                          <Ban className="w-5 h-5" />
                        </button>
                      )}
                      <button onClick={() => handlePostAction(post.id, 'delete')} className="p-2 text-red-600 hover:bg-red-50 rounded-full">
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                  <div className="p-4">
                    <p className="text-[15px] leading-relaxed mb-3">{post.content}</p>
                    {post.image && <img src={post.image} className="w-full rounded-xl mb-3" alt="" />}
                    
                    {/* Comments Management */}
                    <div className="mt-4 pt-4 border-t border-slate-50">
                      <h4 className="text-[13px] font-bold text-slate-500 mb-3">التعليقات ({post.comments?.length || 0})</h4>
                      <div className="space-y-3">
                        {post.comments?.map(comment => (
                          <div key={comment.id} className={`p-3 rounded-xl ${comment.is_blocked ? 'bg-red-50 opacity-60' : 'bg-slate-50'}`}>
                            <div className="flex justify-between items-start">
                              <div className="flex-1">
                                <div className="font-bold text-[13px]">{comment.user_name}</div>
                                <p className="text-[13px] mt-1">{comment.content}</p>
                              </div>
                              <div className="flex gap-1">
                                <button onClick={() => handleCommentAction(post.id, comment.id, 'block')} className="p-1.5 text-orange-600 hover:bg-white rounded-full">
                                  <Ban className="w-4 h-4" />
                                </button>
                                <button onClick={() => handleCommentAction(post.id, comment.id, 'delete')} className="p-1.5 text-red-600 hover:bg-white rounded-full">
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              {posts.length === 0 && <div className="p-12 text-center text-[#8E8E93]">لا توجد منشورات حالياً</div>}
            </div>
          </div>
        )}

        {activeTab === 'messages' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between px-2">
              <h3 className="text-[20px] font-bold">رسائل المستخدمين</h3>
              <div className="text-[13px] text-[#8E8E93]">إجمالي الرسائل: {messages.length}</div>
            </div>
            <div className="ios-list">
              {messages.sort((a,b) => new Date(b.sent_at).getTime() - new Date(a.sent_at).getTime()).map(msg => {
                const sender = users.find(u => u.id === msg.from_user_id);
                const receiver = users.find(u => u.id === msg.to_user_id);
                const isToAdmin = msg.to_user_id === 'admin';
                
                return (
                  <div key={msg.id} className="ios-list-item flex-col items-start gap-2 py-4">
                    <div className="flex justify-between w-full items-center">
                      <div className="flex items-center gap-2">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center ${isToAdmin ? 'bg-red-100 text-[#ED1C24]' : 'bg-blue-100 text-[#007AFF]'}`}>
                          {isToAdmin ? <AlertCircle className="w-5 h-5" /> : <MessageCircle className="w-5 h-5" />}
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="font-bold text-[14px]">{sender?.name || 'مستخدم'}</span>
                          <ChevronRight className="w-3 h-3 text-slate-300 rotate-180" />
                          <span className="font-bold text-[14px]">{isToAdmin ? 'الإدارة' : (receiver?.name || 'مستخدم')}</span>
                        </div>
                      </div>
                      <span className="text-[11px] text-[#8E8E93]">{new Date(msg.sent_at).toLocaleString('ar-EG')}</span>
                    </div>
                    <div className={`p-3 rounded-xl w-full text-[14px] leading-relaxed ${isToAdmin ? 'bg-red-50 text-red-900' : 'bg-slate-50 text-slate-700'}`}>
                      {msg.content}
                    </div>
                    <div className="flex gap-3 w-full mt-1">
                      {sender?.phone && (
                        <a href={`tel:${sender.phone}`} className="text-[12px] text-[#007AFF] font-medium flex items-center gap-1">
                          اتصال: {sender.phone}
                        </a>
                      )}
                      <button 
                        onClick={() => {
                          setMessageData({ userId: msg.from_user_id, message: '' });
                          setActiveTab('management');
                        }}
                        className="text-[12px] text-[#34C759] font-medium"
                      >
                        رد سريع
                      </button>
                    </div>
                  </div>
                );
              })}
              {messages.length === 0 && <div className="p-12 text-center text-[#8E8E93]">لا توجد رسائل حالياً</div>}
            </div>
          </div>
        )}

        {activeTab === 'management' && (
          <div className="space-y-6">
            <div className="bg-white rounded-xl p-5 shadow-sm border border-red-50">
              <h3 className="text-[17px] font-bold text-black mb-4 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#FF3B30]" />
                إدارة النظام
              </h3>
              <div className="space-y-4">
                <div className="p-4 bg-red-50 rounded-lg border border-red-100">
                  <h4 className="text-[15px] font-bold text-red-700 mb-2">منطقة الخطر</h4>
                  <p className="text-[13px] text-red-600 mb-4">
                    تحذير: هذه العمليات لا يمكن التراجع عنها. سيتم حذف جميع البيانات بشكل نهائي.
                  </p>
                  <button
                    onClick={handleClearDatabase}
                    disabled={isActionLoading}
                    className="w-full py-3 bg-red-600 text-white rounded-lg font-bold text-[15px] hover:bg-red-700 transition-colors flex items-center justify-center gap-2"
                  >
                    <Trash2 className="w-5 h-5" />
                    مسح جميع بيانات قاعدة البيانات
                  </button>
                </div>
              </div>
            </div>

            {/* Reset Requests Section */}
            <div className="bg-white rounded-xl p-5 shadow-sm border border-red-50">
              <h3 className="text-[17px] font-bold mb-4 flex items-center gap-2">
                <RefreshCw className="w-5 h-5 text-[#007AFF]" />
                طلبات إعادة تعيين كلمة المرور
              </h3>
              <div className="space-y-3">
                {resetRequests.map(req => (
                  <div key={req.id} className="p-3 bg-slate-50 rounded-lg flex justify-between items-center">
                    <div>
                      <div className="text-[14px] font-semibold">{req.email}</div>
                      <div className="text-[11px] text-[#8E8E93]">{new Date(req.createdAt).toLocaleString('ar-EG')}</div>
                    </div>
                    <div className="flex gap-2">
                      <button 
                        onClick={async () => {
                          if (isActionLoading) return;
                          setIsActionLoading(true);
                          try {
                            await sendPasswordResetEmail(auth, req.email);
                            setStatusMsg({ type: 'success', text: 'تم إعادة إرسال رابط التعيين بنجاح' });
                          } catch (err) {
                            console.error("Resend reset error:", err);
                            setStatusMsg({ type: 'error', text: 'فشل إعادة إرسال الرابط' });
                          } finally {
                            setIsActionLoading(false);
                          }
                        }}
                        disabled={isActionLoading}
                        className="px-3 py-1 bg-[#007AFF]/10 text-[#007AFF] rounded-md text-[12px] font-bold"
                      >
                        إعادة إرسال
                      </button>
                      <button 
                        onClick={async () => {
                          if (isActionLoading) return;
                          setIsActionLoading(true);
                          try {
                            await deleteDoc(doc(db, 'reset_requests', req.id));
                          } catch (err) {
                            console.error("Delete reset req error:", err);
                          } finally {
                            setIsActionLoading(false);
                          }
                        }}
                        disabled={isActionLoading}
                        className="px-3 py-1 bg-[#FF3B30]/10 text-[#FF3B30] rounded-md text-[12px] font-bold"
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                ))}
                {resetRequests.length === 0 && <div className="p-4 text-center text-[#8E8E93] text-[13px]">لا توجد طلبات حالياً</div>}
              </div>
            </div>

            {/* Send Message Section */}
            <div className="bg-white rounded-xl p-5 shadow-sm border border-red-50">
              <h3 className="text-[17px] font-bold mb-4">إرسال رسالة خاصة</h3>
              <div className="space-y-3">
                <select 
                  className="input-field appearance-none"
                  value={messageData.userId}
                  onChange={e => setMessageData({...messageData, userId: e.target.value})}
                >
                  <option value="">اختر المستخدم...</option>
                  {users.map(u => <option key={u.id} value={u.id}>{u.name} ({u.phone})</option>)}
                </select>
                <textarea 
                  placeholder="نص الرسالة..."
                  className="input-field min-h-[100px] py-3"
                  value={messageData.message}
                  onChange={e => setMessageData({...messageData, message: sanitizeInput(e.target.value, 1000)})}
                />
                <button 
                  disabled={!messageData.userId || !messageData.message.trim() || isActionLoading}
                  onClick={handleSendMessage}
                  className="btn-primary flex items-center justify-center gap-2"
                >
                  {isActionLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                  <span>إرسال</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>

    {confirmModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[4000] flex items-center justify-center p-6">
          <div className="bg-white rounded-[14px] w-full max-w-[270px] overflow-hidden shadow-2xl">
            <div className="p-4 text-center">
              <h3 className="text-[17px] font-semibold leading-tight">{confirmModal.title}</h3>
            </div>
            <div className="flex border-t border-[#C7C7CC]/30">
              <button 
                onClick={() => setConfirmModal(null)}
                className="flex-1 py-3 text-[17px] text-[#007AFF] border-l border-[#C7C7CC]/30 font-medium"
              >
                إلغاء
              </button>
              <button 
                onClick={confirmModal.onConfirm}
                className="flex-1 py-3 text-[17px] text-[#FF3B30] font-semibold"
              >
                تأكيد
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedUser && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[3500] flex items-center justify-center p-6">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-2xl p-6 w-full max-w-md space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-[20px] font-bold">تفاصيل المستخدم</h3>
              <button onClick={() => setSelectedUser(null)} className="text-[#8E8E93]"><Plus className="w-6 h-6 rotate-45" /></button>
            </div>
            
            <div className="flex flex-col items-center mb-6">
              <div className="w-24 h-24 rounded-full bg-slate-100 border-4 border-white shadow-md overflow-hidden">
                {selectedUser.personal_photo_url ? (
                  <img src={selectedUser.personal_photo_url} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-slate-200 text-slate-400">
                    <UserIcon className="w-10 h-10" />
                  </div>
                )}
              </div>
              <h2 className="text-[20px] font-bold mt-3">{selectedUser.name}</h2>
              <p className="text-[#8E8E93] text-[14px]">{selectedUser.membership_number}</p>
              <div className="flex gap-2 mt-4 w-full">
                <button 
                  onClick={async () => {
                    if (isActionLoading) return;
                    setIsActionLoading(true);
                    try {
                      await sendPasswordResetEmail(auth, selectedUser.email);
                      setStatusMsg({ type: 'success', text: 'تم إرسال رابط إعادة تعيين كلمة المرور بنجاح' });
                    } catch (err) {
                      console.error("Manual reset error:", err);
                      setStatusMsg({ type: 'error', text: 'فشل إرسال رابط إعادة التعيين' });
                    } finally {
                      setIsActionLoading(false);
                    }
                  }}
                  disabled={isActionLoading}
                  className="flex-1 bg-[#007AFF]/10 text-[#007AFF] py-2 rounded-lg text-[13px] font-bold flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  إعادة تعيين كلمة المرور
                </button>
              </div>
            </div>

            <div className="ios-list">
              {Object.entries(selectedUser).map(([key, value]) => {
                // Skip internal/sensitive fields
                if (['id', 'password', 'confirmPassword', 'recaptchaToken', 'personal_photo_url', 'lat', 'lng', 'channel_id', 'role'].includes(key)) return null;
                if (!value && typeof value !== 'number') return null;

                const label = FIELD_LABELS[key] || key;

                if (key.includes('photo_url')) {
                  return (
                    <div key={key} className="ios-list-item">
                      <span className="text-[15px] font-medium">{label}</span>
                      <a href={value as string} target="_blank" rel="noopener noreferrer" className="text-[#007AFF] text-[14px] font-semibold">عرض الصورة</a>
                    </div>
                  );
                }

                return (
                  <div key={key} className="ios-list-item">
                    <span className="text-[15px] font-medium">{label}</span>
                    <span className={key === 'status' ? (value === 'approved' ? 'text-[#34C759]' : 'text-[#FF9500]') : 'text-[#8E8E93]'}>
                      {key === 'status' ? (value === 'approved' ? 'مفعل' : 'انتظار') : 
                       key === 'is_banned' ? (value ? 'نعم' : 'لا') : String(value)}
                    </span>
                  </div>
                );
              })}

              {selectedUser.lat && selectedUser.lng && (
                <div className="ios-list-item">
                  <span className="text-[15px] font-medium">الموقع</span>
                  <span className="text-[#007AFF]">{selectedUser.lat.toFixed(6)}, {selectedUser.lng.toFixed(6)}</span>
                </div>
              )}
            </div>

            <div className="flex gap-3 pt-4">
              {selectedUser.status === 'pending' && (
                <button 
                  onClick={() => handleApprove(selectedUser.id)} 
                  disabled={isActionLoading}
                  className="flex-1 bg-[#34C759] text-white py-3 rounded-xl font-bold disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isActionLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Check className="w-5 h-5" />}
                  <span>موافقة</span>
                </button>
              )}
              <button 
                onClick={() => {
                  setEditingUser(selectedUser);
                  setSelectedUser(null);
                }}
                className="flex-1 bg-[#007AFF]/10 text-[#007AFF] py-3 rounded-xl font-bold flex items-center justify-center gap-2"
              >
                <Settings className="w-5 h-5" />
                تعديل
              </button>
              <button 
                onClick={() => handleBanUser(selectedUser.id, selectedUser.is_banned === 1)} 
                disabled={isActionLoading}
                className={`flex-1 py-3 rounded-xl font-bold disabled:opacity-50 flex items-center justify-center gap-2 ${selectedUser.is_banned ? 'bg-[#34C759]/10 text-[#34C759]' : 'bg-[#FF9500]/10 text-[#FF9500]'}`}
              >
                {isActionLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : (selectedUser.is_banned ? 'فك الحظر' : 'حظر')}
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[5000] flex items-center justify-center p-4">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white w-full max-w-2xl rounded-[32px] p-8 shadow-2xl overflow-y-auto max-h-[90vh]"
          >
            <div className="flex justify-between items-center mb-8">
              <h3 className="text-[24px] font-bold text-black">تعديل بيانات المستخدم</h3>
              <button onClick={() => setEditingUser(null)} className="p-2 bg-slate-100 rounded-full hover:bg-slate-200 transition-colors">
                <X className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleUpdateUser} className="space-y-6">
              <div className="flex flex-col items-center mb-8">
                <div className="relative group cursor-pointer" onClick={() => adminFileInputRef.current?.click()}>
                  <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-[#F2F2F7] shadow-md">
                    <img src={editingUser.personal_photo_url || "https://picsum.photos/seed/user/200/200"} alt="" className="w-full h-full object-cover" />
                  </div>
                  <div className="absolute inset-0 bg-black/40 rounded-full opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                    <Camera className="text-white w-6 h-6" />
                  </div>
                </div>
                <input 
                  type="file" 
                  ref={adminFileInputRef}
                  onChange={handleAdminPhotoUpload}
                  accept="image/*"
                  className="hidden"
                />
                <input 
                  type="url" 
                  placeholder="رابط الصورة الشخصية" 
                  className="input-field mt-4 text-center text-xs"
                  value={editingUser.personal_photo_url || ''}
                  onChange={e => setEditingUser({...editingUser, personal_photo_url: e.target.value})}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[13px] font-bold text-slate-500 mr-2">الاسم بالكامل</label>
                  <input 
                    type="text" 
                    className="input-field" 
                    value={editingUser.name}
                    onChange={e => setEditingUser({...editingUser, name: e.target.value})}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[13px] font-bold text-slate-500 mr-2">رقم الهاتف</label>
                  <input 
                    type="tel" 
                    className="input-field" 
                    value={editingUser.phone}
                    onChange={e => setEditingUser({...editingUser, phone: e.target.value})}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[13px] font-bold text-slate-500 mr-2">رقم العضوية</label>
                  <input 
                    type="text" 
                    className="input-field" 
                    value={editingUser.membership_number}
                    onChange={e => setEditingUser({...editingUser, membership_number: e.target.value})}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[13px] font-bold text-slate-500 mr-2">هاتف الطوارئ</label>
                  <input 
                    type="tel" 
                    className="input-field" 
                    value={editingUser.emergency_phone}
                    onChange={e => setEditingUser({...editingUser, emergency_phone: e.target.value})}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[13px] font-bold text-slate-500 mr-2">المحافظة</label>
                  <select 
                    className="input-field appearance-none" 
                    value={editingUser.governorate}
                    onChange={e => setEditingUser({...editingUser, governorate: e.target.value})}
                    required
                  >
                    {GOVERNORATES.map(g => <option key={g} value={g}>{g}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-[13px] font-bold text-slate-500 mr-2">الدور</label>
                  <select 
                    className="input-field appearance-none" 
                    value={editingUser.role}
                    onChange={e => setEditingUser({...editingUser, role: e.target.value as any})}
                    required
                  >
                    <option value="user">متطوع</option>
                    <option value="admin">مسؤول</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-[13px] font-bold text-slate-500 mr-2">تردد تحديث الموقع (ثانية)</label>
                  <select 
                    className="input-field appearance-none" 
                    value={editingUser.location_update_frequency || 60}
                    onChange={e => setEditingUser({...editingUser, location_update_frequency: parseInt(e.target.value)})}
                    required
                  >
                    <option value={30}>30 ثانية</option>
                    <option value={60}>60 ثانية (دقيقة)</option>
                    <option value={300}>300 ثانية (5 دقائق)</option>
                    <option value={1800}>1800 ثانية (30 دقيقة)</option>
                    <option value={3600}>3600 ثانية (ساعة)</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-4 pt-6">
                <button 
                  type="submit" 
                  disabled={isActionLoading}
                  className="flex-1 py-4 bg-[#ED1C24] text-white rounded-2xl font-bold text-[17px] shadow-lg shadow-[#ED1C24]/20 active:scale-95 transition-all flex items-center justify-center gap-2"
                >
                  {isActionLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'حفظ التغييرات'}
                </button>
                <button 
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold text-[17px] active:scale-95 transition-all"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  </div>
);
}
