import { useStore } from './lib/store';
import Landing from './components/Landing';
import Dashboard from './screens/Dashboard';
import { useEffect } from 'react';

export default function App() {
  const { data } = useStore();

  useEffect(() => {
    document.title = data.profile.signedIn ? 'X Prep · Workspace' : 'X Prep · Tracker for JEE, NEET & competitive exams';
  }, [data.profile.signedIn]);


  return data.profile.signedIn ? <Dashboard /> : <Landing />;
}
