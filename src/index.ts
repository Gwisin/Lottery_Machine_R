import './localization';
import { Roulette } from './roulette';
import { mountApp } from './ui';

const roulette = new Roulette();
(window as any).roulette = roulette;

mountApp(roulette);
