import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { getFirestore, collection, doc, getDocs, getDoc, setDoc, addDoc, updateDoc, deleteDoc, query, orderBy } from 'firebase/firestore';
import { getStorage, ref, uploadString, getDownloadURL } from 'firebase/storage';
import { getFunctions, httpsCallable } from 'firebase/functions';

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
export const firebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId && firebaseConfig.storageBucket && firebaseConfig.appId);
let app, auth, db, storage, functions;
if (firebaseConfigured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  storage = getStorage(app);
  functions = getFunctions(app, 'us-central1');
}
export { auth, db, storage, signInWithEmailAndPassword, signOut };

export async function cloudLoadProducts(){ const snap=await getDocs(collection(db,'artworks')); return snap.docs.map(d=>({id:d.id,...d.data()})); }
export async function cloudLoadPricing(){ const snap=await getDoc(doc(db,'settings','pricing')); return snap.exists()?snap.data().sizes:null; }
export async function cloudLoadOrders(){ const snap=await getDocs(query(collection(db,'orders'),orderBy('created','desc'))); return snap.docs.map(d=>({id:d.id,...d.data()})); }
export async function cloudSaveProduct(product){ const {id,...data}=product; await setDoc(doc(db,'artworks',String(id)),data,{merge:true}); }
export async function cloudDeleteProduct(id){ await deleteDoc(doc(db,'artworks',String(id))); }
export async function cloudSavePricing(sizes){ await setDoc(doc(db,'settings','pricing'),{sizes},{merge:true}); }
export async function cloudCreateOrder(order){ const {id,...data}=order; await setDoc(doc(db,'orders',id),data); }
export async function cloudUpdateOrder(id,changes){ await updateDoc(doc(db,'orders',id),changes); }
export async function cloudUploadDataUrl(dataUrl,path,{returnPath=false}={}){ const storageRef=ref(storage,path); await uploadString(storageRef,dataUrl,'data_url'); return returnPath?path:getDownloadURL(storageRef); }
export async function cloudGetDownloadUrl(path){ return getDownloadURL(ref(storage,path)); }
export async function cloudLookupOrder(orderId,phone){ const lookup=httpsCallable(functions,'lookupCustomerOrder'); const result=await lookup({orderId,phone}); return result.data; }
