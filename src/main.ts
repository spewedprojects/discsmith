import './ui/styles.css';
import { mountApp } from './ui/app';

const root = document.getElementById('app-root');
if (!root) throw new Error('Missing #app-root container');
mountApp(root);
