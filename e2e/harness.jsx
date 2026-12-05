import '../src/application.css';
import React from 'react';import {createRoot} from 'react-dom/client';import App from '../src/App.jsx';

// Test-only deterministic adapter; production entry never imports this harness.
createRoot(document.getElementById('root')).render(<App classifier={async file=>({category:file.name.includes('bottom')?'下身':'上衣'})}/>);
