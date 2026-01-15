import { useAuth } from './context/AuthContext';
import { Login } from './pages/Login';
import { Chat } from './pages/Chat';
import './App.css';

function App() {
  const { token } = useAuth();

  return token ? <Chat /> : <Login />;
}

export default App;
