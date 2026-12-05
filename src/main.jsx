import './application.css';
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import {teachableClassifier} from './teachableClassifier.js';





createRoot(document.getElementById('root')).render(<React.StrictMode><App classifier={teachableClassifier} /></React.StrictMode>);
