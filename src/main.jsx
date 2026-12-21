import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import './index.css';
import App from './App.jsx';
import { FridgeProvider } from './context/FridgeContext.jsx';
import { AccountProvider } from './context/AccountContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';

// HashRouter so deep links work on GitHub Pages (no server-side rewrites).
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeProvider>
      <HashRouter>
        <FridgeProvider>
          <AccountProvider>
            <App />
          </AccountProvider>
        </FridgeProvider>
      </HashRouter>
    </ThemeProvider>
  </StrictMode>,
);
