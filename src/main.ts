import Phaser from 'phaser';
import '@fontsource/russo-one/cyrillic.css';
import '@fontsource/russo-one/latin.css';
import { H, W } from './config/constants';
import { BootScene } from './scenes/BootScene';
import { CheatScene } from './scenes/CheatScene';
import { LevelScene } from './scenes/LevelScene';
import { MenuScene } from './scenes/MenuScene';
import { StairwellScene } from './scenes/StairwellScene';
import { UIScene } from './scenes/UIScene';
import { controls } from './utils/controls';

async function start() {
  // Шрифт нужен до первого рисования текста на canvas
  await Promise.race([
    Promise.all([document.fonts.load('32px "Russo One"', 'ДИМИКС'), document.fonts.load('32px "Russo One"', 'DIMIX')]),
    new Promise((r) => setTimeout(r, 3000)),
  ]).catch(() => undefined);

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#05040a',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: W, height: H },
    input: { activePointers: 5 },
    disableContextMenu: true,
    banner: false,
    audio: { noAudio: true }, // звук полностью свой: src/utils/sound.ts
    scene: [BootScene, MenuScene, StairwellScene, LevelScene, UIScene, CheatScene],
  });
  game.events.on(Phaser.Core.Events.PRE_STEP, () => controls.poll());
  // для отладки и автотестов из консоли
  Object.assign(window, { __dimix: { game, controls } });
}

void start();
