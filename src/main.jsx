import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './styles/App.css';

import { CallProvider } from "./context/CallContext";

// MainApp keeps this preference in sync with Settings > Appearance.
try {
  document.body.classList.toggle("dark-mode", localStorage.getItem("rudal-darkmode") === "true");
} catch {
  // Storage can be unavailable in restricted browsing contexts.
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <CallProvider>
    <App />
  </CallProvider>
);
