import './styles/fonts.css';
import './styles/pretendard.css';
import './styles/app.css';
import './styles/motion.css';
import { mount } from 'svelte';
import App from './App.svelte';
import { initPwa } from '$lib/pwa.svelte';
import { initSettings } from '$lib/store/settings.svelte';

initSettings();
initPwa();
mount(App, { target: document.getElementById('app') as HTMLElement });
