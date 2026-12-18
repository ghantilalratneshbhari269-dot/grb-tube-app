import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getAnalytics, isSupported } from 'firebase/analytics';

const firebaseConfig = {
  apiKey: 'AIzaSyCv81WUHr8QM7reNw4FBlqOMrjQWddYWk8',
  authDomain: 'grb-super-hub.firebaseapp.com',
  projectId: 'grb-super-hub',
  storageBucket: 'grb-super-hub.firebasestorage.app',
  messagingSenderId: '1020869123833',
  appId: '1:1020869123833:web:db7de328b0da79abf28c28',
  measurementId: 'G-1HWSE2TRD1',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

if (typeof window !== 'undefined') {
  isSupported()
    .then((supported) => {
      if (supported) {
        getAnalytics(app);
      }
    })
    .catch(() => {});
}

