import './style.css';
import { GameEngine } from './core/GameEngine.js';

window.addEventListener('DOMContentLoaded', () => {
  const container = document.getElementById('canvas-container');
  if (!container) {
    console.error('Không tìm thấy #canvas-container');
    return;
  }

  const engine = new GameEngine(container);
  engine.start();

  // Expose on window for easy developer inspection and debugging
  (window as any).gameEngine = engine;
});
